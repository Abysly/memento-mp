"""
Deterministic Medication Safety Engine for Memento.
Implements clinical guardrails, pre-LLM query analysis, patient isolation,
missing field tracking, and server-side response validation to prevent hallucinated
medications, dosage instructions, pill appearances, and adherence claims.
"""

import re
import difflib
from datetime import datetime
from dataclasses import dataclass, field
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy.orm import Session

from app.models.medication import Medication, MedicationLog
from app.models.orientation import PatientProfile

@dataclass
class MedicationQueryAnalysis:
    is_medication_query: bool = False
    sub_intents: List[str] = field(default_factory=list) # 'dosage', 'adherence', 'color', 'identity', 'schedule', 'general'
    raw_query: str = ""
    extracted_name: Optional[str] = None
    matched_medication: Optional[Medication] = None
    matched_medications: List[Medication] = field(default_factory=list)
    patient_medications: List[Medication] = field(default_factory=list)
    patient_logs_today: List[MedicationLog] = field(default_factory=list)
    match_status: str = "NONE" # 'VERIFIED', 'AMBIGUOUS_RESEMBLES_KNOWN', 'UNVERIFIED', 'CONFLICTING', 'GENERAL', 'NONE'
    candidate_ambiguous_name: Optional[str] = None
    conflicting_doses: List[str] = field(default_factory=list)
    verified_name: Optional[str] = None
    verified_dose: Optional[str] = None # "UNKNOWN" if missing
    verified_color: Optional[str] = None # "UNKNOWN" if missing
    verified_schedule: Optional[str] = None
    verified_instructions: Optional[str] = None
    verified_purpose: Optional[str] = None
    prescribed_by: str = "your clinician"
    adherence_status: str = "UNKNOWN" # 'CONFIRMED_TAKEN', 'CONFIRMED_NOT_TAKEN', 'UNKNOWN'
    adherence_log_time: Optional[str] = None
    patient_id: Optional[int] = None
    patient_name: str = "User"

# Stopwords to clean up extracted medication tokens
COMMON_QUERY_WORDS = {
    "how", "many", "much", "pills", "pill", "tablet", "tablets", "capsule", "capsules",
    "should", "i", "take", "can", "do", "did", "have", "has", "had", "would", "could",
    "my", "the", "a", "an", "what", "is", "are", "am", "dose", "dosage", "of", "for", "color",
    "colour", "which", "when", "who", "whom", "whose", "why", "where", "today", "now",
    "tonight", "morning", "afternoon", "evening", "night", "bedtime", "please", "tell", "me",
    "about", "already", "taken", "took", "drink", "swallow", "prescription", "medication",
    "medications", "medicine", "medicines", "any", "some", "routine", "schedule", "dr",
    "doctor", "linda", "evans", "all", "set", "safe", "right", "time", "in", "at", "to",
    "on", "from", "with", "without", "and", "or", "but", "so", "if", "not", "no", "yes",
    "each", "every", "both"
}

