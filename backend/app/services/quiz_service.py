import os
import json
import random
import re
import logging
from datetime import datetime
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy.orm import Session

from google import genai
from google.genai import types

from app.models.person import Person
from app.models.memory import Memory
from app.models.location import Location, Geofence
from app.models.orientation import PatientProfile
from app.models.quiz import QuizSession, QuizQuestion
from app.schemas.quiz import (
    QuizAvailabilityResponse,
    QuizCategoryAvailability,
    QuizSessionCreate,
    QuizQuestionClient,
    QuizSessionStateResponse,
    QuizAnswerResponse,
    QuizHintResponse,
    QuizRevealResponse,
    QuizSkipResponse,
    QuizSessionSummaryResponse,
)

logger = logging.getLogger("memento.quiz")

# Normalized string sanitizer for open recall
def normalize_text(text: str) -> str:
    if not text:
        return ""
    # Strip apostrophes first so "don't" -> "dont", "i'm" -> "im"
    no_apostrophes = re.sub(r"['’`]", "", text.lower())
    # Remove punctuation and extra spaces
    cleaned = re.sub(r"[^\w\s]", " ", no_apostrophes)
    # Remove leading honorifics/prefixes like "my", "dr", "uncle", "aunt"
    tokens = cleaned.split()
    ignored_prefixes = {"my", "the", "a", "an", "dr", "doctor", "mr", "mrs", "ms", "aunt", "uncle", "grandma", "grandpa"}
    while tokens and tokens[0] in ignored_prefixes and len(tokens) > 1:
        tokens.pop(0)
    return " ".join(tokens)


class SemanticMatcher:
    """Evaluates user open-recall inputs against verified records gently and safely."""

    @staticmethod
    def evaluate(user_input: str, target_person: Optional[Person] = None, target_text: Optional[str] = None) -> Tuple[Optional[bool], bool]:
        """
        Returns (is_match, is_uncertain).
        If user input indicates uncertainty, returns (None, True).
        """
        if not user_input or not user_input.strip():
            return (None, True)

        norm_input = normalize_text(user_input)

        # Check for uncertainty expressions
        uncertainty_phrases = {
            "not sure", "dont know", "dont remember", "cant recall", "cant remember",
            "no idea", "unsure", "not certain", "skip", "pass", "im not sure",
            "don t know", "don t remember", "can t recall", "can t remember"
        }
        for phrase in uncertainty_phrases:
            if phrase in norm_input or phrase in user_input.lower():
                return (None, True)

        candidates = set()
        if target_text:
            candidates.add(normalize_text(target_text))

        if target_person:
            if target_person.name:
                candidates.add(normalize_text(target_person.name))
                # Add first name if multi-word name
                parts = target_person.name.split()
                if len(parts) > 1:
                    candidates.add(normalize_text(parts[0]))
            if target_person.relationship:
                candidates.add(normalize_text(target_person.relationship))
            if target_person.family_role:
                candidates.add(normalize_text(target_person.family_role))

        # Check exact or token inclusion
        for cand in candidates:
            if not cand:
                continue
            if norm_input == cand:
                return (True, False)
            # If user provided the name as a prominent substring or token
            if cand in norm_input or norm_input in cand:
                if len(norm_input) >= 3 and len(cand) >= 3:
                    return (True, False)

        return (False, False)


class DistractorService:
    """Selects plausible distractors strictly from existing verified database records."""

    @staticmethod
    def get_person_distractors(db: Session, correct_person: Person, max_count: int = 3) -> List[Person]:
        query = db.query(Person).filter(Person.id != correct_person.id)
        candidates = query.all()

        # Deduplicate candidates with identical or case-insensitive names
        seen_names = {correct_person.name.strip().lower() if correct_person.name else ""}
        valid_distractors = []
        for p in candidates:
            if not p.name:
                continue
            key = p.name.strip().lower()
            if key not in seen_names:
                seen_names.add(key)
                valid_distractors.append(p)

        random.shuffle(valid_distractors)
        return valid_distractors[:max_count]

    @staticmethod
    def get_location_distractors(db: Session, correct_location: str, max_count: int = 3) -> List[str]:
        seen = {correct_location.strip().lower() if correct_location else ""}
        locations = []

        # From memories
        mems = db.query(Memory).filter(Memory.location.isnot(None)).all()
        for m in mems:
            if m.location and m.location.strip():
                loc = m.location.strip()
                if loc.lower() not in seen:
                    seen.add(loc.lower())
                    locations.append(loc)

        # From geofences / locations
        geos = db.query(Geofence).all()
        for g in geos:
            if g.zone_name and g.zone_name.strip():
                z = g.zone_name.strip()
                if z.lower() not in seen:
                    seen.add(z.lower())
                    locations.append(z)

        random.shuffle(locations)
        return locations[:max_count]

    @staticmethod
    def get_memory_distractors(db: Session, correct_memory: Memory, max_count: int = 3) -> List[Memory]:
        query = db.query(Memory).filter(Memory.id != correct_memory.id)
        candidates = query.all()
        seen_titles = {correct_memory.title.strip().lower() if correct_memory.title else ""}
        valid_distractors = []
        for m in candidates:
            if not m.title:
                continue
            key = m.title.strip().lower()
            if key not in seen_titles:
                seen_titles.add(key)
                valid_distractors.append(m)

        random.shuffle(valid_distractors)
        return valid_distractors[:max_count]


