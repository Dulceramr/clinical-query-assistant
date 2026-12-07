"""Shape of the JSON the API returns. FastAPI also uses these for the /docs page."""
from pydantic import BaseModel, Field


class IssueOut(BaseModel):
    rule: str
    severity: str       # "critical" | "warning"
    category: str       # "missing_data" | "invalid_data"
    message: str


class PatientOut(BaseModel):
    row: int
    patient_id: str
    status: str         # "clean" | "warning" | "critical"
    has_missing_data: bool
    has_errors: bool
    needs_review: bool
    issues: list[IssueOut]


class SummaryOut(BaseModel):
    """Counts for the dashboard header and the filter buttons."""
    total: int
    clean: int
    warning: int
    critical: int
    missing_data: int
    errors: int
    needs_review: int


class ValidationResponse(BaseModel):
    summary: SummaryOut
    patients: list[PatientOut]


class DraftQueriesRequest(BaseModel):
    patients: list[PatientOut] = Field(max_length=5000)


class DraftedQuery(BaseModel):
    row: int
    patient_id: str
    query: str


class DraftQueriesResponse(BaseModel):
    summary: str
    queries: list[DraftedQuery]
    model: str
