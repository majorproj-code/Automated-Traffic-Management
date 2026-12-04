import { Radio, Clock, Gauge, Wifi } from "lucide-react";

export default function StatusCards({
  results,
  timeLeft,
  totalSelectedVehicles,
  totalAllLaneVehicles
}) {
  const greenRoadsList = results?.green_roads || [];
  const timerPercent = results?.green_duration
    ? `${(timeLeft / results.green_duration) * 100}%`
    : "0%";

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div className="min-h-[136px] flex flex-col justify-between bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">Selected Green Road</span>
          <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
            <Radio className="w-4 h-4" />
          </div>
        </div>
        <div>
          <h2 className="text-2xl font-bold text-white uppercase tracking-tight">
            {greenRoadsList.length > 0
              ? greenRoadsList.join(" + ")
              : results?.selected_road || "Awaiting"}
          </h2>
          {results?.selected_road && (
            <p className="text-xs text-zinc-500 mt-1.5">
              Triggered by {results.selected_road.toUpperCase()}
            </p>
          )}
        </div>
      </div>

      <div className="min-h-[136px] flex flex-col justify-between bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">Green Timer</span>
          <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400">
            <Clock className="w-4 h-4" />
          </div>
        </div>
        <div>
          <div className="flex items-baseline gap-2">
            <h2 className="text-2xl font-bold text-white tabular-nums">
              {results ? `${timeLeft}s` : "--"}
            </h2>
            {results?.green_duration > 0 && (
              <span className="text-xs text-zinc-400 tabular-nums">
                / {results.green_duration}s max
              </span>
            )}
          </div>
          <div className="w-full bg-zinc-800 h-1.5 rounded-full mt-2.5 overflow-hidden">
            <div
              className="bg-cyan-400 h-full transition-all duration-1000"
              style={{ width: timerPercent }}
            />
          </div>
        </div>
      </div>

      <div className="min-h-[136px] flex flex-col justify-between bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">Vehicles Detected</span>
          <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
            <Gauge className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <h2 className="text-2xl font-bold text-white tabular-nums">
            {results ? totalSelectedVehicles : "--"}
          </h2>
          <span className="text-xs text-zinc-500 tabular-nums">
            {totalAllLaneVehicles !== null
              ? `selected side / ${totalAllLaneVehicles} total`
              : "selected side"}
          </span>
        </div>
      </div>

      <div className="min-h-[136px] flex flex-col justify-between bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">IoT Status</span>
          <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
            <Wifi className="w-4 h-4" />
          </div>
        </div>
        <div>
          <h2 className="text-2xl font-bold text-white">
            {results ? "Synced" : "Not Connected"}
          </h2>
          {results && (
            <p className="text-xs text-zinc-500 mt-1.5 truncate">
              Firebase updated
            </p>
          )}
        </div>
      </div>
    </section>
  );
}