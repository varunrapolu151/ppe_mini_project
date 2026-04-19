import os
import cv2
import uuid
import json
import base64
import numpy as np
from flask import Flask, request, jsonify, render_template, send_from_directory
from werkzeug.utils import secure_filename
from datetime import datetime

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100MB max
app.config['UPLOAD_FOLDER'] = os.path.join('static', 'uploads')

ALLOWED_IMAGE_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp', 'bmp'}
ALLOWED_VIDEO_EXTENSIONS = {'mp4', 'avi', 'mov', 'mkv', 'webm'}

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# PPE class colors (BGR for OpenCV)
CLASS_COLORS = {
    'Helmet':     (0, 200, 255),
    'Safety Vest':(0, 165, 255),
    'Gloves':     (0, 255, 128),
    'No Helmet':  (0, 0, 255),
    'Person':     (255, 200, 0),
    'NO-Hardhat': (0, 0, 255),
    'Hardhat':    (0, 200, 255),
    'NO-Safety Vest': (50, 50, 255),
    'NO-Gloves':  (100, 0, 255),
}

DEFAULT_COLOR = (0, 120, 255)

# Attempt to load YOLO model
model = None
try:
    from ultralytics import YOLO
    model_path = 'best.pt'
    if os.path.exists(model_path):
        model = YOLO(model_path)
        print(f"[INFO] YOLO model loaded from {model_path}")
    else:
        print("[WARN] best.pt not found. Using mock detection mode.")
except ImportError:
    print("[WARN] Ultralytics not installed. Using mock detection mode.")


def allowed_file(filename, allowed_set):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_set


def get_color(label):
    for key in CLASS_COLORS:
        if key.lower() in label.lower():
            return CLASS_COLORS[key]
    return DEFAULT_COLOR


def draw_detections(image, detections):
    """Draw bounding boxes and labels on image."""
    for det in detections:
        x1, y1, x2, y2 = int(det['x1']), int(det['y1']), int(det['x2']), int(det['y2'])
        label = det.get('label', 'Object')
        conf = det.get('confidence', 0.0)
        color = get_color(label)

        # Draw filled rectangle for label background
        text = f"{label} {conf:.0%}"
        font = cv2.FONT_HERSHEY_SIMPLEX
        font_scale = 0.55
        thickness = 2
        (tw, th), baseline = cv2.getTextSize(text, font, font_scale, thickness)

        # Bounding box
        cv2.rectangle(image, (x1, y1), (x2, y2), color, 2)

        # Label background
        label_y = max(y1 - 5, th + 5)
        cv2.rectangle(image, (x1, label_y - th - baseline - 4), (x1 + tw + 6, label_y + 2), color, -1)

        # Label text
        cv2.putText(image, text, (x1 + 3, label_y - baseline), font, font_scale, (255, 255, 255), thickness)

    return image


def run_yolo_detection(image_np):
    """Run YOLO model on numpy image array."""
    results = model(image_np, verbose=False)
    detections = []
    for r in results:
        boxes = r.boxes
        if boxes is None:
            continue
        for box in boxes:
            x1, y1, x2, y2 = box.xyxy[0].tolist()
            conf = float(box.conf[0])
            cls_id = int(box.cls[0])
            label = r.names.get(cls_id, f"Class {cls_id}")
            detections.append({
                'label': label,
                'confidence': round(conf, 3),
                'x1': round(x1), 'y1': round(y1),
                'x2': round(x2), 'y2': round(y2),
            })
    return detections


