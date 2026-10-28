import os
import json
import logging
from datetime import datetime
from typing import Optional, List, Dict, Any
from dotenv import load_dotenv
from sqlalchemy.orm import Session

from google import genai
from google.genai import types

from app.models.memory import Memory
from app.models.person import Person
from app.models.orientation import PatientProfile, DailyRoutine
from app.models.medication import Medication, MedicationLog
from app.models.location import Location, Geofence
from app.schemas.companion import CompanionChatResponse
from app.models.calendar import CalendarEvent
from app.models.photo import PhotoUpload
from app.models.mood_checkin import MoodCheckIn
from app.services.medication_safety import (
    analyze_medication_query,
    build_medication_safety_instructions,
    validate_and_sanitize_response,
    generate_safe_offline_medication_response,
    get_active_patient_medications,
    MedicationQueryAnalysis,
)
from app.services.schedule_query_resolver import (
    analyze_schedule_query,
    build_schedule_grounding_xml,
    build_schedule_safety_instructions,
    ScheduleQueryAnalysis,
)
from app.services.calendar_service import get_merged_schedule

load_dotenv()
current_dir = os.path.dirname(os.path.abspath(__file__))
backend_dir = os.path.abspath(os.path.join(current_dir, "..", ".."))
load_dotenv(os.path.join(backend_dir, ".env"))

logger = logging.getLogger("memento.companion")
CANDIDATE_MODELS = [
    os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite"),
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-flash-latest",
]

