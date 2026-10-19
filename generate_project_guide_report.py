import os
import subprocess
import sys
import pypdf

HTML_PATH = r"d:\Memento\Memento_Project_Report.html"
PDF_PATH = r"d:\Memento\Memento_Project_Report.pdf"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

html_content = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Memento: Engineering Project Report</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');

  @page {
    size: A4;
    margin: 12mm 12mm 12mm 12mm;
    @bottom-right {
      content: "Page " counter(page);
      font-size: 8pt;
      color: #64748b;
      font-family: 'Plus Jakarta Sans', sans-serif;
    }
    @bottom-left {
      content: "Memento: Cognitive Companion & Reminiscence Vault";
      font-size: 8pt;
      color: #94a3b8;
      font-family: 'Plus Jakarta Sans', sans-serif;
    }
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  body {
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    color: #1e293b;
    background-color: #ffffff;
    line-height: 1.5;
    font-size: 9pt;
  }

  .chapter {
    page-break-before: always;
    padding-top: 4px;
  }

  .avoid-break {
    page-break-inside: avoid;
    break-inside: avoid;
  }

  /* Cover Page */
  .cover {
    min-height: 94vh;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 24px 20px 20px 20px;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    background: linear-gradient(180deg, #faf7f2 0%, #ffffff 45%, #ffffff 100%);
    page-break-after: always;
  }

  .cover-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2px solid #e2e8f0;
    padding-bottom: 12px;
  }

  .cover-tag {
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #991b1b;
    background: #fee2e2;
    padding: 4px 12px;
    border-radius: 20px;
  }

  .cover-center {
    text-align: center;
    margin: 25px 0;
  }

  .project-logo {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 13pt;
    font-weight: 800;
    color: #991b1b;
    margin-bottom: 12px;
  }

  .project-title {
    font-size: 30pt;
    font-weight: 800;
    color: #0f172a;
    line-height: 1.15;
    letter-spacing: -0.02em;
    margin-bottom: 10px;
  }

  .project-subtitle {
    font-size: 12pt;
    font-weight: 500;
    color: #475569;
    max-width: 620px;
    margin: 0 auto 16px auto;
    line-height: 1.4;
  }

  .pills-row {
    display: flex;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 10px;
  }

  .pill {
    font-size: 8pt;
    font-weight: 600;
    padding: 3px 10px;
    border-radius: 6px;
    background: #f1f5f9;
    color: #334155;
    border: 1px solid #cbd5e1;
  }

  .cover-meta-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin-top: 24px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 16px 20px;
    text-align: left;
  }

  .meta-col h4 {
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #64748b;
    margin-bottom: 6px;
  }

  .meta-col p {
    font-size: 9pt;
    color: #1e293b;
    margin-bottom: 4px;
    line-height: 1.35;
  }

  .meta-col strong {
    color: #0f172a;
  }

  .cover-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 8pt;
    color: #64748b;
    border-top: 1px solid #e2e8f0;
    padding-top: 10px;
  }

  /* Section Styling */
  h2.section-title {
    font-size: 14pt;
    font-weight: 800;
    color: #0f172a;
    border-bottom: 2px solid #e2e8f0;
    padding-bottom: 5px;
    margin-top: 14px;
    margin-bottom: 10px;
    display: flex;
    align-items: center;
    gap: 8px;
    letter-spacing: -0.01em;
  }

  h2.section-title span.sec-num {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 5px;
    background: #0f172a;
    color: #ffffff;
    font-size: 8.5pt;
    font-weight: 700;
  }

  h3.sub-title {
    font-size: 11pt;
    font-weight: 700;
    color: #1e293b;
    margin-top: 12px;
    margin-bottom: 6px;
  }

  p {
    margin-bottom: 6px;
    color: #334155;
    text-align: justify;
    line-height: 1.48;
  }

  /* Callout Boxes */
  .callout {
    border-left: 4px solid #3b82f6;
    background: #f0f7ff;
    padding: 8px 12px;
    border-radius: 0 6px 6px 0;
    margin: 8px 0;
    font-size: 8.5pt;
  }

  .callout.green {
    border-left-color: #10b981;
    background: #f0fdf4;
  }

  .callout.amber {
    border-left-color: #f59e0b;
    background: #fffbeb;
  }

  .callout.rose {
    border-left-color: #f43f5e;
    background: #fff1f2;
  }

  .callout-title {
    font-weight: 700;
    margin-bottom: 2px;
    color: #0f172a;
  }

  /* Tables */
  table.data-table {
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 12px 0;
    font-size: 8pt;
  }

  table.data-table tr {
    page-break-inside: avoid;
    break-inside: avoid;
  }

  table.data-table th, table.data-table td {
    border: 1px solid #cbd5e1;
    padding: 5px 8px;
    text-align: left;
    vertical-align: top;
  }

  table.data-table th {
    background-color: #f1f5f9;
    color: #0f172a;
    font-weight: 700;
    font-size: 8pt;
  }

  table.data-table tr:nth-child(even) {
    background-color: #f8fafc;
  }

  /* Feature Cards Grid */
  .cards-grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin: 8px 0;
  }

  .cards-grid-3 {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 8px;
    margin: 8px 0;
  }

  .feature-card {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 8px 10px;
    background: #ffffff;
    box-shadow: 0 1px 2px rgba(0,0,0,0.02);
    page-break-inside: avoid;
    break-inside: avoid;
  }

  .feature-card.highlight {
    background: #fcfbf9;
    border-color: #e5e7eb;
  }

  .feature-card h4 {
    font-size: 9pt;
    font-weight: 700;
    color: #0f172a;
    margin-bottom: 3px;
    display: flex;
    align-items: center;
    gap: 5px;
  }

  .feature-card p {
    font-size: 8pt;
    color: #475569;
    line-height: 1.4;
    margin-bottom: 0;
    text-align: left;
  }

  .feature-card .tag {
    display: inline-block;
    font-size: 6.5pt;
    font-weight: 700;
    padding: 1px 5px;
    border-radius: 4px;
    background: #e2e8f0;
    color: #334155;
    margin-bottom: 3px;
  }

  /* Architecture Diagram Box */
  .arch-box {
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 10px;
    background: #f8fafc;
    margin: 8px 0;
    page-break-inside: avoid;
    break-inside: avoid;
  }

  .arch-tier {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 8px;
    margin-bottom: 6px;
  }

  .arch-tier-title {
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #1e293b;
    margin-bottom: 5px;
    display: flex;
    justify-content: space-between;
  }

  .arch-items {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }

  .arch-chip {
    font-size: 7.5pt;
    font-weight: 600;
    padding: 3px 7px;
    border-radius: 5px;
    background: #f1f5f9;
    color: #0f172a;
    border: 1px solid #cbd5e1;
  }

  .arch-chip.fe { background: #eff6ff; border-color: #bfdbfe; color: #1e40af; }
  .arch-chip.be { background: #f0fdf4; border-color: #bbf7d0; color: #166534; }
  .arch-chip.ai { background: #faf5ff; border-color: #e9d5ff; color: #6b21a8; }
  .arch-chip.db { background: #fff7ed; border-color: #fed7aa; color: #9a3412; }

  /* Flow Steps */
  .flow-container {
    display: flex;
    gap: 6px;
    margin: 6px 0;
    page-break-inside: avoid;
    break-inside: avoid;
  }

  .flow-step {
    flex: 1;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 6px;
    font-size: 7.5pt;
    position: relative;
  }

  .flow-step-num {
    display: inline-block;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #0284c7;
    color: white;
    text-align: center;
    line-height: 16px;
    font-weight: 700;
    font-size: 7pt;
    margin-bottom: 3px;
  }

  .flow-step strong {
    display: block;
    color: #0f172a;
    margin-bottom: 2px;
  }

  ul, ol {
    margin-left: 18px;
    margin-bottom: 6px;
  }

  li {
    margin-bottom: 2px;
    font-size: 8.5pt;
    color: #334155;
  }
</style>
</head>
<body>

<!-- COVER PAGE -->
<div class="cover">
  <div class="cover-header">
    <div class="project-logo">🌸 MEMENTO</div>
    <div class="cover-tag">Project Technical Report</div>
  </div>

  <div class="cover-center">
    <h1 class="project-title">Memento</h1>
    <p class="project-subtitle">
      An Empathetic Cognitive Companion, Reminiscence Vault & Safety Monitoring Platform for Seniors with Memory Loss
    </p>

    <div class="pills-row">
      <span class="pill">Assistive HealthTech</span>
      <span class="pill">Human-Centered AI</span>
      <span class="pill">Reminiscence Therapy</span>
      <span class="pill">Geofencing & Safety</span>
      <span class="pill">Full-Stack Application</span>
    </div>

    <div class="cover-meta-grid">
      <div class="meta-col">
        <h4>Project Metadata</h4>
        <p><strong>Application:</strong> Memento (Cognitive Care Web Platform)</p>
        <p><strong>Target Users:</strong> Seniors with MCI / Early Alzheimer's & Family Caregivers</p>
        <p><strong>Architecture:</strong> Decoupled Client-Server (RESTful SPA)</p>
        <p><strong>Primary Stack:</strong> React 19 + Vite 8 + FastAPI + SQLite + Google Gemini</p>
      </div>
      <div class="meta-col">
        <h4>Submission Details</h4>
        <p><strong>Student / Author:</strong> Abhijith & Project Team</p>
        <p><strong>Course / Degree:</strong> B.E. / B.Tech in Computer Science & Engineering</p>
        <p><strong>Submitted To:</strong> Project Guide / Faculty Evaluation Committee</p>
        <p><strong>Academic Year:</strong> 2025 – 2026</p>
      </div>
    </div>
  </div>

  <div class="cover-footer">
    <span>Document Prepared for Project Guide Review & Technical Evaluation</span>
    <span>Status: Working Functional Implementation (v1.0.0)</span>
  </div>
</div>

<!-- CHAPTER 1: OVERVIEW & CLINICAL MOTIVATION -->
<div class="chapter">
  <h2 class="section-title"><span class="sec-num">1</span> Project Overview & Clinical Background</h2>
  <p>
    Cognitive decline, mild cognitive impairment (MCI), and early-stage dementia create profound emotional distress for seniors. 
    Patients regularly experience temporal disorientation (not knowing what day, season, or time it is), episodic memory loss 
    (struggling to recall family members or life milestones), and wandering tendencies driven by confusion. 
    Standard digital tools (such as complex calendars, notes apps, or social media) are not designed for this audience—they feature cluttered interfaces, 
    small fonts, complex navigation, and harsh error states that heighten anxiety.
  </p>
  <p>
    <strong>Memento</strong> is a purpose-built assistive web application designed to solve these problems. It unites four evidence-based pillars of care into one cohesive platform:
  </p>

  <div class="cards-grid-2">
    <div class="feature-card highlight">
      <div class="tag" style="background:#fee2e2; color:#991b1b;">Pillar 1</div>
      <h4>🌸 Reminiscence Therapy</h4>
      <p>
        Surrounds the patient with organized life milestones, familiar family photos, genuine recorded voices of loved ones, 
        and gentle narrative retellings to stimulate dopamine and restore a sense of personal identity.
      </p>
    </div>
    <div class="feature-card highlight">
      <div class="tag" style="background:#dbeafe; color:#1e40af;">Pillar 2</div>
      <h4>🧭 Temporal & Identity Grounding</h4>
      <p>
        Provides immediate answers to primary disorientation questions: <em>"Who am I?"</em>, <em>"Where am I right now?"</em>, 
        <em>"What day is it?"</em>, and <em>"Did I take my morning pills?"</em> with clear, comforting visual cards.
      </p>
    </div>
    <div class="feature-card highlight">
      <div class="tag" style="background:#dcfce7; color:#166534;">Pillar 3</div>
      <h4>🛡️ Safety Net & Geofencing</h4>
      <p>
        Tracks patient location relative to their home safe-zone, alerts caregivers instantly if the perimeter is breached, 
        and gives the senior an audible, step-by-step "Guide Me Home" navigation tool.
      </p>
    </div>
    <div class="feature-card highlight">
      <div class="tag" style="background:#f3e8ff; color:#6b21a8;">Pillar 4</div>
      <h4>🔒 Dual-Interface Caregiver Support</h4>
      <p>
        Keeps the senior's screen calm and simple while empowering family members and caregivers with a dedicated portal to 
        manage memories, update medication schedules, train face recognition, and configure safety settings.
      </p>
    </div>
  </div>

  <h2 class="section-title" style="margin-top: 14px;"><span class="sec-num">2</span> Frameworks, Languages & Tech Stack</h2>
  <p>
    The system was developed with an emphasis on performance, local-first privacy, and lightweight deployment. 
    Below is the complete inventory of technologies used across the project:
  </p>

  <table class="data-table">
    <thead>
      <tr>
        <th style="width: 17%;">Layer</th>
        <th style="width: 25%;">Technology / Package</th>
        <th style="width: 13%;">Version</th>
        <th>Specific Role & Why It Was Chosen</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Frontend Language</strong></td>
        <td>JavaScript (ES6+) / JSX</td>
        <td>Modern ES</td>
        <td>Native web compatibility, clean component rendering, and seamless async API handling.</td>
      </tr>
      <tr>
        <td><strong>Frontend Framework</strong></td>
        <td>React</td>
        <td>v19.2.8</td>
        <td>Component-based declarative UI architecture, modular state management, and fast re-renders.</td>
      </tr>
      <tr>
        <td><strong>Build Tooling</strong></td>
        <td>Vite</td>
        <td>v8.2.2</td>
        <td>Ultra-fast Hot Module Replacement (HMR) and lightweight production bundle generation.</td>
      </tr>
      <tr>
        <td><strong>Styling & Design</strong></td>
        <td>Tailwind CSS</td>
        <td>v4.3.3</td>
        <td>Modern CSS engine used to build the custom warm `#FAF7F2` dementia-accessible design system.</td>
      </tr>
      <tr>
        <td><strong>Mapping & Geofence</strong></td>
        <td>Leaflet & React-Leaflet</td>
        <td>v1.9.4 / v5.0</td>
        <td>Interactive OpenStreetMap integration, custom markers, safe-zone circles, and route polylines.</td>
      </tr>
      <tr>
        <td><strong>Family Tree Graph</strong></td>
        <td>@xyflow/react (React Flow)</td>
        <td>v12.11.6</td>
        <td>Interactive node-and-edge family tree visualization showing multi-generational relationships.</td>
      </tr>
      <tr>
        <td><strong>Iconography</strong></td>
        <td>Lucide React</td>
        <td>v1.44.0</td>
        <td>Clean, accessible, recognizable vector icons tailored for senior readability.</td>
      </tr>
      <tr>
        <td><strong>Client Audio APIs</strong></td>
        <td>Web Speech & MediaRecorder</td>
        <td>Native Web</td>
        <td>In-browser Speech-to-Text dictation, natural Speech Synthesis read-aloud, and mic recording.</td>
      </tr>
      <tr>
        <td><strong>Backend Language</strong></td>
        <td>Python</td>
        <td>3.10+</td>
        <td>Industry standard for AI/ML pipelines, computer vision libraries, and rapid backend API services.</td>
      </tr>
      <tr>
        <td><strong>Backend API Framework</strong></td>
        <td>FastAPI</td>
        <td>v0.110.0</td>
        <td>Asynchronous Python web framework with automatic OpenAPI documentation (`/docs`) and fast execution.</td>
      </tr>
      <tr>
        <td><strong>ASGI Web Server</strong></td>
        <td>Uvicorn</td>
        <td>v0.28.0</td>
        <td>High-concurrency asynchronous production web server for FastAPI.</td>
      </tr>
      <tr>
        <td><strong>Database & ORM</strong></td>
        <td>SQLite 3 + SQLAlchemy</td>
        <td>v2.0.28</td>
        <td>Zero-config local embedded relational storage (`memento.db`) with declarative schema models.</td>
      </tr>
      <tr>
        <td><strong>Request Validation</strong></td>
        <td>Pydantic</td>
        <td>v2.6.4</td>
        <td>Strict runtime data validation, serialization, and type checking across all API endpoints.</td>
      </tr>
      <tr>
        <td><strong>Facial Recognition</strong></td>
        <td>face_recognition & dlib</td>
        <td>v1.3.0</td>
        <td>128-dimensional Deep Metric face encodings with 99.38% LFW accuracy for family identification.</td>
      </tr>
      <tr>
        <td><strong>Generative AI LLM</strong></td>
        <td>Google GenAI SDK (Gemini)</td>
        <td>v1.0+ / 2.5 Flash</td>
        <td>Context-grounded narrative storytelling and empathetic cognitive companion conversations.</td>
      </tr>
      <tr>
        <td><strong>Image & EXIF Pipeline</strong></td>
        <td>Pillow (PIL)</td>
        <td>v10.0+</td>
        <td>Extracts camera capture timestamps and GPS coordinates from photos to auto-fill memory dates.</td>
      </tr>
      <tr>
        <td><strong>Audio Transcription</strong></td>
        <td>SpeechRecognition & PyDub</td>
        <td>Latest</td>
        <td>Server-side audio decoding and transcription for uploaded voice memos (`.wav`, `.mp3`, `.webm`).</td>
      </tr>
    </tbody>
  </table>
</div>

<!-- CHAPTER 2: SYSTEM ARCHITECTURE & TECHNICAL DESIGN -->
<div class="chapter">
  <h2 class="section-title"><span class="sec-num">3</span> System Architecture & Technical Design</h2>
  <p>
    Memento follows a decoupled multi-tier architecture. The frontend is a React Single Page Application (SPA) 
    that communicates via RESTful HTTP APIs with an asynchronous FastAPI backend. 
    The backend coordinates local relational persistence, machine learning inference (face recognition), 
    multimodal audio/image processing, and cloud LLM grounding.
  </p>

  <div class="arch-box">
    <div class="arch-tier">
      <div class="arch-tier-title">
        <span>Layer 1: Presentation & Client UI (React 19 + Vite)</span>
        <span style="color:#2563eb; font-size:7.5pt;">Client Browser</span>
      </div>
      <div class="arch-items">
        <span class="arch-chip fe">Patient Interface (Simplified)</span>
        <span class="arch-chip fe">Caregiver Portal (Management)</span>
        <span class="arch-chip fe">Orientation Board & Routine Checklist</span>
        <span class="arch-chip fe">Memory Timeline & Audio Player</span>
        <span class="arch-chip fe">Interactive Family Tree (React Flow)</span>
        <span class="arch-chip fe">Leaflet Journey & Safe-Zone Map</span>
        <span class="arch-chip fe">Facial Scanner Viewfinder</span>
        <span class="arch-chip fe">Web Speech TTS & Mic Recorder</span>
      </div>
    </div>

    <div style="text-align: center; font-size: 8.5pt; color: #64748b; margin: -2px 0 2px 0;">↕ HTTP REST Requests / Multipart Form Uploads (Axios Client)</div>

    <div class="arch-tier">
      <div class="arch-tier-title">
        <span>Layer 2: API Gateway & Service Controllers (FastAPI + Uvicorn)</span>
        <span style="color:#16a34a; font-size:7.5pt;">Python Backend</span>
      </div>
      <div class="arch-items">
        <span class="arch-chip be">/api/v1/orientation (Profile, Routines)</span>
        <span class="arch-chip be">/api/v1/medications (Pills, Schedules, Logs)</span>
        <span class="arch-chip be">/api/v1/memories (CRUD, Uploads, Stories)</span>
        <span class="arch-chip be">/api/v1/people (Family Directory)</span>
        <span class="arch-chip be">/api/v1/faces (Recognition, Bounding Boxes)</span>
        <span class="arch-chip be">/api/v1/companion (Grounded Chat)</span>
        <span class="arch-chip be">/api/v1/locations (GPS, Safe-Zone, Return Path)</span>
      </div>
    </div>

    <div style="text-align: center; font-size: 8.5pt; color: #64748b; margin: -2px 0 2px 0;">↕ In-Memory Processing & Service Invocations</div>

    <div class="arch-tier">
      <div class="arch-tier-title">
        <span>Layer 3: AI, Computer Vision & Analytics Engines</span>
        <span style="color:#7c3aed; font-size:7.5pt;">Processing Pipelines</span>
      </div>
      <div class="arch-items">
        <span class="arch-chip ai">dlib 128-D Face Encodings Engine</span>
        <span class="arch-chip ai">Google Gemini 2.5 Flash Grounded LLM</span>
        <span class="arch-chip ai">Heuristic Offline Companion Fallback</span>
        <span class="arch-chip ai">PIL EXIF Timestamp & GPS Extractor</span>
        <span class="arch-chip ai">Speech-to-Text Transcription Engine</span>
        <span class="arch-chip ai">Haversine Safe-Zone Perimeter Calculator</span>
      </div>
    </div>

    <div style="text-align: center; font-size: 8.5pt; color: #64748b; margin: -2px 0 2px 0;">↕ Relational Queries & File I/O</div>

    <div class="arch-tier">
      <div class="arch-tier-title">
        <span>Layer 4: Persistence & Media Storage</span>
        <span style="color:#c2410c; font-size:7.5pt;">Local Storage</span>
      </div>
      <div class="arch-items">
        <span class="arch-chip db">SQLite Database (memento.db)</span>
        <span class="arch-chip db">Uploaded Media Vault (/static/uploads/)</span>
        <span class="arch-chip db">Known Face References (/ai_tests/known_faces/)</span>
        <span class="arch-chip db">Sample Test Images (/ai_tests/test_images/)</span>
      </div>
    </div>
  </div>

  <h3 class="sub-title">Key Architectural Workflows</h3>

  <div class="avoid-break">
    <p><strong>Workflow A: Photo & Voice Memory Ingestion</strong></p>
    <div class="flow-container">
      <div class="flow-step">
        <span class="flow-step-num">1</span>
        <strong>File Upload</strong>
        Caregiver selects photo & speaks/uploads voice note.
      </div>
      <div class="flow-step">
        <span class="flow-step-num">2</span>
        <strong>EXIF Analysis</strong>
        Pillow extracts photo year & GPS to auto-fill era and location.
      </div>
      <div class="flow-step">
        <span class="flow-step-num">3</span>
        <strong>Face Tagging</strong>
        dlib detects faces & auto-tags recognized relatives.
      </div>
      <div class="flow-step">
        <span class="flow-step-num">4</span>
        <strong>AI Story Gen</strong>
        Gemini weaves metadata into warm 2nd-person narrative.
      </div>
      <div class="flow-step">
        <span class="flow-step-num">5</span>
        <strong>Vault Commit</strong>
        Memory record saved to SQLite with audio/photo paths.
      </div>
    </div>
  </div>

  <div class="avoid-break" style="margin-top: 6px;">
    <p><strong>Workflow B: Geofencing & Safe-Zone Wandering Detection</strong></p>
    <div class="flow-container">
      <div class="flow-step">
        <span class="flow-step-num">1</span>
        <strong>GPS Stream</strong>
        Patient coordinates sent to `/api/v1/locations/log`.
      </div>
      <div class="flow-step">
        <span class="flow-step-num">2</span>
        <strong>Distance Check</strong>
        Backend computes Haversine distance from safe Home center.
      </div>
      <div class="flow-step">
        <span class="flow-step-num">3</span>
        <strong>Breach Check</strong>
        If distance &gt; radius (e.g. 600m), system raises breach flag.
      </div>
      <div class="flow-step">
        <span class="flow-step-num">4</span>
        <strong>Alert & Guidance</strong>
        Shows high-visibility warning and enables "Guide Me Home".
      </div>
      <div class="flow-step">
        <span class="flow-step-num">5</span>
        <strong>Spoken Path</strong>
        Voice synthesis speaks reassuring turn-by-turn return steps.
      </div>
    </div>
  </div>

  <h2 class="section-title" style="margin-top: 14px;"><span class="sec-num">4</span> UX/UI Design & Dementia-Centric Engineering</h2>
  <p>
    Designing software for people living with cognitive impairment requires fundamentally different principles 
    than typical consumer software. Every screen in Memento was built around clinical human factors:
  </p>

  <div class="cards-grid-3">
    <div class="feature-card">
      <h4>🎨 Warm Color Palette</h4>
      <p>
        Uses a calming parchment background (<code>#FAF7F2</code>) instead of glaring white (which triggers sensory fatigue) 
        or clinical blues (which evoke hospital anxiety). Accents use warm rose, sage green, and soft amber.
      </p>
    </div>
    <div class="feature-card">
      <h4>🔤 3-Tier Font Scaling</h4>
      <p>
        The navigation bar features an instant font switcher (<strong>Normal</strong>, <strong>Large</strong>, <strong>Extra Large</strong>). 
        This resizes typography across cards, buttons, and modals to accommodate declining eyesight.
      </p>
    </div>
    <div class="feature-card">
      <h4>🚫 Zero Failure States</h4>
      <p>
        Games and routines contain no countdown timers, no red error buzzers, and no score penalties. 
        If a question is missed, the UI offers warm, encouraging hints to prevent agitation and distress.
      </p>
    </div>
    <div class="feature-card">
      <h4>🔊 Spoken Redundancy</h4>
      <p>
        Visual reading can be exhausting for dementia patients. Every memory story, relative bio, and AI companion response 
        includes a one-click audio read-aloud button powered by the Web Speech API.
      </p>
    </div>
    <div class="feature-card">
      <h4>🎛️ Dual-Mode System</h4>
      <p>
        <strong>Patient Mode:</strong> Simple, read-focused, calm, with no confusing settings or editing options.<br>
        <strong>Caregiver Mode:</strong> Full administrative control to add memories, manage medicines, and adjust safe-zones.
      </p>
    </div>
    <div class="feature-card">
      <h4>🧘 Instant Reassurance</h4>
      <p>
        A dedicated <strong>"Need Reassurance?"</strong> button is permanently visible. One tap launches a guided 
        4-7-8 breathing pacer to reduce acute panic, reaffirms current location, and offers a direct 1-tap call to family.
      </p>
    </div>
  </div>
</div>

<!-- CHAPTER 3: COMPLETE FEATURE SUITE (PART 1) -->
<div class="chapter">
  <h2 class="section-title"><span class="sec-num">5</span> Complete Feature Suite (Currently Implemented)</h2>
  <p>
    All features listed below are fully implemented, integrated, and verifiable in the project codebase:
  </p>

  <div class="cards-grid-2">
    <!-- Feature 1 -->
    <div class="feature-card">
      <div class="tag" style="background:#e0f2fe; color:#0369a1;">Temporal Grounding</div>
      <h4>1. 🧭 Today's Compass</h4>
      <p>
        <strong>What it is:</strong> The daily home screen for the senior.<br>
        <strong>Capabilities:</strong> Displays real-time day, date, clock, season, and time-of-day greetings (<em>"Good Morning"</em>). 
        Features a prominent card reminding the senior of their name (<em>"You are Eleanor Vance"</em>) and safe home address. 
        Includes an interactive daily checklist where checking items persists completion to SQLite.
      </p>
    </div>

    <!-- Feature 2 -->
    <div class="feature-card">
      <div class="tag" style="background:#fce7f3; color:#9d174d;">Clinical Care</div>
      <h4>2. 💊 Medication Adherence Tracker</h4>
      <p>
        <strong>What it is:</strong> Visual pill tracker embedded in Today's Compass.<br>
        <strong>Capabilities:</strong> Lists scheduled daily prescriptions grouped by time of day (Morning/Afternoon/Evening). 
        Shows dosage, doctor notes, meal instructions (<em>"Take with food"</em>), and visual pill color/type tags. 
        A single tap marks pills as taken, recording timestamps in SQLite to eliminate repetitive anxiety (<em>"Did I take my pills?"</em>).
      </p>
    </div>

    <!-- Feature 3 -->
    <div class="feature-card">
      <div class="tag" style="background:#fef3c7; color:#b45309;">Reminiscence</div>
      <h4>3. 📖 Memory Vault & Timeline</h4>
      <p>
        <strong>What it is:</strong> Chronological visual life story album.<br>
        <strong>Capabilities:</strong> Instead of overwhelming exact dates, memories are organized into natural life eras 
        (<em>"This Week"</em>, <em>"Family Years"</em>, <em>"College & Youth Days"</em>). 
        Supports multi-filter searching (by family member, location, or keyword) with categories (Family, Travel, Milestones). 
        Cards feature full-screen story popups with audio narration.
      </p>
    </div>

    <!-- Feature 4 -->
    <div class="feature-card">
      <div class="tag" style="background:#ede9fe; color:#6d28d9;">Audio Archive</div>
      <h4>4. 🎙️ Loved One's Voice Vault</h4>
      <p>
        <strong>What it is:</strong> Authentic voice memo attachment system.<br>
        <strong>Capabilities:</strong> Memory cards with recorded audio display a prominent <strong>"🎙️ Loved One's Voice"</strong> button. 
        Clicking plays genuine voice clips recorded by children or grandchildren. Hearing authentic familiar voices provides deep emotional comfort 
        during periods of confusion.
      </p>
    </div>

    <!-- Feature 5 -->
    <div class="feature-card">
      <div class="tag" style="background:#ecfdf5; color:#047857;">Voice Ingestion</div>
      <h4>5. 🗣️ Voice-to-Memory (Live STT & Upload)</h4>
      <p>
        <strong>What it is:</strong> Voice-first input tools for memories.<br>
        <strong>Capabilities:</strong> 1) Browser live dictation via Web Speech API streams spoken words into memory notes in real time. 
        2) In-modal microphone recorder records audio files directly. 
        3) Backend endpoint (`/upload-audio`) accepts `.wav`, `.mp3`, and `.webm` files and runs speech-to-text transcription.
      </p>
    </div>

    <!-- Feature 6 -->
    <div class="feature-card">
      <div class="tag" style="background:#fee2e2; color:#b91c1c;">Generative AI</div>
      <h4>6. ✨ Contextual AI Storyteller</h4>
      <p>
        <strong>What it is:</strong> Therapeutic second-person narrative generator.<br>
        <strong>Capabilities:</strong> Converts basic notes, photos, and tagged family names into soothing, sensory stories 
        (e.g., <em>"You were sitting on the porch sipping warm tea with your daughter Sarah..."</em>). 
        Injects gentle sensory cues (scent of lavender, cool breeze). Powered by Google Gemini with local heuristic fallback.
      </p>
    </div>

    <!-- Feature 7 -->
    <div class="feature-card">
      <div class="tag" style="background:#f1f5f9; color:#334155;">Family Directory</div>
      <h4>7. 👥 Who's Who (Loved Ones Directory)</h4>
      <p>
        <strong>What it is:</strong> Visual directory of familiar relatives.<br>
        <strong>Capabilities:</strong> Touch-friendly profile cards showing portrait photos, relationship labels (<em>"Your Daughter"</em>), 
        short bios, key shared memories, and last seen indicators. Includes a clickable audio intro button and a 
        <em>"View Memories with Sarah"</em> button that filters the timeline to shared moments.
      </p>
    </div>

    <!-- Feature 8 -->
    <div class="feature-card">
      <div class="tag" style="background:#dbeafe; color:#1d4ed8;">Interactive Graph</div>
      <h4>8. 🌳 Interactive Family Tree (React Flow)</h4>
      <p>
        <strong>What it is:</strong> Visual generational relationship tree.<br>
        <strong>Capabilities:</strong> Built with `@xyflow/react`, this interactive diagram places the patient (Eleanor) at the root and maps 
        connections to children, grandchildren, and medical staff. Clicking any person opens a spotlight panel with direct phone calling 
        (`tel:...`) and voice introduction.
      </p>
    </div>
  </div>
</div>

<!-- CHAPTER 4: COMPLETE FEATURE SUITE (PART 2) -->
<div class="chapter">
  <div class="cards-grid-2">
    <!-- Feature 9 -->
    <div class="feature-card">
      <div class="tag" style="background:#e0e7ff; color:#4338ca;">Computer Vision</div>
      <h4>9. 🔍 AI Facial Recognition Scanner</h4>
      <p>
        <strong>What it is:</strong> Real-time face scanner for visitors & photos.<br>
        <strong>Capabilities:</strong> Senior or caregiver can snap a photo via webcam or upload an image. 
        Using 128-dimensional deep metric encodings (dlib), the system detects faces, draws bounding boxes, identifies the relative 
        with confidence metrics, and provides an instant link to that relative's profile.
      </p>
    </div>

    <!-- Feature 10 -->
    <div class="feature-card">
      <div class="tag" style="background:#fef3c7; color:#92400e;">Metadata Extraction</div>
      <h4>10. 📸 Automatic Photo EXIF & GPS Extraction</h4>
      <p>
        <strong>What it is:</strong> Automated photo metadata processing pipeline.<br>
        <strong>Capabilities:</strong> Built with Python Pillow, it scans uploaded photographs for EXIF `DateTimeOriginal` and GPS tags. 
        It automatically converts the photo year into the correct life era and translates GPS coordinates into a location name, 
        saving the caregiver from manual typing.
      </p>
    </div>

    <!-- Feature 11 -->
    <div class="feature-card">
      <div class="tag" style="background:#f5f3ff; color:#5b21b6;">Conversational AI</div>
      <h4>11. 💬 Ask Memento (Cognitive Companion)</h4>
      <p>
        <strong>What it is:</strong> Calming AI conversational agent.<br>
        <strong>Capabilities:</strong> Designed specifically for confusion. Queries live database tables (patient name, home address, schedule, 
        family members, memories) and injects this context into Google Gemini. Provides 1-click prompt chips 
        (<em>"Where am I?"</em>, <em>"Who is Sarah?"</em>, <em>"What are we doing today?"</em>) and reads responses aloud.
      </p>
    </div>

    <!-- Feature 12 -->
    <div class="feature-card">
      <div class="tag" style="background:#ecfdf5; color:#065f46;">Cognitive Stimulation</div>
      <h4>12. 🎮 Cognitive Recall Games</h4>
      <p>
        <strong>What it is:</strong> Gentle memory and recognition games.<br>
        <strong>Capabilities:</strong> Features two modes: 1) <em>Face-Name Match</em> (identifying a relative's photo) and 
        2) <em>Memory Trivia</em> (dynamically created questions from real memories in the database). 
        Zero failure states, no time limits, and positive feedback animations (confetti).
      </p>
    </div>

    <!-- Feature 13 -->
    <div class="feature-card">
      <div class="tag" style="background:#fff1f2; color:#be123c;">Emergency Support</div>
      <h4>13. 🛡️ Need Reassurance? (Panic Grounding)</h4>
      <p>
        <strong>What it is:</strong> Instant emergency grounding modal.<br>
        <strong>Capabilities:</strong> Accessible from every screen via a prominent red/rose button. 
        Features a calming, animated 4-7-8 breathing circle (Inhale 4s, Hold 7s, Exhale 8s) to alleviate panic, 
        reassures the user of their safe room and home address, and offers a direct 1-tap call to family.
      </p>
    </div>

    <!-- Feature 14 -->
    <div class="feature-card">
      <div class="tag" style="background:#f0fdf4; color:#15803d;">Geofence & Safety</div>
      <h4>14. 🗺️ Safe Zone Geofencing & Journey Map</h4>
      <p>
        <strong>What it is:</strong> Real-time mapping and wandering prevention.<br>
        <strong>Capabilities:</strong> Uses Leaflet and OpenStreetMap to render home safe-zone circles (e.g. 600m). 
        Calculates Haversine distance to trigger instant breach alerts if the patient wanders outside. 
        Includes historical route polylines and a <strong>"Guide Me Home"</strong> tool with spoken return directions.
      </p>
    </div>
  </div>

  <!-- Feature 15: Caregiver Portal spanning full width -->
  <div class="feature-card" style="margin-top: 8px;">
    <div class="tag" style="background:#e2e8f0; color:#1e293b;">Administrative Control</div>
    <h4>15. 🔒 Caregiver & Family Management Portal</h4>
    <p>
      <strong>What it is:</strong> Dedicated administrative dashboard separate from the patient view.<br>
      <strong>Capabilities:</strong> Accessible via the navbar toggle. Allows caregivers to:
      1) Add, edit, and delete memories with automatic face-tagging and EXIF parsing;
      2) Manage the family directory and upload reference portraits for the face recognition model;
      3) Edit daily routines and schedule times;
      4) Manage prescriptions and view patient adherence logs;
      5) Adjust safe-zone GPS coordinates and radius; and
      6) Toggle individual features on or off depending on the senior's cognitive stage.
    </p>
  </div>

  <h2 class="section-title" style="margin-top: 14px;"><span class="sec-num">6</span> Database Design & Relational Schema</h2>
  <p>
    Memento uses SQLite 3 managed via SQLAlchemy 2.0 ORM. The schema is normalized into 8 focused tables:
  </p>

  <table class="data-table">
    <thead>
      <tr>
        <th style="width: 20%;">Table Name</th>
        <th style="width: 32%;">Primary Fields & Types</th>
        <th>Clinical & Operational Purpose</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>memories</code></td>
        <td><code>id, title, description, ai_story, date_occurred, era, location, category, image_url, audio_url, tagged_people, emotions</code></td>
        <td>Stores all personal memories, life era classifications, associated photos, authentic audio recordings, and therapeutic AI narratives.</td>
      </tr>
      <tr>
        <td><code>people</code></td>
        <td><code>id, name, relationship, bio, avatar_url, phone, audio_intro_url, key_memories, last_seen</code></td>
        <td>Stores familiar family members, caregivers, doctors, emergency contact numbers, and audio introductions.</td>
      </tr>
      <tr>
        <td><code>patient_profiles</code></td>
        <td><code>id, full_name, preferred_name, avatar_url, home_address, room_details, emergency_contact_name, emergency_contact_phone, caregiver_note, diagnosis_stage, is_active, enabled_features</code></td>
        <td>Maintains the patient's identity anchors, safe home address, caregiver contact numbers, cognitive diagnosis stage, and feature toggle flags.</td>
      </tr>
      <tr>
        <td><code>daily_routines</code></td>
        <td><code>id, time_str, title, description, is_completed, order</code></td>
        <td>Stores scheduled daily tasks (meals, walks, hobbies) and tracks completion state for Today's Compass.</td>
      </tr>
      <tr>
        <td><code>locations</code></td>
        <td><code>id, user_id, latitude, longitude, address, timestamp, date_str</code></td>
        <td>Maintains breadcrumb history of visited GPS coordinates for journey timeline filtering and route polyline rendering.</td>
      </tr>
      <tr>
        <td><code>geofences</code></td>
        <td><code>id, user_id, center_latitude, center_longitude, radius_meters, zone_name, is_active</code></td>
        <td>Stores virtual perimeter parameters (Home coordinates and radius in meters) for automated breach detection.</td>
      </tr>
      <tr>
        <td><code>medications</code></td>
        <td><code>id, name, purpose, dosage, pill_type, pill_color, time_of_day, scheduled_time, with_food, instructions, prescribed_by, is_active</code></td>
        <td>Maintains active prescription details, scheduled intake windows, visual pill characteristics (shape, color), and dietary instructions.</td>
      </tr>
      <tr>
        <td><code>medication_logs</code></td>
        <td><code>id, medication_id (FK), date_str, taken_at, status, logged_by</code></td>
        <td>Maintains immutable compliance logs indicating when each pill was marked taken, reassuring patients and caregivers.</td>
      </tr>
    </tbody>
  </table>
