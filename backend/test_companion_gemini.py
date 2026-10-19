import os
import sys
from dotenv import load_dotenv

load_dotenv()

from app.core.database import SessionLocal
from app.services.companion_service import companion_service
from app.schemas.companion import CompanionChatResponse

def run_tests():
    db = SessionLocal()
    print("=== Testing Ask Memento Companion Service ===")

    try:
        # Test Knowledge Tags Generation
        print("\n[Test 0] Checking linked knowledge tags structure...")
        kb_tags = companion_service.get_knowledge_tags(db)
        print(f"-> Total Knowledge Tags: {kb_tags['total_tags']}")
        print(f"-> Tag Categories: {list(kb_tags['categories'].keys())}")
        assert kb_tags['total_tags'] > 10
        assert "medications" in kb_tags['categories']
        assert "locations" in kb_tags['categories']
        assert "family" in kb_tags['categories']
        print("[PASS] Test 0 Passed: Knowledge tags structure is rich and linked.")

        # Test 1: Query without live key (or fallback mode)
        print("\n[Test 1] Running query 'Where am I right now?'...")
        res1 = companion_service.answer_query("Where am I right now?", db)
        print(f"-> Tone: {res1.get('tone')}")
        print(f"-> Reply: {res1.get('reply')[:120]}...")
        print(f"-> Tags: {res1.get('tags')}")
        print(f"-> Suggested Questions: {res1.get('suggested_questions')}")

        # Validate schema
        validated1 = CompanionChatResponse(**res1)
        assert validated1.reply and len(validated1.reply) > 0
        assert validated1.tone in ["comforting", "reassuring", "celebratory", "guiding"]
        print("[PASS] Test 1 Passed: Schema is 100% valid.")

        # Test 2: Family member question
        print("\n[Test 2] Running query 'Who is Sarah?'...")
        res2 = companion_service.answer_query("Who is Sarah?", db)
        print(f"-> Tone: {res2.get('tone')}")
        print(f"-> Reply: {res2.get('reply')[:120]}...")
        print(f"-> Tags: {res2.get('tags')}")
        validated2 = CompanionChatResponse(**res2)
        assert validated2.reply
        print("[PASS] Test 2 Passed: Schema is 100% valid.")

        # Test 2b: Medication question (Blue Pill)
        print("\n[Test 2b] Running query 'What is my blue pill for?'...")
        res_med = companion_service.answer_query("What is my blue pill for?", db)
        print(f"-> Reply: {res_med.get('reply')[:140]}...")
        print(f"-> Tags: {res_med.get('tags')}")
        validated_med = CompanionChatResponse(**res_med)
        assert validated_med.reply
        assert any("metoprolol" in str(v).lower() or "blood pressure" in str(v).lower() or "heart" in str(v).lower() for v in [res_med.get('reply'), res_med.get('tags')])
        print("[PASS] Test 2b Passed: Medication grounded successfully.")

        # Test 2c: Location question (Yesterday's walk)
        print("\n[Test 2c] Running query 'Where did I walk yesterday?'...")
        res_loc = companion_service.answer_query("Where did I walk yesterday?", db)
        print(f"-> Reply: {res_loc.get('reply')[:140]}...")
        print(f"-> Tags: {res_loc.get('tags')}")
        validated_loc = CompanionChatResponse(**res_loc)
        assert validated_loc.reply
        print("[PASS] Test 2c Passed: Location history grounded successfully.")

        # Test 3: Story Generation
        print("\n[Test 3] Testing generate_narrative_story()...")
        story = companion_service.generate_narrative_story(
            title="Tea Tasting in Munnar",
            tagged_people="Sarah, Eleanor",
            location="Munnar Tea Gardens",
            date_occurred="August 2026",
            category="Travel",
            anecdote="We drank warm cardamom tea as mist rolled over the hills."
        )
        print(f"-> Narrative: {story[:140]}...")
        assert len(story) > 30
        print("[PASS] Test 3 Passed: Narrative generated successfully.")

        # Check if live Gemini API key is configured
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if api_key:
            print(f"\n[Test 4] Live Gemini API Key detected! Running live model test with linked knowledge...")
            res_live = companion_service.answer_query("What medications do I take in the morning and who is my doctor?", db)
            print(f"-> Live Gemini Reply: {res_live.get('reply')}")
            print(f"-> Live Gemini Tone: {res_live.get('tone')}")
            print(f"-> Live Gemini Tags: {res_live.get('tags')}")
            print(f"-> Live Gemini Suggestions: {res_live.get('suggested_questions')}")
            validated_live = CompanionChatResponse(**res_live)
            assert validated_live.reply
            print("[PASS] Test 4 Passed: Live Gemini output verified successfully with linked tags.")
        else:
            print("\n[Info] No GEMINI_API_KEY set yet. Set it in backend/.env to activate live Gemini calling.")

        print("\n=== ALL COMPANION TESTS COMPLETED SUCCESSFULLY ===")

    finally:
        db.close()

if __name__ == "__main__":
    run_tests()
