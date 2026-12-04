
import os
import time
import base64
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

YOLO_CONFIDENCE = 0.40

# OpenCV occupancy settings.
# Tune these after inspecting the density previews.
ROAD_MAX_BRIGHTNESS = 125
ROAD_MAX_SATURATION = 140
MORPH_KERNEL_SIZE = 5
MIN_COMPONENT_AREA = 30

DENSITY_THRESHOLDS = {
    "LOW": 20,
    "MEDIUM": 40,
    "HIGH": 65
}

GREEN_DURATIONS = {
    "LOW": 15,
    "MEDIUM": 20,
    "HIGH": 30,
    "VERY HIGH": 45
}


# =========================================================
# ORIGINAL ROI COORDINATES - PRESERVED
# =========================================================

ROAD_ROI = {
    "road1": [
        (0.50, 0.00),
        (1.00, 0.00),
        (1.00, 1.00),
        (0.50, 1.00)
    ],
    "road2": [
        (0.50, 0.00),
        (1.00, 0.00),
        (1.00, 1.00),
        (0.50, 1.00)
    ],
    "road3": [
        (0.50, 0.00),
        (1.00, 0.00),
        (1.00, 1.00),
        (0.50, 1.00)
    ],
    "road4": [
        (0.50, 0.00),
        (1.00, 0.00),
        (1.00, 1.00),
        (0.50, 1.00)
    ],
    "road5": [
        (0.50, 0.00),
        (1.00, 0.00),
        (1.00, 1.00),
        (0.50, 1.00)
    ]
}


# =========================================================
# SIGNAL MOVEMENT MAPPING - PRESERVED
# =========================================================

PAIR_MAP = {
    "road1": ["road1", "road3"],
    "road2": ["road2", "road4"],
    "road3": ["road3", "road5"],
    "road4": ["road4", "road2"],
    "road5": ["road5", "road3"]
}


# =========================================================
# FASTAPI
# =========================================================

app = FastAPI(
    title="AI Smart Traffic Management API",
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


# =========================================================
# FIREBASE INITIALIZATION
# =========================================================

firebase_ready = False

try:
    if not firebase_admin._apps:

        credentials_path = os.getenv("FIREBASE_CREDENTIALS")

        if credentials_path:
            cred = credentials.Certificate(credentials_path)
        else:
            credentials_path = BASE_DIR / "firebase-service-account.json"
            cred = credentials.Certificate(str(credentials_path))

        firebase_admin.initialize_app(
            cred,
            {"databaseURL": FIREBASE_DATABASE_URL}
        )

    firebase_ready = True
    print("Firebase connected successfully.")

except Exception as error:
    print("Firebase initialization failed:", error)
    firebase_ready = False


# =========================================================
# YOLO MODEL
# =========================================================

model = None

try:
    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"YOLO model not found: {MODEL_PATH}"
        )

    model = YOLO(str(MODEL_PATH))
    print("YOLO model loaded successfully.")

except Exception as error:
    print("YOLO model loading failed:", error)


# =========================================================
# IMAGE UTILITIES
# =========================================================

def image_to_base64(image):

    success, buffer = cv2.imencode(
        ".jpg",
        image,
        [cv2.IMWRITE_JPEG_QUALITY, 80]
    )

    if not success:
        return None

    return base64.b64encode(buffer).decode("utf-8")


def decode_image(contents):

    image_array = np.frombuffer(contents, np.uint8)
    image = cv2.imdecode(image_array, cv2.IMREAD_COLOR)

    if image is None:
        raise ValueError("Invalid image file.")

    return image


# =========================================================
# ROI UTILITIES
# =========================================================

def get_roi_polygon(image, road_name):

    height, width = image.shape[:2]

    normalized_points = ROAD_ROI[road_name]

    points = []

    for x_ratio, y_ratio in normalized_points:

        x = int(x_ratio * width)
        y = int(y_ratio * height)

        x = max(0, min(x, width - 1))
        y = max(0, min(y, height - 1))

        points.append([x, y])

    return np.array(points, dtype=np.int32)


def create_roi_mask(image, road_name):

    height, width = image.shape[:2]

    polygon = get_roi_polygon(image, road_name)

    mask = np.zeros(
        (height, width),
        dtype=np.uint8
    )

    cv2.fillPoly(
        mask,
        [polygon],
        255
    )

    return mask, polygon


