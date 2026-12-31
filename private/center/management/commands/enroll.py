from django.core.management.base import BaseCommand, CommandError
from django.conf import settings
from django.db import transaction
from django.contrib.auth import get_user_model
from django_otp.plugins.otp_totp.models import TOTPDevice
from getpass import getpass
import qrcode, sys


class Command(BaseCommand):
    @transaction.atomic
    def handle(self, **opts):
        if not sys.stdout.isatty():
            raise CommandError("Use a private terminal")
        user = get_user_model().objects.get(username=settings.OWNER, is_superuser=True)
        if user.totpdevice_set.exists():
            raise CommandError("Already enrolled")
        device = TOTPDevice(user=user, name="Command Center")
        qr = qrcode.QRCode()
        qr.add_data(device.config_url)
        qr.print_ascii(tty=True)
        if not device.verify_token(getpass("Authenticator code: ")):
            raise CommandError("Invalid code")
        device.save()
