import re
from datetime import datetime, date, timedelta
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy.orm import Session

from app.models.calendar import CalendarEvent, ScheduleReminder
from app.models.orientation import DailyRoutine
from app.services.calendar_service import get_merged_schedule, MergedScheduleResponse

WEEKDAY_MAP = {
    "monday": 0,
    "mon": 0,
    "tuesday": 1,
    "tue": 1,
    "wednesday": 2,
    "wed": 2,
    "thursday": 3,
    "thu": 3,
    "friday": 4,
    "fri": 4,
    "saturday": 5,
    "sat": 5,
    "sunday": 6,
    "sun": 6,
}

MONTH_MAP = {
    "january": 1, "jan": 1,
    "february": 2, "feb": 2,
    "march": 3, "mar": 3,
    "april": 4, "apr": 4,
    "may": 5,
    "june": 6, "jun": 6,
    "july": 7, "jul": 7,
    "august": 8, "aug": 8,
    "september": 9, "sep": 9, "sept": 9,
    "october": 10, "oct": 10,
    "november": 11, "nov": 11,
    "december": 12, "dec": 12,
}

class ScheduleQueryAnalysis:
    def __init__(
        self,
        is_schedule_query: bool = False,
        target_dates: Optional[List[str]] = None,
        primary_date: Optional[str] = None,
        query_type: str = "general", # "routine", "event", "note", "reminder", "general"
        time_filter: Optional[str] = None, # "morning", "afternoon", "evening", "night"
        specific_person: Optional[str] = None,
        keyword_matched: Optional[str] = None,
    ):
        self.is_schedule_query = is_schedule_query
        self.target_dates = target_dates or []
        self.primary_date = primary_date
        self.query_type = query_type
        self.time_filter = time_filter
        self.specific_person = specific_person
        self.keyword_matched = keyword_matched

