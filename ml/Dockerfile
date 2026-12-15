FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/app/.cache/huggingface \
    PORT=8000

WORKDIR /app

RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser

COPY ml/requirements.txt /app/ml/requirements.txt

# Install CPU-only PyTorch first so Linux builds do not pull multi-GB CUDA wheels.
RUN pip install --upgrade pip && \
    pip install --index-url https://download.pytorch.org/whl/cpu torch && \
    pip install -r /app/ml/requirements.txt && \
    mkdir -p /app/.cache/huggingface && \
    python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('all-MiniLM-L6-v2')"

COPY shared/skills_taxonomy.json /app/shared/skills_taxonomy.json
COPY ml/app /app/ml/app

RUN chown -R appuser:appgroup /app

USER appuser
WORKDIR /app/ml

EXPOSE 8000

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
