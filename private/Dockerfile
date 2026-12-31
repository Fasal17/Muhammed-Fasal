FROM python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8000
WORKDIR /app
COPY private/requirements.txt private/
RUN --mount=type=secret,id=build-ca,target=/run/secrets/build-ca \
    if [ -s /run/secrets/build-ca ]; then export PIP_CERT=/run/secrets/build-ca; fi; \
    pip install --no-cache-dir -r private/requirements.txt
COPY private/manage.py private/
COPY private/center/ private/center/
COPY qa/base.sha qa/
COPY content/ content/
COPY assets/ assets/
COPY game/ game/
COPY *.jpg favicon.svg ./
RUN chmod -R a+rX /app
USER 10001:10001
WORKDIR /app/private
CMD ["sh", "-c", "exec gunicorn center.wsgi:application --bind 0.0.0.0:$PORT --no-control-socket --timeout 90"]
