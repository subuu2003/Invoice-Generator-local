# my_backend/Dockerfile
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# System deps needed for psycopg2, pillow etc.
RUN apt-get update && apt-get install -y build-essential libpq-dev gcc \
    && rm -rf /var/lib/apt/lists/*

# Copy only requirements first for better caching
COPY requirements.txt /app/requirements.txt
RUN pip install --upgrade pip
RUN pip install -r /app/requirements.txt

# Copy the rest of the backend code
COPY . /app

# Collect static files (may fail if settings not configured; it's ok)
ENV DJANGO_SETTINGS_MODULE=my_backend.settings_prod
RUN python manage.py collectstatic --noinput || true

CMD ["gunicorn", "my_backend.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3"]
