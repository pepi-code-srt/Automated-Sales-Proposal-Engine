import streamlit as st
import os
from dotenv import load_dotenv

# Load env vars
load_dotenv()

from utils.deepgram_client import transcribe_audio, text_to_speech
from utils.gemini_client import identify_roles, generate_report
from utils.audio_processor import normalize_utterances

st.set_page_config(page_title="Salesai | AI Proposal Engine", page_icon="⚡", layout="wide")

# Custom CSS for Premium Look
st.markdown("""
<style>
    /* Main Background and Font */
    .stApp {
        background-color: #f8f9fa;
        font-family: 'Inter', sans-serif;
        color: #334155; /* Force dark text for readability */
    }
    
    /* Force Header Colors */
    h1, h2, h3, h4, h5, h6, .stMarkdown h1, .stMarkdown h2, .stMarkdown h3 {
        color: #1e293b !important;
    }
    
    /* General Text */
    p, div, label, .stMarkdown {
        color: #334155 !important;
    }
    
    /* Card Styling */
    .metric-card {
        background-color: white;
        padding: 20px;
        border-radius: 10px;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        margin-bottom: 20px;
    }
    
    /* Chat Bubble Styling */
    .chat-container {
        display: flex;
        flex-direction: column;
        gap: 15px;
        max-height: 600px;
        overflow-y: auto;
        padding: 10px;
    }
    
    .bubble {
        padding: 15px;
        border-radius: 15px;
        max-width: 80%;
        font-size: 15px;
        line-height: 1.5;
        position: relative;
    }
    
    .bubble-left {
        align-self: flex-start;
        background-color: #ffffff;
        border: 1px solid #e2e8f0;
        border-top-left-radius: 2px;
        color: #334155;
    }
    
    .bubble-right {
        align-self: flex-end;
        background-color: #3b82f6;
        color: white;
        border-top-right-radius: 2px;
        box-shadow: 0 4px 6px -1px rgba(59, 130, 246, 0.3);
    }
    
    .bubble-header {
        font-size: 12px;
        margin-bottom: 5px;
        opacity: 0.8;
        font-weight: 600;
        text-transform: uppercase;
    }
    
    .timestamp {
        font-size: 10px;
        opacity: 0.6;
        float: right;
        margin-left: 10px;
        margin-top: 5px;
    }
    
    /* Tag Styling */
    .tag {
        display: inline-block;
        padding: 4px 10px;
        border-radius: 20px;
        font-size: 12px;
        font-weight: 600;
        margin-right: 5px;
    }
    .tag-pain { background: #fee2e2; color: #991b1b; }
    .tag-action { background: #dcfce7; color: #166534; }
    
</style>
""", unsafe_allow_html=True)

# Application Header
st.title("⚡ Salesai")
st.markdown("<h3 style='margin-top: -20px; color: #64748b;'>Automated Sales Proposal Engine</h3>", unsafe_allow_html=True)
st.markdown("---")

# Sidebar
with st.sidebar:
    st.image("https://cdn-icons-png.flaticon.com/512/4712/4712038.png", width=50) # Placeholder Icon
    st.header("Configuration")
    
    dg_key = os.getenv("DEEPGRAM_API_KEY")
    gemini_key = os.getenv("GEMINI_API_KEY")
    
    col1, col2 = st.columns(2)
    with col1:
        if dg_key: st.caption("✅ Deepgram")
        else: st.error("❌ Deepgram")
    with col2:
        if gemini_key: st.caption("✅ Gemini")
        else: st.error("❌ Gemini")

    st.markdown("### Pipeline")
    st.info("""
    1. **Deepgram Nova-2**: Speech-to-Text
    2. **Gemini 1.5**: Role ID & Reasoning
    3. **Deepgram Aura**: Neural TTS
    """)
    
    st.markdown("---")
    st.markdown("###### Status: Ready")

# Main Interface
uploaded_file = st.file_uploader("📂 Upload Call Recording", type=["wav", "mp3", "m4a"], help="Supported formats: WAV, MP3, M4A")

