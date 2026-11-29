import pytest

from race.commercial_review_queue import build_review_queue


def candidate(**changes):
    return {"id": "resource-1", "lane": "digital_resource", "rights_confirmed": True,
            "quality_checked": True, "delivery_ready": True, **changes}


def test_ready_items_are_review_only_and_deduplicated():
    item = candidate()
    result = build_review_queue([item, item])
    assert len(result["items"]) == 1
    assert result["items"][0]["status"] == "REVIEW_READY"
    assert result["execution_authorized"] is False
    assert result["revenue_verified"] is False
    assert result["items"][0]["verified_revenue"] is None
    assert result == build_review_queue([item])


def test_missing_evidence_blocks_readiness():
    result = build_review_queue([candidate(rights_confirmed=False, delivery_ready="true")])
    assert result["items"][0]["status"] == "NEEDS_EVIDENCE"
    assert result["items"][0]["missing"] == ["rights_confirmed", "delivery_ready"]


def test_unknown_lanes_and_conflicting_duplicates_fail_closed():
    with pytest.raises(ValueError):
        build_review_queue([candidate(lane="crypto")])
    with pytest.raises(ValueError):
        build_review_queue([candidate(), candidate(quality_checked=False)])
