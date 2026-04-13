"""LogLens FastAPI application."""

import asyncio
import threading
import time
import uuid
from collections import Counter
from contextlib import asynccontextmanager
from typing import Any

import structlog
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_fastapi_instrumentator import Instrumentator
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

import prompts
from config import (
    ADMIN_API_KEY,
    ASK_TIMEOUT_SECONDS,
    CORS_ORIGINS,
    GROQ_API_KEY,
    MAX_LOG_LINES,
    MAX_LOG_SIZE_MB,
    RATE_LIMIT,
)
from observability.tracing import setup_observability
from pipeline.processor import LogProcessor
from report.formatter import ReportFormatter
from report.generator import ReportGenerator

logger = structlog.get_logger(__name__)

_metrics: dict[str, Any] = {
    "total_requests": 0,
    "total_processing_time_ms": 0.0,
    "format_distribution": Counter(),
}
_eval_jobs: dict[str, dict[str, Any]] = {}


def _err_payload(code: str, message: str) -> dict[str, Any]:
    return {
        "ok": False,
        "error": code,
        "message": message,
        "prompt_version": prompts.VERSION,
    }


@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_observability()
    if not GROQ_API_KEY:
        logger.warning(
            "groq_key_not_set",
            message="GROQ_API_KEY not configured. Report generation will use template fallback.",
            hint="Get a free key at console.groq.com",
        )
    if not ADMIN_API_KEY:
        logger.warning(
            "admin_key_not_set",
            message="ADMIN_API_KEY not set. Admin endpoints will return 403.",
        )
    logger.info("loglens_ready", prompt_version=prompts.VERSION)
    yield


app = FastAPI(
    title="LogLens",
    description="AI-powered log analysis and incident report generation",
    version="1.0.0",
    lifespan=lifespan,
)

Instrumentator().instrument(app).expose(app, endpoint="/metrics/prometheus", include_in_schema=False)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in CORS_ORIGINS if o.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


@app.middleware("http")
async def add_request_id(request: Request, call_next):
    request_id = str(uuid.uuid4())
    request.state.request_id = request_id
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    return response


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "groq_configured": bool(GROQ_API_KEY),
        "prompt_version": prompts.VERSION,
        "report_mode": "llm" if GROQ_API_KEY else "template",
    }


@app.post("/api/analyse")
@limiter.limit(RATE_LIMIT)
async def analyse_logs(
    request: Request,
    log_text: str | None = Form(None),
    log_file: UploadFile | None = File(None),
):
    if log_file is None and not log_text:
        raise HTTPException(
            status_code=422,
            detail=_err_payload(
                "no_input", "Provide log_text or log_file"
            ),
        )

    t_req = time.perf_counter()
    try:
        if log_file is not None:
            content_bytes = await log_file.read()
            if len(content_bytes) > MAX_LOG_SIZE_MB * 1024 * 1024:
                raise HTTPException(
                    status_code=413,
                    detail=_err_payload(
                        "file_too_large",
                        f"Max file size is {MAX_LOG_SIZE_MB}MB",
                    ),
                )
            text = content_bytes.decode("utf-8", errors="replace")
        else:
            text = log_text or ""

        line_count = text.count("\n")
        if line_count > MAX_LOG_LINES:
            raise HTTPException(
                status_code=422,
                detail=_err_payload(
                    "too_many_lines",
                    f"Max {MAX_LOG_LINES} lines. Got {line_count}.",
                ),
            )

        processor = LogProcessor()
        generator = ReportGenerator()
        formatter = ReportFormatter()

        try:
            result = await asyncio.wait_for(
                processor.aprocess(text),
                timeout=ASK_TIMEOUT_SECONDS,
            )
        except asyncio.TimeoutError:
            return JSONResponse(
                status_code=504,
                content=_err_payload(
                    "timeout",
                    f"Analysis timed out after {ASK_TIMEOUT_SECONDS}s. Try a smaller log file.",
                ),
            )

        report_markdown = generator.generate(result)
        report_json = formatter.to_json(report_markdown, result)
        report_json["prompt_version"] = prompts.VERSION

        elapsed = (time.perf_counter() - t_req) * 1000
        _metrics["total_requests"] += 1
        _metrics["total_processing_time_ms"] += elapsed
        _metrics["format_distribution"][result.log_source.value] += 1

        logger.info(
            "analysis_complete",
            log_source=result.log_source.value,
            total_lines=result.total_lines,
            anomaly_count=len(result.anomalies),
            cluster_count=len(result.error_clusters),
            severity=report_json["severity"],
        )

        return JSONResponse(content=report_json)

    except HTTPException as he:
        if isinstance(he.detail, dict):
            he.detail.setdefault("prompt_version", prompts.VERSION)
        raise
    except Exception:
        logger.exception("analysis_failed")
        return JSONResponse(
            status_code=500,
            content=_err_payload(
                "analysis_failed",
                "Log analysis failed. Check server logs for details.",
            ),
        )


@app.get("/api/formats")
async def supported_formats():
    return {
        "formats": ["nginx", "python", "docker", "kubernetes", "systemd"],
        "note": "Auto-detection tries all formats. Unknown formats use generic parser.",
    }


@app.get("/api/metrics")
async def metrics():
    n = max(_metrics["total_requests"], 1)
    return {
        "total_requests": _metrics["total_requests"],
        "avg_processing_time_ms": _metrics["total_processing_time_ms"] / n,
        "format_distribution": dict(_metrics["format_distribution"]),
        "prompt_version": prompts.VERSION,
    }


def _require_admin(request: Request) -> None:
    admin_key = request.headers.get("X-Admin-Key")
    if not ADMIN_API_KEY or admin_key != ADMIN_API_KEY:
        raise HTTPException(status_code=403, detail="Invalid admin key")


@app.post("/api/admin/run-evals")
async def run_evals(request: Request):
    _require_admin(request)
    job_id = str(uuid.uuid4())
    _eval_jobs[job_id] = {"status": "running", "result": None}

    def _run() -> None:
        try:
            from evals.eval_pipeline import run_eval_sync

            _eval_jobs[job_id]["result"] = run_eval_sync()
            _eval_jobs[job_id]["status"] = "done"
        except Exception as e:
            logger.exception("eval_job_failed", job_id=job_id)
            _eval_jobs[job_id]["status"] = "failed"
            _eval_jobs[job_id]["result"] = {"error": str(e)}

    threading.Thread(target=_run, daemon=True).start()
    return {"job_id": job_id, "status": "started", "prompt_version": prompts.VERSION}


@app.get("/api/admin/eval-results/{job_id}")
async def get_eval_results(job_id: str, request: Request):
    _require_admin(request)
    job = _eval_jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Unknown job_id")
    return {
        "job_id": job_id,
        "status": job["status"],
        "result": job["result"],
        "prompt_version": prompts.VERSION,
    }
