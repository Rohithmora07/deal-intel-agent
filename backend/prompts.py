from typing import Any


def _format_results(results: list[dict[str, Any]]) -> str:
    if not results:
        return "No relevant Hindsight memories were found."
    lines = []
    for result in results:
        metadata = result.get("metadata") or {}
        call_number = metadata.get("call_number")
        citation = f"[Call #{call_number}]" if call_number else f"[Memory {result['id']}]"
        lines.append(f"{citation} {result['text']}")
    return "\n".join(lines)


def build_brief_prompt(
    deal: dict[str, Any],
    memory_results: list[dict[str, Any]] | None,
    citations: list[str] | None = None,
) -> str:
    if memory_results is None:
        context = "Memory is OFF. Do not imply that prior calls or memory were consulted."
    else:
        context = (
            "Memory is ON. Ground historical claims in the retrieved memories and cite "
            "each one using its supplied [Call #N] or [Memory ID] reference.\n"
            f"Retrieved memories:\n{_format_results(memory_results)}"
        )
        if citations:
            context += "\nAvailable call citations: " + ", ".join(citations)

    return f"""Prepare a concise, practical pre-call briefing for the sales representative.
Use only the deal facts and memory context below. Separate known facts from open
questions, identify the most useful next questions, and give a recommended agenda.
When Memory is ON, cite historical claims inline using the provided references.

Deal:
- Client: {deal["client_name"]}
- Stage: {deal["stage"]}
- Status: {deal["status"]}
- Summary: {deal["summary"]}

{context}
"""


def build_roleplay_prompt(
    deal: dict[str, Any],
    buyer_message: str,
    deal_memories: list[dict[str, Any]],
    winning_tactics: list[dict[str, Any]],
) -> str:
    return f"""Simulate the buyer in a sales roleplay and coach the representative.
Return a JSON object with exactly these keys:
  "buyer_reply": a realistic first-person buyer response (2-4 sentences),
  "coach_score": an integer from 1 to 10 for the rep's latest message,
  "coach_tip": one concise, actionable coaching tip grounded in the winning tactics.
Use the real unresolved objections in the deal context to play the buyer consistently.
Do not invent that an objection is resolved. The coaching tip must reference a relevant
retrieved tactic when one exists; otherwise state that no tactic was retrieved.

Current deal:
- Client: {deal["client_name"]}
- Stage: {deal["stage"]}
- Summary: {deal["summary"]}

Deal-specific memories:
{_format_results(deal_memories)}

Anonymized winning tactics:
{_format_results(winning_tactics)}

Representative's latest message:
{buyer_message}
"""
