cat > my_backend/settings_prod.py <<'PY'
# Production settings for my_backend (kept simple — reads env but falls back to base settings)
from .settings import *   # import base settings
import os
from datetime import timedelta

# Secret & debug via env
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", SECRET_KEY)
DEBUG = os.getenv("DJANGO_DEBUG", "False").lower() in ("1","true","yes")

# Allowed hosts: comma-separated env or fallback to current ALLOWED_HOSTS
if os.getenv("DJANGO_ALLOWED_HOSTS"):
    ALLOWED_HOSTS = [h.strip() for h in os.getenv("DJANGO_ALLOWED_HOSTS").split(",") if h.strip()]

# Database from env (compose sets these); fallback to defaults in settings.py
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("POSTGRES_DB", DATABASES["default"]["NAME"]),
        "USER": os.getenv("POSTGRES_USER", DATABASES["default"]["USER"]),
        "PASSWORD": os.getenv("POSTGRES_PASSWORD", DATABASES["default"]["PASSWORD"]),
        "HOST": os.getenv("POSTGRES_HOST", "db"),
        "PORT": os.getenv("POSTGRES_PORT", "5432"),
    }
}

# Static files (collectstatic target)
STATIC_ROOT = BASE_DIR / "staticfiles"
STATIC_URL = "/static/"

# WhiteNoise for static files (ensure package in requirements)
MIDDLEWARE = ["corsheaders.middleware.CorsMiddleware",
              "django.middleware.security.SecurityMiddleware",
              "whitenoise.middleware.WhiteNoiseMiddleware"] + [m for m in MIDDLEWARE if m not in (
                  "corsheaders.middleware.CorsMiddleware",
                  "django.middleware.security.SecurityMiddleware",
                  "whitenoise.middleware.WhiteNoiseMiddleware")]

# CORS override via env
if os.getenv("CORS_ALLOWED_ORIGINS"):
    CORS_ALLOWED_ORIGINS = [x.strip() for x in os.getenv("CORS_ALLOWED_ORIGINS").split(",") if x.strip()]

# JWT lifetimes (optional)
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(seconds=int(os.getenv("SIMPLE_JWT_ACCESS_TOKEN_LIFETIME", "3600"))),
    "REFRESH_TOKEN_LIFETIME": timedelta(seconds=int(os.getenv("SIMPLE_JWT_REFRESH_TOKEN_LIFETIME", "86400"))),
}

# Security (only when not DEBUG)
if not DEBUG:
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = int(os.getenv("SECURE_HSTS_SECONDS", "3600"))
    SECURE_SSL_REDIRECT = os.getenv("SECURE_SSL_REDIRECT", "False").lower() in ("1","true","yes")
PY
