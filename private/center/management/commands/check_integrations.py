"""Verify provider connectivity without submitting a model request."""

import os
from django.core.management.base import BaseCommand, CommandError
from center.monitor import poll_github
from center.services import enabled, provider_client


class Command(BaseCommand):
    def add_arguments(self, parser):
        parser.add_argument(
            "--provider", choices=["github", "ai", "all"], default="all"
        )

    def handle(self, provider, **options):
        failed = []
        if provider in ("all", "github"):
            result = poll_github(force=True)
            self.stdout.write("GitHub: " + result)
            if result != "Updated":
                failed.append("GitHub")
        if provider in ("all", "ai"):
            status = (
                "Disconnected"
                if not os.getenv("OPENAI_API_KEY")
                else "Missing or invalid model, rates or budget below one reservation"
            )
            if enabled():
                try:
                    with provider_client(10) as client:
                        client.models.retrieve(os.environ["AI_MODEL"])
                    status = "Model accessible"
                except Exception:
                    status = "Model lookup unavailable. Check model, key and network."
            self.stdout.write("AI: " + status)
            if status != "Model accessible":
                failed.append("AI")
        if failed:
            raise CommandError("Unverified: " + ", ".join(failed))