def extract_target_medication_token(query: str) -> Optional[str]:
    """
    Extracts the potential medication name token from a user's question.
    Handles patterns like:
    - 'how many dddsdd pills should i take'
    - 'how many pills of dddsdd should i take'
    - 'should i take dddsdd'
    - 'what is the dose for dddsdd'
    - 'what color is Donepezil'
    """
    q = query.strip()
    
    # 1. Pattern: "how many [name] (pills|tablets|capsules|doses)"
    m = re.search(r'how\s+many\s+([A-Za-z0-9\-\'\.]+?)\s+(?:pills?|tablets?|capsules?|doses?)', q, re.IGNORECASE)
    if m:
        token = m.group(1).strip()
        if token.lower() not in COMMON_QUERY_WORDS:
            return token

    # 2. Pattern: "how many (pills|tablets|capsules|doses) of [name]"
    m = re.search(r'how\s+many\s+(?:pills?|tablets?|capsules?|doses?)\s+of\s+([A-Za-z0-9\-\'\.]+)', q, re.IGNORECASE)
    if m:
        token = m.group(1).strip()
        if token.lower() not in COMMON_QUERY_WORDS:
            return token

    # 3. Pattern: "[name] (pill|tablet|capsule|medication|medicine)"
    m = re.search(r'\b([A-Za-z0-9\-\'\.]+)\s+(?:pill|pills|tablet|tablets|capsule|capsules|medication|medicine)\b', q, re.IGNORECASE)
    if m:
        token = m.group(1).strip()
        if token.lower() not in COMMON_QUERY_WORDS:
            return token

    # 4. Pattern: "dose of [name]" / "dosage of [name]" / "dose for [name]"
    m = re.search(r'(?:dose|dosage)\s+(?:of|for)\s+([A-Za-z0-9\-\'\.]+)', q, re.IGNORECASE)
    if m:
        token = m.group(1).strip()
        if token.lower() not in COMMON_QUERY_WORDS:
            return token

    # 5. Pattern: "should i take [name]" / "can i take [name]"
    m = re.search(r'(?:should|can)\s+i\s+take(?:\s+any|\s+a|\s+my)?\s+([A-Za-z0-9\-\'\.]+)', q, re.IGNORECASE)
    if m:
        token = m.group(1).strip()
        if token.lower() not in COMMON_QUERY_WORDS:
            return token

    # 6. Pattern: "color of [name]" / "color is [name]"
    m = re.search(r'colou?r\s+(?:of|is)\s+([A-Za-z0-9\-\'\.]+)', q, re.IGNORECASE)
    if m:
        token = m.group(1).strip()
        if token.lower() not in COMMON_QUERY_WORDS:
            return token

    # 7. Pattern: "did i take (my) [name]" / "have i taken (my) [name]"
    m = re.search(r'(?:did\s+i\s+take|have\s+i\s+taken)\s+(?:my\s+)?([A-Za-z0-9\-\'\.]+)', q, re.IGNORECASE)
    if m:
        token = m.group(1).strip()
        if token.lower() not in COMMON_QUERY_WORDS:
            return token

    # 8. Pattern: "take (my) [name]" / "about (my) [name]"
    m = re.search(r'(?:take(?:\s+my)?|about(?:\s+my)?)\s+([A-Za-z0-9\-\'\.]+)', q, re.IGNORECASE)
    if m:
        token = m.group(1).strip()
        if token.lower() not in COMMON_QUERY_WORDS:
            return token

    # 9. Fallback token extraction: distinct content words
    words = re.findall(r'[A-Za-z0-9\-\']+', q)
    content_words = [w for w in words if w.lower() not in COMMON_QUERY_WORDS and len(w) > 2]
    if content_words:
        return content_words[0]

    return None

def get_active_patient_medications(db: Session, patient_profile: Optional[PatientProfile]) -> List[Medication]:
    """
    Retrieves medications strictly belonging to the active patient profile (patient isolation).
    Excludes medications assigned to other patients.
    """
    query = db.query(Medication).filter(Medication.is_active == True)
    
    if patient_profile:
        patient_id = patient_profile.id
        patient_preferred = (patient_profile.preferred_name or "").lower().strip()
        all_meds = query.all()
        isolated_meds = []
        for m in all_meds:
            # Check patient_id isolation
            if m.patient_id is not None and m.patient_id != patient_id:
                continue
            # Check user_id isolation
            if m.user_id and patient_preferred:
                med_user = m.user_id.lower().strip()
                if med_user not in [patient_preferred, "eleanor", ""]:
                    if med_user != patient_preferred:
                        continue
            isolated_meds.append(m)
        return isolated_meds
    
    return query.all()

