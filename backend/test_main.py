import runpy

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import database


@pytest.fixture
def client(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    test_sessions = sessionmaker(bind=engine)
    try:
        # Load the real app with the test engine so import-time seeding stays isolated.
        with monkeypatch.context() as patch:
            patch.setattr(database, "engine", engine)
            patch.setattr(database, "SessionLocal", test_sessions)
            app = runpy.run_module("main")["app"]

            with TestClient(app) as test_client:
                yield test_client
    finally:
        engine.dispose()


@pytest.fixture
def users(client):
    response = client.get("/api/users")
    assert response.status_code == 200
    return {user["name"]: user["id"] for user in response.json()}


@pytest.fixture
def document(client, users):
    payload = {
        "owner_id": users["Alice"],
        "title": "Assessment notes",
        "content_html": "<p>Document content</p>",
    }
    response = client.post("/api/documents", json=payload)
    assert response.status_code == 200
    created = response.json()
    assert created == {"id": created["id"], **payload}
    return created


@pytest.fixture
def shared_document(client, users, document):
    response = client.post(
        f"/api/documents/{document['id']}/share",
        params={"owner_id": users["Alice"]},
        json={"user_id": users["Bob"]},
    )
    assert response.status_code == 200
    assert response.json()["message"] == "Document shared with Bob"
    return document


def test_create_document_adds_it_to_owner_list(client, users, document):
    response = client.get("/api/documents", params={"user_id": users["Alice"]})

    assert response.status_code == 200
    lists = response.json()
    assert [item["id"] for item in lists["owned"]] == [document["id"]]
    assert lists["shared"] == []


def test_shared_user_can_list_and_read_document(client, users, shared_document):
    params = {"user_id": users["Bob"]}
    listing = client.get("/api/documents", params=params)
    response = client.get(f"/api/documents/{shared_document['id']}", params=params)

    assert listing.status_code == 200
    lists = listing.json()
    assert lists["owned"] == []
    assert [item["id"] for item in lists["shared"]] == [shared_document["id"]]
    assert response.status_code == 200
    assert response.json() == shared_document


def test_unrelated_user_cannot_read_shared_document(client, users, shared_document):
    response = client.get(
        f"/api/documents/{shared_document['id']}",
        params={"user_id": users["Carol"]},
    )

    assert response.status_code == 403
    assert response.json() == {"detail": "Access denied"}
