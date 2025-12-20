# my_backend/api/apps.py
from django.apps import AppConfig

class ApiConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'api'

    def ready(self):
        # import signal handlers so they are registered
        try:
            import api.signals  # noqa: F401
        except Exception:
            # avoid crashing startup if signals fail to import
            import logging
            logging.exception("Failed to import api.signals")
