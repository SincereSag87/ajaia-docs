# AI workflow

## How I used ChatGPT and Codex

I used ChatGPT to break down the assessment, sketch the frontend and backend architecture, get debugging guidance, and sequence the work. For the empty document lists, the debugging guidance focused on comparing successful Swagger requests with browser requests and checking CORS between the local origins.

I used Codex for targeted implementation and verification in the workspace:

- Fixed the frontend/backend integration by using relative `/api` requests in development and forwarding them through the Vite proxy.
- Added **+ New Document** and immediate updates to the owner’s list.
- Added the open, edit, and save flow with read-only access for shared documents.
- Upgraded the content editor to TipTap and kept HTML as the save format.
- Added `.txt` and `.md` import through the existing multipart endpoint.
- Added the owner-only sharing UI through the existing share endpoint.
- Added pytest integration tests against the FastAPI app with isolated SQLite databases.

## Scope constraints

I kept AI-generated implementation suggestions within the assessment scope. I deferred real-time collaboration, full authentication, DOCX import, and comments and version history. The work focused on the local flow from creating or importing a document through saving, sharing, and reading it as a recipient.

## Verification

I used Swagger UI to confirm that the user and document list endpoints returned data. After the proxy fix, Codex manually verified in Chrome that the selector displayed Alice, Bob, and Carol, that Alice’s owned documents appeared, and that Bob could see an existing shared document in his list. Direct API checks through the proxy also exercised document access, owner-only updates, unsupported import types, and duplicate-share rejection.

Frontend build and lint checks passed during implementation, and the backend pytest suite passed all three tests. The documented browser check covered the integration fix and existing lists. Successful rich-text save, upload, and share actions through the browser are included in the manual review steps in [Submission](SUBMISSION.md).
