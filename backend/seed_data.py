from typing import Any

try:
    from . import db
    from .memory import reflect_deal_outcome, retain_call
except ImportError:
    import db
    from memory import reflect_deal_outcome, retain_call


SEED_DEALS: list[dict[str, Any]] = [
    {
        "id": "won-northstar-payments",
        "client_name": "Northstar Payments",
        "stage": "Closed Won",
        "status": "Won",
        "summary": (
            "Fintech payment processor. The buyer feared migration downtime. "
            "The team offered a two-week sandbox trial, migrated a small traffic "
            "slice first, and proved rollback before production cutover."
        ),
        "transcript": (
            "Buyer: We cannot risk downtime during a payments migration. "
            "Rep: Let's start with a two-week sandbox trial, mirror a small traffic "
            "slice, and verify rollback before any production cutover. "
            "Buyer: That gives our team a safe way to validate the migration."
        ),
        "created_at": "2025-03-10T10:00:00+00:00",
    },
    {
        "id": "won-riverbank-tech",
        "client_name": "Riverbank Tech",
        "stage": "Closed Won",
        "status": "Won",
        "summary": (
            "Fintech infrastructure team comparing vendors and concerned about "
            "security review. The rep shared audit evidence early, mapped controls "
            "to the buyer's checklist, and agreed on a technical validation session."
        ),
        "transcript": (
            "Buyer: Security will block this unless our audit questions are answered. "
            "Rep: We can map our controls and audit evidence to your checklist before "
            "the technical review, then resolve gaps with your security lead. "
            "Buyer: Starting with the checklist should make the review manageable."
        ),
        "created_at": "2025-04-14T10:00:00+00:00",
    },
]

ACTIVE_DEAL: dict[str, Any] = {
    "id": "fintechcorp-series-b",
    "client_name": "FintechCorp Series B",
    "stage": "Technical Evaluation",
    "status": "Active",
    "summary": (
        "FintechCorp Series B is evaluating a payments platform. CTO Sarah Chen "
        "is the buyer. Open objections: migration downtime and rollback risk, "
        "Competitor X's existing footprint, pricing justification, and a security "
        "audit concern. None of these objections is marked resolved."
    ),
}

ACTIVE_CALLS = [
    (
        "Sarah Chen: A migration outage would affect payment authorization. "
        "We need to understand the downtime window and rollback plan. "
        "Rep: I will bring our solutions engineer to map a phased migration and "
        "document rollback steps; we have not yet agreed on a downtime target.",
        "2025-05-05T10:00:00+00:00",
    ),
    (
        "Sarah Chen: Competitor X is already used by two teams here, so switching "
        "has to be worth the disruption. We also need evidence for our security audit. "
        "Rep: Let's compare the workflows against your requirements and schedule a "
        "security-control review. Sarah: Please send the audit materials first.",
        "2025-05-12T10:00:00+00:00",
    ),
    (
        "Sarah Chen: The proposed price is difficult to justify against Competitor X. "
        "The security team still needs to finish its audit, and migration downtime "
        "remains a concern. Rep: I can break down the value and propose a phased "
        "evaluation, but we have not resolved the pricing, security, or migration "
        "questions. Sarah: Send a clearer business case before our next review.",
        "2025-05-19T10:00:00+00:00",
    ),
]


def seed_local_data() -> list[dict[str, Any]]:
    for deal in SEED_DEALS:
        db.seed_deal(
            deal["id"],
            deal["client_name"],
            deal["stage"],
            deal["status"],
            deal["summary"],
        )
        db.seed_call(
            deal["id"], 1, deal["transcript"], deal["created_at"]
        )

    db.seed_deal(
        ACTIVE_DEAL["id"],
        ACTIVE_DEAL["client_name"],
        ACTIVE_DEAL["stage"],
        ACTIVE_DEAL["status"],
        ACTIVE_DEAL["summary"],
    )
    for call_number, (transcript, created_at) in enumerate(ACTIVE_CALLS, start=1):
        db.seed_call(
            ACTIVE_DEAL["id"], call_number, transcript, created_at
        )

    return db.list_deals()


def seed_memory() -> None:
    for deal in SEED_DEALS:
        call = db.get_timeline(deal["id"])[0]
        retain_call(
            deal["id"],
            call["transcript"],
            {
                "call_id": f"seed-{deal['id']}-call-1",
                "document_id": f"seed-{deal['id']}-call-1",
                "call_number": 1,
                "created_at": call["created_at"],
            },
        )
        reflect_deal_outcome(deal["id"], "Won", deal["summary"])

    for call in db.get_timeline(ACTIVE_DEAL["id"]):
        retain_call(
            ACTIVE_DEAL["id"],
            call["transcript"],
            {
                "call_id": f"seed-{ACTIVE_DEAL['id']}-call-{call['call_number']}",
                "document_id": (
                    f"seed-{ACTIVE_DEAL['id']}-call-{call['call_number']}"
                ),
                "call_number": call["call_number"],
                "created_at": call["created_at"],
            },
        )


def main() -> None:
    seed_local_data()
    seed_memory()
    print("Seeded 2 closed-won deals and 1 active deal with 3 past calls.")


if __name__ == "__main__":
    main()
