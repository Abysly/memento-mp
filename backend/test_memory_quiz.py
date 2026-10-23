import unittest
import os
import json
from datetime import datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.person import Person
from app.models.memory import Memory
from app.models.location import Location, Geofence
from app.models.orientation import PatientProfile
from app.models.quiz import QuizSession, QuizQuestion
from app.schemas.quiz import QuizSessionCreate
from app.services.quiz_service import (
    QuizEligibilityService,
    DistractorService,
    DeterministicQuizBuilder,
    SemanticMatcher,
    QuizSessionService,
    normalize_text,
)

class TestMemoryQuizSystem(unittest.TestCase):
    def setUp(self):
        # In-memory SQLite database for isolated, fast, clean tests
        self.engine = create_engine("sqlite:///:memory:", echo=False)
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        self.db = self.Session()

    def tearDown(self):
        self.db.close()
        Base.metadata.drop_all(self.engine)

    # -------------------------------------------------------------
    # 1. DATA AVAILABILITY TESTS
    # -------------------------------------------------------------
    def test_01_empty_database_eligibility_and_session_block(self):
        """When DB has no people, memories, or places, reports 0 questions and blocks session start."""
        eligibility = QuizEligibilityService.check_eligibility(self.db)
        self.assertEqual(eligibility.total_eligible_questions, 0)
        self.assertFalse(eligibility.has_enough_content)
        self.assertIsNotNone(eligibility.empty_reason)

        # Attempting to create a session on empty DB must raise ValueError
        with self.assertRaises(ValueError) as ctx:
            QuizSessionService.create_session(self.db, QuizSessionCreate(category="all", requested_length=5))
        self.assertIn("verified records", str(ctx.exception).lower())

    def test_02_single_verified_person_adaptive_format(self):
        """When exactly 1 person exists, system MUST NOT force multiple choice with fake names."""
        p = Person(
            name="Sarah Jenkins",
            relationship="Daughter",
            family_role="child",
            photo_url="/static/faces/sarah.jpg",
            bio="Visits every Sunday afternoon.",
        )
        self.db.add(p)
        self.db.commit()

        eligibility = QuizEligibilityService.check_eligibility(self.db)
        self.assertTrue(eligibility.has_enough_content)
        cat_people = next(c for c in eligibility.categories if c.category == "people")
        self.assertTrue(cat_people.is_eligible)
        # Multiple-choice requires at least 2 distinct people; 1 person supports yes_no and open_recall
        self.assertNotIn("multiple_choice", cat_people.supported_formats)
        self.assertIn("yes_no", cat_people.supported_formats)

        # Build questions deterministically
        questions = DeterministicQuizBuilder.build_questions_for_category(
            self.db, category="people", difficulty="gentle", max_questions=5
        )
        self.assertGreater(len(questions), 0)
        for q in questions:
            # Must NOT be multiple choice with fake people!
            self.assertIn(q["question_format"], ("yes_no", "open_recall"))
            if q["question_format"] == "yes_no":
                self.assertEqual(q["options"], ["Yes", "No", "I'm not sure"])
            self.assertEqual(q["correct_answer"], "Yes")

    def test_03_two_verified_people_multiple_choice_and_photo_matching(self):
        """With 2 verified people, multiple choice uses strictly available 2 options (never 4 fake)."""
        p1 = Person(name="Sarah", relationship="Daughter", photo_url="/sarah.jpg")
        p2 = Person(name="Robert", relationship="Brother", photo_url="/robert.jpg")
        self.db.add_all([p1, p2])
        self.db.commit()

        eligibility = QuizEligibilityService.check_eligibility(self.db)
        cat_people = next(c for c in eligibility.categories if c.category == "people")
        self.assertIn("multiple_choice", cat_people.supported_formats)
        self.assertIn("photo_matching", cat_people.supported_formats)

        questions = DeterministicQuizBuilder.build_questions_for_category(
            self.db, category="people", difficulty="standard", max_questions=5
        )
        mc_questions = [q for q in questions if q["question_format"] == "multiple_choice"]
        self.assertGreater(len(mc_questions), 0)
        for q in mc_questions:
            # Exactly 2 options from verified records!
            self.assertEqual(len(q["options"]), 2)
            self.assertIn("Sarah", q["options"])
            self.assertIn("Robert", q["options"])

    def test_04_several_people_distractor_bounds(self):
        """With 5 people, multiple choice picks up to 4 options strictly from DB."""
        names = ["Alice", "Bob", "Charlie", "Diana", "Edward"]
        for n in names:
            self.db.add(Person(name=n, relationship="Family", photo_url=f"/{n.lower()}.jpg"))
        self.db.commit()

        questions = DeterministicQuizBuilder.build_questions_for_category(
            self.db, category="people", difficulty="standard", max_questions=5
        )
        for q in questions:
            if q["question_format"] == "multiple_choice":
                self.assertLessEqual(len(q["options"]), 4)
                for opt in q["options"]:
                    self.assertIn(opt, names)

    def test_05_person_without_photo_text_questions_only(self):
        """A person without photo generates relationship or name text questions, not photo recognition."""
        p = Person(name="Dr. Hayes", relationship="Primary Care Doctor", photo_url=None)
        self.db.add(p)
        self.db.commit()

        questions = DeterministicQuizBuilder.build_questions_for_category(
            self.db, category="people", difficulty="gentle", max_questions=5
        )
        for q in questions:
            self.assertIsNone(q["media_url"])

    def test_06_duplicate_names_deduplicated_as_distractors(self):
        """Duplicate names in records must not produce duplicate multiple-choice options."""
        p1 = Person(name="Mary", relationship="Sister")
        p2 = Person(name="Mary", relationship="Cousin") # Same name
        p3 = Person(name="John", relationship="Brother")
        self.db.add_all([p1, p2, p3])
        self.db.commit()

        distractors = DistractorService.get_person_distractors(self.db, p1, max_count=3)
        # Should only include John, not duplicate Mary
        distractor_names = [d.name for d in distractors]
        self.assertEqual(distractor_names, ["John"])

    # -------------------------------------------------------------
    # 2. ADAPTIVE QUESTION FORMATS & BOUNDS
    # -------------------------------------------------------------
    def test_07_requested_session_length_bounded_by_available_records(self):
        """If user asks for 10 questions but only 2 records exist, session length is capped at 2."""
        p1 = Person(name="Sarah", relationship="Daughter", photo_url="/sarah.jpg")
        self.db.add(p1)
        self.db.commit()

        session = QuizSessionService.create_session(
            self.db, QuizSessionCreate(category="people", requested_length=10)
        )
        self.assertLessEqual(session.total_questions, 2)
        self.assertGreater(session.total_questions, 0)

    def test_08_memory_location_question_grounding(self):
        """Memory location questions use verified locations and never invent cities."""
        m1 = Memory(title="Beach Picnic", location="Cannon Beach, Oregon", era="1990s")
        m2 = Memory(title="Mountain Hike", location="Mount Rainier", era="2000s")
        self.db.add_all([m1, m2])
        self.db.commit()

        questions = DeterministicQuizBuilder.build_questions_for_category(
            self.db, category="places", difficulty="standard", max_questions=5
        )
        for q in questions:
            if q["question_format"] == "multiple_choice":
                for opt in q["options"]:
                    self.assertIn(opt, ["Cannon Beach, Oregon", "Mount Rainier"])

    # -------------------------------------------------------------
    # 3. SECRET KEY PROTECTION & CLIENT PAYLOAD PRIVACY
    # -------------------------------------------------------------
    def test_09_correct_answers_withheld_from_client_before_submission(self):
        """Client payload must not leak correct_answer or full explanation before answering."""
        p1 = Person(name="Sarah", relationship="Daughter", photo_url="/sarah.jpg")
        p2 = Person(name="Robert", relationship="Brother", photo_url="/robert.jpg")
        self.db.add_all([p1, p2])
        self.db.commit()

        session = QuizSessionService.create_session(
            self.db, QuizSessionCreate(category="people", requested_length=2)
        )
        state = QuizSessionService.get_session_state(self.db, session.id)
        self.assertIsNotNone(state.current_question)

        # Client question must NOT contain secret answer or explanation!
        self.assertIsNone(state.current_question.correct_answer)
        self.assertIsNone(state.current_question.explanation)

    # -------------------------------------------------------------
    # 4. ANSWER SUBMISSIONS & SCORING
    # -------------------------------------------------------------
    def test_10_multiple_choice_correct_answer(self):
        """Submitting the exact correct multiple-choice option marks it correct."""
        p1 = Person(name="Sarah", relationship="Daughter", photo_url="/sarah.jpg")
        p2 = Person(name="Robert", relationship="Brother", photo_url="/robert.jpg")
        self.db.add_all([p1, p2])
        self.db.commit()

        session = QuizSessionService.create_session(
            self.db, QuizSessionCreate(category="people", requested_length=1)
        )
        # Find the question in DB to know the correct answer
        q_db = self.db.query(QuizQuestion).filter_by(session_id=session.id).first()

        res = QuizSessionService.submit_answer(self.db, session.id, q_db.correct_answer)
        self.assertTrue(res.is_correct)
        self.assertFalse(res.is_uncertain)
        self.assertIn(q_db.correct_answer, res.feedback_message)

    def test_11_uncertain_response_never_penalized(self):
        """Selecting 'I'm not sure' marks uncertain and is_correct=None (not False)."""
        p1 = Person(name="Sarah", relationship="Daughter", photo_url="/sarah.jpg")
        self.db.add(p1)
        self.db.commit()

        session = QuizSessionService.create_session(
            self.db, QuizSessionCreate(category="people", requested_length=1)
        )
        res = QuizSessionService.submit_answer(self.db, session.id, "I'm not sure")
        self.assertIsNone(res.is_correct)
        self.assertTrue(res.is_uncertain)
        self.assertIn("valuable", res.feedback_message.lower())

    def test_12_open_recall_semantic_normalization_and_aliases(self):
        """Open recall matches with case-insensitivity, stripped punctuation, and family relationships."""
        p = Person(name="Eleanor Vance", relationship="Grandmother")

        # Test exact match
        matched, uncertain = SemanticMatcher.evaluate("Eleanor Vance", target_person=p)
        self.assertTrue(matched)
        self.assertFalse(uncertain)

        # Test first name only
        matched, _ = SemanticMatcher.evaluate("Eleanor", target_person=p)
        self.assertTrue(matched)

        # Test lowercase with prefix "my grandmother"
        matched, _ = SemanticMatcher.evaluate("my grandmother", target_person=p)
        self.assertTrue(matched)

        # Test uncertain input
        matched, uncertain = SemanticMatcher.evaluate("I don't remember", target_person=p)
        self.assertIsNone(matched)
        self.assertTrue(uncertain)

    def test_13_progressive_hints_unlocking(self):
        """Requesting hints unlocks progressive levels without changing answer or score."""
        p = Person(name="Sarah", relationship="Daughter", bio="Loves gardening.", photo_url="/s.jpg")
        self.db.add(p)
        self.db.commit()

        session = QuizSessionService.create_session(
            self.db, QuizSessionCreate(category="people", requested_length=1)
        )
        hint1 = QuizSessionService.unlock_hint(self.db, session.id)
        self.assertEqual(hint1.hint_level, 1)
        self.assertTrue(len(hint1.hint_text) > 0)

        hint2 = QuizSessionService.unlock_hint(self.db, session.id)
        self.assertEqual(hint2.hint_level, 2)

        # Check in session state
        state = QuizSessionService.get_session_state(self.db, session.id)
        self.assertEqual(len(state.current_question.unlocked_hints), 2)
        self.assertEqual(state.current_question.hints_used, 2)

    def test_14_answer_reveal_lifecycle(self):
        """Revealing answer shows verified record and marks revealed without negative score."""
        p = Person(name="Sarah", relationship="Daughter", photo_url="/s.jpg")
        self.db.add(p)
        self.db.commit()

        session = QuizSessionService.create_session(
            self.db, QuizSessionCreate(category="people", requested_length=1)
        )
        rev = QuizSessionService.reveal_answer(self.db, session.id)
        self.assertEqual(rev.correct_answer, "Yes" if "Yes" in rev.correct_answer else "Sarah")
        self.assertTrue(len(rev.explanation) > 0)

        q_db = self.db.query(QuizQuestion).filter_by(session_id=session.id).first()
        self.assertEqual(q_db.status, "revealed")
        self.assertTrue(q_db.revealed_answer)
        self.assertIsNone(q_db.is_correct)

    def test_15_duplicate_answer_blocked(self):
        """Attempting to answer a question that was already answered raises ValueError."""
        p = Person(name="Sarah", relationship="Daughter", photo_url="/s.jpg")
        self.db.add(p)
        self.db.commit()

        session = QuizSessionService.create_session(
            self.db, QuizSessionCreate(category="people", requested_length=1)
        )
        QuizSessionService.submit_answer(self.db, session.id, "Yes")
        with self.assertRaises(ValueError):
            QuizSessionService.submit_answer(self.db, session.id, "Yes")

    def test_16_session_completion_summary_and_disclaimer(self):
        """Completed session summary contains transparent counts and strict non-diagnostic disclaimer."""
        p1 = Person(name="Sarah", relationship="Daughter", photo_url="/s1.jpg")
        p2 = Person(name="Robert", relationship="Brother", photo_url="/s2.jpg")
        self.db.add_all([p1, p2])
        self.db.commit()

        session = QuizSessionService.create_session(
            self.db, QuizSessionCreate(category="people", requested_length=2)
        )
        # Answer Q1
        QuizSessionService.submit_answer(self.db, session.id, "Sarah")
        # Advance to Q2
        QuizSessionService.next_question(self.db, session.id)
        # Skip Q2
        QuizSessionService.skip_question(self.db, session.id)
        # Complete session
        final_state = QuizSessionService.next_question(self.db, session.id)

        self.assertTrue(final_state.is_completed)
        self.assertEqual(final_state.status, "completed")
        self.assertIsNotNone(final_state.summary)
        summary = final_state.summary
        self.assertEqual(summary["total_questions"], 2)
        self.assertEqual(summary["skipped_count"], 1)
        # Disclaimer must explicitly disclaim medical diagnosis
        self.assertIn("not a diagnostic or medical assessment", summary["disclaimer"].lower())

    def test_17_text_normalization_helper(self):
        """Text normalizer strips punctuation and common prefixes."""
        self.assertEqual(normalize_text("Dr. Alice Smith!"), "alice smith")
        self.assertEqual(normalize_text("  My Daughter  "), "daughter")
        self.assertEqual(normalize_text("The Lake Cabin"), "lake cabin")

    def test_18_isolated_history_retrieval(self):
        """Completed sessions are retrievable via history endpoint."""
        p = Person(name="Sarah", relationship="Daughter", photo_url="/s.jpg")
        self.db.add(p)
        self.db.commit()

        session = QuizSessionService.create_session(
            self.db, QuizSessionCreate(category="people", requested_length=1)
        )
        QuizSessionService.submit_answer(self.db, session.id, "Yes")
        QuizSessionService.next_question(self.db, session.id)

        hist = QuizSessionService.get_history(self.db, limit=5)
        self.assertEqual(len(hist), 1)
        self.assertEqual(hist[0].session_id, session.id)
        self.assertEqual(hist[0].total_questions, 1)

    def test_19_api_endpoints_full_lifecycle(self):
        """Tests complete REST API lifecycle via FastAPI router handlers directly."""
        from app.api.v1.endpoints.quiz import (
            get_quiz_availability,
            create_quiz_session,
            get_quiz_session,
            request_quiz_hint,
            submit_quiz_answer,
            advance_to_next_question,
            get_quiz_history,
        )
        from app.schemas.quiz import QuizSessionCreate, QuizAnswerSubmit

        # 1. Add sample verified person
        p = Person(name="Sarah Jenkins", relationship="Daughter", photo_url="/sarah.jpg")
        self.db.add(p)
        self.db.commit()

        # 2. GET /availability
        avail = get_quiz_availability(db=self.db)
        self.assertTrue(avail.has_enough_content)
        self.assertGreater(avail.total_eligible_questions, 0)

        # 3. POST /sessions
        session_state = create_quiz_session(
            payload=QuizSessionCreate(
                category="people",
                difficulty="gentle",
                requested_length=1,
            ),
            db=self.db,
        )
        self.assertEqual(session_state.total_questions, 1)
        self.assertIsNotNone(session_state.current_question)
        # Secret answer must NOT be in client question response
        self.assertIsNone(session_state.current_question.correct_answer)

        # 4. POST /sessions/{id}/hint
        session_id = session_state.session_id
        hint_res = request_quiz_hint(session_id=session_id, db=self.db)
        self.assertEqual(hint_res.hint_level, 1)

        # 5. POST /sessions/{id}/answer with "I'm not sure"
        ans_res = submit_quiz_answer(
            session_id=session_id,
            payload=QuizAnswerSubmit(answer="I'm not sure"),
            db=self.db,
        )
        self.assertTrue(ans_res.is_uncertain)
        self.assertIsNone(ans_res.is_correct)

        # 6. POST /sessions/{id}/next
        final_state = advance_to_next_question(session_id=session_id, db=self.db)
        self.assertTrue(final_state.is_completed)
        self.assertIsNotNone(final_state.summary)

        # 7. GET /history
        hist_list = get_quiz_history(limit=5, db=self.db)
        self.assertEqual(len(hist_list), 1)
        self.assertEqual(hist_list[0].session_id, session_id)

    def test_20_gemini_offline_safety_guarantee(self):
        """When Gemini is offline or returns invalid output, deterministic questions strictly enforce DB grounding."""
        p = Person(name="Eleanor", relationship="Mother", photo_url="/e.jpg")
        self.db.add(p)
        self.db.commit()

        # Build questions without Gemini API Key
        questions = DeterministicQuizBuilder.build_questions_for_category(
            self.db, category="people", difficulty="gentle", max_questions=5
        )
        self.assertGreater(len(questions), 0)
        for q in questions:
            # Correct answer must strictly match DB record
            self.assertIn(q["correct_answer"], ("Yes", "Eleanor"))
            self.assertEqual(q["correct_source_id"], p.id)
            self.assertIn("Eleanor", q["explanation"])


if __name__ == "__main__":
    unittest.main()

