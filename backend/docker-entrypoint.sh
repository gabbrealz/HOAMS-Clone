#!/bin/sh
set -e

python manage.py migrate --noinput
python manage.py createcachetable
python manage.py ensure_admin

# One process with threads: Render's free tier has 512 MB, and a document being indexed holds
# a request thread open for minutes, which would starve a sync worker. --graceful-timeout lets
# an index run in flight finish when Render restarts the service.
exec gunicorn --bind 0.0.0.0:${PORT:-8000} \
    --worker-class gthread --workers 1 --threads 4 \
    --timeout 120 --graceful-timeout 300 \
    config.wsgi:application
