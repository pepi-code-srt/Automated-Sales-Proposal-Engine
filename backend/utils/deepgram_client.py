import os
import httpx
from deepgram import DeepgramClient, PrerecordedOptions, FileSource

def get_deepgram_client():
    api_key = os.getenv("DEEPGRAM_API_KEY")
    if not api_key:
        raise ValueError("DEEPGRAM_API_KEY not found in environment variables")
    return DeepgramClient(api_key)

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
        
        payload: FileSource = {
            "buffer": audio_data,
        }
        
        options = PrerecordedOptions(
            model="nova-2",
            smart_format=True,
            diarize=True,
            utterances=True,
            punctuate=True,
        )
        
        response = deepgram.listen.prerecorded.v("1").transcribe_file(payload, options)
        return response.to_dict()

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
        api_key = os.getenv("DEEPGRAM_API_KEY") # using raw http for simply saving file, or SDK if supported clearly
        # Deepgram Python SDK v3+ supports speak. 
        # But simpler to use standard request if SDK is complex for file saving. 
        # Let's use SDK if possible, otherwise requests.
        # Checking SDK docs pattern, it usually returns bytes.
        
        deepgram = get_deepgram_client()
        options = {"text": text}
        
        # Note: adjust model/voice as needed.
        speak_options = {
            "text": text,
        }
        
        # Using raw HTTP for TTS might be safer/predictable for file saving unless SDK has a helper
        url = "https://api.deepgram.com/v1/speak?model=aura-asteria-en"
        
        headers = {
            "Authorization": f"Token {api_key}",
            "Content-Type": "application/json"
        }
        
        payload = {"text": text}
        
        with httpx.Client() as client:
            response = client.post(url, headers=headers, json=payload)
            response.raise_for_status() # Ensure we got a 200 OK
            
            with open(output_file, "wb") as f:
                f.write(response.content)
                
        return output_file

    except Exception as e:
        print(f"Deepgram TTS Error: {e}")
        raise
