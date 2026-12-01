import { ROADS, DENSITY_STYLES } from "../constants/trafficConfig";

export default function TrafficResultsTable({ sectionRef, results }) {
  const greenRoadsList = results?.green_roads || [];

  return (
    <section
      ref={sectionRef}
      className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h2 className="text-lg font-semibold text-white">Traffic Analysis Results</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Selected right-side vehicle counts, total vehicles, traffic density, and signal status.
          </p>
        </div>
        {results?.message && (
          <span className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg">
            {results.message}
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <th className="py-3.5 px-4">Road</th>
              <th className="py-3.5 px-4">Selected Side Count</th>
              <th className="py-3.5 px-4">Total Vehicles</th>
              <th className="py-3.5 px-4">Traffic Density</th>
              <th className="py-3.5 px-4">Role</th>
              <th className="py-3.5 px-4 text-right">Signal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60 text-sm">
            {ROADS.map((road) => {
              const sideCount = results ? results?.vehicle_counts?.[road.key] ?? 0 : "--";
              const totalCount = results ? results?.total_vehicle_counts?.[road.key] ?? "--" : "--";
              const density = results?.traffic_density?.[road.key];
              const signal = results?.signals?.[road.key] || "PENDING";
              const isPrimary = results?.selected_road === road.key;
              const isPaired = !isPrimary && greenRoadsList.includes(road.key);

              return (
                <tr key={road.key} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="py-4 px-4">
                    <div className="font-semibold text-zinc-100">{road.label}</div>
                    <div className="text-xs text-zinc-500">{road.zone}</div>
                  </td>

                  <td className="py-4 px-4 font-mono text-base font-semibold text-cyan-400">
                    {sideCount}
                  </td>

                  <td className="py-4 px-4 font-mono text-base font-medium text-zinc-300">
                    {totalCount}
                  </td>

                  <td className="py-4 px-4">
                    {density ? (
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
                          DENSITY_STYLES[density] || "bg-zinc-800 text-zinc-300 border-zinc-700"
                        }`}
                      >
                        {density}
                      </span>
                    ) : (
                      <span className="text-zinc-500 text-xs">--</span>
                    )}
                  </td>

                  <td className="py-4 px-4 text-xs">
                    {!results ? (
                      <span className="text-zinc-500">--</span>
                    ) : isPrimary ? (
                      <span className="text-cyan-400 font-medium">Green Road</span>
                    ) : isPaired ? (
                      <span className="text-emerald-400 font-medium">Paired Road</span>
                    ) : (
                      <span className="text-zinc-500">Red Road</span>
                    )}
                  </td>

                  <td className="py-4 px-4 text-right">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide border ${
                        signal === "GREEN"
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                          : signal === "RED"
                          ? "bg-rose-500/15 text-rose-400 border-rose-500/25"
                          : "bg-zinc-800/80 text-zinc-400 border-zinc-700"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          signal === "GREEN"
                            ? "bg-emerald-400 animate-pulse"
                            : signal === "RED"
                            ? "bg-rose-400"
                            : "bg-zinc-500"
                        }`}
                      />
                      {signal}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}