class CompanionService:
    def __init__(self):
        self._client: Optional[genai.Client] = None
        self._cached_api_key: Optional[str] = None

    def _get_client(self) -> Optional[genai.Client]:
        """Dynamically retrieves or initializes the Google GenAI client if an API key is available."""
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key:
            return None

        if self._client is None or self._cached_api_key != api_key:
            try:
                self._client = genai.Client(api_key=api_key)
                self._cached_api_key = api_key
            except Exception as e:
                logger.error(f"Failed to initialize Google GenAI Client: {e}")
                return None

        return self._client

    def build_linked_knowledge_tags(self, db: Session) -> Dict[str, Any]:
        """
        Gathers and interlinks all personal data domains into structured semantic tags
        optimized for Google Gemini LLM reasoning and frontend retrieval.
        Covers: Patient Profile, Family & Care Circle, Medications & Adherence,
        Locations & Safe Geofences, Cherished Memories, and Daily Routines.
        """
        # 1. Patient Profile
        profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
        if not profile:
            profile = db.query(PatientProfile).first()

        patient_name = profile.preferred_name if profile and profile.preferred_name else None
        full_name = profile.full_name if profile and profile.full_name else patient_name
        gender = profile.gender if profile and profile.gender else None
        date_of_birth = profile.date_of_birth if profile and profile.date_of_birth else None
        age = profile.age if profile and profile.age is not None else None
        home_address = profile.home_address if profile and profile.home_address else None
        room_details = profile.room_details if profile and profile.room_details else None
        emergency_name = profile.emergency_contact_name if profile and profile.emergency_contact_name else None
        emergency_phone = profile.emergency_contact_phone if profile and profile.emergency_contact_phone else None
        emergency_relation = profile.emergency_contact_relation if profile and profile.emergency_contact_relation else None
        caregiver_note = profile.caregiver_note if profile and profile.caregiver_note else None
        diagnosis_stage = profile.diagnosis_stage if profile and profile.diagnosis_stage else None

        # 2. Locations & Safe Zones
        geofence = db.query(Geofence).filter(Geofence.is_active == True).first()
        safe_zone_name = geofence.zone_name if geofence else None
        safe_radius = f"{int(geofence.radius_meters)} meters" if geofence else None

        latest_location = db.query(Location).order_by(Location.timestamp.desc()).first()
        current_location_name = latest_location.address if latest_location and latest_location.address else None
        current_time_str = latest_location.timestamp.strftime("%I:%M %p") if latest_location and latest_location.timestamp else None

        recent_locations = (
            db.query(Location)
            .order_by(Location.timestamp.desc())
            .limit(6)
            .all()
        )
        recent_locations_chronological = list(reversed(recent_locations))

        # 3. Medications & Adherence (Strict patient isolation and verification)
        medications = get_active_patient_medications(db, profile)
        today_str = datetime.utcnow().strftime("%Y-%m-%d")
        logs = db.query(MedicationLog).filter(MedicationLog.date_str == today_str).all()
        log_map = {log.medication_id: log for log in logs if log.status == "taken"}

        # 4. Family & Care Circle
        people = db.query(Person).all()

        # 5. Daily Routines
        routines = db.query(DailyRoutine).order_by(DailyRoutine.order).all()

        # 6. Cherished Memories
        memories = db.query(Memory).order_by(Memory.id.asc()).all()

        # Build Categorized Structured Tag Objects for API & UI
        categories: Dict[str, List[Dict[str, Any]]] = {
            "profile": [],
            "family": [],
            "medications": [],
            "locations": [],
            "memories": [],
            "routines": [],
        }

        all_tag_strings: List[str] = []

        # Profile Tags
        if profile:
            categories["profile"].append({
                "tag": f"Patient: {full_name} ({patient_name or 'Patient'})",
                "type": "profile",
                "details": f"Diagnosis: {diagnosis_stage or 'Memory Support'} | Home: {home_address or 'Unspecified'} ({room_details or ''})"
            })
            if emergency_name:
                categories["profile"].append({
                    "tag": f"Primary Contact: {emergency_name} ({emergency_relation or 'Contact'})",
                    "type": "profile",
                    "details": f"Phone: {emergency_phone or 'Unlisted'} | Status: Active Care Contact"
                })
            if caregiver_note:
                categories["profile"].append({
                    "tag": "Caregiver Daily Note",
                    "type": "profile",
                    "details": caregiver_note
                })
            all_tag_strings.append(f"Patient: {patient_name or full_name}")
            if home_address:
                all_tag_strings.append(f"Safe Home: {home_address}")
            if emergency_name:
                all_tag_strings.append(f"Emergency Contact: {emergency_name} ({emergency_relation or 'Contact'})")

        # Location Tags
        if current_location_name:
            categories["locations"].append({
                "tag": f"Current Location: {current_location_name}",
                "type": "location",
                "details": f"Status: Inside monitored area (Updated: {current_time_str or 'Recently'})"
            })
            all_tag_strings.append(f"Location: {current_location_name}")
        if safe_zone_name:
            categories["locations"].append({
                "tag": f"Safe Geofence: {safe_zone_name}",
                "type": "location",
                "details": f"Safe Zone Boundary: {safe_radius or 'Active'} around home base"
            })
            all_tag_strings.append(f"Safe Zone: {safe_zone_name}")
        if recent_locations_chronological:
            valid_addrs = [loc.address for loc in recent_locations_chronological if loc.address]
            if valid_addrs:
                places_summary = " -> ".join(valid_addrs)
                categories["locations"].append({
                    "tag": "Recent Journey Stops",
                    "type": "location",
                    "details": places_summary
                })

        # Medication Tags
        doctor_name = None
        med_summary_lines = []
        pill_recognition_lines = []
        for m in medications:
            taken = m.id in log_map
            status_text = "CONFIRMED_TAKEN" if taken else "UNKNOWN (No dose log recorded for today)"
            pill_desc = f"{m.pill_color.capitalize()} {m.pill_type}" if m.pill_color and m.pill_type else (m.pill_type or "tablet")
            if m.prescribed_by and not doctor_name:
                doctor_name = m.prescribed_by
            
            tag_name = f"Medication: {m.name} ({m.dosage or 'Dose Unrecorded'})"
            details = f"{pill_desc} | For: {m.purpose or 'General health'} | Time: {m.time_of_day or 'Daily'} at {m.scheduled_time or 'Scheduled'} | Status: {status_text} | Prescribed by: {m.prescribed_by or 'Clinician'}"
            categories["medications"].append({
                "tag": tag_name,
                "type": "medication",
                "id": m.id,
                "pill_color": m.pill_color,
                "status": status_text,
                "details": details,
            })
            all_tag_strings.append(f"{m.name} ({m.pill_color.capitalize() if m.pill_color else 'Unknown appearance'} - {m.purpose or 'Regimen'})")
            med_summary_lines.append(
                f'<tag type="medication" id="{m.id}" name="{m.name}" dose="{m.dosage or "UNKNOWN"}" '
                f'pill_color="{m.pill_color or "UNKNOWN"}" pill_type="{m.pill_type or "tablet"}" '
                f'purpose="{m.purpose or "UNKNOWN"}" schedule="{m.time_of_day or "Daily"} ({m.scheduled_time or "UNSPECIFIED"})" '
                f'with_food="{"Yes" if m.with_food else "No"}" instructions="{m.instructions or "UNKNOWN"}" '
                f'prescribed_by="{m.prescribed_by or "Clinician"}" today_adherence="{status_text}" />'
            )
            if m.pill_color:
                pill_recognition_lines.append(
                    f'<pill color="{m.pill_color.lower()}" maps_to="{m.name} ({m.dosage or "Dose unrecorded"}) - {m.purpose or "Care"}" />'
                )

        if doctor_name:
            categories["medications"].append({
                "tag": f"Doctor: {doctor_name} (Prescribing Physician)",
                "type": "doctor",
                "details": f"Supervises care and prescribes {patient_name or 'patient'}'s medical regimen."
            })
            all_tag_strings.append(f"Doctor: {doctor_name}")

        # Pill color index generated dynamically from verified records only
        pill_index_xml = ""
        if pill_recognition_lines:
            pill_index_xml = f"""    <!-- Cross-Reference Pill Recognition (Strictly From Verified Database Records) -->
    <pill_color_index>
      {"      ".join(pill_recognition_lines)}
    </pill_color_index>"""

        # Family & Care Circle Tags
        people_summary_lines = []
        for p in people:
            tag_name = f"Family: {p.name} ({p.relationship})"
            details = f"Role: {p.family_role or 'Family'} | Last seen: {p.last_seen or 'Recently'} | Bio: {p.bio or ''}"
            categories["family"].append({
                "tag": tag_name,
                "type": "family",
                "id": p.id,
                "name": p.name,
                "relationship": p.relationship,
                "details": details,
            })
            all_tag_strings.append(f"{p.name} ({p.relationship})")
            people_summary_lines.append(
                f'<tag type="person" id="{p.id}" name="{p.name}" relationship="{p.relationship}" '
                f'role="{p.family_role or ""}" last_seen="{p.last_seen or ""}" '
                f'phone="{p.phone_number or ""}" bio="{p.bio or ""}" '
                f'memories_summary="{p.key_memories_summary or ""}" />'
            )

        # Routines Tags
        routine_summary_lines = []
        for r in routines:
            status_text = "Completed" if r.completed else "Upcoming"
            tag_name = f"Routine: {r.time_str} - {r.title}"
            categories["routines"].append({
                "tag": tag_name,
                "type": "routine",
                "id": r.id,
                "details": f"{r.description or ''} | Status: {status_text}"
            })
            all_tag_strings.append(f"{r.time_str}: {r.title}")
            routine_summary_lines.append(
                f'<tag type="routine" id="{r.id}" time="{r.time_str}" title="{r.title}" '
                f'description="{r.description or ""}" completed="{r.completed}" />'
            )

        # Memory Vault Tags
        memory_summary_lines = []
        for m in memories:
            tag_name = f"Memory: {m.title} ({m.date_occurred or 'Milestone'})"
            categories["memories"].append({
                "tag": tag_name,
                "type": "memory",
                "id": m.id,
                "title": m.title,
                "location": m.location,
                "date": m.date_occurred,
                "details": f"Location: {m.location or ''} | Tagged: {m.tagged_people or ''} | Category: {m.category or ''}"
            })
            all_tag_strings.append(f"Memory: {m.title}")
            memory_summary_lines.append(
                f'<tag type="memory" id="{m.id}" title="{m.title}" date="{m.date_occurred or ""}" '
                f'era="{m.era or ""}" location="{m.location or ""}" category="{m.category or ""}" '
                f'tagged_people="{m.tagged_people or ""}" emotions="{m.emotions or ""}" '
                f'story="{m.ai_story or m.description or ""}" />'
            )

        # Format Semantic XML Grounding Context for LLMs
        recent_places_str = " -> ".join([loc.address for loc in recent_locations_chronological if loc.address])
        xml_blocks = [f'<linked_knowledge_tags patient="{patient_name or "Unregistered User"}">']

        if profile:
            gender_attr = f' gender="{gender}"' if gender else ""
            age_attr = f' age="{age} years old"' if age is not None else ""
            dob_attr = f' date_of_birth="{date_of_birth}"' if date_of_birth else ""
            xml_blocks.append(f"""  <!-- PATIENT & HOME LIVING SPACE -->
  <patient_identity>
    <tag type="patient" preferred_name="{patient_name or 'Unrecorded'}" full_name="{full_name or 'Unrecorded'}"{gender_attr}{age_attr}{dob_attr} diagnosis="{diagnosis_stage or 'Unrecorded'}" />
    <tag type="home" address="{home_address or 'Unrecorded'}" room="{room_details or 'Unrecorded'}" />
    <tag type="primary_caregiver" name="{emergency_name or 'Unrecorded'}" relationship="{emergency_relation or 'Unrecorded'}" phone="{emergency_phone or 'Unrecorded'}" />
    <tag type="caregiver_daily_note" note="{caregiver_note or 'None'}" />
  </patient_identity>""")
        else:
            xml_blocks.append("""  <!-- PATIENT & HOME LIVING SPACE -->
  <patient_identity>
    <notice>No patient profile has been created yet.</notice>
  </patient_identity>""")

        if current_location_name or safe_zone_name or recent_places_str:
            loc_tags = []
            if current_location_name:
                loc_tags.append(f'<tag type="current_location" place="{current_location_name}" status="Monitored Zone" updated="{current_time_str or "Recently"}" />')
            if safe_zone_name:
                loc_tags.append(f'<tag type="safe_geofence" zone_name="{safe_zone_name}" radius="{safe_radius or "Unspecified"}" status="Active" />')
            if recent_places_str:
                loc_tags.append(f'<tag type="recent_journey" path="{recent_places_str}" />')
            xml_blocks.append(f"""  <!-- GEOLOCATION & GEOFENCE SAFETY -->
  <safe_zones_and_location>
    {"    ".join(loc_tags)}
  </safe_zones_and_location>""")
        else:
            xml_blocks.append("""  <!-- GEOLOCATION & GEOFENCE SAFETY -->
  <safe_zones_and_location>
    <notice>No location records or safe-zone geofence configured yet.</notice>
  </safe_zones_and_location>""")

        if med_summary_lines:
            doc_tag = f'<tag type="prescribing_physician" name="{doctor_name}" role="Physician" />\n    ' if doctor_name else ""
            xml_blocks.append(f"""  <!-- MEDICATIONS & CLINICAL CARE REGIMEN -->
  <medications_and_health>
    {doc_tag}{"    ".join(med_summary_lines)}
{pill_index_xml}
  </medications_and_health>""")
        else:
            xml_blocks.append("""  <!-- MEDICATIONS & CLINICAL CARE REGIMEN -->
  <medications_and_health>
    <notice>No medications currently prescribed or recorded in the database.</notice>
  </medications_and_health>""")

        if people_summary_lines:
            xml_blocks.append(f"""  <!-- FAMILY TREE & IMPORTANT COMPANIONS -->
  <family_and_care_circle>
    {"    ".join(people_summary_lines)}
  </family_and_care_circle>""")
        else:
            xml_blocks.append("""  <!-- FAMILY TREE & IMPORTANT COMPANIONS -->
  <family_and_care_circle>
    <notice>No family members or care companions added yet.</notice>
  </family_and_care_circle>""")

        if routine_summary_lines:
            xml_blocks.append(f"""  <!-- TODAY'S SCHEDULE & ROUTINE -->
  <daily_schedule>
    {"    ".join(routine_summary_lines)}
  </daily_schedule>""")
        else:
            xml_blocks.append("""  <!-- TODAY'S SCHEDULE & ROUTINE -->
  <daily_schedule>
    <notice>No daily routines scheduled yet.</notice>
  </daily_schedule>""")

        if memory_summary_lines:
            xml_blocks.append(f"""  <!-- CHERISHED REMINISCENCE MEMORY VAULT -->
  <cherished_memories_vault>
    {"    ".join(memory_summary_lines)}
  </cherished_memories_vault>""")
        else:
            xml_blocks.append("""  <!-- CHERISHED REMINISCENCE MEMORY VAULT -->
  <cherished_memories_vault>
    <notice>No memories recorded in the vault yet.</notice>
  </cherished_memories_vault>""")

        xml_blocks.append("</linked_knowledge_tags>")
        xml_context = "\n".join(xml_blocks)

        return {
            "patient_name": patient_name,
            "total_tags": len(all_tag_strings),
            "categories": categories,
            "all_tags": all_tag_strings,
            "xml_context": xml_context,
            # Direct references for quick offline lookup
            "profile_data": {
                "patient_name": patient_name,
                "gender": gender,
                "date_of_birth": date_of_birth,
                "age": age,
                "home_address": home_address,
                "emergency_name": emergency_name,
                "emergency_phone": emergency_phone,
                "emergency_relation": emergency_relation,
                "current_location": current_location_name,
                "safe_zone": safe_zone_name,
                "doctor_name": doctor_name or "your clinician",
            },
            "medications_list": medications,
            "med_log_map": log_map,
            "people_list": people,
            "routines_list": routines,
            "memories_list": memories,
            "recent_locations": recent_locations_chronological,
        }

    def get_knowledge_tags(self, db: Session) -> Dict[str, Any]:
        """Public API method to fetch the linked knowledge tags."""
        data = self.build_linked_knowledge_tags(db)
        return {
            "patient_name": data["patient_name"],
            "total_tags": data["total_tags"],
            "categories": data["categories"],
            "all_tags": data["all_tags"],
            "xml_context_preview": data["xml_context"][:1000] + "\n...[truncated for preview]",
        }

    def build_database_context(self, db: Session, question: str = "") -> str:
        """Serialize useful patient records for chat grounding, including fields
        intentionally omitted from the compact linked-tag display (such as coordinates).
        Authentication secrets and quiz answer keys are never included.
        """
        profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
        if not profile:
            profile = db.query(PatientProfile).first()

        def records(model, fields, query=None):
            rows = (db.query(model) if query is None else query).all()
            return [{field: getattr(row, field, None) for field in fields} for row in rows]

        patient_meds = get_active_patient_medications(db, profile)
        patient_med_ids = [med.id for med in patient_meds]
        location_user_id = (profile.preferred_name if profile and profile.preferred_name else "eleanor")
        event_query = db.query(CalendarEvent)
        mood_query = db.query(MoodCheckIn)
        if profile:
            event_query = event_query.filter((CalendarEvent.patient_id == profile.id) | (CalendarEvent.patient_id.is_(None)))
            mood_query = mood_query.filter(MoodCheckIn.patient_id == profile.id)
        med_log_query = db.query(MedicationLog).filter(MedicationLog.medication_id.in_(patient_med_ids)) if patient_med_ids else db.query(MedicationLog).filter(MedicationLog.medication_id == -1)

        data = {
            "patient_profile": ({field: getattr(profile, field, None) for field in (
                "full_name", "preferred_name", "gender", "date_of_birth", "age",
                "home_address", "room_details", "emergency_contact_name",
                "emergency_contact_phone", "emergency_contact_relation",
                "caregiver_note", "diagnosis_stage",
            )} if profile else None),
            "people": records(Person, ("id", "name", "relationship", "gender", "date_of_birth", "age", "bio", "key_memories_summary", "last_seen", "family_role", "related_to", "generation")),
            "memories": records(Memory, ("id", "title", "description", "ai_story", "date_occurred", "era", "location", "latitude", "longitude", "category", "tagged_people", "emotions")),
            "locations": records(Location, ("id", "latitude", "longitude", "timestamp", "address"), db.query(Location).filter(Location.user_id == location_user_id).order_by(Location.timestamp.desc())),
            "safe_zones": records(Geofence, ("id", "center_latitude", "center_longitude", "radius_meters", "zone_name", "is_active"), db.query(Geofence).filter(Geofence.user_id == location_user_id)),
            "medications": [{field: getattr(row, field, None) for field in ("id", "name", "purpose", "dosage", "pill_type", "pill_color", "time_of_day", "scheduled_time", "with_food", "instructions", "prescribed_by", "is_active")} for row in patient_meds],
            "medication_logs": records(MedicationLog, ("medication_id", "date_str", "status", "taken_at", "logged_by"), med_log_query),
            "daily_routines": records(DailyRoutine, ("id", "time_str", "title", "description", "completed", "duration_minutes", "category", "is_enabled", "linked_person_id", "linked_medication_id", "linked_memory_id")),
            "calendar_events": records(CalendarEvent, ("id", "title", "description", "event_date", "start_time", "end_time", "duration_minutes", "is_all_day", "is_routine", "is_note", "is_annual", "category", "location", "latitude", "longitude", "linked_person_id"), event_query),
            "mood_checkins": records(MoodCheckIn, ("date_str", "mood", "note"), mood_query.order_by(MoodCheckIn.date_str.desc())),
            "photo_library": records(PhotoUpload, ("filename", "album", "captured_at")),
        }

        # The linked tags already provide a compact overview of every domain. Add
        # expanded records only for domains likely to answer this turn, keeping the
        # prompt small without making any domain unavailable to the conversation.
        domain_terms = {
            "people": ("family", "person", "people", "who", "wife", "husband", "daughter", "son", "sister", "brother", "friend", "caregiver", "doctor", "relative"),
            "memories": ("memory", "memories", "remember", "story", "past", "photo", "picture", "holiday", "trip", "childhood", "where did", "when did"),
            "locations": ("where", "location", "journey", "route", "place", "coordinate", "latitude", "longitude", "safe zone", "geofence"),
            "safe_zones": ("where am", "where is", "safe zone", "geofence", "home"),
            "medications": ("medication", "medicine", "medicines", "pill", "dose", "dosage", "prescription", "doctor", "taken", "tablet", "capsule"),
            "daily_routines": ("routine", "daily", "usually", "every day", "breakfast", "lunch", "dinner", "activity"),
            "calendar_events": ("schedule", "calendar", "appointment", "event", "today", "tomorrow", "yesterday", "week", "month", "visit", "meeting"),
            "mood_checkins": ("mood", "feeling", "felt", "sad", "happy", "anxious", "upset", "check-in", "checkin"),
            "photo_library": ("photo library", "uploaded photo", "album", "picture collection"),
        }
        normalized_question = question.lower()
        selected_domains = {
            domain for domain, terms in domain_terms.items()
            if any(term in normalized_question for term in terms)
        }
        if not selected_domains or any(term in normalized_question for term in ("everything", "all about", "tell me about", "what do you know", "overview")):
            selected_domains = set(domain_terms)

        context = {"patient_profile": data["patient_profile"]}
        context.update({domain: data[domain] for domain in selected_domains})
        return json.dumps(context, default=str, ensure_ascii=False)

    def answer_query(self, message: str, db: Session) -> dict:
        """
        Processes a conversation query using Google Gemini grounded in the patient's
        complete interlinked knowledge graph: Family, Memories, Medications, Locations,
        Home, and Daily Routines formatted as semantic LLM tags, reinforced by deterministic
        medication safety analysis and server-side response validation.
        """
        # 1. Deterministic pre-request safety analyses
        analysis = analyze_medication_query(message, db)
        med_safety_prompt = build_medication_safety_instructions(analysis)

        # Build comprehensive linked knowledge tags
        kb = self.build_linked_knowledge_tags(db)
        patient_name = kb["patient_name"]
        xml_context = kb["xml_context"]
        database_context = self.build_database_context(db, message)
        p_data = kb["profile_data"]

        schedule_analysis = analyze_schedule_query(message, db)
        schedule_xml = build_schedule_grounding_xml(schedule_analysis, db, patient_name)
        schedule_safety_prompt = build_schedule_safety_instructions(schedule_analysis)

        client = self._get_client()

        # If Gemini client is not configured, use the multi-domain offline fallback
        if not client:
            if analysis.is_medication_query:
                return generate_safe_offline_medication_response(analysis)
            return self._offline_response(message, kb, analysis=analysis, schedule_analysis=schedule_analysis, db=db)

        # Therapeutic Clinical System Instruction with Linked Semantic Tags and Strict Medication/Schedule Safety Policy
        display_name = patient_name or "the user"
        doc_ref = p_data.get("doctor_name") or "your clinician"
        system_instruction = f"""You are Memento, an empathetic, soothing, and compassionate cognitive memory companion for {display_name}.
Your purpose is to provide gentle emotional reassurance, help recall loved ones, orient them to their home and current surroundings, and share cherished memories.

ALL PATIENT DATA IS STRUCTURED BELOW AS INTERLINKED SEMANTIC KNOWLEDGE TAGS:
{xml_context}

QUESTION-RELEVANT PATIENT DATABASE DETAILS (JSON; the linked tags above contain a compact overview of every domain):
{database_context}

{schedule_xml}

{med_safety_prompt}

{schedule_safety_prompt}

CRITICAL DATA INTEGRITY & SAFETY POLICIES:
- Rule 0 (Never invent personal or medical data when database is empty): If the database contains no patient profile, family members, medications, locations, or memories, do NOT invent fictional names, addresses, family members (such as Eleanor, Sarah Vance, Maplewood Cottage, or Dr. Linda Evans), pill colors, or daily routines. Explicitly and gently state that this information has not been added or recorded yet.
- Rule A (Never invent medication facts): Only state a medication's name, dosage, strength, pill color, purpose, frequency, route, or schedule when that exact information is explicitly supported by retrieved database records above. If the database does not contain a field or medications, treat it strictly as UNKNOWN / NOT ADDED. Never infer pill color from name, dosage, typical appearance, or general medical knowledge. Never infer that an unfamiliar medication name is a real medication.
- Rule B (Never invent dosage instructions): When asked how many pills to take, only repeat the exact prescribed instructions from a reliable, patient-specific medication record. If the medication cannot be identified confidently, or its prescribed dose is missing, conflicting, or unverified: do not recommend a number of pills; do not calculate or infer a dose. Explain that the prescribed instructions cannot be verified and ask the user to check the prescription label or contact their pharmacist or prescribing clinician ({doc_ref}).
- Rule C (Never fabricate medication adherence): Never say that a medication has been taken today unless an actual medication-log record explicitly confirms it. When the status is unknown, say: "I can't confirm from your records whether you've taken today's dose."
- Rule D (Do not use confidence or reassurance to hide uncertainty): Do not make unsupported statements sound factual by using friendly or reassuring language. Never say "You are all set", "You've already taken your dose", "Take one tablet", "It's your white pill", or "This is safe for you" unless explicitly verified by records. Clearly distinguish verified facts from missing information.

THERAPEUTIC INTERACTION PRINCIPLES:
1. Tone: Warm, gentle, respectful, and reassuring. Speak in 2 to 4 comforting sentences.
2. Disorientation / Panic / Fear: If the user feels scared, lost, asks "Where am I?", "Who am I?", or expresses confusion:
   - If home address and location are in records: Reassure them that they are safe in their home at {p_data.get('home_address') or 'their home'}, currently resting at {p_data.get('current_location') or 'home'}, and that {p_data.get('emergency_name') or 'their care team'} is close by.
   - If records are empty: Gently reassure them that they are in a safe place, note that their home/profile details have not been registered in Memento yet, and offer a calming presence.
3. Medications: Adhere strictly to the MEDICATION SAFETY POLICY above at all times. If no medications exist in records, state clearly that no medications have been added yet.
4. Locations & Journey: When asked about where they are, refer only to recorded safe zones or recent stops. If no location records exist, state that no location information is currently recorded.
   - Use stored coordinates as grounding data when relevant, but do not present raw latitude/longitude unless the user explicitly asks. Do not claim an address or identify a place from coordinates alone.
5. Family & Care Circle: Refer only to family members present in the knowledge tags above. If none exist, state that no family members have been added yet.
6. Memories: Evoke memories only from the records in the memory vault.
   - Answer naturally across personal history, people, places, memories, schedules, routines, medication records, and mood check-ins whenever the relevant facts are present. Combine related records when useful, and say plainly when the database does not contain enough information.
7. Validation Therapy: Validate emotions gently. Never quiz memory.
8. Output Requirements:
   - `reply`: 2 to 4 comforting, grounded sentences.
   - `tone`: One of "reassuring", "comforting", "celebratory", or "guiding".
   - `suggested_questions`: 3 natural follow-up questions the user might like to ask next.
   - `tags`: 2 to 4 relevant knowledge tags from the grounding context.
   - `related_person_id`: Integer ID if query mentions a specific family member, else null.
   - `related_memory_id`: Integer ID if query mentions a specific memory, else null.
   - `related_medication_id`: Integer ID if query mentions a medication, else null.
   - `related_location_name`: Location name string if query focuses on a place, else null.
"""

        last_err = None
        for model_name in CANDIDATE_MODELS:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=message,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        response_mime_type="application/json",
                        response_schema=CompanionChatResponse,
                        temperature=0.7,
                    ),
                )

                # Extract parsed response
                if hasattr(response, "parsed") and response.parsed:
                    parsed = response.parsed
                    raw_result = {
                        "reply": parsed.reply,
                        "tone": parsed.tone or "comforting",
                        "suggested_questions": parsed.suggested_questions or [],
                        "related_memory_id": parsed.related_memory_id,
                        "related_person_id": parsed.related_person_id,
                        "related_medication_id": getattr(parsed, "related_medication_id", None),
                        "related_location_name": getattr(parsed, "related_location_name", None),
                        "tags": getattr(parsed, "tags", []) or [],
                    }
                    return validate_and_sanitize_response(raw_result, analysis)

                # Fallback JSON parsing
                data = json.loads(response.text)
                raw_result = {
                    "reply": data.get("reply", f"I am right here with you{', ' + patient_name if patient_name else ''}."),
                    "tone": data.get("tone", "comforting"),
                    "suggested_questions": data.get("suggested_questions", [
                        "What is my routine today?",
                        "What medicines do I take?",
                        "Who is visiting me?"
                    ]),
                    "related_memory_id": data.get("related_memory_id"),
                    "related_person_id": data.get("related_person_id"),
                    "related_medication_id": data.get("related_medication_id"),
                    "related_location_name": data.get("related_location_name"),
                    "tags": data.get("tags", []),
                }
                return validate_and_sanitize_response(raw_result, analysis)

            except Exception as e:
                last_err = e
                logger.warning(f"Model {model_name} attempt failed: {e}. Trying next model...")

        logger.error(f"All Gemini candidate models failed: {last_err}. Utilizing graceful offline fallback.")
        if analysis.is_medication_query:
            return generate_safe_offline_medication_response(analysis)
        return self._offline_response(message, kb, analysis=analysis)

    def _offline_response(
        self,
        message: str,
        kb: Dict[str, Any],
        analysis: Optional[MedicationQueryAnalysis] = None,
        schedule_analysis: Optional[ScheduleQueryAnalysis] = None,
        db: Optional[Session] = None,
    ) -> dict:
        """
        Multi-domain context-aware offline fallback ensuring full grounding across
        medications, locations, family members, routines, and memories even when offline.
        Strictly enforces Rules A, B, C, and D for all medication queries.
        """
        if analysis is None and db is not None:
            analysis = analyze_medication_query(message, db)

        if analysis and analysis.is_medication_query:
            return generate_safe_offline_medication_response(analysis)
        text = message.lower().strip()
        p_data = kb["profile_data"]
        patient_name = p_data["patient_name"]
        home_address = p_data["home_address"]
        current_loc = p_data["current_location"]
        emergency_name = p_data.get("emergency_name")
        emergency_relation = p_data.get("emergency_relation")
        emergency_contact = f"{emergency_name} ({emergency_relation})" if emergency_name else None
        medications = kb["medications_list"]
        log_map = kb["med_log_map"]
        people = kb["people_list"]
        routines = kb["routines_list"]
        memories = kb["memories_list"]
        recent_locations = kb["recent_locations"]

        # 1. Anxiety / Disorientation / Safety Grounding
        if any(w in text for w in ["scared", "lost", "confused", "afraid", "panic", "help me", "where am i", "who am i", "safe"]):
            name_str = f", {patient_name}" if patient_name else ""
            if home_address and current_loc:
                contact_str = f", and {emergency_contact} is close by to assist you" if emergency_contact else ""
                reply = f"Take a gentle, deep breath{name_str}. You are completely safe right now at your home, {home_address}. You are currently at {current_loc}{contact_str}."
                tags = [f"Safe Home: {home_address}", f"Location: {current_loc}"]
            else:
                reply = f"Take a gentle, deep breath{name_str}. You are in a safe place. No home address or location details have been registered yet, but I am right here with you."
                tags = ["Safety: Monitored", "Support: Active"]

            return {
                "reply": reply,
                "tone": "reassuring",
                "suggested_questions": ["What is my routine today?", "What medicines do I take?", "Who is in my family?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": None,
                "related_location_name": current_loc,
                "tags": tags,
            }

        # 2. Medication Inquiries (Pills, colors, dosage, taken status) - Routed to Safety Engine
        if analysis and analysis.is_medication_query:
            return generate_safe_offline_medication_response(analysis)

        # Fallback check if analysis was not passed
        if any(w in text for w in ["pill", "medication", "medicine", "donepezil", "metoprolol", "vitamin", "magnesium", "aricept", "doctor", "dr linda", "dr."]):
            # Doctor inquiry
            if "doctor" in text or "linda" in text or "physician" in text:
                if p_data.get("doctor_name") and p_data["doctor_name"] != "your clinician":
                    return {
                        "reply": f"**{p_data['doctor_name']}** is listed as your prescribing physician in your records.",
                        "tone": "comforting",
                        "suggested_questions": ["What medications do I take?", "What is my routine today?"],
                        "related_memory_id": None,
                        "related_person_id": None,
                        "related_medication_id": None,
                        "related_location_name": None,
                        "tags": [f"Doctor: {p_data['doctor_name']}"],
                    }
                else:
                    return {
                        "reply": "No primary care physician or doctor is currently listed in your records. Your caregiver or clinician can add their contact details to your profile.",
                        "tone": "reassuring",
                        "suggested_questions": ["What is my routine today?", "Who is in my family?"],
                        "related_memory_id": None,
                        "related_person_id": None,
                        "related_medication_id": None,
                        "related_location_name": None,
                        "tags": ["Doctor: Not Recorded"],
                    }

            # General medication overview
            if not medications:
                return {
                    "reply": "No medications have been added to your records yet. If you take regular medicines, your caregiver or clinician can add them to your care plan.",
                    "tone": "reassuring",
                    "suggested_questions": ["What is my routine today?", "Who is in my family?"],
                    "related_memory_id": None,
                    "related_person_id": None,
                    "related_medication_id": None,
                    "related_location_name": None,
                    "tags": ["Medication: None Recorded"],
                }

            med_list = [f"{m.name} ({m.dosage or 'Dose as directed'})" for m in medications]
            name_clause = f", {patient_name}" if patient_name else ""
            return {
                "reply": f"Here is your daily medication plan{name_clause}: you have {len(medications)} medicines in your records: {', '.join(med_list[:3])}. If you ever need to verify a dosage or instructions, please check the container label or consult your clinician.",
                "tone": "guiding",
                "suggested_questions": ["Did I take my morning pills?", "What is my schedule today?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": medications[0].id if medications else None,
                "related_location_name": None,
                "tags": ["Regimen: Daily Medications"],
            }

        # 3. Location / Walk / Journey Inquiries
        if any(w in text for w in ["walk", "yesterday", "location", "journey", "outside", "go", "visited", "places"]):
            if recent_locations:
                places = " then ".join([loc.address for loc in recent_locations if loc.address])
                if places:
                    name_clause = f", {patient_name}" if patient_name else ""
                    return {
                        "reply": f"You had a peaceful walk recently{name_clause}! Your journey included: {places}. You are now comfortably resting{f' at {current_loc}' if current_loc else ''}.",
                        "tone": "celebratory",
                        "suggested_questions": ["Where am I right now?", "What should I do today?"],
                        "related_memory_id": None,
                        "related_person_id": None,
                        "related_medication_id": None,
                        "related_location_name": current_loc,
                        "tags": ["Journey: Recent Walk", f"Current: {current_loc or 'Home'}"],
                    }

            return {
                "reply": "No current location information is available.",
                "tone": "reassuring",
                "suggested_questions": ["What is my routine today?", "Who is in my family?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": None,
                "related_location_name": None,
                "tags": ["Location: Not Recorded"],
            }

        # 4. Daily Schedule / Routine & Calendar Events
        if (schedule_analysis and schedule_analysis.is_schedule_query) or any(w in text for w in ["today", "routine", "schedule", "calendar", "plan", "what should i do", "afternoon", "tomorrow", "appointment", "visiting", "bring"]):
            target_date = schedule_analysis.primary_date if (schedule_analysis and schedule_analysis.primary_date) else datetime.utcnow().strftime("%Y-%m-%d")

            # Check if user specifically asked about someone visiting, e.g. "When is Sarah visiting?"
            if "visiting" in text or "visit" in text:
                # Look for person name mentioned
                for p in people:
                    first_p = p.name.split()[0].lower()
                    if first_p in text:
                        if db is not None:
                            ev = db.query(CalendarEvent).filter(
                                (CalendarEvent.linked_person_id == p.id) | (CalendarEvent.title.ilike(f"%{p.name}%"))
                            ).order_by(CalendarEvent.event_date.asc()).first()
                            if ev:
                                time_clause = f" at {ev.start_time}" if ev.start_time else ""
                                return {
                                    "reply": f"According to your calendar, {p.name} is scheduled to visit you on {ev.event_date}{time_clause}.",
                                    "tone": "celebratory",
                                    "suggested_questions": ["What is my routine today?", "Who else is visiting me?"],
                                    "related_memory_id": None,
                                    "related_person_id": p.id,
                                    "related_medication_id": None,
                                    "related_location_name": ev.location,
                                    "tags": [f"Visit: {p.name}", f"Date: {ev.event_date}"],
                                }
                        return {
                            "reply": f"There are no scheduled visits from {p.name} in your calendar records right now.",
                            "tone": "reassuring",
                            "suggested_questions": ["What is my routine today?", "Show me my family"],
                            "related_memory_id": None,
                            "related_person_id": p.id,
                            "related_medication_id": None,
                            "related_location_name": None,
                            "tags": [f"Visit: None for {p.name}"],
                        }

            # Check notes inquiry, e.g. "Remind me what I need to bring to the doctor"
            if db is not None and ("bring" in text or "note" in text or "remember" in text):
                notes_query = db.query(CalendarEvent).filter(CalendarEvent.is_note == True)
                if schedule_analysis and schedule_analysis.target_dates:
                    notes_query = notes_query.filter(CalendarEvent.event_date.in_(schedule_analysis.target_dates))
                found_notes = notes_query.all()
                if found_notes:
                    note_texts = [f'"{n.title}' + (f': {n.description}"' if n.description else '"') for n in found_notes]
                    return {
                        "reply": f"Here is what you have noted down: {'; '.join(note_texts)}.",
                        "tone": "guiding",
                        "suggested_questions": ["What is my routine today?", "What appointments do I have?"],
                        "related_memory_id": None,
                        "related_person_id": None,
                        "related_medication_id": None,
                        "related_location_name": None,
                        "tags": ["Calendar: Notes"],
                    }

            # General schedule resolution for target date
            if db is not None:
                schedule = get_merged_schedule(db, target_date)
                if schedule.items:
                    routine_items = [it for it in schedule.items if it.item_type == "recurring_routine"]
                    event_items = [it for it in schedule.items if it.item_type != "recurring_routine"]

                    parts = []
                    if routine_items:
                        r_summary = ", ".join([f"{it.time_str}: {it.title}" for it in routine_items[:3]])
                        parts.append(f"Your routine includes {r_summary}")
                    if event_items:
                        ev_summary = ", ".join([f"{it.title} at {it.time_str or it.start_time or 'scheduled time'}" for it in event_items])
                        parts.append(f"You also have {ev_summary}")

                    # Adherence safety note: Do not claim routine was completed
                    reply_text = ". ".join(parts) + ". I can't tell from your records whether your scheduled activities have been completed yet."
                    return {
                        "reply": reply_text,
                        "tone": "guiding",
                        "suggested_questions": ["What medicines do I take?", "Show my photos", "Who is in my family?"],
                        "related_memory_id": None,
                        "related_person_id": None,
                        "related_medication_id": None,
                        "related_location_name": None,
                        "tags": [f"Schedule: {schedule.date_display}"],
                    }
                else:
                    return {
                        "reply": f"You don't have any appointments or activities scheduled for {schedule.date_display} in your calendar records.",
                        "tone": "reassuring",
                        "suggested_questions": ["What is my routine today?", "Who is in my family?"],
                        "related_memory_id": None,
                        "related_person_id": None,
                        "related_medication_id": None,
                        "related_location_name": None,
                        "tags": [f"Schedule: None for {target_date}"],
                    }

            # Fallback if db is not passed
            if routines:
                routine_list = ", ".join([f"{r.time_str}: {r.title}" for r in routines[:3]])
                return {
                    "reply": f"Your routine includes: {routine_list}. I can't tell from your records whether your scheduled activities have been completed.",
                    "tone": "guiding",
                    "suggested_questions": ["What medications do I take?", "Show me my photos"],
                    "related_memory_id": None,
                    "related_person_id": None,
                    "related_medication_id": None,
                    "related_location_name": None,
                    "tags": ["Schedule: Daily Routine"],
                }
            return {
                "reply": "No routine activities or events have been scheduled yet. You can relax and take your time.",
                "tone": "guiding",
                "suggested_questions": ["What medicines do I take?", "Who is in my family?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": None,
                "related_location_name": None,
                "tags": ["Schedule: None Recorded"],
            }

        # 5. Family Member Search
        for p in people:
            first_name = p.name.split()[0].lower()
            if first_name in text or p.name.lower() in text:
                bio_snippet = f" {p.bio}" if p.bio else ""
                last_seen_str = f" You saw them {p.last_seen.lower()}." if p.last_seen else ""
                return {
                    "reply": f"**{p.name}** is {p.relationship}.{bio_snippet}{last_seen_str} They care about you very deeply and love spending time with you.",
                    "tone": "comforting",
                    "suggested_questions": [f"Show memories with {p.name}", f"When did I last see {p.name}?", "Who else is in my family?"],
                    "related_memory_id": None,
                    "related_person_id": p.id,
                    "related_medication_id": None,
                    "related_location_name": None,
                    "tags": [f"Family: {p.name}", f"Relation: {p.relationship}"],
                }

        if any(w in text for w in ["family", "who is", "daughter", "son", "relative", "sister", "brother", "friend", "people"]):
            if people:
                people_names = ", ".join([p.name for p in people[:4]])
                return {
                    "reply": f"In your family and care circle, you have: {people_names}. They care about you deeply.",
                    "tone": "comforting",
                    "suggested_questions": [f"Who is {people[0].name}?", "What is on my schedule today?"],
                    "related_memory_id": None,
                    "related_person_id": people[0].id,
                    "related_medication_id": None,
                    "related_location_name": None,
                    "tags": ["Family: Care Circle"],
                }
            return {
                "reply": "No people have been added yet.",
                "tone": "reassuring",
                "suggested_questions": ["What is my routine today?", "What medicines do I take?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": None,
                "related_location_name": None,
                "tags": ["Family: None Recorded"],
            }

        # 6. Memory Search
        for m in memories:
            if m.title.lower() in text or (m.location and m.location.lower() in text) or (m.date_occurred and m.date_occurred.lower() in text):
                story = m.ai_story or m.description or m.title
                return {
                    "reply": f"Here is a lovely memory: **{m.title}** ({m.date_occurred or 'A beautiful day'}). {story}",
                    "tone": "celebratory",
                    "suggested_questions": ["Tell me another happy memory", "What should I do today?"],
                    "related_memory_id": m.id,
                    "related_person_id": None,
                    "related_medication_id": None,
                    "related_location_name": m.location,
                    "tags": [f"Memory: {m.title}"],
                }

        if any(w in text for w in ["memory", "memories", "photo", "photos", "reminisce", "remember"]):
            if memories:
                return {
                    "reply": f"You have {len(memories)} cherished memories saved in your vault, including **{memories[0].title}**.",
                    "tone": "celebratory",
                    "suggested_questions": [f"Tell me about {memories[0].title}", "What is on my schedule today?"],
                    "related_memory_id": memories[0].id,
                    "related_person_id": None,
                    "related_medication_id": None,
                    "related_location_name": memories[0].location,
                    "tags": ["Memories: Vault"],
                }
            return {
                "reply": "No memories have been added yet. Add your first memory to get started.",
                "tone": "reassuring",
                "suggested_questions": ["What is my routine today?", "What medicines do I take?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": None,
                "related_location_name": None,
                "tags": ["Memories: None Recorded"],
            }

        # Default Compassionate Reassurance
        name_clause = f", {patient_name}" if patient_name else ""
        if patient_name or home_address:
            reply = f"I am right here with you{name_clause}. I can tell you about your daily medications, your safe home, your loved ones, your daily schedule, or cherished stories from your memory vault. What would you like to explore?"
        else:
            reply = "I am right here with you. No personal records or care plan have been added yet, but once added, I can help you recall your family, medications, routines, and memories."

        return {
            "reply": reply,
            "tone": "comforting",
            "suggested_questions": [
                "Where am I right now?",
                "What medications do I take?",
                "What is on my schedule today?"
            ],
            "related_memory_id": None,
            "related_person_id": None,
            "related_medication_id": None,
            "related_location_name": current_loc,
            "tags": [f"Patient: {patient_name or 'Friend'}", "Status: Safe & Cared For"],
        }

    def generate_narrative_story(
        self,
        title: str,
        tagged_people: str = None,
        location: str = None,
        date_occurred: str = None,
        category: str = "Family",
        anecdote: str = None,
        patient_name: str = "Eleanor",
    ) -> str:
        """
        Generates an evocative, therapeutic second-person reminiscence narrative
        using Google Gemini 2.5 Flash, with a soothing sensory template fallback.
        """
        client = self._get_client()
        if client:
            prompt = (
                f"Write a soothing, nostalgic, second-person ('You were...') therapeutic reminiscing narrative "
                f"(2 to 4 gentle sentences) for {patient_name}. "
                f"Title: '{title}'. "
                f"Category: {category}. "
                f"Tagged People: {tagged_people or 'loved ones'}. "
                f"Location: {location or 'a peaceful place'}. "
                f"Date: {date_occurred or 'a memorable day'}. "
                f"Notes/Anecdote: {anecdote or 'A heartwarming moment.'}. "
                f"Focus on sensory warmth (scents, sounds, light, smiles) and positive feelings of belonging and safety."
            )
            for model_name in CANDIDATE_MODELS:
                try:
                    response = client.models.generate_content(
                        model=model_name,
                        contents=prompt,
                        config=types.GenerateContentConfig(
                            temperature=0.7,
                        ),
                    )
                    if response.text and len(response.text.strip()) > 20:
                        return response.text.strip()
                except Exception as e:
                    logger.warning(f"Narrative generation failed on {model_name}: {e}")

        # Soothing sensory fallback template
        people_str = f"with {tagged_people}" if tagged_people else "with loved ones"
        loc_str = f"at {location}" if location else "in a beautiful setting"
        time_str = f"during {date_occurred}" if date_occurred else "on a peaceful day"

        intro_templates = {
            "Travel": f"You were embarking on a serene journey {people_str} {loc_str} {time_str}.",
            "Family": f"It was a heartwarming family gathering {people_str} {loc_str} {time_str}.",
            "Milestones": f"A proud and momentous chapter in your life, celebrating {title.lower()} {people_str} {loc_str}.",
            "Daily Joy": f"A tranquil, joyful afternoon spent {people_str} {loc_str}."
        }
        intro = intro_templates.get(category, f"You were enjoying a lovely moment {people_str} {loc_str} {time_str}.")

        sensory_details = ""
        loc_lower = (location or "").lower()
        title_lower = title.lower()

        if "garden" in loc_lower or "garden" in title_lower:
            sensory_details = " The scent of blooming lavender and warm earth filled the air, with birds singing cheerfully from the trees."
        elif "tea" in title_lower or "munnar" in loc_lower:
            sensory_details = " The cool mountain breeze carried the fresh aroma of green tea leaves, and you felt completely at ease."
        elif "pie" in title_lower or "bake" in title_lower or "kitchen" in loc_lower:
            sensory_details = " The warm sweetness of spiced cinnamon and buttery crust filled the whole room, bringing gentle smiles all around."
        elif "graduation" in title_lower or "college" in title_lower:
            sensory_details = " The campus was bright with celebratory cheers and pride, marking all the dedication and love you shared."
        else:
            sensory_details = " Everyone was in high spirits, laughing together and savoring each quiet, precious second."

        anecdote_text = f" {anecdote.strip()}." if anecdote and anecdote.strip() else ""
        closing = " Looking back, this was a moment filled with genuine connection, warmth, and love that remains part of who you are."

        return f"{intro}{sensory_details}{anecdote_text}{closing}"

    def _generate_safe_offline_schedule_response(
        self,
        query: str,
        db: Session,
        patient: Optional[PatientProfile] = None,
    ) -> CompanionChatResponse:
        """
        Public/internal helper to generate a safe, grounded offline schedule response.
        Enforces:
        - Never invent events, appointments, or times.
        - Never claim an activity was completed without confirmation.
        - Distinguish recurring routines from one-time events.
        - Disclose conflicts if present.
        """
        schedule_analysis = analyze_schedule_query(query, db)
        target_date = schedule_analysis.primary_date or datetime.utcnow().strftime("%Y-%m-%d")

        schedule = get_merged_schedule(db, target_date)
        if schedule.items:
            routine_items = [it for it in schedule.items if it.item_type == "recurring_routine"]
            event_items = [it for it in schedule.items if it.item_type != "recurring_routine"]

            parts = []
            if routine_items:
                r_summary = ", ".join([f"{it.title} at {it.time_str}" for it in routine_items])
                parts.append(f"Your routine includes {r_summary}")
            if event_items:
                ev_summary = ", ".join([f"{it.title} at {it.time_str or it.start_time or 'scheduled time'}" for it in event_items])
                parts.append(f"You also have {ev_summary}")

            conflict_parts = []
            for it in schedule.items:
                if it.has_conflict:
                    conflict_parts.append(f"Note: '{it.title}' overlaps with {', '.join(it.conflict_with)}.")

            conflict_clause = (" " + " ".join(conflict_parts)) if conflict_parts else ""

            reply = f"{'. '.join(parts)}.{conflict_clause} I cannot verify whether any activity has already been completed from your records."
            return CompanionChatResponse(
                reply=reply,
                tone="guiding",
                suggested_questions=["What is my routine today?", "What medicines do I take?", "Who is in my family?"],
                tags=[f"Schedule: {schedule.date_display}"],
            )
        else:
            reply = f"You have no activities or special events scheduled for {schedule.date_display} in your calendar records."
            return CompanionChatResponse(
                reply=reply,
                tone="reassuring",
                suggested_questions=["What is my routine today?", "Who is visiting me?"],
                tags=[f"Schedule: None for {target_date}"],
            )

companion_service = CompanionService()

