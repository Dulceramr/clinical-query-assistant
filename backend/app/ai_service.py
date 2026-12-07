"""Drafts data clarification queries with the Claude API.

Cost controls:
- Patients without issues are never sent; if nobody has issues, no call is made.
- At most MAX_PATIENTS_FOR_AI patients per request.
- Low effort: this is a short writing task.
Only synthetic data should be sent: requests go to Anthropic's API.
"""
import json
import os

import anthropic

DEFAULT_MODEL = os.getenv("CLAUDE_MODEL", "claude-opus-5-5")
MAX_PATIENTS_FOR_AI = 30

# Models that accept server-side fallbacks (a declined request is retried on
# another model in the same call). Other models are called without it.
SERVER_FALLBACK_MODELS = {
    "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5",
    "claude-fable-5-2", "claude-fable-5-1",
}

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


def draft_queries(client, patients: list[dict], model: str = DEFAULT_MODEL) -> dict:
    if not any(p["issues"] for p in patients):
        return {"summary": "All patients have no issues. No queries are needed.",
                "queries": [], "model": model}

    request = {
        "model": model,
        "max_tokens": 8000,
        "system": SYSTEM_PROMPT,
        "messages": [{"role": "user", "content": build_prompt(patients)}],
        "output_config": {
            "effort": "low",
            "format": {"type": "json_schema", "schema": OUTPUT_SCHEMA},
        },
    }
    if model in SERVER_FALLBACK_MODELS:
        request["betas"] = ["server-side-fallback-2026-07-01"]
        request["fallbacks"] = "default"

    try:
        response = client.beta.messages.create(**request)
    except anthropic.AuthenticationError:
        raise AIServiceError("The AI service rejected the API key. Check the server configuration.") from None
    except anthropic.RateLimitError:
        raise AIServiceError("The AI service is busy. Please try again in a minute.") from None
    except anthropic.APIConnectionError:
        raise AIServiceError("The AI service could not be reached. Please try again.") from None
    except anthropic.APIStatusError as error:
        raise AIServiceError(f"The AI service returned an error (HTTP {error.status_code}).") from None

    if response.stop_reason == "refusal":
        raise AIServiceError("The AI declined to draft queries for this data.")
    if response.stop_reason == "max_tokens":
        raise AIServiceError("The AI answer was too long. Try with fewer patients.")

    text = next((block.text for block in response.content if block.type == "text"), None)
    try:
        data = json.loads(text)
    except (TypeError, json.JSONDecodeError):
        raise AIServiceError("The AI returned an answer that could not be read.") from None

    return {"summary": data["summary"], "queries": data["queries"], "model": model}
