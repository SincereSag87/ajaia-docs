import { useEffect, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

type User = {
  id: number;
  name: string;
  email: string;
};

type DocumentItem = {
  id: number;
  title: string;
  content_html: string;
  owner_id: number;
};

type DocumentLists = {
  owned: DocumentItem[];
  shared: DocumentItem[];
};

const API_BASE = import.meta.env.DEV
  ? ""
  : (import.meta.env.VITE_API_BASE_URL?.trim() || "http://127.0.0.1:8000").replace(/\/+$/, "");

type DocumentContentProps = {
  html: string;
  canEdit: boolean;
  isSaving: boolean;
  onChange: (html: string) => void;
};

function DocumentContent({ html, canEdit, isSaving, onChange }: DocumentContentProps) {
  const editable = canEdit && !isSaving;
  const editor = useEditor({
    extensions: [StarterKit],
    content: html,
    editable,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { "aria-label": "Document content" } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  useEffect(() => {
    editor?.setEditable(editable, false);
  }, [editor, editable]);

  if (!editor) return null;

  const controls = [
    {
      label: "Bold",
      active: editor.isActive("bold"),
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "Italic",
      active: editor.isActive("italic"),
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "Underline",
      active: editor.isActive("underline"),
      run: () => editor.chain().focus().toggleUnderline().run(),
    },
    {
      label: "Heading 1",
      active: editor.isActive("heading", { level: 1 }),
      run: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
    },
    {
      label: "Heading 2",
      active: editor.isActive("heading", { level: 2 }),
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: "Bullet list",
      active: editor.isActive("bulletList"),
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: "Ordered list",
      active: editor.isActive("orderedList"),
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
  ];

  return (
    <div className="document-content">
      {canEdit && (
        <div className="document-formatting" role="group" aria-label="Formatting">
          {controls.map(({ label, active, run }) => (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              disabled={!editable}
              onClick={run}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}

function ShareDocument({ document, users }: { document: DocumentItem; users: User[] }) {
  const [recipientId, setRecipientId] = useState("");
  const [isSharing, setIsSharing] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null);
  const recipients = users.filter((user) => user.id !== document.owner_id);
  const recipient = recipients.find((user) => String(user.id) === recipientId);

  async function shareDocument() {
    if (!recipient || isSharing) return;

    setIsSharing(true);
    setFeedback(null);
    try {
      const response = await fetch(
        `${API_BASE}/api/documents/${document.id}/share?owner_id=${document.owner_id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: recipient.id }),
        },
      );

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const message = typeof body?.detail === "string" ? body.detail : "Could not share document.";
        setFeedback({ message, error: true });
        return;
      }

      setFeedback({ message: `Document shared with ${recipient.name}.`, error: false });
      setRecipientId("");
    } catch {
      setFeedback({ message: "Could not share document.", error: true });
    } finally {
      setIsSharing(false);
    }
  }

  return (
    <section aria-labelledby="share-heading">
      <h3 id="share-heading">Share</h3>
      <label>
        Share with{" "}
        <select
          value={recipientId}
          disabled={isSharing || recipients.length === 0}
          onChange={(event) => {
            setRecipientId(event.target.value);
            setFeedback(null);
          }}
        >
          <option value="">Select a user</option>
          {recipients.map((user) => (
            <option key={user.id} value={user.id}>{user.name}</option>
          ))}
        </select>
      </label>{" "}
      <button type="button" disabled={!recipient || isSharing} onClick={shareDocument}>
        {isSharing ? "Sharing…" : "Share Document"}
      </button>
      {feedback && <p role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
    </section>
  );
}

function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number>(1);
  const [documents, setDocuments] = useState<DocumentLists>({
    owned: [],
    shared: [],
  });
  const [loadedUserId, setLoadedUserId] = useState<number | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importSuccess, setImportSuccess] = useState(false);
  const [selection, setSelection] = useState<{ id: number } | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<DocumentItem | null>(null);
  const [editorError, setEditorError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const canEdit = selectedDocument?.owner_id === currentUserId;
  const documentUrl = selection
    ? `${API_BASE}/api/documents/${selection.id}?user_id=${currentUserId}`
    : null;

  useEffect(() => {
    fetch(`${API_BASE}/api/users`)
      .then((response) => response.json())
      .then((data) => setUsers(data));
  }, []);

  useEffect(() => {
    let active = true;

    fetch(`${API_BASE}/api/documents?user_id=${currentUserId}`)
      .then((response) => response.json())
      .then((data) => {
        if (active) {
          setDocuments(data);
          setLoadedUserId(currentUserId);
        }
      });

    return () => {
      active = false;
    };
  }, [currentUserId]);

  useEffect(() => {
    if (!selection) return;

    const controller = new AbortController();
    const url = `${API_BASE}/api/documents/${selection.id}?user_id=${currentUserId}`;

    async function loadDocument() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const document: DocumentItem = await response.json();
        if (!controller.signal.aborted) setSelectedDocument(document);
      } catch {
        if (!controller.signal.aborted) setEditorError("Could not load document.");
      }
    }

    void loadDocument();
    return () => controller.abort();
  }, [currentUserId, selection]);

  function selectDocument(id: number | null) {
    setSelection(id === null ? null : { id });
    setSelectedDocument(null);
    setEditorError("");
    setSaved(false);
  }

  async function saveDocument() {
    if (!canEdit || !selectedDocument || !documentUrl || isSaving) return;

    setIsSaving(true);
    setEditorError("");
    setSaved(false);
    try {
      const response = await fetch(documentUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: selectedDocument.title,
          content_html: selectedDocument.content_html,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const updatedDocument: DocumentItem = await response.json();
      setSelectedDocument(updatedDocument);
      setDocuments((current) => ({
        ...current,
        owned: current.owned.map((doc) =>
          doc.id === updatedDocument.id ? updatedDocument : doc,
        ),
      }));
      setSaved(true);
    } catch {
      setEditorError("Could not save document.");
    } finally {
      setIsSaving(false);
    }
  }

  async function createDocument() {
    setIsCreating(true);
    try {
      const response = await fetch(`${API_BASE}/api/documents`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "Untitled Document",
          owner_id: currentUserId,
          content_html: "<p></p>",
        }),
      });

      if (!response.ok) {
        throw new Error(`Document creation failed (${response.status})`);
      }

      const newDocument: DocumentItem = await response.json();
      setDocuments((current) => ({
        ...current,
        owned: [...current.owned, newDocument],
      }));
    } catch {
      alert("Could not create document.");
    } finally {
      setIsCreating(false);
    }
  }

  async function importFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;

    setImportSuccess(false);
    setImportError("");
    if (!file.name.endsWith(".txt") && !file.name.endsWith(".md")) {
      setImportError("Choose a .txt or .md file.");
      input.value = "";
      return;
    }

    const form = new FormData();
    form.append("file", file);
    form.append("owner_id", String(currentUserId));

    setIsImporting(true);
    try {
      const response = await fetch(`${API_BASE}/api/import`, {
        method: "POST",
        body: form,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const importedDocument: DocumentItem = await response.json();
      setDocuments((current) => ({
        ...current,
        owned: [...current.owned, importedDocument],
      }));
      setImportSuccess(true);
    } catch {
      setImportError("Could not import file.");
    } finally {
      input.value = "";
      setIsImporting(false);
    }
  }

  return (
    <div>
      <h1>Ajaia Docs</h1>

      <label>
        Current user:
        <select
          value={currentUserId}
          disabled={isCreating || isSaving || isImporting}
          onChange={(event) => {
            selectDocument(null);
            setImportError("");
            setImportSuccess(false);
            setLoadedUserId(null);
            setCurrentUserId(Number(event.target.value));
          }}
        >
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={createDocument}
        disabled={isCreating || loadedUserId !== currentUserId}
      >
        + New Document
      </button>
      <div>
        <label>
          Import File{" "}
          <input
            type="file"
            accept=".txt,.md"
            disabled={isImporting || loadedUserId !== currentUserId}
            onChange={(event) => void importFile(event.currentTarget)}
          />
        </label>
        {isImporting && <p role="status">Importing file…</p>}
        {importSuccess && <p role="status">File imported.</p>}
        {importError && <p role="alert">{importError}</p>}
      </div>

      <h2>My Documents</h2>
      <ul>
        {documents.owned.map((doc) => (
          <li key={doc.id}>
            <button
              type="button"
              disabled={isSaving || loadedUserId !== currentUserId}
              onClick={() => selectDocument(doc.id)}
            >
              {doc.title}
            </button>
          </li>
        ))}
      </ul>

      <h2>Shared With Me</h2>
      <ul>
        {documents.shared.map((doc) => (
          <li key={doc.id}>
            <button
              type="button"
              disabled={isSaving || loadedUserId !== currentUserId}
              onClick={() => selectDocument(doc.id)}
            >
              {doc.title}
            </button>
          </li>
        ))}
      </ul>

      {selection && (
        <section aria-labelledby="document-editor-heading">
          <h2 id="document-editor-heading">Document</h2>
          {editorError && <p role="alert">{editorError}</p>}
          {!selectedDocument && !editorError && <p role="status">Loading document…</p>}
          {selectedDocument && (
            <>
              {!canEdit && <p>Shared document (read-only)</p>}
              <div>
                <label>
                  Title
                  <input
                    type="text"
                    value={selectedDocument.title}
                    readOnly={!canEdit || isSaving}
                    onChange={(event) => {
                      setSaved(false);
                      setSelectedDocument({ ...selectedDocument, title: event.target.value });
                    }}
                  />
                </label>
              </div>
              <DocumentContent
                key={`${currentUserId}:${selectedDocument.id}`}
                html={selectedDocument.content_html}
                canEdit={canEdit}
                isSaving={isSaving}
                onChange={(content_html) => {
                  setSaved(false);
                  setSelectedDocument((document) => document && { ...document, content_html });
                }}
              />
              {canEdit && (
                <button type="button" disabled={isSaving} onClick={saveDocument}>
                  {isSaving ? "Saving…" : "Save"}
                </button>
              )}
              {saved && <p role="status">Document saved.</p>}
              {canEdit && <ShareDocument key={selectedDocument.id} document={selectedDocument} users={users} />}
            </>
          )}
        </section>
      )}
    </div>
  );
}

export default App;
