import base64
import json
import os
import time
import traceback
from pathlib import Path
from typing import List

import cv2
import numpy as np
import firebase_admin
from firebase_admin import credentials, db
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from ultralytics import YOLO


# =========================================================
# CONFIGURATION
# =========================================================

BASE_DIR = Path(__file__).resolve().parent

MODEL_PATH = (
    BASE_DIR.parent
    / "ai_model"
    / "runs"
    / "detect"
    / "train-2"
    / "weights"
    / "best.pt"
)

FIREBASE_DATABASE_URL = (
    "https://automated-traffic-manage-3cdc9-default-rtdb.firebaseio.com/"
)

ROAD_NAMES = ["road1", "road2", "road3", "road4", "road5"]
YOLO_CONFIDENCE = 0.40

# OpenCV dark-asphalt thresholds for occupancy estimation
ROAD_MAX_BRIGHTNESS = 125
ROAD_MAX_SATURATION = 140
MORPH_KERNEL_SIZE = 5
MIN_COMPONENT_AREA = 30

DENSITY_THRESHOLDS = {
    "LOW": 20,
    "MEDIUM": 40,
    "HIGH": 65
}

DENSITY_RANK = {
    "LOW": 1,
    "MEDIUM": 2,
    "HIGH": 3,
    "VERY HIGH": 4
}

GREEN_DURATIONS = {
    "LOW": 10,
    "MEDIUM": 15,
    "HIGH": 20,
    "VERY HIGH": 30
}

# 50% right-half detection area (normalized coordinates)
ROAD_ROI = {
    "road1": [(0.50, 0.00), (1.00, 0.00), (1.00, 1.00), (0.50, 1.00)],
    "road2": [(0.50, 0.00), (1.00, 0.00), (1.00, 1.00), (0.50, 1.00)],
    "road3": [(0.50, 0.00), (1.00, 0.00), (1.00, 1.00), (0.50, 1.00)],
    "road4": [(0.50, 0.00), (1.00, 0.00), (1.00, 1.00), (0.50, 1.00)],
    "road5": [(0.50, 0.00), (1.00, 0.00), (1.00, 1.00), (0.50, 1.00)]
}

PAIR_MAP = {
    "road1": ["road1", "road3"],
    "road2": ["road2", "road4"],
    "road3": ["road3", "road5"],
    "road4": ["road4", "road2"],
    "road5": ["road5", "road3"]
}

MORPH_KERNEL = np.ones((MORPH_KERNEL_SIZE, MORPH_KERNEL_SIZE), np.uint8)


# =========================================================
# FASTAPI & FIREBASE INITIALIZATION
# =========================================================

app = FastAPI(
    title="Smart Automated Traffic Management API",
    version="6.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://automated-traffic.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

firebase_ready = False

try:
    if not firebase_admin._apps:
        firebase_creds = os.getenv("FIREBASE_CREDENTIALS")

        if firebase_creds:
            cred_data = (
                json.loads(firebase_creds)
                if firebase_creds.lstrip().startswith("{")
                else firebase_creds
            )
            cred = credentials.Certificate(cred_data)
        else:
            cred_path = BASE_DIR / "firebase-service-account.json"
            cred = credentials.Certificate(str(cred_path))

        firebase_admin.initialize_app(cred, {"databaseURL": FIREBASE_DATABASE_URL})

    firebase_ready = True
    print("Firebase connected successfully.")
except Exception as error:
    print("Firebase initialization failed:", error)
    firebase_ready = False

model = None

try:
    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"YOLO model not found: {MODEL_PATH}")
    model = YOLO(str(MODEL_PATH))
    print("YOLO model loaded successfully.")
except Exception as error:
    print("YOLO model loading failed:", error)


# =========================================================
# IMAGE & ROI HELPERS
# =========================================================

def image_to_base64(image: np.ndarray) -> str | None:
    success, buffer = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, 80])
    if not success:
        return None
    return base64.b64encode(buffer).decode("utf-8")


