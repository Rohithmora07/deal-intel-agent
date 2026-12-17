import json
import os
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq
from pydantic import BaseModel, Field, ValidationError

try:
    from . import db
    from .memory import recall_deal_context, recall_winning_tactics, reflect_deal_outcome, retain_call
    from .prompts import build_brief_prompt, build_roleplay_prompt
except ImportError:
    import db
    from memory import recall_deal_context, recall_winning_tactics, reflect_deal_outcome, retain_call
    from prompts import build_brief_prompt, build_roleplay_prompt


load_dotenv(Path(__file__).resolve().parent / ".env")

app = FastAPI(title="Deal Intelligence Agent", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class IngestRequest(BaseModel):
    deal_id: str
    call_text: str = Field(min_length=1)
    metadata: dict[str, Any] = Field(default_factory=dict)
    call_number: int | None = Field(default=None, ge=1)


class BriefRequest(BaseModel):
    deal_id: str
    use_memory: bool = True
    query: str = "Prepare me for the next sales call. What objections and next steps matter?"


class RoleplayRequest(BaseModel):
    deal_id: str
    rep_message: str = Field(min_length=1)


class OutcomeRequest(BaseModel):
    deal_id: str
    outcome: Literal["Won", "Lost"]


class RoleplayResult(BaseModel):
    buyer_reply: str
    coach_score: int = Field(ge=1, le=10)
    coach_tip: str


@lru_cache(maxsize=1)
def _groq_client(api_key: str) -> Groq:
    return Groq(api_key=api_key)


def _get_groq_client() -> Groq:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key or api_key.startswith("your_") or api_key.startswith("<"):
        raise RuntimeError("Set a real GROQ_API_KEY value in backend/.env before use.")
    return _groq_client(api_key)


def _model_name() -> str:
    return os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")


def _complete(prompt: str, *, json_mode: bool = False) -> str:
    options: dict[str, Any] = {}
    if json_mode:
        options["response_format"] = {"type": "json_object"}
    response = _get_groq_client().chat.completions.create(
        model=_model_name(),
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        **options,
    )
    content = response.choices[0].message.content
    if not content:
        raise RuntimeError("Groq returned an empty completion.")
    return content


def _require_deal(deal_id: str) -> dict[str, Any]:
    deal = db.get_deal(deal_id)
    if deal is None:
        raise HTTPException(status_code=404, detail=f"Deal '{deal_id}' was not found.")
    return deal


@app.get("/deals")
def list_deals() -> list[dict[str, Any]]:
    return db.list_deals()


@app.get("/deals/{deal_id}/timeline")
def deal_timeline(deal_id: str) -> dict[str, Any]:
    deal = _require_deal(deal_id)
    return {"deal": deal, "calls": db.get_timeline(deal_id)}


@app.post("/ingest")
def ingest_call(request: IngestRequest) -> dict[str, Any]:
    _require_deal(request.deal_id)
    call = db.save_call(request.deal_id, request.call_text, request.call_number)
    metadata = {
        **request.metadata,
        "call_id": str(call["id"]),
        "call_number": str(call["call_number"]),
        "created_at": str(call["created_at"]),
    }
    retained = retain_call(request.deal_id, request.call_text, metadata)
    return {"call": call, "memory_retained": True, "memory": retained}


@app.post("/brief")
def create_brief(request: BriefRequest) -> dict[str, Any]:
    deal = _require_deal(request.deal_id)
    citations: list[str] = []
    memory_results: list[dict[str, Any]] | None = None
    if request.use_memory:
        recalled = recall_deal_context(request.deal_id, request.query)
        memory_results = recalled["results"]
        citations = [
            f"[Call #{call['call_number']}]"
            for call in db.get_timeline(request.deal_id)
        ]

    prompt = build_brief_prompt(deal, memory_results, citations)
    briefing = _complete(prompt)
    return {
        "deal_id": request.deal_id,
        "memory_mode": "ON" if request.use_memory else "OFF",
        "citations": citations if request.use_memory else [],
        "briefing": briefing,
    }


@app.post("/roleplay")
def roleplay(request: RoleplayRequest) -> dict[str, Any]:
    deal = _require_deal(request.deal_id)
    deal_context = recall_deal_context(
        request.deal_id, "Current unresolved buyer objections and deal context"
    )
    tactics = recall_winning_tactics(
        "Fintech buyer objection handling tactics relevant to "
        f"{deal['summary']} Representative message: {request.rep_message}"
    )
    prompt = build_roleplay_prompt(
        deal,
        request.rep_message,
        deal_context["results"],
        tactics["results"],
    )
    content = _complete(prompt, json_mode=True)
    try:
        result = RoleplayResult.model_validate(json.loads(content))
    except (json.JSONDecodeError, ValidationError) as error:
        raise RuntimeError("Groq returned an invalid roleplay coaching response.") from error
    return {
        **result.model_dump(),
        "deal_memory": deal_context["results"],
        "winning_tactics": tactics["results"],
    }


@app.post("/outcome")
def set_outcome(request: OutcomeRequest) -> dict[str, Any]:
    deal = _require_deal(request.deal_id)
    updated = db.update_deal_outcome(request.deal_id, request.outcome)
    if updated is None:
        raise HTTPException(status_code=404, detail=f"Deal '{request.deal_id}' was not found.")
    reflection = reflect_deal_outcome(
        request.deal_id,
        request.outcome,
        f"Client: {deal['client_name']}\nDeal summary: {deal['summary']}",
    )
    return {"deal": updated, "reflection": reflection}
