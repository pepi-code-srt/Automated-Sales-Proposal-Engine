<p align="center">
  <h1 align="center">⚡ Salesai — Automated Sales Proposal Engine</h1>
  <p align="center">
    Turn sales call recordings into actionable proposals, summaries, and audio briefs — powered by AI.
  </p>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi" />
  <img src="https://img.shields.io/badge/Frontend-Next.js_16-black?style=for-the-badge&logo=next.js" />
  <img src="https://img.shields.io/badge/STT-Deepgram_Nova--2-13EF93?style=for-the-badge" />
  <img src="https://img.shields.io/badge/LLM-Google_Gemini_3.1_Flash_Lite-4285F4?style=for-the-badge&logo=google" />
  <img src="https://img.shields.io/badge/TTS-Deepgram_Aura-13EF93?style=for-the-badge" />
</p>

---

## 📸 Interface

### Video Demo


https://github.com/user-attachments/assets/dcef54be-d057-4bbb-91eb-6a3da9d13d21


### Landing Page
![Salesai Landing Page](assets/landing_page.png)

### Analysis Dashboard
![Salesai Dashboard](assets/salesai_dashboard.png)

---

## 🎯 What It Does

Upload a sales call recording → get an AI-generated analysis with:

- **Diarized Transcript** — who said what, with timestamps
- **Speaker Role Detection** — automatically identifies Sales Rep vs Client  
- **Executive Summary** — concise call overview
- **Pain Points** — extracted customer challenges
- **Action Items** — next steps with owners & deadlines
- **Draft Proposal** — ready-to-send Markdown proposal
- **Audio Brief** — TTS summary you can listen to
- **Export** — PDF, Markdown, or Email

---

## 🏗️ Architecture

![Architecture Diagram](assets/architecture_diagram.png)

```mermaid
flowchart LR
    subgraph Frontend["🖥️ Frontend — Next.js"]
        UI["React UI\n(Upload, Transcript,\nReport, Export)"]
    end

    subgraph Backend["⚙️ Backend — FastAPI"]
        API["FastAPI Server\n:8000"]
        DG["Deepgram Client\n(STT + TTS)"]
        GM["Gemini Client\n(Role ID + Report)"]
        AP["Audio Processor\n(Normalize)"]
    end

    subgraph External["☁️ External APIs"]
        DGAPI["Deepgram API\nNova-2 / Aura"]
        GMAPI["Google Gemini API\n3.1 Flash Lite"]
    end

    UI -->|"POST /api/analyze\n(audio file)"| API
    UI -->|"POST /api/tts\n(text)"| API
    UI -->|"POST /api/email-report\n(HTML)"| API

    API --> DG
    API --> GM
    API --> AP

    DG -->|"STT + Diarization"| DGAPI
    DG -->|"Text-to-Speech"| DGAPI
    GM -->|"Role Analysis"| GMAPI
    GM -->|"Report Generation"| GMAPI
```

---

## 🔄 How It Works

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend
    participant BE as FastAPI
    participant DG as Deepgram
    participant GM as Gemini

    U->>FE: Upload audio file
    FE->>BE: POST /api/analyze (audio)
    
    BE->>DG: Transcribe with diarization
    DG-->>BE: Utterances + speakers
    
    BE->>BE: Normalize utterances
    
    BE->>GM: Identify speaker roles
    GM-->>BE: Role map (Sales Rep / Client)
    
    BE->>GM: Generate strategic report
    GM-->>BE: Summary, pain points, actions, proposal
    
    BE-->>FE: Complete analysis result
    FE-->>U: Display transcript + report

    opt Audio Brief
        U->>FE: Click "Listen"
        FE->>BE: POST /api/tts
        BE->>DG: Text-to-Speech
        DG-->>BE: Audio stream
        BE-->>FE: MP3 file
        FE-->>U: Play audio
    end

    opt Export
        U->>FE: Download PDF / MD / Email
        FE-->>U: Generated document
    end
