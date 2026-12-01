import { useState, useEffect, useRef } from "react";
import { Trash2, X, ZoomIn, ZoomOut, Maximize2 } from "lucide-react";

export default function ImagePreviewModal({
  image,
  road,
  onClose,
  onDelete
}) {
  const [zoomMode, setZoomMode] = useState("fit");
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const wasDraggedRef = useRef(false);

  useEffect(() => {
    setZoomMode("fit");
    setPan({ x: 0, y: 0 });
  }, [image]);

  useEffect(() => {
    if (!image) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [image, onClose]);

  if (!image || !road) return null;

  const zoomStyle =
    zoomMode === "native" && image.naturalWidth
      ? {
          width: `${image.naturalWidth}px`,
          height: `${image.naturalHeight}px`,
          maxWidth: "none"
        }
      : zoomMode === "200" && image.naturalWidth
      ? {
          width: `${image.naturalWidth * 2}px`,
          height: `${image.naturalHeight * 2}px`,
          maxWidth: "none"
        }
      : undefined;

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/90 backdrop-blur-md flex flex-col"
      onClick={onClose}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-zinc-900 border-b border-zinc-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-white">{road.label}</span>
            <span className="text-xs text-zinc-400">{road.zone}</span>
            {image.naturalWidth > 0 && (
              <span className="px-2 py-0.5 rounded bg-zinc-800 text-[11px] font-mono text-cyan-400">
                {image.naturalWidth} × {image.naturalHeight} px
              </span>
            )}
          </div>
          <p className="text-[11px] text-zinc-500 truncate max-w-md mt-0.5">
            {image.name} • {image.sizeKB} KB
          </p>
        </div>

        <div className="flex items-center gap-2">
          {[
            { id: "fit", label: "Fit", Icon: Maximize2 },
            { id: "native", label: "100% Native", Icon: ZoomIn },
            { id: "200", label: "200%", Icon: ZoomOut }
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setZoomMode(id);
                setPan({ x: 0, y: 0 });
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                zoomMode === id
                  ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30"
                  : "bg-zinc-800 text-zinc-300 border-zinc-700 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}

          <button
            type="button"
            onClick={onDelete}
            className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 cursor-pointer ml-1"
            title="Delete image"
            aria-label="Delete image"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
            aria-label="Close preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        className="flex-1 overflow-auto flex items-center justify-center p-6 select-none"
        onClick={() => {
          if (!wasDraggedRef.current) onClose();
        }}
        onMouseDown={(e) => {
          wasDraggedRef.current = false;
          if (zoomMode === "fit") return;
          setDragging(true);
          dragStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
        }}
        onMouseMove={(e) => {
          if (!dragging) return;
          wasDraggedRef.current = true;
          setPan({
            x: e.clientX - dragStartRef.current.x,
            y: e.clientY - dragStartRef.current.y
          });
        }}
        onMouseUp={() => setDragging(false)}
        onMouseLeave={() => setDragging(false)}
      >
        <div
          className="relative inline-block"
          onClick={(e) => e.stopPropagation()}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px)`,
            cursor: zoomMode === "fit" ? "default" : dragging ? "grabbing" : "grab"
          }}
        >
          <img
            src={image.preview}
            alt={road.label}
            draggable={false}
            style={zoomStyle}
            className={
              zoomMode === "fit"
                ? "max-w-[90vw] max-h-[78vh] w-auto h-auto object-contain rounded-lg border border-zinc-800"
                : "block rounded-lg border border-zinc-800"
            }
          />
          <div
            title="50% Left / Right Split"
            className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.95)] pointer-events-none"
          />
        </div>
      </div>
    </div>
  );
}