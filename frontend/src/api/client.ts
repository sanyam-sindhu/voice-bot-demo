import type { Document } from "../types";

const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res =await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

export async function getToken(
  roomName:string,
  participantName:string
): Promise<{ token: string; url: string }> {
  return request("/token", {
    method: "POST",
    headers:{ "Content-Type": "application/json" },
    body: JSON.stringify({ room_name: roomName, participant_name: participantName }),
  });
}

export async function fetchDocuments(): Promise<Document[]> {
  const data = await request<{ documents: { doc_id: string; filename: string; chunks: number }[] }>(
    "/documents"
  );
  return data.documents.map((d) => ({
    id: d.doc_id,
    filename: d.filename,
    chunk_count: d.chunks,
  }));
}

export async function uploadDocument(file: File): Promise<Document> {
  const form = new FormData();
  form.append("file", file);
  const data = await request<{ doc_id: string; filename: string; chunks: number }>(
    "/documents/upload",
    { method: "POST", body: form }
  );
  return { id:data.doc_id, filename: data.filename, chunk_count: data.chunks };
}

export async function deleteDocument(id: string): Promise<void> {
  await request(`/documents/${id}`, { method: "DELETE" });
}

export async function fetchConfig(): Promise<{ system_prompt: string }> {
  return request("/config");
}

export async function updateConfig(systemPrompt: string): Promise<{ system_prompt: string }> {
  return request("/config", {
    method:"PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({system_prompt: systemPrompt }),
  });
}

export async function resetConfig(): Promise<{ system_prompt: string }> {
  return request("/config/reset", {method: "POST" });
}
