import { useEffect, useState } from "react";
import { fetchConfig, updateConfig, resetConfig } from "../api/client";

export default function SystemPrompt() {
  const [prompt, setPrompt] =useState("");
  const [saved, setSaved]= useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError]= useState<string | null>(null);
  const [loaded, setLoaded]= useState(false);

  useEffect(() => {
    fetchConfig()
      .then((cfg) => {
        setPrompt(cfg.system_prompt);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const handleReset = async () => {
    setSaving(true);
    setError(null);
    try {
      const cfg = await resetConfig();
      setPrompt(cfg.system_prompt);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      setError("Failed to reset.");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!prompt.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await updateConfig(prompt);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      setError("Failed to save. ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500 leading-relaxed">
        This prompt is sent to the LLM at the start of every session. Changes take effect when
        the next call begins.
      </p>

      <textarea
        className="w-full h-64 bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm text-gray-200
                   placeholder-gray-600 resize-none focus:outline-none focus:border-sky-600 transition-colors
                   font-mono leading-relaxed"
        value={loaded ? prompt : "Loading…"}
        onChange={(e) => setPrompt(e.target.value)}
        disabled={!loaded}
        placeholder="Enter system prompt…"
      />

      {error && (
        <p className="text-xs text-red-400 bg-red-950/40 border border-red-800/50 rounded-lg p-2">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button
          onClick={handleSave}
          disabled={saving || !loaded}
          className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
            saved
              ? "bg-green-700/60 text-green-300 border border-green-600/50"
              : "bg-sky-700 hover:bg-sky-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
          }`}
        >
          {saving ? "Saving…" : saved ? "✓ Saved" : "Save Prompt"}
        </button>
        <button
          onClick={handleReset}
          disabled={saving || !loaded}
          className="py-2 px-4 rounded-lg text-sm font-medium bg-gray-700 hover:bg-gray-600 text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          Reset Default
        </button>
      </div>

      <div className="border-t border-gray-800 pt-3">
        <p className="text-xs text-gray-600 font-medium mb-2">Prompt tips</p>
        <ul className="text-xs text-gray-600 space-y-1 list-disc list-inside">
          <li>Mention to search the KB for domain-specific questions</li>
          <li>Keep answers short , this is voice</li>
        </ul>
      </div>
    </div>
  );
}
