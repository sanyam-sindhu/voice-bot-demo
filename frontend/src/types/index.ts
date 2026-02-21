export interface Document {
  id: string;
  filename: string;
  chunk_count: number;
}

export interface RagSource {
  source: string;
  text: string;
  chunk: number;
  score: number;
}

export interface RagSourcesMessage {
  type: "rag_sources";
  query: string;
  sources: RagSource[];
}

export interface TranscriptEntry {
  id: string;
  speaker: "user" | "agent";
  text: string;
  isFinal: boolean;
  timestamp: number;
  usedRag?: boolean;
}

export type AgentStatus =
  | "disconnected"
  | "connecting"
  | "initializing"
  | "listening"
  | "thinking"
  | "speaking";