def crop_to_roi(image, mask):

    coordinates = cv2.findNonZero(mask)

    if coordinates is None:
        raise ValueError("ROI is empty. Check ROI coordinates.")

    x, y, width, height = cv2.boundingRect(coordinates)

    cropped_image = image[
        y:y + height,
        x:x + width
    ]

    cropped_mask = mask[
        y:y + height,
        x:x + width
    ]

    return cropped_image, cropped_mask, x, y


# =========================================================
# DENSITY CLASSIFICATION
# =========================================================

def classify_density(percentage):

    if percentage <= DENSITY_THRESHOLDS["LOW"]:
        return "LOW"

    elif percentage <= DENSITY_THRESHOLDS["MEDIUM"]:
        return "MEDIUM"

    elif percentage <= DENSITY_THRESHOLDS["HIGH"]:
        return "HIGH"

    return "VERY HIGH"


# =========================================================
# OPENCV OCCUPANCY DETECTION
# =========================================================

def remove_small_components(mask):

    count, labels, stats, centroids = (
        cv2.connectedComponentsWithStats(
            mask,
            connectivity=8
        )
    )

    cleaned = np.zeros_like(mask)

    for i in range(1, count):

        area = stats[i, cv2.CC_STAT_AREA]

        if area >= MIN_COMPONENT_AREA:
            cleaned[labels == i] = 255

    return cleaned


def create_road_surface_mask(image, roi_mask):
    """
    Identify pixels that look like dark asphalt.

    White = probable road surface.
    Black = not classified as dark asphalt.
    """

    hsv = cv2.cvtColor(
        image,
        cv2.COLOR_BGR2HSV
    )

    road_mask = cv2.inRange(
        hsv,
        np.array([0, 0, 0]),
        np.array([
            180,
            ROAD_MAX_SATURATION,
            ROAD_MAX_BRIGHTNESS
        ])
    )

    # Never analyse pixels outside the ROI.
    road_mask = cv2.bitwise_and(
        road_mask,
        roi_mask
    )

    kernel = np.ones(
        (MORPH_KERNEL_SIZE, MORPH_KERNEL_SIZE),
        np.uint8
    )

    road_mask = cv2.morphologyEx(
        road_mask,
        cv2.MORPH_OPEN,
        kernel
    )

    road_mask = cv2.morphologyEx(
        road_mask,
        cv2.MORPH_CLOSE,
        kernel
    )

    return road_mask


def calculate_opencv_occupancy(image, roi_mask):
    """
    Estimate potentially occupied pixels independently
    of YOLO class detection.

    Non-dark pixels inside the ROI are treated as
    potentially occupied regions.
    """

    road_mask = create_road_surface_mask(
        image,
        roi_mask
    )

    non_road_mask = cv2.bitwise_and(
        cv2.bitwise_not(road_mask),
        roi_mask
    )

    non_road_mask = remove_small_components(
        non_road_mask
    )

    return {
        "road_mask": road_mask,
        "occupied_mask": non_road_mask
    }


# =========================================================
# YOLO VEHICLE DETECTION INSIDE ROI
# =========================================================

def detect_vehicles_inside_roi(image, road_name):

    if model is None:
        raise RuntimeError("YOLO model is not loaded.")

    roi_mask, polygon = create_roi_mask(
        image,
        road_name
    )

    roi_crop, cropped_mask, offset_x, offset_y = crop_to_roi(
        image,
        roi_mask
    )

    results = model.predict(
        source=roi_crop,
        conf=YOLO_CONFIDENCE,
        verbose=False
    )

    detections = []

    height, width = image.shape[:2]

    for result in results:

        if result.boxes is None:
            continue

        for box in result.boxes:

            x1, y1, x2, y2 = (
                box.xyxy[0].cpu().numpy()
            )

            confidence = float(
                box.conf[0].cpu().numpy()
            )

            # Convert crop coordinates to full-image coordinates.
            x1 = int(x1 + offset_x)
            y1 = int(y1 + offset_y)
            x2 = int(x2 + offset_x)
            y2 = int(y2 + offset_y)

            x1 = max(0, min(x1, width - 1))
            x2 = max(0, min(x2, width - 1))
            y1 = max(0, min(y1, height - 1))
            y2 = max(0, min(y2, height - 1))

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
        "vehicle_count": len(detections),
        "detections": detections,
        "roi_mask": roi_mask,
        "polygon": polygon
    }


