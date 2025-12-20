# api/middleware.py
import threading

_user = threading.local()

class ThreadLocalUserMiddleware:
    """
    Middleware that stores request and user in thread-local storage.
    Use with caution: signals can read the actor via get_current_user().
    Add 'api.middleware.ThreadLocalUserMiddleware' to MIDDLEWARE after AuthenticationMiddleware.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        _user.value = getattr(request, "user", None)
        _user.request = request
        try:
            return self.get_response(request)
        finally:
            # cleanup to avoid leaking data between requests
            _user.value = None
            _user.request = None

def get_current_user():
    return getattr(_user, "value", None)

def get_current_request():
    return getattr(_user, "request", None)
