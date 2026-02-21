# Voice AI Agent
Frontend: React+Typescript
Backend:FastAPI

Real-time voice agent with RAG  LiveKit +Deepgram + Groq + ChromaDB.
Demo Video Link: https://youtu.be/WU8bPTr4gxI

## Prerequisites

- Python 3.11+, Node.js 18+
- API keys: Deepgram, Groq, LiveKit Cloud

## Setup

### 1. Environment

cmd:
copy backend\.env.example backend\.env


Edit `backend\.env`:

```env
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=APIxxxxxxxx
LIVEKIT_API_SECRET=your_secret
DEEPGRAM_API_KEY=your_key
GROQ_API_KEY=your_key
BACKEND_URL=http://localhost:8000
CORS_ORIGINS=http://localhost:5173
```

Get your LiveKit credentials at https://cloud.livekit.io

### 2. Backend (Terminal 1)

cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000


### 3. Agent (Terminal 2)

cmd
cd backend
.venv\Scripts\activate
python agent.py dev


### 4. Frontend (Terminal 3)

```cmd
cd frontend
npm install
npm run dev
```

## URLs

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000/docs

## Known Limitations

1. There is only one shared room for everyone — if two people open the app at the same time, they both end up in the same call and hear each other.

2. There is no login page or any authentication anyone who has the URL can open the app and start talking to the agent or upload documents.

3. The agent auto-joins whichever room it finds , there is no logic to assign one agent per user, so multiple users share the same agent instance.

4. All uploaded documents go into one shared knowledge base , one user uploading a file affects what the agent knows for all other users .

5. The system prompt is stored in a plain file on disk — if you run two backend instances or restart, changes may not sync properly.

6. The agent has no memory between calls —,every new call starts fresh with no context of previous conversations.
