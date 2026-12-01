import { Layers, ArrowRight } from "lucide-react";

export default function ArchitectureFlow({ sectionRef, analyzing, hasResults }) {
  const nodes = [
    { name: "React Dashboard", status: "Active", active: true },
    { name: "FastAPI", status: analyzing ? "Running" : "Ready", active: true },
    { name: "YOLO11n", status: hasResults ? "Done" : "Loaded", active: true },
    { name: "Firebase", status: hasResults ? "Updated" : "Standby", active: hasResults },
    { name: "ESP32", status: hasResults ? "Sent" : "Waiting", active: hasResults }
  ];

  return (
    <section
      ref={sectionRef}
      className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6"
    >
      <div className="flex items-center gap-2 mb-4">
        <Layers className="w-4 h-4 text-cyan-400" />
        <h2 className="text-base font-semibold text-white">System Architecture Status</h2>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {nodes.map((node, idx) => (
          <div key={node.name} className="flex items-center gap-3">
            <div
              className={`px-4 py-3 rounded-xl border ${
                node.active
                  ? "bg-zinc-950 border-zinc-700/80"
                  : "bg-zinc-950/40 border-zinc-800/60 opacity-60"
              }`}
            >
              <div className="text-xs font-semibold text-zinc-200">{node.name}</div>
              <div
                className={`text-[11px] mt-0.5 ${
                  node.active ? "text-cyan-400" : "text-zinc-500"
                }`}
              >
                {node.status}
              </div>
            </div>
            {idx < nodes.length - 1 && (
              <ArrowRight className="w-4 h-4 text-zinc-600 hidden sm:block" />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}