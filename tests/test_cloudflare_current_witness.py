import importlib.util
import json
import subprocess
import tempfile
import unittest
from unittest.mock import Mock
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("witness", ROOT / "scripts" / "verify_cloudflare_current_witness.py")
W = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(W)
SOURCE = "b4cc6414fee47049796217b10f28197fbac1acdd"
RECEIPT = ROOT / "docs/evidence" / ("sleepwealth-cloudflare-welcome-" + SOURCE + ".json")


class PublicWitnessTests(unittest.TestCase):
    def test_current_recorded_provider_receipt_is_bound(self):
        r = W.load_current_receipt(ROOT, SOURCE)
        self.assertEqual(r["provider_evidence"]["version_id"], r["provider_evidence"]["build_log_version_id"])
        self.assertFalse(r["http_verified"])
        self.assertTrue(all(r[k] is False for k in W.FALSE_KEYS))

    def test_missing_stale_or_mismatched_provider_receipt_fails(self):
        with tempfile.TemporaryDirectory() as raw:
            root = Path(raw)
            path = root / "docs/evidence" / RECEIPT.name
            path.parent.mkdir(parents=True)
            with self.assertRaisesRegex(ValueError, "matching_provider_receipt_missing"):
                W.load_current_receipt(root, SOURCE)
            receipt = json.loads(RECEIPT.read_text())
            for mutation in ("source", "version", "build", "percent"):
                r = json.loads(json.dumps(receipt))
                if mutation == "source":
                    r["source_sha"] = "0" * 40
                if mutation == "version":
                    r["provider_evidence"]["build_log_version_id"] = "00000000-0000-0000-0000-000000000001"
                if mutation == "build":
                    r["provider_evidence"]["build_outcome"] = "failure"
                if mutation == "percent":
                    r["provider_evidence"]["active_version_percent"] = 50
                path.write_text(json.dumps(r))
                with self.assertRaises(ValueError):
                    W.load_current_receipt(root, SOURCE)
            with self.assertRaisesRegex(ValueError, "matching_provider_receipt_missing"):
                W.load_current_receipt(root, "b" * 40)

    def test_wrong_worker_invalid_and_future_provider_timestamps_fail(self):
        with tempfile.TemporaryDirectory() as raw:
            root = Path(raw)
            path = root / "docs/evidence" / RECEIPT.name
            path.parent.mkdir(parents=True)
            for field, value in (
                ("worker", "unrelated-worker"),
                ("observed_at_utc", "not-a-date"),
                ("observed_at_utc", "2026-11-31T00:00:00Z"),
                ("observed_at_utc", "2026-12-26T06:33:07+00:00"),
                ("observed_at_utc", "2026-12-26T06:33:07"),
                ("observed_at_utc", None),
                ("observed_at_utc", "2099-01-01T00:00:00Z"),
                ("deployment_created_utc", "2099-01-01T00:00:00Z"),
                ("deployment_created_utc", "2026-12-25T05:42:00.17148+01:00"),
                ("deployment_created_utc", "2026-12-26T06:33:08Z"),
            ):
                with self.subTest(field=field, value=value):
                    receipt = json.loads(RECEIPT.read_text())
                    receipt["provider_evidence"][field] = value
                    path.write_text(json.dumps(receipt))
                    with self.assertRaises(ValueError):
                        W.load_current_receipt(root, SOURCE)
            receipt = json.loads(RECEIPT.read_text())
            receipt["provider_evidence"]["deployment_created_utc"] = receipt["provider_evidence"]["observed_at_utc"]
            path.write_text(json.dumps(receipt))
            self.assertEqual(W.load_current_receipt(root, SOURCE), receipt)

    def test_native_main_changes_fail_closed_before_and_after_http(self):
        other = "b" * 40
        fetch = Mock(side_effect=lambda path: (
            ('Welcome to Sleep Wealth <a href="/lab">lab</a>', {"Content-Security-Policy": "default-src 'none'"})
            if path == "/" else ("Full lab is not connected", {}) if path == "/lab" else
            (json.dumps({"source_sha": SOURCE, "scope": "welcome-only", **{k: False for k in W.FALSE_KEYS}}), {})
        ))
        with self.assertRaisesRegex(ValueError, "witness_main_changed_before_probe"):
            W.verify_stable_public(ROOT, SOURCE, SOURCE, read_main=Mock(return_value=other), fetch=fetch)
        fetch.assert_not_called()
        with self.assertRaisesRegex(ValueError, "witness_main_changed_during_probe"):
            W.verify_stable_public(ROOT, SOURCE, SOURCE, read_main=Mock(side_effect=[SOURCE, other]), fetch=fetch)
        self.assertEqual(fetch.call_count, 3)
        reader = Mock(side_effect=[SOURCE, subprocess.CalledProcessError(2, "git ls-remote")])
        with self.assertRaises(subprocess.CalledProcessError):
            W.verify_stable_public(ROOT, SOURCE, SOURCE, read_main=reader, fetch=fetch)
        self.assertEqual(reader.call_count, 2)
        reader = Mock(return_value=SOURCE)
        self.assertEqual(W.verify_stable_public(ROOT, SOURCE, SOURCE, read_main=reader, fetch=fetch)["source_sha"], SOURCE)
        self.assertEqual(reader.call_count, 2)

    def test_actual_git_first_parent_selects_build_trigger_not_new_receipt(self):
        with tempfile.TemporaryDirectory() as raw:
            root = Path(raw)
            def git(*args):
                return subprocess.check_output(["git", "-C", raw, *args], text=True).strip()
            git("init", "-q")
            git("config", "user.name", "Synthetic tester")
            git("config", "user.email", "tester@example.invalid")
            def commit(name, content):
                p = root / name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(content)
                git("add", name)
                git("-c", "commit.gpgsign=false", "commit", "-qm", name)
                return git("rev-parse", "HEAD")
            source = commit("cloudflare/worker.mjs", "initial")
            docs = commit("docs/evidence/new-receipt.json", "recorded")
            self.assertEqual(W.expected_build_source(root, docs), source)
            historical_location = commit("cloudflare/deployment-receipt.json", "still triggers")
            self.assertEqual(W.expected_build_source(root, historical_location), historical_location)
            new_source = commit("cloudflare/worker.mjs", "new")
            workflow = commit(".github/workflows/cloudflare-public-witness.yml", "test")
            self.assertEqual(W.expected_build_source(root, workflow), new_source)
            source_generator = commit("scripts/generate_public_review_demo.py", "new generator")
            self.assertEqual(W.expected_build_source(root, source_generator), source_generator)
            base_branch = git("branch", "--show-current")
            git("checkout", "-qb", "synthetic-branch")
            commit("cloudflare/worker.mjs", "merged change")
            git("checkout", "-q", base_branch)
            git("-c", "commit.gpgsign=false", "merge", "--no-ff", "-qm", "merge-source", "synthetic-branch")
            merge = git("rev-parse", "HEAD")
            self.assertEqual(W.expected_build_source(root, merge), merge)
            docs_after = commit("docs/evidence/after-merge.json", "recorded")
            self.assertEqual(W.expected_build_source(root, docs_after), merge)
            git("branch", "-M", "main")
            git("remote", "add", "origin", raw)
            self.assertEqual(W.read_remote_main(root), docs_after)

    def test_stale_push_or_non_main_dispatch_never_claims_current_witness(self):
        sha, other = "a" * 40, "b" * 40
        W.require_fresh_run("push", "refs/heads/main", sha, sha, sha)
        W.require_fresh_run("pull_request", "refs/pull/1/merge", other, other, sha)
        with self.assertRaisesRegex(ValueError, "witness_run_superseded"):
            W.require_fresh_run("push", "refs/heads/main", sha, sha, other)
        with self.assertRaisesRegex(ValueError, "witness_run_superseded"):
            W.require_fresh_run("workflow_dispatch", "refs/heads/topic", sha, sha, sha)
        with self.assertRaisesRegex(ValueError, "witness_checkout_mismatch"):
            W.require_fresh_run("pull_request", "refs/pull/1/merge", sha, other, sha)

    def test_public_witness_exact_sha_scope_and_csp(self):
        def fetch(path, source=SOURCE, flag=False):
            if path == "/":
                return 'Welcome to Sleep Wealth <a href="/lab">lab</a>', {"Content-Security-Policy": "default-src 'none'"}
            if path == "/lab":
                return "Full lab is not connected", {}
            return json.dumps({"source_sha": source, "scope": "welcome-only", **{k: flag for k in W.FALSE_KEYS}}), {}
        self.assertEqual(W.verify_public(SOURCE, fetch)["source_sha"], SOURCE)
        with self.assertRaisesRegex(ValueError, "serving_source_mismatch"):
            W.verify_public(SOURCE, lambda p: fetch(p, "0" * 40))
        with self.assertRaisesRegex(ValueError, "health_scope_mismatch"):
            W.verify_public(SOURCE, lambda p: fetch(p, flag=True))
        with self.assertRaisesRegex(ValueError, "welcome_csp_mismatch"):
            W.verify_public(SOURCE, lambda p: (fetch(p)[0], {}))


if __name__ == "__main__":
    unittest.main()
