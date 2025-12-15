import os
import json
import google.generativeai as genai
from dataclasses import dataclass
from typing import List, Optional

def configure_gemini():
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY not found in environment variables")
    genai.configure(api_key=api_key)

def get_model():
    configure_gemini()
    try:
        # Dynamic model selection
        models = [m for m in genai.list_models() if 'generateContent' in m.supported_generation_methods]
        model_name = 'gemini-1.5-flash' # Default
        
        # Preferences
        for m in models:
            if 'gemini-1.5-flash' in m.name:
                model_name = m.name
                break
        else:
            # Fallback to any gemini
            for m in models:
                if 'gemini' in m.name:
                    model_name = m.name
                    break
        
        print(f"Using Gemini Model: {model_name}")
        return genai.GenerativeModel(model_name)
    except Exception as e:
        print(f"Error selecting model: {e}")
        return genai.GenerativeModel('gemini-1.5-flash')

def group_by_speaker(transcript_segments):
    """
    Groups transcript text by speaker ID to provide condensed context for role identification.
    """
    speaker_text = {}
    for seg in transcript_segments:
        speaker = seg.get('speaker')
        text = seg.get('text', '')
        if speaker not in speaker_text:
            speaker_text[speaker] = []
        speaker_text[speaker].append(text)
    
    return {spk: " ".join(txts) for spk, txts in speaker_text.items()}

def identify_roles(transcript_segments):
    """
    Identifies speaker roles using grouped text for better context and token efficiency.
    """
    model = get_model()
    
    # Group text by speaker for analysis
    speakers_map = group_by_speaker(transcript_segments)
    
    # Prepare input for the model
    speakers_json = json.dumps(speakers_map, indent=2)
        
    prompt = f"""
    You are an AI assistant that identifies roles in a sales meeting transcript.
    
    Input: A dictionary mapping Speaker IDs to their aggregated spoken text.
    
    Task: Analyze the text and identify who is the "Sales Rep" and who is the "Client".
    
    **Key Patterns:**
    - Sales Reps: Ask discovery questions ("What challenges are you facing?"), mention their company/product, offer solutions.
    - Clients: Describe their problems ("We're struggling with X"), ask about pricing, express concerns.
    - Look for introductions: "Hi, I'm [Name] from [Company]"
    
    **Example 1:**
    Input: {{"0": "Hi, I'm Sarah from Acme Solutions. I wanted to follow up on your inquiry. What's your biggest challenge right now?", "1": "Thanks Sarah. We're having issues with ticket volume - about 500 per day and response times are poor."}}
    Output: {{"speaker_roles": [{{"speaker_id": 0, "role": "Sales Rep", "confidence": 0.95}}, {{"speaker_id": 1, "role": "Client", "confidence": 0.95}}]}}
    
    **Example 2:**
    Input: {{"0": "Our support team is overwhelmed. We need a better CRM.", "1": "I understand. At HelpDesk Pro, we've helped similar companies reduce ticket time by 40%."}}
    Output: {{"speaker_roles": [{{"speaker_id": 0, "role": "Client", "confidence": 0.9}}, {{"speaker_id": 1, "role": "Sales Rep", "confidence": 0.9}}]}}
    
    **Now classify this transcript:**
    Input Data:
    {speakers_json}
    
    Return a strict JSON object with this schema:
    {{
        "speaker_roles": [
            {{"speaker_id": 0, "role": "Sales Rep", "confidence": 0.9}},
            {{"speaker_id": 1, "role": "Client", "confidence": 0.95}}
        ]
    }}
    
    If unsure, default to "Participant". Only return JSON.
    """
    
    try:
        response = model.generate_content(prompt, generation_config={"response_mime_type": "application/json"})
        
        # Robust Parsing (handling potential markdown fences if model ignores mime_type setting)
        text_response = response.text
        import re
        json_match = re.search(r"(\{.*\}|\[.*\])", text_response, re.S)
        if json_match:
            result = json.loads(json_match.group(1))
        else:
            result = json.loads(text_response)
        
        # Convert to a simple dict map
        role_map = {}
        # Handle both list format and direct dict format if model hallucinates schema
        roles_data = result.get("speaker_roles", result)
        if isinstance(roles_data, list):
            for item in roles_data:
                role_map[item["speaker_id"]] = item["role"]
        elif isinstance(roles_data, dict):
             for spk_id, role_info in roles_data.items():
                 if isinstance(role_info, dict):
                     role_map[spk_id] = role_info.get("role", "Unknown")
                 else:
                     role_map[spk_id] = role_info

        # Ensure all speakers have a role
        for spk in speakers_map.keys():
            if spk not in role_map:
                role_map[spk] = f"Speaker {spk}"
            
        return role_map
    except Exception as e:
        print(f"Gemini Role Identification Error: {e}")
        # Fallback: assign based on order or generic
        return {k: f"Speaker {k}" for k in speakers_map.keys()}

def generate_report(transcript_data, role_map):
    """
    Generates a structured sales report from the transcript and role map.
    
    Args:
        transcript_data (list): Full transcript with speaker IDs.
        role_map (dict): Mapping of speaker IDs to roles.
        
    Returns:
        dict: Structured report with summary, action items, etc.
    """
    model = get_model()
    
    # Prepare transcript with Roles
    formatted_transcript = ""
    for seg in transcript_data:
        speaker_id = seg.get('speaker')
        role = role_map.get(speaker_id, f"Speaker {speaker_id}")
        formatted_transcript += f"{role}: {seg['text']}\n"
        
    prompt = f"""
    You are a professional sales meeting summarizer.
    
    Analyze the following sales call transcript and generate a structured report.
    
    Transcript:
    {formatted_transcript}
    
    Produce a JSON object with the following fields:
    1. "executive_summary": A concise paragraph summarizing the call (2-3 sentences).
    2. "pain_points": A list of key customer pain points or needs.
    3. "action_items": A list of actionable items with owners (if clear) and deadlines (if clear).
    4. "suggested_proposal_markdown": A draft proposal section in Markdown format addressing the needs.
    5. "tts_summary": A very short, conversational summary (1-2 sentences) suitable for reading aloud as a voice note.
    
    Return only valid JSON.
    """
    
    try:
        response = model.generate_content(prompt, generation_config={"response_mime_type": "application/json"})
        return json.loads(response.text)
    except Exception as e:
        print(f"Gemini Report Generation Error: {e}")
        return {
            "executive_summary": f"Error generating report: {str(e)}",
            "pain_points": [],
            "action_items": [],
            "suggested_proposal_markdown": "",
            "tts_summary": "I encountered an error generating the summary."
        }