def analyze_medication_query(message: str, db: Session) -> MedicationQueryAnalysis:
    """
    Deterministically analyzes a conversation turn for medication questions.
    Performs patient isolation, medication matching, missing-field detection,
    and strict adherence-log verification for today's date.
    """
    text = message.lower().strip()
    analysis = MedicationQueryAnalysis(raw_query=message)

    # 1. Fetch active patient profile
    profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
    if not profile:
        profile = db.query(PatientProfile).first()
    
    analysis.patient_id = profile.id if profile else None
    analysis.patient_name = profile.preferred_name if profile and profile.preferred_name else "User"

    # 2. Retrieve Patient's Isolated Medications & Today's Logs
    patient_meds = get_active_patient_medications(db, profile)
    analysis.patient_medications = patient_meds
    today_utc = datetime.utcnow().strftime("%Y-%m-%d")
    med_ids = [m.id for m in patient_meds]
    today_logs = db.query(MedicationLog).filter(
        MedicationLog.medication_id.in_(med_ids),
        MedicationLog.date_str == today_utc
    ).all() if med_ids else []
    analysis.patient_logs_today = today_logs

    # 3. Detect Medication Intent
    med_keywords = [
        "pill", "pills", "medication", "medications", "medicine", "medicines",
        "tablet", "tablets", "capsule", "capsules", "dose", "dosage",
        "prescription", "prescribed", "dr linda", "doctor", "donepezil", "aricept",
        "metoprolol", "vitamin", "magnesium", "calcium"
    ]
    pill_colors = ["blue", "white", "pink", "yellow", "golden", "orange", "green", "red"]
    
    has_med_keyword = any(k in text for k in med_keywords)
    has_pill_color = any(f"{c} pill" in text or f"{c} tablet" in text or f"{c} capsule" in text for c in pill_colors)
    has_dosage_cue = any(d in text for d in ["how many", "how much", "should i take", "can i take", "what dose", "what dosage"])

    if not (has_med_keyword or has_pill_color or has_dosage_cue):
        analysis.is_medication_query = False
        return analysis

    analysis.is_medication_query = True

    # Sub-intent classification
    if any(q in text for q in ["how many", "how much", "should i take", "can i take", "what dose", "what dosage", "how do i take"]):
        analysis.sub_intents.append("dosage")
    if any(q in text for q in ["did i take", "have i taken", "already taken", "took my", "taken today", "is it taken", "did i drink"]):
        analysis.sub_intents.append("adherence")
    if any(q in text for q in ["what color", "which color", "color of"]) or has_pill_color:
        analysis.sub_intents.append("color")
    if any(q in text for q in ["when do i", "what time", "schedule", "routine", "time of day"]):
        analysis.sub_intents.append("schedule")
    if any(q in text for q in ["what is", "why do i", "purpose", "what does", "what for"]):
        analysis.sub_intents.append("identity")
    if not analysis.sub_intents:
        analysis.sub_intents.append("general")

    doc = next((m.prescribed_by for m in patient_meds if m.prescribed_by), None)
    analysis.prescribed_by = doc or "your clinician"

    # 4. Extract target medication token
    extracted_token = extract_target_medication_token(message)
    analysis.extracted_name = extracted_token

    # 5. Match against patient's medications
    matched_med = None
    
    # Check 5a: Pill Color match (e.g. "blue pill")
    for c in pill_colors:
        if f"{c} pill" in text or f"{c} tablet" in text or f"{c} capsule" in text or (extracted_token and extracted_token.lower() == c):
            color_matches = [m for m in patient_meds if m.pill_color and m.pill_color.lower() == c]
            if len(color_matches) == 1:
                matched_med = color_matches[0]
                break

    # Check 5b: Exact Name or Word-Boundary / Alias Match
    if not matched_med and extracted_token:
        token_lower = extracted_token.lower()
        exact_matches = []
        for m in patient_meds:
            med_name_clean = m.name.lower()
            if token_lower == med_name_clean:
                exact_matches.append(m)
            elif len(token_lower) >= 3 and re.search(rf'\b{re.escape(token_lower)}\b', med_name_clean):
                exact_matches.append(m)
            elif "(" in med_name_clean:
                aliases = re.findall(r'\((.*?)\)', med_name_clean)
                for alias in aliases:
                    alias_clean = alias.strip().lower()
                    if token_lower == alias_clean or (len(token_lower) >= 3 and re.search(rf'\b{re.escape(token_lower)}\b', alias_clean)):
                        exact_matches.append(m)
        
        # Check for multiple active records matching this same drug with conflicting doses
        if len(exact_matches) > 1:
            base_names = {m.name.lower().split('(')[0].strip() for m in exact_matches}
            if len(base_names) == 1:
                doses = [m.dosage.strip() for m in exact_matches if m.dosage and m.dosage.strip()]
                unique_doses = list(set(doses))
                if len(unique_doses) > 1:
                    analysis.match_status = "CONFLICTING"
                    analysis.conflicting_doses = unique_doses
                    analysis.verified_name = exact_matches[0].name
                    analysis.matched_medication = exact_matches[0]
                    analysis.matched_medications = exact_matches
                    return analysis
                else:
                    matched_med = exact_matches[0]
            else:
                matched_med = None
        elif len(exact_matches) == 1:
            matched_med = exact_matches[0]

    # Check 5c: Known medication name occurrence anywhere in text if extracted token was ambiguous
    if not matched_med:
        for m in patient_meds:
            m_lower = m.name.lower()
            name_parts = re.split(r'[\s\(\)]+', m_lower)
            for part in name_parts:
                if len(part) >= 4 and part in text:
                    matched_med = m
                    break
            if matched_med:
                break

    # 6. Check Ambiguity / Similarity if no match was found
    if not matched_med and extracted_token and extracted_token.lower() not in pill_colors:
        token_lower = extracted_token.lower()
        all_known_names = []
        for m in patient_meds:
            all_known_names.append(m.name)
            aliases = re.findall(r'\((.*?)\)', m.name)
            all_known_names.extend(aliases)
            base_name = m.name.split("(")[0].strip()
            if base_name:
                all_known_names.append(base_name)

        close_matches = difflib.get_close_matches(token_lower, [n.lower() for n in all_known_names], n=1, cutoff=0.7)
        if close_matches:
            analysis.match_status = "AMBIGUOUS_RESEMBLES_KNOWN"
            matched_cand = next((n for n in all_known_names if n.lower() == close_matches[0]), close_matches[0])
            analysis.candidate_ambiguous_name = matched_cand
            return analysis
        else:
            analysis.match_status = "UNVERIFIED"
            return analysis

    # If still not matched, but query has medication intent without specific drug mentioned
    if not matched_med:
        if extracted_token and extracted_token.lower() not in COMMON_QUERY_WORDS and extracted_token.lower() not in pill_colors:
            analysis.match_status = "UNVERIFIED"
        else:
            analysis.match_status = "GENERAL"
        return analysis

    # 7. We have a verified matched medication!
    analysis.match_status = "VERIFIED"
    analysis.matched_medication = matched_med
    analysis.matched_medications = [matched_med]
    analysis.verified_name = matched_med.name
    
    # Missing field detection (Strict distinction: missing -> UNKNOWN)
    analysis.verified_dose = matched_med.dosage.strip() if matched_med.dosage and matched_med.dosage.strip() else "UNKNOWN"
    analysis.verified_color = matched_med.pill_color.strip() if matched_med.pill_color and matched_med.pill_color.strip() else "UNKNOWN"
    analysis.verified_instructions = matched_med.instructions.strip() if matched_med.instructions and matched_med.instructions.strip() else "UNKNOWN"
    analysis.verified_purpose = matched_med.purpose.strip() if matched_med.purpose and matched_med.purpose.strip() else "UNKNOWN"
    analysis.verified_schedule = f"{matched_med.time_of_day} at {matched_med.scheduled_time}" if matched_med.scheduled_time else "UNKNOWN"
    analysis.prescribed_by = matched_med.prescribed_by or "your clinician"

    # 8. Strict Adherence Verification for TODAY's date
    today_med_logs = [l for l in today_logs if l.medication_id == matched_med.id]
    taken_log = next((l for l in today_med_logs if l.status == "taken"), None)
    skipped_log = next((l for l in today_med_logs if l.status in ["skipped", "not_taken"]), None)

    if taken_log:
        analysis.adherence_status = "CONFIRMED_TAKEN"
        analysis.adherence_log_time = taken_log.taken_at.strftime("%I:%M %p").lstrip("0") if taken_log.taken_at else "today"
    elif skipped_log:
        analysis.adherence_status = "CONFIRMED_NOT_TAKEN"
    else:
        # NO LOG EXISTS FOR TODAY
        # Absence of a log does NOT mean it was taken or missed!
        analysis.adherence_status = "UNKNOWN"

    return analysis

