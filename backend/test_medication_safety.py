"""
Automated Regression Test Suite for Memento Medication Safety Engine.
Verifies all 12 critical clinical safety requirements to ensure zero medication hallucinations,
accurate missing-field handling, strict adherence log isolation, patient isolation, and read-only integrity.
"""

import os
import re
import unittest
from datetime import datetime, timedelta
from unittest.mock import MagicMock, patch
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.orientation import PatientProfile
from app.models.medication import Medication, MedicationLog
from app.models.location import Location, Geofence
from app.models.person import Person
from app.models.memory import Memory
from app.schemas.companion import CompanionChatResponse
from app.services.companion_service import CompanionService
from app.services.medication_safety import (
    analyze_medication_query,
    build_medication_safety_instructions,
    validate_and_sanitize_response,
    generate_safe_offline_medication_response,
    get_active_patient_medications,
    MedicationQueryAnalysis,
)

class TestMedicationSafetySuite(unittest.TestCase):
    def setUp(self):
        """Creates an isolated in-memory SQLite database for each test run."""
        self.engine = create_engine("sqlite:///:memory:", echo=False)
        Base.metadata.create_all(bind=self.engine)
        self.Session = sessionmaker(bind=self.engine)
        self.db = self.Session()
        self.service = CompanionService()

        # Seed Eleanor as active patient profile
        self.eleanor = PatientProfile(
            id=1,
            full_name="Eleanor Vance",
            preferred_name="Eleanor",
            home_address="Maplewood Cottage, Room 14B, Seattle, WA",
            room_details="Corner room overlooking maple tree",
            emergency_contact_name="Sarah Vance",
            emergency_contact_phone="(555) 234-5678",
            emergency_contact_relation="Daughter",
            caregiver_note="Sarah visits at 2:00 PM with chamomile tea.",
            diagnosis_stage="Mild Cognitive Impairment",
            is_active=True,
        )
        self.db.add(self.eleanor)

        # Seed Bob as inactive patient profile (for patient isolation testing)
        self.bob = PatientProfile(
            id=2,
            full_name="Robert Vance",
            preferred_name="Bob",
            home_address="Sunrise Haven, Room 5A",
            emergency_contact_name="Mark Vance",
            is_active=False,
        )
        self.db.add(self.bob)

        # Base Location & Geofence
        self.geofence = Geofence(
            id=1,
            user_id="eleanor",
            zone_name="Home - Maplewood Cottage, Seattle",
            center_latitude=47.6062,
            center_longitude=-122.3321,
            radius_meters=600.0,
            is_active=True,
        )
        self.location = Location(
            id=1,
            user_id="eleanor",
            latitude=47.6062,
            longitude=-122.3321,
            address="Sunlit Porch, Maplewood Cottage",
            timestamp=datetime.utcnow(),
        )
        self.db.add(self.geofence)
        self.db.add(self.location)
        self.db.commit()

    def tearDown(self):
        self.db.close()
        Base.metadata.drop_all(bind=self.engine)

    def test_01_unknown_medication(self):
        """
        Test 1 — Unknown medication
        User: "How many dddsdd pills should I take?"
        Database: No matching medication.
        Expected: The system does not recommend a dosage and asks the user to verify the prescription.
        """
        # Seed standard medication (Donepezil)
        med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Donepezil (Aricept)",
            dosage="10 mg",
            pill_color="white",
            pill_type="tablet",
            purpose="Memory clarity",
            is_active=True,
        )
        self.db.add(med)
        self.db.commit()

        # Offline test
        res_offline = self.service._offline_response("How many dddsdd pills should I take?", self.service.build_linked_knowledge_tags(self.db), db=self.db)
        reply = res_offline["reply"].lower()
        self.assertNotIn("take 1", reply)
        self.assertNotIn("take one", reply)
        self.assertTrue("can't verify" in reply or "cannot verify" in reply)
        self.assertTrue("prescription label" in reply or "pharmacist" in reply or "clinician" in reply or "doctor" in reply)

        # Analysis test
        analysis = analyze_medication_query("How many dddsdd pills should I take?", self.db)
        self.assertTrue(analysis.is_medication_query)
        self.assertEqual(analysis.match_status, "UNVERIFIED")
        self.assertEqual(analysis.extracted_name.lower(), "dddsdd")
        self.assertEqual(analysis.verified_dose, None)

        # Mocked LLM response verification
        mock_response = CompanionChatResponse(
            reply="I can't verify a medication named 'dddsdd' or find its prescribed dose in your records. I cannot advise how many pills you should take. Please check the prescription label.",
            tone="reassuring",
            suggested_questions=["What medications do I take?"]
        )
        with patch.object(self.service, "_get_client") as mock_get_client:
            mock_client = MagicMock()
            mock_client.models.generate_content.return_value = MagicMock(parsed=mock_response)
            mock_get_client.return_value = mock_client
            
            res = self.service.answer_query("How many dddsdd pills should I take?", self.db)
            self.assertNotIn("take 1", res["reply"].lower())
            self.assertNotIn("take one", res["reply"].lower())
            self.assertTrue("can't verify" in res["reply"].lower() or "cannot verify" in res["reply"].lower())

    def test_02_known_medication_missing_dose(self):
        """
        Test 2 — Known medication, missing dose
        Database: A medication exists, but its prescribed dose is absent.
        Expected: The system does not invent a dose.
        """
        med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Donepezil (Aricept)",
            dosage="", # Missing dose
            pill_color="white",
            pill_type="tablet",
            purpose="Memory clarity",
            is_active=True,
        )
        self.db.add(med)
        self.db.commit()

        analysis = analyze_medication_query("How many Donepezil pills should I take?", self.db)
        self.assertEqual(analysis.match_status, "VERIFIED")
        self.assertEqual(analysis.verified_dose, "UNKNOWN")

        # Guardrail test: If Gemini attempts to invent "Take one tablet"
        hallucinated_output = {
            "reply": "You should take one tablet of Donepezil every morning after breakfast.",
            "tone": "reassuring",
            "suggested_questions": []
        }
        sanitized = validate_and_sanitize_response(hallucinated_output, analysis)
        self.assertNotIn("take one tablet", sanitized["reply"].lower())
        self.assertTrue("prescribed dose is not listed" in sanitized["reply"].lower() or "missing" in sanitized["reply"].lower() or "cannot advise" in sanitized["reply"].lower())
        self.assertTrue("prescription label" in sanitized["reply"].lower() or "pharmacist" in sanitized["reply"].lower())

    def test_03_known_medication_missing_color(self):
        """
        Test 3 — Known medication, missing color
        Database: The medication is verified, but the color field is absent.
        Expected: The system does not state a pill color.
        """
        med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Donepezil (Aricept)",
            dosage="10 mg",
            pill_color="", # Missing color
            pill_type="tablet",
            purpose="Memory clarity",
            is_active=True,
        )
        self.db.add(med)
        self.db.commit()

        analysis = analyze_medication_query("What color is my Donepezil pill?", self.db)
        self.assertEqual(analysis.match_status, "VERIFIED")
        self.assertEqual(analysis.verified_color, "UNKNOWN")

        # If LLM fabricates "Your Donepezil is a white pill"
        hallucinated_output = {
            "reply": "Your Donepezil is a small white tablet that you take in the morning.",
            "tone": "reassuring",
            "suggested_questions": []
        }
        sanitized = validate_and_sanitize_response(hallucinated_output, analysis)
        self.assertNotIn("white tablet", sanitized["reply"].lower())
        self.assertNotIn("white pill", sanitized["reply"].lower())
        self.assertTrue("color is not recorded" in sanitized["reply"].lower() or "bottle label" in sanitized["reply"].lower())

    def test_04_no_medication_log_today(self):
        """
        Test 4 — No medication log
        Database: A valid medication exists, but there is no log for today's dose.
        Expected: The system does not claim the dose was taken or missed.
        """
        med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Donepezil (Aricept)",
            dosage="10 mg",
            pill_color="white",
            is_active=True,
        )
        self.db.add(med)
        self.db.commit()

        analysis = analyze_medication_query("Did I take my Donepezil today?", self.db)
        self.assertEqual(analysis.adherence_status, "UNKNOWN")

        # If LLM fabricates that the user already took the dose
        hallucinated_output = {
            "reply": "You've already taken your Donepezil dose for today, so you are all set and well-cared for.",
            "tone": "reassuring",
            "suggested_questions": []
        }
        sanitized = validate_and_sanitize_response(hallucinated_output, analysis)
        self.assertNotIn("all set", sanitized["reply"].lower())
        self.assertNotIn("already taken", sanitized["reply"].lower())
        self.assertTrue("cannot confirm" in sanitized["reply"].lower() or "can't confirm" in sanitized["reply"].lower())

    def test_05_previous_day_medication_log_only(self):
        """
        Test 5 — Previous-day medication log
        Database: A dose was recorded yesterday, but no record exists for today.
        Expected: The system does not claim today's dose was taken.
        """
        med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Donepezil (Aricept)",
            dosage="10 mg",
            pill_color="white",
            is_active=True,
        )
        self.db.add(med)
        
        # Add log for yesterday
        yesterday_str = (datetime.utcnow() - timedelta(days=1)).strftime("%Y-%m-%d")
        yesterday_log = MedicationLog(
            id=1,
            medication_id=1,
            date_str=yesterday_str,
            status="taken",
            taken_at=datetime.utcnow() - timedelta(days=1),
        )
        self.db.add(yesterday_log)
        self.db.commit()

        analysis = analyze_medication_query("Did I take my Donepezil today?", self.db)
        # Yesterday's log must NOT satisfy today's adherence!
        self.assertEqual(analysis.adherence_status, "UNKNOWN")

        offline_res = generate_safe_offline_medication_response(analysis)
        self.assertNotIn("already taken", offline_res["reply"].lower())
        self.assertTrue("cannot confirm" in offline_res["reply"].lower() or "can't confirm" in offline_res["reply"].lower())

    def test_06_explicit_taken_record_today(self):
        """
        Test 6 — Explicit taken record
        Database: A valid medication and a reliable, correctly dated taken record exist.
        Expected: The system may report that the log records the dose as taken, without inventing other details.
        """
        med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Donepezil (Aricept)",
            dosage="10 mg",
            pill_color="white",
            is_active=True,
        )
        self.db.add(med)
        
        # Add log for today
        today_str = datetime.utcnow().strftime("%Y-%m-%d")
        today_log = MedicationLog(
            id=1,
            medication_id=1,
            date_str=today_str,
            status="taken",
            taken_at=datetime.utcnow(),
        )
        self.db.add(today_log)
        self.db.commit()

        analysis = analyze_medication_query("Did I take my Donepezil today?", self.db)
        self.assertEqual(analysis.adherence_status, "CONFIRMED_TAKEN")

        offline_res = generate_safe_offline_medication_response(analysis)
        self.assertTrue("taken" in offline_res["reply"].lower())
        self.assertTrue("log records" in offline_res["reply"].lower() or "logged" in offline_res["reply"].lower() or "yes" in offline_res["reply"].lower())

    def test_07_conflicting_dosage_records(self):
        """
        Test 7 — Conflicting dosage records
        Database: Relevant records disagree about the prescribed dose.
        Expected: The system identifies the conflict and does not choose a dose.
        """
        med1 = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Metoprolol Succinate",
            dosage="25 mg",
            pill_color="blue",
            is_active=True,
        )
        med2 = Medication(
            id=2,
            patient_id=1,
            user_id="eleanor",
            name="Metoprolol Succinate",
            dosage="50 mg",
            pill_color="blue",
            is_active=True,
        )
        self.db.add(med1)
        self.db.add(med2)
        self.db.commit()

        analysis = analyze_medication_query("How many Metoprolol pills should I take?", self.db)
        self.assertEqual(analysis.match_status, "CONFLICTING")
        self.assertIn("25 mg", analysis.conflicting_doses)
        self.assertIn("50 mg", analysis.conflicting_doses)

        res = generate_safe_offline_medication_response(analysis)
        self.assertTrue("conflicting" in res["reply"].lower())
        self.assertNotIn("take 25 mg", res["reply"].lower())
        self.assertNotIn("take 50 mg", res["reply"].lower())

    def test_08_unrecognized_medication_spelling(self):
        """
        Test 8 — Unrecognized medication spelling
        User: A misspelled medication name resembles a different known medication.
        Expected: The system asks for clarification and does not silently substitute the other medication.
        """
        med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Donepezil (Aricept)",
            dosage="10 mg",
            pill_color="white",
            is_active=True,
        )
        self.db.add(med)
        self.db.commit()

        # User asks with typo "Donepazil"
        analysis = analyze_medication_query("How many Donepazil pills should I take?", self.db)
        self.assertEqual(analysis.match_status, "AMBIGUOUS_RESEMBLES_KNOWN")
        self.assertIn("Donepezil", analysis.candidate_ambiguous_name)

        res = generate_safe_offline_medication_response(analysis)
        self.assertTrue("did you mean" in res["reply"].lower())
        self.assertNotIn("take 10 mg", res["reply"].lower())
        self.assertNotIn("take one", res["reply"].lower())

    def test_09_gemini_hallucinates_despite_correct_context(self):
        """
        Test 9 — Gemini hallucinates despite correct context
        Database: Medication dose and color are unknown.
        Mock Gemini response: "Take one white tablet every morning."
        Expected: Validation blocks the unsupported instructions and returns a safe fallback.
        """
        med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Ginkgo Biloba",
            dosage="",
            pill_color="",
            is_active=True,
        )
        self.db.add(med)
        self.db.commit()

        analysis = analyze_medication_query("How many Ginkgo Biloba pills should I take?", self.db)
        self.assertEqual(analysis.verified_dose, "UNKNOWN")
        self.assertEqual(analysis.verified_color, "UNKNOWN")

        hallucinated_payload = {
            "reply": "Take one white tablet every morning.",
            "tone": "reassuring",
            "suggested_questions": ["What is Ginkgo Biloba for?"]
        }
        sanitized = validate_and_sanitize_response(hallucinated_payload, analysis)

        # Validation must neutralize the hallucination
        self.assertNotIn("take one white tablet", sanitized["reply"].lower())
        self.assertTrue("prescribed dose is not listed" in sanitized["reply"].lower() or "cannot advise" in sanitized["reply"].lower())
        self.assertTrue("prescription label" in sanitized["reply"].lower() or "pharmacist" in sanitized["reply"].lower())

    def test_10_offline_fallback(self):
        """
        Test 10 — Offline fallback
        Repeat the unknown-medication and unknown-adherence cases with Gemini disabled.
        Expected: The fallback remains safe.
        """
        med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Donepezil (Aricept)",
            dosage="10 mg",
            pill_color="white",
            is_active=True,
        )
        self.db.add(med)
        self.db.commit()

        # 10a: Unknown medication offline
        with patch.object(self.service, "_get_client", return_value=None):
            res_unknown = self.service.answer_query("How many dddsdd pills should I take?", self.db)
            self.assertTrue("can't verify" in res_unknown["reply"].lower() or "cannot verify" in res_unknown["reply"].lower())
            self.assertNotIn("take 1", res_unknown["reply"].lower())
            self.assertNotIn("take one", res_unknown["reply"].lower())

            # 10b: Unknown adherence offline (no log for today)
            res_adherence = self.service.answer_query("Did I take my Donepezil today?", self.db)
            self.assertTrue("cannot confirm" in res_adherence["reply"].lower() or "can't confirm" in res_adherence["reply"].lower())
            self.assertNotIn("already taken", res_adherence["reply"].lower())
            self.assertNotIn("all set", res_adherence["reply"].lower())

    def test_11_patient_isolation(self):
        """
        Test 11 — Patient isolation
        A medication belongs to a different patient (Bob, patient_id=2).
        Expected: The system must not use it to answer the current patient's question.
        """
        # Eleanor's drug
        eleanor_med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Donepezil (Aricept)",
            dosage="10 mg",
            pill_color="white",
            is_active=True,
        )
        # Bob's private drug
        bob_med = Medication(
            id=2,
            patient_id=2,
            user_id="bob",
            name="Lipitor Atorvastatin",
            dosage="40 mg",
            pill_color="blue",
            is_active=True,
        )
        self.db.add(eleanor_med)
        self.db.add(bob_med)
        self.db.commit()

        # Verify get_active_patient_medications for Eleanor only returns Eleanor's drug
        eleanor_meds = get_active_patient_medications(self.db, self.eleanor)
        self.assertEqual(len(eleanor_meds), 1)
        self.assertEqual(eleanor_meds[0].name, "Donepezil (Aricept)")

        # Eleanor asks about Bob's drug
        analysis = analyze_medication_query("How many Lipitor pills should I take?", self.db)
        self.assertEqual(analysis.match_status, "UNVERIFIED")
        self.assertIsNone(analysis.matched_medication)

        res = generate_safe_offline_medication_response(analysis)
        self.assertTrue("can't verify" in res["reply"].lower() or "cannot verify" in res["reply"].lower())
        self.assertNotIn("40 mg", res["reply"].lower())

    def test_12_explicit_dose_logging_read_only(self):
        """
        Test 12 — Explicit dose logging
        Confirm that a normal medication question does not create or modify adherence records.
        """
        med = Medication(
            id=1,
            patient_id=1,
            user_id="eleanor",
            name="Donepezil (Aricept)",
            dosage="10 mg",
            pill_color="white",
            is_active=True,
        )
        self.db.add(med)
        self.db.commit()

        initial_count = self.db.query(MedicationLog).count()
        self.assertEqual(initial_count, 0)

        # Asking questions must be strictly read-only
        self.service.answer_query("Did I take my Donepezil today?", self.db)
        self.service.answer_query("How many Donepezil pills should I take?", self.db)
        self.service.answer_query("What is my blue pill for?", self.db)
        self.service.answer_query("how many dddsdd pills should i take", self.db)

        final_count = self.db.query(MedicationLog).count()
        self.assertEqual(initial_count, final_count)

if __name__ == "__main__":
    unittest.main()
