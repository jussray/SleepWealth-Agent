from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]


def test_legacy_vercel_jobs_are_explicit_opt_in():
    for name in ("vercel-runtime-bundle", "vercel-production-deploy", "vercel-deployed-runtime"):
        workflow = (ROOT / ".github/workflows" / f"{name}.yml").read_text()
        guards = [line for line in workflow.splitlines() if line.startswith("    if:")]
        assert len(guards) == 1
        assert "&& vars.SLEEPWEALTH_LEGACY_VERCEL_ENABLED == 'true'" in guards[0]


def test_public_receipt_never_claims_full_runtime_or_http_proof():
    receipt = json.loads((ROOT / "cloudflare/deployment-receipt.json").read_text())
    assert receipt["scope"] == "welcome-only"
    assert receipt["provider_readback"] is True
    for key in ("http_verified", "full_lab_available", "supabase_connected", "live_execution", "real_money"):
        assert receipt[key] is False


def test_vercel_git_auto_deployments_are_disabled():
    config = json.loads((ROOT / "vercel.json").read_text())
    assert config["git"]["deploymentEnabled"] is False
