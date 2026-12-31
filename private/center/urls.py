from ipaddress import ip_address

from django.urls import path
from .character import studio
from .services import comparisons
from .monitor import alerts, poll_github
from django.http import FileResponse
from django.contrib.auth import authenticate, login, logout
from django_otp import login as otp_login
from django_otp.plugins.otp_totp.models import TOTPDevice
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_POST
from django.shortcuts import render, redirect
from django.http import HttpResponse, JsonResponse
from django.core.validators import validate_email
from django.core.exceptions import ValidationError
from django.db.models import Q
from django.utils.http import urlencode
from .services import (
    settings,
    os,
    timezone,
    timedelta,
    Audit,
    Check,
    Metric,
    Job,
    Inquiry,
    Revision,
    transaction,
    limit,
    collect,
    source,
    sources,
    latest,
    save,
    stats,
    pretty,
    media,
    enabled,
    fingerprint,
    TASKS,
    DEFAULTS,
)

pages = "Overview Edit Character Inbox AI Analytics Performance Deployment Media Appearance Activity Settings".split()


def client_address(request):
    peer = request.META.get("REMOTE_ADDR", "")
    # Compose binds Gunicorn exclusively to the local Caddy proxy. Caddy
    # replaces forwarded headers, so only a single, valid address is expected.
    if os.getenv("LOCAL_PROXY") == "1" and peer in {"127.0.0.1", "::1"}:
        try:
            return str(ip_address(request.META.get("HTTP_X_FORWARDED_FOR", "")))
        except ValueError:
            pass
    return peer


def configured(k):
    return os.getenv(k) == "1" and bool(settings.PUBLIC)


@csrf_exempt
@require_POST
def receive(r, kind):
    if (
        not settings.PUBLIC
        or r.headers.get("Origin") != settings.PUBLIC
        or r.COOKIES.get(settings.SESSION_COOKIE_NAME)
    ):
        return HttpResponse(status=403)
    ip = client_address(r)
    if not limit(kind + ip, 4 if kind == "contact" else 100):
        return HttpResponse(status=429)
    p = r.POST
    if kind == "contact" and configured("CONTACT"):
        email = p.get("email", "").strip()
        msg = p.get("message", "").strip()
        try:
            validate_email(email)
        except ValidationError:
            return HttpResponse(status=400)
        if p.get("company") or len(email) > 254 or not 5 <= len(msg) <= 3000:
            return HttpResponse(status=400)
        with transaction.atomic():
            Inquiry.objects.create(email=email, message=msg)
            if configured("ANALYTICS"):
                collect("submission")
    elif kind == "events" and configured("ANALYTICS"):
        event = p.get("event", "")
        allowed = {"quiz", "resume", "contact"} | {
            "project/" + k.split("/")[1] for k in sources() if k.startswith("projects/")
        }
        if event in allowed:
            collect(event)
        elif (
            event
            in {a + "/" + b for a in ["LCP", "INP", "CLS"] for b in ["small", "large"]}
            and p.get("value", "").isascii()
            and p["value"].isdigit()
            and len(p["value"]) <= 5
        ):
            collect(event, min(int(p["value"]), 60000))
        else:
            return HttpResponse(status=400)
    else:
        return HttpResponse(status=403)
    res = JsonResponse({"saved": True})
    res["Access-Control-Allow-Origin"] = settings.PUBLIC
    return res


def rejected(reason="Content locked", status=403):
    Audit.objects.create(action="Rejected proposal", outcome="Denied")
    return HttpResponse(reason, status=status)


