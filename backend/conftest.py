import os
import tempfile

# Point the app at a throwaway database before anything imports it.
os.environ.setdefault("OUTFLOW_DATA_DIR", tempfile.mkdtemp(prefix="outflow-test-"))
os.environ.pop("OUTFLOW_PASSWORD", None)

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        test_client.delete("/api/data")
        yield test_client
