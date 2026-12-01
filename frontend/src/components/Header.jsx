import { RotateCcw } from "lucide-react";

export default function Header({ hasResults, showReset, onReset }) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-zinc-800/80">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Traffic Control Dashboard
          </h1>
          <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
            Admin
          </span>
        </div>
        <p className="text-sm text-zinc-400 mt-1">
          AI-based vehicle detection, 50% right-lane split counting, and signal timing control.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-medium">
          <span
            className={`w-2 h-2 rounded-full ${
              hasResults ? "bg-emerald-400 animate-pulse" : "bg-cyan-400"
            }`}
          />
          <span className="text-zinc-300">
            {hasResults ? "Firebase Synced" : "System Ready"}
          </span>
        </div>

        {showReset && (
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
            title="Clear all images and reset"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>
    </header>
  );
}