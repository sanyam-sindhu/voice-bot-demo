import hashlib
import io
import logging
import uuid
from pathlib import Path

import chromadb
from chromadb.utils.embedding_functions.onnx_mini_lm_l6_v2 import ONNXMiniLM_L6_V2 as ONNXMiniLML6V2EmbeddingFunction

logger = logging.getLogger(__name__)

CHROMA_PATH = Path(__file__).parent.parent / "chroma_data"
CHROMA_PATH.mkdir(exist_ok=True)

_client = chromadb.PersistentClient(path=str(CHROMA_PATH))
_embed_fn = ONNXMiniLML6V2EmbeddingFunction()
_collection = _client.get_or_create_collection(
    name="knowledge_base",
    embedding_function=_embed_fn,
    metadata={"hnsw:space": "cosine"},
)

CHUNK_SIZE=500
CHUNK_OVERLAP=80
MIN_SCORE = 0.5


def _chunk_text(text: str) -> list[str]:
    chunks: list[str] = []
    start = 0
    text = text.strip()
    while start < len(text):
        end = min(start + CHUNK_SIZE, len(text))
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end== len(text):
            break
        start += CHUNK_SIZE - CHUNK_OVERLAP
    return chunks


def _parse_pdf(content: bytes) -> str:
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(content))
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def _parse_docx(content: bytes) -> str:
    from docx import Document
    doc = Document(io.BytesIO(content))
    return "\n".join(p.text for p in doc.paragraphs)


def _parse_text(content: bytes) -> str:
    return content.decode("utf-8", errors="replace")


def parse_document(filename: str, content: bytes) -> str:
    ext = Path(filename).suffix.lower()
    if ext== ".pdf":
        return _parse_pdf(content)
    elif ext in {".docx", ".doc"}:
        return _parse_docx(content)
    else:
        return _parse_text(content)


def ingest_document(filename: str, content: bytes) -> dict:
    doc_id = hashlib.md5(f"{filename}{len(content)}".encode()).hexdigest()[:12]
    text = parse_document(filename, content)

    if not text.strip():
        raise ValueError(f"Could not extract text from '{filename}'")

    chunks = _chunk_text(text)
    if not chunks:
        raise ValueError("document produced no text chunks")

    try:
        existing = _collection.get(where={"doc_id": doc_id})
        if existing["ids"]:
            _collection.delete(ids=existing["ids"])
    except Exception:
        pass

    chunk_ids = [f"{doc_id}_{i}" for i in range(len(chunks))]
    metadatas = [{"doc_id": doc_id, "filename": filename, "chunk_index": i} for i in range(len(chunks))]

    _collection.add(documents=chunks,ids=chunk_ids, metadatas=metadatas)

    logger.info(f"Ingested '{filename}' -> {len(chunks)} chunks (doc_id={doc_id})")
    return {"doc_id": doc_id, "filename": filename, "chunks": len(chunks)}


def list_documents() -> list[dict]:
    try:
        results = _collection.get(include=["metadatas"])
        seen: dict[str, dict] = {}
        for meta in results["metadatas"] or []:
            did = meta.get("doc_id", "")
            if did not in seen:
                seen[did] = {"doc_id": did, "filename": meta.get("filename", "unknown"), "chunks": 0}
        for meta in results["metadatas"] or []:
            did = meta.get("doc_id", "")
            if did in seen:
                seen[did]["chunks"] += 1
        return list(seen.values())
    except Exception as e:
        logger.error(f"list_documents error: {e}")
        return []


def delete_document(doc_id: str) -> bool:
    try:
        existing = _collection.get(where={"doc_id": doc_id})
        if existing["ids"]:
            _collection.delete(ids=existing["ids"])
            return True
        return False
    except Exception as e:
        logger.error(f"delete_document error: {e}")
        return False


def retrieve(query: str, n_results: int = 4) -> list[dict]:
    try:
        count = _collection.count()
        if count == 0:
            return []
        actual_n = min(n_results, count)
        results = _collection.query(
            query_texts=[query],
            n_results=actual_n,
            include=["documents", "metadatas","distances"],
        )
        output = []
        for doc, meta, dist in zip(
            results["documents"][0],
            results["metadatas"][0],
            results["distances"][0],
        ):
            score = round(1 - dist, 4)
            if score < MIN_SCORE:
                continue
            output.append({
                "text": doc,
                "filename": meta.get("filename", "unknown"),
                "doc_id": meta.get("doc_id", ""),
                "score": score,
            })
        return output
    except Exception as e:
        logger.error(f"retrieve error: {e}")
        return []
