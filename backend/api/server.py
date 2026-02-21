import os
import logging
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent.parent / ".env")

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from livekit.api import AccessToken, VideoGrants

import sys
sys.path.insert(0, str(Path(__file__).parent.parent))
from agent import rag
from agent.config import AgentConfig

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Voice AI Agent API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

agent_config = AgentConfig.get_instance()

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".docx", ".doc", ".md"}


class TokenRequest(BaseModel):
    room_name: str = "demo-room"
    participant_name: str = "User"


class PromptUpdate(BaseModel):
    system_prompt: str


class RetrieveRequest(BaseModel):
    query: str
    n_results: int = 4


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/token")
async def get_token(request: TokenRequest):
    api_key = os.environ.get("LIVEKIT_API_KEY")
    api_secret = os.environ.get("LIVEKIT_API_SECRET")
    livekit_url = os.environ.get("LIVEKIT_URL")

    if not api_key or not api_secret or not livekit_url:
        raise HTTPException(
            status_code=500,
            detail="LIVEKIT_API_KEY, LIVEKIT_API_SECRET, and LIVEKIT_URL must be set in .env",
        )

    token = (
        AccessToken(api_key, api_secret)
        .with_identity(request.participant_name)
        .with_name(request.participant_name)
        .with_grants(
            VideoGrants(
                room_join=True,
                room=request.room_name,
                can_publish=True,
                can_subscribe=True,
            )
        )
    )

    return {
        "token": token.to_jwt(),
        "url": livekit_url,
        "room": request.room_name,
    }


@app.post("/documents/upload")
async def upload_document(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400,detail="No filename provided.")

    ext=Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
        )

    content = await file.read()
    if len(content) > 20 *1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large (max 20 MB)")

    try:
        result = rag.ingest_document(file.filename, content)
        return {"doc_id": result["doc_id"], "chunks": result["chunks"], "filename": result["filename"]}
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        logger.exception("Ingestion error")
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {e}")


@app.get("/documents")
async def list_documents():
    return {"documents": rag.list_documents()}


@app.delete("/documents/{doc_id}")
async def delete_document(doc_id: str):
    if not rag.delete_document(doc_id):
        raise HTTPException(status_code=404, detail="Document not found.")
    return {"status": "deleted", "doc_id": doc_id}


@app.get("/config")
async def get_config():
    agent_config._load()
    return agent_config.to_dict()


@app.put("/config")
async def update_config(update: PromptUpdate):
    if not update.system_prompt.strip():
        raise HTTPException(status_code=400, detail="system_prompt cannot be empty.")
    agent_config.system_prompt = update.system_prompt
    return agent_config.to_dict()


@app.post("/config/reset")
async def reset_config():
    from agent.config import DEFAULT_SYSTEM_PROMPT
    agent_config.system_prompt = DEFAULT_SYSTEM_PROMPT
    return agent_config.to_dict()


@app.post("/retrieve")
async def retrieve_context(req: RetrieveRequest):
    results = rag.retrieve(req.query, n_results=req.n_results)
    return {"results": results}