@never_cache
def dashboard(r, page="Overview", file=None):
    if page not in pages:
        return HttpResponse(status=404)
    p = r.POST
    if not (
        r.user.is_authenticated
        and r.user.is_superuser
        and r.user.username == settings.OWNER
        and r.user.is_verified()
    ):
        if r.method != "POST":
            return render(r, "login.html", {})
        if "otp" not in p:
            return HttpResponse(status=403)
        if not limit("login" + client_address(r), 6, 300):
            return HttpResponse(status=429)
        user = authenticate(r, username=settings.OWNER, password=p.get("password", ""))
        if user and user.is_superuser:
            with transaction.atomic():
                device = (
                    TOTPDevice.objects.select_for_update()
                    .filter(user=user, confirmed=True)
                    .first()
                )
                if device and device.verify_token(p["otp"]):
                    login(r, user)
                    otp_login(r, device)
                    Audit.objects.create(action="Login")
                    return redirect("/")
        Audit.objects.create(actor="Unknown", action="Login", outcome="Denied")
        return render(r, "login.html", {"failed": True}, status=403)
    if page == "Character" and p.get("action") != "logout":
        return studio(r, file)
    key = p.get("key", r.GET.get("key", "profile"))
    if page == "Appearance":
        key = "appearance"
    obj = source(key)
    if obj is None:
        return HttpResponse(status=404)
    sha = fingerprint(obj)
    draft = latest(key)
    version = draft.revision if draft else 0
    if "asset" in r.GET:
        item = next(
            (i for i in media() if i["path"] == r.GET["asset"] and i["size"]), None
        )
        if not item:
            return HttpResponse(status=404)
        response = FileResponse(
            open(settings.BASE / item["path"], "rb"), as_attachment="download" in r.GET
        )
        response["Content-Security-Policy"] = "default-src 'none'; sandbox"
        return response
    if r.method == "POST" and p.get("action") != "search":
        if not limit("owner", 90):
            return HttpResponse(status=429)
        action = p.get("action")
        if action == "logout":
            logout(r)
            return redirect("/")
        if action == "refresh":
            if poll_github(force=True) == "Rate limited":
                return HttpResponse("Wait a minute before refreshing.", status=429)
            return redirect("/Deployment/")
        if action in ["archive", "tag"]:
            if not p.get("id", "").isdigit():
                return rejected()
            Inquiry.objects.filter(pk=p.get("id", "0")).update(
                tag="Archived" if action == "archive" else p.get("tag", "")[:40]
            )
            Audit.objects.create(action="Inbox tag")
            return redirect("/Inbox/")
        if action == "cancel":
            if not p.get("id", "").isdigit():
                return rejected()
            Job.objects.filter(
                pk=p.get("id", "0"), status__in=["Queued", "Running"]
            ).update(status="Cancelled", excerpt="")
            return redirect("/AI/")
        if p.get("sha") != sha or p.get("version") != str(version):
            return rejected("Source or draft changed. Reload before continuing.", 409)
        if action == "ask":
            task = p.get("task")
            if not enabled() or task not in TASKS or key == "appearance":
                return rejected("AI unavailable", 503)
            excerpt = ""
            if key.startswith("reply/"):
                if (
                    task != "Private reply"
                    or not p.get("redacted")
                    or not p.get("excerpt", "").strip()
                ):
                    return rejected()
                excerpt = p["excerpt"][:1500]
            elif task == "Private reply":
                return rejected()
            Job.objects.create(
                task=task, key=key, source=sha, revision=version, excerpt=excerpt
            )
            Audit.objects.create(action="Queued " + task)
            return redirect("/AI/?" + urlencode({"key": key}))
        if action == "discard":
            with transaction.atomic():
                current = (
                    Revision.objects.select_for_update()
                    .filter(key=key)
                    .order_by("-revision")
                    .first()
                )
                if current != draft:
                    return rejected("Reload", 409)
                Revision.objects.filter(key=key).delete()
                Audit.objects.create(action="Discard " + key)
        elif action in ["save", "restore", "defaults"]:
            body = p.get("body", "")
            if key == "appearance":
                body = pretty(
                    DEFAULTS
                    if action == "defaults"
                    else {
                        "density": "Dense" if p.get("dense") else "Sparse",
                        **{k: bool(p.get(k)) for k in ["motion", "contrast", "mascot"]},
                    }
                )
            elif action == "defaults":
                return rejected()
            if action == "restore":
                if not p.get("old", "").isdigit():
                    return rejected()
                old = Revision.objects.filter(key=key, pk=p.get("old")).first()
                if not old or old.source != sha:
                    return rejected("Stale", 409)
                body = old.body
            if not save(key, version, sha, body):
                return rejected("Conflict or invalid draft", 409)
        else:
            return rejected()
        return redirect(
            "/Appearance/"
            if key == "appearance"
            else "/Edit/?" + urlencode({"key": key})
        )
    stale = draft and draft.source != sha
    if "export" in r.GET:
        if stale or not draft:
            return rejected("Stale or absent draft", 409)
        return JsonResponse(
            {"source": key, "hash": sha, "proposal": draft.body},
            headers={"Content-Disposition": 'attachment; filename="proposal.json"'},
        )
    q = p.get("q", "")[:100]
    days = 30 if r.GET.get("days") == "30" else 7
    inbox = Inquiry.objects.filter(
        Q(message__icontains=q) | Q(tag__icontains=q) | Q(email__icontains=q)
    ).order_by("-pk")
    audit = Audit.objects.filter(
        Q(actor__icontains=q)
        | Q(action__icontains=q)
        | Q(outcome__icontains=q)
        | Q(created__icontains=q)
    ).order_by("-pk")
    checks = Check.objects.filter(kind="GitHub").order_by("-pk")
    last = checks.first()
    import json

    periods = stats(days)
    if page == "Inbox" and not q:
        inbox = (
            inbox.filter(tag="Archived")
            if "archive" in r.GET
            else inbox.exclude(tag="Archived")
        )
    context = dict(
        periods=periods,
        rows=comparisons(periods),
        page=page,
        pages=pages,
        records=[
            k for k, v in sources().items() if q.lower() in (k + pretty(v)).lower()
        ],
        key=key,
        sha=sha,
        version=version,
        original=pretty(obj),
        draft=draft,
        history=Revision.objects.filter(key=key).order_by("-revision"),
        stale=stale,
        unread=Inquiry.objects.filter(tag="Unread").count(),
        inbox=inbox[:100],
        audit=audit[:100],
        q=q,
        first=Metric.objects.order_by("day").first(),
        files=list(media()) if page in ["Media", "Performance"] else [],
        checks=checks[:5],
        last=last,
        alerts=alerts(last),
        expired=last and last.created < timezone.now() - timedelta(days=1),
        labs=Check.objects.filter(kind="Lab").order_by("-pk")[:6],
        ai=enabled(),
        tasks=TASKS,
        jobs=Job.objects.order_by("-pk")[:30],
        reply=key.startswith("reply/"),
        prefs=json.loads(draft.body) if key == "appearance" and draft else DEFAULTS,
        github=bool(os.getenv("GH_READ_TOKEN")),
        analytics=configured("ANALYTICS"),
        contact=configured("CONTACT"),
        budget=os.getenv("AI_DAILY_USD", "Disabled"),
    )
    return render(r, "panel.html", context)


urlpatterns = [
    path("receive/<str:kind>/", receive),
    path("", dashboard),
    path("Character/assets/<str:file>", dashboard, {"page": "Character"}),
    path("<str:page>/", dashboard),
]
