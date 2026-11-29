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


def test_public_witness_identifies_its_http_client():
    import ast
    import textwrap
    import urllib.request
    from unittest.mock import MagicMock, patch

    workflow = (ROOT / ".github/workflows/cloudflare-public-witness.yml").read_text()
    script = textwrap.dedent(workflow.split("python - <<'PY'\n", 1)[1].split("\n          PY", 1)[0])
    tree = ast.parse(script)
    get = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "get")
    base = "https://sleepwealth-agent.mcgill-raylene.workers.dev"
    namespace = {"urllib": urllib, "base": base}
    exec(compile(ast.Module(body=[get], type_ignores=[]), "<witness>", "exec"), namespace)
    with patch("urllib.request.build_opener") as build_opener:
        urlopen = build_opener.return_value.open
        response = MagicMock()
        response.status = 200
        response.read.return_value = b"ok"
        urlopen.return_value.__enter__.return_value = response
        for path in ("/", "/lab", "/health"):
            response.geturl.return_value = base + path
            namespace["get"](path)
            request = urlopen.call_args.args[0]
            assert isinstance(request, urllib.request.Request)
            assert request.get_header("User-agent") == "SleepWealth-Public-Witness/1.0"
            assert request.full_url == base + path
            assert urlopen.call_args.kwargs == {"timeout": 15}
            handler = build_opener.call_args.args[0]
            assert handler.redirect_request(request, None, 302, "Found", {}, base + "/welcome") is None
