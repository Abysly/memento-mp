# 🌸 Memento — AI Cognitive Companion & Memory Vault

> **An empathetic, AI-powered cognitive companion and reminiscence therapy vault designed for seniors experiencing memory loss, mild cognitive impairment (MCI), and early-to-mid stage dementia, alongside their families and caregivers.**

---

## 📌 Table of Contents
1. [Overview & Clinical Purpose](#-overview--clinical-purpose)
2. [Key Frameworks & Tech Stack](#-key-frameworks--tech-stack)
3. [Comprehensive Feature Suite](#-comprehensive-feature-suite)
4. [System Architecture](#-system-architecture)
5. [Process Flowcharts](#-process-flowcharts)
6. [Getting Started & Local Setup](#-getting-started--local-setup)
7. [Adding Real Family Data](#-adding-real-family-data)
8. [Current Drawbacks & Limitations](#-current-drawbacks--limitations)
9. [Future Roadmap & Recommendations](#-future-roadmap--recommendations)
10. [License & Acknowledgments](#-license--acknowledgments)

---

## 🌸 Overview & Clinical Purpose

For individuals living with Alzheimer's and dementia, confusion and episodic memory loss often induce fear, disorientation, and agitation. **Memento** bridges this gap using clinically recognized therapeutic practices:

* **Reminiscence Therapy**: Surrounding patients with familiar photos, authentic family voices, and life milestones to restore personal identity and dopamine.
* **Temporal & Spatial Grounding**: Reassuring patients of their name, safety, home address, and today's schedule at any moment.
* **Cognitive Stimulation**: Friendly recall games that exercise face-name recognition and personal episodic memory without stress or failure penalties.
* **Dementia-First Accessibility**: Extra-large scalable typography, gentle warm pastel palette (`#FAF7F2`), zero cluttered menus, and automatic voice narration for visual comfort.

---

## 🛠️ Key Frameworks & Tech Stack

### Frontend
| Technology | Role & Purpose |
| :--- | :--- |
| **React 18** | Component architecture, state management, interactive modals |
| **Vite 8** | Ultra-fast client build pipeline and HMR development server |
| **Tailwind CSS** | Custom styling, warm dementia-friendly aesthetic, responsive layouts |
| **Leaflet & React-Leaflet** | OpenStreetMap interactive mapping, custom markers, polylines, safe-zone circles |
| **Lucide React** | Cohesive, accessible iconography |
| **Axios** | RESTful HTTP client with unified backend URL handling |
| **Web Speech API** | Client-side Speech-to-Text dictation and natural Speech Synthesis |
| **MediaRecorder API** | In-browser high-fidelity voice recording from microphone |

### Backend & AI Pipelines
| Technology | Role & Purpose |
| :--- | :--- |
| **FastAPI** | High-performance asynchronous Python web API framework |
| **Uvicorn** | Lightning-fast ASGI production web server |
| **SQLAlchemy 2.0** | ORM for database models, migrations, and relationship mapping |
| **SQLite** | Lightweight, zero-config local relational database (`memento.db`) |
| **Pydantic v2** | Request validation, serialization, and type enforcement |
| **face-recognition & dlib** | 128-dimensional Deep Metric Face Encodings (99.38% LFW accuracy) |
| **SpeechRecognition & PyDub** | Audio file processing, format conversion, and speech transcription |
| **Pillow (PIL)** | Image resizing, metadata extraction, and static asset processing |

---

## 🌟 Comprehensive Feature Suite

### 1. 🧭 Today's Compass (Temporal Orientation)
* **Real-Time Temporal Anchors**: Displays dynamic date, day of week, real-time clock, season, and time-of-day greetings (*"Morning"*, *"Afternoon"*, *"Evening"*).
* **Identity Reassurance**: Gentle cards reminding the patient of their name (*"You are Eleanor Vance"*), room details, and safe residence.
* **Interactive Daily Routine Checklist**: Scheduled daily tasks with checkboxes that persist completion states to the SQLite database.
* **Emergency Caregiver Hotline**: One-click direct dial to the primary caregiver with phone and address details.

### 2. 📖 Past Memories Timeline (Chronological Reminiscence)
* **Time-Anchor Chapters**: Groups memories into intuitive life eras rather than overwhelming exact timestamps:
  * 🌸 *This Week & Recent Days*
  * ☀️ *Last Summer & Recent Trips (2025–2026)*
  * 🏡 *When The Kids Were Growing Up (Family Years)*
  * 🎓 *From Your College & Youth Days (1970s)*
* **Multi-Attribute Search & Filter**: Search memories by title, location, loved ones, or anecdote, with category pills (*Family*, *Travel*, *Milestones*, *Daily Joy*).
* **Text-to-Speech (TTS) Narration**: One-click audio button to read the story aloud.
* **Story Popup Dialog**: Full-screen photo view with rich sensory narrative retelling and location badges.

### 3. 🎙️ Voice-to-Memory (Live Speech-to-Text & Audio Vault)
* **Live Microphone Dictation**: Real-time speech-to-text dictation directly into memory notes using the browser's `SpeechRecognition` API.
* **Direct Voice Note Recorder**: In-modal microphone recorder (`MediaRecorder`) to record authentic audio messages from family members.
* **Audio File Upload**: Upload `.mp3`, `.wav`, `.m4a`, or `.webm` voice memos with automated backend transcription (`/api/v1/memories/upload-audio`).
* **Authentic Voice Timeline Playback**: Memory cards with attached audio feature a glowing **"🎙️ Loved One's Voice"** button, allowing patients to hear the genuine voice of their family member.

### 4. ✨ Contextual AI Storyteller
* **Compassionate 2nd-Person Retelling**: Automatically transforms memory keywords, tags, dates, and locations into soothing stories (e.g. *"You were sipping warm tea on the porch with your loving daughter Sarah..."*).
* **Sensory Details Generator**: Injects comforting sensory cues (scent of blooming lavender, sweet aroma of cinnamon pies, gentle mountain breezes).
* **Audio Preview**: Caregivers can listen to the story aloud via speech synthesis before publishing.

### 5. 👥 Who's Who (Loved Ones Directory)
* **Familiar People Gallery**: Profile cards featuring portrait photos, relationship labels (e.g., *"Your Grandson"*), personal bios, key shared memories, and last seen indicators.
* **Audio Introductions**: Clickable voice introduction describing each person to alleviate recognition anxiety.
* **Memory Cross-Linking**: One-click button on each person's card (*"View Memories with Sarah"*) filters the timeline to shared moments.

### 6. 🔍 AI Facial Recognition Scanner
* **Camera / Upload / Sample Scanning**: Upload any photo or webcam capture to identify familiar people.
* **128-D Encodings Matching**: Compares face encodings against known reference faces in `backend/ai_tests/known_faces/`.
* **Visual Bounding Boxes**: Highlights detected faces with name tags, relationship badges, and confidence metrics.
* **Direct Profile Navigation**: Tap detected name to jump directly to their profile and shared memories.

### 7. 💬 Ask Memento (Cognitive AI Companion)
* **Reassurance Conversational Agent**: Designed specifically for moments of panic, confusion, or disorientation.
* **Live Database Context**: Dynamically looks up patient identity, current schedule, familiar relatives, and memories from the SQLite database.
* **Suggested Calming Prompts**: One-click prompt chips (*"Where am I?"*, *"Who is Sarah?"*, *"What are we doing today?"*, *"Tell me a happy memory"*).
* **Audio Read-Aloud**: All replies can be listened to with calming speech synthesis.

### 8. 🎮 Cognitive Recall Games
* **Face & Name Match Game**: Displays a loved one's photo and prompts the patient with gentle multiple-choice options, reinforcing facial recognition.
* **Memory Trivia Game**: Dynamically pulls questions from actual database memories (e.g. *"Where did you enjoy tea with Sarah?"*).
* **Gentle Encouragement**: Warm affirmation feedback with no time pressure or negative scores.

### 9. 🛡️ Need Reassurance? (Emergency Grounding Modal)
* **Instant 1-Click Access**: Dedicated emergency calming button available on every screen.
* **4-7-8 Breathing Pacer**: Visual animated breathing circle to reduce heart rate and acute anxiety.
* **Location Grounding**: Immediate statement of current safe location and room number.
* **Direct Contact Dialer**: One-tap emergency call to daughter/caregiver.

### 10. 🔒 Caregiver & Family Portal
* **Dedicated Mode Switcher**: Separate caregiver interface that keeps the patient view simple and distraction-free.
* **Remote Memory Vault Management**: Upload family photos, verify auto-detected face tags, and draft stories.
* **Loved Ones Directory Management**: Add new relatives, phone numbers, bios, and portrait photos.
* **Content Deletion**: Delete outdated or inaccurate records from the database.

### 11. 🗺️ Safe Zone Geofencing & Journey History Map
* **Interactive Leaflet & OpenStreetMap**: Responsive map interface with custom home, current location, and numbered chronological stop badges.
* **Safe-Zone Virtual Perimeter**: Visual green safety circle rendered around the patient's home (e.g., 600m radius), configurable per patient.
* **Real-Time Breach Alerts**: Automatic perimeter breach detection with high-visibility alerts (*"Outside Safe Zone!"*), distance calculations, and caregiver notification triggers.
* **Historical Timeline Filtering**: One-tap date filters (*"Yesterday"*, *"Today"*, *"All Days"*) rendering smooth route polylines connecting visited locations.
* **"Guide Me Home 🏡" Return Navigation**: One-click guidance button that computes the direct return path, highlights the return polyline, displays estimated walking time, and audibly narrates calm, step-by-step reassuring directions.

### 12. 🌳 Interactive Family Tree & Relationship Graph ("Who's Who")
* **Interactive Network Visualization**: Built with `@xyflow/react` (React Flow), displaying an accessible visual family tree with Eleanor (You) as the loving root anchor.
* **Generational Hierarchy**: Clearly visualizes multi-generation relationships connecting Eleanor to children (Sarah Vance), grandchildren (Abhijith, Maya Vance), extended family (Hari), and medical care circle (Dr. Linda Evans).
* **Accessible Node Cards**: Touch-friendly family cards with photo avatars, relationship badges, and last seen indicators.
* **Spotlight Detail Card**: Click any family node to open a spotlight panel with reassuring voice narration, direct phone dialer (`tel:...`), memory timeline filtering, and shared memories summary.
* **Dual-View Switcher**: One-tap toggle between the **Interactive Family Tree Visual Map** and the traditional **Directory Grid**.

### 13. 📸 Automatic EXIF Photo Timestamp & GPS Extraction
* **Metadata Extraction Pipeline**: Built with Python `Pillow` (`PIL.Image`, `PIL.ExifTags`) to inspect uploaded photographs for embedded EXIF metadata.
* **Smart Era Derivation**: Automatically parses `DateTimeOriginal` / `DateTimeDigitized` timestamps and maps historical photo years directly into Memento's comfort eras (*"Family Years"*, *"Golden Years"*, *"Youth & Independence"*, etc.).
* **GPS Coordinate Conversion**: Converts EXIF GPS DMS (degrees, minutes, seconds) to decimal coordinates and reverse-geocodes to human-readable locations.
* **Caregiver Time Saver**: Automatically pre-fills date, era, and location in the memory creation modals, with visual auto-detection confirmation badges.

---

## 🏗️ System Architecture

```mermaid
graph TD
    subgraph Client ["Frontend (React 18 + Vite)"]
        UI["Accessible User Interface (Tailwind CSS)"]
        Navbar["Mode Switcher & Navigation (Patient / Caregiver)"]
        Components["Modules: Compass | Timeline | Journey Map | Scanner | Companion | Games"]
        LeafletMap["Leaflet & React-Leaflet (OpenStreetMap Routing & Geofencing)"]
        WebSpeech["Web Speech API (TTS & Live STT Dictation)"]
        MediaRec["MediaRecorder (Voice Note Capture)"]
        API_Client["Axios API Client (http://localhost:8000/api/v1)"]
    end

    subgraph Server ["Backend (FastAPI + Uvicorn)"]
        Router["API Router Layer (/memories, /people, /faces, /orientation, /companion, /locations)"]
        LocationService["Location & Geofencing Router (Haversine Distance & Breach Detection)"]
        FaceService["FaceService (dlib 128-d Encodings)"]
        CompanionService["CompanionService (Contextual Narrative & Calming Chat)"]
        AudioTranscriber["Speech-to-Text Audio Transcriber (speech_recognition)"]
        StaticServer["FastAPI StaticFiles (/static mount)"]
    end

    subgraph Storage ["Persistent Storage & Media Vault"]
        DB[(SQLite Database - memento.db)]
        KnownFaces["known_faces/ Reference Directory"]
        Uploads["ai_tests/uploads/ (Photos & Voice Clips)"]
    end

    UI --> Navbar
    Navbar --> Components
    Components --> WebSpeech
    Components --> MediaRec
    Components --> API_Client
    API_Client --> Router

    Router --> FaceService
    Router --> CompanionService
    Router --> AudioTranscriber
    Router --> DB
    StaticServer --> Uploads
    FaceService --> KnownFaces
    FaceService --> DB
    AudioTranscriber --> Uploads
```

---

## 🔄 Process Flowcharts

### 1. Voice-to-Memory & Facial Tagging Ingestion Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor User as Caregiver / Patient
    participant UI as Add Memory Modal
    participant API as FastAPI Backend
    participant Face as Face Recognition Engine
    participant Audio as Speech-to-Text Engine
    participant DB as SQLite Database

    User->>UI: Selects photo file & speaks/records voice note
    alt Live Speech Dictation
        UI->>UI: Browser Web Speech API streams text live to Anecdote field
    else Upload Audio / Record Clip
        UI->>API: POST /memories/upload-audio (multipart audio file)
        API->>Audio: Transcribes audio bytes to text
        Audio-->>API: Transcribed text string
        API-->>UI: Returns audio_url & transcription
        UI->>UI: Populates Anecdote & attaches audio preview player
    end

    UI->>API: POST /memories/upload (photo file)
    API->>Face: Computes 128-d face encodings & matches against known_faces/
    Face-->>API: Detected familiar names e.g. "Sarah Vance", "Abhijith"
    API-->>UI: Returns image_url & auto-detected face tags
    UI->>UI: Auto-tags detected people chips

    User->>UI: Clicks "Generate AI Story"
    UI->>API: POST /memories/generate-story (title, people, date, location, anecdote)
    API-->>UI: Returns comforting 2nd-person therapeutic narrative

    User->>UI: Clicks "Save to Memory Vault"
    UI->>API: POST /memories/ (title, photo, audio_url, story, era, emotions)
    API->>DB: Inserts record into memories table
    DB-->>API: Saved memory record with ID
    API-->>UI: Success 200 OK
    UI->>UI: Closes modal & refreshes timeline with audio playback badge
```

### 2. Emergency Disorientation / Panic Reassurance Flow

```mermaid
flowchart TD
    Start([Patient feels lost, scared, or confused]) --> Trigger{Action Trigger}
    
    Trigger -->|Taps Emergency Button| GroundingModal[Open Grounding Modal]
    Trigger -->|Asks AI Companion| AskMemento[Open Ask Memento Chat]

    GroundingModal --> Pacer["4-7-8 Breathing Pacer Animation"]
    Pacer --> Location["Location Reassurance: Maplewood Cottage, Seattle"]
    Location --> Call["1-Tap Emergency Call: Sarah Vance (555-234-5678)"]

    AskMemento --> Query["Query: Where am I? / Who am I?"]
    Query --> Lookup["CompanionService queries Live SQLite Database"]
    Lookup --> Response["Generate Gentle 2nd-Person Reassurance"]
    Response --> TTS["Auto-TTS Natural Voice Speaks Reply Aloud"]

    TTS --> Grounded([Patient feels safe, validated, and calm])
    Call --> Grounded
```

---

## 🚀 Getting Started & Local Setup

### Prerequisites
* **Python 3.10+** (Python 3.10.6 recommended)
* **Node.js 18+** & `npm`
* Modern Web Browser (Google Chrome, Microsoft Edge, or Safari for Web Speech API support)

---

### Step 1: Clone Repository
```bash
git clone https://github.com/Abysly/Memento.git
cd Memento
```

---

### Step 2: Backend Setup
1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   # Windows (PowerShell)
   python -m venv venv
   .\venv\Scripts\Activate.ps1

   # macOS / Linux
   python3 -m venv venv
   source venv/bin/activate
   ```
3. Install required Python packages:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the FastAPI backend server:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
   * The API documentation will be accessible at: `http://127.0.0.1:8000/docs`
   * Health check endpoint: `http://127.0.0.1:8000/health`

---

### Step 3: Frontend Setup (HTTPS)
1. Open a new terminal and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. From the repository root, create the local HTTPS certificate (Windows):
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\setup_https.ps1
   ```
   The script trusts the certificate on this computer and saves a public root certificate at `frontend/certs/memento-local-root.cer`.
4. Start the Vite development server:
   ```bash
   npm run dev -- --port 5173
   ```
5. Open your browser and navigate to:
   ```
   https://localhost:5173
   ```

You can also run `run_memento.bat` from the repository root; it starts both servers and opens the HTTPS app. The API and uploaded media requests are forwarded through the HTTPS frontend to FastAPI.

#### Open Memento on a phone
Keep the phone and computer on the same Wi-Fi. The certificate setup script prints the computer's local network address; open `https://<that-address>:5173` on the phone. Transfer `frontend/certs/memento-local-root.cer` to the phone and install it as a trusted CA certificate first. Certificate installation steps differ by phone platform. Re-run `setup_https.ps1` if the computer's local network address changes, then install the newly generated root certificate on the phone.

After opening Memento over HTTPS, allow browser notifications in the app when prompted. Browser notification support and permission controls vary by phone/browser.

---

## 📸 Adding Real Family Data

### 1. Adding Real Family Photos & Voice Memos
* In the web application, click **"+ Add Memory"** in the top navigation bar.
* Upload photos directly from your computer or smartphone.
* Speak memories aloud using **"Speak to Type"** or record voice notes using **"Record Voice Note"**.
* Click **"Save to Memory Vault"** to persist them directly into your database.

### 2. Adding Real Faces for the Face Scanner
To enable the AI scanner to recognize real family members:
1. Place clear portrait photos of family members into:
   ```
   backend/ai_tests/known_faces/<person_name>.jpg
   ```
   *(e.g. `backend/ai_tests/known_faces/sarah.jpg`, `backend/ai_tests/known_faces/david.png`)*
2. In the **Caregiver Portal** &rarr; **Loved Ones Directory**, ensure a matching profile exists with that name.
3. Restart or reload the backend. The facial recognition engine will automatically pre-load their 128-d face encodings.

---

## ⚠️ Current Drawbacks & Limitations

1. **Local CPU Face Recognition Dependencies**:
   * The `face-recognition` package relies on `dlib`, which requires C++ CMake compilation if pre-built wheels are unavailable on certain OS platforms.
   * Large photos (above 4K resolution) take 1–3 seconds to compute encodings on CPU.
2. **Speech-to-Text Format Constraints on Windows**:
   * Direct in-browser dictation and WAV files transcribe with zero setup via Web Speech API and Python standard library. However, converting server-side `.m4a` or `.mp3` audio files requires `ffmpeg` to be installed on the system PATH.
3. **Single-Patient Architecture**:
   * The current SQLite database schema is optimized for a single individual patient (e.g. Eleanor). Multi-tenant care facility support requires tenant ID segmentation and authentication.
4. **Browser Permissions**:
   * Live microphone dictation and camera scanning require explicit browser permission grants (`getUserMedia` & `SpeechRecognition`).

---

## 🔮 Future Roadmap & Recommendations

### 🌟 1. Patient Profile & Daily Schedule Manager
* Add a dedicated visual form in the **Caregiver Portal** to update the patient's preferred name, home address, emergency contacts, and daily care checklist without modifying seed files.

### 🎵 2. Nostalgia Music Jukebox (Musical Memory Therapy)
* Music memory is stored in cortical networks that remain functional longer than episodic memory.
* Integrate era-specific calming playlists (1950s–1970s big band, acoustic guitar, classical) linked to life chapters.

### 📍 3. Safe Zone Geofencing & Wandering Alerts
* Integrate GPS coordinates with map boundaries; if a patient leaves their safe perimeter, trigger an alert to the caregiver and display grounding directions.

### ⌚ 4. Wearable Biometric Agitation Monitoring
* Integrate Apple Watch or Fitbit heart-rate APIs to detect sudden spikes in pulse indicative of agitation or panic, triggering the grounding modal automatically.

### 📊 5. Caregiver Sun-Downing & Daily Clarity Log
* A 1-click clinical diary tracking Eleanor's mood (*Calm*, *Confused*, *Agitated*, *Joyful*) to help doctors evaluate medication efficacy.

### 📱 6. Native Mobile App (React Native / Capacitor)
* Package Memento as a dedicated tablet kiosk app with locked kiosk mode, preventing accidental exits.

---

## 📄 License & Acknowledgments

* **License**: MIT License — free for educational, clinical, and open-source enhancement.
* **Special Thanks**: Developed with clinical insights from reminiscence therapy and cognitive rehabilitation practices for memory care.
