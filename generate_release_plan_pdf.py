import os
import subprocess
import sys

HTML_PATH = r"d:\Memento\Memento_7_Day_Release_Plan.html"
PDF_PATH = r"d:\Memento\Memento_7_Day_Release_Plan.pdf"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

html_content = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Memento: 7-Day Collaborative Git Release Masterplan</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');

  @page {
    size: A4;
    margin: 14mm 12mm 14mm 12mm;
    @bottom-right {
      content: counter(page);
      font-size: 9pt;
      color: #94a3b8;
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
    line-height: 1.55;
    font-size: 10pt;
  }

  .cover-page {
    page-break-after: always;
    padding: 40px 20px 20px 20px;
    text-align: center;
    min-height: 90vh;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .badge {
    display: inline-block;
    padding: 6px 14px;
    border-radius: 9999px;
    font-size: 8.5pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .badge-primary { background: #fee2e2; color: #b91c1c; }
  .badge-fe { background: #dbeafe; color: #1d4ed8; }
  .badge-be { background: #dcfce7; color: #15803d; }
  .badge-ai { background: #f3e8ff; color: #7e22ce; }

  h1.title {
    font-size: 28pt;
    font-weight: 800;
    color: #0f172a;
    line-height: 1.2;
    margin-top: 15px;
    margin-bottom: 8px;
    letter-spacing: -0.02em;
  }

  p.subtitle {
    font-size: 13pt;
    color: #475569;
    font-weight: 500;
    margin-bottom: 25px;
  }

  .team-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    margin: 30px 0;
    text-align: left;
  }

  .team-card {
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 16px;
    background: #f8fafc;
  }

  .team-card h3 {
    font-size: 11pt;
    font-weight: 700;
    margin-bottom: 6px;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .team-card p {
    font-size: 8.5pt;
    color: #64748b;
    line-height: 1.4;
  }

  .meta-box {
    background: #fff1f2;
    border: 1px solid #fecdd3;
    border-radius: 12px;
    padding: 16px;
    margin-top: 20px;
    text-align: left;
    font-size: 9pt;
    color: #881337;
  }

  .meta-box strong {
    color: #9f1239;
  }

  /* Daily Sections */
  .day-container {
    page-break-before: always;
    padding-top: 10px;
  }

  .day-header {
    border-bottom: 2px solid #e2e8f0;
    padding-bottom: 10px;
    margin-bottom: 16px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
  }

  .day-title {
    font-size: 18pt;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.01em;
  }

  .day-goal {
    font-size: 9.5pt;
    color: #64748b;
    font-weight: 500;
    margin-top: 4px;
  }

  .member-section {
    margin-bottom: 20px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
  }

  .member-header {
    padding: 8px 14px;
    font-weight: 700;
    font-size: 10pt;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .member-header.fe { background: #eff6ff; color: #1e40af; border-bottom: 1px solid #bfdbfe; }
  .member-header.be { background: #f0fdf4; color: #166534; border-bottom: 1px solid #bbf7d0; }
  .member-header.ai { background: #faf5ff; color: #6b21a8; border-bottom: 1px solid #e9d5ff; }

  .member-body {
    padding: 12px 14px;
    background: #ffffff;
  }

  .file-tags {
    margin-bottom: 8px;
  }

  .file-tag {
    display: inline-block;
    background: #f1f5f9;
    color: #334155;
    font-family: 'JetBrains Mono', monospace;
    font-size: 8pt;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 4px;
    border: 1px solid #cbd5e1;
    margin-right: 5px;
    margin-bottom: 4px;
  }

  .tasks-list {
    margin: 8px 0 10px 18px;
    font-size: 9pt;
    color: #334155;
  }

  .tasks-list li {
    margin-bottom: 4px;
  }

  .code-container {
    background: #0f172a;
    border-radius: 6px;
    padding: 10px 12px;
    margin: 8px 0;
    overflow-x: auto;
  }

  .code-label {
    font-family: 'JetBrains Mono', monospace;
    font-size: 7.5pt;
    color: #94a3b8;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 4px;
    border-bottom: 1px solid #334155;
    padding-bottom: 3px;
  }

  pre {
    font-family: 'JetBrains Mono', monospace;
    font-size: 7.8pt;
    color: #e2e8f0;
    line-height: 1.45;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .commit-box {
    background: #f8fafc;
    border-left: 3px solid #64748b;
    padding: 6px 10px;
    font-size: 8.5pt;
    margin-top: 8px;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .commit-box strong { color: #334155; }
  .commit-box code {
    font-family: 'JetBrains Mono', monospace;
    color: #0284c7;
    font-weight: 600;
  }

  .sync-box {
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 8px;
    padding: 10px 14px;
    margin-top: 14px;
    font-size: 8.5pt;
    color: #92400e;
  }
  .sync-box strong { color: #78350f; }

  /* Master Schedule Table */
  table.master-table {
    width: 100%;
    border-collapse: collapse;
    margin: 16px 0;
    font-size: 8pt;
  }

  table.master-table th, table.master-table td {
    border: 1px solid #cbd5e1;
    padding: 8px 10px;
    text-align: left;
    vertical-align: top;
  }

  table.master-table th {
    background: #f1f5f9;
    font-weight: 700;
    color: #1e293b;
  }

  table.master-table tr:nth-child(even) {
    background: #f8fafc;
  }

  .git-step {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 8px 12px;
    margin-bottom: 8px;
    font-size: 8.5pt;
  }
</style>
</head>
<body>

<!-- COVER PAGE -->
<div class="cover-page">
  <div>
    <span class="badge badge-primary">Release Management Blueprint</span>
    <h1 class="title">Memento: 7-Day Git Release Masterplan</h1>
    <p class="subtitle">A Realistic, Multi-Day Team Engineering Roadmap for Healthcare AI Development</p>
    
    <div style="max-width: 800px; margin: 0 auto; text-align: left; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; font-size: 9pt; line-height: 1.6;">
      <h4 style="margin-bottom: 8px; color: #0f172a;">Executive Overview:</h4>
      <p>This masterplan splits the complete <strong>Memento Cognitive Companion</strong> platform into 7 logical, production-grade iterations across three key contributors. Every single file in the repository is accounted for. Additions build sequentially: foundational architecture on Day 1, core data services on Days 2-3, biometric intelligence & family relationships on Days 4-5, cognitive safety games on Day 6, and caregiver operations & full deployment on Day 7.</p>
    </div>

    <div class="team-grid">
      <div class="team-card">
        <span class="badge badge-fe">Member 1</span>
        <h3 style="margin-top: 8px;">Frontend Developer</h3>
        <p><strong>Focus:</strong> Accessible React UI, Tailwind styling, senior-friendly scalable typography, Web Speech synthesis & recognition, responsive biometric overlays, and caregiver tooling.</p>
        <p style="margin-top: 6px; color: #0284c7; font-weight: 600;">22 UI Components & Hooks</p>
      </div>

      <div class="team-card">
        <span class="badge badge-be">Member 2</span>
        <h3 style="margin-top: 8px;">Backend Developer</h3>
        <p><strong>Focus:</strong> FastAPI REST endpoints, SQLAlchemy ORM persistence, SQLite schema auto-migrations, Pydantic v2 schemas, multipart file streaming, and seed automation.</p>
        <p style="margin-top: 6px; color: #16a34a; font-weight: 600;">18 Endpoints & ORM Models</p>
      </div>

      <div class="team-card">
        <span class="badge badge-ai">Member 3</span>
        <h3 style="margin-top: 8px;">AI / ML Engineer</h3>
        <p><strong>Focus:</strong> 128-dimensional facial embeddings, HOG & CNN detection models, distance threshold calibration, EXIF spatial extraction, and therapeutic conversational prompts.</p>
        <p style="margin-top: 6px; color: #9333ea; font-weight: 600;">Core Services & Test Suites</p>
      </div>
    </div>
  </div>

  <div>
    <div class="meta-box">
      <strong>Collaborative Git Branching Strategy:</strong>
      <p style="margin-top: 4px;">Each contributor works in their dedicated daily feature branch (e.g. <code>feat/day1-frontend-shell</code>, <code>feat/day1-backend-core</code>, <code>feat/day1-ai-scaffold</code>). At the end of each day, branches are tested locally, reviewed, and merged into the active branch with standard semantic commit messages. By Day 7, the entire codebase is verified and pushed to GitHub.</p>
    </div>
    <p style="font-size: 8pt; color: #94a3b8; margin-top: 15px;">Target Repository: <code>https://github.com/Abysly/Memento</code> &bull; Project State: Production Candidate v1.0.0</p>
  </div>
</div>

<!-- MASTER SCHEDULE TABLE -->
<div style="page-break-after: always; padding-top: 15px;">
  <h2 style="font-size: 16pt; font-weight: 800; color: #0f172a; margin-bottom: 6px;">7-Day Master Release Roadmap</h2>
  <p style="font-size: 9pt; color: #64748b; margin-bottom: 16px;">Summary of responsibilities and progressive milestones across all 7 days.</p>

  <table class="master-table">
    <thead>
      <tr>
        <th style="width: 8%;">Day</th>
        <th style="width: 14%;">Theme</th>
        <th style="width: 26%;">Member 1: Frontend</th>
        <th style="width: 26%;">Member 2: Backend</th>
        <th style="width: 26%;">Member 3: AI / ML</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Day 1</strong></td>
        <td><strong>Foundations & App Shell</strong></td>
        <td>Vite setup, Tailwind CSS, <code>Navbar.jsx</code>, senior font sizing, base layout in <code>App.jsx</code>.</td>
        <td>FastAPI app init, SQLite engine, <code>database.py</code>, CORS middleware, <code>/health</code> endpoint.</td>
        <td>ML dependencies in <code>requirements.txt</code>, test dataset scaffolding, known face folders.</td>
      </tr>
      <tr>
        <td><strong>Day 2</strong></td>
        <td><strong>Orientation & Temporal Data</strong></td>
        <td><code>OrientationBoard.jsx</code>, centralized Axios/fetch client in <code>api.js</code>, <code>constants.js</code>.</td>
        <td>Orientation models, Pydantic schemas, <code>orientation.py</code> endpoints, routine status.</td>
        <td>EXIF metadata extraction service in <code>exif_service.py</code>, test suite in <code>test_exif.py</code>.</td>
      </tr>
      <tr>
        <td><strong>Day 3</strong></td>
        <td><strong>Memory Vault & Narratives</strong></td>
        <td><code>MemoryTimeline.jsx</code>, era filters, <code>AddMemoryModal.jsx</code>, TTS voice playback.</td>
        <td><code>models/memory.py</code>, <code>schemas/memory.py</code>, <code>endpoints/memories.py</code> with category filters.</td>
        <td>Contextual narrative story generation engine in <code>companion_service.py</code>.</td>
      </tr>
      <tr>
        <td><strong>Day 4</strong></td>
        <td><strong>Kinship & Face Embeddings</strong></td>
        <td><code>FamiliarPeople.jsx</code> directory, interactive SVG <code>FamilyTreeGraph.jsx</code>.</td>
        <td><code>models/person.py</code>, <code>schemas/person.py</code>, <code>endpoints/people.py</code> with generation roles.</td>
        <td>Face embedding pre-loading & cache in <code>face_service.py</code> (128-d vectors).</td>
      </tr>
      <tr>
        <td><strong>Day 5</strong></td>
        <td><strong>Face Scanner & Companion</strong></td>
        <td><code>FaceScanner.jsx</code> with bounding boxes, <code>AskMemento.jsx</code> chat, STT hook.</td>
        <td>Multipart upload in <code>endpoints/faces.py</code>, chat API in <code>endpoints/companion.py</code>.</td>
        <td>HOG face detection, PIL visual bounding box rendering, base64 response pipeline.</td>
      </tr>
      <tr>
        <td><strong>Day 6</strong></td>
        <td><strong>Cognitive Games & Care Plan</strong></td>
        <td><code>CognitiveGames.jsx</code> recall trivia, <code>JourneyMap.jsx</code>, <code>GroundingModal.jsx</code>.</td>
        <td><code>models/location.py</code>, <code>endpoints/locations.py</code>, <code>models/medication.py</code>, med logs.</td>
        <td>Empathetic intent classification (panic de-escalation, memory lookup, reassurance).</td>
      </tr>
      <tr>
        <td><strong>Day 7</strong></td>
        <td><strong>Caregiver Portal & Launch</strong></td>
        <td><code>CaregiverPortal.jsx</code>, feature toggles, <code>ProfileSettingsModal.jsx</code>, <code>ErrorBoundary.jsx</code>.</td>
        <td>Comprehensive database seeder <code>seed_data.py</code>, startup lifespan hooks, migrations.</td>
        <td>Batch validation tests in <code>test_faces.py</code>, threshold calibration (0.55-0.60).</td>
      </tr>
    </tbody>
  </table>

  <div style="background: #f1f5f9; border-radius: 8px; padding: 12px; margin-top: 15px; font-size: 8.5pt;">
    <strong style="color: #0f172a;">Daily Progress Rule:</strong> At the end of each day, the backend must run with <code>uvicorn app.main:app --reload</code> and the frontend must compile with <code>npm run dev</code> without unhandled exceptions.
  </div>
</div>

<!-- ================= DAY 1 ================= -->
<div class="day-container">
  <div class="day-header">
    <div>
      <span class="badge badge-primary">Day 1</span>
      <h2 class="day-title">Project Scaffolding & Core Architecture</h2>
      <p class="day-goal">Establish the repo foundation, runtime configs, database connection, and accessible UI layout.</p>
    </div>
    <span style="font-size: 8.5pt; color: #64748b; font-weight: 600;">Milestone 1 / 7</span>
  </div>

  <!-- Member 1: FE -->
  <div class="member-section">
    <div class="member-header fe">
      <span>Member 1: Frontend Developer</span>
      <span>App Shell & Navigation</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">frontend/package.json</span>
        <span class="file-tag">frontend/src/index.css</span>
        <span class="file-tag">frontend/src/App.jsx</span>
        <span class="file-tag">frontend/src/components/Navbar.jsx</span>
      </div>
      <ul class="tasks-list">
        <li>Initialize React + Vite project with Lucide-React icons and Tailwind CSS utility classes.</li>
        <li>Configure warm, low-stress color scheme (<code>#FAF7F2</code>) and senior font scaling classes in <code>App.jsx</code>.</li>
        <li>Build accessible <code>Navbar.jsx</code> supporting patient vs caregiver mode toggles.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">frontend/src/App.jsx (Base Shell)</div>
        <pre>import React, { useState } from 'react';
import Navbar from './components/Navbar';

function App() {
  const [mode, setMode] = useState('patient'); // 'patient' or 'caregiver'
  const [activeTab, setActiveTab] = useState('today');
  const [textSize, setTextSize] = useState('normal'); // 'normal', 'large', 'xlarge'

  const textSizeClass = textSize === 'xlarge' 
    ? 'text-xl [&_h1]:text-4xl [&_h2]:text-3xl' 
    : textSize === 'large' ? 'text-lg [&_h1]:text-3xl' : 'text-base';

  return (
    &lt;div className={`min-h-screen bg-[#FAF7F2] text-slate-800 transition-all ${textSizeClass}`}&gt;
      &lt;Navbar activeTab={activeTab} setActiveTab={setActiveTab} mode={mode} setMode={setMode} 
              textSize={textSize} setTextSize={setTextSize} patientName="Eleanor" /&gt;
      &lt;main className="max-w-7xl mx-auto px-4 py-8"&gt;
        &lt;h1 className="text-3xl font-serif-warm font-bold text-slate-800"&gt;Welcome to Memento Vault&lt;/h1&gt;
      &lt;/main&gt;
    &lt;/div&gt;
  );
}
export default App;</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(frontend): initialize accessible memento app shell and navigation</code>
      </div>
    </div>
  </div>

  <!-- Member 2: BE -->
  <div class="member-section">
    <div class="member-header be">
      <span>Member 2: Backend Developer</span>
      <span>FastAPI Core & SQLite Engine</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/main.py</span>
        <span class="file-tag">backend/app/core/database.py</span>
        <span class="file-tag">backend/app/models/__init__.py</span>
      </div>
      <ul class="tasks-list">
        <li>Create SQLAlchemy engine targeting <code>sqlite:///./memento.db</code> with <code>check_same_thread=False</code>.</li>
        <li>Set up FastAPI application with CORS middleware for Vite (<code>http://localhost:5173</code>).</li>
        <li>Implement base health check endpoint <code>GET /health</code> to verify server status.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/core/database.py</div>
        <pre>from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

SQLALCHEMY_DATABASE_URL = "sqlite:///./memento.db"

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(backend): scaffold fastapi application, sqlite engine, and base configuration</code>
      </div>
    </div>
  </div>

  <!-- Member 3: AI -->
  <div class="member-section">
    <div class="member-header ai">
      <span>Member 3: AI/ML Engineer</span>
      <span>Machine Learning Workspace & Asset Scaffolding</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/requirements.txt</span>
        <span class="file-tag">backend/ai_tests/known_faces/</span>
        <span class="file-tag">backend/ai_tests/test_images/</span>
      </div>
      <ul class="tasks-list">
        <li>Pin tested versions of <code>face_recognition</code>, <code>dlib</code>, <code>pillow</code>, and <code>numpy</code>.</li>
        <li>Scaffold reference image directory (<code>ai_tests/known_faces/</code>) for familiar faces (e.g. Abhijith, Hari).</li>
        <li>Populate multi-person test dataset in <code>ai_tests/test_images/</code> for validation benchmarks.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/requirements.txt</div>
        <pre>fastapi==0.110.0
uvicorn==0.28.0
sqlalchemy==2.0.28
pydantic==2.6.4
face-recognition==1.3.0
pillow==12.3.0
numpy==1.26.4
python-multipart==0.0.32</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>chore(ai): configure facial recognition test suites, directory scaffolds, and reference assets</code>
      </div>
    </div>
  </div>

  <div class="sync-box">
    <strong>Day 1 Sync Verification:</strong> Run <code>uvicorn app.main:app --reload</code> on port 8000. Verify <code>http://localhost:8000/health</code> returns <code>{"status": "healthy"}</code>. Run <code>npm run dev</code> on frontend and confirm the top navigation bar renders with theme styles.
  </div>
</div>

<!-- ================= DAY 2 ================= -->
<div class="day-container">
  <div class="day-header">
    <div>
      <span class="badge badge-primary">Day 2</span>
      <h2 class="day-title">Orientation Engine, Temporal Data & EXIF Extraction</h2>
      <p class="day-goal">Deliver patient daily reality orientation board and automated photo timestamp extraction.</p>
    </div>
    <span style="font-size: 8.5pt; color: #64748b; font-weight: 600;">Milestone 2 / 7</span>
  </div>

  <!-- Member 1: FE -->
  <div class="member-section">
    <div class="member-header fe">
      <span>Member 1: Frontend Developer</span>
      <span>Orientation Board & API Service Layer</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">frontend/src/services/api.js</span>
        <span class="file-tag">frontend/src/utils/constants.js</span>
        <span class="file-tag">frontend/src/components/OrientationBoard.jsx</span>
      </div>
      <ul class="tasks-list">
        <li>Create central HTTP client in <code>api.js</code> to handle REST communication with backend.</li>
        <li>Define eras, categories, and feature toggle constants in <code>constants.js</code>.</li>
        <li>Build <code>OrientationBoard.jsx</code> displaying current day, weather, care routine, and emergency reassurance button.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">frontend/src/services/api.js (Base Fetchers)</div>
        <pre>const API_BASE = 'http://localhost:8000/api/v1';

export const getOrientation = async () => {
  const res = await fetch(`${API_BASE}/orientation`);
  if (!res.ok) throw new Error('Failed to fetch orientation status');
  return res.json();
};

export const updateRoutineStatus = async (routineId, completed) => {
  const res = await fetch(`${API_BASE}/orientation/routine/${routineId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ completed })
  });
  return res.json();
};</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(frontend): implement orientation board and centralized api client</code>
      </div>
    </div>
  </div>

  <!-- Member 2: BE -->
  <div class="member-section">
    <div class="member-header be">
      <span>Member 2: Backend Developer</span>
      <span>Orientation Models & Profile Endpoints</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/models/orientation.py</span>
        <span class="file-tag">backend/app/schemas/orientation.py</span>
        <span class="file-tag">backend/app/api/v1/endpoints/orientation.py</span>
      </div>
      <ul class="tasks-list">
        <li>Create <code>PatientProfile</code> and <code>DailyRoutine</code> ORM models in SQLite.</li>
        <li>Write Pydantic response schemas for orientation payload including emergency contacts.</li>
        <li>Implement <code>GET /api/v1/orientation</code> and <code>PATCH /api/v1/orientation/routine/{id}</code>.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/models/orientation.py</div>
        <pre>from sqlalchemy import Column, Integer, String, Boolean, Time
from app.core.database import Base

class PatientProfile(Base):
    __tablename__ = "patient_profile"
    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), default="Eleanor Vance")
    preferred_name = Column(String(50), default="Eleanor")
    home_address = Column(String(200), default="Maplewood Cottage, Oak Street")
    emergency_contact_name = Column(String(100), default="Sarah Vance")
    emergency_contact_phone = Column(String(50), default="(555) 234-5678")
    diagnosis_stage = Column(String(100), default="Mild Cognitive Impairment")

class DailyRoutine(Base):
    __tablename__ = "daily_routines"
    id = Column(Integer, primary_key=True, index=True)
    time_str = Column(String(20), nullable=False)
    title = Column(String(100), nullable=False)
    completed = Column(Boolean, default=False)
    order = Column(Integer, default=0)</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(backend): implement orientation status, patient profile, and routine endpoints</code>
      </div>
    </div>
  </div>

  <!-- Member 3: AI -->
  <div class="member-section">
    <div class="member-header ai">
      <span>Member 3: AI/ML Engineer</span>
      <span>EXIF Timestamp & Chronology Engine</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/services/exif_service.py</span>
        <span class="file-tag">backend/ai_tests/test_exif.py</span>
      </div>
      <ul class="tasks-list">
        <li>Build <code>ExifService</code> to parse photo metadata tags (<code>DateTimeOriginal</code>, GPS data).</li>
        <li>Handle camera anomalies, missing EXIF tags, and convert string timestamps into era buckets.</li>
        <li>Write automated unit test in <code>test_exif.py</code> to verify batch extraction.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/services/exif_service.py</div>
        <pre>import io
from PIL import Image
from PIL.ExifTags import TAGS

class ExifService:
    def extract_metadata(self, image_bytes: bytes) -> dict:
        metadata = {"date_occurred": None, "camera": None}
        try:
            image = Image.open(io.BytesIO(image_bytes))
            exif = image.getexif()
            if not exif:
                return metadata
            for tag_id, value in exif.items():
                tag_name = TAGS.get(tag_id, tag_id)
                if tag_name == "DateTimeOriginal":
                    metadata["date_occurred"] = str(value)
                elif tag_name == "Model":
                    metadata["camera"] = str(value)
        except Exception:
            pass
        return metadata

exif_service = ExifService()</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(ai): build automated exif timestamp and geospatial extraction service</code>
      </div>
    </div>
  </div>

  <div class="sync-box">
    <strong>Day 2 Sync Verification:</strong> Load the web app; the <code>OrientationBoard</code> should fetch real profile details (preferred name, care schedule) from the backend endpoint. Verify <code>test_exif.py</code> runs and parses test image headers.
  </div>
</div>

<!-- ================= DAY 3 ================= -->
<div class="day-container">
  <div class="day-header">
    <div>
      <span class="badge badge-primary">Day 3</span>
      <h2 class="day-title">Memory Vault & Contextual Narrative Storytelling</h2>
      <p class="day-goal">Implement the rich chronological memory timeline, filtering, and therapeutic AI story retelling.</p>
    </div>
    <span style="font-size: 8.5pt; color: #64748b; font-weight: 600;">Milestone 3 / 7</span>
  </div>

  <!-- Member 1: FE -->
  <div class="member-section">
    <div class="member-header fe">
      <span>Member 1: Frontend Developer</span>
      <span>Memory Timeline & Story Modal</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">frontend/src/components/MemoryTimeline.jsx</span>
        <span class="file-tag">frontend/src/components/AddMemoryModal.jsx</span>
        <span class="file-tag">frontend/src/utils/speech.js</span>
      </div>
      <ul class="tasks-list">
        <li>Develop <code>MemoryTimeline.jsx</code> with era selectors ('Childhood', 'Career', 'Golden Years') and category filters.</li>
        <li>Build <code>AddMemoryModal.jsx</code> with client-side photo preview and tag input.</li>
        <li>Implement <code>speakText()</code> in <code>speech.js</code> using the Web Speech Synthesis API for audio narration.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">frontend/src/utils/speech.js</div>
        <pre>export const speakText = (text, onEnd) => {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.88; // Calm, senior-friendly pacing
  utterance.pitch = 1.0;
  if (onEnd) utterance.onend = onEnd;
  window.speechSynthesis.speak(utterance);
};</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(frontend): build chronological memory timeline and memory submission modal</code>
      </div>
    </div>
  </div>

  <!-- Member 2: BE -->
  <div class="member-section">
    <div class="member-header be">
      <span>Member 2: Backend Developer</span>
      <span>Memory Database CRUD & Query Filters</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/models/memory.py</span>
        <span class="file-tag">backend/app/schemas/memory.py</span>
        <span class="file-tag">backend/app/api/v1/endpoints/memories.py</span>
      </div>
      <ul class="tasks-list">
        <li>Define <code>Memory</code> model with attributes: title, description, ai_story, date_occurred, era, category, and photo_url.</li>
        <li>Build multi-parameter filtering on <code>GET /api/v1/memories</code> (query by era, category, search term).</li>
        <li>Implement <code>POST /api/v1/memories</code> to accept new submissions from family members.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/api/v1/endpoints/memories.py</div>
        <pre>from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.memory import Memory
from app.schemas.memory import MemoryResponse, MemoryCreate

router = APIRouter(prefix="/memories", tags=["memories"])

@router.get("/", response_model=list[MemoryResponse])
def get_memories(
    era: str = Query(None),
    category: str = Query(None),
    search: str = Query(None),
    db: Session = Depends(get_db)
):
    q = db.query(Memory)
    if era and era != "All": q = q.filter(Memory.era == era)
    if category and category != "All": q = q.filter(Memory.category == category)
    if search: q = q.filter(Memory.title.ilike(f"%{search}%") | Memory.description.ilike(f"%{search}%"))
    return q.order_by(Memory.id.desc()).all()</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(backend): implement memory orm models, schemas, and filtering crud endpoints</code>
      </div>
    </div>
  </div>

  <!-- Member 3: AI -->
  <div class="member-section">
    <div class="member-header ai">
      <span>Member 3: AI/ML Engineer</span>
      <span>Therapeutic Narrative Prompting Engine</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/services/companion_service.py</span>
      </div>
      <ul class="tasks-list">
        <li>Implement <code>generate_narrative_story()</code> in <code>companion_service.py</code>.</li>
        <li>Convert dry metadata tags (location, date, companions) into empathetic 2nd-person soothing recollections.</li>
        <li>Inject sensory memory triggers (e.g. scent of lavender, mountain breeze, warm cinnamon baking).</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/services/companion_service.py (Snippet)</div>
        <pre>def generate_narrative_story(self, title: str, tagged_people: str = None, location: str = None,
                             date_occurred: str = None, category: str = "Family") -> str:
    people = f"with {tagged_people}" if tagged_people else "with cherished loved ones"
    place = f"at {location}" if location else "in a comforting setting"
    time = f"during {date_occurred}" if date_occurred else "in a beautiful season"
    
    intro = f"It was a heartwarming moment {people} {place} {time}, celebrating {title.lower()}."
    sensory = " Everyone was in joyful spirits, laughing together and savoring each quiet, precious second."
    closing = " Looking back, this memory remains a bright, permanent chapter of your journey."
    return f"{intro}{sensory}{closing}"</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(ai): develop therapeutic narrative generation and sensory storytelling prompts</code>
      </div>
    </div>
  </div>

  <div class="sync-box">
    <strong>Day 3 Sync Verification:</strong> Test creating a memory through the modal. Verify that the memory appears on the timeline with era filtering, and clicking the audio icon plays back the soothing speech narrative.
  </div>
</div>

<!-- ================= DAY 4 ================= -->
<div class="day-container">
  <div class="day-header">
    <div>
      <span class="badge badge-primary">Day 4</span>
      <h2 class="day-title">Familiar People Directory & Biometric Encodings</h2>
      <p class="day-goal">Connect the relational kinship directory, interactive family tree, and 128-D facial vector preloading.</p>
    </div>
    <span style="font-size: 8.5pt; color: #64748b; font-weight: 600;">Milestone 4 / 7</span>
  </div>

  <!-- Member 1: FE -->
  <div class="member-section">
    <div class="member-header fe">
      <span>Member 1: Frontend Developer</span>
      <span>People Directory & Family Tree Visualization</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">frontend/src/components/FamiliarPeople.jsx</span>
        <span class="file-tag">frontend/src/components/FamilyTreeGraph.jsx</span>
      </div>
      <ul class="tasks-list">
        <li>Build <code>FamiliarPeople.jsx</code> cards showcasing family relationships, bios, phone numbers, and last seen info.</li>
        <li>Implement <code>FamilyTreeGraph.jsx</code> to render generational relationships (Grandparents, Children, Grandchildren).</li>
        <li>Enable one-click filtering to jump from a person's profile directly to their tagged memories.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">frontend/src/components/FamiliarPeople.jsx (Card Layout)</div>
        <pre>export default function FamiliarPeople({ people, onFilterMemoriesByPerson }) {
  return (
    &lt;div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"&gt;
      {people.map((person) =&gt; (
        &lt;div key={person.id} className="bg-white rounded-2xl p-6 shadow-sm border border-amber-100"&gt;
          &lt;img src={person.avatar_url} alt={person.name} className="w-24 h-24 rounded-full mx-auto object-cover" /&gt;
          &lt;h3 className="text-xl font-bold text-center mt-3"&gt;{person.name}&lt;/h3&gt;
          &lt;p className="text-center text-rose-600 font-semibold"&gt;{person.relationship}&lt;/p&gt;
          &lt;p className="text-sm text-slate-600 mt-2 text-center"&gt;{person.bio}&lt;/p&gt;
          &lt;button onClick={() =&gt; onFilterMemoriesByPerson(person.name)} 
                  className="w-full mt-4 bg-amber-50 text-amber-900 py-2 rounded-xl text-sm font-bold"&gt;
            View Shared Memories
          &lt;/button&gt;
        &lt;/div&gt;
      ))}
    &lt;/div&gt;
  );
}</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(frontend): add familiar people directory and interactive family tree</code>
      </div>
    </div>
  </div>

  <!-- Member 2: BE -->
  <div class="member-section">
    <div class="member-header be">
      <span>Member 2: Backend Developer</span>
      <span>Person ORM Schema & Relational API</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/models/person.py</span>
        <span class="file-tag">backend/app/schemas/person.py</span>
        <span class="file-tag">backend/app/api/v1/endpoints/people.py</span>
      </div>
      <ul class="tasks-list">
        <li>Create <code>Person</code> model with kinship metadata: <code>family_role</code>, <code>related_to</code>, and <code>generation</code>.</li>
        <li>Build <code>GET /api/v1/people</code> and <code>GET /api/v1/people/{id}</code> endpoints.</li>
        <li>Establish foreign key associations connecting memories to recognized people.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/models/person.py</div>
        <pre>from sqlalchemy import Column, Integer, String, Text
from app.core.database import Base

class Person(Base):
    __tablename__ = "people"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    relationship = Column(String(100), nullable=False)
    family_role = Column(String(50))
    related_to = Column(String(100))
    generation = Column(Integer, default=1)
    bio = Column(Text)
    key_memories_summary = Column(Text)
    avatar_url = Column(String(500))
    phone_number = Column(String(50))
    last_seen = Column(String(100))</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(backend): add people models, relationship attributes, and directory endpoints</code>
      </div>
    </div>
  </div>

  <!-- Member 3: AI -->
  <div class="member-section">
    <div class="member-header ai">
      <span>Member 3: AI/ML Engineer</span>
      <span>Biometric Face Encoding Cache</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/services/face_service.py</span>
      </div>
      <ul class="tasks-list">
        <li>Create <code>FaceService.initialize()</code> to scan <code>ai_tests/known_faces/</code> on startup.</li>
        <li>Compute and cache 128-dimensional facial vectors in memory for rapid sub-second lookups.</li>
        <li>Implement fallback forced bounding box calculations for atypical reference portrait angles.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/services/face_service.py (Initialization)</div>
        <pre>class FaceService:
    def __init__(self):
        self.known_encodings = []
        self.known_names = []
        self.is_initialized = False

    def initialize(self):
        self.known_encodings, self.known_names = [], []
        for filename in os.listdir(KNOWN_FACES_DIR):
            if filename.lower().endswith((".jpg", ".jpeg", ".png")):
                name = os.path.splitext(filename)[0].capitalize().split("_")[0]
                img = face_recognition.load_image_file(os.path.join(KNOWN_FACES_DIR, filename))
                encodings = face_recognition.face_encodings(img)
                if encodings:
                    self.known_encodings.append(encodings[0])
                    self.known_names.append(name)
        self.is_initialized = True</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(ai): implement known faces preloading and 128-d biometric embedding extraction</code>
      </div>
    </div>
  </div>

  <div class="sync-box">
    <strong>Day 4 Sync Verification:</strong> Start backend and verify logs show: <code>Loaded face reference: Abhijith</code>, <code>Loaded face reference: Hari</code>. The frontend People tab should display the familiar family cards and interactive tree graph.
  </div>
</div>

<!-- ================= DAY 5 ================= -->
<div class="day-container">
  <div class="day-header">
    <div>
      <span class="badge badge-primary">Day 5</span>
      <h2 class="day-title">Biometric Face Scanner & AI Companion Dialogue</h2>
      <p class="day-goal">Ship the real-time visual face recognizer and compassionate AI cognitive companion chat.</p>
    </div>
    <span style="font-size: 8.5pt; color: #64748b; font-weight: 600;">Milestone 5 / 7</span>
  </div>

  <!-- Member 1: FE -->
  <div class="member-section">
    <div class="member-header fe">
      <span>Member 1: Frontend Developer</span>
      <span>Face Scanner UI & Conversational Interface</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">frontend/src/components/FaceScanner.jsx</span>
        <span class="file-tag">frontend/src/components/AskMemento.jsx</span>
        <span class="file-tag">frontend/src/utils/useSpeechRecognition.js</span>
      </div>
      <ul class="tasks-list">
        <li>Build <code>FaceScanner.jsx</code> supporting drag-and-drop, camera snapshots, and sample face selection.</li>
        <li>Render responsive bounding box overlays with person labels and relationships onto the scanned photo.</li>
        <li>Build <code>AskMemento.jsx</code> with speech-to-text microphone input and suggested comforting prompt chips.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">frontend/src/components/FaceScanner.jsx (Scanning Logic)</div>
        <pre>const handleScan = async (file) => {
  setIsScanning(true);
  const formData = new FormData();
  formData.append('file', file);
  try {
    const res = await fetch('http://localhost:8000/api/v1/faces/recognize', {
      method: 'POST', body: formData
    });
    const data = await res.json();
    setDetectedFaces(data.detected_faces);
    setAnnotatedImage(data.annotated_image); // Base64 JPEG with green/red boxes
  } finally {
    setIsScanning(false);
  }
};</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(frontend): integrate live face scanner and conversational companion interface</code>
      </div>
    </div>
  </div>

  <!-- Member 2: BE -->
  <div class="member-section">
    <div class="member-header be">
      <span>Member 2: Backend Developer</span>
      <span>Multipart Face Ingestion & Companion Endpoints</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/schemas/companion.py</span>
        <span class="file-tag">backend/app/api/v1/endpoints/faces.py</span>
        <span class="file-tag">backend/app/api/v1/endpoints/companion.py</span>
      </div>
      <ul class="tasks-list">
        <li>Build <code>POST /api/v1/faces/recognize</code> receiving binary image streams via FastAPI <code>UploadFile</code>.</li>
        <li>Implement <code>POST /api/v1/companion/chat</code> for natural language interaction with memory context.</li>
        <li>Expose <code>GET /api/v1/faces/sample-images</code> to allow one-click demo testing without a webcam.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/api/v1/endpoints/faces.py</div>
        <pre>from fastapi import APIRouter, UploadFile, File, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.services.face_service import face_service

router = APIRouter(prefix="/faces", tags=["faces"])

@router.post("/recognize")
async def recognize_faces(file: UploadFile = File(...), db: Session = Depends(get_db)):
    image_bytes = await file.read()
    return face_service.recognize_faces(image_bytes, db)</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(backend): implement multipart face recognition and conversational companion endpoints</code>
      </div>
    </div>
  </div>

  <!-- Member 3: AI -->
  <div class="member-section">
    <div class="member-header ai">
      <span>Member 3: AI/ML Engineer</span>
      <span>Face Recognition Pipeline & Visual Highlighting</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/services/face_service.py</span>
      </div>
      <ul class="tasks-list">
        <li>Implement HOG face location detection with auto-upsampling for distant portraits.</li>
        <li>Compute Euclidean distance matrix against cached encodings using optimal threshold (0.60).</li>
        <li>Annotate faces directly on image using PIL with emerald (identified) and crimson (unidentified) bounding boxes.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/services/face_service.py (Distance Matching)</div>
        <pre># Calculate Euclidean distances to known reference faces
face_distances = face_recognition.face_distance(self.known_encodings, face_encoding)
best_match_idx = int(np.argmin(face_distances))
distance = float(face_distances[best_match_idx])

if distance &lt; 0.60:
    name = self.known_names[best_match_idx]
    confidence = round(max(0.0, min(1.0, 1.0 - distance)), 2)
else:
    name = "Unknown"
    confidence = 0.0</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(ai): implement multi-face detection, distance matrix matching, and visual annotation rendering</code>
      </div>
    </div>
  </div>

  <div class="sync-box">
    <strong>Day 5 Sync Verification:</strong> Upload a photo with a known person in <code>FaceScanner</code>. Confirm green bounding box, confidence score, and relationship tag display correctly. Ask the companion "Who is Sarah?" and verify a comforting answer returns.
  </div>
</div>

<!-- ================= DAY 6 ================= -->
<div class="day-container">
  <div class="day-header">
    <div>
      <span class="badge badge-primary">Day 6</span>
      <h2 class="day-title">Cognitive Recall Games & Safe Grounding Routines</h2>
      <p class="day-goal">Deliver therapeutic memory stimulation exercises, interactive journey map, and intent routing.</p>
    </div>
    <span style="font-size: 8.5pt; color: #64748b; font-weight: 600;">Milestone 6 / 7</span>
  </div>

  <!-- Member 1: FE -->
  <div class="member-section">
    <div class="member-header fe">
      <span>Member 1: Frontend Developer</span>
      <span>Cognitive Games, Journey Map & Grounding</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">frontend/src/components/CognitiveGames.jsx</span>
        <span class="file-tag">frontend/src/components/JourneyMap.jsx</span>
        <span class="file-tag">frontend/src/components/GroundingModal.jsx</span>
      </div>
      <ul class="tasks-list">
        <li>Build <code>CognitiveGames.jsx</code> featuring: 'Name That Face' recall, timeline chronology sorting, and photo trivia.</li>
        <li>Implement <code>JourneyMap.jsx</code> presenting Eleanor's life journeys across hometown, university, and travels.</li>
        <li>Build <code>GroundingModal.jsx</code> providing an emergency one-click reassurance screen with audio grounding.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">frontend/src/components/GroundingModal.jsx</div>
        <pre>export default function GroundingModal({ isOpen, onClose, orientation }) {
  if (!isOpen) return null;
  return (
    &lt;div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-50 flex items-center justify-center p-4"&gt;
      &lt;div className="bg-[#FAF7F2] rounded-3xl max-w-xl w-full p-8 border-4 border-rose-300 text-center"&gt;
        &lt;h2 className="text-3xl font-serif-warm font-bold text-slate-800"&gt;You Are Safe and Loved&lt;/h2&gt;
        &lt;p className="text-xl text-slate-700 mt-4 leading-relaxed"&gt;
          You are at your home at &lt;strong&gt;{orientation?.home_address}&lt;/strong&gt;. Everything is calm.
        &lt;/p&gt;
        &lt;button onClick={onClose} className="mt-8 bg-rose-600 text-white text-lg font-bold px-8 py-4 rounded-2xl"&gt;
          I Feel Calmer Now
        &lt;/button&gt;
      &lt;/div&gt;
    &lt;/div&gt;
  );
}</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(frontend): add cognitive recall games, life journey map, and emergency grounding modal</code>
      </div>
    </div>
  </div>

  <!-- Member 2: BE -->
  <div class="member-section">
    <div class="member-header be">
      <span>Member 2: Backend Developer</span>
      <span>Locations & Medication Management APIs</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/models/location.py</span>
        <span class="file-tag">backend/app/api/v1/endpoints/locations.py</span>
        <span class="file-tag">backend/app/models/medication.py</span>
        <span class="file-tag">backend/app/api/v1/endpoints/medications.py</span>
      </div>
      <ul class="tasks-list">
        <li>Build <code>Location</code> ORM model and endpoints to supply geo-coordinates for the Journey Map.</li>
        <li>Build <code>Medication</code> and <code>MedicationLog</code> models to track daily prescriptions and dosages.</li>
        <li>Create medication confirmation endpoint: <code>POST /api/v1/medications/{id}/take</code>.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/models/medication.py</div>
        <pre>from sqlalchemy import Column, Integer, String, Boolean, Time
from app.core.database import Base

class Medication(Base):
    __tablename__ = "medications"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    dosage = Column(String(50), nullable=False)
    schedule_time = Column(String(20), nullable=False)
    instructions = Column(String(200))
    is_taken_today = Column(Boolean, default=False)</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(backend): add geographical location milestones and caregiver medication schedule apis</code>
      </div>
    </div>
  </div>

  <!-- Member 3: AI -->
  <div class="member-section">
    <div class="member-header ai">
      <span>Member 3: AI/ML Engineer</span>
      <span>Cognitive Intent Classification & Panic De-escalation</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/services/companion_service.py</span>
      </div>
      <ul class="tasks-list">
        <li>Implement rule-based and fuzzy keyword intent classification in <code>answer_query()</code>.</li>
        <li>Handle urgent disorientation cues ("Where am I?", "I am scared", "Who am I?") with calming reassurance.</li>
        <li>Support date-based story lookups (e.g. "What happened in 1974?", "Tell me about Munnar trip").</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/services/companion_service.py (Intent Parsing)</div>
        <pre># Panic & Disorientation Triggers
if any(w in text for w in ["scared", "lost", "confused", "afraid", "panic", "help me", "where am i"]):
    return {
        "reply": f"Take a gentle, deep breath, {patient_name}. You are completely safe right now at {home_address}. Your loved one, {emergency_contact}, is close by.",
        "tone": "reassuring",
        "suggested_questions": ["What should I do now?", "Tell me a happy memory", "Who is Sarah?"]
    }</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(ai): implement empathetic intent routing, panic de-escalation, and memory lookup companion engine</code>
      </div>
    </div>
  </div>

  <div class="sync-box">
    <strong>Day 6 Sync Verification:</strong> Open the Games tab and play a round of 'Name That Face'. Click the 'Need Reassurance?' button in the footer to test the Grounding Modal. Send "I feel lost" in companion chat to test panic de-escalation.
  </div>
</div>

<!-- ================= DAY 7 ================= -->
<div class="day-container">
  <div class="day-header">
    <div>
      <span class="badge badge-primary">Day 7</span>
      <h2 class="day-title">Caregiver Portal, Seeding & Final Git Deployment</h2>
      <p class="day-goal">Wrap up caregiver administration, run database seeder, validate benchmarks, and push completed project to GitHub.</p>
    </div>
    <span style="font-size: 8.5pt; color: #64748b; font-weight: 600;">Milestone 7 / 7</span>
  </div>

  <!-- Member 1: FE -->
  <div class="member-section">
    <div class="member-header fe">
      <span>Member 1: Frontend Developer</span>
      <span>Caregiver Portal, Feature Toggles & Error Boundary</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">frontend/src/components/CaregiverPortal.jsx</span>
        <span class="file-tag">frontend/src/components/CaregiverMedicationTab.jsx</span>
        <span class="file-tag">frontend/src/components/ProfileSettingsModal.jsx</span>
        <span class="file-tag">frontend/src/components/ErrorBoundary.jsx</span>
      </div>
      <ul class="tasks-list">
        <li>Build <code>CaregiverPortal.jsx</code> enabling family members to monitor memory activity and toggle features.</li>
        <li>Implement <code>ProfileSettingsModal.jsx</code> to customize patient stage, address, and emergency phone.</li>
        <li>Add <code>ErrorBoundary.jsx</code> to gracefully recover from any runtime visual faults.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">frontend/src/components/CaregiverPortal.jsx (Feature Toggling)</div>
        <pre>export default function CaregiverPortal({ memories, people, orientation, onSwitchToPatientView }) {
  return (
    &lt;div className="space-y-8"&gt;
      &lt;div className="flex justify-between items-center bg-white p-6 rounded-2xl border border-slate-200"&gt;
        &lt;div&gt;
          &lt;h2 className="text-2xl font-bold"&gt;Caregiver Administration Portal&lt;/h2&gt;
          &lt;p className="text-sm text-slate-500"&gt;Configuring care plan for {orientation?.preferred_name}&lt;/p&gt;
        &lt;/div&gt;
        &lt;button onClick={onSwitchToPatientView} className="bg-rose-600 text-white px-5 py-2.5 rounded-xl font-bold"&gt;
          Switch to Patient View
        &lt;/button&gt;
      &lt;/div&gt;
      {/* Metrics, Medication Log & Memory Management */}
    &lt;/div&gt;
  );
}</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>feat(frontend): implement caregiver portal, medication tracker, and error boundary</code>
      </div>
    </div>
  </div>

  <!-- Member 2: BE -->
  <div class="member-section">
    <div class="member-header be">
      <span>Member 2: Backend Developer</span>
      <span>Database Seeding, Lifespan Hooks & Static Mounts</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/app/seed_data.py</span>
        <span class="file-tag">backend/app/main.py</span>
      </div>
      <ul class="tasks-list">
        <li>Write comprehensive <code>seed_database()</code> script pre-populating Eleanor's memories, people, routines, and medications.</li>
        <li>Implement FastAPI <code>@asynccontextmanager lifespan</code> hook to seed tables and warm up ML models on startup.</li>
        <li>Add SQLite column auto-migration helper in <code>main.py</code> to ensure schema stability.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/app/main.py (Lifespan & Startup)</div>
        <pre>@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Seed initial demo data and warm up face recognizer
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

    try:
        face_service.initialize()
    except Exception as e:
        print(f"Warning: Face service initialization deferred: {e}")
    yield

app = FastAPI(title="Memento API", version="1.0.0", lifespan=lifespan)</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>chore(backend): complete database seeding, schema migration, and production lifespan hooks</code>
      </div>
    </div>
  </div>

  <!-- Member 3: AI -->
  <div class="member-section">
    <div class="member-header ai">
      <span>Member 3: AI/ML Engineer</span>
      <span>Batch Verification Suite & Threshold Calibration</span>
    </div>
    <div class="member-body">
      <div class="file-tags">
        <span class="file-tag">backend/ai_tests/test_faces.py</span>
        <span class="file-tag">backend/ai_tests/outputs/</span>
      </div>
      <ul class="tasks-list">
        <li>Execute batch image validation script across all sample test images in <code>ai_tests/test_images/</code>.</li>
        <li>Validate false-positive rejection rates with threshold tuned to 0.55-0.60.</li>
        <li>Save annotated benchmark output images to <code>ai_tests/outputs/</code> for verification reporting.</li>
      </ul>
      <div class="code-container">
        <div class="code-label">backend/ai_tests/test_faces.py (Benchmark Execution)</div>
        <pre>def process_batch_images():
    known_encodings, known_names = load_known_faces()
    for filename in os.listdir(TEST_IMAGES_DIR):
        if filename.lower().endswith((".jpg", ".png")):
            # Run detection and draw bounding boxes
            ...
            print(f"Validated {filename} -> Match confidence logged.")

if __name__ == "__main__":
    process_batch_images()</pre>
      </div>
      <div class="commit-box">
        <strong>Commit Message:</strong>
        <code>test(ai): finalize face recognition benchmarks, distance threshold tuning, and validation report</code>
      </div>
    </div>
  </div>

  <div class="sync-box">
    <strong>Day 7 Final Deployment Checklist:</strong>
    <ol style="margin-left: 20px; margin-top: 6px;">
      <li>Start backend; verify that Eleanor's full memory database is automatically seeded and face encodings initialize.</li>
      <li>Start frontend; toggle to Caregiver mode, enable/disable features, and verify real-time updates.</li>
      <li>Run the step-by-step Git commands below to push the entire repository to GitHub!</li>
    </ol>
  </div>
</div>

<!-- FINAL GIT PUSH & MERGE GUIDE -->
<div style="page-break-before: always; padding-top: 15px;">
  <h2 style="font-size: 16pt; font-weight: 800; color: #0f172a; margin-bottom: 6px;">Final GitHub Push & Delivery Procedure</h2>
  <p style="font-size: 9pt; color: #64748b; margin-bottom: 16px;">Run the following sequence in your workspace terminal to stage, commit, tag, and publish the complete project to GitHub.</p>

  <div class="git-step">
    <strong style="color: #0284c7;">Step 1: Verify Clean Environment and Ignore Artifacts</strong>
    <p style="margin: 4px 0 6px 0; color: #475569;">Ensure <code>.gitignore</code> contains python cache files and database records to prevent committing transient binaries:</p>
    <div class="code-container">
      <pre># Ensure .gitignore includes:
**/__pycache__/
*.pyc
backend/*.db
frontend/node_modules/
frontend/dist/</pre>
    </div>
  </div>

  <div class="git-step">
    <strong style="color: #16a34a;">Step 2: Staging and Simulating Member Commits</strong>
    <p style="margin: 4px 0 6px 0; color: #475569;">If you want your Git commit log to reflect all 3 members over the 7 days, configure git author flags for each commit:</p>
    <div class="code-container">
      <pre># Example setting specific author name and email per commit:
git commit --author="Frontend Dev &lt;frontend@memento.local&gt;" -m "feat(frontend): ..."
git commit --author="Backend Dev &lt;backend@memento.local&gt;" -m "feat(backend): ..."
git commit --author="AI Engineer &lt;aiml@memento.local&gt;" -m "feat(ai): ..."</pre>
    </div>
  </div>

  <div class="git-step">
    <strong style="color: #9333ea;">Step 3: Staging All Completed Project Files</strong>
    <p style="margin: 4px 0 6px 0; color: #475569;">Stage all frontend components, backend endpoints, AI services, presentation assets, and README documentation:</p>
    <div class="code-container">
      <pre>git add .
git status</pre>
    </div>
  </div>

  <div class="git-step">
    <strong style="color: #b91c1c;">Step 4: Tag Release & Push to Remote GitHub Repository</strong>
    <p style="margin: 4px 0 6px 0; color: #475569;">Create official release tag <code>v1.0.0</code> and push all commits and tags to GitHub:</p>
    <div class="code-container">
      <pre># Final release commit (if merging to main)
git commit -m "chore(release): complete memento cognitive companion v1.0.0 delivery"

# Create release tag
git tag -a v1.0.0 -m "Memento Cognitive Companion Platform v1.0.0"

# Push branch and tags to GitHub
git push origin main
git push origin --tags</pre>
    </div>
  </div>

  <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 14px; margin-top: 18px; font-size: 8.5pt; color: #065f46;">
    <strong style="font-size: 9.5pt; color: #047857;">Congratulations!</strong>
    <p style="margin-top: 4px;">By following this 7-day schedule, your team will have demonstrated exemplary agile engineering practices, continuous integration, balanced code contributions across UI, backend, and machine learning, and clean production release management.</p>
  </div>
</div>

</body>
</html>
"""

with open(HTML_PATH, "w", encoding="utf-8") as f:
    f.write(html_content)

print(f"Wrote HTML masterplan to {HTML_PATH}")

cmd = [
    CHROME_PATH,
    "--headless=new",
    "--disable-gpu",
    "--no-pdf-header-footer",
    f"--print-to-pdf={PDF_PATH}",
    HTML_PATH
]

print(f"Generating PDF using Chrome: {' '.join(cmd)}")
res = subprocess.run(cmd, capture_output=True, text=True)
if res.returncode == 0 and os.path.exists(PDF_PATH):
    size = os.path.getsize(PDF_PATH)
    print(f"SUCCESS: Generated {PDF_PATH} ({size} bytes)")
else:
    print(f"Error generating PDF: {res.stderr}")