```

---

## 🧩 Pipeline & Architecture Notes

### Separation of Concerns (STT vs. LLM)
The pipeline explicitly separates transcription from semantic analysis to isolate failure domains:
- **Deepgram** is used exclusively for fast, accurate Speech-to-Text and speaker diarization.
- **Gemini** is used exclusively for role identification and strategic report generation.

By keeping these concerns separate, the system is more resilient. If the LLM provider experiences an outage, the system can still successfully generate and return the raw diarized transcript.

### Normalization and Role Identification
Raw diarization from STT providers typically labels speakers as "Speaker 0" and "Speaker 1". The pipeline introduces an `audio_processor.py` normalizer and an intermediate LLM call specifically to identify which speaker is the "Sales Rep" and which is the "Client" based on the first few conversational turns. This step ensures the final executive summary and proposal are properly contextualized.

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | Next.js 16, React 19, TailwindCSS 4 | UI with chat-style transcript, tabbed reports |
| **Backend** | FastAPI, Uvicorn, Python 3.12 | REST API server |
| **Speech-to-Text** | Deepgram Nova-2 | Transcription with diarization |
| **Text-to-Speech** | Deepgram Aura | Audio brief generation |
| **LLM** | Google Gemini 3.1 Flash Lite | Role identification & report generation |
| **PDF Export** | jsPDF (client-side) | One-click PDF download |
| **Animations** | Framer Motion | Smooth UI transitions |

---

## 📁 Project Structure

```
Automated-Sales-Proposal-Engine/
├── backend/
│   ├── main.py                    # FastAPI app (3 endpoints)
│   └── utils/
│       ├── deepgram_client.py     # Deepgram STT & TTS
│       ├── gemini_client.py       # Gemini role ID & reports
│       └── audio_processor.py     # Utterance normalization
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx           # Main React UI
│   │   │   ├── layout.tsx         # App layout & metadata
│   │   │   └── globals.css        # Global styles
│   │   └── lib/
│   │       └── utils.ts           # cn() utility
│   ├── package.json
│   └── tsconfig.json
├── data/
│   └── transcripts/
│       └── sales_call_001.txt     # Sample transcript
├── output/                        # Generated files directory
├── .env.example                   # Environment variables template
├── requirements.txt               # Python dependencies
├── Dockerfile                     # Backend container
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites

- **Python 3.12+**
- **Node.js 18+**
- **Deepgram API Key** — [Get one free](https://console.deepgram.com/)
- **Google Gemini API Key** — [Get one free](https://ai.google.dev/)

### 1. Clone & Setup Environment

```bash
git clone https://github.com/your-username/Automated-Sales-Proposal-Engine.git
cd Automated-Sales-Proposal-Engine

# Create Python virtual environment
python -m venv venv

# Activate venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate
```

### 2. Configure API Keys

```bash
cp .env.example .env
```

Edit `.env` and add your keys:

```env
DEEPGRAM_API_KEY=your_deepgram_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Install & Run Backend

```bash
pip install -r requirements.txt
python backend/main.py
```

Backend runs at **http://localhost:8000**

### 4. Install & Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at **http://localhost:3000**

### 5. Use the App

1. Open **http://localhost:3000**
2. Upload a sales call recording (MP3, WAV, M4A — max 25MB)
3. Click **Start Analysis**
4. View transcript, summary, pain points, action items, and draft proposal
5. Export as PDF, Markdown, or send via email


## 📡 API Endpoints

| Method | Endpoint | Description | Request | Response |
|--------|----------|-------------|---------|----------|
| `GET` | `/api/health` | Health check | — | `{ "status": "ok" }` |
| `POST` | `/api/analyze` | Analyze audio file | `multipart/form-data` (file) | Transcript + roles + report |
| `POST` | `/api/tts` | Generate audio brief | `{ "text": "..." }` | MP3 audio file |
| `POST` | `/api/email-report` | Email report | `{ "to_email", "subject", "report_html" }` | `{ "success": true }` |

### Example: Analyze Response

```json
{
  "transcript": [
    { "speaker": 0, "text": "Thanks for meeting today...", "start": 0.0, "end": 3.2 }
  ],
  "roles": { "0": "Sales Rep", "1": "Client" },
  "report": {
    "executive_summary": "...",
    "pain_points": ["High ticket volume", "Slow response times"],
    "action_items": [{ "task": "Send proposal", "owner": "Sales Rep", "by_date": "Friday" }],
    "suggested_proposal_markdown": "# Proposal for...",
    "tts_summary": "This call covered..."
  },
  "metadata": {
    "filename": "call.mp3",
    "duration_seconds": 120,
    "speakers_count": 2
  }
}
```

---

## 🐳 Docker Deployment

```bash
# Build the backend image
docker build -t salesai-backend .

# Run with environment variables
docker run -p 8000:8000 \
  -e DEEPGRAM_API_KEY=your_key \
  -e GEMINI_API_KEY=your_key \
  salesai-backend
```

---

## 🔑 Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DEEPGRAM_API_KEY` | ✅ | Deepgram API key for STT & TTS |
| `GEMINI_API_KEY` | ✅ | Google Gemini API key for LLM |
| `SMTP_HOST` | ❌ | SMTP server for email (default: `smtp.gmail.com`) |
| `SMTP_PORT` | ❌ | SMTP port (default: `587`) |
| `SMTP_USER` | ❌ | SMTP username for sending emails |
| `SMTP_PASS` | ❌ | SMTP password |

---

## 📄 License

MIT

---

<p align="center">
  Built with ❤️ using Deepgram + Gemini + Next.js + FastAPI
</p>
