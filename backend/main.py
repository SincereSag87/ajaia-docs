import os

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from sqlalchemy import text
from sqlalchemy.orm import Session

import models
import schemas
import html
from database import Base, engine, get_db
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Ajaia Docs API")

allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
frontend_origin = os.getenv("FRONTEND_ORIGIN", "").strip().rstrip("/")
if frontend_origin == "*":
    raise ValueError("FRONTEND_ORIGIN must be a specific origin")
if frontend_origin:
    allowed_origins.append(frontend_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def seed_users(db: Session):
    if db.query(models.User).count() == 0:
        users = [
            models.User(name="Alice", email="alice@ajaia.local"),
            models.User(name="Bob", email="bob@ajaia.local"),
            models.User(name="Carol", email="carol@ajaia.local"),
        ]

        db.add_all(users)
        db.flush()

with engine.begin() as connection:
    if connection.dialect.name == "postgresql":
        # Serialize schema creation and seeding across concurrent service starts.
        connection.execute(text("SELECT pg_advisory_xact_lock(7163011800)"))
    Base.metadata.create_all(bind=connection)
    with Session(bind=connection) as db:
        seed_users(db)

@app.get("/")
def root():
    return {"message": "Ajaia Docs API is running"}

@app.get("/api/users", response_model=list[schemas.UserResponse])
def get_users(db: Session = Depends(get_db)):
    return db.query(models.User).all()

@app.post("/api/documents", response_model=schemas.DocumentResponse)
def create_document(
    document: schemas.DocumentCreate,
    db: Session = Depends(get_db),
):
    owner = db.query(models.User).filter(models.User.id == document.owner_id).first()

    if not owner:
        raise HTTPException(status_code=404, detail="Owner not found")

    new_document = models.Document(
        title=document.title,
        content_html=document.content_html,
        owner_id=document.owner_id,
    )

    db.add(new_document)
    db.commit()
    db.refresh(new_document)

    return new_document

@app.get("/api/documents")
def get_documents(
    user_id: int,
    db: Session = Depends(get_db),
):
    owned = (
        db.query(models.Document)
        .filter(models.Document.owner_id == user_id)
        .all()
    )

    shared = (
        db.query(models.Document)
        .join(
            models.DocumentShare,
            models.Document.id == models.DocumentShare.document_id,
        )
        .filter(models.DocumentShare.user_id == user_id)
        .all()
    )

    return {
        "owned": owned,
        "shared": shared,
    }

@app.get("/api/documents/{document_id}", response_model=schemas.DocumentResponse)
def get_document(
    document_id: int,
    user_id: int,
    db: Session = Depends(get_db),
):
    document = (
        db.query(models.Document)
        .filter(models.Document.id == document_id)
        .first()
    )

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    is_owner = document.owner_id == user_id

    is_shared = (
        db.query(models.DocumentShare)
        .filter(
            models.DocumentShare.document_id == document_id,
            models.DocumentShare.user_id == user_id,
        )
        .first()
        is not None
    )

    if not is_owner and not is_shared:
        raise HTTPException(status_code=403, detail="Access denied")

    return document

@app.put("/api/documents/{document_id}", response_model=schemas.DocumentResponse)
def update_document(
    document_id: int,
    user_id: int,
    updates: schemas.DocumentUpdate,
    db: Session = Depends(get_db),
):
    document = (
        db.query(models.Document)
        .filter(models.Document.id == document_id)
        .first()
    )

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    if document.owner_id != user_id:
        raise HTTPException(
            status_code=403,
            detail="Only the owner can edit this document",
        )

    if updates.title is not None:
        document.title = updates.title

    if updates.content_html is not None:
        document.content_html = updates.content_html

    db.commit()
    db.refresh(document)

    return document

@app.post("/api/documents/{document_id}/share")
def share_document(
    document_id: int,
    owner_id: int,
    share: schemas.ShareCreate,
    db: Session = Depends(get_db),
):
    document = (
        db.query(models.Document)
        .filter(models.Document.id == document_id)
        .first()
    )

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    if document.owner_id != owner_id:
        raise HTTPException(
            status_code=403,
            detail="Only the owner can share this document",
        )

    target_user = (
        db.query(models.User)
        .filter(models.User.id == share.user_id)
        .first()
    )

    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    existing_share = (
        db.query(models.DocumentShare)
        .filter(
            models.DocumentShare.document_id == document_id,
            models.DocumentShare.user_id == share.user_id,
        )
        .first()
    )

    if existing_share:
        raise HTTPException(
            status_code=400,
            detail="Document already shared with this user",
        )

    new_share = models.DocumentShare(
        document_id=document_id,
        user_id=share.user_id,
    )

    db.add(new_share)
    db.commit()

    return {
        "message": f"Document shared with {target_user.name}"
    }

@app.post("/api/import", response_model=schemas.DocumentResponse)
async def import_document(
    owner_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    owner = db.query(models.User).filter(models.User.id == owner_id).first()

    if not owner:
        raise HTTPException(status_code=404, detail="Owner not found")

    filename = file.filename or "Imported Document"

    if not filename.endswith((".txt", ".md")):
        raise HTTPException(
            status_code=400,
            detail="Only .txt and .md files are supported",
        )

    raw = await file.read()
    text = raw.decode("utf-8")

    if filename.endswith(".txt"):
        content_html = f"<p>{html.escape(text).replace(chr(10), '<br>')}</p>"
    else:
        content_html = f"<pre>{html.escape(text)}</pre>"

    new_document = models.Document(
        title=filename.rsplit(".", 1)[0],
        content_html=content_html,
        owner_id=owner_id,
    )

    db.add(new_document)
    db.commit()
    db.refresh(new_document)

    return new_document
