# tasks/extract_requirements_task.py
from agents.researcher_agent import ResearcherAgent

researcher = ResearcherAgent()

def run_extract(transcript: str):
    return researcher.extract_requirements(transcript)
