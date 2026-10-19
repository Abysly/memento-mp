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
        profile = db.query(PatientProfile).first()
        patient_name = profile.preferred_name if profile and profile.preferred_name else "Eleanor"
        full_name = profile.full_name if profile and profile.full_name else "Eleanor Vance"
        home_address = profile.home_address if profile and profile.home_address else "Maplewood Cottage, Room 14B, Seattle, WA"
        room_details = profile.room_details if profile and profile.room_details else "Corner room overlooking maple tree and bird feeder"
        emergency_name = profile.emergency_contact_name if profile and profile.emergency_contact_name else "Sarah Vance"
        emergency_phone = profile.emergency_contact_phone if profile and profile.emergency_contact_phone else "(555) 234-5678"
        emergency_relation = profile.emergency_contact_relation if profile and profile.emergency_contact_relation else "Daughter"
        caregiver_note = profile.caregiver_note if profile and profile.caregiver_note else "Sarah is coming to visit at 2:00 PM with your favorite chamomile tea."
        diagnosis_stage = profile.diagnosis_stage if profile and profile.diagnosis_stage else "Mild Cognitive Impairment"

        # 2. Locations & Safe Zones
        geofence = db.query(Geofence).filter(Geofence.is_active == True).first()
        safe_zone_name = geofence.zone_name if geofence else "Home - Maplewood Cottage, Seattle"
        safe_radius = f"{int(geofence.radius_meters)} meters" if geofence else "600 meters"

        latest_location = db.query(Location).order_by(Location.timestamp.desc()).first()
        current_location_name = latest_location.address if latest_location and latest_location.address else "Sunlit Porch, Maplewood Cottage"
        current_time_str = latest_location.timestamp.strftime("%I:%M %p") if latest_location and latest_location.timestamp else "Recently"

        recent_locations = (
            db.query(Location)
            .order_by(Location.timestamp.desc())
            .limit(6)
            .all()
        )
        recent_locations_chronological = list(reversed(recent_locations))

        # 3. Medications & Adherence
        medications = db.query(Medication).filter(Medication.is_active == True).order_by(Medication.id.asc()).all()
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
        categories["profile"].append({
            "tag": f"Patient: {full_name} ({patient_name})",
            "type": "profile",
            "details": f"Diagnosis: {diagnosis_stage} | Home: {home_address} ({room_details})"
        })
        categories["profile"].append({
            "tag": f"Primary Contact: {emergency_name} ({emergency_relation})",
            "type": "profile",
            "details": f"Phone: {emergency_phone} | Status: Very close by and attentive"
        })
        categories["profile"].append({
            "tag": "Caregiver Daily Note",
            "type": "profile",
            "details": caregiver_note
        })
        all_tag_strings.extend([
            f"Patient: {patient_name}",
            f"Safe Home: {home_address}",
            f"Emergency Contact: {emergency_name} ({emergency_relation})"
        ])

        # Location Tags
        categories["locations"].append({
            "tag": f"Current Location: {current_location_name}",
            "type": "location",
            "details": f"Status: Safe inside monitored area (Updated: {current_time_str})"
        })
        categories["locations"].append({
            "tag": f"Safe Geofence: {safe_zone_name}",
            "type": "location",
            "details": f"Safe Zone Boundary: {safe_radius} around home base"
        })
        if recent_locations_chronological:
            places_summary = " -> ".join([loc.address or "Scenic Spot" for loc in recent_locations_chronological])
            categories["locations"].append({
                "tag": "Recent Journey Stops",
                "type": "location",
                "details": places_summary
            })
        all_tag_strings.extend([
            f"Location: {current_location_name}",
            f"Safe Zone: {safe_zone_name}",
            "Home Safe Area: Maplewood Cottage"
        ])

        # Medication Tags
        doctor_name = "Dr. Linda Evans"
        med_summary_lines = []
        for m in medications:
            taken = m.id in log_map
            status_text = "Taken" if taken else "Scheduled / Due"
            pill_desc = f"{m.pill_color.capitalize()} {m.pill_type}" if m.pill_color and m.pill_type else "tablet"
            doctor_name = m.prescribed_by or doctor_name
            
            tag_name = f"Medication: {m.name} ({m.dosage})"
            details = f"{pill_desc} | For: {m.purpose} | Time: {m.time_of_day} at {m.scheduled_time} | Status: {status_text} | Prescribed by: {doctor_name}"
            categories["medications"].append({
                "tag": tag_name,
                "type": "medication",
                "id": m.id,
                "pill_color": m.pill_color,
                "status": status_text,
                "details": details,
            })
            all_tag_strings.append(f"{m.name} ({m.pill_color.capitalize()} Pill - {m.purpose})")
            med_summary_lines.append(
                f'<tag type="medication" id="{m.id}" name="{m.name}" dose="{m.dosage}" pill="{pill_desc}" '
                f'purpose="{m.purpose}" schedule="{m.time_of_day} ({m.scheduled_time})" '
                f'with_food="{"Yes" if m.with_food else "No"}" instructions="{m.instructions or ""}" '
                f'prescribed_by="{m.prescribed_by or "Dr. Linda Evans"}" status_today="{status_text}" />'
            )

        categories["medications"].append({
            "tag": f"Doctor: {doctor_name} (Primary Care Physician)",
            "type": "doctor",
            "details": f"Supervises care, monthly checkups, and prescribes Eleanor's daily health regimen."
        })
        all_tag_strings.append(f"Doctor: {doctor_name}")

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
        recent_places_str = " -> ".join([loc.address for loc in recent_locations_chronological if loc.address]) or "Maplewood Cottage and surrounding gardens"
        
        xml_context = f"""<linked_knowledge_tags patient="{patient_name}">
  <!-- PATIENT & HOME LIVING SPACE -->
  <patient_identity>
    <tag type="patient" preferred_name="{patient_name}" full_name="{full_name}" diagnosis="{diagnosis_stage}" />
    <tag type="home" address="{home_address}" room="{room_details}" />
    <tag type="primary_caregiver" name="{emergency_name}" relationship="{emergency_relation}" phone="{emergency_phone}" />
    <tag type="caregiver_daily_note" note="{caregiver_note}" />
  </patient_identity>

  <!-- GEOLOCATION & GEOFENCE SAFETY -->
  <safe_zones_and_location>
    <tag type="current_location" place="{current_location_name}" status="Safe Inside Monitored Zone" updated="{current_time_str}" />
    <tag type="safe_geofence" zone_name="{safe_zone_name}" radius="{safe_radius}" status="Active & Safe" />
    <tag type="recent_journey" path="{recent_places_str}" />
  </safe_zones_and_location>

  <!-- MEDICATIONS & CLINICAL CARE REGIMEN -->
  <medications_and_health>
    <tag type="prescribing_physician" name="{doctor_name}" role="Primary Care Physician" phone="(555) 998-0011" />
    {"    ".join(med_summary_lines)}
    <!-- Cross-Reference Pill Recognition -->
    <pill_color_index>
      <pill color="white" maps_to="Donepezil (Aricept) 10mg - Memory & Cognitive Clarity (Morning)" />
      <pill color="blue" maps_to="Metoprolol Succinate 25mg - Heart & Blood Pressure Health (Morning)" />
      <pill color="yellow/golden" maps_to="Vitamin D3 & Calcium 1000 IU - Bone Strength & Vitality (Afternoon)" />
      <pill color="pink" maps_to="Magnesium Glycinate & Chamomile 200mg - Muscle Relaxation & Sleep (Bedtime)" />
    </pill_color_index>
  </medications_and_health>

  <!-- FAMILY TREE & IMPORTANT COMPANIONS -->
  <family_and_care_circle>
    {"    ".join(people_summary_lines)}
  </family_and_care_circle>

  <!-- TODAY'S SCHEDULE & ROUTINE -->
  <daily_schedule>
    {"    ".join(routine_summary_lines)}
  </daily_schedule>

  <!-- CHERISHED REMINISCENCE MEMORY VAULT -->
  <cherished_memories_vault>
    {"    ".join(memory_summary_lines)}
  </cherished_memories_vault>
</linked_knowledge_tags>"""

        return {
            "patient_name": patient_name,
            "total_tags": len(all_tag_strings),
            "categories": categories,
            "all_tags": all_tag_strings,
            "xml_context": xml_context,
            # Direct references for quick offline lookup
            "profile_data": {
                "patient_name": patient_name,
                "home_address": home_address,
                "emergency_name": emergency_name,
                "emergency_phone": emergency_phone,
                "emergency_relation": emergency_relation,
                "current_location": current_location_name,
                "safe_zone": safe_zone_name,
                "doctor_name": doctor_name,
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

    def answer_query(self, message: str, db: Session) -> dict:
        """
        Processes a conversation query using Google Gemini grounded in the patient's
        complete interlinked knowledge graph: Family, Memories, Medications, Locations,
        Home, and Daily Routines formatted as semantic LLM tags.
        """
        # Build comprehensive linked knowledge tags
        kb = self.build_linked_knowledge_tags(db)
        patient_name = kb["patient_name"]
        xml_context = kb["xml_context"]
        p_data = kb["profile_data"]

        client = self._get_client()

        # If Gemini client is not configured, use the multi-domain offline fallback
        if not client:
            return self._offline_response(message, kb)

        # Therapeutic Clinical System Instruction with Linked Semantic Tags
        system_instruction = f"""You are Memento, an empathetic, soothing, and compassionate cognitive memory companion for {patient_name}.
{patient_name} has memory support needs. Your purpose is to provide gentle emotional reassurance, help recall loved ones, explain daily medicines, orient them to their home and current surroundings, and share cherished memories.

ALL PATIENT DATA IS STRUCTURED BELOW AS INTERLINKED SEMANTIC KNOWLEDGE TAGS:
{xml_context}

THERAPEUTIC INTERACTION PRINCIPLES:
1. Tone: Warm, gentle, respectful, and reassuring. Speak in 2 to 4 comforting sentences.
2. Disorientation / Panic / Fear: If {patient_name} feels scared, lost, asks "Where am I?", "Who am I?", or expresses confusion, IMMEDIATELY reassure them that they are completely safe in their home at {p_data["home_address"]}, currently resting at {p_data["current_location"]}, and that {p_data["emergency_name"]} is close by and making sure they are comfortable.
3. Medications: When asked about pills, medicines, or daily care (including pill colors like the "blue pill" [Metoprolol 25mg for heart] or "white pill" [Donepezil 10mg for memory]), explain their purpose kindly, confirm whether they have been taken today, and reassure them that {p_data["doctor_name"]} ensures their health is looked after.
4. Locations & Journey: When asked about where they are, their safe zone, or where they walked recently, refer directly to their safe home geofence and recent peaceful journey stops.
5. Family & Care Circle: Share loving details about {p_data["emergency_name"]}, Abhijith, Hari, Maya, and {p_data["doctor_name"]}, drawing from their family tree, roles, and past visits.
6. Memories: When reminiscing about dates or milestones, evoke positive sensory feelings (warm sunshine, fresh tea, smiles) based on the recorded memories.
7. Validation Therapy: NEVER argue, correct harshly, or quiz {patient_name}'s memory. If they remember something slightly differently, validate the underlying emotion and respond with tenderness.
8. Output Requirements:
   - `reply`: 2 to 4 comforting, grounded sentences.
   - `tone`: One of "reassuring", "comforting", "celebratory", or "guiding".
   - `suggested_questions`: 3 natural follow-up questions {patient_name} might like to ask next.
   - `tags`: 2 to 4 relevant knowledge tags from the grounding context (e.g. ["Medication: Metoprolol (Blue Pill)", "Doctor: Dr. Linda Evans"] or ["Family: Sarah Vance", "Home: Maplewood Cottage"]).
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
                    return {
                        "reply": parsed.reply,
                        "tone": parsed.tone or "comforting",
                        "suggested_questions": parsed.suggested_questions or [],
                        "related_memory_id": parsed.related_memory_id,
                        "related_person_id": parsed.related_person_id,
                        "related_medication_id": getattr(parsed, "related_medication_id", None),
                        "related_location_name": getattr(parsed, "related_location_name", None),
                        "tags": getattr(parsed, "tags", []) or [],
                    }

                # Fallback JSON parsing
                data = json.loads(response.text)
                return {
                    "reply": data.get("reply", f"I am right here with you, {patient_name}."),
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

            except Exception as e:
                last_err = e
                logger.warning(f"Model {model_name} attempt failed: {e}. Trying next model...")

        logger.error(f"All Gemini candidate models failed: {last_err}. Utilizing graceful offline fallback.")
        return self._offline_response(message, kb)

    def _offline_response(self, message: str, kb: Dict[str, Any]) -> dict:
        """
        Multi-domain context-aware offline fallback ensuring full grounding across
        medications, locations, family members, routines, and memories even when offline.
        """
        text = message.lower().strip()
        p_data = kb["profile_data"]
        patient_name = p_data["patient_name"]
        home_address = p_data["home_address"]
        current_loc = p_data["current_location"]
        emergency_contact = f"{p_data['emergency_name']} ({p_data['emergency_relation']})"
        medications = kb["medications_list"]
        log_map = kb["med_log_map"]
        people = kb["people_list"]
        routines = kb["routines_list"]
        memories = kb["memories_list"]
        recent_locations = kb["recent_locations"]

        # 1. Anxiety / Disorientation / Safety Grounding
        if any(w in text for w in ["scared", "lost", "confused", "afraid", "panic", "help me", "where am i", "who am i", "safe"]):
            return {
                "reply": f"Take a gentle, deep breath, {patient_name}. You are completely safe right now at your home, {home_address}. You are currently relaxing on the {current_loc}, and your daughter {emergency_contact} is close by and making sure you are comfortable.",
                "tone": "reassuring",
                "suggested_questions": ["What is my routine today?", "What medicines do I take?", "Who is visiting today?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": None,
                "related_location_name": current_loc,
                "tags": [f"Safe Home: {home_address}", f"Location: {current_loc}", f"Contact: {emergency_contact}"],
            }

        # 2. Medication Inquiries (Pills, colors, dosage, taken status)
        if any(w in text for w in ["pill", "medication", "medicine", "donepezil", "metoprolol", "vitamin", "magnesium", "aricept", "doctor", "dr linda", "dr."]):
            # Blue pill -> Metoprolol
            if "blue" in text or "metoprolol" in text or "blood pressure" in text or "heart" in text:
                meto = next((m for m in medications if "metoprolol" in m.name.lower()), None)
                status = "You already took it this morning!" if meto and meto.id in log_map else "It is scheduled for the morning with breakfast."
                return {
                    "reply": f"Your blue pill is **Metoprolol Succinate (25 mg)**, prescribed by {p_data['doctor_name']} for your heart and blood pressure health. {status}",
                    "tone": "reassuring",
                    "suggested_questions": ["What other medications do I take?", "Did I take my morning pills?", "What is the white pill?"],
                    "related_memory_id": None,
                    "related_person_id": None,
                    "related_medication_id": meto.id if meto else None,
                    "related_location_name": None,
                    "tags": ["Medication: Metoprolol (Blue Pill)", "Purpose: Heart & Blood Pressure", f"Prescribed by: {p_data['doctor_name']}"],
                }

            # White pill -> Donepezil
            if "white" in text or "donepezil" in text or "aricept" in text or "memory pill" in text:
                donep = next((m for m in medications if "donepezil" in m.name.lower()), None)
                status = "You took it this morning after breakfast!" if donep and donep.id in log_map else "It is taken each morning after breakfast with warm water."
                return {
                    "reply": f"Your small white tablet is **Donepezil (Aricept 10 mg)**, prescribed by {p_data['doctor_name']} to bring gentle cognitive clarity. {status}",
                    "tone": "comforting",
                    "suggested_questions": ["What is my blue pill for?", "What pills do I take in the afternoon?", "Tell me about my schedule"],
                    "related_memory_id": None,
                    "related_person_id": None,
                    "related_medication_id": donep.id if donep else None,
                    "related_location_name": None,
                    "tags": ["Medication: Donepezil (White Pill)", "Purpose: Memory Clarity", f"Prescribed by: {p_data['doctor_name']}"],
                }

            # Doctor inquiry
            if "doctor" in text or "linda" in text or "physician" in text:
                return {
                    "reply": f"**{p_data['doctor_name']}** has been your trusted primary care physician for over 10 years. She has a very gentle bedside manner, checks on your health every month, and carefully manages your daily wellness routine.",
                    "tone": "comforting",
                    "suggested_questions": ["What medications did Dr. Evans prescribe?", "What is my routine today?", "Who is Sarah?"],
                    "related_memory_id": None,
                    "related_person_id": 5,
                    "related_medication_id": None,
                    "related_location_name": None,
                    "tags": [f"Doctor: {p_data['doctor_name']}", "Care: Primary Care Physician", "Status: Active Health Supervision"],
                }

            # General medication overview
            med_list = [f"{m.name} ({m.pill_color} {m.pill_type} for {m.purpose})" for m in medications]
            return {
                "reply": f"Here is your daily medication plan, Eleanor: you have {len(medications)} gentle medicines prescribed by {p_data['doctor_name']}: {', '.join(med_list[:3])}. You are doing wonderfully taking care of yourself today.",
                "tone": "guiding",
                "suggested_questions": ["Did I take my morning pills?", "What is the blue pill for?", "What is my schedule today?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": medications[0].id if medications else None,
                "related_location_name": None,
                "tags": ["Regimen: Daily Medications", f"Doctor: {p_data['doctor_name']}", "Health: Wellness Care"],
            }

        # 3. Location / Walk / Journey Inquiries
        if any(w in text for w in ["walk", "yesterday", "location", "journey", "outside", "go", "visited", "places"]):
            if recent_locations:
                places = " then ".join([loc.address for loc in recent_locations if loc.address])
                return {
                    "reply": f"You had a peaceful walk recently, Eleanor! Your journey included: {places}. You are now comfortably resting back in your safe haven at {current_loc}.",
                    "tone": "celebratory",
                    "suggested_questions": ["Where am I right now?", "What should I do today?", "Who is visiting?"],
                    "related_memory_id": None,
                    "related_person_id": None,
                    "related_medication_id": None,
                    "related_location_name": current_loc,
                    "tags": ["Journey: Recent Walk", f"Current: {current_loc}", f"Safe Zone: {p_data['safe_zone']}"],
                }

        # 4. Daily Schedule / Routine
        if any(w in text for w in ["today", "routine", "schedule", "plan", "what should i do", "afternoon"]):
            if routines:
                routine_list = ", ".join([f"{r.time_str}: {r.title}" for r in routines[:3]])
                return {
                    "reply": f"Today is a calm, peaceful day, {patient_name}. Here is what's planned for you: {routine_list}. Sarah is visiting at 2:00 PM for chamomile tea, so you can simply relax and enjoy each moment.",
                    "tone": "guiding",
                    "suggested_questions": ["When is Sarah visiting?", "What medications do I take?", "Show me my photos"],
                    "related_memory_id": None,
                    "related_person_id": None,
                    "related_medication_id": None,
                    "related_location_name": None,
                    "tags": ["Schedule: Daily Routine", "Visitor: Sarah at 2:00 PM", "Care: Calming Day"],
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
                    "tags": [f"Family: {p.name}", f"Relation: {p.relationship}", f"Role: {p.family_role or 'Family'}"],
                }

        # 6. Memory Search
        for m in memories:
            if m.title.lower() in text or (m.location and m.location.lower() in text) or (m.date_occurred and m.date_occurred.lower() in text):
                story = m.ai_story or m.description or m.title
                return {
                    "reply": f"Here is a lovely memory: **{m.title}** ({m.date_occurred or 'A beautiful day'}). {story}",
                    "tone": "celebratory",
                    "suggested_questions": ["Tell me another happy memory", "Who was with me?", "What should I do today?"],
                    "related_memory_id": m.id,
                    "related_person_id": None,
                    "related_medication_id": None,
                    "related_location_name": m.location,
                    "tags": [f"Memory: {m.title}", f"Location: {m.location or 'Cherished Spot'}", f"Era: {m.era or 'Past'}"],
                }

        # Default Compassionate Reassurance
        return {
            "reply": f"I am right here with you, {patient_name}. I can tell you about your daily medications, your safe home, loved ones like Sarah, your daily schedule, or cherished stories from your memory vault. What would you like to explore?",
            "tone": "comforting",
            "suggested_questions": [
                "Where am I right now?",
                "What medications do I take?",
                "Who is Sarah?",
                "What is on my schedule today?"
            ],
            "related_memory_id": None,
            "related_person_id": None,
            "related_medication_id": None,
            "related_location_name": current_loc,
            "tags": [f"Patient: {patient_name}", f"Safe Home: {home_address}", "Status: Safe & Cared For"],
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

companion_service = CompanionService()