</div>

<!-- CHAPTER 5: SAFETY, TESTING, EVALUATION & CONCLUSION -->
<div class="chapter">
  <h2 class="section-title"><span class="sec-num">7</span> Safety Mechanisms & System Verification</h2>

  <div class="cards-grid-2">
    <div class="feature-card">
      <h4>🛡️ Offline AI Fallback</h4>
      <p>
        The AI Companion and Storyteller dynamically inspect whether a Google Gemini API key is configured. 
        If the network is unavailable or no key is present, the system automatically falls back to an offline rule-based 
        heuristic engine that extracts answers directly from the local SQLite database, ensuring patient safety is never left unaddressed.
      </p>
    </div>
    <div class="feature-card">
      <h4>📍 Haversine Mathematical Geofencing</h4>
      <p>
        Instead of relying on third-party commercial geocoding APIs that may rate-limit or fail, the backend calculates 
        great-circle distance using the exact Haversine trigonometric formula:
        <code>d = 2R · arcsin(√(sin²(Δφ/2) + cos(φ₁)cos(φ₂)sin²(Δλ/2)))</code>. 
        This provides microsecond breach detection on every location ping.
      </p>
    </div>
  </div>

  <h3 class="sub-title">Verification & Testing Summary</h3>
  <p>The system was tested across multiple functional dimensions:</p>
  <ul>
    <li><strong>Facial Recognition Accuracy:</strong> Tested with portrait sets in <code>ai_tests/known_faces/</code>. Successfully recognized Eleanor's daughter (Sarah Vance) and grandson (Abhijith) with clean bounding boxes and zero false matches against unknown faces.</li>
    <li><strong>EXIF Extraction:</strong> Tested with raw sample photographs. Confirmed automatic extraction of original capture timestamps and mapping to correct life eras (e.g., 2024 photo automatically mapped to "Last Summer & Recent Trips").</li>
    <li><strong>Audio Pipeline:</strong> Validated both client-side Web Speech recognition and server-side `.wav`/`.webm` audio file transcription via SpeechRecognition. Verified in-browser audio playback across Chrome and Edge.</li>
    <li><strong>Geofence Perimeter Alerts:</strong> Tested GPS coordinates simulated inside and outside the 600m safe perimeter. Breach alert triggered instantly when distance exceeded 600m, and "Guide Me Home" navigation rendered accurate return vectors.</li>
  </ul>

  <h2 class="section-title" style="margin-top: 14px;"><span class="sec-num">8</span> Project Evaluation & Future Enhancements</h2>
  <p>
    Memento demonstrates how modern web engineering and applied artificial intelligence can be combined with clinical care practices 
    to create a dignified, reassuring environment for seniors with memory loss. 
    By emphasizing high contrast, gentle typography, zero failure states, and dual-mode separation, 
    the platform protects patient emotional well-being while giving caregivers peace of mind.
  </p>

  <h3 class="sub-title">Future Scope & Roadmap</h3>
  <div class="cards-grid-3">
    <div class="feature-card">
      <h4>⌚ Wearable Smartwatch Sync</h4>
      <p>
        Integrate continuous GPS streams and biometric heart-rate telemetry from an Apple Watch or WearOS device 
        for autonomous wandering detection and fall alerts.
      </p>
    </div>
    <div class="feature-card">
      <h4>🧠 On-Device Edge LLM</h4>
      <p>
        Deploy a quantized local language model (such as Google Gemma 2B via llama.cpp / WebLLM) 
        directly on the local device for 100% offline conversational reasoning with zero cloud dependency.
      </p>
    </div>
    <div class="feature-card">
      <h4>🌍 Multilingual Speech Synthesis</h4>
      <p>
        Expand the speech synthesis and voice recognition modules to support regional languages and mother tongues, 
        as dementia patients frequently revert to their primary childhood language.
      </p>
    </div>
  </div>

  <div class="callout amber" style="margin-top: 12px;">
    <div class="callout-title">Summary for Guide Review</div>
    Memento is a fully functional, self-contained project. It contains working database seed data, 
    automated AI face recognition, grounded conversational intelligence, live audio recording, EXIF metadata extraction, 
    and interactive geofencing navigation. All code follows clean software engineering principles with modular components, 
    strict type validation via Pydantic, and RESTful API endpoints.
  </div>
</div>

</body>
</html>
"""

with open(HTML_PATH, "w", encoding="utf-8") as f:
    f.write(html_content)

print(f"Generated HTML report at: {HTML_PATH}")

cmd = [
    CHROME_PATH,
    "--headless=new",
    "--disable-gpu",
    "--no-pdf-header-footer",
    f"--print-to-pdf={PDF_PATH}",
    HTML_PATH
]

print("Executing Chrome headless print...")
res = subprocess.run(cmd, capture_output=True, text=True)

if res.returncode == 0 and os.path.exists(PDF_PATH):
    file_size_kb = os.path.getsize(PDF_PATH) / 1024
    print(f"SUCCESS: Generated {PDF_PATH} ({file_size_kb:.2f} KB)")
else:
    print(f"ERROR: {res.stderr}")
    sys.exit(1)

# Verify page count and density
reader = pypdf.PdfReader(PDF_PATH)
print(f"Verified PDF Page Count: {len(reader.pages)}")
for i, page in enumerate(reader.pages):
    txt = page.extract_text()
    print(f"  Page {i+1}: {len(txt)} chars")
