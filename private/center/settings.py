import os
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
OWNER = os.getenv("OWNER", "owner")
PROD = os.getenv("PRODUCTION") == "1"
PUBLIC = os.getenv("PUBLIC_ORIGIN", "")
ALLOWED_HOSTS = (
    [os.environ["PRIVATE_HOST"]] if PROD else ["localhost", "127.0.0.1", "testserver"]
)
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ["PGDATABASE"],
        "OPTIONS": {"sslmode": "verify-full"},
    }
    if PROD
    else {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": os.getenv("MF_DB", BASE.parent / "center.sqlite3"),
    }
}
INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django_otp",
    "django_otp.plugins.otp_totp",
    "center",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django_otp.middleware.OTPMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "center.urls"
TEMPLATES = [
    {"BACKEND": "django.template.backends.django.DjangoTemplates", "APP_DIRS": True}
]
SESSION_COOKIE_AGE = 1800
SESSION_EXPIRE_AT_BROWSER_CLOSE = True
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = SECURE_SSL_REDIRECT = PROD
SESSION_COOKIE_SAMESITE = CSRF_COOKIE_SAMESITE = "Strict"
SECURE_HSTS_SECONDS = 31536000 if PROD else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = PROD and os.getenv("HSTS_SUBDOMAINS") == "1"
SECURE_HSTS_PRELOAD = (
    SECURE_HSTS_INCLUDE_SUBDOMAINS and os.getenv("HSTS_PRELOAD") == "1"
)
SECURE_REFERRER_POLICY = "same-origin"
DATA_UPLOAD_MAX_MEMORY_SIZE = 120000
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True
TIME_ZONE = "UTC"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation." + name}
    for name in [
        "MinimumLengthValidator",
        "CommonPasswordValidator",
        "NumericPasswordValidator",
        "UserAttributeSimilarityValidator",
    ]
]
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"null": {"class": "logging.NullHandler"}},
    "loggers": {
        n: {"handlers": ["null"], "propagate": False}
        for n in ["django.request", "django.security", "httpx", "openai"]
    },
}
