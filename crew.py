# crew.py
import os
from tasks.extract_requirements_task import run_extract
from tasks.draft_proposal_task import run_draft

# Minimal orchestration: 1) extract -> 2) draft

def run_pipeline(transcript: str) -> dict:
    requirements = run_extract(transcript)
    draft_md = run_draft(requirements, transcript)
    return {"requirements": requirements, "draft": draft_md}

if __name__ == "__main__":
    sample = open("data/transcripts/sales_call_001.txt").read()
    out = run_pipeline(sample)
    print(out["draft"])
