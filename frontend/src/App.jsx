import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  Upload,
  Activity,
  Radio,
  Cpu,
  Cloud,
  Wifi,
  TrafficCone,
  Clock,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Trash2,
  ArrowRight,
  Menu,
  X,
  Gauge,
  Layers,
  Eye,
  ZoomIn,
  ZoomOut,
  Maximize2,
  FolderUp
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

const ROADS = [
  { key: "road1", label: "Road 1", zone: "North Corridor" },
  { key: "road2", label: "Road 2", zone: "East Corridor" },
  { key: "road3", label: "Road 3", zone: "South Corridor" },
  { key: "road4", label: "Road 4", zone: "West Corridor" },
  { key: "road5", label: "Road 5", zone: "Flyover Link" }
];

const DENSITY_STYLES = {
  LOW: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  MEDIUM: "bg-amber-500/10 text-amber-400 border-amber-500/25",
  HIGH: "bg-orange-500/10 text-orange-400 border-orange-500/25",
  "VERY HIGH": "bg-rose-500/10 text-rose-400 border-rose-500/25"
};

function createImageEntry(file) {
  return new Promise((resolve) => {
    const preview = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => {
      resolve({
        file,
        name: file.name,
        sizeKB: (file.size / 1024).toFixed(1),
        preview,
        naturalWidth: probe.naturalWidth,
        naturalHeight: probe.naturalHeight
      });
    };
    probe.onerror = () => {
      resolve({
        file,
        name: file.name,
        sizeKB: (file.size / 1024).toFixed(1),
        preview,
        naturalWidth: 0,
        naturalHeight: 0
      });
    };
    probe.src = preview;
  });
}

