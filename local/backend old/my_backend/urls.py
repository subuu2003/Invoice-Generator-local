from django.contrib import admin
from django.urls import path, include

# JWT token views (you already had these)
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

# Add these imports for serving media in DEBUG
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),  # This includes all your API endpoints under /api/

    # JWT token endpoints (keep if you want /api/token/ etc.)
    path('api/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path("api/payments/", include("payments.urls")),

]

# Serve media files during development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
else:
    # In production, also serve media files through Django
    # (Note: for better performance, serve media files through nginx/web server instead)
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)