# =========================================================
# COMBINE OPENCV + YOLO OCCUPANCY
# =========================================================

def combine_occupancy_masks(
    opencv_mask,
    roi_mask,
    detections
):
    """
    Combine OpenCV occupied pixels with YOLO boxes.

    OR operation prevents double-counting overlapping pixels.
    """

    combined_mask = opencv_mask.copy()

    height, width = roi_mask.shape

    for detection in detections:

        x1 = detection["x1"]
        y1 = detection["y1"]
        x2 = detection["x2"]
        y2 = detection["y2"]

        box_mask = np.zeros_like(roi_mask)

        cv2.rectangle(
            box_mask,
            (x1, y1),
            (x2, y2),
            255,
            -1
        )

        # Restrict every YOLO box to the ROI.
        box_mask = cv2.bitwise_and(
            box_mask,
            roi_mask
        )

        combined_mask = cv2.bitwise_or(
            combined_mask,
            box_mask
        )

    return cv2.bitwise_and(
        combined_mask,
        roi_mask
    )


def calculate_density_percentage(
    roi_mask,
    occupied_mask
):

    total_roi_pixels = cv2.countNonZero(
        roi_mask
    )

    occupied_pixels = cv2.countNonZero(
        occupied_mask
    )

    if total_roi_pixels == 0:
        return 0.0

    percentage = (
        occupied_pixels / total_roi_pixels
    ) * 100

    return round(
        min(percentage, 100),
        2
    )


# =========================================================
# PREVIEW GENERATION
# =========================================================

def create_roi_preview(image, polygon):

    preview = image.copy()
    overlay = preview.copy()

    cv2.fillPoly(
        overlay,
        [polygon],
        (0, 255, 0)
    )

    preview = cv2.addWeighted(
        overlay,
        0.20,
        preview,
        0.80,
        0
    )

    cv2.polylines(
        preview,
        [polygon],
        True,
        (0, 255, 0),
        3
    )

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
    image,
    roi_mask,
    occupied_mask
):

    preview = image.copy()

    # Green = selected ROI.
    green_overlay = np.zeros_like(image)
    green_overlay[:, :, 1] = 255

    selected_area = cv2.bitwise_and(
        green_overlay,
        green_overlay,
        mask=roi_mask
    )

    preview = cv2.addWeighted(
        preview,
        1.0,
        selected_area,
        0.15,
        0
    )

    # Red = potentially occupied pixels.
    red_overlay = np.zeros_like(image)
    red_overlay[:, :, 2] = 255

    occupied_area = cv2.bitwise_and(
        red_overlay,
        red_overlay,
        mask=occupied_mask
    )

    preview = cv2.addWeighted(
        preview,
        1.0,
        occupied_area,
        0.45,
        0
    )

    return preview


