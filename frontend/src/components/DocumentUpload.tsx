import { useEffect, useRef, useState } from "react";
import { deleteDocument, fetchDocuments, uploadDocument } from "../api/client";
import type { Document } from "../types";

export default function DocumentUpload() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    try {
      setDocuments(await fetchDocuments());
    } catch {
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        await uploadDocument(file);
      }
      await load();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "upload failed";
      setError(msg);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch {
      setError("failed to delete document.");
    }
  };

  return (
    <div className="space-y-4">

      <div
        className="border-2 border-dashed border-gray-700 rounded-xl p-5 text-center cursor-pointer hover:border-sky-500 transition-colors"
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={fileRef}
          type="file"
          multiple
          accept=".pdf,.txt,.docx,.doc,.md"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        {uploading ? (
          <div className="flex items-center justify-center gap-2 text-sky-400">
            <Spinner />
            <span className="text-sm">Uploading & ingesting…</span>
          </div>
        ) : (
          <>
            <div className="text-3xl mb-2">📤</div>
            <p className="text-sm text-gray-400">
              Click or drag files here
            </p>
            <p className="text-xs text-gray-600 mt-1">PDF, TXT, DOCX</p>
          </>
        )}
      </div>

      {error && (
        <div className="text-xs text-red-400 bg-red-950/40 border border-red-800/50 rounded-lg p-3">
          {error}
        </div>
      )}


      {documents.length === 0 ? (
        <p className="text-xs text-gray-600 text-center py-4">
          No documents yet. Upload some to enable RAG.
        </p>
      ) : (
        <ul className="space-y-2">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex items-start gap-3 bg-gray-900 rounded-lg p-3 border border-gray-800 group"
            >
              <span className="text-lg mt-0.5">{fileIcon(doc.filename)}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-200 truncate font-medium">{doc.filename}</p>
                {doc.chunk_count > 0 && (
                  <p className="text-xs text-gray-600 mt-0.5">{doc.chunk_count} chunks</p>
                )}
              </div>
              <button
                onClick={() => handleDelete(doc.id)}
                className="text-gray-700 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all text-lg leading-none"
                title="Delete"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        onClick={load}
        className="w-full text-xs text-gray-600 hover:text-gray-400 py-1 transition-colors"
      >
        ↻ Refresh
      </button>
    </div>
  );
}

function fileIcon(filename: string): string {
  const ext=filename.split(".").pop()?.toLowerCase();
  if (ext=== "pdf") return "📕";
  if (ext=== "docx" || ext === "doc") return "📝";
  return "📄";
}

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}
