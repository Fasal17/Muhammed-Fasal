import json
from pathlib import Path
from django.core.management.base import BaseCommand
from center.models import Check


class Command(BaseCommand):
    def add_arguments(self, parser):
        parser.add_argument("report")

    def handle(self, report, **kwargs):
        r = json.loads(Path(report).read_text())
        assert r["categories"]["performance"]["score"] is not None
        Check.objects.create(
            kind="Lab",
            data={
                "date": r["fetchTime"],
                "profile": r["configSettings"]["formFactor"],
                "throttling": r["configSettings"]["throttlingMethod"],
                "scores": {k: v["score"] for k, v in r["categories"].items()},
                "metrics": {
                    k: r["audits"][k].get("numericValue")
                    for k in [
                        "largest-contentful-paint",
                        "cumulative-layout-shift",
                        "total-blocking-time",
                    ]
                },
            },
        )