def decode_image(contents: bytes) -> np.ndarray:
    image_array = np.frombuffer(contents, np.uint8)
    image = cv2.imdecode(image_array, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("Invalid image file.")
    return image


def create_roi_mask(image: np.ndarray, road_name: str) -> tuple[np.ndarray, np.ndarray]:
    height, width = image.shape[:2]
    points = [
        [
            max(0, min(int(x_ratio * width), width - 1)),
            max(0, min(int(y_ratio * height), height - 1))
        ]
        for x_ratio, y_ratio in ROAD_ROI[road_name]
    ]
    polygon = np.array(points, dtype=np.int32)
    mask = np.zeros((height, width), dtype=np.uint8)
    cv2.fillPoly(mask, [polygon], 255)
    return mask, polygon


def crop_to_roi(image: np.ndarray, mask: np.ndarray) -> tuple[np.ndarray, int, int]:
    coords = cv2.findNonZero(mask)
    if coords is None:
        raise ValueError("ROI is empty. Check ROI coordinates.")
    x, y, width, height = cv2.boundingRect(coords)
    return image[y:y + height, x:x + width], x, y


def classify_density(percentage: float) -> str:
    if percentage <= DENSITY_THRESHOLDS["LOW"]:
        return "LOW"
    if percentage <= DENSITY_THRESHOLDS["MEDIUM"]:
        return "MEDIUM"
    if percentage <= DENSITY_THRESHOLDS["HIGH"]:
        return "HIGH"
    return "VERY HIGH"


# =========================================================
# OPENCV OCCUPANCY & YOLO DETECTION
# =========================================================

def remove_small_components(mask: np.ndarray) -> np.ndarray:
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    cleaned = np.zeros_like(mask)
    for label_id in range(1, num_labels):
        if stats[label_id, cv2.CC_STAT_AREA] >= MIN_COMPONENT_AREA:
            cleaned[labels == label_id] = 255
    return cleaned


def calculate_opencv_occupancy(image: np.ndarray, roi_mask: np.ndarray) -> np.ndarray:
    # Estimate non-asphalt pixels inside the ROI as potentially occupied area
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    road_mask = cv2.inRange(
        hsv,
        np.array([0, 0, 0]),
        np.array([180, ROAD_MAX_SATURATION, ROAD_MAX_BRIGHTNESS])
    )
    road_mask = cv2.bitwise_and(road_mask, roi_mask)
    road_mask = cv2.morphologyEx(road_mask, cv2.MORPH_OPEN, MORPH_KERNEL)
    road_mask = cv2.morphologyEx(road_mask, cv2.MORPH_CLOSE, MORPH_KERNEL)

    non_road_mask = cv2.bitwise_and(cv2.bitwise_not(road_mask), roi_mask)
    return remove_small_components(non_road_mask)


def detect_vehicles(image: np.ndarray, roi_mask: np.ndarray) -> dict:
    if model is None:
        raise RuntimeError("YOLO model is not loaded.")

    height, width = image.shape[:2]

    # Full-image count for total_vehicle_counts
    full_results = model.predict(source=image, conf=YOLO_CONFIDENCE, verbose=False)
    total_vehicle_count = (
        len(full_results[0].boxes)
        if full_results and full_results[0].boxes is not None
        else 0
    )

    # ROI-cropped inference for selected-side vehicle count and box coordinates
    roi_crop, offset_x, offset_y = crop_to_roi(image, roi_mask)
    roi_results = model.predict(source=roi_crop, conf=YOLO_CONFIDENCE, verbose=False)

    detections = []
    for result in roi_results:
        if result.boxes is None:
            continue

        for box in result.boxes:
            x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
            confidence = float(box.conf[0].cpu().numpy())

            x1 = max(0, min(int(x1 + offset_x), width - 1))
            y1 = max(0, min(int(y1 + offset_y), height - 1))
            x2 = max(0, min(int(x2 + offset_x), width - 1))
            y2 = max(0, min(int(y2 + offset_y), height - 1))

            if x2 <= x1 or y2 <= y1:
                continue

            center_x = (x1 + x2) // 2
            center_y = (y1 + y2) // 2
            if roi_mask[center_y, center_x] == 0:
                continue

            detections.append({
                "x1": x1,
                "y1": y1,
                "x2": x2,
                "y2": y2,
                "confidence": round(confidence, 3)
            })

    return {
        "selected_vehicle_count": len(detections),
        "total_vehicle_count": total_vehicle_count,
        "detections": detections
    }


def combine_occupancy_masks(
    opencv_mask: np.ndarray,
    roi_mask: np.ndarray,
    detections: list
) -> np.ndarray:
    combined = opencv_mask.copy()
    for det in detections:
        box_mask = np.zeros_like(roi_mask)
        cv2.rectangle(box_mask, (det["x1"], det["y1"]), (det["x2"], det["y2"]), 255, -1)
        combined = cv2.bitwise_or(combined, cv2.bitwise_and(box_mask, roi_mask))
    return cv2.bitwise_and(combined, roi_mask)


def calculate_density_percentage(roi_mask: np.ndarray, occupied_mask: np.ndarray) -> float:
    total_roi_pixels = cv2.countNonZero(roi_mask)
    if total_roi_pixels == 0:
        return 0.0
    occupied_pixels = cv2.countNonZero(occupied_mask)
    return round(min((occupied_pixels / total_roi_pixels) * 100, 100.0), 2)


# =========================================================
# PREVIEW GENERATORS
# =========================================================

def create_roi_preview(image: np.ndarray, polygon: np.ndarray) -> np.ndarray:
    preview = image.copy()
    overlay = preview.copy()
    cv2.fillPoly(overlay, [polygon], (0, 255, 0))
    preview = cv2.addWeighted(overlay, 0.20, preview, 0.80, 0)
    cv2.polylines(preview, [polygon], True, (0, 255, 0), 3)
    cv2.putText(
        preview,
        "SELECTED DETECTION AREA",
        (20, 35),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        (0, 255, 0),
        2
    )
    return preview


def create_density_preview(
    image: np.ndarray,
    roi_mask: np.ndarray,
    occupied_mask: np.ndarray
) -> np.ndarray:
    green_overlay = np.zeros_like(image)
    green_overlay[:, :, 1] = 255
    selected_area = cv2.bitwise_and(green_overlay, green_overlay, mask=roi_mask)

    red_overlay = np.zeros_like(image)
    red_overlay[:, :, 2] = 255
    occupied_area = cv2.bitwise_and(red_overlay, red_overlay, mask=occupied_mask)

    preview = cv2.addWeighted(image, 1.0, selected_area, 0.15, 0)
    return cv2.addWeighted(preview, 1.0, occupied_area, 0.45, 0)


def create_annotated_preview(
    image: np.ndarray,
    polygon: np.ndarray,
    detections: list,
    road_name: str,
    vehicle_count: int,
    density_percentage: float
) -> np.ndarray:
    preview = image.copy()
    cv2.polylines(preview, [polygon], True, (0, 255, 0), 3)

    for det in detections:
        cv2.rectangle(preview, (det["x1"], det["y1"]), (det["x2"], det["y2"]), (0, 0, 255), 2)
        cv2.putText(
            preview,
            f"Car {det['confidence']}",
            (det["x1"], max(20, det["y1"] - 8)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            (0, 0, 255),
            2
        )

    header_text = (
        f"{road_name.upper()} | "
        f"Vehicles: {vehicle_count} | "
        f"Density: {density_percentage}%"
    )
    cv2.rectangle(preview, (0, 0), (preview.shape[1], 45), (30, 30, 30), -1)
    cv2.putText(
        preview,
        header_text,
        (10, 30),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.65,
        (255, 255, 255),
        2
    )
    return preview


# =========================================================
# ROAD & SIGNAL DECISION LOGIC
# =========================================================

def analyze_road(image: np.ndarray, road_name: str) -> dict:
    roi_mask, polygon = create_roi_mask(image, road_name)
    opencv_mask = calculate_opencv_occupancy(image, roi_mask)
    yolo_data = detect_vehicles(image, roi_mask)

    combined_mask = combine_occupancy_masks(opencv_mask, roi_mask, yolo_data["detections"])
    density_percentage = calculate_density_percentage(roi_mask, combined_mask)
    density_level = classify_density(density_percentage)

    selected_count = yolo_data["selected_vehicle_count"]
    roi_preview = create_roi_preview(image, polygon)
    density_preview = create_density_preview(image, roi_mask, combined_mask)
    annotated_preview = create_annotated_preview(
        image,
        polygon,
        yolo_data["detections"],
        road_name,
        selected_count,
        density_percentage
    )

    return {
        "vehicle_count": selected_count,
        "total_vehicle_count": yolo_data["total_vehicle_count"],
        "density_percentage": density_percentage,
        "density_level": density_level,
        "previews": {
            "original": image_to_base64(image),
            "roi_preview": image_to_base64(roi_preview),
            "density_mask": image_to_base64(density_preview),
            "annotated": image_to_base64(annotated_preview)
        }
    }


def select_traffic_signal(density_percentages: dict, traffic_density: dict) -> dict:
    # Pick the road with highest area occupancy density; tie-break by density level then percentage
    selected_road = max(
        density_percentages,
        key=lambda road: (
            DENSITY_RANK.get(traffic_density.get(road, "LOW"), 0),
            density_percentages[road]
        )
    )

    density_level = traffic_density[selected_road]
    green_duration = GREEN_DURATIONS[density_level]
    green_roads = PAIR_MAP[selected_road]
    signals = {
        road: ("GREEN" if road in green_roads else "RED")
        for road in density_percentages
    }

    return {
        "selected_road": selected_road,
        "density_level": density_level,
        "green_roads": green_roads,
        "green_duration": green_duration,
        "signals": signals
    }


# =========================================================
# ROUTES
# =========================================================

@app.get("/")
def root():
    return {
        "message": "Smart Automated Traffic Management API",
        "version": "6.0",
        "model_loaded": model is not None,
        "firebase_connected": firebase_ready
    }


@app.get("/api/health")
def health():
    return {
        "status": "running",
        "model_loaded": model is not None,
        "firebase_connected": firebase_ready
    }


@app.post("/api/analyze")
async def analyze_traffic(files: List[UploadFile] = File(...)):
    start_time = time.time()

    if model is None:
        raise HTTPException(
            status_code=500,
            detail="YOLO model is not loaded. Check model path."
        )

    if len(files) != len(ROAD_NAMES):
        raise HTTPException(
            status_code=400,
            detail="Please upload exactly five road images."
        )

    vehicle_counts = {}
    total_vehicle_counts = {}
    density_percentages = {}
    traffic_density = {}
    road_previews = {}

    try:
        for road_name, uploaded_file in zip(ROAD_NAMES, files):
            contents = await uploaded_file.read()
            if not contents:
                raise ValueError(f"{road_name} image is empty.")

            image = decode_image(contents)
            road_result = analyze_road(image, road_name)

            vehicle_counts[road_name] = road_result["vehicle_count"]
            total_vehicle_counts[road_name] = road_result["total_vehicle_count"]
            density_percentages[road_name] = road_result["density_percentage"]
            traffic_density[road_name] = road_result["density_level"]
            road_previews[road_name] = road_result["previews"]

        signal_result = select_traffic_signal(density_percentages, traffic_density)
        processing_time = round(time.time() - start_time, 2)

        if firebase_ready:
            firebase_data = {
                "command_id": int(time.time() * 1000),
                "vehicle_counts": vehicle_counts,
                "total_vehicle_counts": total_vehicle_counts,
                "density_percentages": density_percentages,
                "traffic_density": traffic_density,
                "selected_road": signal_result["selected_road"],
                "green_roads": signal_result["green_roads"],
                "green_duration": signal_result["green_duration"],
                "signals": signal_result["signals"],
                "status": "PENDING",
                "timestamp": int(time.time())
            }
            try:
                db.reference("traffic_system/current_command").set(firebase_data)
            except Exception as firebase_error:
                print("Firebase write failed:", firebase_error)

        return {
            "status": "success",
            "vehicle_counts": vehicle_counts,
            "total_vehicle_counts": total_vehicle_counts,
            "density_percentages": density_percentages,
            "traffic_density": traffic_density,
            "selected_road": signal_result["selected_road"],
            "selected_density_level": signal_result["density_level"],
            "green_roads": signal_result["green_roads"],
            "green_duration": signal_result["green_duration"],
            "signals": signal_result["signals"],
            "road_previews": road_previews,
            "processing_time": processing_time,
            "message": "Traffic analysis completed successfully."
        }

    except HTTPException:
        raise
    except Exception as error:
        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=f"Traffic analysis failed: {str(error)}"
        )