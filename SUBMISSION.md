# Ajaia Docs assessment submission

## What is included

- React, Vite, and TypeScript frontend with a TipTap editor
- FastAPI backend with SQLAlchemy and SQLite persistence
- Backend pytest integration tests and documentation for setup, architecture, and AI usage

## Working features

- Switch among the seeded users **Alice**, **Bob**, and **Carol** to see their owned and shared document lists.
- Create a document or import a UTF-8 `.txt` or `.md` file. Markdown is shown as source text.
- Open an owned document, edit its title and rich text, and save. The toolbar supports bold, italic, underline, headings 1 and 2, and bullet and ordered lists.
- Share an owned document with another user. Recipients can open it in read-only mode.

## How to review sharing

1. Start the backend and frontend using the [README](README.md) and open `http://localhost:5173`.
2. Select **Alice**, create a new document, and open it from **My Documents**. Edit its title, apply a few formatting options, and save. Reopen it to check persistence.
3. In **Share**, check that Alice is excluded from the dropdown. Select **Bob**, click **Share Document**, and look for the confirmation.
4. Switch to **Bob**. Open the document under **Shared With Me** and confirm the saved formatting is visible, the editor is read-only, and Share and Save are absent.
5. Switch to **Carol**. Confirm the document is absent from her lists. For a direct authorization check, request the document by ID in Swagger with Carol’s `user_id` and confirm `403`.
6. To review import separately, select a `.txt` file and a `.md` file using **Import File**. Confirm each immediately appears under **My Documents** and opens with the expected text.

## Test results

**3 passed** with pytest. The suite covers document creation, sharing and recipient access, and `403` for an unrelated user. Frontend build and lint passed. The build reports a bundle-size warning.

## Intentionally deprioritized

Full authentication, real-time collaboration, DOCX import, comments, and version history were outside the assessment implementation.

## Live URL

Pending deployment.

## Walkthrough Video URL

Pending recording and upload.

## Google Drive Folder

Pending folder link.

## What I would add with another 2–4 hours

I would automate the owner-to-recipient browser flow, including a rich-text save and reload. With the remaining time, I would add backend coverage for non-owner updates and duplicate shares, and harden upload validation.
