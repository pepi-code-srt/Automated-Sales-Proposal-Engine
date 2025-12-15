# agents/researcher_agent.py
from typing import Dict, Any

class ResearcherAgent:
    """Simple researcher agent to extract structured info from transcripts.
    Replace with a CrewAI Agent or LangChain chain in production.
    """
    def __init__(self, llm=None):
        self.llm = llm

    def extract_requirements(self, transcript: str) -> Dict[str, Any]:
        # Minimal heuristic + placeholder LLM call
        # In a real system, call an LLM to parse and return JSON
        lines = [l.strip() for l in transcript.splitlines() if l.strip()]
        extracted = {
            "client_name": None,
            "company": None,
            "pain_points": [],
            "required_features": [],
            "integration_needs": [],
            "budget": None
        }
        full = " ".join(lines)
        # Very simple heuristics to bootstrap
        if "Zendesk" in full or "zendesk" in full:
            extracted["integration_needs"].append("Zendesk")
        if "500+" in full or "500" in full:
            extracted["pain_points"].append("High ticket volume (500+ per day)")
        if "$" in full:
            # quick budget capture
            import re
            m = re.search(r"\$[0-9,]+", full)
            if m:
                extracted["budget"] = m.group(0)
        # If an LLM is configured, you can call it here and parse JSON
        return extracted
