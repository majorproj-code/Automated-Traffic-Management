import json
import os
import time
import traceback
from pathlib import Path
from typing import List

import cv2
import firebase_admin
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from firebase_admin import credentials, db
from ultralytics import YOLO


# =================================
# 1. INITIALIZE FASTAPI & FIREBASE
# =================================

app = FastAPI(
    title="AI Smart Traffic Management API",
    description="YOLO11n Vehicle Detection and Adaptive Traffic Control",
    version="1.0"
)

BASE_DIR = Path(__file__).resolve().parent

firebase_creds_env = os.getenv("FIREBASE_CREDENTIALS")

if not firebase_admin._apps:
    if firebase_creds_env:
        cred_dict = json.loads(firebase_creds_env)
        cred = credentials.Certificate(cred_dict)
    else:
        cred_path = BASE_DIR / "firebase-service-account.json"
        if not cred_path.exists():
            raise FileNotFoundError(f"Firebase key not found: {cred_path}")
        cred = credentials.Certificate(str(cred_path))

    firebase_admin.initialize_app(
        cred,
        {
            "databaseURL": "https://automated-traffic-manage-3cdc9-default-rtdb.firebaseio.com/"
        }
    )


# =================================
# 2. CORS CONFIGURATION
# =================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://automated-traffic.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =================================
# 3. LOAD YOLO MODEL
# =================================

MODEL_PATH = (
    BASE_DIR.parent
    / "ai_model"
    / "runs"
    / "detect"
    / "train-2"
    / "weights"
    / "best.pt"
)

if not MODEL_PATH.exists():
    raise FileNotFoundError(
        f"YOLO model not found: {MODEL_PATH}. "
        "Update MODEL_PATH to your actual best.pt location."
    )

model = YOLO(str(MODEL_PATH))
print("YOLO11n model loaded successfully!")


# =================================
# 4. TRAFFIC DENSITY & SIGNAL LOGIC
# =================================

def calculate_density(count: int) -> str:
    if count <= 1:
        return "LOW"
    elif count <= 2:
        return "MEDIUM"
    elif count <= 3:
        return "HIGH"
    else:
        return "VERY HIGH"


def calculate_green_duration(density: str) -> int:
    durations = {
        "LOW": 15,
        "MEDIUM": 20,
        "HIGH": 30,
        "VERY HIGH": 45
    }
    return durations.get(density, 0)


# =================================
# 5. MAIN ANALYSIS API
# =================================

@app.post("/api/analyze")
async def analyze_traffic(files: List[UploadFile] = File(...)):
    try:
        # STEP 1: Validate five uploaded images
        if len(files) != 5:
            raise HTTPException(
                status_code=400,
                detail="Please upload exactly 5 road images."
            )

        vehicle_counts = {}
        total_counts = {}
        traffic_density = {}
        road_names = ["road1", "road2", "road3", "road4", "road5"]

        # STEP 2: YOLO vehicle detection
        for road, file in zip(road_names, files):
            image_bytes = await file.read()
            image_array = np.frombuffer(image_bytes, dtype=np.uint8)
            image = cv2.imdecode(image_array, cv2.IMREAD_COLOR)

            if image is None:
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid image for {road}"
                )

            results = model.predict(
                source=image,
                conf=0.20,
                verbose=False
            )

            img_height, img_width = image.shape[:2]
            mid_x = img_width / 2

            count = 0
            total_count = 0
            boxes = results[0].boxes

            if boxes is not None:
                total_count = len(boxes)
                for box in boxes:
                    x1, y1, x2, y2 = box.xyxy[0].tolist()
                    center_x = (x1 + x2) / 2

                    # Right-half count
                    if center_x > mid_x:
                        count += 1

            vehicle_counts[road] = count
            total_counts[road] = total_count
            traffic_density[road] = calculate_density(count)


        # STEP 3: Road pairing configuration
        PAIR_MAP = {
            "road1": ["road1", "road3"],
            "road2": ["road2", "road4"],
            "road3": ["road3", "road5"],
            "road4": ["road4", "road2"],
            "road5": ["road5", "road3"]
        }

        # STEP 4: Select maximum traffic road
        max_count = max(vehicle_counts.values())

        if max_count > 0:
            selected_road = max(vehicle_counts, key=vehicle_counts.get)
            green_roads = PAIR_MAP[selected_road]
        else:
            selected_road = None
            green_roads = []

        # STEP 5: Generate signal status
        signals = {
            road: ("GREEN" if road in green_roads else "RED")
            for road in road_names
        }

        # STEP 6: Calculate dynamic green duration
        if selected_road is not None:
            green_duration = calculate_green_duration(traffic_density[selected_road])
        else:
            green_duration = 0

        # STEP 7: Prepare Firebase data
        firebase_data = {
            "command_id": int(time.time() * 1000),
            "vehicle_counts": vehicle_counts,
            "traffic_density": traffic_density,
            "selected_road": selected_road,
            "green_roads": green_roads,
            "green_duration": green_duration,
            "signals": signals,
            "status": "PENDING"
        }

        # STEP 8: Send data to Firebase
        try:
            db.reference("traffic_system/current_command").set(firebase_data)
        except Exception as e:
            print("FIREBASE WRITE ERROR:", repr(e))
            traceback.print_exc()
            raise HTTPException(
                status_code=500,
                detail=f"Firebase error: {str(e)}"
            )

        # STEP 9: Return results to React
        return {
            "status": "success",
            "vehicle_counts": vehicle_counts,
            "total_vehicle_counts": total_counts,
            "traffic_density": traffic_density,
            "selected_road": selected_road,
            "green_roads": green_roads,
            "green_duration": green_duration,
            "signals": signals,
            "message": "AI analysis completed and Firebase updated."
        }

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=f"Server error: {str(e)}"
        )