def create_annotated_preview(
    image,
    analysis,
    road_name
):

    preview = image.copy()

    cv2.polylines(
        preview,
        [analysis["polygon"]],
        True,
        (0, 255, 0),
        3
    )

    for detection in analysis["detections"]:

        x1 = detection["x1"]
        y1 = detection["y1"]
        x2 = detection["x2"]
        y2 = detection["y2"]

        cv2.rectangle(
            preview,
            (x1, y1),
            (x2, y2),
            (0, 0, 255),
            2
        )

        cv2.putText(
            preview,
            f"Car {detection['confidence']}",
            (x1, max(20, y1 - 8)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            (0, 0, 255),
            2
        )

    text = (
        f"{road_name.upper()} | "
        f"Vehicles: {analysis['vehicle_count']} | "
        f"Density: {analysis['density_percentage']}%"
    )

    cv2.rectangle(
        preview,
        (0, 0),
        (preview.shape[1], 45),
        (30, 30, 30),
        -1
    )

    cv2.putText(
        preview,
        text,
        (10, 30),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.65,
        (255, 255, 255),
        2
    )

    return preview


# =========================================================
# ANALYSE ONE ROAD
# =========================================================

def analyze_road(image, road_name):

    # 1. Create the original fixed ROI.
    roi_mask, polygon = create_roi_mask(
        image,
        road_name
    )

    # 2. OpenCV estimates occupied pixels.
    opencv_result = calculate_opencv_occupancy(
        image,
        roi_mask
    )

    # 3. YOLO detects trained vehicle classes.
    yolo_result = detect_vehicles_inside_roi(
        image,
        road_name
    )

    # 4. Combine both masks.
    combined_mask = combine_occupancy_masks(
        opencv_result["occupied_mask"],
        roi_mask,
        yolo_result["detections"]
    )

    # 5. Calculate final occupancy percentage.
    density_percentage = calculate_density_percentage(
        roi_mask,
        combined_mask
    )

    density_level = classify_density(
        density_percentage
    )

    analysis_data = {
        "vehicle_count": yolo_result["vehicle_count"],
        "density_percentage": density_percentage,
        "density_level": density_level,
        "detections": yolo_result["detections"],
        "polygon": polygon
    }

    # 6. Generate previews.
    roi_preview = create_roi_preview(
        image,
        polygon
    )

    density_preview = create_density_preview(
        image,
        roi_mask,
        combined_mask
    )

    annotated_preview = create_annotated_preview(
        image,
        analysis_data,
        road_name
    )

    return {
        "vehicle_count": yolo_result["vehicle_count"],
        "density_percentage": density_percentage,
        "density_level": density_level,
        "detections": yolo_result["detections"],
        "roi_preview": image_to_base64(roi_preview),
        "density_mask": image_to_base64(density_preview),
        "annotated": image_to_base64(annotated_preview)
    }


# =========================================================
# SELECT TRAFFIC SIGNAL
# =========================================================

def select_traffic_signal(density_percentages):

    selected_road = max(
        density_percentages,
        key=density_percentages.get
    )

    selected_density = density_percentages[
        selected_road
    ]

    density_level = classify_density(
        selected_density
    )

    green_duration = GREEN_DURATIONS[
        density_level
    ]

    green_roads = PAIR_MAP[
        selected_road
    ]

    signals = {}

    for road in density_percentages:

        if road in green_roads:
            signals[road] = "GREEN"
        else:
            signals[road] = "RED"

    return {
        "selected_road": selected_road,
        "density_level": density_level,
        "green_roads": green_roads,
        "green_duration": green_duration,
        "signals": signals
    }


# =========================================================
# HEALTH ENDPOINTS
# =========================================================

@app.get("/")
def root():

    return {
        "message": "AI Smart Traffic Management API",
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


# =========================================================
# MAIN ANALYSIS API
# =========================================================

@app.post("/api/analyze")
async def analyze_traffic(
    files: List[UploadFile] = File(...)
):

    start_time = time.time()

    if model is None:
        raise HTTPException(
            status_code=500,
            detail="YOLO model is not loaded. Check model path."
        )

    if len(files) != 5:
        raise HTTPException(
            status_code=400,
            detail="Please upload exactly five road images."
        )

    road_names = [
        "road1",
        "road2",
        "road3",
        "road4",
        "road5"
    ]

    vehicle_counts = {}
    density_percentages = {}
    traffic_density = {}
    road_previews = {}

    try:

        for road_name, uploaded_file in zip(
            road_names,
            files
        ):

            contents = await uploaded_file.read()

            if not contents:
                raise ValueError(
                    f"{road_name} image is empty."
                )

            image = decode_image(contents)

            result = analyze_road(
                image,
                road_name
            )

            vehicle_counts[road_name] = (
                result["vehicle_count"]
            )

            density_percentages[road_name] = (
                result["density_percentage"]
            )

            traffic_density[road_name] = (
                result["density_level"]
            )

            road_previews[road_name] = {
                "original": image_to_base64(image),
                "roi_preview": result["roi_preview"],
                "density_mask": result["density_mask"],
                "annotated": result["annotated"]
            }

        # Select road with highest estimated occupancy.
        signal_result = select_traffic_signal(
            density_percentages
        )

        processing_time = round(
            time.time() - start_time,
            2
        )

        response_data = {
            "status": "success",
            "vehicle_counts": vehicle_counts,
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

        # Firebase control data.
        # Preview images are not sent to Firebase.

        if firebase_ready:

            firebase_data = {
                "command_id": int(time.time() * 1000),
                "vehicle_counts": vehicle_counts,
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
                db.reference(
                    "traffic_system/current_command"
                ).set(firebase_data)

            except Exception as firebase_error:
                print(
                    "Firebase write failed:",
                    firebase_error
                )

        return response_data

    except HTTPException:
        raise

    except Exception as error:

        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail=f"Traffic analysis failed: {str(error)}"
        )
