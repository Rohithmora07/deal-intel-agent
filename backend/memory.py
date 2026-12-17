import os
from functools import lru_cache
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from hindsight_client import Hindsight


load_dotenv(Path(__file__).resolve().parent / ".env")

GLOBAL_BANK_ID = "org_winning_tactics"


def deal_bank_id(client_id: str) -> str:
    if not client_id or not client_id.strip():
        raise ValueError("client_id must not be empty.")
    return f"deal_{client_id}"


def _required_setting(name: str, default: str | None = None) -> str:
    value = os.getenv(name, default)
    if not value or value.startswith("your_") or value.startswith("<"):
        raise RuntimeError(f"Set a real {name} value in backend/.env before using memory.")
    return value


@lru_cache(maxsize=1)
def _hindsight_client(base_url: str, api_key: str) -> Hindsight:
    return Hindsight(base_url=base_url, api_key=api_key)


@lru_cache(maxsize=1024)
def _ensure_bank(bank_id: str, base_url: str, api_key: str) -> Hindsight:
    client = _hindsight_client(base_url, api_key)
    if bank_id == GLOBAL_BANK_ID:
        client.create_bank(
            bank_id=bank_id,
            name="Organization Winning Tactics",
            background="Shared, anonymized sales objection-handling playbook.",
            retain_mission=(
                "Keep only reusable, anonymized sales tactics. Remove names, "
                "company identifiers, and deal-specific details."
            ),
        )
    else:
        client.create_bank(
            bank_id=bank_id,
            name=f"Deal {bank_id.removeprefix('deal_')}",
            background="Private deal context. Never mix this bank with another client.",
        )
    return client


def get_hindsight(bank_id: str) -> Hindsight:
    base_url = _required_setting("HINDSIGHT_BASE_URL", "https://api.hindsight.ai")
    api_key = _required_setting("HINDSIGHT_API_KEY")
    return _ensure_bank(bank_id, base_url, api_key)


def _string_metadata(metadata: dict[str, Any]) -> dict[str, str]:
    return {str(key): str(value) for key, value in metadata.items()}


def retain_call(
    client_id: str, call_text: str, metadata: dict[str, Any]
) -> dict[str, Any]:
    document_id = metadata.get("document_id") or metadata.get("call_id")
    response = get_hindsight(deal_bank_id(client_id)).retain(
        bank_id=deal_bank_id(client_id),
        content=call_text,
        document_id=str(document_id) if document_id is not None else None,
        metadata=_string_metadata(metadata),
        tags=["sales_call"],
    )
    return response.model_dump(mode="json")


def recall_deal_context(client_id: str, query: str) -> dict[str, Any]:
    response = get_hindsight(deal_bank_id(client_id)).recall(
        bank_id=deal_bank_id(client_id),
        query=query,
        max_tokens=2048,
    )
    return {
        "bank_id": deal_bank_id(client_id),
        "results": [result.model_dump(mode="json") for result in response.results],
    }


def recall_winning_tactics(query: str) -> dict[str, Any]:
    response = get_hindsight(GLOBAL_BANK_ID).recall(
        bank_id=GLOBAL_BANK_ID,
        query=query,
        max_tokens=2048,
        tags=["winning_tactic"],
    )
    return {
        "bank_id": GLOBAL_BANK_ID,
        "results": [result.model_dump(mode="json") for result in response.results],
    }


def reflect_deal_outcome(
    client_id: str, outcome: str, summary: str
) -> dict[str, Any]:
    if outcome not in {"Won", "Lost"}:
        raise ValueError("outcome must be 'Won' or 'Lost'.")

    deal_bank = get_hindsight(deal_bank_id(client_id))
    deal_bank.retain(
        bank_id=deal_bank_id(client_id),
        content=f"Deal outcome: {outcome}\nSummary: {summary}",
        document_id=f"outcome-{client_id}",
        metadata={"outcome": outcome},
        tags=["deal_outcome"],
    )

    playbook = get_hindsight(GLOBAL_BANK_ID)
    reflection = playbook.reflect(
        bank_id=GLOBAL_BANK_ID,
        query=(
            f"Analyze this deal outcome ({outcome}) for reusable sales lessons. "
            "For a win, extract only reusable objection-handling tactics. "
            "Anonymize completely: do not include client, company, or person names, "
            "deal identifiers, or identifying details. For a loss, summarize "
            "lessons without presenting them as winning tactics."
        ),
        context=summary,
        budget="low",
    )
    reflection_data = reflection.model_dump(mode="json")

    if outcome == "Won":
        tactic_text = reflection.text.strip()
        if not tactic_text:
            raise RuntimeError("Hindsight returned an empty winning-deal reflection.")
        stored = playbook.retain(
            bank_id=GLOBAL_BANK_ID,
            content=(
                "Anonymized winning objection-handling pattern:\n"
                f"{tactic_text}"
            ),
            document_id=f"winning-tactic-{client_id}",
            context="Reusable sales playbook tactic from a closed-won fintech deal.",
            metadata={"outcome": "Won"},
            tags=["winning_tactic", "fintech"],
        )
        reflection_data["playbook_retain"] = stored.model_dump(mode="json")
    return reflection_data
