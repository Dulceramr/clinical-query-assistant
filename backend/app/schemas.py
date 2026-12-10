"""Shape of the JSON the API returns. FastAPI also uses these for the /docs page."""
from pydantic import BaseModel, Field


class IssueOut(BaseModel):
    rule: str
    severity: str       # "critical" | "warning"
    category: str       # "missing_data" | "invalid_data"
    message: str
    field: str | None = None    # CSV column, e.g. "heart_rate"
    label: str | None = None    # readable name, e.g. "Heart rate"
    value: str | None = Field(default=None, max_length=200)  # e.g. "180 bpm"; None if missing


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


class VitalRangeIn(BaseModel):
    """A custom range sent by the user. Infinity and NaN are not allowed."""
    critical_min: float = Field(allow_inf_nan=False)
    normal_min: float = Field(allow_inf_nan=False)
    normal_max: float = Field(allow_inf_nan=False)
    critical_max: float = Field(allow_inf_nan=False)


class VitalRangeOut(VitalRangeIn):
    field: str
    label: str
    unit: str


class DemoRequest(BaseModel):
    vital_ranges: dict[str, VitalRangeIn] | None = None


class ValidationResponse(BaseModel):
    summary: SummaryOut
    patients: list[PatientOut]
    vital_ranges: list[VitalRangeOut]   # the ranges that were used
    custom_ranges: bool                 # True if the user changed any range


class DraftQueriesRequest(BaseModel):
    patients: list[PatientOut] = Field(max_length=5000)
    provider: str | None = None   # must be one of GET /api/ai/providers; default if empty


class DraftedQuery(BaseModel):
    row: int
    patient_id: str
    query: str


class DraftQueriesResponse(BaseModel):
    summary: str
    queries: list[DraftedQuery]
    provider: str
    model: str


class AIProviderOut(BaseModel):
    id: str
    label: str
    model: str


class AIProvidersResponse(BaseModel):
    default: str | None
    providers: list[AIProviderOut]
