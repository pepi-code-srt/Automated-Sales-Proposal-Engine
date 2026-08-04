import os
import httpx
from deepgram import DeepgramClient

def get_deepgram_client():
    api_key = os.getenv("DEEPGRAM_API_KEY")
    if not api_key:
        raise ValueError("DEEPGRAM_API_KEY not found in environment variables")
    return DeepgramClient(api_key=api_key)

def transcribe_audio(audio_data):
    """
    Transcribes audio using Deepgram with diarization and smart formatting.
    
    Args:
        audio_data (bytes): The raw audio data.
        
    Returns:
        dict: The transcription result from Deepgram.
    """
    try:
        deepgram = get_deepgram_client()
        
        response = deepgram.listen.v1.media.transcribe_file(
            request=audio_data,
            model="nova-2",
            smart_format=True,
            diarize=True,
            utterances=True,
            punctuate=True,
        )
        
        # Convert to dict for downstream compatibility
        if hasattr(response, 'to_dict'):
            return response.to_dict()
        elif hasattr(response, 'model_dump'):
            return response.model_dump()
        else:
            return response

    except Exception as e:
        print(f"Deepgram Transcription Error: {e}")
        raise

def text_to_speech(text, output_file="output_audio.mp3"):
    """
    Generates speech from text using Deepgram Aura.

    Args:
        text (str): Text to synthesize.
        output_file (str): Path to save the audio file.
    
    Returns:
        str: Path to the saved audio file.
    """
    try:
        api_key = os.getenv("DEEPGRAM_API_KEY")
        
        # Using raw HTTP for TTS for reliable file saving
        url = "https://api.deepgram.com/v1/speak?model=aura-asteria-en"
        
        headers = {
            "Authorization": f"Token {api_key}",
            "Content-Type": "application/json"
        }
        
        payload = {"text": text}
        
        with httpx.Client() as client:
            response = client.post(url, headers=headers, json=payload)
            response.raise_for_status()
            
            with open(output_file, "wb") as f:
                f.write(response.content)
                
        return output_file

    except Exception as e:
        print(f"Deepgram TTS Error: {e}")
        raise
