"""Drafts data clarification queries with AI. Works with any provider in ai_providers.py.

Cost controls:
- Patients without issues are never sent; if nobody has issues, no call is made.
- At most MAX_PATIENTS_FOR_AI patients per request.
Only synthetic data should be sent: requests go to an external AI provider.
"""
MAX_PATIENTS_FOR_AI = 30

SYSTEM_PROMPT = """You assist a Clinical Research Associate (CRA) who reviews clinical trial data.
You receive validation issues that a rules engine found in data from one site.

Write:
1. "summary": 2-3 sentences on the overall data quality (how many patients have issues and the main problem types).
2. "queries": one data clarification query per patient with issues, combining all of that patient's issues.

Rules for queries, following Good Clinical Practice:
- Be neutral and non-leading: ask the site to verify or correct, never suggest what the right value is.
- Use only the facts in the issues. Do not invent values, dates or medical explanations.
- Be brief, polite and professional, in English.
- Refer to the patient ID and the field. Do not give medical advice."""

# The same JSON shape is required from every provider.
OUTPUT_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string"},
        "queries": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "row": {"type": "integer"},
                    "patient_id": {"type": "string"},
                    "query": {"type": "string"},
                },
                "required": ["row", "patient_id", "query"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["summary", "queries"],
    "additionalProperties": False,
}


class AIServiceError(Exception):
    """The AI step failed. The message is meant for the user."""


def build_prompt(patients: list[dict]) -> str:
    with_issues = [p for p in patients if p["issues"]]
    included = with_issues[:MAX_PATIENTS_FOR_AI]

    lines = [f"Site data: {len(patients)} patients, {len(with_issues)} with issues.", ""]
    for p in included:
        lines.append(f"Patient {p['patient_id']} (row {p['row']}):")
        for issue in p["issues"]:
            lines.append(f"- [{issue['severity']}, {issue['category']}] {issue['message']}")
    omitted = len(with_issues) - len(included)
    if omitted:
        lines.append("")
        lines.append(f"({omitted} more patients with issues were not included. "
                     "Mention this in the summary.)")
    return "\n".join(lines)


def draft_queries(provider, patients: list[dict]) -> dict:
    """`provider` is any object with `id`, `model` and `generate(system, prompt, schema)`."""
    if not any(p["issues"] for p in patients):
        return {"summary": "All patients have no issues. No queries are needed.",
                "queries": [], "provider": provider.id, "model": provider.model}

    data = provider.generate(SYSTEM_PROMPT, build_prompt(patients), OUTPUT_SCHEMA)
    try:
        return {"summary": data["summary"], "queries": data["queries"],
                "provider": provider.id, "model": provider.model}
    except (KeyError, TypeError):
        raise AIServiceError("The AI returned an answer that could not be read.") from None