function App() {
  const [images, setImages] = useState(Array(5).fill(null));
  const [analyzing, setAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  const [previewIndex, setPreviewIndex] = useState(null);
  const [zoomMode, setZoomMode] = useState("fit");
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const wasDraggedRef = useRef(false);

  const uploadRef = useRef(null);
  const analysisRef = useRef(null);
  const architectureRef = useRef(null);
  const bulkInputRef = useRef(null);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  useEffect(() => {
    if (!results?.green_duration) {
      setTimeLeft(0);
      return;
    }
    setTimeLeft(results.green_duration);

    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [results]);

  useEffect(() => {
    return () => {
      imagesRef.current.forEach((img) => {
        if (img?.preview) URL.revokeObjectURL(img.preview);
      });
    };
  }, []);

  useEffect(() => {
    if (previewIndex === null) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setPreviewIndex(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewIndex]);

  const openPreview = (e, index) => {
    e.preventDefault();
    e.stopPropagation();
    if (!images[index]) return;
    setZoomMode("fit");
    setPan({ x: 0, y: 0 });
    setPreviewIndex(index);
  };

  const handleSingleUpload = async (file, index) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image file (JPG, PNG, WEBP).");
      return;
    }

    setError("");

    const entry = await createImageEntry(file);
    setImages((prev) => {
      const updated = [...prev];
      if (updated[index]?.preview) {
        URL.revokeObjectURL(updated[index].preview);
      }
      updated[index] = entry;
      return updated;
    });
    setResults(null);
  };

  const handleBulkUpload = async (fileList) => {
    if (!fileList || fileList.length === 0) return;

    const validFiles = Array.from(fileList)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 5);

    if (validFiles.length === 0) {
      setError("None of the selected files are valid images.");
      return;
    }

    setError("");
    const entries = await Promise.all(validFiles.map(createImageEntry));

    setImages((prev) => {
      const updated = [...prev];
      const emptyIndices = updated
        .map((item, idx) => (!item ? idx : -1))
        .filter((idx) => idx !== -1);

      if (emptyIndices.length >= entries.length) {
        entries.forEach((entry, i) => {
          updated[emptyIndices[i]] = entry;
        });
      } else {
        const usedIndices = new Set();
        entries.forEach((entry, i) => {
          let targetIdx;
          if (i < emptyIndices.length) {
            targetIdx = emptyIndices[i];
          } else {
            targetIdx = i - emptyIndices.length;
            if (updated[targetIdx]?.preview && !usedIndices.has(targetIdx)) {
              URL.revokeObjectURL(updated[targetIdx].preview);
            }
          }
          usedIndices.add(targetIdx);
          updated[targetIdx] = entry;
        });
      }

      return updated;
    });

    setResults(null);
    if (bulkInputRef.current) bulkInputRef.current.value = "";
  };

  const assignToRoad = (currentIndex, targetIndex) => {
    if (currentIndex === targetIndex) return;
    setImages((prev) => {
      const updated = [...prev];
      const temp = updated[currentIndex];
      updated[currentIndex] = updated[targetIndex];
      updated[targetIndex] = temp;
      return updated;
    });
    setResults(null);
  };

  const removeImage = (e, index) => {
    e.preventDefault();
    e.stopPropagation();
    setImages((prev) => {
      const updated = [...prev];
      if (updated[index]?.preview) {
        URL.revokeObjectURL(updated[index].preview);
      }
      updated[index] = null;
      return updated;
    });
    if (previewIndex === index) setPreviewIndex(null);
    setResults(null);
  };

  const resetAll = () => {
    images.forEach((img) => {
      if (img?.preview) URL.revokeObjectURL(img.preview);
    });
    setImages(Array(5).fill(null));
    setResults(null);
    setError("");
    setTimeLeft(0);
    setPreviewIndex(null);
  };

  const analyzeTraffic = async () => {
    if (images.some((image) => !image)) {
      setError("All 5 road camera feeds are required before running YOLO11n inference.");
      return;
    }

    setAnalyzing(true);
    setError("");

    try {
      const formData = new FormData();
      images.forEach((image, index) => {
        formData.append("files", image.file, `road${index + 1}.jpg`);
      });

      const response = await fetch(`${API}/api/analyze`, {
        method: "POST",
        body: formData
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.detail || "Backend analysis failed.");
      }

      setResults(data);
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Cannot reach FastAPI server. Verify backend is running and CORS is enabled."
          : err.message
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const scrollToSection = (tab, ref) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    ref?.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const uploadedCount = images.filter(Boolean).length;
  const totalSelectedVehicles = results
    ? Object.values(results.vehicle_counts || {}).reduce((a, b) => a + b, 0)
    : 0;
  const totalAllLaneVehicles = results?.total_vehicle_counts
    ? Object.values(results.total_vehicle_counts).reduce((a, b) => a + b, 0)
    : null;

  const greenRoadsList = results?.green_roads || [];
  const activePreview = previewIndex !== null ? images[previewIndex] : null;
  const activePreviewRoad = previewIndex !== null ? ROADS[previewIndex] : null;

  const navItems = [
    { id: "overview", label: "Control Overview", icon: LayoutDashboard, ref: null },
    { id: "feeds", label: "Camera Feeds", icon: Upload, ref: uploadRef },
    { id: "telemetry", label: "Signal Telemetry", icon: Activity, ref: analysisRef },
    { id: "pipeline", label: "IoT & Firebase Sync", icon: Cpu, ref: architectureRef }
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans antialiased selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* MOBILE HEADER */}
      <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-zinc-900/90 backdrop-blur-md border-b border-zinc-800 sticky top-0 z-40">
        <div className="flex items-center gap-2.5 text-cyan-400">
          <TrafficCone className="w-6 h-6" />
          <span className="font-semibold tracking-tight text-zinc-100">SmartTraffic AI</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-zinc-900/95 backdrop-blur-xl border-r border-zinc-800/80 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-5">
          <div className="flex items-center gap-3 px-2 mb-8">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <TrafficCone className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bold text-base tracking-tight text-white">SmartTraffic</h2>
              <span className="text-[11px] font-medium uppercase tracking-wider text-cyan-400">
                Admin Console
              </span>
            </div>
          </div>

          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 px-3 mb-2">
            Operations
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (!item.ref) {
                      setActiveTab("overview");
                      setMobileMenuOpen(false);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    } else {
                      scrollToSection(item.id, item.ref);
                    }
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 border border-transparent"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 px-3 mt-8 mb-3">
            Connected Nodes
          </div>
          <div className="space-y-2 px-3 text-xs">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="flex items-center gap-2">
                <Cpu className="w-3.5 h-3.5 text-zinc-500" /> YOLO11n Engine
              </span>
              <span className="text-emerald-400 font-medium">Ready</span>
            </div>
            <div className="flex items-center justify-between text-zinc-400">
              <span className="flex items-center gap-2">
                <Cloud className="w-3.5 h-3.5 text-zinc-500" /> Firebase RTDB
              </span>
              <span className={results ? "text-emerald-400 font-medium" : "text-zinc-500"}>
                {results ? "Synced" : "Standby"}
              </span>
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-zinc-800/80">
          <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 p-3.5">
            <p className="text-xs font-medium text-zinc-300">Adaptive Signal Control</p>
            <p className="text-[11px] text-zinc-500 mt-1">
              50% Right-Lane Split • B.Tech IT
            </p>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="lg:pl-64">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          {/* TOP HEADER */}
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-zinc-800/80">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-white">
                  Intersection Command Center
                </h1>
                <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                  v1.0
                </span>
              </div>
              <p className="text-sm text-zinc-400 mt-1">
                Real-time YOLO11n right-half lane scoring, paired-corridor routing, and ESP32 signal dispatch.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-medium">
                <span
                  className={`w-2 h-2 rounded-full ${
                    results ? "bg-emerald-400 animate-pulse" : "bg-cyan-400"
                  }`}
                />
                <span className="text-zinc-300">
                  {results ? "Firebase Command Active" : "System Standby"}
                </span>
              </div>

              {(uploadedCount > 0 || results) && (
                <button
                  onClick={resetAll}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
                  title="Clear all feeds and reset"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>
          </header>

          {/* KPI METRIC CARDS */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">Active Green Corridor</span>
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                  <Radio className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <h2 className="text-2xl font-bold text-white uppercase tracking-tight">
                  {greenRoadsList.length > 0
                    ? greenRoadsList.join(" + ")
                    : results?.selected_road || "Awaiting"}
                </h2>
              </div>
              <p className="text-xs text-zinc-500 mt-1.5">
                {results?.selected_road
                  ? `Triggered by ${results.selected_road.toUpperCase()} peak load`
                  : "Paired lane switching enabled"}
              </p>
            </div>

            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">Allocated Green Timer</span>
                <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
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
                  style={{
                    width: results?.green_duration
                      ? `${(timeLeft / results.green_duration) * 100}%`
                      : "0%"
                  }}
                />
              </div>
            </div>

            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">Detected Vehicles</span>
                <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
                  <Gauge className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <h2 className="text-2xl font-bold text-white tabular-nums">
                  {results ? totalSelectedVehicles : "--"}
                </h2>
                <span className="text-xs text-zinc-500 tabular-nums">
                  {totalAllLaneVehicles !== null
                    ? `active side / ${totalAllLaneVehicles} total`
                    : "across 5 lanes -selected side"}
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-1.5">
                50% directional split • YOLO11n
              </p>
            </div>

            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">Firebase / ESP32 Sync</span>
                <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                  <Wifi className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <h2 className="text-2xl font-bold text-white">
                  {results ? "Dispatched" : "Idle"}
                </h2>
              </div>
              <p className="text-xs text-zinc-500 mt-1.5 truncate">
                {results ? "node: traffic_system/current_command" : "Waiting for inference cycle"}
              </p>
            </div>
          </section>

          {/* CAMERA FEED INGESTION */}
          <section
            ref={uploadRef}
            className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-semibold text-white">Camera Feed Ingestion</h2>
                  <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                    {uploadedCount} / 5 Ready
                  </span>
                </div>
                <p className="text-sm text-zinc-400 mt-1">
                  Click any photo to insert or replace, or upload all together. Divider marks the 50% split (right side active).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={bulkInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleBulkUpload(e.target.files)}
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
                  onClick={analyzeTraffic}
                  disabled={analyzing || uploadedCount < 5}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-semibold text-sm transition-all cursor-pointer disabled:cursor-not-allowed shadow-lg shadow-cyan-500/10"
                >
                  {analyzing ? (
                    <>
                      <span className="w-4 h-4 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
                      Running YOLO11n...
                    </>
                  ) : (
                    <>
                      <Activity className="w-4 h-4" />
                      Run Traffic Inference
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
                      handleSingleUpload(e.dataTransfer.files[0], index);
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
                            <span className="text-[10px] text-zinc-600 mt-0.5">Drop or browse</span>
                          </div>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            handleSingleUpload(e.target.files[0], index);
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
                              onClick={(e) => openPreview(e, index)}
                              className="p-1.5 rounded-lg bg-zinc-800/90 hover:bg-cyan-500/20 hover:text-cyan-300 text-zinc-300 transition-colors cursor-pointer"
                              title="Preview in native resolution"
                              aria-label={`Preview ${road.label}`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => removeImage(e, index)}
                              className="p-1.5 rounded-lg bg-zinc-800/90 hover:bg-rose-500/20 hover:text-rose-300 text-zinc-300 transition-colors cursor-pointer"
                              title="Delete image"
                              aria-label={`Delete ${road.label}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <select
                            value={index}
                            onChange={(e) => assignToRoad(index, Number(e.target.value))}
                            className="w-fit bg-zinc-900 border border-zinc-700/80 rounded-lg px-2 py-1 text-xs font-medium text-zinc-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
                            title="Assign to road"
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

          {/* TELEMETRY & SIGNAL MATRIX */}
          <section
            ref={analysisRef}
            className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div>
                <h2 className="text-lg font-semibold text-white">Lane Telemetry & Signal Matrix</h2>
                <p className="text-sm text-zinc-400 mt-0.5">
                  Selected right-side vehicle counts, full-frame totals, congestion density, and paired green-wave state.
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
                    <th className="py-3.5 px-4">Corridor</th>
                    <th className="py-3.5 px-4">Selected Side Count</th>
                    <th className="py-3.5 px-4">Total Vehicles</th>
                    <th className="py-3.5 px-4">Congestion Density</th>
                    <th className="py-3.5 px-4">Routing Role</th>
                    <th className="py-3.5 px-4 text-right">Signal State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-sm">
                  {ROADS.map((road) => {
                    const sideCount = results
                      ? results?.vehicle_counts?.[road.key] ?? 0
                      : "--";
                    const totalCount = results
                      ? results?.total_vehicle_counts?.[road.key] ?? "--"
                      : "--";
                    const density = results?.traffic_density?.[road.key];
                    const signal = results?.signals?.[road.key] || "PENDING";
                    const isPrimary = results?.selected_road === road.key;
                    const isPaired = !isPrimary && greenRoadsList.includes(road.key);

                    return (
                      <tr
                        key={road.key}
                        className="hover:bg-zinc-800/30 transition-colors"
                      >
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
                            <span className="text-zinc-500">Unassigned</span>
                          ) : isPrimary ? (
                            <span className="text-cyan-400 font-medium">Primary Trigger</span>
                          ) : isPaired ? (
                            <span className="text-emerald-400 font-medium">Paired Corridor</span>
                          ) : (
                            <span className="text-zinc-500">Holding Queue</span>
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

          {/* PIPELINE STATUS */}
          <section
            ref={architectureRef}
            className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-6"
          >
            <div className="flex items-center gap-2 mb-4">
              <Layers className="w-4 h-4 text-cyan-400" />
              <h2 className="text-base font-semibold text-white">Hardware & Cloud Pipeline</h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {[
                { name: "React Admin UI", status: "Active", active: true },
                { name: "FastAPI Gateway", status: analyzing ? "Processing" : "Connected", active: true },
                { name: "YOLO11n Detector", status: results ? "Inferred" : "Loaded", active: true },
                { name: "Firebase RTDB", status: results ? "Written" : "Standby", active: !!results },
                { name: "ESP32 Signal Node", status: results ? "Command Queued" : "Awaiting Payload", active: !!results }
              ].map((node, idx, arr) => (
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
                  {idx < arr.length - 1 && (
                    <ArrowRight className="w-4 h-4 text-zinc-600 hidden sm:block" />
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* NATIVE-RESOLUTION ZOOM PREVIEW MODAL */}
      {activePreview && activePreviewRoad && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/90 backdrop-blur-md flex flex-col"
          onClick={() => setPreviewIndex(null)}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-zinc-900 border-b border-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center gap-2.5">
                <span className="text-sm font-bold text-white">{activePreviewRoad.label}</span>
                <span className="text-xs text-zinc-400">{activePreviewRoad.zone}</span>
                {activePreview.naturalWidth > 0 && (
                  <span className="px-2 py-0.5 rounded bg-zinc-800 text-[11px] font-mono text-cyan-400">
                    {activePreview.naturalWidth} × {activePreview.naturalHeight} px
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 truncate max-w-md mt-0.5">
                {activePreview.name} • {activePreview.sizeKB} KB
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setZoomMode("fit");
                  setPan({ x: 0, y: 0 });
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  zoomMode === "fit"
                    ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30"
                    : "bg-zinc-800 text-zinc-300 border-zinc-700 hover:text-white"
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Fit
              </button>

              <button
                type="button"
                onClick={() => {
                  setZoomMode("native");
                  setPan({ x: 0, y: 0 });
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  zoomMode === "native"
                    ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30"
                    : "bg-zinc-800 text-zinc-300 border-zinc-700 hover:text-white"
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5" />
                100% Native
              </button>

              <button
                type="button"
                onClick={() => {
                  setZoomMode("200");
                  setPan({ x: 0, y: 0 });
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  zoomMode === "200"
                    ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30"
                    : "bg-zinc-800 text-zinc-300 border-zinc-700 hover:text-white"
                }`}
              >
                <ZoomOut className="w-3.5 h-3.5" />
                200%
              </button>

              <button
                type="button"
                onClick={(e) => removeImage(e, previewIndex)}
                className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 cursor-pointer ml-1"
                title="Delete image"
                aria-label="Delete image"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setPreviewIndex(null)}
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
              if (!wasDraggedRef.current) setPreviewIndex(null);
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
                src={activePreview.preview}
                alt={activePreviewRoad.label}
                draggable={false}
                style={
                  zoomMode === "native" && activePreview.naturalWidth
                    ? {
                        width: `${activePreview.naturalWidth}px`,
                        height: `${activePreview.naturalHeight}px`,
                        maxWidth: "none"
                      }
                    : zoomMode === "200" && activePreview.naturalWidth
                    ? {
                        width: `${activePreview.naturalWidth * 2}px`,
                        height: `${activePreview.naturalHeight * 2}px`,
                        maxWidth: "none"
                      }
                    : undefined
                }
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
      )}
    </div>
  );
}

export default App;