def resolve_target_dates(message: str, reference_date: Optional[date] = None) -> Tuple[List[str], Optional[str]]:
    """
    Extracts explicit or relative dates from natural language query.
    Returns (list_of_dates_YYYY-MM-DD, primary_date_YYYY-MM-DD).
    """
    if reference_date is None:
        reference_date = date.today()

    msg = message.lower().strip()
    target_dates: List[str] = []

    # 1. Direct keywords
    if "today" in msg:
        target_dates.append(reference_date.strftime("%Y-%m-%d"))
    elif "tomorrow" in msg:
        target_dates.append((reference_date + timedelta(days=1)).strftime("%Y-%m-%d"))
    elif "yesterday" in msg:
        target_dates.append((reference_date - timedelta(days=1)).strftime("%Y-%m-%d"))

    # 2. ISO dates "YYYY-MM-DD"
    iso_matches = re.findall(r"\b(\d{4})-(\d{2})-(\d{2})\b", msg)
    for m in iso_matches:
        iso_str = f"{m[0]}-{m[1]}-{m[2]}"
        if iso_str not in target_dates:
            target_dates.append(iso_str)

    # 3. Month & Day matches, e.g. "October 22", "Oct 25", "25th of October"
    month_names = "|".join(MONTH_MAP.keys())
    m_day = re.findall(rf"\b({month_names})\s+(\d{{1,2}})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{{4}}))?\b", msg)
    for m in m_day:
        m_name = m[0]
        m_num = MONTH_MAP[m_name]
        d_num = int(m[1])
        y_num = int(m[2]) if m[2] else reference_date.year
        try:
            d_obj = date(y_num, m_num, d_num)
            d_str = d_obj.strftime("%Y-%m-%d")
            if d_str not in target_dates:
                target_dates.append(d_str)
        except ValueError:
            pass

    # Day of month e.g. "22nd of October"
    day_m = re.findall(rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+(?:of\s+)?({month_names})(?:\s*,?\s*(\d{{4}}))?\b", msg)
    for m in day_m:
        d_num = int(m[0])
        m_name = m[1]
        m_num = MONTH_MAP[m_name]
        y_num = int(m[2]) if m[2] else reference_date.year
        try:
            d_obj = date(y_num, m_num, d_num)
            d_str = d_obj.strftime("%Y-%m-%d")
            if d_str not in target_dates:
                target_dates.append(d_str)
        except ValueError:
            pass

    # 4. Weekday matches, e.g. "this Friday", "next Monday", "on Tuesday"
    weekday_pattern = "|".join(WEEKDAY_MAP.keys())
    weekday_matches = re.findall(rf"\b(?:this\s+|next\s+|on\s+)?({weekday_pattern})\b", msg)
    for wm in weekday_matches:
        target_wd = WEEKDAY_MAP[wm]
        current_wd = reference_date.weekday()
        days_ahead = (target_wd - current_wd) % 7
        if "next" in msg and days_ahead == 0:
            days_ahead = 7
        elif days_ahead == 0 and "today" not in msg:
            days_ahead = 7
        calc_d = reference_date + timedelta(days=days_ahead)
        calc_str = calc_d.strftime("%Y-%m-%d")
        if calc_str not in target_dates:
            target_dates.append(calc_str)

    # 5. Weekend
    if "weekend" in msg:
        days_to_sat = (5 - reference_date.weekday()) % 7
        sat = reference_date + timedelta(days=days_to_sat)
        sun = sat + timedelta(days=1)
        sat_str = sat.strftime("%Y-%m-%d")
        sun_str = sun.strftime("%Y-%m-%d")
        if sat_str not in target_dates:
            target_dates.append(sat_str)
        if sun_str not in target_dates:
            target_dates.append(sun_str)

    # Default to today if none detected
    if not target_dates:
        primary_date = reference_date.strftime("%Y-%m-%d")
    else:
        primary_date = target_dates[0]

    return target_dates, primary_date

def analyze_schedule_query(message: str, db: Session, reference_date: Optional[date] = None) -> ScheduleQueryAnalysis:
    """
    Analyzes user message to determine whether it is asking about schedule, routines, appointments,
    calendar, notes, or reminders. Resolves dates and query parameters.
    """
    if reference_date is None:
        reference_date = date.today()

    msg = message.lower().strip()

    schedule_keywords = [
        "routine", "schedule", "calendar", "appointment", "event",
        "what should i do", "what is next", "next activity", "after breakfast",
        "before bed", "after lunch", "today's plan", "plans", "visiting",
        "visit", "doctor appointment", "bring to the doctor", "remind me",
        "reminder", "notes", "what is happening", "anything scheduled",
        "free time", "busy", "conflict", "tomorrow", "this afternoon",
        "this evening", "this morning", "tonight", "agenda"
    ]

    matched_kw = next((kw for kw in schedule_keywords if kw in msg), None)
    is_schedule = matched_kw is not None

    time_filter = None
    if "morning" in msg or "breakfast" in msg:
        time_filter = "morning"
    elif "afternoon" in msg or "lunch" in msg:
        time_filter = "afternoon"
    elif "evening" in msg or "dinner" in msg or "tonight" in msg:
        time_filter = "evening"
    elif "night" in msg or "bed" in msg:
        time_filter = "night"

    query_type = "general"
    if "routine" in msg:
        query_type = "routine"
    elif "appointment" in msg or "event" in msg or "visiting" in msg:
        query_type = "event"
    elif "note" in msg or "bring" in msg or "remember" in msg:
        query_type = "note"
    elif "remind" in msg:
        query_type = "reminder"

    target_dates, primary_date = resolve_target_dates(message, reference_date)

    return ScheduleQueryAnalysis(
        is_schedule_query=is_schedule,
        target_dates=target_dates,
        primary_date=primary_date,
        query_type=query_type,
        time_filter=time_filter,
        keyword_matched=matched_kw,
    )

def build_schedule_grounding_xml(
    analysis: ScheduleQueryAnalysis,
    db: Session,
    patient_name: Optional[str] = None
) -> str:
    """
    Builds precise, deterministic XML knowledge tags for schedule resolution to pass to Gemini.
    Only includes relevant dates and records without dumping unnecessary historical events.
    """
    dates_to_query = analysis.target_dates if analysis.target_dates else ([analysis.primary_date] if analysis.primary_date else [date.today().strftime("%Y-%m-%d")])

    xml_lines = [
        '<calendar_and_routine_schedule>',
        f'  <!-- Grounded Schedule Records for Queries on: {", ".join(dates_to_query)} -->',
    ]

    for d_str in dates_to_query:
        schedule = get_merged_schedule(db, d_str)
        xml_lines.append(f'  <schedule_for_date date="{schedule.date}" display="{schedule.date_display}">')

        if not schedule.items and not schedule.notes:
            xml_lines.append('    <notice>No routines, events, or notes are scheduled for this date.</notice>')
        else:
            for item in schedule.items:
                time_str = item.time_str or (item.start_time if item.start_time else ("All Day" if item.is_all_day else "Unspecified"))
                comp_str = "Yes" if item.completed else "Unknown/Not completed"
                conf_str = f' conflict_with="{", ".join(item.conflict_with)}"' if item.has_conflict else ""
                over_str = f' is_overridden="True" original_title="{item.original_title}"' if item.is_overridden else ""
                loc_str = f' location="{item.location}"' if item.location else ""
                person_str = f' linked_person="{item.linked_person_name}"' if item.linked_person_name else ""

                xml_lines.append(
                    f'    <item id="{item.id}" type="{item.item_type}" title="{item.title}" time="{time_str}" '
                    f'duration="{item.duration_minutes}m" category="{item.category}" '
                    f'completed="{comp_str}"{conf_str}{over_str}{loc_str}{person_str} '
                    f'description="{item.description or ""}" />'
                )

            for note in schedule.notes:
                xml_lines.append(
                    f'    <note id="{note.id}" title="{note.title}" text="{note.description or ""}" />'
                )

        xml_lines.append('  </schedule_for_date>')

    xml_lines.append('</calendar_and_routine_schedule>')
    return "\n".join(xml_lines)

def build_schedule_safety_instructions(analysis: ScheduleQueryAnalysis) -> str:
    """
    Constructs safety prompt rules strictly preventing hallucination of schedule items,
    times, visitor arrivals, or completion states.
    """
    return """CRITICAL SCHEDULE & CALENDAR VERIFICATION POLICIES:
- Rule S1 (Never invent events, appointments, or times): Only state an appointment, visit, routine, or event exists if it appears in the <calendar_and_routine_schedule> tags above. If a date or time has no records, explicitly and gently state: "You don't have any appointments or activities scheduled for that time in your calendar."
- Rule S2 (Never claim completion without evidence): Never say an activity or routine was completed merely because its scheduled time has passed. Unless explicitly marked completed="Yes", state: "I can't tell from your records whether this has been completed."
- Rule S3 (Distinguish recurring routine vs one-time events): Clearly explain if an activity is part of their daily recurring routine or a specific one-time event (e.g. "Your daily routine includes breakfast at 8:00 AM. You also have a special doctor appointment scheduled for 10:00 AM.").
- Rule S4 (Disclose conflicts): If records conflict or overlap (marked with conflict_with), disclose the conflict clearly to the user instead of silently choosing one.
- Rule S5 (Never fabricate notes or visitor arrivals): Never assume someone is visiting or will arrive based on old memories unless an explicit calendar event or note confirms it for that date.
- Rule S6 (Do not fabricate medication actions): Do not assume a medication was taken because a routine says "Morning Medication". Medication adherence must come only from verified medication adherence records."""
