"""The server must start fast: free hosting has little CPU and gives up if the
port does not open in time. The AI libraries are big, so they load only when
the AI is used, not when the server starts."""
import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).parents[1]


def test_starting_the_server_does_not_load_the_ai_libraries():
    code = (
        "import sys, app.main; "
        "print(','.join(m for m in ('anthropic', 'google.genai') if m in sys.modules))"
    )
    result = subprocess.run(
        [sys.executable, "-c", code], cwd=BACKEND, capture_output=True, text=True, check=True,
    )
    assert result.stdout.strip() == ""