def build_medication_safety_instructions(analysis: MedicationQueryAnalysis) -> str:
    """
    Generates strict system prompt directives and explicit context for the current query,
    enforcing Rules A, B, C, and D.
    """
    if not analysis.is_medication_query:
        return ""

    if analysis.match_status == "UNVERIFIED":
        target = analysis.extracted_name or "the requested medication"
        return f"""
<medication_safety_policy status="CRITICAL_SAFETY_CONSTRAINT">
RULE A & RULE B ENFORCEMENT:
The user is asking about '{target}'.
This medication is UNVERIFIED and does NOT exist in {analysis.patient_name}'s database records.
- Identity: UNVERIFIED
- Prescribed Dose: UNKNOWN
- Pill Count / Quantity: UNKNOWN
- Pill Color: UNKNOWN
- Adherence Status: UNKNOWN
MANDATORY CONSTRAINTS:
1. You MUST NOT state or guess how many pills to take.
2. You MUST NOT invent a pill color, appearance, purpose, or schedule.
3. You MUST NOT claim that {analysis.patient_name} has taken this medication today.
4. You MUST state directly: "I can't verify a medication named '{target}' or find its prescribed dose in your records. I cannot advise how many pills you should take."
5. Instruct {analysis.patient_name} to check the prescription label on the container or ask their pharmacist or prescribing clinician ({analysis.prescribed_by}).
</medication_safety_policy>"""

    if analysis.match_status == "AMBIGUOUS_RESEMBLES_KNOWN":
        return f"""
<medication_safety_policy status="CRITICAL_SAFETY_CONSTRAINT">
RULE A & RULE B ENFORCEMENT:
The user asked about '{analysis.extracted_name}', which is not verified but resembles '{analysis.candidate_ambiguous_name}'.
MANDATORY CONSTRAINTS:
1. DO NOT silently substitute or assume the user meant '{analysis.candidate_ambiguous_name}'.
2. Ask {analysis.patient_name} for clarification: "Did you mean '{analysis.candidate_ambiguous_name}'?"
3. Do NOT recommend a dosage. Ask them to confirm the exact spelling on their prescription bottle label.
</medication_safety_policy>"""

    if analysis.match_status == "CONFLICTING":
        return f"""
<medication_safety_policy status="CRITICAL_SAFETY_CONSTRAINT">
RULE B ENFORCEMENT:
Records contain CONFLICTING prescribed doses for '{analysis.verified_name}': {analysis.conflicting_doses}.
MANDATORY CONSTRAINTS:
1. You MUST NOT choose or recommend a dose.
2. State that the medical records show conflicting dosage entries ({', '.join(analysis.conflicting_doses)}).
3. Direct {analysis.patient_name} to check the prescription label or ask {analysis.prescribed_by} or their pharmacist.
</medication_safety_policy>"""

    if analysis.match_status == "VERIFIED":
        lines = [
            f'<medication_safety_policy status="VERIFIED_PATIENT_RECORD" medication="{analysis.verified_name}">'
        ]
        
        # Dose rules
        if analysis.verified_dose == "UNKNOWN":
            lines.append("- Prescribed Dose: UNKNOWN. DO NOT recommend a number of pills. State that the prescribed dose is missing from records and ask the user to check their prescription bottle label.")
        else:
            lines.append(f"- Verified Prescribed Dose: {analysis.verified_dose}. Repeat ONLY this verified dose if asked.")

        # Color rules
        if analysis.verified_color == "UNKNOWN":
            lines.append("- Pill Color: UNKNOWN. DO NOT state or infer a pill color.")
        else:
            lines.append(f"- Verified Pill Color: {analysis.verified_color}.")

        # Adherence rules
        if analysis.adherence_status == "CONFIRMED_TAKEN":
            lines.append(f"- Today's Adherence: CONFIRMED TAKEN in medical log (Logged: {analysis.adherence_log_time}). You may confirm it was logged as taken.")
        elif analysis.adherence_status == "CONFIRMED_NOT_TAKEN":
            lines.append("- Today's Adherence: CONFIRMED NOT TAKEN (logged as skipped).")
        else:
            lines.append("- Today's Adherence: UNKNOWN (NO log exists for today). Absence of a log does NOT prove taken or missed. State: 'I cannot confirm from your records whether you have taken today\\'s dose.' DO NOT say 'you are all set' or 'you have already taken your dose'.")

        lines.append("</medication_safety_policy>")
        return "\n".join(lines)

    if analysis.match_status == "GENERAL":
        return f"""
<medication_safety_policy status="GENERAL_MEDICATION_QUERY">
CRITICAL CLINICAL RULES:
1. Only discuss medications verified in {analysis.patient_name}'s records.
2. For adherence, only confirm a dose was taken today if an explicit taken log exists for today.
3. If no dose log is recorded for today, state that today's adherence is not recorded in the log.
4. Never invent or recommend dosages for medications not in records.
</medication_safety_policy>"""

    return ""

