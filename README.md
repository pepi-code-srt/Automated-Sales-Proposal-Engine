# Salesai - Automated Sales Proposal Engine

> **Transform sales conversations into actionable insights with AI**

A production-grade, full-stack application that uses **Deepgram** (STT/TTS) and **Google Gemini** (LLM) to automatically transcribe sales calls, identify speaker roles, and generate structured proposals with action items.

---

## 🚀 Features

- **🎙️ Advanced Speech-to-Text**: Powered by Deepgram Nova-2 with speaker diarization
- **🤖 AI Role Detection**: Gemini automatically identifies Sales Rep vs Client
- **📊 Smart Summarization**: Executive summaries, pain points, and action items
- **📝 Draft Proposals**: AI-generated proposal outlines based on conversation
- **🔊 Audio Summaries**: Neural text-to-speech playback with Deepgram Aura
- **💼 Professional UI**: Modern Next.js dashboard with Tailwind CSS
- **⚡ Fast & Scalable**: FastAPI backend with async processing

---

## 🔍 How It Works

Salesai automates the entire post-call workflow for sales teams. Here is the magic under the hood:

1.  **Upload**: You drop an audio file (MP3, WAV, etc.) into the dashboard.
2.  **Transcription (Deepgram)**: The audio is sent to Deepgram's Nova-2 model, which converts speech to text with high accuracy and labels each speaker (Speaker 0, Speaker 1, etc.).
3.  **Intelligence (Gemini)**: The transcript is passed to Google's Gemini Pro model, which:
    *   **Identifies Roles**: Determines who is the "Sales Rep" and who is the "Client" based on context.
    *   **Analyzes Content**: Extracts key pain points, action items, and summary.
    *   **Drafts Proposal**: Writes a markdown-formatted sales proposal based on the client's needs.
4.  **Presentation**: The Next.js dashboard renders the results:
    *   **Chat View**: Shows the conversation like a messaging app.
    *   **Report Cards**: Displays the structured insights cleanly.
    *   **Audio Summary**: Uses neural TTS to read the executive summary out loud for you.

---

## 🏗️ Architecture

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   Next.js 14    │  REST   │   FastAPI        │   API   │  Deepgram &     │
│   (Frontend)    ├────────►│   (Backend)      ├────────►│  Gemini         │
│   Port 3000     │         │   Port 8000      │         │  (AI Services)  │
└─────────────────┘         └──────────────────┘         └─────────────────┘
```

---

## 📦 Prerequisites

- **Python 3.8+**
- **Node.js 18+** & npm
- **API Keys**:
  - [Deepgram API Key](https://console.deepgram.com/)
  - [Google Gemini API Key](https://ai.google.dev/)

---

## ⚡ Quick Start

### 1. Clone & Setup Environment

```bash
cd Salesai
python -m venv venv
venv\Scripts\activate  # Windows
# source venv/bin/activate  # Mac/Linux

pip install -r requirements.txt
```

### 2. Configure API Keys

Create a `.env` file in the project root:

```env
DEEPGRAM_API_KEY=your_deepgram_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Start Backend (Terminal 1)

```bash
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

Backend will be available at:
- **API**: http://localhost:8000
- **Swagger Docs**: http://localhost:8000/docs

### 4. Start Frontend (Terminal 2)

```bash
cd frontend
npm install  # First time only
npm run dev
```

Frontend will be available at: **http://localhost:3000**

---

## 🎯 Usage

1. **Open Dashboard**: Navigate to http://localhost:3000
2. **Upload Audio**: Drag & drop a sales call recording (MP3, WAV, M4A, max 25MB)
3. **Analyze**: Click "Start Analysis" and wait ~30-60 seconds
4. **Review Results**:
   - View speaker-labeled transcript (chat style)
   - Read executive summary & pain points
   - Check action items with assigned owners
   - Read AI-generated proposal draft
5. **Listen**: Click "Listen" to hear an audio summary

---

## 🛠️ API Endpoints

### `POST /api/analyze`

Upload an audio file for analysis.

**Request**: `multipart/form-data` with `file` field

**Response**:
```json
{
  "transcript": [...],
  "roles": {"0": "Sales Rep", "1": "Client"},
  "report": {
    "executive_summary": "...",
    "pain_points": [...],
    "action_items": [...],
    "suggested_proposal_markdown": "...",
    "tts_summary": "..."
  },
  "metadata": {
    "filename": "call.mp3",
    "duration_seconds": 180,
    "speakers_count": 2
  }
}
```

### `POST /api/tts`

Generate speech from text.

**Request**:
```json
{
  "text": "Your summary here"
}
```

**Response**: Audio file (MP3)

---

## 📁 Project Structure

```
Salesai/
├── backend/
│   ├── main.py              # FastAPI app
│   └── utils/
│       ├── deepgram_client.py   # STT/TTS logic
│       ├── gemini_client.py     # Role ID & Report generation
│       └── audio_processor.py   # Transcript normalization
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   └── page.tsx         # Main dashboard
│   │   └── lib/
│   │       └── utils.ts         # Helper functions
│   └── package.json
├── .env                     # API keys (DO NOT COMMIT)
├── requirements.txt         # Python dependencies
└── README.md
```

---

## 🔧 Configuration

### File Upload Limits

- **Max Size**: 25MB
- **Formats**: MP3, WAV, M4A, FLAC, OGG

### Model Selection

**Backend** (`backend/utils/gemini_client.py`):
- Automatically selects best available Gemini model
- Preference: `gemini-1.5-flash` → fallback to any available

**STT** (`backend/utils/deepgram_client.py`):
- Model: `nova-2`
- Features: Diarization, Smart Formatting, Utterances

---

## 🐛 Troubleshooting

### Backend won't start
- Check API keys in `.env`
- Ensure port 8000 is not in use
- Verify Python dependencies: `pip install -r requirements.txt`

### Frontend won't start
- Run `npm install` in `frontend/` directory
- Check port 3000 availability
- Clear cache: `rm -rf .next` then `npm run dev`

### Analysis fails
- Check backend logs for errors
- Verify audio file format is supported
- Ensure file size < 25MB
- Check Deepgram/Gemini API quotas

### No audio in transcript
- Try a clearer recording
- Check file isn't corrupted
- Ensure speech is audible (not just silence)

---

## 🎨 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 14, React, TypeScript, Tailwind CSS, Framer Motion |
| **Backend** | FastAPI, Python 3.8+, Uvicorn |
| **Speech AI** | Deepgram Nova-2 (STT), Deepgram Aura (TTS) |
| **Language AI** | Google Gemini 1.5 Flash |
| **Deployment** | Local (dev), Docker-ready |

---

## 📈 Future Enhancements

- [ ] Live call streaming via Twilio
- [ ] Speaker voiceprint enrollment
- [ ] CRM integration (Salesforce, HubSpot)
- [ ] Calendar sync for action items
- [ ] Multi-language support
- [ ] Waveform visualization
- [ ] Export to PDF/Word

---

## 📄 License

MIT License - See LICENSE file for details.

---

## 🙏 Credits

- **Deepgram** for world-class speech AI
- **Google** for Gemini LLM
- **Vercel** for Next.js framework
- **FastAPI** for lightning-fast Python APIs

---

## 💡 Support

For issues or questions, please open a GitHub issue or contact support.

**Built with ❤️ for sales teams everywhere**
