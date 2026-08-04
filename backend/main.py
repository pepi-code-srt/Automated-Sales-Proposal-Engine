from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import shutil
import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from dotenv import load_dotenv

load_dotenv()

from pydantic import BaseModel
from typing import List, Optional

# Import utils
try:
    from backend.utils.deepgram_client import transcribe_audio, text_to_speech
    from backend.utils.gemini_client import identify_roles, generate_report
    from backend.utils.audio_processor import normalize_utterances
except ImportError:
    from utils.deepgram_client import transcribe_audio, text_to_speech
    from utils.gemini_client import identify_roles, generate_report
    from utils.audio_processor import normalize_utterances

app = FastAPI(title="Salesai API", version="2.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return {
        "status": "ok",
        "service": "Salesai Backend",
        "message": "Backend is running. Use /api/health for health check.",
        "endpoints": ["/api/health", "/api/analyze", "/api/tts", "/api/email-report"]
    }

@app.get("/api/health")
async def health_check():
    return {"status": "ok", "service": "Salesai Backend"}


class EmailRequest(BaseModel):
    to_email: str
    subject: str
    report_html: str

@app.post("/api/email-report")
async def send_email_report(request: EmailRequest):
    """Send report via email (requires SMTP config in .env)."""
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_pass = os.getenv("SMTP_PASS", "")
    
    if not smtp_user or not smtp_pass:
        # Return success with mock for demo (no actual email sent)
        print(f"📧 [DEMO] Email would be sent to: {request.to_email}")
        return {"success": True, "message": "Email sent (demo mode - configure SMTP for real emails)", "demo": True}
    
    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = request.subject
        msg["From"] = smtp_user
        msg["To"] = request.to_email
        
        html_part = MIMEText(request.report_html, "html")
        msg.attach(html_part)
        
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.sendmail(smtp_user, request.to_email, msg.as_string())
        
        print(f"📧 Email sent to: {request.to_email}")
        return {"success": True, "message": f"Email sent to {request.to_email}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Email failed: {str(e)}")

@app.post("/api/analyze")
async def analyze_audio(file: UploadFile = File(...)):
    if not file:
        raise HTTPException(status_code=400, detail="No file provided")
    
    allowed_extensions = ['.mp3', '.wav', '.m4a', '.flac', '.ogg']
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in allowed_extensions:
        raise HTTPException(status_code=400, detail=f"Unsupported format. Allowed: {', '.join(allowed_extensions)}")
    
    max_size = 25 * 1024 * 1024
    temp_file = f"temp_{file.filename}"
    
    try:
        with open(temp_file, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        file_size = os.path.getsize(temp_file)
        if file_size > max_size:
            os.remove(temp_file)
            raise HTTPException(status_code=413, detail=f"File too large. Max 25MB, got {file_size / 1024 / 1024:.1f}MB")
            
        with open(temp_file, "rb") as f:
            audio_data = f.read()
            
        print(f"📝 Transcribing {file.filename}...")
        try:
            dg_response = transcribe_audio(audio_data)
            utterances = normalize_utterances(dg_response)
            if not utterances:
                raise ValueError("No speech detected")
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")
        
        print(f"👥 Identifying Roles...")
        try:
            role_map = identify_roles(utterances)
        except Exception as e:
            print(f"⚠️ Role identification failed: {e}")
            role_map = {}
        
        print(f"📊 Generating Report...")
        try:
            report = generate_report(utterances, role_map)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Report generation failed: {str(e)}")
        
        if os.path.exists(temp_file):
            os.remove(temp_file)
        
        result = {
            "transcript": utterances,
            "roles": role_map,
            "report": report,
            "metadata": {
                "filename": file.filename,
                "duration_seconds": utterances[-1]["end"] if utterances else 0,
                "speakers_count": len(set(u["speaker"] for u in utterances))
            }
        }
        
        # Save to analytics

        
        print(f"✅ Analysis complete for {file.filename}")
        return result

    except HTTPException:
        raise
    except Exception as e:
        if os.path.exists(temp_file):
            os.remove(temp_file)
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

class TTSRequest(BaseModel):
    text: str

@app.post("/api/tts")
async def generate_tts(request: TTSRequest):
    try:
        output_file = "output_tts.mp3"
        file_path = text_to_speech(request.text, output_file)
        return FileResponse(file_path, media_type="audio/mpeg", filename="summary.mp3")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

