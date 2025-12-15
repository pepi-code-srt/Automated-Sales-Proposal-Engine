def normalize_utterances(deepgram_response):
    """
    Normalizes Deepgram response into a flat list of utterances with speaker IDs.
    
    Args:
        deepgram_response (dict): The full response from Deepgram.
        
    Returns:
        list: List of dicts {'speaker': int, 'text': str, 'start': float, 'end': float}
    """
    utterances = []
    
    try:
        # Deepgram structure: results -> channels -> [0] -> alternatives -> [0] -> paragraphs -> paragraphs -> sentences ??
        # Or simpler: results -> channels -> [0] -> alternatives -> [0] -> words (with speaker)
        # Or even better if 'utterances=True' was used: results -> utterances
        
        results = deepgram_response.get("results", {})
        
        # Check for top-level utterances key (if utterances=True was used)
        if "utterances" in results:
            for utt in results["utterances"]:
                utterances.append({
                    "speaker": utt.get("speaker", 0),
                    "text": utt.get("transcript", ""),
                    "start": utt.get("start", 0.0),
                    "end": utt.get("end", 0.0)
                })
            return utterances
            
        # Fallback to word-level if utterances not found (though we requested it)
        # This is a basic fallback, might need more complex logic for grouping
        channels = results.get("channels", [])
        if channels:
            alt = channels[0].get("alternatives", [])[0]
            words = alt.get("words", [])
            
            current_speaker = None
            current_text = []
            start_time = 0.0
            
            for word in words:
                speaker = word.get("speaker", 0)
                if speaker != current_speaker:
                    if current_text:
                        utterances.append({
                            "speaker": current_speaker,
                            "text": " ".join(current_text),
                            "start": start_time,
                            "end": word.get("end", 0.0) # approx end of prev
                        })
                    current_speaker = speaker
                    current_text = [word.get("word", "")]
                    start_time = word.get("start", 0.0)
                else:
                    current_text.append(word.get("word", ""))
            
            # Add last
            if current_text:
                utterances.append({
                    "speaker": current_speaker,
                    "text": " ".join(current_text),
                    "start": start_time,
                    "end": words[-1].get("end", 0.0)
                })

    except Exception as e:
        print(f"Error normalizing utterances: {e}")
        
    return utterances
