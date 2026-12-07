"""Reading CSV files: valid files load, broken files give a clear error (never a crash)."""
import pytest

from app.csv_loader import CSVFormatError, load_patients

HEADER = "Patient_ID,Birth_Date,Visit_1_Date,Visit_2_Date,Systolic_BP,Diastolic_BP,Heart_Rate,Temperature"
ROW = "001,1980-05-20,2025-11-03,2025-12-01,120,80,72,36.6"


def csv_bytes(*lines, encoding="utf-8"):
    return "\n".join(lines).encode(encoding)


def test_loads_one_patient():
    patients = load_patients(csv_bytes(HEADER, ROW))

    assert len(patients) == 1
    assert patients[0]["birth_date"] == "1980-05-20"


def test_patient_id_keeps_leading_zeros():
    # If pandas guessed types, "001" would become the number 1.
    assert load_patients(csv_bytes(HEADER, ROW))[0]["patient_id"] == "001"


def test_empty_cell_becomes_none():
    row = "001,1980-05-20,2025-11-03,2025-12-01,120,80,72,"
    assert load_patients(csv_bytes(HEADER, row))[0]["temperature"] is None


def test_column_names_ignore_case_and_spaces():
    header = " patient_id , BIRTH_DATE,Visit_1_Date,Visit_2_Date,Systolic_BP,Diastolic_BP,Heart_Rate,Temperature"
    assert load_patients(csv_bytes(header, ROW))[0]["patient_id"] == "001"


def test_extra_columns_are_ignored():
    patients = load_patients(csv_bytes(HEADER + ",Site", ROW + ",Site 12"))
    assert "site" not in patients[0]


def test_utf8_with_bom_is_accepted():
    # Excel's "CSV UTF-8" adds an invisible BOM character at the start.
    data = "﻿".encode("utf-8") + csv_bytes(HEADER, ROW)
    assert load_patients(data)[0]["patient_id"] == "001"


# --- Trying to break it ---

@pytest.mark.parametrize("data", [b"", b"   \n  \n"])
def test_empty_file(data):
    with pytest.raises(CSVFormatError, match="empty"):
        load_patients(data)


def test_header_without_rows():
    with pytest.raises(CSVFormatError, match="no patient rows"):
        load_patients(csv_bytes(HEADER))


def test_missing_columns_are_listed():
    with pytest.raises(CSVFormatError) as error:
        load_patients(csv_bytes("Patient_ID,Birth_Date", "001,1980-05-20"))

    assert "heart_rate" in str(error.value)
    assert "temperature" in str(error.value)


def test_file_not_in_utf8():
    # Excel in Spanish often saves as Latin-1/Windows-1252.
    data = csv_bytes(HEADER + ",Observación", ROW + ",Revisión", encoding="latin-1")
    with pytest.raises(CSVFormatError, match="UTF-8"):
        load_patients(data)


def test_binary_file_is_rejected():
    fake_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"
    with pytest.raises(CSVFormatError):
        load_patients(fake_png)
