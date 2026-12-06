from fastapi.testclient import TestClient

from app.main import app


def test_health_endpoint() -> None:
    with TestClient(app) as client:
        response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "saqr-api"}



def test_production_mode_blocks_data_routes_until_authorization_exists(monkeypatch) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "app_env", "production")
    with TestClient(app) as client:
        denied = client.get("/api/v1/clients")
        health = client.get("/api/v1/health")
        llm_health = client.get("/api/v1/health/llm")

    assert denied.status_code == 503
    assert denied.json()["error"]["code"] == "AUTHORIZATION_NOT_CONFIGURED"
    assert denied.json()["error"]["request_id"]
    assert denied.headers["x-request-id"] == denied.json()["error"]["request_id"]
    assert health.status_code == 200
    assert llm_health.status_code == 200
