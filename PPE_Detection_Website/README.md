# AI PPE Detection System

A professional industrial-grade dashboard for detecting Personal Protective Equipment
(helmets, safety vests, gloves) using YOLOv8 and Flask.

## Project Structure

```
PPE_Detection_Website/
├── app.py                   ← Flask backend
├── requirements.txt
├── best.pt                  ← YOUR YOLOv8 model (place here)
├── templates/
│   └── index.html
└── static/
    ├── style.css
    ├── script.js
    └── uploads/             ← Auto-created for processed files
```

## Setup & Installation

### 1. Install Python dependencies
```bash
pip install -r requirements.txt
```

### 2. Add your YOLOv8 model
Place your trained `best.pt` file in the project root:
```
PPE_Detection_Website/best.pt
```
> **No model?** The system runs in **Demo mode** with simulated detections so you can test the UI immediately.

### 3. Run the application
```bash
python app.py
```

### 4. Open in browser
```
http://localhost:5000
```

## Features

| Feature | Description |
|---|---|
| Image Detection | Upload PNG/JPG/WEBP, get annotated result with bounding boxes |
| Video Detection | Upload MP4/AVI/MOV, get fully annotated processed video |
| Webcam Detection | Live camera feed with frame capture and detection |
| Demo Mode | Works without `best.pt` using mock detections |
| Dashboard Cards | Real-time stats: objects detected, helmets, vests, violations |

## Detected Classes

- **Helmet / Hardhat** — Blue bounding box
- **Safety Vest** — Orange bounding box
- **Gloves** — Green bounding box
- **No Helmet / No-Hardhat** — Red bounding box (violation)
- **No Safety Vest** — Red bounding box (violation)

## API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/` | GET | Main dashboard |
| `/detect/image` | POST | Detect PPE in uploaded image |
| `/detect/video` | POST | Process video with detection |

## Training Your Own Model

Use [Ultralytics YOLOv8](https://docs.ultralytics.com/) with a PPE dataset:
```bash
yolo train model=yolov8n.pt data=ppe.yaml epochs=100 imgsz=640
```
Then place the resulting `best.pt` in the project root.

## Tech Stack

- **Backend**: Python, Flask, Ultralytics YOLOv8, OpenCV
- **Frontend**: HTML5, CSS3 (custom), Vanilla JS
- **Fonts**: Rajdhani, Exo 2, Share Tech Mono
- **Icons**: Font Awesome 6
