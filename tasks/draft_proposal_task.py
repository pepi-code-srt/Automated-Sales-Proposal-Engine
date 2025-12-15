# tasks/draft_proposal_task.py
from agents.writer_agent import WriterAgent

writer = WriterAgent()

def run_draft(requirements, transcript):
    return writer.draft_proposal(requirements, transcript)
