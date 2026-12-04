
import { useState, useEffect, useRef } from "react";
import { API, ROADS } from "./constants/trafficConfig";
import { createImageEntry } from "./utils/imageUtils";

import SidebarNav from "./components/SidebarNav";
import TopHeader from "./components/Header";
import StatusCards from "./components/StatusCards";
import ImageUploadSection from "./components/ImageUploadSection";
import TrafficResultsTable from "./components/TrafficResultsTable";
import ArchitectureFlow from "./components/ArchitectureFlow";
import ImagePreviewModal from "./components/ImagePreviewModal";

const PREVIEW_TABS = [
  { id: "original", label: "Original Image" },
  { id: "density_mask", label: "Density Mask" },
  { id: "annotated", label: "YOLO Analysis" }
];

function DensityPreviewSection({ results }) {
  const [activePreview, setActivePreview] = useState("density_mask");

  if (!results?.road_previews) return null;

  const roadNames = ["road1", "road2", "road3", "road4", "road5"];

  const getDensityColor = (level) => {
    switch (level) {
      case "LOW":
        return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      case "MEDIUM":
        return "text-yellow-400 bg-yellow-500/10 border-yellow-500/20";
      case "HIGH":
        return "text-orange-400 bg-orange-500/10 border-orange-500/20";
      case "VERY HIGH":
        return "text-red-400 bg-red-500/10 border-red-500/20";
      default:
        return "text-zinc-400 bg-zinc-500/10 border-zinc-500/20";
    }
  };

  return (
    <section className="space-y-6 scroll-mt-8">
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
          Visualise how the system processes each road and estimates its
          traffic density.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {roadNames.map((road, index) => {
          const level = results.traffic_density?.[road] || "UNKNOWN";
          const percentage =
            results.density_percentages?.[road] ?? 0;

          return (
            <div
              key={road}
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-4"
            >
              <p className="text-sm text-zinc-400 mb-2">
                Road {index + 1}
              </p>

              <p className="text-2xl font-bold text-white">
                {percentage}%
              </p>

              <div className="w-full h-1.5 rounded-full bg-zinc-800 mt-3 mb-3 overflow-hidden">
                <div
                  className="h-full rounded-full bg-cyan-400"
                  style={{
                    width: `${Math.min(percentage, 100)}%`
                  }}
                />
              </div>

              <span
                className={`inline-flex text-xs px-2 py-1 rounded-md border ${getDensityColor(level)}`}
              >
                {level}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        {PREVIEW_TABS.map((tab) => (
          <button
            key={tab.id}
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {roadNames.map((road, index) => {
          const preview = results.road_previews?.[road];
          const percentage =
            results.density_percentages?.[road] ?? 0;
          const level =
            results.traffic_density?.[road] || "UNKNOWN";

          const imageData = preview?.[activePreview];

          return (
            <div
              key={road}
              className="rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900"
            >
              <div className="p-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-white font-semibold">
                    Road {index + 1}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1">
                    {activePreview === "original"
                      ? "Uploaded road photograph"
                      : activePreview === "density_mask"
                      ? "OpenCV occupancy mask"
                      : "YOLO detection and road regions"}
                  </p>
                </div>

                <span
                  className={`text-xs px-2.5 py-1 rounded-md border ${getDensityColor(level)}`}
                >
                  {percentage}% · {level}
                </span>
              </div>

              <div className="bg-black/40 border-y border-zinc-800 min-h-48 flex items-center justify-center">
                {imageData ? (
                  <img
                    src={`data:image/jpeg;base64,${imageData}`}
                    alt={`Road ${index + 1} ${activePreview}`}
                    className="w-full max-h-[420px] object-contain"
                    loading="lazy"
                  />
                ) : (
                  <p className="text-sm text-zinc-500 p-6">
                    Preview unavailable.
                  </p>
                )}
              </div>

              <div className="p-4 flex justify-between items-center text-xs text-zinc-500">
                <span>
                  Detected cars:{" "}
                  {results.vehicle_counts?.[road] ?? 0}
                </span>
                <span>
                  {activePreview === "density_mask"
                    ? "White = occupied"
                    : activePreview === "annotated"
                    ? "Green boxes = YOLO detections"
                    : "Original input"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
        <p className="text-sm font-semibold text-amber-300 mb-1">
          Density mask interpretation
        </p>
        <p className="text-xs text-zinc-400 leading-relaxed">
          White pixels represent areas counted as occupied by the current
          OpenCV colour and brightness heuristic, including YOLO detection
          boxes. Black pixels represent areas not counted. This is an
          experimental occupancy estimate, not accurate vehicle
          segmentation. Road markings, shadows and lighting can affect
          the result.
        </p>
      </div>
    </section>
  );
}

export default function App() {
  const [images, setImages] = useState(Array(5).fill(null));
  const [analyzing, setAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [previewIndex, setPreviewIndex] = useState(null);

  const uploadRef = useRef(null);
  const analysisRef = useRef(null);
  const architectureRef = useRef(null);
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

  const handleSelectNav = (tabId, section) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);

    const refMap = {
      upload: uploadRef,
      analysis: analysisRef,
      architecture: architectureRef
    };

    if (!section) {
      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    } else {
      refMap[section]?.current?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  };

  const handleSingleUpload = async (file, index) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image.");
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
      setError("Please upload valid images.");
      return;
    }

    setError("");

    const entries = await Promise.all(
      validFiles.map(createImageEntry)
    );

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

            if (
              updated[targetIdx]?.preview &&
              !usedIndices.has(targetIdx)
            ) {
              URL.revokeObjectURL(
                updated[targetIdx].preview
              );
            }
          }

          usedIndices.add(targetIdx);
          updated[targetIdx] = entry;
        });
      }

      return updated;
    });

    setResults(null);
  };

  const handleAssignRoad = (currentIndex, targetIndex) => {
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

  const handleRemoveImage = (e, index) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    setImages((prev) => {
      const updated = [...prev];

      if (updated[index]?.preview) {
        URL.revokeObjectURL(updated[index].preview);
      }

      updated[index] = null;
      return updated;
    });

    if (previewIndex === index) {
      setPreviewIndex(null);
    }

    setResults(null);
  };

  const handleResetAll = () => {
    images.forEach((img) => {
      if (img?.preview) URL.revokeObjectURL(img.preview);
    });

    setImages(Array(5).fill(null));
    setResults(null);
    setError("");
    setTimeLeft(0);
    setPreviewIndex(null);
  };

  const handleAnalyzeTraffic = async () => {
    if (images.some((image) => !image)) {
      setError("Please upload all five road photographs.");
      return;
    }

    setAnalyzing(true);
    setError("");

    try {
      const formData = new FormData();

      images.forEach((image, index) => {
        formData.append(
          "files",
          image.file,
          `road${index + 1}.jpg`
        );
      });

      const response = await fetch(
        `${API}/api/analyze`,
        {
          method: "POST",
          body: formData
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail || "Backend analysis failed."
        );
      }

      if (!data.road_previews) {
        throw new Error(
          "Analysis completed, but image previews were not returned. Check your backend code."
        );
      }

      setResults(data);

      setTimeout(() => {
        document.getElementById("density-preview")?.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }, 100);
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Cannot connect to FastAPI. Please start the backend."
          : err.message
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const uploadedCount = images.filter(Boolean).length;

  const totalSelectedVehicles = results
    ? Object.values(
        results.vehicle_counts || {}
      ).reduce((a, b) => a + b, 0)
    : 0;

  const totalAllLaneVehicles = results?.total_vehicle_counts
    ? Object.values(
        results.total_vehicle_counts
      ).reduce((a, b) => a + b, 0)
    : null;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans antialiased selection:bg-cyan-500/30 selection:text-cyan-200">

      <SidebarNav
        activeTab={activeTab}
        onSelectNav={handleSelectNav}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />

      <main className="lg:pl-64">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">

          <TopHeader
            hasResults={!!results}
            showReset={uploadedCount > 0 || !!results}
            onReset={handleResetAll}
          />

          <StatusCards
            results={results}
            timeLeft={timeLeft}
            totalSelectedVehicles={totalSelectedVehicles}
            totalAllLaneVehicles={totalAllLaneVehicles}
          />

          <ImageUploadSection
            sectionRef={uploadRef}
            images={images}
            analyzing={analyzing}
            results={results}
            error={error}
            onSingleUpload={handleSingleUpload}
            onBulkUpload={handleBulkUpload}
            onRemoveImage={handleRemoveImage}
            onAssignRoad={handleAssignRoad}
            onOpenPreview={(e, idx) => {
              e.preventDefault();
              e.stopPropagation();

              if (images[idx]) {
                setPreviewIndex(idx);
              }
            }}
            onAnalyze={handleAnalyzeTraffic}
          />

          <TrafficResultsTable
            sectionRef={analysisRef}
            results={results}
          />

          {results && (
            <div id="density-preview" className="scroll-mt-6">
              <DensityPreviewSection results={results} />
            </div>
          )}

          <ArchitectureFlow
            sectionRef={architectureRef}
            analyzing={analyzing}
            hasResults={!!results}
          />

          <footer className="text-center text-zinc-500 py-4 text-xs">
            AI-Based Smart Traffic Management and Adaptive Signal Control System
          </footer>

        </div>
      </main>

      <ImagePreviewModal
        image={
          previewIndex !== null
            ? images[previewIndex]
            : null
        }
        road={
          previewIndex !== null
            ? ROADS[previewIndex]
            : null
        }
        onClose={() => setPreviewIndex(null)}
        onDelete={(e) =>
          handleRemoveImage(e, previewIndex)
        }
      />

    </div>
  );
}
