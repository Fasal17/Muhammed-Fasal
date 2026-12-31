from django.db import models as m


class Revision(m.Model):
    key = m.CharField(max_length=140)
    revision = m.PositiveIntegerField()
    source = m.CharField(max_length=64)
    body = m.TextField()
    created = m.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            m.UniqueConstraint(fields=["key", "revision"], name="single_revision")
        ]


class Inquiry(m.Model):
    email = m.EmailField()
    message = m.TextField()
    tag = m.CharField(max_length=40, default="Unread")
    created = m.DateTimeField(auto_now_add=True)


class Audit(m.Model):
    actor = m.CharField(max_length=32, default="Owner")
    action = m.CharField(max_length=180)
    outcome = m.CharField(max_length=32, default="OK")
    created = m.DateTimeField(auto_now_add=True)


class Counter(m.Model):
    key = m.CharField(max_length=150, unique=True)
    count = m.PositiveIntegerField(default=0)
    created = m.DateTimeField(auto_now_add=True)


class Metric(m.Model):
    day = m.DateField()
    event = m.CharField(max_length=64)
    value = m.PositiveIntegerField(default=0)
    count = m.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            m.UniqueConstraint(fields=["day", "event", "value"], name="daily_bucket")
        ]


class Job(m.Model):
    task = m.CharField(max_length=40)
    key = m.CharField(max_length=140)
    source = m.CharField(max_length=64)
    revision = m.PositiveIntegerField()
    excerpt = m.TextField(blank=True)
    status = m.CharField(max_length=40, default="Queued")
    tokens = m.PositiveIntegerField(default=0)
    created = m.DateTimeField(auto_now_add=True)


class Check(m.Model):
    kind = m.CharField(max_length=30)
    data = m.JSONField()
    created = m.DateTimeField(auto_now_add=True)
