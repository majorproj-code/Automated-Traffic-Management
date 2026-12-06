import { ROADS, DENSITY_STYLES } from "../constants/trafficConfig";

export default function TrafficResultsTable({ sectionRef, results }) {
  return (
    <section ref={sectionRef} className="space-y-4 scroll-mt-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">Traffic Analysis & Signal Output</h2>
        {results?.green_roads?.length > 0 && (
          <span className="text-xs text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1 rounded-full">
            Green Pair: {results.green_roads.map((r) => r.toUpperCase()).join(" + ")}
          </span>
        )}
      </div>

      <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800/80 overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] table-fixed border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                <th className="py-3.5 px-6 w-[16%] text-left">Road</th>
                <th className="py-3.5 px-4 w-[18%] text-center">Selected-Side Vehicles</th>
                <th className="py-3.5 px-4 w-[16%] text-center">Total Vehicles</th>
                <th className="py-3.5 px-4 w-[17%] text-center">Road Occupancy</th>
                <th className="py-3.5 px-4 w-[17%] text-center">Density Level</th>
                <th className="py-3.5 px-6 w-[16%] text-right">Signal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70 text-sm">
              {ROADS.map((road) => {
                const count = results?.vehicle_counts?.[road.key];
                const totalCount = results?.total_vehicle_counts?.[road.key];
                const percentage = results?.density_percentages?.[road.key];
                const density = results?.traffic_density?.[road.key];
                const signal = results?.signals?.[road.key];
                const isSelected = results?.selected_road === road.key;
                const isGreen = signal === "GREEN";

                return (
                  <tr
                    key={road.key}
                    className={`transition-colors ${
                      isSelected ? "bg-cyan-500/[0.06]" : "hover:bg-zinc-800/30"
                    }`}
                  >
                    <td className="py-3.5 px-6 font-medium text-white text-left">
                      <div className="flex items-center gap-2">
                        <span>{road.label}</span>
                        {isSelected && (
                          <span
                            aria-label="Priority"
                            className="text-cyan-400 font-semibold leading-none"
                          >
                            ✓
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-200 text-center">
                      {count !== undefined ? count : "—"}
                    </td>

                    <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-400 text-center">
                      {totalCount !== undefined ? totalCount : "—"}
                    </td>

                    <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-200 text-center">
                      {percentage !== undefined ? `${percentage}%` : "—"}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {density ? (
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
                            DENSITY_STYLES[density] || "bg-zinc-800 text-zinc-300 border-zinc-700"
                          }`}
                        >
                          {density}
                        </span>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>

                    <td className="py-3.5 px-5.5 text-right">
                      {signal ? (
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            isGreen
                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isGreen ? "bg-emerald-400" : "bg-rose-400"
                            }`}
                          />
                          {signal}
                        </span>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}