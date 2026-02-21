import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioTrack,
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useLocalParticipant,
  useRoomContext,
  useVoiceAssistant,
} from "@livekit/components-react";
import {ConnectionState,RoomEvent,type TranscriptionSegment} from "livekit-client";
import {getToken, resetConfig} from "../api/client";
import type {RagSource,RagSourcesMessage,TranscriptEntry } from "../types";


export default function VoiceRoom() {
  const [token, setToken]=useState("");
  const [serverUrl, setServerUrl]=useState("");
  const [connecting, setConnecting]=useState(false);
  const [connectError, setConnectError]=useState<string | null>(null);
  const [roomName, setRoomName]=useState("demo-room");
  const [participantName, setParticipantName]=useState("User");

  const handleConnect=async() => {
    setConnecting(true);
    setConnectError(null);
    try {
      const result=await getToken(roomName.trim() || "demo-room", participantName.trim() || "User");
      setToken(result.token);
      setServerUrl(result.url);
    } catch (e: unknown) {
      const msg=e instanceof Error ? e.message : "Failed to get token";
      setConnectError(msg);
      setConnecting(false);
    }
  };

  const handleDisconnect=()=>{
    setToken("");
    setServerUrl("");
    setConnecting(false);
  };

  if (!token) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8">
        <div className="w-full max-w-sm space-y-4">
          <div className="text-center mb-6">
            <div className="text-5xl mb-3">🎙️</div>
            <h2 className="text-xl font-semibold text-white">Start Voice Session</h2>
            <p className="text-sm text-gray-500 mt-1">
              Connect to talk with your AI agent over WebRTC
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Room name</label>
              <input
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200
                           focus:outline-none focus:border-sky-600 transition-colors"
                value={roomName}
                onChange={(e)=> setRoomName(e.target.value)}
                placeholder="demo-room"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Your name</label>
              <input
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200
                           focus:outline-none focus:border-sky-600 transition-colors"
                value={participantName}
                onChange={(e)=> setParticipantName(e.target.value)}
                placeholder="User"
              />
            </div>
          </div>

          {connectError && (
            <div className="text-xs text-red-400 bg-red-950/40 border border-red-800/50 rounded-lg p-3">
              {connectError}
            </div>
          )}

          <button
            onClick={handleConnect}
            disabled={connecting}
            className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold
                       transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {connecting ? (
              <>
                <Spinner className="text-white" />
                Connecting…
              </>
            ) : (
              "Connect"
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <LiveKitRoom
      token={token}
      serverUrl={serverUrl}
      connect
      audio
      video={false}
      onDisconnected={handleDisconnect}
      className="flex flex-col h-full"
    >
      <RoomAudioRenderer />
      <RoomInner roomName={roomName} onDisconnect={handleDisconnect} />
    </LiveKitRoom>
  );
}


function RoomInner({roomName,onDisconnect,}: {
  roomName: string;
  onDisconnect: () => void;
}) {
  const room =useRoomContext();
  const connectionState =useConnectionState();
  const { localParticipant, isMicrophoneEnabled } =useLocalParticipant();
  const { state: agentState, audioTrack }=useVoiceAssistant();

  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [ragSources, setRagSources] = useState<RagSource[]>([]);
  const [ragQuery, setRagQuery] = useState<string>("");
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const pendingRagRef = useRef(false);


  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcripts]);


  useEffect(() => {
    const handleTranscription = (
      segments: TranscriptionSegment[],
      participant: { isLocal: boolean } | undefined
    ) => {
      setTranscripts((prev) => {
        const next = [...prev];
        for (const seg of segments) {
          const isAgent = !participant?.isLocal;
          const idx = next.findIndex((t) => t.id === seg.id);
          const usedRag = isAgent && seg.final && pendingRagRef.current
            ? (pendingRagRef.current = false, true)
            : idx >= 0 ? next[idx].usedRag : undefined;
          const entry: TranscriptEntry = {
            id: seg.id,
            speaker: isAgent ? "agent" : "user",
            text: seg.text,
            isFinal: seg.final,
            timestamp: Date.now(),
            usedRag,
          };
          if (idx >= 0) {
            next[idx] = entry;
          } else {
            next.push(entry);
          }
        }
        return next;
      });
    };

    const handleData = (
      data: Uint8Array,
      _participant: unknown,
      _kind: unknown,
      topic?: string
    ) => {
      if (topic === "rag-sources") {
        try {
          const msg = JSON.parse(new TextDecoder().decode(data)) as RagSourcesMessage;
          setRagSources(msg.sources);
          setRagQuery(msg.query);
          pendingRagRef.current = true;
        } catch {
        }
      }
    };

    room.on(RoomEvent.TranscriptionReceived, handleTranscription);
    room.on(RoomEvent.DataReceived, handleData);

    return () => {
      room.off(RoomEvent.TranscriptionReceived, handleTranscription);
      room.off(RoomEvent.DataReceived, handleData);
    };
  }, [room]);

  const toggleMic = useCallback(async () => {
    await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
  }, [localParticipant, isMicrophoneEnabled]);

  const handleStop = useCallback(async () => {
    try {
      await room.localParticipant.publishData(
        new TextEncoder().encode(JSON.stringify({ type: "interrupt" })),
        { topic: "agent-control", reliable: true }
      );
    } catch (e) {
      console.warn("Stop signal failed:", e);
    }
  }, [room]);

  const isConnected = connectionState === ConnectionState.Connected;

  return (
    <div className="flex flex-col h-full max-w-3xl mx-auto w-full overflow-hidden">

      <div className="shrink-0 px-4 pt-4">
        <div className="flex items-center gap-3 bg-gray-900 border border-gray-800 rounded-xl px-4 py-3">
          <ConnectionDot state={connectionState} />
          <div className="flex-1">
            <p className="text-sm font-medium text-gray-200">
              {connectionState === ConnectionState.Connected
                ? `Room: ${roomName}`
                : connectionState === ConnectionState.Connecting
                ? "Connecting…"
                : "Reconnecting…"}
            </p>
            <p className="text-xs text-gray-500">
              Agent:{" "}
              <span className={agentStateColor(agentState)}>
                {agentState ?? "waiting"}
              </span>
            </p>
          </div>

          {agentState === "speaking" && <SpeakingBars />}

          <button
            onClick={toggleMic}
            disabled={!isConnected}
            className={`p-3 rounded-full transition-all ${
              isMicrophoneEnabled
                ? "bg-red-600 hover:bg-red-500 mic-active"
                : "bg-gray-700 hover:bg-gray-600"
            } disabled:opacity-40`}
            title={isMicrophoneEnabled ? "Mute microphone" : "Unmute microphone"}
          >
            {isMicrophoneEnabled ? "🎤" : "🔇"}
          </button>
        </div>
      </div>

      {audioTrack && (
        <AudioTrack trackRef={audioTrack} className="hidden" />
      )}

      {ragSources.length > 0 && (
        <div className="shrink-0 px-4 pt-3">
          <div className="bg-amber-950/30 border border-amber-700/50 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-900/30 border-b border-amber-800/40">
              <span className="text-sm">📄</span>
              <p className="text-xs font-bold text-amber-300 uppercase tracking-wider flex-1">RAG Context Used</p>
              <span className="text-[11px] bg-amber-800/60 text-amber-200 px-2 py-0.5 rounded-full font-semibold">
                {ragSources.length} chunk{ragSources.length > 1 ? "s" : ""} retrieved
              </span>
            </div>
            <div className="px-4 py-2 border-b border-amber-900/40 bg-amber-950/20">
              <span className="text-[10px] font-semibold text-amber-600 uppercase tracking-wide">Query: </span>
              <span className="text-[11px] text-amber-300/80 italic">&ldquo;{ragQuery}&rdquo;</span>
            </div>
            <div className="divide-y divide-amber-900/30 max-h-48 overflow-y-auto">
              {ragSources.map((src, i) => (
                <div key={i} className="px-4 py-3 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-800/50 text-amber-200 px-2 py-0.5 rounded">
                      Chunk #{src.chunk + 1}
                    </span>
                    <span className="text-[11px] font-semibold text-amber-300 truncate flex-1">{src.source}</span>
                    <RelevanceBadge score={src.score} />
                  </div>
                  <p className="text-[11px] text-amber-100/65 leading-relaxed whitespace-pre-wrap break-words font-mono bg-amber-950/40 rounded p-2 border border-amber-900/30">
                    {src.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 px-4 py-3 flex flex-col">
        <div className="flex-1 min-h-0 bg-gray-900 border border-gray-800 rounded-xl overflow-hidden flex flex-col">
          <div className="shrink-0 px-4 py-3 border-b border-gray-800 flex items-center justify-between">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Transcript</p>
            {transcripts.length > 0 && (
              <button
                onClick={() => setTranscripts([])}
                className="text-xs text-gray-700 hover:text-gray-500 transition-colors"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
            {transcripts.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-8">
                <p className="text-gray-700 text-sm">
                  {isConnected
                    ? "Waiting for the agent to join… You can start speaking!"
                    : "Connecting to room…"}
                </p>
              </div>
            ) : (
              transcripts.map((entry) => <TranscriptBubble key={entry.id} entry={entry} />)
            )}
            <div ref={transcriptEndRef} />
          </div>
        </div>
      </div>

      <div className="shrink-0 px-4 pb-4">
        <div className="flex items-center gap-3">
          <p className="flex-1 text-xs text-gray-700 text-center">
            {isMicrophoneEnabled
              ? "Listening… Please speak "
              : "Microphone muted — click 🔇 to unmute"}
          </p>
          {agentState === "speaking" && (
            <button
              onClick={handleStop}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 active:bg-orange-700
                         text-white text-sm font-semibold transition-colors shrink-0"
              title="Stop agent"
            >
              <span>⏹</span> Stop
            </button>
          )}
          <button
            onClick={() => {
              resetConfig().catch(() => {});
              room.disconnect();
              onDisconnect();
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-600 active:bg-red-800
                       text-white text-sm font-semibold transition-colors shrink-0"
          >
            <span>■</span> End Chat
          </button>
        </div>
      </div>
    </div>
  );
}



function TranscriptBubble({entry}:{entry: TranscriptEntry }) {
  const isUser=entry.speaker=== "user";
  return (
    <div className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm leading-relaxed ${
          isUser
            ? "bg-sky-700/60 text-sky-100 rounded-tr-sm"
            : "bg-gray-800 text-gray-200 rounded-tl-sm"
        } ${!entry.isFinal ? "opacity-70 italic" : ""}`}
      >
        <span className="text-[10px] font-medium uppercase tracking-wider opacity-60 block mb-0.5">
          {isUser ? "You" : "Agent"}
        </span>
        {entry.text}
      </div>
      {!isUser && entry.usedRag && (
        <span className="text-[10px] text-amber-500/80 mt-1 ml-1 flex items-center gap-1">
          📄 Answered from documents
        </span>
      )}
    </div>
  );
}

function RelevanceBadge({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const cls =
    pct >= 80
      ? "text-green-400 bg-green-900/40"
      : pct >= 60
      ? "text-yellow-400 bg-yellow-900/40"
      : "text-orange-400 bg-orange-900/40";
  return (
    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${cls}`}>
      {pct}%
    </span>
  );
}

function ConnectionDot({ state }: { state: ConnectionState }) {
  const color =
    state === ConnectionState.Connected
      ? "bg-green-500"
      : state === ConnectionState.Connecting
      ? "bg-yellow-500 animate-pulse"
      : "bg-red-500";
  return <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${color}`} />;
}

function agentStateColor(state: string | undefined): string {
  switch (state) {
    case "listening":
      return "text-green-400";
    case "thinking":
      return "text-yellow-400";
    case "speaking":
      return "text-sky-400";
    case "initializing":
      return "text-gray-400";
    default:
      return "text-gray-600";
  }
}

function SpeakingBars() {
  return (
    <div className="flex items-center gap-0.5 h-6">
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className={`w-1 bg-sky-400 rounded-full speaking-bar`}
          style={{ height: "100%", animationDelay: `${(i - 1) * 0.15}s` }}
        />
      ))}
    </div>
  );
}

function Spinner({ className=""}:{ className?: string }) {
  return (
    <svg className={`animate-spin h-4 w-4 ${className}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}
