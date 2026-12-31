"""Read-only provider checks. Never store raw provider errors or response bodies."""

from datetime import timedelta
import os
from urllib.error import HTTPError
from django.utils import timezone
from .models import Check
from .services import github, limit


def poll_github(force=False):
    if not os.getenv("GH_READ_TOKEN"):
        return "Disconnected"
    if not force:
        cutoff = timezone.now() - timedelta(minutes=15)
        if Check.objects.filter(
            kind="GitHub", created__gte=cutoff
        ).exists() or not limit("github-poll", 1, 900):
            return "Current"
    elif not limit("github-manual", 2):
        return "Rate limited"
    try:
        github()
        return "Updated"
    except HTTPError as exc:
        error = {
            401: "Authentication failed. Check token expiry.",
            403: "Access denied or rate limited. Check permissions and quota.",
            404: "Repository or resource unavailable. Check token scope.",
            429: "GitHub rate limit reached. Retry later.",
        }.get(exc.code, "GitHub returned an error. Retry later.")
    except (OSError, ValueError, KeyError, TypeError):
        error = "GitHub response unavailable. Check connectivity and retry."
    Check.objects.create(kind="GitHub", data={"error": error})
    return "Unavailable"


def alerts(record):
    if not record:
        return []
    data = record.data
    if data.get("error"):
        return [data["error"]]
    warnings = []
    runs = data.get("workflows", [])
    if runs and runs[0].get("conclusion") in (
        "failure",
        "timed_out",
        "cancelled",
        "action_required",
        "startup_failure",
    ):
        warnings.append("Latest main workflow needs attention.")
    deployments = data.get("deployments", [])
    if deployments and deployments[0]["state"] in ("error", "failure"):
        warnings.append("Latest Pages deployment failed.")
    if not any(d["state"] == "success" for d in deployments):
        warnings.append("No successful Pages release in the latest checks.")
    if data.get("commits_since_success"):
        warnings.append("Main has commits since the verified release.")
    return warnings
