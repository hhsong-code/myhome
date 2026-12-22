import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.services import security, tourapi

POST = {"password": "1234", "title": "제목", "content": "본문"}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "database_url", "")  # 테스트는 운영 DB를 건드리지 않는다
    monkeypatch.setattr(settings, "db_path", tmp_path / "test.db")
    monkeypatch.setattr(settings, "tourapi_service_key", "")
    security.reset_limits()
    with TestClient(app) as test_client:
        yield test_client


def test_programs(client):
    body = client.get("/api/programs").json()
    assert body["asOf"] and len(body["programs"]) == 7


def test_mock_tours_and_validation(client):
    body = client.get("/api/tours?area=1&type=12").json()
    assert body["dataSource"] == "mock" and all(i["areaId"] == "1" for i in body["items"])
    assert client.get("/api/tours?area=2").status_code == 422


def test_tourapi_is_cached(client, monkeypatch):
    calls = []

    def fake(_client, operation, **params):
        calls.append(operation)
        if operation == "areaBasedList2":
            return [{"contentid": "1", "title": "곳", "mapx": "127", "mapy": "37"}]
        return [{"overview": "소개<br>글"}]

    monkeypatch.setattr(settings, "tourapi_service_key", "test-key")
    monkeypatch.setattr(tourapi, "_call", fake)
    for _ in range(2):
        body = client.get("/api/tours?area=1&type=12").json()
    assert body["items"][0]["overview"] == "소개 글" and len(calls) == 2


def test_post_lifecycle(client):
    created = client.post("/api/posts", json=POST)
    assert created.status_code == 201 and created.json()["nickname"] == "익명"
    assert "password" not in created.text
    url = f"/api/posts/{created.json()['id']}"
    assert client.patch(url, json={**POST, "password": "0000"}).status_code == 403
    assert client.patch(url, json={**POST, "title": "수정"}).json()["title"] == "수정"
    assert client.post(f"{url}/like").json() == {"likeCount": 1}
    assert client.post(f"{url}/like").status_code == 409
    assert client.post(f"{url}/delete", json={"password": "1234"}).status_code == 204
    assert client.get(url).status_code == 404


def test_limits(client):
    codes = [client.post("/api/posts", json=POST).status_code for _ in range(4)]
    assert codes == [201, 201, 201, 429]
    wrong = [client.post("/api/posts/1/delete", json={"password": "0000"}).status_code for _ in range(6)]
    assert wrong == [403] * 5 + [429]
