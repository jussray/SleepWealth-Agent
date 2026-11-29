"""Bounded, offline review of non-financial product and service candidates."""
from __future__ import annotations

import hashlib
import json
import re

LANES = frozenset({"digital_resource", "software", "service"})
EVIDENCE = ("rights_confirmed", "quality_checked", "delivery_ready")


def build_review_queue(candidates: list[dict]) -> dict:
    if not isinstance(candidates, list) or len(candidates) > 100:
        raise ValueError("expected at most 100 candidates")
    items = {}
    for candidate in candidates:
        if not isinstance(candidate, dict):
            raise ValueError("candidate must be an object")
        identifier = candidate.get("id")
        lane = candidate.get("lane")
        if not isinstance(identifier, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", identifier):
            raise ValueError("invalid candidate id")
        if not isinstance(lane, str) or lane not in LANES:
            raise ValueError("unsupported commercial lane")
        missing = [key for key in EVIDENCE if candidate.get(key) is not True]
        item = {"id": identifier, "lane": lane, "missing": missing,
                "status": "NEEDS_EVIDENCE" if missing else "REVIEW_READY",
                "verified_revenue": None, "execution_authorized": False}
        if identifier in items and items[identifier] != item:
            raise ValueError("conflicting candidate identifiers")
        items[identifier] = item
    receipt = {"schema": "sleepwealth-commercial-review-v1",
               "items": sorted(items.values(), key=lambda item: (bool(item["missing"]), item["id"])),
               "execution_authorized": False, "revenue_verified": False}
    receipt["fingerprint"] = hashlib.sha256(json.dumps(receipt, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    return receipt