if uploaded_file:
    # Preview Audio
    st.audio(uploaded_file, format="audio/mp3")
    
    if st.button("✨ Analyze Conversation", type="primary", use_container_width=True):
        if not dg_key or not gemini_key:
            st.error("Missing API Keys. Please check your configuration.")
            st.stop()
            
        with st.status("🚀 Processing Intelligence Pipeline...", expanded=True) as status:
            # 1. Transcribe
            st.write("🎙️ **Deepgram**: Transcribing & Diarizing...")
            audio_bytes = uploaded_file.read()
            try:
                dg_response = transcribe_audio(audio_bytes)
                utterances = normalize_utterances(dg_response)
                st.write("✅ Transcription complete.")
            except Exception as e:
                st.error(f"Transcription failed: {e}")
                st.stop()

            # 2. Roles
            st.write("👥 **Gemini**: Identifying Speakers...")
            try:
                role_map = identify_roles(utterances)
                st.write(f"✅ Identified {len(role_map)} speakers.")
            except Exception as e:
                st.write("⚠️ Role ID skipped (using fallback).")
                role_map = {}

            # 3. Report
            st.write("🧠 **Gemini**: Generating Strategic Report...")
            try:
                report = generate_report(utterances, role_map)
                st.write("✅ Strategy generated.")
            except Exception as e:
                st.error(f"Report generation failed: {e}")
                st.stop()
                
            status.update(label="Analysis Complete", state="complete", expanded=False)

        # Layout: Two Columns (Chat vs Intelligence)
        col_chat, col_intel = st.columns([1, 1], gap="large")
        
        # --- Chat Column ---
        with col_chat:
            st.subheader("💬 Transcript")
            chat_html = "<div class='chat-container'>"
            
            for utt in utterances:
                speaker_id = utt['speaker']
                role = role_map.get(speaker_id, "Unknown")
                text = utt['text']
                time_s = f"{utt['start']:.0f}s"
                
                # Determine bubble side based on role
                # Rep = Right (Blue), Client = Left (White)
                if "Rep" in str(role) or "Sales" in str(role):
                    bubble_class = "bubble bubble-right"
                    header = f"👤 {role}"
                else:
                    bubble_class = "bubble bubble-left"
                    header = f"🏢 {role}"
                
                chat_html += f"""
                <div class='{bubble_class}'>
                    <div class='bubble-header'>{header} <span class='timestamp'>{time_s}</span></div>
                    {text}
                </div>
                """
            chat_html += "</div>"
            st.markdown(chat_html, unsafe_allow_html=True)

        # --- Intelligence Column ---
        with col_intel:
            st.subheader("📊 Strategic Intelligence")
            
            # Summary Card
            with st.container():
                st.markdown(f"""
                <div class='metric-card'>
                    <h4 style='margin-top:0'>Executive Summary</h4>
                    <p style='color:#475569'>{report.get("executive_summary", "N/A")}</p>
                </div>
                """, unsafe_allow_html=True)
            
            # Tabs for details
            tab_pain, tab_action, tab_prop = st.tabs(["🔥 Pain Points", "✅ Action Items", "📜 Proposal"])
            
            with tab_pain:
                for point in report.get("pain_points", []):
                    st.markdown(f"""
                    <div style='background: white; padding: 10px; border-radius: 8px; margin-bottom: 10px; border-left: 4px solid #ef4444; box-shadow: 0 1px 2px rgba(0,0,0,0.05);'>
                        <span style='font-weight:600; color:#991b1b'>Pain Point:</span> {point}
                    </div>
                    """, unsafe_allow_html=True)

            with tab_action:
                for item in report.get("action_items", []):
                    if isinstance(item, dict):
                        task = item.get("task", "")
                        owner = item.get("owner", "Team")
                        date = item.get("by_date", "ASAP")
                        st.markdown(f"""
                        <div style='background: white; padding: 10px; border-radius: 8px; margin-bottom: 10px; border-left: 4px solid #22c55e; box-shadow: 0 1px 2px rgba(0,0,0,0.05);'>
                            <div style='display:flex; justify-content:space-between; margin-bottom:4px;'>
                                <span class='tag tag-action'>{owner}</span>
                                <span style='font-size:12px; color:#64748b'>📅 {date}</span>
                            </div>
                            <div style='color:#1e293b'>{task}</div>
                        </div>
                        """, unsafe_allow_html=True)
                    else:
                        st.markdown(f"- {item}")

            with tab_prop:
                st.markdown(report.get("suggested_proposal_markdown", ""))
            
            # Audio Summary fixed at bottom of column
            st.markdown("---")
            st.subheader("🎧 Audio Brief")
            tts_text = report.get("tts_summary")
            if tts_text:
                if st.button("▶️ Generate Audio Brief", use_container_width=True):
                    with st.spinner("Synthesizing voice..."):
                        try:
                            out_path = text_to_speech(tts_text)
                            st.audio(out_path, format="audio/mp3")
                        except Exception as e:
                            st.error(f"TTS Error: {e}")
            else:
                st.info("No audio content available.")

else:
    # Empty State
    st.info("👋 Welcome! Please upload a call recording to begin analysis.")
    st.markdown("""
    <div style='text-align: center; color: #cbd5e1; margin-top: 50px;'>
        <h3>Waiting for audio...</h3>
        <p>Supports MP3, WAV, M4A</p>
    </div>
    """, unsafe_allow_html=True)
