import { useRef } from "react";
import {
  Upload,
  Activity,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Eye,
  FolderUp
} from "lucide-react";
import { ROADS } from "../constants/trafficConfig";

export default function ImageUploadSection({
  sectionRef,
  images,
  analyzing,
  results,
  error,
  onSingleUpload,
  onBulkUpload,
  onRemoveImage,
  onAssignRoad,
  onOpenPreview,
  onAnalyze
}) {
  const bulkInputRef = useRef(null);
  const uploadedCount = images.filter(Boolean).length;
  const greenRoadsList = results?.green_roads || [];

  return (
    <section
      ref={sectionRef}
      className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold text-white">Upload Road Images</h2>
            <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              {uploadedCount} / 5 Ready
            </span>
          </div>
          <p className="text-sm text-zinc-400 mt-1">
            Click an image to upload or replace, or upload all together. Divider shows the 50% split (right side counted).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={bulkInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              onBulkUpload(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => bulkInputRef.current?.click()}
            disabled={analyzing}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 border border-zinc-700 text-zinc-100 font-medium text-sm transition-all cursor-pointer"
          >
            <FolderUp className="w-4 h-4 text-cyan-400" />
            Upload All Together
          </button>

          <button
            type="button"
            onClick={onAnalyze}
            disabled={analyzing || uploadedCount < 5}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-semibold text-sm transition-all cursor-pointer disabled:cursor-not-allowed shadow-lg shadow-cyan-500/10"
          >
            {analyzing ? (
              <>
                <span className="w-4 h-4 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
                Analyzing Traffic...
              </>
            ) : (
              <>
                <Activity className="w-4 h-4" />
                Analyze Traffic
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {ROADS.map((road, index) => {
          const img = images[index];
          const isGreen = greenRoadsList.includes(road.key);

          return (
            <div
              key={road.key}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                onSingleUpload(e.dataTransfer.files[0], index);
              }}
              className={`group rounded-xl border p-3 transition-all flex flex-col justify-between ${
                results
                  ? isGreen
                    ? "bg-emerald-950/20 border-emerald-500/40"
                    : "bg-zinc-950/60 border-zinc-800"
                  : "bg-zinc-950/60 border-zinc-800 hover:border-zinc-700"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-200">{road.label}</h3>
                    <p className="text-[11px] text-zinc-500">{road.zone}</p>
                  </div>
                  {results && (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider ${
                        isGreen
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                          : "bg-rose-500/15 text-rose-400 border border-rose-500/25"
                      }`}
                    >
                      {isGreen ? "GREEN" : "RED"}
                    </span>
                  )}
                </div>

                <label className="relative flex flex-col items-center justify-center h-36 rounded-lg border border-dashed border-zinc-700 hover:border-cyan-500/60 bg-zinc-900/50 cursor-pointer overflow-hidden transition-colors">
                  {img ? (
                    <div className="relative w-full h-full overflow-hidden">
                      <img
                        src={img.preview}
                        alt={road.label}
                        className="w-full h-full object-contain bg-zinc-950 block"
                      />
                      <div className="absolute inset-y-0 left-0 w-1/2 bg-zinc-950/45 pointer-events-none" />
                      <div
                        title="50% Left / Right Split"
                        className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.95)] pointer-events-none z-10"
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center text-center px-3">
                      <Upload className="w-5 h-5 text-zinc-500 group-hover:text-cyan-400 transition-colors mb-2" />
                      <span className="text-xs font-medium text-zinc-400">Upload Image</span>
                      <span className="text-[10px] text-zinc-600 mt-0.5">Click or drop</span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      onSingleUpload(e.target.files[0], index);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              <div className="mt-2.5">
                {img ? (
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => onOpenPreview(e, index)}
                        className="p-1.5 rounded-lg bg-zinc-800/90 hover:bg-cyan-500/20 hover:text-cyan-300 text-zinc-300 transition-colors cursor-pointer"
                        title="Preview image"
                        aria-label={`Preview ${road.label}`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => onRemoveImage(e, index)}
                        className="p-1.5 rounded-lg bg-zinc-800/90 hover:bg-rose-500/20 hover:text-rose-300 text-zinc-300 transition-colors cursor-pointer"
                        title="Delete image"
                        aria-label={`Delete ${road.label}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <select
                      value={index}
                      onChange={(e) => onAssignRoad(index, Number(e.target.value))}
                      className="w-fit bg-zinc-900 border border-zinc-700/80 rounded-lg px-2 py-1 text-xs font-medium text-zinc-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
                      title="Select road"
                    >
                      {ROADS.map((r, rIdx) => (
                        <option key={r.key} value={rIdx}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span>Waiting for image</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}