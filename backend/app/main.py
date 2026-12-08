"""REST API for the Clinical Query Assistant.

Run locally:  uvicorn app.main:app --reload
Interactive docs: http://localhost:8000/docs
"""
import json
import logging
import os
from dataclasses import asdict
from datetime import date
from pathlib import Path

from fastapi import Depends, FastAPI, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import TypeAdapter, ValidationError

from app.ai_access import AccessDenied, AIAccessGuard
from app.ai_providers import (
    PROVIDERS, build_provider, configured_provider_ids, default_provider_id, model_for,
)
from app.ai_service import AIServiceError, draft_queries
from app.csv_loader import CSVFormatError, load_patients
from app.dataset import PatientResult, validate_dataset
from app.rules_config import DEFAULT_VITAL_RANGES, FIELD_LABELS, VITAL_UNITS, VitalRange
from app.schemas import (
    AIProviderOut, AIProvidersResponse, DemoRequest, DraftQueriesRequest, DraftQueriesResponse, PatientOut, SummaryOut,
    ValidationResponse, VitalRangeIn, VitalRangeOut,
)

MAX_UPLOAD_BYTES = 1 * 1024 * 1024   # 1 MB: thousands of patient rows
MOCK_CSV = Path(__file__).parent.parent / "data" / "mock_data.csv"

# Websites allowed to call this API from a browser (comma-separated).
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")

