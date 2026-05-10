# ─── Dockerfile ────────────────────────────────────────────────────────────
FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy server files
COPY src/ ./src/
COPY scripts/ ./scripts/

# Default: auto mode (Ollama if available, Anthropic fallback)
ENV SENTINEL_BACKEND=auto
ENV OLLAMA_HOST=http://host.docker.internal:11434

# MCP servers communicate over stdio — no port needed
CMD ["python", "src/sentinel_ollama_server.py"]
