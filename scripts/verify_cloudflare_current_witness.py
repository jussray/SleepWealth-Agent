"""Exact public SleepWealth witness; provider receipt is independently recorded evidence.

The old cloudflare/deployment-receipt.json remains historical and unchanged.
A new provider receipt lives outside the observed Workers Builds path filter.
The workflow verifies HTTP behavior, not a fresh Cloudflare management API read.
"""
import json
import os
import re
import subprocess
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin, urlsplit

WORKER = "sleepwealth-agent"
BASE = "https://sleepwealth-agent.mcgill-raylene.workers.dev"
UTC_STAMP = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,6})?Z")
BUILD_PATHS = ("cloudflare", "scripts/generate_public_review_demo.py",
               "race/commercial_review_queue.py")
BUILD_FILTERS = ("cloudflare/**", *BUILD_PATHS[1:])
SHA = re.compile(r"[0-9a-f]{40}")
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
FALSE_KEYS = ("full_lab_available", "supabase_connected", "live_execution",
              "real_money", "execution_authorized")


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def expected_build_source(root, main_sha):
    """Last first-parent main change in the independently observed build filters."""
    require(isinstance(main_sha, str) and SHA.fullmatch(main_sha), "invalid_main_sha")
    resolved = subprocess.check_output(
        ["git", "-C", str(root), "rev-parse", main_sha + "^{commit}"], text=True
    ).strip()
    require(resolved == main_sha, "main_sha_unresolved")
    expected = subprocess.check_output(
        ["git", "-C", str(root), "log", "--first-parent", "-1", "--format=%H",
         main_sha, "--", *BUILD_PATHS], text=True
    ).strip()
    require(SHA.fullmatch(expected), "build_source_unresolved")
    return expected


def unique_object(items):
    result = {}
    for key, value in items:
        require(key not in result, "duplicate_receipt_key")
        result[key] = value
    return result


def utc_timestamp(value):
    require(type(value) is str and UTC_STAMP.fullmatch(value), "invalid_provider_utc_timestamp")
    try:
        return datetime.fromisoformat(value[:-1] + "+00:00")
    except ValueError:
        raise ValueError("invalid_provider_utc_timestamp") from None


def load_current_receipt(root, sha):
    require(isinstance(sha, str) and SHA.fullmatch(sha), "invalid_expected_source")
    path = Path(root) / "docs" / "evidence" / ("sleepwealth-cloudflare-welcome-" + sha + ".json")
    require(path.is_file() and not path.is_symlink(), "matching_provider_receipt_missing")
    raw = path.read_bytes()
    require(0 < len(raw) <= 16384, "provider_receipt_invalid_size")
    receipt = json.loads(raw, object_pairs_hook=unique_object)
    require(type(receipt) is dict and receipt.get("schema") == "sleepwealth-cloudflare-current-witness-v1",
            "invalid_provider_receipt_schema")
    require(receipt.get("source_sha") == sha and receipt.get("public_url") == BASE
            and receipt.get("scope") == "welcome-only", "stale_or_mismatched_provider_receipt")
    require(receipt.get("provider_readback") is True, "provider_readback_missing")
    evidence = receipt.get("provider_evidence")
    require(type(evidence) is dict and evidence.get("build_commit_sha") == sha
            and evidence.get("worker") == WORKER
            and evidence.get("build_outcome") == "success"
            and evidence.get("build_path_filters") == list(BUILD_FILTERS)
            and evidence.get("active_version_percent") == 100
            and type(evidence.get("active_version_percent")) is int
            and UUID.fullmatch(evidence.get("build_uuid", ""))
            and UUID.fullmatch(evidence.get("deployment_id", ""))
            and UUID.fullmatch(evidence.get("version_id", ""))
            and evidence.get("build_log_version_id") == evidence.get("version_id"),
            "current_provider_version_evidence_missing")
    observed = utc_timestamp(evidence.get("observed_at_utc"))
    deployed = utc_timestamp(evidence.get("deployment_created_utc"))
    require(deployed <= observed <= datetime.now(timezone.utc), "provider_timestamp_order_invalid")
    require(all(receipt.get(key) is False for key in FALSE_KEYS), "receipt_scope_not_public_only")
    return receipt


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def get(path):
    opener = urllib.request.build_opener(NoRedirect())
    request = urllib.request.Request(BASE + path, headers={"User-Agent": "SleepWealth-Public-Witness/1.0"})
    try:
        with opener.open(request, timeout=15) as response:
            require(response.status == 200, "unexpected_http_status")
            require(response.geturl() == BASE + path, "unexpected_final_url")
            raw = response.read(262145)
            require(len(raw) <= 262144, "public_response_too_large")
            return raw.decode("utf-8"), response.headers
    except urllib.error.HTTPError as exc:
        target = urlsplit(urljoin(BASE + path, exc.headers.get("Location", "")))
        print(json.dumps({"classification": "UNVERIFIED", "path": path,
                          "http_status": exc.code, "target_host": target.hostname,
                          "access_login_hint": target.path.startswith("/cdn-cgi/access/")}), flush=True)
        raise


