<div align="center">

# 🧠 DealPulse AI

![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React%20%2B%20Vite-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Hindsight](https://img.shields.io/badge/Hindsight-Persistent%20Memory-7C3AED?style=for-the-badge)
![Groq](https://img.shields.io/badge/Groq-openai%2Fgpt--oss--120b-F55036?style=for-the-badge)
![SQLite](https://img.shields.io/badge/SQLite-deals.db-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

**B2B Deal Intelligence & AI Sales Coach with a persistent memory layer.**

*Built for Hack with Hyderabad 4.0 — remember past objections, recall prior commitments, and turn closed deals into reusable winning tactics.*

[Key Features](#key-features) • [Architecture](#architecture) • [Tech Stack](#tech-stack) • [Quickstart](#quickstart) • [API Reference](#api-reference) • [Demo Walkthrough](#demo-walkthrough)

</div>

---

## What It Does

**DealPulse AI** demonstrates how persistent agent memory (**Hindsight Cloud** via `retain`, `recall`, and `reflect`) transforms multi-call enterprise sales workflows. Instead of treating every prompt as a stateless chat, the app compares **Without Hindsight Memory** against **With Hindsight Memory** side-by-side so you can see exactly how past call context, buyer concerns, and cross-deal playbook lessons change AI output.

---

## Key Features

- **Side-by-Side Pre-Call Brief (`OFF vs ON`):** Compares a stateless CRM-only baseline (**Without Hindsight Memory**) against a grounded briefing (**With Hindsight Memory**) complete with `[Call #1]`–`[Call #N]` citations and memory IDs.
- **Buyer Roleplay + Live Rep Coach:** Practice handling objections with an AI buyer grounded in that deal's history, paired with a Live Coach panel showing a numeric score, coaching tip, recalled deal memories, and winning playbook tactics.
- **Call Ingest (`RETAIN`):** Logs new call transcripts into SQLite and retains them inside the selected client's isolated Hindsight memory bank.
- **Close & Reflect (`REFLECT`):** Records a `Won` or `Lost` deal outcome, triggers Hindsight reflection across the deal, and saves anonymized winning tactics into the shared organization playbook bank.
- **Dark-Mode Deal Workspace:** Displays real API-backed KPIs, deal portfolio, chronological call timeline, and active Hindsight bank labels with no mock metrics.

---

## Architecture

DealPulse AI uses a strict **two-bank Hindsight memory architecture** so private client conversations stay isolated while reusable lessons benefit future deals:

```text
  New Call Transcript                 Closed Deal (Won / Lost)
          │                                       │
          ▼                                       ▼
   ┌──────────────┐                      ┌─────────────────┐
   │  POST /ingest│                      │  POST /outcome  │
   └──────┬───────┘                      └────────┬────────┘
          │ Hindsight RETAIN                      │ Hindsight REFLECT
          ▼                                       ▼
┌────────────────────────┐            ┌────────────────────────┐
│  Per-Client Bank       │            │  Global Playbook Bank  │
│  deal_<client_id>      │            │  org_winning_tactics   │
│  (Private deal calls)  │            │  (Anonymized lessons)  │
└───────────┬────────────┘            └───────────┬────────────┘
            │                                     │
            └──────────────┬──────────────────────┘
                           │ Hindsight RECALL
                           ▼
             ┌───────────────────────────┐
             │  Groq (openai/gpt-oss-120b)│
             │  Pre-Call Brief & Roleplay│
             └───────────────────────────┘
```

- **Client Bank (`deal_<client_id>`):** Stores call-by-call context for a single account (e.g., `deal_fintechcorp-series-b`).
- **Global Playbook Bank (`org_winning_tactics`):** Stores anonymized strategies distilled from closed deals—stripped of client names and buyer identities.

---

## Tech Stack

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Frontend** | React + Vite (`localhost:5173`), plain CSS, `react-markdown`, `remark-gfm` | Dark-mode CRM workspace and side-by-side comparison UI |
| **Backend** | FastAPI (Python 3.12) (`127.0.0.1:8000`) | REST API orchestrating SQLite, Hindsight Cloud, and Groq |
| **Memory Layer** | Hindsight Cloud (`hindsight-client` v1.3.2) | Persistent `retain`, `recall`, and `reflect` across two isolated banks |
| **LLM Inference** | Groq (`openai/gpt-oss-120b`) | Pre-call briefings, buyer roleplay replies, and Live Coach scoring |
| **Local Database** | SQLite (`deals.db`) | Structured deal records (`deals`) and raw call transcripts (`call_logs`) |

---

## Quickstart

### Prerequisites
- Python 3.12+
- Node.js & npm
- API keys for **Groq** and **Hindsight Cloud**

### 1. Backend Setup

```powershell
cd backend
py -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Add your real GROQ_API_KEY and HINDSIGHT_API_KEY values in backend/.env
py seed_data.py
py -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

> **Note:** Run `py seed_data.py` only once on a fresh database to avoid inserting duplicate memories into Hindsight Cloud.

The backend runs at `http://127.0.0.1:8000`. Interactive API docs are available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Setup

Open a second terminal from the repository root:

```powershell
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`.

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/deals` | Lists all deals with stage, buyer, and status metadata |
| `GET` | `/deals/{deal_id}/timeline` | Returns chronological call transcripts for the selected deal |
| `POST` | `/brief` | Generates a Pre-Call Brief (`use_memory: false` vs `true`) with citations |
| `POST` | `/roleplay` | Runs one buyer roleplay turn and returns Live Coach score, tip, and recalled memories |
| `POST` | `/ingest` | Saves a call transcript to SQLite and triggers Hindsight `retain` |
| `POST` | `/outcome` | Marks a deal `Won`/`Lost` and triggers Hindsight `reflect` into `org_winning_tactics` |

---

## Demo Walkthrough

Seeded accounts include **FintechCorp Series B** (buyer: CTO Sarah Chen), **Northstar Payments** (Closed Won), and **Riverbank Tech** (Closed Won).

1. **Dashboard:** Review real KPIs, the deal portfolio, call timeline, and the two active Hindsight bank indicators.
2. **Pre-Call Brief:** Select *FintechCorp Series B* and run **Compare OFF vs ON** to contrast the stateless baseline against Hindsight-grounded memory citations.
3. **Roleplay:** Pitch a 2-week sandbox trial and watch the AI buyer push back on unresolved historical objections while the Live Coach scores your reply using both memory banks.
4. **Call Ingest:** Log a new call transcript to see SQLite persistence and Hindsight `RETAIN` targeting `deal_fintechcorp-series-b`.
5. **Close & Reflect:** Submit a deal outcome (`Won` / `Lost`) to generate an anonymized playbook lesson stored in `org_winning_tactics`.
