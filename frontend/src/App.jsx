import { useState, useEffect, useRef } from "react";
import { API, ROADS } from "./constants/trafficConfig";
import { createImageEntry } from "./utils/imageUtils";
import SidebarNav from "./components/SidebarNav";
import TopHeader from "./components/Header";
import StatusCards from "./components/StatusCards";
import ImageUploadSection from "./components/ImageUploadSection";
import TrafficResultsTable from "./components/TrafficResultsTable";
import DensityPreview from "./components/DensityPreview";
import ImagePreviewModal from "./components/ImagePreviewModal";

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
  const densityRef = useRef(null);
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
      density: densityRef,
      architecture: architectureRef
    };
    if (!section) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      refMap[section]?.current?.scrollIntoView({ behavior: "smooth", block: "start" });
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
    if (previewIndex === index) setPreviewIndex(null);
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
          ? "Cannot connect to FastAPI. Please start the backend."
          : err.message
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const uploadedCount = images.filter(Boolean).length;
  const totalSelectedVehicles = results
    ? Object.values(results.vehicle_counts || {}).reduce((a, b) => a + b, 0)
    : 0;
  const totalAllLaneVehicles = results?.total_vehicle_counts
    ? Object.values(results.total_vehicle_counts).reduce((a, b) => a + b, 0)
    : null;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans antialiased selection:bg-cyan-500/30 selection:text-cyan-200">
      <SidebarNav
        activeTab={activeTab}
        onSelectNav={handleSelectNav}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        hasResults={!!results}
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
              if (images[idx]) setPreviewIndex(idx);
            }}
            onAnalyze={handleAnalyzeTraffic}
          />

          <TrafficResultsTable sectionRef={analysisRef} results={results} />

          <DensityPreview sectionRef={densityRef} results={results} />

          <footer className="text-center text-zinc-500 py-4 text-xs">
            Smart Automated Traffic Management and Adaptive Signal Control System
          </footer>
        </div>
      </main>

      <ImagePreviewModal
        image={previewIndex !== null ? images[previewIndex] : null}
        road={previewIndex !== null ? ROADS[previewIndex] : null}
        onClose={() => setPreviewIndex(null)}
        onDelete={(e) => handleRemoveImage(e, previewIndex)}
      />
    </div>
  );
}