# agents/writer_agent.py
from typing import Dict

class WriterAgent:
    def __init__(self, llm=None):
        self.llm = llm

    def draft_proposal(self, requirements: Dict, transcript: str) -> str:
        # Simple templated markdown draft. Replace with LLM templating in prod.
        client = requirements.get("client_name") or "Client"
        company = requirements.get("company") or "Company"
        pain = "; ".join(requirements.get("pain_points") or ["Not specified"])
        features = requirements.get("required_features") or ["AI Chatbot (80% automation)", "24/7 support", "Multilingual", "Analytics dashboard"]
        integration = ", ".join(requirements.get("integration_needs") or ["Zendesk"])
        budget = requirements.get("budget") or "TBD"

        md = f"""# Proposal for {company}\n\n## Executive Summary\nWe propose an AI-driven customer support automation solution for {company}. The key problem is: {pain}.\n\n## Proposed Solution\nWe recommend deploying an AI Chatbot with the following features:\n"""
        for f in features:
            md += f"- {f}\n"
        md += f"\n## Integration\nWe will integrate with: {integration}\n\n## Pricing\nEstimated pricing: {budget}\n\n## Next Steps\n1. Confirm requirements\n2. Pilot (4 weeks)\n3. Full rollout\n\n---\n*Draft generated automatically. Please review & edit before sending.*\n"
        return md