def mock_detection(image_np):
    """Generate realistic mock detections when no model is available."""
    h, w = image_np.shape[:2]
    detections = []
    mock_items = [
        {'label': 'Helmet',      'confidence': 0.94, 'x1': int(w*0.2), 'y1': int(h*0.05), 'x2': int(w*0.45), 'y2': int(h*0.35)},
        {'label': 'Safety Vest', 'confidence': 0.88, 'x1': int(w*0.15), 'y1': int(h*0.35), 'x2': int(w*0.50), 'y2': int(h*0.80)},
        {'label': 'No Helmet',   'confidence': 0.82, 'x1': int(w*0.55), 'y1': int(h*0.05), 'x2': int(w*0.85), 'y2': int(h*0.38)},
        {'label': 'Gloves',      'confidence': 0.76, 'x1': int(w*0.55), 'y1': int(h*0.60), 'x2': int(w*0.80), 'y2': int(h*0.85)},
    ]
    # Only include items that fit in the image
    for item in mock_items:
        if item['x2'] <= w and item['y2'] <= h:
            detections.append(item)
    return detections


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/detect/image', methods=['POST'])
def detect_image():
    if 'file' not in request.files:
        return jsonify({'error': 'No file uploaded'}), 400

    file = request.files['file']
    if not file or not allowed_file(file.filename, ALLOWED_IMAGE_EXTENSIONS):
        return jsonify({'error': 'Invalid image file'}), 400

    try:
        # Read image
        file_bytes = np.frombuffer(file.read(), np.uint8)
        image = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
        if image is None:
            return jsonify({'error': 'Could not decode image'}), 400

        # Run detection
        if model is not None:
            detections = run_yolo_detection(image)
        else:
            detections = mock_detection(image)

        # Draw detections
        annotated = draw_detections(image.copy(), detections)

        # Encode result as base64
        _, buffer = cv2.imencode('.jpg', annotated, [cv2.IMWRITE_JPEG_QUALITY, 92])
        img_b64 = base64.b64encode(buffer).decode('utf-8')

        # Summary stats
        label_counts = {}
        for d in detections:
            label_counts[d['label']] = label_counts.get(d['label'], 0) + 1

        return jsonify({
            'success': True,
            'image': f'data:image/jpeg;base64,{img_b64}',
            'detections': detections,
            'total': len(detections),
            'label_counts': label_counts,
            'mode': 'model' if model else 'demo',
            'timestamp': datetime.now().isoformat(),
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/detect/video', methods=['POST'])
def detect_video():
    if 'file' not in request.files:
        return jsonify({'error': 'No file uploaded'}), 400

    file = request.files['file']
    if not file or not allowed_file(file.filename, ALLOWED_VIDEO_EXTENSIONS):
        return jsonify({'error': 'Invalid video file'}), 400

    try:
        uid = str(uuid.uuid4())[:8]
        filename = secure_filename(f"{uid}_{file.filename}")
        input_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        output_filename = f"out_{filename.rsplit('.', 1)[0]}.mp4"
        output_path = os.path.join(app.config['UPLOAD_FOLDER'], output_filename)

        file.save(input_path)

        cap = cv2.VideoCapture(input_path)
        if not cap.isOpened():
            return jsonify({'error': 'Cannot open video'}), 400

        fps = cap.get(cv2.CAP_PROP_FPS) or 25
        width  = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

        fourcc = cv2.VideoWriter_fourcc(*'mp4v')
        out = cv2.VideoWriter(output_path, fourcc, fps, (width, height))

        all_detections = []
        frame_count = 0
        max_frames = min(total_frames, 300)  # Cap at 300 frames for performance

        while frame_count < max_frames:
            ret, frame = cap.read()
            if not ret:
                break

            if model is not None:
                dets = run_yolo_detection(frame)
            else:
                # Only mock-detect on every 10th frame for performance
                if frame_count % 10 == 0:
                    dets = mock_detection(frame)
                else:
                    dets = []

            all_detections.extend(dets)
            annotated_frame = draw_detections(frame.copy(), dets)
            out.write(annotated_frame)
            frame_count += 1

        cap.release()
        out.release()

        # Clean up input
        if os.path.exists(input_path):
            os.remove(input_path)

        # Label summary
        label_counts = {}
        for d in all_detections:
            label_counts[d['label']] = label_counts.get(d['label'], 0) + 1

        return jsonify({
            'success': True,
            'video_url': f'/static/uploads/{output_filename}',
            'total': len(all_detections),
            'frames_processed': frame_count,
            'label_counts': label_counts,
            'mode': 'model' if model else 'demo',
            'timestamp': datetime.now().isoformat(),
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/static/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)