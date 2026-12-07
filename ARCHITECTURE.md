# Architecture

## Frontend and API

React manages the selected user, owned and shared lists, and the open document. TypeScript describes the API response shapes. In development, the app uses relative `/api` URLs and Vite proxies them to FastAPI at `127.0.0.1:8000`. A hosted build uses `VITE_API_BASE_URL` for the backend origin. The backend adds `FRONTEND_ORIGIN` to its localhost CORS allowlist.

TipTap loads the document’s stored HTML and emits HTML as the owner edits it. The toolbar exposes bold, italic, underline, headings 1 and 2, bullet lists, and ordered lists. Saving sends the title and HTML to `PUT /api/documents/{document_id}`. A shared recipient sees the rendered document in read-only mode.

FastAPI lists users and documents and handles create, read, update, share, and import requests. The API checks the supplied user ID against the owner and share records. Only owners can update or share. File import accepts multipart UTF-8 `.txt` and `.md` uploads and escapes the text before storing it as HTML.

## Persistence

SQLAlchemy maps the three models to a local SQLite file by default or to PostgreSQL through `DATABASE_URL`. The app creates missing tables at startup and seeds users when the user table is empty. A PostgreSQL transaction lock serializes initialization across concurrent service starts.

| Model | Responsibility |
| --- | --- |
| `User` | Stores a name and unique email. |
| `Document` | Stores the title, HTML content, owner reference, and creation and update timestamps. |
| `DocumentShare` | Links a document to a recipient and grants that recipient read access. |

## Design decisions and scope

- **Mocked identity.** The selector makes the owner, recipient, and unrelated-user cases easy to review in one browser. It also leaves identity under the caller’s control, so the permission checks depend on a trusted user ID that this local demo does not establish.
- **HTML storage.** TipTap can load and serialize HTML directly, and the importer can produce simple HTML from escaped text. The backend can store one representation without depending on the editor schema. The tradeoff is that TipTap supports a defined set of formatting, and a hosted API would need an explicit policy for validating and sanitizing incoming HTML.
- **Local SQLite.** A file database keeps setup simple and persists documents across restarts. Tests create a separate in-memory database for each case. Deployment and schema migrations remain future work.
- **Read-only sharing and explicit saves.** A single writer keeps the ownership model and save flow straightforward. Real-time collaboration, full authentication, DOCX import, comments, and version history were deferred.

## What I would build with another 2–4 hours

I would first add a browser smoke test that creates a document, saves rich text, shares it, and opens it as the recipient. I would use the remaining time to add backend checks for duplicate shares and non-owner updates, and tighten validation for uploaded files.
