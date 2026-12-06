import { useState } from "react";
import { ROADS, DENSITY_STYLES } from "../constants/trafficConfig";

const PREVIEW_TABS = [
  { id: "roi_preview", label: "Original Image" },
  { id: "density_mask", label: "Density Mask" },
  { id: "annotated", label: "YOLO Analysis" }
];

export default function DensityPreview({ sectionRef, results }) {
  const [activePreview, setActivePreview] = useState("density_mask");

  if (!results?.road_previews) return null;

  return (
    <section ref={sectionRef} id="density-preview" className="space-y-6 scroll-mt-6">
      <div>
        <div className="flex flex-wrap items-center gap-3 mb-2">
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Density Analysis Preview
          </h2>
          <span className="text-xs px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
            OpenCV + YOLO
          </span>
        </div>

        <p className="text-sm text-zinc-400">
          Visualise how the system processes each road and estimates its traffic density.
        </p>
      </div>

      {/* Preview Mode Tabs */}
      <div className="flex flex-wrap gap-2">
        {PREVIEW_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActivePreview(tab.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
              activePreview === tab.id
                ? "bg-cyan-500 text-zinc-950 border-cyan-400"
                : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white hover:border-zinc-600"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Road Preview Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {ROADS.map((road) => {
          const preview = results.road_previews?.[road.key];
          const percentage = results.density_percentages?.[road.key] ?? 0;
          const level = results.traffic_density?.[road.key] || "UNKNOWN";
          const imageData = preview?.[activePreview];

          const legend =
            activePreview === "roi_preview"
              ? "Green = selected area"
              : activePreview === "density_mask"
              ? "Red = occupied area"
              : "Red boxes = YOLO detections";

          return (
            <div
              key={road.key}
              className="rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900"
            >
              <div className="p-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-white font-semibold">{road.label}</h3>
                </div>

                <span
                  className={`text-xs px-2.5 py-1 rounded-md border font-semibold ${
                    DENSITY_STYLES[level] || "text-zinc-400 bg-zinc-800 border-zinc-700"
                  }`}
                >
                  {percentage}% · {level}
                </span>
              </div>

              <div className="bg-black/40 border-y border-zinc-800 min-h-48 flex items-center justify-center">
                {imageData ? (
                  <img
                    src={`data:image/jpeg;base64,${imageData}`}
                    alt={`${road.label} ${activePreview}`}
                    className="w-full max-h-[420px] object-contain"
                    loading="lazy"
                  />
                ) : (
                  <p className="text-sm text-zinc-500 p-6">Preview unavailable.</p>
                )}
              </div>

              <div className="p-4 flex justify-between items-center text-xs text-zinc-500">
                <span>
                  Selected-side vehicles: {results.vehicle_counts?.[road.key] ?? 0}
                </span>
                <span>{legend}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}