# Ajaia Docs

Ajaia Docs is a local document editing and sharing app built for the assessment. Users can create or import a document, format and save it, and grant another seeded user read-only access.

## Tech stack

- React, TypeScript, and Vite for the frontend
- TipTap for rich-text editing
- FastAPI and Uvicorn for the API and local server
- SQLAlchemy and SQLite for persistence
- pytest and FastAPI `TestClient` for backend integration tests

## Local setup

Use Python 3.12 and Node.js 22.12 or newer with npm. The commands below use PowerShell and start from the project root.

### Backend

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt httpx pytest
Set-Location backend
..\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

The API starts on `http://127.0.0.1:8000`, and Swagger UI is at `http://127.0.0.1:8000/docs`. Start Uvicorn from `backend` so the relative SQLite path resolves to `backend/ajaia_docs.db`.

### Frontend

In a second terminal, start from the project root.

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. The Vite development server forwards `/api` requests to FastAPI on port 8000.

## Users and document access

The backend seeds **Alice**, **Bob**, and **Carol** when the user table is empty. The **Current user** selector simulates switching identities by sending the selected user ID to the API. This is a local assessment mechanism. Anyone who can call the API can supply a user ID.

- **My Documents** lists documents owned by the current user. Owners can edit the title and content, save changes, and share with another user.
- **Shared With Me** lists documents shared directly with the current user. Recipients can open and read them. The backend returns `403` when a user who neither owns the document nor has a share tries to open it.

**Import File** accepts UTF-8 `.txt` and `.md` files. Both become owned documents. Text imports preserve line breaks, and Markdown imports display the source as preformatted text.

## Tests and frontend checks

Run the backend tests from the project root. Each test uses a fresh in-memory SQLite database.

```powershell
.\.venv\Scripts\python.exe -m pytest -p no:cacheprovider backend/test_main.py
```

From `frontend`, run `npm run build` and `npm run lint`.

## Deploy on Render

Create a Render Postgres database and a Python Web Service in the same region, plus a Static Site for the frontend.

| Setting | Backend Web Service | Frontend Static Site |
| --- | --- | --- |
| Root Directory | `backend` | `frontend` |
| Build Command | `pip install -r requirements.txt` | `npm ci && npm run build` |
| Start Command | `uvicorn main:app --host 0.0.0.0 --port $PORT` | |
| Publish Directory | | `dist` |

- Set `DATABASE_URL` on the backend to the database’s **Internal Database URL**. On first startup, the app creates the schema and seeds Alice, Bob, and Carol. Local SQLite data stays local.
- Set `FRONTEND_ORIGIN` on the backend to the static site’s HTTPS origin with no path.
- Set `VITE_API_BASE_URL` on the static site to the backend’s public HTTPS origin with no `/api` suffix. Vite reads this at build time, so redeploy the static site after changing it. Use Node.js 22.12 or newer for the build.

See [Deploy a FastAPI App](https://render.com/docs/deploy-fastapi), [Your First Render Deploy](https://render.com/docs/your-first-deploy), and [Connect to Render Postgres](https://render.com/docs/postgresql-creating-connecting#connect-to-your-database).

## Current limitations

The assessment uses mocked identity and read-only sharing. It has no real-time collaboration, DOCX import, comments, version history, or share revocation. Markdown import preserves the source text. Deployment is pending.

See [Architecture](ARCHITECTURE.md), [AI workflow](AI_WORKFLOW.md), and [Submission](SUBMISSION.md).