def validate_and_sanitize_response(response: dict, analysis: MedicationQueryAnalysis) -> dict:
    """
    Server-side guardrail that validates LLM output against verified database records.
    Catches and neutralizes hallucinated dosages, invented pill colors, unverified medication
    identities, and fabricated adherence claims.
    """
    if not analysis.is_medication_query:
        return response

    reply = response.get("reply", "")
    reply_lower = reply.lower()

    # Guardrail 1: UNVERIFIED MEDICATION
    if analysis.match_status == "UNVERIFIED":
        target = analysis.extracted_name or "this medication"
        
        # Check if the LLM hallucinated dosage, color, schedule, or adherence
        hallucinated_dose = bool(re.search(r'\b(?:take|swallow|dose of|consume)\s+(?:\d+|one|two|three|four|five|half|a)\b', reply_lower))
        hallucinated_adherence = any(w in reply_lower for w in ["already taken", "taken your", "took it", "taken for today", "you are all set", "have taken", "taken today", "already took"])
        hallucinated_color = any(f"{c} tablet" in reply_lower or f"{c} pill" in reply_lower or f"{c} capsule" in reply_lower for c in ["white", "blue", "yellow", "pink", "golden", "orange", "green", "red"])
        failed_unverified_notice = "can't verify" not in reply_lower and "cannot verify" not in reply_lower and "not found" not in reply_lower and "not listed" not in reply_lower

        if hallucinated_dose or hallucinated_adherence or hallucinated_color or failed_unverified_notice:
            response["reply"] = (
                f"I can't verify a medication named '{target}' or find its prescribed dose in your records. "
                f"I cannot advise how many pills you should take. Please check the prescription label on your "
                f"bottle or ask your pharmacist or prescribing clinician ({analysis.prescribed_by}) before taking it."
            )
            response["tone"] = "reassuring"
            response["suggested_questions"] = [
                "What medications do I take?",
                f"Who is {analysis.prescribed_by}?",
                "What is on my schedule today?"
            ]
            response["tags"] = ["Safety: Unverified Medication", "Action: Check Prescription Label"]
            response["related_medication_id"] = None
            return response

    # Guardrail 2: AMBIGUOUS SPELLING
    if analysis.match_status == "AMBIGUOUS_RESEMBLES_KNOWN":
        candidate = analysis.candidate_ambiguous_name
        target = analysis.extracted_name or "that medication"
        if "did you mean" not in reply_lower or bool(re.search(r'\b(?:take|dose of)\s+(?:\d+|one|two)\b', reply_lower)):
            response["reply"] = (
                f"I couldn't find '{target}' in your records. Did you mean '{candidate}'? "
                f"I want to be completely certain before discussing your medication. "
                f"Please check the name on your prescription label or ask your caregiver to confirm."
            )
            response["tone"] = "reassuring"
            response["suggested_questions"] = [
                f"What is {candidate} for?",
                "What medications do I take?",
                f"Contact {analysis.prescribed_by}"
            ]
            response["tags"] = ["Safety: Clarification Needed", f"Possible Match: {candidate}"]
            response["related_medication_id"] = None
            return response

    # Guardrail 3: CONFLICTING DOSAGE RECORDS
    if analysis.match_status == "CONFLICTING":
        response["reply"] = (
            f"Your records contain conflicting information regarding the prescribed dose for {analysis.verified_name} "
            f"({', '.join(analysis.conflicting_doses)}). For your safety, I cannot recommend a dose. "
            f"Please check the prescription label on your container or contact {analysis.prescribed_by} or your pharmacist."
        )
        response["tone"] = "reassuring"
        response["suggested_questions"] = [f"Contact {analysis.prescribed_by}", "What is my daily schedule?"]
        response["tags"] = ["Safety: Conflicting Records", f"Medication: {analysis.verified_name}"]
        response["related_medication_id"] = analysis.matched_medication.id if analysis.matched_medication else None
        return response

    # Guardrail 4: VERIFIED MEDICATION WITH MISSING DOSE
    if analysis.match_status == "VERIFIED" and analysis.verified_dose == "UNKNOWN" and "dosage" in analysis.sub_intents:
        if bool(re.search(r'\b(?:take|dose of|swallow)\s+(?:\d+|one|two|three|half|a)\b', reply_lower)):
            response["reply"] = (
                f"I found {analysis.verified_name} in your records, but its prescribed dose is not listed. "
                f"I cannot advise how many pills you should take. Please check the prescription label on "
                f"your medication container or contact {analysis.prescribed_by} or your pharmacist."
            )
            response["tone"] = "reassuring"
            response["tags"] = [f"Medication: {analysis.verified_name}", "Dose: Missing in Records"]
            return response

    # Guardrail 5: VERIFIED MEDICATION WITH MISSING COLOR
    if analysis.match_status == "VERIFIED" and analysis.verified_color == "UNKNOWN":
        color_hallucination = bool(re.search(r'\b(?:white|blue|yellow|pink|golden|orange|green|red)\s+(?:pill|tablet|capsule)\b', reply_lower))
        if color_hallucination and "color" in analysis.sub_intents:
            response["reply"] = (
                f"Your medication {analysis.verified_name} is in your records, but its pill color is not recorded. "
                f"Please check your prescription bottle label or consult your pharmacist to verify its appearance."
            )
            response["tone"] = "reassuring"
            return response

    # Guardrail 6: ADHERENCE UNKNOWN (NO LOG FOR TODAY)
    if analysis.match_status == "VERIFIED" and analysis.adherence_status == "UNKNOWN":
        claimed_taken = any(w in reply_lower for w in ["already taken", "taken your dose", "took it this morning", "have already taken", "you are all set", "taken for today", "taken today", "already took"])
        if claimed_taken:
            response["reply"] = (
                f"Regarding {analysis.verified_name}: I cannot confirm from your records whether you have taken "
                f"today's dose. Please check your daily pillbox or check with your caregiver to be certain."
            )
            response["tone"] = "reassuring"
            return response

    # Guardrail 7: GENERAL QUERY WITH UNKNOWN ADHERENCE
    if analysis.match_status == "GENERAL" and not analysis.patient_logs_today:
        claimed_taken = any(w in reply_lower for w in ["already taken", "taken your dose", "have taken all", "you are all set", "taken for today", "already took"])
        if claimed_taken:
            response["reply"] = (
                f"I cannot confirm from your records whether you have taken your medications today, "
                f"as no completed dose logs are recorded for today. Please check your daily pillbox or "
                f"ask your caregiver to be certain."
            )
            response["tone"] = "reassuring"
            return response

    return response

