"""
Automated Test Suite for Memento Routine & Calendar Feature.
Validates:
1. Recurring routine CRUD, reordering, and enable/disable toggle.
2. Date-specific event CRUD and rescheduling.
3. Displaying daily routines on a day with no events.
4. Merging daily routines and date-specific events chronologically.
5. Detecting overlapping activity conflicts without silently deleting either.
6. Applying single-date routine exceptions (skip/override) without modifying the recurring rule.
7. Date-associated notes retrieval.
8. Reminder persistence, trigger time updates on reschedule, and delivery/dismissal tracking without duplication.
9. Relative date interpretation (today, tomorrow, weekday, "October 22").
10. Ask Memento schedule retrieval, grounding, and anti-hallucination rules.
11. Clean handling of an empty database.
"""

import unittest
from datetime import datetime, date, time, timedelta
from unittest.mock import MagicMock, patch

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.orientation import PatientProfile, DailyRoutine
from app.models.calendar import CalendarEvent, RoutineException, ScheduleReminder
from app.models.person import Person
from app.schemas.calendar import (
    DailyRoutineCreate,
    DailyRoutineUpdate,
    CalendarEventCreate,
    CalendarEventUpdate,
    RoutineExceptionCreate,
)
from app.services.calendar_service import (
    parse_time_to_minutes,
    detect_conflicts,
    get_merged_schedule,
    sync_event_reminders,
    get_due_reminders,
    mark_reminder_delivered,
    mark_reminder_dismissed,
)
from app.services.schedule_query_resolver import (
    analyze_schedule_query,
    resolve_target_dates,
    build_schedule_grounding_xml,
    build_schedule_safety_instructions,
)
from app.services.companion_service import CompanionService