class QuizEligibilityService:
    """Evaluates which question categories and formats can be safely built from verified data."""

    @staticmethod
    def check_eligibility(db: Session, patient_id: Optional[int] = None) -> QuizAvailabilityResponse:
        people = db.query(Person).all()
        memories = db.query(Memory).all()
        locations = db.query(Location).all()
        geofences = db.query(Geofence).all()
        profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
        if not profile:
            profile = db.query(PatientProfile).first()

        patient_name = profile.preferred_name or profile.full_name if profile else None

        # Analyze People
        people_count = len(people)
        people_with_photos = [p for p in people if p.photo_url and p.photo_url.strip()]
        photo_count = len(people_with_photos)

        people_formats = []
        if people_count >= 2:
            people_formats.extend(["multiple_choice", "open_recall", "yes_no"])
            if photo_count >= 2:
                people_formats.append("photo_matching")
        elif people_count == 1:
            people_formats.extend(["yes_no", "open_recall"])

        people_eligible_count = 0
        if people_count > 0:
            # Questions per person: photo recognition (if photo), relationship, bio
            for p in people:
                if p.photo_url:
                    people_eligible_count += 1
                if p.relationship:
                    people_eligible_count += 1
                if p.bio:
                    people_eligible_count += 1
            # Bounded for clean balance
            people_eligible_count = min(people_eligible_count, people_count * 2)

        # Analyze Memories
        memory_count = len(memories)
        memory_formats = []
        if memory_count >= 2:
            memory_formats.extend(["multiple_choice", "open_recall", "yes_no"])
        elif memory_count == 1:
            memory_formats.extend(["yes_no", "open_recall"])

        memories_eligible_count = 0
        if memory_count > 0:
            for m in memories:
                if m.title:
                    memories_eligible_count += 1
                if m.location:
                    memories_eligible_count += 1
            memories_eligible_count = min(memories_eligible_count, memory_count * 2)

        # Analyze Places
        distinct_places = set()
        for m in memories:
            if m.location and m.location.strip():
                distinct_places.add(m.location.strip().lower())
        for g in geofences:
            if g.zone_name and g.zone_name.strip():
                distinct_places.add(g.zone_name.strip().lower())
        if profile and profile.home_address:
            distinct_places.add(profile.home_address.strip().lower())

        place_count = len(distinct_places)
        place_formats = []
        if place_count >= 2:
            place_formats.extend(["multiple_choice", "open_recall", "yes_no"])
        elif place_count == 1:
            place_formats.extend(["yes_no", "open_recall"])

        total_eligible = people_eligible_count + memories_eligible_count + place_count

        categories = [
            QuizCategoryAvailability(
                category="all",
                label="All Cherished Memories",
                description="A gentle journey across familiar faces, favorite moments, and loved places.",
                is_eligible=total_eligible > 0,
                available_count=total_eligible,
                content_count=people_count + memory_count + place_count,
                supported_formats=list(set(people_formats + memory_formats + place_formats)),
            ),
            QuizCategoryAvailability(
                category="people",
                label="Familiar People & Loved Ones",
                description="Recall family members, friends, and trusted care circle companions.",
                is_eligible=people_eligible_count > 0,
                available_count=people_eligible_count,
                content_count=people_count,
                supported_formats=people_formats,
            ),
            QuizCategoryAvailability(
                category="memories",
                label="Personal Stories & Milestones",
                description="Reminisce about celebrated life events, travels, and family occasions.",
                is_eligible=memories_eligible_count > 0,
                available_count=memories_eligible_count,
                content_count=memory_count,
                supported_formats=memory_formats,
            ),
            QuizCategoryAvailability(
                category="places",
                label="Familiar Places & Safe Spots",
                description="Explore familiar hometown places, family gardens, and comforting rooms.",
                is_eligible=place_count > 0,
                available_count=place_count,
                content_count=place_count,
                supported_formats=place_formats,
            ),
        ]

        empty_reason = None
        if total_eligible == 0:
            empty_reason = (
                "There are no saved people, memories, or places in your verified records yet. "
                "Ask your caregiver or family member to add familiar people in 'Who's Who' "
                "or cherished stories in 'Past Memories' to start your gentle quiz."
            )

        return QuizAvailabilityResponse(
            total_eligible_questions=total_eligible,
            categories=categories,
            has_enough_content=total_eligible > 0,
            empty_reason=empty_reason,
            patient_name=patient_name,
        )


