"""Read patient records from an uploaded CSV file.

File-level problems (empty file, wrong encoding, missing columns) raise
CSVFormatError with a message the user can act on. Cell-level problems
(a word where a number should be) are left to the validator, which reports
them per patient.
"""
import io

import pandas as pd

from app.validator import is_missing

EXPECTED_COLUMNS = [
    "patient_id", "birth_date", "visit_1_date", "visit_2_date",
    "systolic_bp", "diastolic_bp", "heart_rate", "temperature",
]


class CSVFormatError(ValueError):
    """The file cannot be used at all. The message is meant for the user."""


def load_patients(data: bytes) -> list[dict]:
    if not data.strip():
        raise CSVFormatError("The file is empty.")

    try:
        # utf-8-sig also accepts the invisible BOM that Excel adds.
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise CSVFormatError(
            "The file is not UTF-8 encoded. In Excel, use 'Save As' > 'CSV UTF-8'."
        ) from None

    try:
        # dtype=str: keep every value as text, so "001" is not turned into 1.
        # The validator converts and checks each value.
        df = pd.read_csv(io.StringIO(text), dtype=str)
    except pd.errors.EmptyDataError:
        raise CSVFormatError("The file is empty.") from None
    except pd.errors.ParserError:
        raise CSVFormatError("The file could not be read as a CSV table.") from None

    df.columns = [str(column).strip().lower() for column in df.columns]

    missing_columns = [c for c in EXPECTED_COLUMNS if c not in df.columns]
    if missing_columns:
        raise CSVFormatError(
            "The file is missing these columns: " + ", ".join(missing_columns) + "."
        )

    if df.empty:
        raise CSVFormatError("The file has a header but no patient rows.")

    return [
        {column: (None if is_missing(value) else value) for column, value in row.items()}
        for row in df[EXPECTED_COLUMNS].to_dict("records")
    ]
