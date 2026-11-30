"""Export a deliberately fictional educational receipt from the existing review engine."""
import argparse
import json
from pathlib import Path

from race.commercial_review_queue import build_review_queue

CANDIDATES = [
    {"id": "demo-digital-resource", "lane": "digital_resource", "rights_confirmed": True,
     "quality_checked": True, "delivery_ready": True},
    {"id": "demo-software", "lane": "software", "rights_confirmed": True,
     "quality_checked": False, "delivery_ready": True},
    {"id": "demo-service", "lane": "service", "rights_confirmed": False,
     "quality_checked": True, "delivery_ready": False},
]

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    target = Path(__file__).resolve().parents[1] / "cloudflare" / "public-review-demo.mjs"
    payload = json.dumps(build_review_queue(CANDIDATES), sort_keys=True, separators=(",", ":"))
    expected = "export default " + payload + ";\n"
    if args.check:
        if target.read_text(encoding="utf-8") != expected:
            raise SystemExit("Review demo differs from the existing Python engine output")
    else:
        target.write_text(expected, encoding="utf-8")

if __name__ == "__main__":
    main()