app = FastAPI(
    title="Clinical Query Assistant API",
    description="Validates synthetic clinical trial data and flags issues for CRAs.",
    version="0.1.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def get_today() -> date:
    """Tests replace this with a fixed date (dependency injection)."""
    return date.today()


def get_configured_providers() -> list[str]:
    """AI providers with an API key on this server. Tests replace this."""
    return configured_provider_ids()


def get_provider_factory():
    """Creates a real AI provider by id. Tests replace it with fake providers."""
    return build_provider


# One guard for the whole server, so the counters are shared by every request.
AI_GUARD = AIAccessGuard.from_env(os.environ)
# Shows "AI draft request" lines in the server logs (for example in Render), so you
# can see which access code was used.
logger = logging.getLogger("clinical_query_assistant")
logger.setLevel(logging.INFO)
if not logger.handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(logging.Formatter("%(levelname)s:     %(message)s"))
    logger.addHandler(_handler)


def get_ai_guard() -> AIAccessGuard:
    """Access codes and daily limits for AI. Tests replace it with a fresh guard."""
    return AI_GUARD


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/vital-ranges", response_model=list[VitalRangeOut])
def vital_ranges():
    """Default vital sign ranges (the starting point for customizing)."""
    return _ranges_out(DEFAULT_VITAL_RANGES)


@app.post("/api/validate", response_model=ValidationResponse)
async def validate_file(
    file: UploadFile,
    vital_ranges: str | None = Form(None, description="Optional custom ranges, as JSON"),
    today: date = Depends(get_today),
):
    """Upload a CSV of patients and get every issue found."""
    custom = _parse_ranges_json(vital_ranges)
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(status_code=415, detail="Please upload a .csv file.")

    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"The file is too large. Maximum size: {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    return _validate_bytes(data, today, custom)


@app.get("/api/demo", response_model=ValidationResponse)
def demo(today: date = Depends(get_today)):
    """Results for the built-in synthetic demo file, no upload needed."""
    return _validate_bytes(MOCK_CSV.read_bytes(), today, None)


@app.post("/api/demo", response_model=ValidationResponse)
def demo_with_ranges(body: DemoRequest, today: date = Depends(get_today)):
    """Demo file results with custom vital sign ranges."""
    return _validate_bytes(MOCK_CSV.read_bytes(), today, body.vital_ranges)


@app.get("/api/ai/providers", response_model=AIProvidersResponse)
def ai_providers(configured: list[str] = Depends(get_configured_providers)):
    """AI providers available on this server (only those with an API key)."""
    return AIProvidersResponse(
        default=default_provider_id(configured),
        providers=[AIProviderOut(id=pid, label=PROVIDERS[pid]["label"], model=model_for(pid))
                   for pid in configured],
    )


@app.post("/api/draft-queries", response_model=DraftQueriesResponse)
def draft_queries_endpoint(
    body: DraftQueriesRequest,
    configured: list[str] = Depends(get_configured_providers),
    make_provider=Depends(get_provider_factory),
    guard: AIAccessGuard = Depends(get_ai_guard),
    today: date = Depends(get_today),
    access_code: str | None = Header(default=None, alias="X-Access-Code", max_length=100),
):
    """Use AI to draft a data quality summary and one query per patient with issues.

    If the server has access codes (AI_ACCESS_CODES), send one in the X-Access-Code header.
    """
    if not configured:
        raise HTTPException(
            status_code=503,
            detail="AI features are not configured on this server "
                   "(set GEMINI_API_KEY or ANTHROPIC_API_KEY).",
        )
    # Only providers the server allows: the browser can never pick an arbitrary model.
    provider_id = body.provider or default_provider_id(configured)
    if provider_id not in configured:
        raise HTTPException(
            status_code=400,
            detail=f"AI provider '{body.provider}' is not available. "
                   f"Available: {', '.join(configured)}.",
        )

    patients = [p.model_dump() for p in body.patients]
    try:
        guard.check_code(access_code)
        # Clean data needs no AI call, so it does not use the quota.
        if any(p["issues"] for p in patients):
            guard.count(access_code, today)
            logger.info("AI draft request: provider=%s code=%s", provider_id, access_code or "-")
    except AccessDenied as denied:
        raise HTTPException(status_code=denied.status_code, detail=denied.message) from None

    try:
        return draft_queries(make_provider(provider_id), patients)
    except AIServiceError as error:
        raise HTTPException(status_code=502, detail=str(error)) from None


def _parse_ranges_json(raw: str | None) -> dict[str, VitalRangeIn] | None:
    """Custom ranges arrive as a JSON text field, because the file upload is a form."""
    if raw is None or raw.strip() == "":
        return None
    try:
        return TypeAdapter(dict[str, VitalRangeIn]).validate_python(json.loads(raw))
    except (json.JSONDecodeError, ValidationError):
        raise HTTPException(
            status_code=422,
            detail="vital_ranges has an invalid format. Expected JSON like "
                   '{"heart_rate": {"critical_min": 40, "normal_min": 60, '
                   '"normal_max": 100, "critical_max": 150}}.',
        ) from None


def _build_ranges(custom: dict[str, VitalRangeIn] | None) -> dict[str, VitalRange]:
    """Defaults, with the user's ranges on top. Clear errors for bad ranges."""
    ranges = dict(DEFAULT_VITAL_RANGES)
    for field, values in (custom or {}).items():
        if field not in DEFAULT_VITAL_RANGES:
            raise HTTPException(
                status_code=422,
                detail=f"Unknown vital sign: {field}. Allowed: {', '.join(DEFAULT_VITAL_RANGES)}.",
            )
        try:
            ranges[field] = VitalRange(**values.model_dump())
        except ValueError:
            raise HTTPException(
                status_code=422,
                detail=f"{FIELD_LABELS[field]}: values must be in order: critical min ≤ "
                       "normal min ≤ normal max ≤ critical max.",
            ) from None
    return ranges


def _ranges_out(ranges: dict[str, VitalRange]) -> list[VitalRangeOut]:
    return [
        VitalRangeOut(field=field, label=FIELD_LABELS[field], unit=VITAL_UNITS[field],
                      **asdict(vital_range))
        for field, vital_range in ranges.items()
    ]


def _validate_bytes(
    data: bytes, today: date, custom: dict[str, VitalRangeIn] | None,
) -> ValidationResponse:
    ranges = _build_ranges(custom)
    try:
        patients = load_patients(data)
    except CSVFormatError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None

    results = validate_dataset(patients, today=today, vital_ranges=ranges)
    return ValidationResponse(
        summary=_summary(results),
        patients=[_patient_out(r) for r in results],
        vital_ranges=_ranges_out(ranges),
        custom_ranges=ranges != DEFAULT_VITAL_RANGES,
    )


def _patient_out(result: PatientResult) -> PatientOut:
    return PatientOut(
        row=result.row,
        patient_id=result.patient_id,
        status=result.summary.status,
        has_missing_data=result.summary.has_missing_data,
        has_errors=result.summary.has_errors,
        needs_review=result.summary.needs_review,
        issues=[asdict(issue) for issue in result.issues],
    )


def _summary(results: list[PatientResult]) -> SummaryOut:
    summaries = [r.summary for r in results]
    return SummaryOut(
        total=len(results),
        clean=sum(s.status == "clean" for s in summaries),
        warning=sum(s.status == "warning" for s in summaries),
        critical=sum(s.status == "critical" for s in summaries),
        missing_data=sum(s.has_missing_data for s in summaries),
        errors=sum(s.has_errors for s in summaries),
        needs_review=sum(s.needs_review for s in summaries),
    )
