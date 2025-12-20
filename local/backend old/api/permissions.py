# api/permissions.py
from rest_framework import permissions

class IsOwner(permissions.BasePermission):
    """
    Allows access only to object owners (objects with a `user` FK).
    """
    def has_object_permission(self, request, view, obj):
        # If object has a user attribute, require it to match request.user
        user = getattr(obj, "user", None)
        return user is not None and user == request.user
