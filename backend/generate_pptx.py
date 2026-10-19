import sys
import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.enum.text import PP_ALIGN
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE

def create_presentation():
    prs = Presentation()
    # 16:9 widescreen layout
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    blank_layout = prs.slide_layouts[6]

    # Color Palette (Warm Dementia-Friendly Palette)
    BG_COLOR = RGBColor(250, 247, 242)      # #FAF7F2 Warm Cream
    PRIMARY_ROSE = RGBColor(225, 29, 72)    # #E11D48 Warm Rose
    SECONDARY_AMBER = RGBColor(217, 119, 6) # #D97706 Warm Amber
    TEXT_DARK = RGBColor(30, 41, 59)        # #1E293B Slate 800
    TEXT_MUTED = RGBColor(100, 116, 139)    # #64748B Slate 500
    CARD_BG = RGBColor(255, 255, 255)       # White
    ACCENT_TEAL = RGBColor(13, 148, 136)    # #0D9488 Teal 600
    ACCENT_INDIGO = RGBColor(79, 70, 229)   # #4F46E5 Indigo 600

    def add_background(slide):
        bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, prs.slide_height)
        bg.fill.solid()
        bg.fill.fore_color.rgb = BG_COLOR
        bg.line.fill.background()

    def add_header(slide, title_text, category_text="MEMENTO COGNITIVE COMPANION"):
        # Header category pill
        cat_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.4), Inches(8), Inches(0.4))
        tf_c = cat_box.text_frame
        p_c = tf_c.paragraphs[0]
        p_c.text = f"🌸  {category_text.upper()}"
        p_c.font.size = Pt(11)
        p_c.font.bold = True
        p_c.font.color.rgb = PRIMARY_ROSE

        # Main Title
        title_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.75), Inches(11), Inches(0.8))
        tf_t = title_box.text_frame
        p_t = tf_t.paragraphs[0]
        p_t.text = title_text
        p_t.font.size = Pt(26)
        p_t.font.bold = True
        p_t.font.color.rgb = TEXT_DARK

    def add_card(slide, left, top, width, height, title, items, title_color=PRIMARY_ROSE):
        card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = RGBColor(226, 232, 240)
        card.line.width = Pt(1.5)

        tf = card.text_frame
        tf.margin_left = Inches(0.25)
        tf.margin_right = Inches(0.25)
        tf.margin_top = Inches(0.25)
        tf.margin_bottom = Inches(0.25)
        tf.word_wrap = True

        p0 = tf.paragraphs[0]
        p0.text = title
        p0.font.size = Pt(16)
        p0.font.bold = True
        p0.font.color.rgb = title_color
        p0.space_after = Pt(10)

        for item in items:
            p = tf.add_paragraph()
            p.text = f"• {item}"
            p.font.size = Pt(12)
            p.font.color.rgb = TEXT_DARK
            p.space_after = Pt(6)

    # -------------------------------------------------------------
    # SLIDE 1: Title Slide
    # -------------------------------------------------------------
    s1 = prs.slides.add_slide(blank_layout)
    add_background(s1)

    # Decorative Card in center
    s1_card = s1.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1.5), Inches(1.2), Inches(10.33), Inches(5.1))
    s1_card.fill.solid()
    s1_card.fill.fore_color.rgb = CARD_BG
    s1_card.line.color.rgb = RGBColor(244, 63, 94)
    s1_card.line.width = Pt(2)

    tf1 = s1_card.text_frame
    tf1.word_wrap = True
    tf1.margin_left = Inches(0.8)
    tf1.margin_right = Inches(0.8)
    tf1.margin_top = Inches(0.8)

    p1 = tf1.paragraphs[0]
    p1.text = "🌸 MEMENTO"
    p1.font.size = Pt(44)
    p1.font.bold = True
    p1.font.color.rgb = PRIMARY_ROSE

    p2 = tf1.add_paragraph()
    p2.text = "AI-Powered Cognitive Companion & Reminiscence Vault"
    p2.font.size = Pt(22)
    p2.font.bold = True
    p2.font.color.rgb = TEXT_DARK
    p2.space_before = Pt(8)
    p2.space_after = Pt(16)

    p3 = tf1.add_paragraph()
    p3.text = "A gentle, clinically inspired digital sanctuary designed for individuals living with memory loss, MCI, and Alzheimer's—connecting patients and caregivers through authentic voices, familiar faces, and comforting stories."
    p3.font.size = Pt(14)
    p3.font.color.rgb = TEXT_MUTED
    p3.space_after = Pt(24)

    p4 = tf1.add_paragraph()
    p4.text = "Tech Stack: React 18 • Vite • FastAPI • Python 3.10 • dlib Facial Encodings • Web Speech API • SQLite"
    p4.font.size = Pt(12)
    p4.font.bold = True
    p4.font.color.rgb = ACCENT_TEAL

    # -------------------------------------------------------------
    # SLIDE 2: Problem Statement & Clinical Context
    # -------------------------------------------------------------
    s2 = prs.slides.add_slide(blank_layout)
    add_background(s2)
    add_header(s2, "The Challenge: Memory Loss, Confusion & Caregiver Strain")

    add_card(s2, Inches(0.8), Inches(1.8), Inches(3.6), Inches(4.8),
             "🧠 The Clinical Problem", [
                 "Over 55 Million people worldwide live with Alzheimer's and progressive dementia.",
                 "Episodic memory fails first, triggering severe panic, disorientation, and wandering anxiety.",
                 "Daily questions like 'Where am I?' and 'Who are you?' cause distress for both patient and family."
             ], PRIMARY_ROSE)

    add_card(s2, Inches(4.8), Inches(1.8), Inches(3.6), Inches(4.8),
             "💡 Reminiscence Therapy", [
                 "Clinical studies show recalling cherished life memories stimulates preserved neural pathways.",
                 "Hearing authentic family voices triggers emotional dopamine and eases agitated states.",
                 "Familiar visual faces ground patients in a safe, loving reality without clinical sterility."
             ], SECONDARY_AMBER)

    add_card(s2, Inches(8.8), Inches(1.8), Inches(3.7), Inches(4.8),
             "📉 The Caregiver Gap", [
                 "Caregivers suffer extreme emotional burnout repeating orientation details constantly.",
                 "Generic apps (notes, standard photo albums) are too complex and confusing for seniors.",
                 "Need for an automated, compassionate bridge that preserves dignity."
             ], ACCENT_INDIGO)

    # -------------------------------------------------------------
    # SLIDE 3: The Solution - Memento Core Architecture
    # -------------------------------------------------------------
    s3 = prs.slides.add_slide(blank_layout)
    add_background(s3)
    add_header(s3, "The Solution: Dual-Mode Cognitive Sanctuary")

    add_card(s3, Inches(0.8), Inches(1.8), Inches(5.6), Inches(4.8),
             "🌸 1. Patient Mode (Clutter-Free Simplicity)", [
                 "Zero complex menus, distraction-free interface.",
                 "Extra-large accessible typography with instant scalable sizing (A / A+ / A++).",
                 "Warm, soothing aesthetic (#FAF7F2) avoiding cold medical white.",
                 "Full speech narration so Eleanor can listen rather than struggle to read.",
                 "Always-available 1-Click Grounding Emergency Calm button."
             ], PRIMARY_ROSE)

    add_card(s3, Inches(6.8), Inches(1.8), Inches(5.6), Inches(4.8),
             "🛡️ 2. Caregiver Portal (Remote Vault Administration)", [
                 "Caregivers remotely curate and publish family memories and audio notes.",
                 "Upload photos with automatic local facial recognition tag discovery.",
                 "Manage the Loved Ones Directory (names, relationships, emergency contacts).",
                 "Craft comforting therapeutic 2nd-person stories with one click.",
                 "Audit and delete outdated content seamlessly."
             ], ACCENT_INDIGO)

    # -------------------------------------------------------------
    # SLIDE 4: Key Feature Modules
    # -------------------------------------------------------------
    s4 = prs.slides.add_slide(blank_layout)
    add_background(s4)
    add_header(s4, "Feature Suite: Holistic Memory Care Ecosystem")

    add_card(s4, Inches(0.8), Inches(1.8), Inches(3.7), Inches(2.3),
             "🧭 Today's Compass", [
                 "Live temporal grounding (date, clock, season).",
                 "Identity reassurance & safe residence confirmation.",
                 "Interactive daily care checklist with DB persistence."
             ], PRIMARY_ROSE)

    add_card(s4, Inches(4.8), Inches(1.8), Inches(3.7), Inches(2.3),
             "📖 Life Story Timeline", [
                 "Organized into 4 intuitive life-chapter anchors.",
                 "Multi-attribute search across people, tags, places.",
                 "Auto-TTS voice narration & sensory narrative modal."
             ], SECONDARY_AMBER)

    add_card(s4, Inches(8.8), Inches(1.8), Inches(3.7), Inches(2.3),
             "🎙️ Voice-to-Memory", [
                 "Live speech-to-text microphone dictation.",
                 "Voice note recorder & audio file upload.",
                 "Authentic family voice playback on timeline."
             ], ACCENT_TEAL)

    add_card(s4, Inches(0.8), Inches(4.3), Inches(3.7), Inches(2.3),
             "🔍 AI Face Scanner", [
                 "Identifies family members via 128-d face encodings.",
                 "Bounding boxes with relationships & confidence.",
                 "One-tap jump to shared memories with that person."
             ], ACCENT_INDIGO)

    add_card(s4, Inches(4.8), Inches(4.3), Inches(3.7), Inches(2.3),
             "💬 Ask Memento Companion", [
                 "Calming conversational AI for disorientation/fear.",
                 "Queries live SQLite database for schedules & relatives.",
                 "Suggested prompt pills ('Where am I?', 'Who is Sarah?')."
             ], PRIMARY_ROSE)

    add_card(s4, Inches(8.8), Inches(4.3), Inches(3.7), Inches(2.3),
             "🎮 Cognitive Recall Games", [
                 "Face & Name Match Quiz (reinforces familiarity).",
                 "Memory Trivia Quiz dynamically populated from DB.",
                 "Warm encouragement with zero penalty scores."
             ], SECONDARY_AMBER)

    # -------------------------------------------------------------
    # SLIDE 5: Deep Dive: Voice-to-Memory Innovation
    # -------------------------------------------------------------
    s5 = prs.slides.add_slide(blank_layout)
    add_background(s5)
    add_header(s5, "Deep Dive: Voice-to-Memory & Audio Reminiscence")

    add_card(s5, Inches(0.8), Inches(1.8), Inches(5.6), Inches(4.8),
             "🎙️ Dual Speech-to-Text Architecture", [
                 "1. Live Microphone Dictation (Web Speech API):",
                 "   • Streams spoken words into text in real time with zero latency.",
                 "   • Visual pulsing audio wave feedback while speaking.",
                 "   • Perfect for seniors/caregivers who prefer speaking over typing.",
                 "2. In-Modal Voice Note Recorder & Audio Upload:",
                 "   • Records 10–60s audio clips via browser MediaRecorder.",
                 "   • Supports .mp3, .wav, .m4a, and .webm file uploads.",
                 "   • Backend speech_recognition pipeline transcribes audio."
             ], PRIMARY_ROSE)

    add_card(s5, Inches(6.8), Inches(1.8), Inches(5.6), Inches(4.8),
             "❤️ The Power of Authentic Voice Playback", [
                 "Clinical Value:",
                 "   • Hearing a daughter or grandchild's real voice produces higher emotional resonance than robotic TTS.",
                 "Timeline Voice Button:",
                 "   • Cards with audio feature a glowing 'Loved One's Voice' button.",
                 "   • Plays authentic recording with animated waveform indicator.",
                 "Story Modal Dual Player:",
                 "   • Eleanor can choose between listening to the genuine family recording or the soothing AI narrative."
             ], SECONDARY_AMBER)

    # -------------------------------------------------------------
    # SLIDE 6: Deep Dive: AI Face Recognition & Storytelling
    # -------------------------------------------------------------
    s6 = prs.slides.add_slide(blank_layout)
    add_background(s6)
    add_header(s6, "Deep Dive: Facial Recognition & Contextual Storytelling")

    add_card(s6, Inches(0.8), Inches(1.8), Inches(5.6), Inches(4.8),
             "🔍 Local Facial Recognition Engine", [
                 "Deep Metric Learning via dlib ResNet Architecture:",
                 "   • Generates 128-dimensional vector embeddings for each face.",
                 "   • 99.38% benchmark accuracy on Labeled Faces in the Wild.",
                 "Privacy-Preserving & Local:",
                 "   • References preloaded from backend/ai_tests/known_faces/.",
                 "   • No sensitive photos sent to external cloud APIs.",
                 "Automated Memory Tagging:",
                 "   • Uploading a photo in Add Memory automatically tags recognized family members without manual typing."
             ], ACCENT_INDIGO)

    add_card(s6, Inches(6.8), Inches(1.8), Inches(5.6), Inches(4.8),
             "✨ Contextual AI Narrative Generator", [
                 "2nd-Person Therapeutic Framing:",
                 "   • 'You were sitting in the garden drinking tea with Sarah...'",
                 "   • Validates patient identity and lived experience.",
                 "Sensory Detail Injection:",
                 "   • Intelligently weaves scents (lavender, apple pie), sounds (chirping birds), and scenery (mountain breeze).",
                 "Audio Read-Aloud Integration:",
                 "   • Caregivers can test narrative audio playback before saving."
             ], PRIMARY_ROSE)

    # -------------------------------------------------------------
    # SLIDE 7: Technical Architecture
    # -------------------------------------------------------------
    s7 = prs.slides.add_slide(blank_layout)
    add_background(s7)
    add_header(s7, "System Architecture & Engineering Implementation")

    add_card(s7, Inches(0.8), Inches(1.8), Inches(3.6), Inches(4.8),
             "💻 Frontend Layer", [
                 "React 18 & Vite 8",
                 "Tailwind CSS Design System",
                 "Web Speech API (TTS & STT)",
                 "MediaRecorder API",
                 "Lucide React Iconography",
                 "Axios REST Client with Unified Static Asset URL Resolver"
             ], PRIMARY_ROSE)

    add_card(s7, Inches(4.8), Inches(1.8), Inches(3.6), Inches(4.8),
             "⚙️ Backend API Layer", [
                 "FastAPI (Asynchronous REST)",
                 "Uvicorn ASGI Server",
                 "SQLAlchemy 2.0 ORM",
                 "Pydantic v2 Type Encoders",
                 "Modular Router Architecture:",
                 "  • /memories (CRUD & audio)",
                 "  • /people (Loved ones)",
                 "  • /faces (Face scanner)",
                 "  • /orientation (Compass)",
                 "  • /companion (Chatbot)"
             ], ACCENT_TEAL)

    add_card(s7, Inches(8.8), Inches(1.8), Inches(3.7), Inches(4.8),
             "📦 Storage & AI Pipelines", [
                 "SQLite Relational DB (memento.db)",
                 "face-recognition (128-d encodings)",
                 "SpeechRecognition & PyDub",
                 "Pillow Image Processing",
                 "Local Media Storage:",
                 "  • /static/uploads/ (photos & audio)",
                 "  • /static/known_faces/ (references)"
             ], ACCENT_INDIGO)

    # -------------------------------------------------------------
    # SLIDE 8: Competitive Advantage
    # -------------------------------------------------------------
    s8 = prs.slides.add_slide(blank_layout)
    add_background(s8)
    add_header(s8, "Competitive Advantage: What Makes Memento Unique")

    add_card(s8, Inches(0.8), Inches(1.8), Inches(2.7), Inches(4.8),
             "Generic Photo Frames", [
                 "❌ Static slide shows",
                 "❌ No narrative context",
                 "❌ No voice playback",
                 "❌ Confusing tiny buttons",
                 "❌ No panic reassurance"
             ], TEXT_MUTED)

    add_card(s8, Inches(3.8), Inches(1.8), Inches(2.7), Inches(4.8),
             "Care Reminder Apps", [
                 "❌ Cold, medical checklists",
                 "❌ Lacks emotional warmth",
                 "❌ Causes anxiety/guilt",
                 "❌ No face recognition",
                 "❌ High cognitive load"
             ], TEXT_MUTED)

    add_card(s8, Inches(6.8), Inches(1.8), Inches(5.7), Inches(4.8),
             "🌸 Memento Cognitive Companion", [
                 "✅ Active Reminiscence Therapy with sensory narrative stories.",
                 "✅ Authentic Family Voice Recording vault alongside photos.",
                 "✅ AI Facial Recognition to identify visiting relatives.",
                 "✅ Dual-mode design: distraction-free for patients, rich for caregivers.",
                 "✅ Dynamic cognitive games powered by real personal memories.",
                 "✅ 1-Click 4-7-8 Breathing & Location Grounding panic button.",
                 "✅ 100% Privacy-Preserving local database and media storage."
             ], PRIMARY_ROSE)

    # -------------------------------------------------------------
    # SLIDE 9: Current Limitations & Engineering Solutions
    # -------------------------------------------------------------
    s9 = prs.slides.add_slide(blank_layout)
    add_background(s9)
    add_header(s9, "Engineering Challenges & Current Considerations")

    add_card(s9, Inches(0.8), Inches(1.8), Inches(5.6), Inches(4.8),
             "⚠️ Current Considerations", [
                 "1. CPU Encodings Computation:",
                 "   • High-resolution 4K photos take 1–2s to compute on CPU.",
                 "2. Server Audio Format Dependencies:",
                 "   • WAV audio is natively parsed in Python standard library; non-WAV server conversions benefit from system ffmpeg.",
                 "3. Single-Patient Architecture:",
                 "   • Currently configured for an individual care recipient (e.g. Eleanor).",
                 "4. Browser Permissions:",
                 "   • Microphone and camera require explicit permission grants."
             ], SECONDARY_AMBER)

    add_card(s9, Inches(6.8), Inches(1.8), Inches(5.6), Inches(4.8),
             "🛡️ Engineering Solutions Implemented", [
                 "1. Automated Image Downsampling:",
                 "   • Images dynamically resized to max 1200px before face detection.",
                 "2. Client-Side Speech API:",
                 "   • Web Speech API provides zero-latency STT without server CPU load.",
                 "3. Graceful Fallbacks:",
                 "   • If face detection finds no matches or audio transcription fails, memory creation proceeds smoothly without blocking.",
                 "4. Persistent SQLite Architecture:",
                 "   • Instant startup, zero external DB configuration, fully portable."
             ], ACCENT_TEAL)

    # -------------------------------------------------------------
    # SLIDE 10: Future Roadmap & Vision
    # -------------------------------------------------------------
    s10 = prs.slides.add_slide(blank_layout)
    add_background(s10)
    add_header(s10, "Future Roadmap: Expanding the Cognitive Care Frontier")

    add_card(s10, Inches(0.8), Inches(1.8), Inches(3.7), Inches(2.3),
             "🎵 Nostalgia Jukebox", [
                 "Musical memory remains intact longest.",
                 "Era-specific calming playlists (1950s–1970s) linked to memory chapters."
             ], PRIMARY_ROSE)

    add_card(s10, Inches(4.8), Inches(1.8), Inches(3.7), Inches(2.3),
             "📍 Safe-Zone Geofencing", [
                 "GPS perimeter tracking with wandering alerts to caregivers.",
                 "Instant visual return-home navigation."
             ], SECONDARY_AMBER)

    add_card(s10, Inches(8.8), Inches(1.8), Inches(3.7), Inches(2.3),
             "⌚ Biometric Agitation Monitor", [
                 "Apple Watch / Fitbit pulse spike detection.",
                 "Automatically triggers grounding modal during panic episodes."
             ], ACCENT_TEAL)

    add_card(s10, Inches(0.8), Inches(4.3), Inches(3.7), Inches(2.3),
             "📊 Caregiver Clinical Diary", [
                 "1-Click daily mood log (Peaceful, Agitated, Confused).",
                 "Helps physicians evaluate sun-downing patterns and medication efficacy."
             ], ACCENT_INDIGO)

    add_card(s10, Inches(4.8), Inches(4.3), Inches(3.7), Inches(2.3),
             "🗣️ Ambient Smart Speaker", [
                 "Alexa / Google Nest ambient skill.",
                 "Patient can ask 'Who is visiting today?' aloud without touching screen."
             ], PRIMARY_ROSE)

    add_card(s10, Inches(8.8), Inches(4.3), Inches(3.7), Inches(2.3),
             "📱 Native Kiosk App", [
                 "Locked tablet kiosk mode (iPad / Android).",
                 "Prevents accidental app closing or system misconfiguration."
             ], SECONDARY_AMBER)

    # -------------------------------------------------------------
    # SLIDE 11: Summary & Conclusion
    # -------------------------------------------------------------
    s11 = prs.slides.add_slide(blank_layout)
    add_background(s11)

    s11_card = s11.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1.5), Inches(1.2), Inches(10.33), Inches(5.1))
    s11_card.fill.solid()
    s11_card.fill.fore_color.rgb = CARD_BG
    s11_card.line.color.rgb = PRIMARY_ROSE
    s11_card.line.width = Pt(2)

    tf11 = s11_card.text_frame
    tf11.word_wrap = True
    tf11.margin_left = Inches(0.8)
    tf11.margin_right = Inches(0.8)
    tf11.margin_top = Inches(0.8)

    p11_1 = tf11.paragraphs[0]
    p11_1.text = "🌸 Restoring Dignity, Calm & Human Connection"
    p11_1.font.size = Pt(36)
    p11_1.font.bold = True
    p11_1.font.color.rgb = PRIMARY_ROSE

    p11_2 = tf11.add_paragraph()
    p11_2.text = "Memento demonstrates how compassionate AI can transform memory care from stressful repetition into joyful reminiscing."
    p11_2.font.size = Pt(18)
    p11_2.font.color.rgb = TEXT_DARK
    p11_2.space_before = Pt(12)
    p11_2.space_after = Pt(20)

    p11_3 = tf11.add_paragraph()
    p11_3.text = "• Fully functional end-to-end (FastAPI + React + SQLite + local AI)\n• Live Speech-to-Text & Authentic Voice Vault\n• 128-D Facial Recognition & Contextual Storytelling\n• Dementia-first senior accessibility & Caregiver Portal"
    p11_3.font.size = Pt(14)
    p11_3.font.color.rgb = TEXT_MUTED
    p11_3.space_after = Pt(28)

    p11_4 = tf11.add_paragraph()
    p11_4.text = "Thank You! • Questions & Discussion Welcome"
    p11_4.font.size = Pt(20)
    p11_4.font.bold = True
    p11_4.font.color.rgb = SECONDARY_AMBER

    # Save presentation
    output_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "Memento_Presentation.pptx"))
    prs.save(output_path)
    print(f"Presentation saved successfully to: {output_path}")

if __name__ == "__main__":
    create_presentation()
