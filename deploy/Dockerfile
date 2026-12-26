FROM python:3.12-slim
WORKDIR /srv
COPY server/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --system --uid 10001 karals && mkdir /data && chown karals /data
COPY server/app app
COPY dist dist
USER karals
CMD ["uvicorn", "app.asgi:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