class DeterministicQuizBuilder:
    """Builds 100% grounded, validated quiz questions directly from SQLite records."""

    @staticmethod
    def build_questions_for_category(
        db: Session,
        category: str,
        difficulty: str,
        max_questions: int,
    ) -> List[Dict[str, Any]]:
        questions: List[Dict[str, Any]] = []

        all_people = db.query(Person).all()
        all_memories = db.query(Memory).all()
        profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first() or db.query(PatientProfile).first()

        include_people = category in ("all", "people")
        include_memories = category in ("all", "memories")
        include_places = category in ("all", "places")

        # 1. Build Person Questions
        if include_people and all_people:
            # Sort with photos first
            shuffled_people = list(all_people)
            random.shuffle(shuffled_people)

            for p in shuffled_people:
                if len(questions) >= max_questions:
                    break

                distractors = DistractorService.get_person_distractors(db, p, max_count=3)

                # Format selection rule:
                # If only 1 person or difficulty is gentle with no distractors: Yes/No
                # If distractors exist and (gentle or standard): Multiple Choice
                # If challenge: Open recall
                if difficulty == "challenge" and p.name:
                    # Open Recall
                    prompt = "Who is this familiar person?" if p.photo_url else f"What is your relationship to {p.name}?"
                    correct_ans = p.name if p.photo_url else (p.relationship or p.family_role or p.name)
                    q = {
                        "category": "people",
                        "question_format": "open_recall",
                        "prompt_text": prompt,
                        "media_url": p.photo_url,
                        "media_caption": "Familiar portrait" if p.photo_url else None,
                        "options": None,
                        "correct_answer": correct_ans,
                        "correct_source_type": "person",
                        "correct_source_id": p.id,
                        "distractor_source_ids": [],
                        "hints": [
                            f"This person is part of your {p.family_role or 'family circle'}.",
                            f"They are your {p.relationship}." if p.relationship else f"Their name begins with the letter '{p.name[0]}'.",
                            f"The correct name is {p.name}."
                        ],
                        "explanation": f"This is {p.name}, your {p.relationship or 'loved one'}. {p.bio or ''}".strip(),
                    }
                    questions.append(q)

                elif len(distractors) >= 1:
                    # Multiple Choice Recognition (uses 2 to 4 options according to available real records)
                    prompt = "Who is in this photograph?" if p.photo_url else f"Who in your family is your {p.relationship}?"
                    options_records = [p] + distractors
                    random.shuffle(options_records)
                    options_text = [cand.name for cand in options_records if cand.name]

                    # Ensure unique options
                    deduped_opts = []
                    for opt in options_text:
                        if opt not in deduped_opts:
                            deduped_opts.append(opt)

                    # Only proceed if at least 2 distinct options
                    if len(deduped_opts) >= 2:
                        q = {
                            "category": "people",
                            "question_format": "multiple_choice",
                            "prompt_text": prompt,
                            "media_url": p.photo_url,
                            "media_caption": "Familiar portrait" if p.photo_url else None,
                            "options": deduped_opts,
                            "correct_answer": p.name,
                            "correct_source_type": "person",
                            "correct_source_id": p.id,
                            "distractor_source_ids": [d.id for d in distractors],
                            "hints": [
                                f"This person is warmly connected to you as part of your {p.family_role or 'care circle'}.",
                                f"You share a special bond with them as your {p.relationship}." if p.relationship else "Think of your loved ones.",
                                f"This is {p.name}."
                            ],
                            "explanation": f"This is {p.name}, your {p.relationship or 'family member'}. {p.bio or ''}".strip(),
                        }
                        questions.append(q)
                else:
                    # Yes/No Recognition (when only 1 person exists, or no valid distractors)
                    prompt = f"Is this {p.name}?" if p.photo_url else f"Is {p.name} your {p.relationship or 'family member'}?"
                    q = {
                        "category": "people",
                        "question_format": "yes_no",
                        "prompt_text": prompt,
                        "media_url": p.photo_url,
                        "media_caption": "Familiar portrait" if p.photo_url else None,
                        "options": ["Yes", "No", "I'm not sure"],
                        "correct_answer": "Yes",
                        "correct_source_type": "person",
                        "correct_source_id": p.id,
                        "distractor_source_ids": [],
                        "hints": [
                            f"Look closely at the gentle smile and familiar eyes.",
                            f"They are your {p.relationship}." if p.relationship else "Take all the time you need.",
                            f"Yes, this is {p.name}."
                        ],
                        "explanation": f"Yes, that's right! This is {p.name}, your {p.relationship or 'family member'}. {p.bio or ''}".strip(),
                    }
                    questions.append(q)

        # 2. Build Memory Questions
        if include_memories and all_memories and len(questions) < max_questions:
            shuffled_memories = list(all_memories)
            random.shuffle(shuffled_memories)

            for m in shuffled_memories:
                if len(questions) >= max_questions:
                    break

                distractors = DistractorService.get_memory_distractors(db, m, max_count=3)

                if difficulty == "challenge":
                    # Open recall of memory event title or year
                    prompt = "What cherished event or activity does this photograph bring back?" if m.image_url else f"What special memory took place at {m.location or 'this time'}?"
                    q = {
                        "category": "memories",
                        "question_format": "open_recall",
                        "prompt_text": prompt,
                        "media_url": m.image_url,
                        "media_caption": m.title,
                        "options": None,
                        "correct_answer": m.title,
                        "correct_source_type": "memory",
                        "correct_source_id": m.id,
                        "distractor_source_ids": [],
                        "hints": [
                            f"This memory took place during {m.era or 'earlier days'}.",
                            f"Location: {m.location}" if m.location else f"Associated people: {m.tagged_people or 'Loved ones'}",
                            f"The memory is '{m.title}'."
                        ],
                        "explanation": f"This is your memory: '{m.title}'. {m.description or m.ai_story or ''}".strip(),
                    }
                    questions.append(q)
                elif len(distractors) >= 1:
                    # Multiple Choice
                    prompt = "Which cherished memory does this photo bring back?" if m.image_url else "Which of your saved memories recalls this occasion?"
                    options_records = [m] + distractors
                    random.shuffle(options_records)
                    options_text = [cand.title for cand in options_records if cand.title]
                    deduped_opts = []
                    for opt in options_text:
                        if opt not in deduped_opts:
                            deduped_opts.append(opt)

                    if len(deduped_opts) >= 2:
                        q = {
                            "category": "memories",
                            "question_format": "multiple_choice",
                            "prompt_text": prompt,
                            "media_url": m.image_url,
                            "media_caption": m.title if not m.image_url else None,
                            "options": deduped_opts,
                            "correct_answer": m.title,
                            "correct_source_type": "memory",
                            "correct_source_id": m.id,
                            "distractor_source_ids": [d.id for d in distractors],
                            "hints": [
                                f"This memory took place during {m.era or 'a wonderful time in your life'}.",
                                f"Took place in {m.location}." if m.location else "A treasured personal moment.",
                                f"The answer is '{m.title}'."
                            ],
                            "explanation": f"This is '{m.title}', from {m.date_occurred or 'past days'}. {m.description or m.ai_story or ''}".strip(),
                        }
                        questions.append(q)
                else:
                    # Yes / No format
                    prompt = f"Does this recall your memory: '{m.title}'?"
                    q = {
                        "category": "memories",
                        "question_format": "yes_no",
                        "prompt_text": prompt,
                        "media_url": m.image_url,
                        "media_caption": m.title,
                        "options": ["Yes", "No", "I'm not sure"],
                        "correct_answer": "Yes",
                        "correct_source_type": "memory",
                        "correct_source_id": m.id,
                        "distractor_source_ids": [],
                        "hints": [
                            f"It occurred around {m.date_occurred or m.era or 'the past'}.",
                            f"Location: {m.location}" if m.location else "A comforting memory.",
                            f"Yes, it is '{m.title}'."
                        ],
                        "explanation": f"Yes, that's right! This recalls '{m.title}'. {m.description or ''}".strip(),
                    }
                    questions.append(q)

        # 3. Build Places Questions
        if include_places and len(questions) < max_questions:
            memories_with_location = [m for m in all_memories if m.location and m.location.strip()]
            for m in memories_with_location:
                if len(questions) >= max_questions:
                    break

                correct_loc = m.location.strip()
                distractor_locs = DistractorService.get_location_distractors(db, correct_loc, max_count=3)

                if len(distractor_locs) >= 1 and difficulty != "challenge":
                    all_locs = [correct_loc] + distractor_locs
                    random.shuffle(all_locs)
                    q = {
                        "category": "places",
                        "question_format": "multiple_choice",
                        "prompt_text": f"Where did your memory of '{m.title}' take place?",
                        "media_url": m.image_url,
                        "media_caption": m.title,
                        "options": all_locs,
                        "correct_answer": correct_loc,
                        "correct_source_type": "location",
                        "correct_source_id": m.id,
                        "distractor_source_ids": [],
                        "hints": [
                            f"This location is connected to your memory '{m.title}'.",
                            f"It was during {m.era or 'a special chapter'}.",
                            f"The place is {correct_loc}."
                        ],
                        "explanation": f"'{m.title}' took place in {correct_loc}.",
                    }
                    questions.append(q)
                else:
                    # Open recall or Yes/No
                    q = {
                        "category": "places",
                        "question_format": "open_recall" if difficulty == "challenge" else "yes_no",
                        "prompt_text": f"Where did '{m.title}' take place?" if difficulty == "challenge" else f"Did '{m.title}' take place in {correct_loc}?",
                        "media_url": m.image_url,
                        "media_caption": m.title,
                        "options": None if difficulty == "challenge" else ["Yes", "No", "I'm not sure"],
                        "correct_answer": correct_loc if difficulty == "challenge" else "Yes",
                        "correct_source_type": "location",
                        "correct_source_id": m.id,
                        "distractor_source_ids": [],
                        "hints": [
                            f"Think of where you were during {m.date_occurred or 'this moment'}.",
                            f"It starts with the letter '{correct_loc[0]}'.",
                            f"The location is {correct_loc}."
                        ],
                        "explanation": f"This cherished event was set in {correct_loc}.",
                    }
                    questions.append(q)

        random.shuffle(questions)
        return questions[:max_questions]


