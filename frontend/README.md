# Salesai Frontend

Next.js 16 React frontend for the Salesai Sales Proposal Engine.

## Tech Stack

- **Next.js 16** — React framework with App Router
- **React 19** — UI library
- **TailwindCSS 4** — Utility-first styling
- **Framer Motion** — Animations & transitions
- **Axios** — HTTP client for backend API calls
- **Lucide React** — Icon library
- **jsPDF** — Client-side PDF generation
- **React Markdown** — Render proposal drafts

## Setup

```bash
npm install
npm run dev
```

Runs at **http://localhost:3000**

> Requires the FastAPI backend running on **http://localhost:8000**

## Features

- **File upload** — Drag & drop audio files (MP3, WAV, M4A, max 25MB)
- **Progress stepper** — Visual upload → transcribe → analyze → complete
- **Chat-style transcript** — Speaker bubbles with role labels and timestamps
- **Tabbed report** — Summary (pain points), Action Items, Draft Proposal
- **Audio brief** — TTS playback via Deepgram Aura
- **Export** — Download PDF, Markdown, or send via email
- **Responsive** — Works on desktop and tablet

## API Connection

The frontend connects to these backend endpoints:

| Endpoint | Purpose |
|----------|---------|
| `POST /api/analyze` | Upload audio → get transcript + report |
| `POST /api/tts` | Generate audio summary |
| `POST /api/email-report` | Send report via email |

Backend URL is hardcoded to `http://localhost:8000` in [page.tsx](src/app/page.tsx).