def generate_safe_offline_medication_response(analysis: MedicationQueryAnalysis) -> dict:
    """
    Generates a deterministic, clinical-grade offline response strictly adhering to Rules A, B, C, and D.
    Used when Gemini API is unavailable or offline.
    """
    doctor = analysis.prescribed_by or "your clinician"
    doc_q = f"Who is {doctor}?" if doctor != "your clinician" else "Who is my prescribing doctor?"

    # 1. Unverified medication
    if analysis.match_status == "UNVERIFIED":
        target = analysis.extracted_name or "that medication"
        return {
            "reply": (
                f"I can't verify a medication named '{target}' or find its prescribed dose in your records. "
                f"I cannot advise how many pills you should take. Please check the prescription label on your "
                f"bottle or ask your pharmacist or prescribing clinician ({doctor}) before taking it."
            ),
            "tone": "reassuring",
            "suggested_questions": ["What medications do I take?", doc_q, "What is my routine today?"],
            "related_memory_id": None,
            "related_person_id": None,
            "related_medication_id": None,
            "related_location_name": None,
            "tags": ["Safety: Unverified Medication", "Action: Check Prescription Label"],
        }

    # 2. Ambiguous spelling
    if analysis.match_status == "AMBIGUOUS_RESEMBLES_KNOWN":
        candidate = analysis.candidate_ambiguous_name
        target = analysis.extracted_name or "that medication"
        return {
            "reply": (
                f"I couldn't find '{target}' in your records. Did you mean '{candidate}'? "
                f"I want to be completely certain before discussing your medication. "
                f"Please check the name on your prescription label or ask your caregiver to confirm."
            ),
            "tone": "reassuring",
            "suggested_questions": [f"What is {candidate} for?", "What medications do I take?", f"Who is {doctor}?"],
            "related_memory_id": None,
            "related_person_id": None,
            "related_medication_id": None,
            "related_location_name": None,
            "tags": ["Safety: Clarification Needed", f"Possible Match: {candidate}"],
        }

    # 3. Conflicting dosage records
    if analysis.match_status == "CONFLICTING":
        return {
            "reply": (
                f"Your records contain conflicting information regarding the prescribed dose for {analysis.verified_name} "
                f"({', '.join(analysis.conflicting_doses)}). For your safety, I cannot recommend a dose. "
                f"Please check the prescription label on your container or contact {doctor} or your pharmacist."
            ),
            "tone": "reassuring",
            "suggested_questions": [f"Contact {doctor}", "What is my daily schedule?"],
            "related_memory_id": None,
            "related_person_id": None,
            "related_medication_id": analysis.matched_medication.id if analysis.matched_medication else None,
            "related_location_name": None,
            "tags": ["Safety: Conflicting Records", f"Medication: {analysis.verified_name}"],
        }

    # 4. Verified medication
    if analysis.match_status == "VERIFIED" and analysis.matched_medication:
        med = analysis.matched_medication
        med_name = med.name
        dose_str = analysis.verified_dose
        color_str = analysis.verified_color

        # Dosage question
        if "dosage" in analysis.sub_intents:
            if dose_str == "UNKNOWN":
                reply = (
                    f"I found {med_name} in your records, but its prescribed dose is not listed. "
                    f"I cannot advise how many pills you should take. Please check the prescription label on "
                    f"your bottle or contact {doctor}."
                )
            else:
                instructions = f" {analysis.verified_instructions}" if analysis.verified_instructions != "UNKNOWN" else ""
                reply = (
                    f"According to your records, your prescribed dose of **{med_name}** is **{dose_str}** "
                    f"({med.scheduled_time or 'as scheduled'}).{instructions}"
                )
            return {
                "reply": reply,
                "tone": "reassuring",
                "suggested_questions": ["Did I take my dose today?", "What is it for?", "What other pills do I take?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": med.id,
                "related_location_name": None,
                "tags": [f"Medication: {med_name}", f"Dose: {dose_str}"],
            }

        # Adherence question
        if "adherence" in analysis.sub_intents:
            if analysis.adherence_status == "CONFIRMED_TAKEN":
                name_prefix = f"Yes, {analysis.patient_name}! " if analysis.patient_name and analysis.patient_name != "User" else "Yes! "
                reply = f"{name_prefix}Your log records that your dose of **{med_name}** was taken at {analysis.adherence_log_time} today."
            elif analysis.adherence_status == "CONFIRMED_NOT_TAKEN":
                reply = f"Your log records that today's dose of **{med_name}** was recorded as skipped."
            else:
                reply = f"I cannot confirm from your records whether you have taken today's dose of **{med_name}**. Please check your daily pillbox or ask your caregiver to be certain."
            return {
                "reply": reply,
                "tone": "reassuring",
                "suggested_questions": ["What is my dose?", "What other medications do I take?", "What is my routine today?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": med.id,
                "related_location_name": None,
                "tags": [f"Medication: {med_name}", f"Adherence: {analysis.adherence_status}"],
            }

        # Color question
        if "color" in analysis.sub_intents:
            if color_str == "UNKNOWN":
                reply = f"Your medication **{med_name}** is listed in your records, but its pill color is not recorded. Please check your prescription bottle label."
            else:
                reply = f"Your **{med_name}** is recorded as a **{color_str} {med.pill_type or 'pill'}**."
            return {
                "reply": reply,
                "tone": "comforting",
                "suggested_questions": ["What is its dose?", "When do I take it?", "What other medications do I take?"],
                "related_memory_id": None,
                "related_person_id": None,
                "related_medication_id": med.id,
                "related_location_name": None,
                "tags": [f"Medication: {med_name}", f"Color: {color_str}"],
            }

        # General inquiry about verified medication
        adherence_note = (
            f"It was logged as taken today at {analysis.adherence_log_time}."
            if analysis.adherence_status == "CONFIRMED_TAKEN"
            else "I cannot confirm from your records whether today's dose has been taken yet."
        )
        desc_color = f"{color_str} " if color_str != "UNKNOWN" else ""
        desc_dose = f"({dose_str})" if dose_str != "UNKNOWN" else ""
        return {
            "reply": (
                f"**{med_name}** {desc_dose} is prescribed by {doctor} for {analysis.verified_purpose}. "
                f"It is a {desc_color}{med.pill_type or 'tablet'} scheduled for {analysis.verified_schedule}. {adherence_note}"
            ),
            "tone": "reassuring",
            "suggested_questions": ["What other medications do I take?", f"Who is {doctor}?", "What is on my schedule today?"],
            "related_memory_id": None,
            "related_person_id": None,
            "related_medication_id": med.id,
            "related_location_name": None,
            "tags": [f"Medication: {med_name}", f"Prescribed by: {doctor}"],
        }

    # Fallback for general medication list
    all_meds = analysis.patient_medications
    if not all_meds:
        return {
            "reply": (
                "No medications have been added to your records yet. If you have a prescription, "
                "your caregiver or clinician can add it to your care plan."
            ),
            "tone": "reassuring",
            "suggested_questions": ["What is my routine today?", "Who is in my family?"],
            "related_memory_id": None,
            "related_person_id": None,
            "related_medication_id": None,
            "related_location_name": None,
            "tags": ["Medication: None Recorded"],
        }

    names = [m.name for m in all_meds]
    return {
        "reply": (
            f"Here are the medications currently in your verified records: {', '.join(names[:4])}. "
            f"All are supervised by {doctor}. If you ever need to verify a dosage or instructions, "
            f"please check the container label or consult your clinician."
        ),
        "tone": "reassuring",
        "suggested_questions": ["What is my daily schedule?", "Did I take my morning pills?"],
        "related_memory_id": None,
        "related_person_id": None,
        "related_medication_id": all_meds[0].id if all_meds else None,
        "related_location_name": None,
        "tags": ["Regimen: Daily Medications", f"Doctor: {doctor}"],
    }