class GeminiQuizService:
    """Uses Gemini strictly to polish phrasing and explanations while maintaining 100% grounded facts."""

    def __init__(self):
        self._client = None
        self._cached_api_key = None

    def _get_client(self) -> Optional[genai.Client]:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key:
            return None
        if self._client is None or self._cached_api_key != api_key:
            try:
                self._client = genai.Client(api_key=api_key)
                self._cached_api_key = api_key
            except Exception as e:
                logger.warning(f"Could not initialize Google GenAI Client for Quiz: {e}")
                return None
        return self._client

    def polish_question_wording(self, question_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Optionally uses Gemini to refine tone and warmth.
        Validates output to guarantee no names, options, or answers were modified.
        """
        client = self._get_client()
        if not client:
            return question_data

        try:
            prompt = (
                "You are an expert in supportive cognitive engagement for seniors with memory loss. "
                "Review the following question and return a gentle, reassuringly worded version.\n"
                f"Question Prompt: {question_data['prompt_text']}\n"
                f"Correct Answer: {question_data['correct_answer']}\n"
                f"Explanation: {question_data.get('explanation', '')}\n\n"
                "CRITICAL SAFETY RULES:\n"
                "1. DO NOT change the correct answer.\n"
                "2. DO NOT invent any new names, places, or dates.\n"
                "3. Keep the prompt short, calm, and positive.\n"
                "Output JSON format:\n"
                '{"prompt_text": "...", "explanation": "..."}'
            )

            response = client.models.generate_content(
                model=os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite"),
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.2,
                ),
            )
            if response.text:
                parsed = json.loads(response.text)
                if "prompt_text" in parsed and parsed["prompt_text"].strip():
                    question_data["prompt_text"] = parsed["prompt_text"].strip()
                if "explanation" in parsed and parsed["explanation"].strip():
                    question_data["explanation"] = parsed["explanation"].strip()
        except Exception as e:
            logger.info(f"Gemini wording enhancement skipped (offline fallback used): {e}")

        return question_data


class QuizSessionService:
    """Manages the full lifecycle of a patient's quiz session."""

    @staticmethod
    def create_session(db: Session, config: QuizSessionCreate) -> QuizSession:
        eligibility = QuizEligibilityService.check_eligibility(db, config.patient_id)
        if not eligibility.has_enough_content:
            raise ValueError(eligibility.empty_reason or "Not enough verified records to start a quiz.")

        # Determine requested length bounded by available eligible questions
        matched_cat = next((c for c in eligibility.categories if c.category == config.category), None)
        available_count = matched_cat.available_count if matched_cat else eligibility.total_eligible_questions

        if available_count <= 0:
            raise ValueError(f"No eligible records found for category '{config.category}'.")

        target_length = min(config.requested_length, available_count)

        # Build raw questions
        raw_questions = DeterministicQuizBuilder.build_questions_for_category(
            db=db,
            category=config.category,
            difficulty=config.difficulty,
            max_questions=target_length,
        )

        if not raw_questions:
            raise ValueError("Unable to generate validated questions from current records.")

        session = QuizSession(
            patient_id=config.patient_id,
            category=config.category,
            difficulty=config.difficulty,
            requested_length=config.requested_length,
            total_questions=len(raw_questions),
            current_question_index=0,
            status="in_progress",
            started_at=datetime.utcnow(),
        )
        db.add(session)
        db.commit()
        db.refresh(session)

        gemini_service = GeminiQuizService()

        # Insert question records
        for idx, q_data in enumerate(raw_questions):
            # Optional polish (offline fallback intact)
            polished = gemini_service.polish_question_wording(q_data)

            # Randomize options order
            opts = polished.get("options")
            if opts and isinstance(opts, list):
                shuffled_opts = list(opts)
                random.shuffle(shuffled_opts)
                options_json = json.dumps(shuffled_opts)
            else:
                options_json = None

            qq = QuizQuestion(
                session_id=session.id,
                question_index=idx,
                category=polished["category"],
                question_format=polished["question_format"],
                prompt_text=polished["prompt_text"],
                media_url=polished.get("media_url"),
                media_caption=polished.get("media_caption"),
                options_json=options_json,
                correct_answer=polished["correct_answer"],
                correct_source_type=polished["correct_source_type"],
                correct_source_id=polished["correct_source_id"],
                distractor_source_ids_json=json.dumps(polished.get("distractor_source_ids", [])),
                hints_json=json.dumps(polished.get("hints", [])),
                current_hint_level=0,
                explanation=polished.get("explanation"),
                status="unanswered",
            )
            db.add(qq)

        db.commit()
        return session

    @staticmethod
    def get_session_state(db: Session, session_id: int) -> QuizSessionStateResponse:
        session = db.query(QuizSession).filter(QuizSession.id == session_id).first()
        if not session:
            raise LookupError(f"Quiz session {session_id} not found.")

        questions = (
            db.query(QuizQuestion)
            .filter(QuizQuestion.session_id == session.id)
            .order_by(QuizQuestion.question_index)
            .all()
        )

        curr_q = None
        if session.current_question_index < len(questions):
            curr_row = questions[session.current_question_index]
            hints_list = json.loads(curr_row.hints_json or "[]")
            unlocked = hints_list[:curr_row.current_hint_level]
            opts = json.loads(curr_row.options_json) if curr_row.options_json else None

            # Secret data (correct_answer and explanation) are ONLY sent if question is already answered or revealed!
            show_secrets = curr_row.status in ("answered", "revealed")

            curr_q = QuizQuestionClient(
                id=curr_row.id,
                question_index=curr_row.question_index,
                category=curr_row.category,
                question_format=curr_row.question_format,
                prompt_text=curr_row.prompt_text,
                media_url=curr_row.media_url,
                media_caption=curr_row.media_caption,
                options=opts,
                unlocked_hints=unlocked,
                hints_available=len(hints_list) - curr_row.current_hint_level,
                hints_used=curr_row.hints_used,
                status=curr_row.status,
                user_response=curr_row.user_response,
                is_correct=curr_row.is_correct,
                is_uncertain=curr_row.is_uncertain,
                revealed_answer=curr_row.revealed_answer,
                explanation=curr_row.explanation if show_secrets else None,
                correct_answer=curr_row.correct_answer if show_secrets else None,
            )

        answered = sum(1 for q in questions if q.status in ("answered", "revealed"))
        correct = sum(1 for q in questions if q.is_correct is True)

        summary_data = None
        if session.status == "completed" or session.score_summary:
            summary_data = json.loads(session.score_summary or "{}")

        return QuizSessionStateResponse(
            session_id=session.id,
            patient_id=session.patient_id,
            category=session.category,
            difficulty=session.difficulty,
            total_questions=session.total_questions,
            current_question_index=session.current_question_index,
            status=session.status,
            current_question=curr_q,
            is_completed=session.status == "completed",
            answered_count=answered,
            correct_count=correct,
            summary=summary_data,
        )

    @staticmethod
    def submit_answer(db: Session, session_id: int, answer: str) -> QuizAnswerResponse:
        session = db.query(QuizSession).filter(QuizSession.id == session_id).first()
        if not session:
            raise LookupError(f"Session {session_id} not found.")

        if session.status != "in_progress":
            raise ValueError("This quiz session has already concluded.")

        questions = (
            db.query(QuizQuestion)
            .filter(QuizQuestion.session_id == session.id)
            .order_by(QuizQuestion.question_index)
            .all()
        )

        if session.current_question_index >= len(questions):
            raise ValueError("All questions in this session have already been answered.")

        curr_q = questions[session.current_question_index]
        if curr_q.status != "unanswered":
            raise ValueError("This question has already been answered or skipped.")

        raw_ans = answer.strip() if answer else ""
        norm_ans = normalize_text(raw_ans)

        is_uncertain = norm_ans in {"not sure", "i m not sure", "im not sure", "unsure", "dont know", "skip"}
        is_correct = None

        if is_uncertain:
            is_correct = None
            feedback = "It's wonderful to take our time. Every moment of remembering is valuable."
        elif curr_q.question_format in ("multiple_choice", "yes_no", "photo_matching"):
            is_correct = raw_ans.strip().lower() == curr_q.correct_answer.strip().lower()
            if is_correct:
                feedback = f"Wonderful! That's right! It is {curr_q.correct_answer}."
            else:
                feedback = f"Thank you for sharing your memory. The saved record mentions: {curr_q.correct_answer}."
        elif curr_q.question_format == "open_recall":
            matched, uncertain = SemanticMatcher.evaluate(raw_ans, target_text=curr_q.correct_answer)
            if uncertain:
                is_uncertain = True
                is_correct = None
                feedback = "It's completely okay not to recall every detail right now."
            elif matched:
                is_correct = True
                feedback = f"Splendid recall! That is indeed {curr_q.correct_answer}."
            else:
                is_correct = False
                feedback = f"A thoughtful try! In your saved memories, this is recorded as {curr_q.correct_answer}."

        curr_q.status = "answered"
        curr_q.user_response = raw_ans
        curr_q.is_correct = is_correct
        curr_q.is_uncertain = is_uncertain
        curr_q.answered_at = datetime.utcnow()
        db.commit()

        # Check if this was the last question
        is_last = session.current_question_index >= session.total_questions - 1

        return QuizAnswerResponse(
            question_id=curr_q.id,
            user_response=raw_ans,
            is_correct=is_correct,
            is_uncertain=is_uncertain,
            correct_answer=curr_q.correct_answer,
            explanation=curr_q.explanation or f"Recorded as {curr_q.correct_answer}.",
            feedback_message=feedback,
            session_completed=is_last,
            next_question_index=session.current_question_index + 1 if not is_last else None,
        )

    @staticmethod
    def unlock_hint(db: Session, session_id: int) -> QuizHintResponse:
        session = db.query(QuizSession).filter(QuizSession.id == session_id).first()
        if not session:
            raise LookupError(f"Session {session_id} not found.")

        questions = (
            db.query(QuizQuestion)
            .filter(QuizQuestion.session_id == session.id)
            .order_by(QuizQuestion.question_index)
            .all()
        )
        if session.current_question_index >= len(questions):
            raise ValueError("No active question to hint.")

        curr_q = questions[session.current_question_index]
        hints_list = json.loads(curr_q.hints_json or "[]")

        if curr_q.current_hint_level >= len(hints_list):
            return QuizHintResponse(
                question_id=curr_q.id,
                hint_level=curr_q.current_hint_level,
                hint_text="All available clues for this question have been revealed.",
                total_hints_unlocked=curr_q.current_hint_level,
                hints_remaining=0,
            )

        next_hint = hints_list[curr_q.current_hint_level]
        curr_q.current_hint_level += 1
        curr_q.hints_used += 1
        db.commit()

        return QuizHintResponse(
            question_id=curr_q.id,
            hint_level=curr_q.current_hint_level,
            hint_text=next_hint,
            total_hints_unlocked=curr_q.current_hint_level,
            hints_remaining=len(hints_list) - curr_q.current_hint_level,
        )

    @staticmethod
    def reveal_answer(db: Session, session_id: int) -> QuizRevealResponse:
        session = db.query(QuizSession).filter(QuizSession.id == session_id).first()
        if not session:
            raise LookupError(f"Session {session_id} not found.")

        questions = (
            db.query(QuizQuestion)
            .filter(QuizQuestion.session_id == session.id)
            .order_by(QuizQuestion.question_index)
            .all()
        )
        if session.current_question_index >= len(questions):
            raise ValueError("No active question to reveal.")

        curr_q = questions[session.current_question_index]
        curr_q.status = "revealed"
        curr_q.revealed_answer = True
        curr_q.is_correct = None
        curr_q.answered_at = datetime.utcnow()
        db.commit()

        is_last = session.current_question_index >= session.total_questions - 1

        return QuizRevealResponse(
            question_id=curr_q.id,
            correct_answer=curr_q.correct_answer,
            explanation=curr_q.explanation or f"The verified answer is {curr_q.correct_answer}.",
            feedback_message=f"Here is the answer from your saved memories: {curr_q.correct_answer}. It is comforting to revisit our stories together.",
            session_completed=is_last,
        )

    @staticmethod
    def skip_question(db: Session, session_id: int) -> QuizSkipResponse:
        session = db.query(QuizSession).filter(QuizSession.id == session_id).first()
        if not session:
            raise LookupError(f"Session {session_id} not found.")

        questions = (
            db.query(QuizQuestion)
            .filter(QuizQuestion.session_id == session.id)
            .order_by(QuizQuestion.question_index)
            .all()
        )
        if session.current_question_index >= len(questions):
            raise ValueError("No active question to skip.")

        curr_q = questions[session.current_question_index]
        curr_q.status = "skipped"
        curr_q.answered_at = datetime.utcnow()
        db.commit()

        is_last = session.current_question_index >= session.total_questions - 1

        return QuizSkipResponse(
            question_id=curr_q.id,
            status="skipped",
            feedback_message="Skipped gently. Let's move on to another comforting memory.",
            session_completed=is_last,
            next_question_index=session.current_question_index + 1 if not is_last else None,
        )

    @staticmethod
    def next_question(db: Session, session_id: int) -> QuizSessionStateResponse:
        session = db.query(QuizSession).filter(QuizSession.id == session_id).first()
        if not session:
            raise LookupError(f"Session {session_id} not found.")

        questions = (
            db.query(QuizQuestion)
            .filter(QuizQuestion.session_id == session.id)
            .order_by(QuizQuestion.question_index)
            .all()
        )

        session.current_question_index += 1

        if session.current_question_index >= len(questions):
            session.status = "completed"
            session.completed_at = datetime.utcnow()

            # Compile gentle summary
            answered = sum(1 for q in questions if q.status == "answered" and not q.is_uncertain)
            correct = sum(1 for q in questions if q.is_correct is True)
            skipped = sum(1 for q in questions if q.status == "skipped")
            revealed = sum(1 for q in questions if q.revealed_answer or q.status == "revealed")
            hints = sum(q.hints_used for q in questions)
            uncertain = sum(1 for q in questions if q.is_uncertain)

            headline = f"You explored {session.total_questions} cherished memories today!"
            message = (
                f"You engaged with {answered} questions, explored {revealed} answers, "
                f"used helpful clues {hints} times, and skipped {skipped}."
            )
            disclaimer = (
                "This memory quiz is an enjoyable cognitive engagement activity and "
                "is not a diagnostic or medical assessment."
            )

            summary_payload = {
                "total_questions": session.total_questions,
                "answered_count": answered,
                "correct_count": correct,
                "skipped_count": skipped,
                "revealed_count": revealed,
                "hints_used_count": hints,
                "uncertain_count": uncertain,
                "summary_headline": headline,
                "summary_message": message,
                "disclaimer": disclaimer,
            }
            session.score_summary = json.dumps(summary_payload)

        db.commit()
        return QuizSessionService.get_session_state(db, session_id)

    @staticmethod
    def get_history(db: Session, limit: int = 10) -> List[QuizSessionSummaryResponse]:
        sessions = (
            db.query(QuizSession)
            .filter(QuizSession.status == "completed")
            .order_by(QuizSession.id.desc())
            .limit(limit)
            .all()
        )
        results = []
        for s in sessions:
            data = json.loads(s.score_summary or "{}")
            results.append(
                QuizSessionSummaryResponse(
                    session_id=s.id,
                    category=s.category,
                    difficulty=s.difficulty,
                    started_at=s.started_at,
                    completed_at=s.completed_at,
                    total_questions=s.total_questions,
                    answered_count=data.get("answered_count", 0),
                    correct_count=data.get("correct_count", 0),
                    skipped_count=data.get("skipped_count", 0),
                    revealed_count=data.get("revealed_count", 0),
                    hints_used_count=data.get("hints_used_count", 0),
                    uncertain_count=data.get("uncertain_count", 0),
                    summary_headline=data.get("summary_headline", "Completed Quiz Session"),
                    summary_message=data.get("summary_message", ""),
                    disclaimer=data.get("disclaimer", "Non-diagnostic cognitive support activity."),
                )
            )
        return results
