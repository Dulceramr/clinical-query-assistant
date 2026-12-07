"""REST API for the Clinical Query Assistant.

Run locally:  uvicorn app.main:app --reload
Interactive docs: http://localhost:8000/docs
"""
import os
from dataclasses import asdict
from datetime import date
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

import anthropic

from app.ai_service import AIServiceError, draft_queries
from app.csv_loader import CSVFormatError, load_patients
from app.dataset import PatientResult, validate_dataset
from app.schemas import (
    DraftQueriesRequest, DraftQueriesResponse, PatientOut, SummaryOut, ValidationResponse,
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


def get_ai_client():
    """The Claude API client. Tests replace it with a fake one."""
    if not os.getenv("ANTHROPIC_API_KEY"):
        raise HTTPException(
            status_code=503,
            detail="AI features are not configured on this server (missing ANTHROPIC_API_KEY).",
        )
    return anthropic.Anthropic()


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/validate", response_model=ValidationResponse)
async def validate_file(file: UploadFile, today: date = Depends(get_today)):
    """Upload a CSV of patients and get every issue found."""
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(status_code=415, detail="Please upload a .csv file.")

    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"The file is too large. Maximum size: {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    return _validate_bytes(data, today)


@app.get("/api/demo", response_model=ValidationResponse)
def demo(today: date = Depends(get_today)):
    """Results for the built-in synthetic demo file, no upload needed."""
    return _validate_bytes(MOCK_CSV.read_bytes(), today)


@app.post("/api/draft-queries", response_model=DraftQueriesResponse)
def draft_queries_endpoint(body: DraftQueriesRequest, client=Depends(get_ai_client)):
    """Use AI to draft a data quality summary and one query per patient with issues."""
    patients = [p.model_dump() for p in body.patients]
    try:
        return draft_queries(client, patients)
    except AIServiceError as error:
        raise HTTPException(status_code=502, detail=str(error)) from None


def _validate_bytes(data: bytes, today: date) -> ValidationResponse:
    try:
        patients = load_patients(data)
    except CSVFormatError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None

    results = validate_dataset(patients, today=today)
    return ValidationResponse(
        summary=_summary(results),
        patients=[_patient_out(r) for r in results],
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
