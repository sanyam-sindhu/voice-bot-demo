import VoiceRoom from './components/VoiceRoom'
import DocumentUpload from './components/DocumentUpload'
import SystemPrompt from './components/SystemPrompt'
import { Mic, Database, Settings } from 'lucide-react'

export default function App() {
  return (
    <div className="min-h-screen flex flex-col relative bg-[#05061a] text-gray-100 font-sans antialiased">

      <header className="relative z-10 shrink-0 flex items-center px-5 h-[52px] bg-[rgba(5,6,26,0.85)] border-b border-white/[0.08] backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <Mic size={22} className="text-sky-400" />
          <div>
            <p className="text-[15px] font-bold leading-tight">Voice AI Agent</p>
            <p className="text-[11px] text-gray-500 leading-tight">
              Real-time voice with RAG using LiveKit + Groq
            </p>
          </div>
        </div>
      </header>

      <main className="relative z-[1] flex flex-1 h-[calc(100vh-52px)] overflow-hidden">

        <aside className="w-[240px] shrink-0 flex flex-col border-r border-white/[0.08] bg-[rgba(10,12,35,0.7)] backdrop-blur-sm overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3.5 border-b border-white/[0.06] text-[11px] font-bold tracking-[0.1em] text-gray-400 shrink-0">
            <Database size={13} />
            KNOWLEDGE BASE
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <DocumentUpload />
          </div>
        </aside>

        <section className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <VoiceRoom />
        </section>

        <aside className="w-[280px] shrink-0 flex flex-col border-l border-white/[0.08] bg-[rgba(10,12,35,0.7)] backdrop-blur-sm overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3.5 border-b border-white/[0.06] text-[11px] font-bold tracking-[0.1em] text-gray-400 shrink-0">
            <Settings size={13} />
            SYSTEM PROMPT
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <SystemPrompt />
          </div>
        </aside>

      </main>
    </div>
  )
}
