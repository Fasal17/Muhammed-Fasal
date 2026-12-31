import time
from django.db import close_old_connections
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from center.services import process
from center.monitor import poll_github
from center.models import Job, Counter, Metric, Audit, Check, Inquiry, Revision
from django.contrib.sessions.models import Session


class Command(BaseCommand):
    def add_arguments(self, parser):
        parser.add_argument(
            "--watch",
            action="store_true",
            help="Run continuously with a minute between batches",
        )

    def handle(self, **opts):
        while True:
            close_old_connections()
            self.run_batch()
            if not opts["watch"]:
                return
            time.sleep(60)

    def run_batch(self):
        now = timezone.now()
        Counter.objects.filter(created__lt=now - timedelta(days=2)).delete()
        Session.objects.filter(expire_date__lt=now).delete()
        Metric.objects.filter(day__lt=(now - timedelta(days=90)).date()).delete()
        for model in [Job, Audit, Check, Inquiry]:
            expired = model.objects.filter(created__lt=now - timedelta(days=90))
            if model == Inquiry:
                Revision.objects.filter(
                    key__in=[
                        "reply/" + str(k) for k in expired.values_list("id", flat=True)
                    ]
                ).delete()
            expired.delete()
        Job.objects.filter(
            status="Running", created__lt=now - timedelta(hours=1)
        ).update(status="Expired", excerpt="")
        poll_github()
        for j in Job.objects.filter(status="Queued").order_by("pk")[:5]:
            active = Job.objects.filter(pk=j.pk, status="Running")
            if not Job.objects.filter(pk=j.pk, status="Queued").update(
                status="Running"
            ):
                continue
            try:
                status = process(j)
            except Exception:
                status = "Provider error"
            active.update(status=status, excerpt="")
            Audit.objects.create(actor="Assistant", action=j.task, outcome=status)
