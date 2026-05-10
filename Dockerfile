FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY src/ ./src/
COPY scripts/ ./scripts/

ENV SENTINEL_BACKEND=auto
ENV OLLAMA_HOST=http://host.docker.internal:11434
ENV SENTINEL_API_KEY_HEADER=X-API-Key

EXPOSE 8000
CMD ["uvicorn", "src.sentinel_http_server:app", "--host", "0.0.0.0", "--port", "8000"]