class TestCalendarAndRoutineSuite(unittest.TestCase):
    def setUp(self):
        """Creates an isolated in-memory SQLite database for each test run."""
        self.engine = create_engine("sqlite:///:memory:", echo=False)
        Base.metadata.create_all(bind=self.engine)
        self.Session = sessionmaker(bind=self.engine)
        self.db = self.Session()
        self.service = CompanionService()

        # Seed patient profile
        self.patient = PatientProfile(
            id=1,
            full_name="Eleanor Vance",
            preferred_name="Eleanor",
            home_address="Maplewood Cottage, Seattle, WA",
            emergency_contact_name="Sarah Vance",
            emergency_contact_phone="(555) 234-5678",
            emergency_contact_relation="Daughter",
            caregiver_note="You are safe, loved, and supported.",
            is_active=True,
        )
        self.db.add(self.patient)

        # Seed a loved one (Sarah)
        self.sarah = Person(
            id=1,
            name="Sarah Vance",
            relationship="Daughter",
            bio="Visits on weekends and brings fresh groceries.",
        )
        self.db.add(self.sarah)
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def test_01_recurring_routine_crud_and_reorder(self):
        """Test recurring routine creation, retrieval, reordering, toggle, and deletion."""
        r1 = DailyRoutine(
            title="Morning Tea & Breakfast",
            time_str="08:00 AM",
            order=0,
            duration_minutes=30,
            category="Meals",
            description="Enjoy warm herbal tea and toast",
            is_enabled=True,
        )
        r2 = DailyRoutine(
            title="Garden Walk",
            time_str="09:30 AM",
            order=1,
            duration_minutes=45,
            category="Exercise",
            is_enabled=True,
        )
        self.db.add_all([r1, r2])
        self.db.commit()

        # Verify created
        routines = self.db.query(DailyRoutine).order_by(DailyRoutine.order).all()
        self.assertEqual(len(routines), 2)
        self.assertEqual(routines[0].title, "Morning Tea & Breakfast")

        # Toggle enabled
        routines[0].is_enabled = False
        self.db.commit()
        self.assertFalse(self.db.query(DailyRoutine).filter_by(id=r1.id).first().is_enabled)

        # Reorder: swap orders
        r1.order = 1
        r2.order = 0
        self.db.commit()

        reordered = self.db.query(DailyRoutine).order_by(DailyRoutine.order).all()
        self.assertEqual(reordered[0].title, "Garden Walk")
        self.assertEqual(reordered[1].title, "Morning Tea & Breakfast")

        # Delete
        self.db.delete(r1)
        self.db.commit()
        self.assertEqual(self.db.query(DailyRoutine).count(), 1)

    def test_02_calendar_event_crud_and_reschedule(self):
        """Test creating, reading, updating/rescheduling, and deleting a calendar event."""
        event_date_str = "2026-10-22"
        event = CalendarEvent(
            title="Doctor Appointment with Dr. Hayes",
            event_date=event_date_str,
            start_time="10:00 AM",
            duration_minutes=60,
            category="Appointments",
            location="Room 304, Medical Pavilion",
            linked_person_id=self.sarah.id,
            reminder_enabled=True,
            reminder_minutes_before=15,
        )
        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)

        self.assertIsNotNone(event.id)
        self.assertEqual(event.start_time, "10:00 AM")

        # Sync reminders
        sync_event_reminders(self.db, event)

        # Check reminder created
        reminders = self.db.query(ScheduleReminder).filter_by(source_type="event", source_id=event.id).all()
        self.assertEqual(len(reminders), 1)
        self.assertEqual(reminders[0].status, "pending")
        # Trigger should be 10:00 AM - 15m = 09:45 AM
        self.assertEqual(reminders[0].remind_at, datetime(2026, 10, 22, 9, 45))

        # Reschedule to 11:30 AM
        event.start_time = "11:30 AM"
        sync_event_reminders(self.db, event)

        # Check reminder trigger updated
        updated_rem = self.db.query(ScheduleReminder).filter_by(source_type="event", source_id=event.id).first()
        self.assertEqual(updated_rem.remind_at, datetime(2026, 10, 22, 11, 15))

        # Delete event
        self.db.delete(event)
        self.db.commit()
        self.assertEqual(self.db.query(CalendarEvent).count(), 0)

    def test_03_day_with_no_events_shows_daily_routine(self):
        """A day with no date-specific events must still display the daily routine."""
        r1 = DailyRoutine(
            title="Breakfast",
            time_str="08:00 AM",
            duration_minutes=30,
            category="Meals",
            is_enabled=True,
            order=0,
        )
        r2 = DailyRoutine(
            title="Afternoon Nap",
            time_str="02:00 PM",
            duration_minutes=60,
            category="Personal Care",
            is_enabled=True,
            order=1,
        )
        self.db.add_all([r1, r2])
        self.db.commit()

        # Query merged schedule for 2026-10-20 (no events on this date)
        schedule = get_merged_schedule(self.db, "2026-10-20")

        self.assertEqual(schedule.date, "2026-10-20")
        self.assertEqual(len(schedule.items), 2)
        self.assertEqual(schedule.items[0].title, "Breakfast")
        self.assertEqual(schedule.items[0].item_type, "recurring_routine")
        self.assertEqual(schedule.items[1].title, "Afternoon Nap")
        self.assertEqual(len(schedule.notes), 0)

    def test_04_merging_daily_routines_and_date_specific_events(self):
        """Schedule merging returns both sources ordered chronologically with distinct indicators."""
        r1 = DailyRoutine(
            title="Breakfast",
            time_str="08:00 AM",
            duration_minutes=30,
            is_enabled=True,
            order=0,
        )
        r2 = DailyRoutine(
            title="Dinner",
            time_str="06:00 PM",
            duration_minutes=45,
            is_enabled=True,
            order=1,
        )
        self.db.add_all([r1, r2])

        # Date-specific event at 10:00 AM on Oct 22
        ev = CalendarEvent(
            title="Doctor Appointment",
            event_date="2026-10-22",
            start_time="10:00 AM",
            duration_minutes=60,
            category="Appointments",
        )
        self.db.add(ev)
        self.db.commit()

        schedule = get_merged_schedule(self.db, "2026-10-22")
        items = schedule.items

        # Expected chronological order: 8:00 AM Breakfast, 10:00 AM Doctor Appointment, 6:00 PM Dinner
        self.assertEqual(len(items), 3)
        self.assertEqual(items[0].title, "Breakfast")
        self.assertEqual(items[0].item_type, "recurring_routine")

        self.assertEqual(items[1].title, "Doctor Appointment")
        self.assertEqual(items[1].item_type, "date_event")

        self.assertEqual(items[2].title, "Dinner")
        self.assertEqual(items[2].item_type, "recurring_routine")

    def test_05_conflict_detection_without_silent_deletion(self):
        """Overlapping activities must both be preserved and flagged with has_conflict=True."""
        # Routine: 09:00 AM, 60 minutes (until 10:00 AM)
        r = DailyRoutine(
            title="Morning Garden Walk",
            time_str="09:00 AM",
            duration_minutes=60,
            is_enabled=True,
            order=0,
        )
        self.db.add(r)

        # Event: 09:30 AM, 60 minutes (overlaps 09:30 - 10:00 AM)
        ev = CalendarEvent(
            title="Home Physical Therapy",
            event_date="2026-10-22",
            start_time="09:30 AM",
            duration_minutes=60,
            category="Appointments",
        )
        self.db.add(ev)
        self.db.commit()

        schedule = get_merged_schedule(self.db, "2026-10-22")
        items = schedule.items

        self.assertEqual(len(items), 2)
        # Neither activity was deleted!
        walk = next(i for i in items if i.title == "Morning Garden Walk")
        therapy = next(i for i in items if i.title == "Home Physical Therapy")

        self.assertTrue(walk.has_conflict)
        self.assertTrue(any("Home Physical Therapy" in c for c in walk.conflict_with))

        self.assertTrue(therapy.has_conflict)
        self.assertTrue(any("Morning Garden Walk" in c for c in therapy.conflict_with))

    def test_06_single_date_routine_exception_skip_and_restore(self):
        """A single-date skip must exclude the routine for that date without altering other dates."""
        r = DailyRoutine(
            title="Afternoon Exercise Class",
            time_str="03:00 PM",
            duration_minutes=45,
            is_enabled=True,
            order=0,
        )
        self.db.add(r)
        self.db.commit()

        # Add single date exception to skip on 2026-10-22
        exc = RoutineException(
            routine_id=r.id,
            exception_date="2026-10-22",
            action="skip",
        )
        self.db.add(exc)
        self.db.commit()

        # Schedule for Oct 22: Skipped routine is not in schedule
        sched_oct22 = get_merged_schedule(self.db, "2026-10-22")
        self.assertEqual(len(sched_oct22.items), 0)

        # Schedule for Oct 23: NOT skipped! Base recurring routine rule is untouched
        sched_oct23 = get_merged_schedule(self.db, "2026-10-23")
        self.assertEqual(len(sched_oct23.items), 1)
        self.assertEqual(sched_oct23.items[0].title, "Afternoon Exercise Class")

    def test_07_date_associated_notes(self):
        """Notes must be saved in the database and retrieved alongside the date's schedule."""
        note = CalendarEvent(
            title="Sarah Bringing Groceries",
            description="Sarah will bring fresh apples, whole wheat bread, and tea.",
            event_date="2026-10-22",
            is_note=True,
            is_all_day=True,
        )
        self.db.add(note)
        self.db.commit()

        schedule = get_merged_schedule(self.db, "2026-10-22")
        self.assertEqual(len(schedule.notes), 1)
        self.assertEqual(schedule.notes[0].title, "Sarah Bringing Groceries")
        self.assertIn("fresh apples", schedule.notes[0].description)

    def test_08_reminder_delivery_and_dismissal_no_duplicates(self):
        """Test persistent reminder lifecycle: creation, due check, delivery, and dismissal."""
        now = datetime.utcnow()
        event = CalendarEvent(
            title="Blood Pressure Check",
            event_date=now.strftime("%Y-%m-%d"),
            start_time=now.strftime("%I:%M %p"),
            reminder_enabled=True,
            reminder_minutes_before=0,
        )
        self.db.add(event)
        self.db.commit()

        # Create reminder job triggered in the past (due right now)
        rem = ScheduleReminder(
            source_type="event",
            source_id=event.id,
            reminder_date=event.event_date,
            reminder_time=event.start_time,
            title="Blood Pressure Check",
            remind_at=now - timedelta(minutes=1),
            status="pending",
        )
        self.db.add(rem)
        self.db.commit()

        # Check due reminders
        due_list = get_due_reminders(self.db, as_of=now)
        self.assertEqual(len(due_list), 1)
        self.assertEqual(due_list[0].id, rem.id)

        # Mark as delivered
        delivered = mark_reminder_delivered(self.db, rem.id)
        self.assertEqual(delivered.status, "delivered")
        self.assertIsNotNone(delivered.delivered_at)

        # Subsequent check must NOT return this reminder again (no duplicate deliveries)
        due_after = get_due_reminders(self.db, as_of=now)
        self.assertEqual(len(due_after), 0)

        # Dismiss
        dismissed = mark_reminder_dismissed(self.db, rem.id)
        self.assertEqual(dismissed.status, "dismissed")
        self.assertIsNotNone(dismissed.dismissed_at)

    def test_09_relative_date_resolver(self):
        """Test resolving natural language queries like today, tomorrow, and October 25."""
        today_date = date.today()
        tomorrow_date = today_date + timedelta(days=1)

        # Schedule query classification
        analysis_today = analyze_schedule_query("What is my routine today?", self.db, reference_date=today_date)
        self.assertTrue(analysis_today.is_schedule_query)
        self.assertIn(today_date.strftime("%Y-%m-%d"), analysis_today.target_dates)

        analysis_tomorrow = analyze_schedule_query("What appointments do I have tomorrow?", self.db, reference_date=today_date)
        self.assertTrue(analysis_tomorrow.is_schedule_query)
        self.assertIn(tomorrow_date.strftime("%Y-%m-%d"), analysis_tomorrow.target_dates)

        analysis_visit = analyze_schedule_query("When is Sarah visiting?", self.db, reference_date=today_date)
        self.assertTrue(analysis_visit.is_schedule_query)

        analysis_specific = analyze_schedule_query("What should I do on October 25?", self.db, reference_date=today_date)
        self.assertTrue(analysis_specific.is_schedule_query)
        self.assertTrue(any(d.endswith("-10-25") for d in analysis_specific.target_dates))

        analysis_non_schedule = analyze_schedule_query("How do I make chocolate chip cookies?", self.db, reference_date=today_date)
        self.assertFalse(analysis_non_schedule.is_schedule_query)

    def test_10_ask_memento_schedule_grounding_offline_fallback(self):
        """Ask Memento retrieves schedule and answers accurately without hallucinating completion."""
        # Add routine and event
        r = DailyRoutine(
            title="Breakfast",
            time_str="08:00 AM",
            duration_minutes=30,
            category="Meals",
            is_enabled=True,
            order=0,
        )
        ev = CalendarEvent(
            title="Doctor Appointment",
            event_date="2026-10-22",
            start_time="10:00 AM",
            duration_minutes=60,
            category="Appointments",
        )
        self.db.add_all([r, ev])
        self.db.commit()

        # Build schedule context for October 22
        analysis = analyze_schedule_query("What should I do on October 22?", self.db, reference_date=date(2026, 10, 22))
        xml = build_schedule_grounding_xml(analysis, self.db, patient_name=self.patient.preferred_name)

        self.assertIn("<calendar_and_routine_schedule>", xml)
        self.assertIn("Breakfast", xml)
        self.assertIn("Doctor Appointment", xml)

        # Test offline fallback response generation
        res = self.service._generate_safe_offline_schedule_response(
            "What should I do on October 22?", self.db, self.patient
        )

        # Verify ground truth
        self.assertIn("Breakfast", res.response)
        self.assertIn("Doctor Appointment", res.response)
        # Verify safety disclosure regarding completion
        self.assertIn("cannot verify whether any activity has already been completed", res.response)

    def test_11_ask_memento_event_not_found(self):
        """When asking about a date or event that does not exist, reports not found without hallucinating."""
        res = self.service._generate_safe_offline_schedule_response(
            "What appointments do I have on 2026-11-15?", self.db, self.patient
        )
        # No appointments scheduled for 2026-11-15
        self.assertTrue(
            "no special events" in res.response.lower()
            or "no activities" in res.response.lower()
            or "not scheduled" in res.response.lower()
        )
        # Must NOT invent fake doctors, visitors, or hospitals
        self.assertNotIn("Memorial Hospital", res.response)
        self.assertNotIn("Dr. Smith", res.response)

    def test_12_empty_database_handling(self):
        """An empty database returns clean schedule with 0 items without errors."""
        empty_engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(bind=empty_engine)
        EmptySession = sessionmaker(bind=empty_engine)
        empty_db = EmptySession()

        # Merged schedule on empty DB
        sched = get_merged_schedule(empty_db, "2026-10-19")
        self.assertEqual(len(sched.items), 0)
        self.assertEqual(len(sched.notes), 0)
        self.assertEqual(sched.date, "2026-10-19")

        # Due reminders on empty DB
        due = get_due_reminders(empty_db)
        self.assertEqual(len(due), 0)

        empty_db.close()


if __name__ == "__main__":
    unittest.main()