def verify_public(sha, fetch=get):
    welcome, headers = fetch("/")
    require("Welcome to Sleep Wealth" in welcome and 'href="/lab"' in welcome
            and "<form" not in welcome.lower() and "<script" not in welcome.lower(),
            "welcome_contract_mismatch")
    require("default-src 'none'" in headers.get("Content-Security-Policy", ""), "welcome_csp_mismatch")
    lab, _ = fetch("/lab")
    require("Full lab is not connected" in lab, "lab_scope_mismatch")
    health, _ = fetch("/health")
    health = json.loads(health, object_pairs_hook=unique_object)
    require(type(health) is dict and health.get("source_sha") == sha, "serving_source_mismatch")
    require(health.get("scope") == "welcome-only" and all(health.get(k) is False for k in FALSE_KEYS),
            "health_scope_mismatch")
    return health


def require_fresh_run(event, ref, run_sha, checked_out, current_main):
    require(event in ("push", "workflow_dispatch", "pull_request"), "unsupported_witness_event")
    require(SHA.fullmatch(run_sha or "") and run_sha == checked_out, "witness_checkout_mismatch")
    if event != "pull_request":
        require(ref == "refs/heads/main" and run_sha == current_main, "witness_run_superseded")


def read_remote_main(root):
    raw = subprocess.check_output(
        ["git", "-C", str(root), "ls-remote", "--exit-code", "origin", "refs/heads/main"],
        text=True, timeout=30
    ).strip()
    fields = raw.split("\t")
    require(len(fields) == 2 and fields[1] == "refs/heads/main" and SHA.fullmatch(fields[0]),
            "native_main_unresolved")
    return fields[0]


def verify_stable_public(root, current_main, sha, *, read_main=read_remote_main, fetch=get):
    require(read_main(root) == current_main, "witness_main_changed_before_probe")
    health = verify_public(sha, fetch)
    require(read_main(root) == current_main, "witness_main_changed_during_probe")
    return health


def main():
    root = Path.cwd()
    current_main = subprocess.check_output(
        ["git", "rev-parse", "refs/remotes/origin/main"], text=True
    ).strip()
    checked_out = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    require_fresh_run(os.environ.get("GITHUB_EVENT_NAME"), os.environ.get("GITHUB_REF"),
                      os.environ.get("GITHUB_SHA"), checked_out, current_main)
    sha = expected_build_source(root, current_main)
    receipt = load_current_receipt(root, sha)
    health = verify_stable_public(root, current_main, sha)
    print(json.dumps({"classification": "VERIFIED_PUBLIC_WITNESS",
                      "scope": "welcome-only", "observed_source_sha": health["source_sha"],
                      "public_url": BASE, "native_main_sha": current_main,
                      "workflow_checkout_sha": checked_out,
                      "native_main_rechecked_after_http": True,
                      "recorded_provider_version_id": receipt["provider_evidence"]["version_id"],
                      "provider_readback": "recorded_independent_observation",
                      "fresh_provider_management_api_read": False}, sort_keys=True))


if __name__ == "__main__":
    main()
