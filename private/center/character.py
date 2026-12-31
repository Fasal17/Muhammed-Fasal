"""Only dispatched inside dashboard's verified owner boundary."""

import json
from django.db import IntegrityError, transaction
from django.http import FileResponse, HttpResponse, JsonResponse
from django.shortcuts import render, redirect
from .character_config import (
    ROOT,
    GESTURES,
    SECTIONS,
    OPTIONS,
    LIMITS,
    LISTS,
    read_config,
    validate,
)
from .services import Audit, Revision, latest, fingerprint, pretty

KEY = "character-settings"
ASSETS = {"figure.js", "motion.js", "three.js", "mini-fasal.glb", "mini-fasal-low.glb"}


def studio(request, file):
    if file:
        if file not in ASSETS:
            return HttpResponse(status=404)
        return FileResponse(
            (ROOT / file).open("rb"),
            content_type="text/javascript"
            if file.endswith(".js")
            else "model/gltf-binary",
        )
    public = read_config()
    sha = fingerprint(public)
    current = latest(KEY)
    version = current.revision if current else 0
    draft = json.loads(current.body) if current else public
    stale = current and current.source != sha
    if request.method == "POST":
        p = request.POST
        if (
            p.get("sha") != sha
            or p.get("version") != str(version)
            or (stale and p.get("action") != "reset")
        ):
            return HttpResponse(
                "The source or draft changed. Reload before editing.", status=409
            )
        try:
            value = (
                public
                if p.get("action") == "reset"
                else validate(json.loads(p.get("config", "")))
            )
            with transaction.atomic():
                Revision.objects.create(
                    key=KEY, revision=version + 1, source=sha, body=pretty(value)
                )
                Audit.objects.create(action="Draft Mini Fasal")
        except (ValueError, RecursionError):
            return HttpResponse("Invalid character settings or dialogue.", status=400)
        except IntegrityError:
            return HttpResponse("Draft changed. Reload before editing.", status=409)
        return redirect("/Character/")
    name = request.GET.get("export")
    if name in ("settings", "thoughts"):
        return JsonResponse(
            draft[name],
            json_dumps_params={"ensure_ascii": False, "indent": 2},
            headers={"Content-Disposition": f'attachment; filename="{name}.json"'},
        )
    return render(
        request,
        "character.html",
        dict(
            sha=sha,
            version=version,
            stale=stale,
            data=dict(
                config=public if stale else draft,
                options=OPTIONS,
                limits=LIMITS,
                lists=LISTS,
                gestures=GESTURES,
                sections=SECTIONS,
            ),
        ),
    )
