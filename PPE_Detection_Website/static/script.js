/* =============================================
   AI PPE DETECTION SYSTEM - script.js
   ============================================= */

// ===== LABEL COLORS (matching backend) =====
const LABEL_COLORS = {
  'helmet':       '#39a0ff',
  'hardhat':      '#39a0ff',
  'safety vest':  '#ff9140',
  'vest':         '#ff9140',
  'gloves':       '#00e676',
  'no helmet':    '#ff1744',
  'no-hardhat':   '#ff1744',
  'no-safety vest':'#ff5252',
  'no-gloves':    '#e040fb',
  'person':       '#ffeb3b',
};

function getLabelColor(label) {
  const lower = (label || '').toLowerCase();
  for (const [key, color] of Object.entries(LABEL_COLORS)) {
    if (lower.includes(key)) return color;
  }
  return '#39a0ff';
}

// ===== NAV TABS =====
const navLinks = document.querySelectorAll('.nav-link');
const sections = document.querySelectorAll('.detection-section');

navLinks.forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const tab = link.dataset.tab;

    navLinks.forEach(l => l.classList.remove('active'));
    sections.forEach(s => s.classList.remove('active'));

    link.classList.add('active');
    const target = document.getElementById(`${tab}-section`);
    if (target) target.classList.add('active');
  });
});

// ===== TOAST =====
function showToast(message, type = 'info', duration = 4000) {
  const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', warning: 'fa-triangle-exclamation', info: 'fa-circle-info' };
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ===== LOADING =====
let progressInterval = null;

function showLoading(message = 'ANALYZING...') {
  document.getElementById('loader-msg').textContent = message;
  document.getElementById('loading-overlay').style.display = 'flex';
  document.getElementById('progress-bar').style.width = '0%';
  document.getElementById('det-status').textContent = 'PROCESSING';
  document.getElementById('det-status').style.color = 'var(--orange-light)';

  let progress = 0;
  progressInterval = setInterval(() => {
    progress = Math.min(progress + Math.random() * 8, 88);
    document.getElementById('progress-bar').style.width = `${progress}%`;
  }, 200);
}

function hideLoading() {
  clearInterval(progressInterval);
  document.getElementById('progress-bar').style.width = '100%';
  setTimeout(() => {
    document.getElementById('loading-overlay').style.display = 'none';
  }, 300);
}

// ===== DASHBOARD CARD UPDATER =====
function updateDashboard(data) {
  const total = data.total || 0;
  const labelCounts = data.label_counts || {};

  // Total
  animateCount('total-detections', total);

  // Status
  const statusEl = document.getElementById('det-status');
  if (total > 0) {
    statusEl.textContent = 'COMPLETE';
    statusEl.style.color = 'var(--green)';
  } else {
    statusEl.textContent = 'NO DETECT';
    statusEl.style.color = 'var(--text-muted)';
  }

  // Helmets
  let helmetCount = 0;
  let vestCount = 0;
  let violationCount = 0;
  for (const [label, count] of Object.entries(labelCounts)) {
    const lower = label.toLowerCase();
    if (lower.includes('helmet') || lower.includes('hardhat')) {
      if (!lower.includes('no')) helmetCount += count;
      else violationCount += count;
    }
    if (lower.includes('vest') && !lower.includes('no')) vestCount += count;
    if (lower.startsWith('no') || lower.startsWith('no-')) violationCount++;
  }

  animateCount('helmet-count', helmetCount);
  animateCount('vest-count', vestCount);
  animateCount('violation-count', violationCount);
}

function animateCount(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = parseInt(el.textContent) || 0;
  const steps = 20;
  let step = 0;
  const interval = setInterval(() => {
    step++;
    const val = Math.round(start + (target - start) * (step / steps));
    el.textContent = val;
    if (step >= steps) { el.textContent = target; clearInterval(interval); }
  }, 25);
}

// ===== RENDER DETECTION LABELS =====
function renderLabels(containerId, detections) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';

  if (!detections || detections.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted);font-size:13px;grid-column:1/-1;padding:8px">No detections found.</p>';
    return;
  }

  detections.forEach((det, i) => {
    const color = getLabelColor(det.label);
    const conf = Math.round((det.confidence || 0) * 100);
    const item = document.createElement('div');
    item.className = 'label-item';
    item.style.animationDelay = `${i * 0.04}s`;
    item.innerHTML = `
      <div class="label-dot" style="background:${color};box-shadow:0 0 6px ${color}80"></div>
      <div class="label-info">
        <span class="label-name">${det.label}</span>
        <span class="label-conf">${conf}% confidence</span>
        <div class="label-conf-bar">
          <div class="label-conf-fill" style="width:${conf}%;background:${color}"></div>
        </div>
      </div>
    `;
    container.appendChild(item);
  });
}

// ===== IMAGE DETECTION =====
const imageInput    = document.getElementById('image-input');
const imageDropZone = document.getElementById('image-drop-zone');
const imagePreviewWrap = document.getElementById('image-preview-wrap');
const imagePreview  = document.getElementById('image-preview');
const btnDetectImage = document.getElementById('btn-detect-image');
const clearImageBtn = document.getElementById('clear-image');

let selectedImageFile = null;

function setImageFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast('Please select a valid image file.', 'error');
    return;
  }
  selectedImageFile = file;
  const url = URL.createObjectURL(file);
  imagePreview.src = url;
  imageDropZone.style.display = 'none';
  imagePreviewWrap.style.display = 'block';
  btnDetectImage.disabled = false;
  showToast(`Image loaded: ${file.name}`, 'success');
}

imageDropZone.addEventListener('click', () => imageInput.click());
imageInput.addEventListener('change', e => { if (e.target.files[0]) setImageFile(e.target.files[0]); });

imageDropZone.addEventListener('dragover', e => { e.preventDefault(); imageDropZone.classList.add('drag-over'); });
imageDropZone.addEventListener('dragleave', () => imageDropZone.classList.remove('drag-over'));
imageDropZone.addEventListener('drop', e => {
  e.preventDefault();
  imageDropZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) setImageFile(file);
});

clearImageBtn.addEventListener('click', () => {
  selectedImageFile = null;
  imageInput.value = '';
  imageDropZone.style.display = 'flex';
  imagePreviewWrap.style.display = 'none';
  btnDetectImage.disabled = true;
  document.getElementById('image-result-content').style.display = 'none';
  document.getElementById('image-result-placeholder').style.display = 'flex';
  document.getElementById('image-labels').style.display = 'none';
});

btnDetectImage.addEventListener('click', async () => {
  if (!selectedImageFile) return;

  const formData = new FormData();
  formData.append('file', selectedImageFile);

  showLoading('SCANNING IMAGE...');
  btnDetectImage.disabled = true;

  try {
    const res = await fetch('/detect/image', { method: 'POST', body: formData });
    const data = await res.json();
    hideLoading();

    if (!res.ok || data.error) {
      showToast(data.error || 'Detection failed.', 'error');
      return;
    }

    document.getElementById('result-image').src = data.image;
    document.getElementById('image-result-placeholder').style.display = 'none';
    document.getElementById('image-result-content').style.display = 'block';
    document.getElementById('image-labels').style.display = 'block';
    renderLabels('image-labels-grid', data.detections);
    updateDashboard(data);

    const modeMsg = data.mode === 'demo' ? ' (Demo mode — place best.pt to use real model)' : '';
    showToast(`Detected ${data.total} object(s)${modeMsg}`, data.total > 0 ? 'success' : 'warning');

  } catch (err) {
    hideLoading();
    showToast('Error connecting to server.', 'error');
    console.error(err);
  } finally {
    btnDetectImage.disabled = false;
  }
});

// ===== VIDEO DETECTION =====
const videoInput     = document.getElementById('video-input');
const videoDropZone  = document.getElementById('video-drop-zone');
const videoPreviewWrap = document.getElementById('video-preview-wrap');
const videoPreview   = document.getElementById('video-preview');
const btnDetectVideo = document.getElementById('btn-detect-video');
const clearVideoBtn  = document.getElementById('clear-video');

let selectedVideoFile = null;

function setVideoFile(file) {
  if (!file || !file.type.startsWith('video/')) {
    showToast('Please select a valid video file.', 'error');
    return;
  }
  selectedVideoFile = file;
  videoPreview.src = URL.createObjectURL(file);
  videoDropZone.style.display = 'none';
  videoPreviewWrap.style.display = 'block';
  btnDetectVideo.disabled = false;
  showToast(`Video loaded: ${file.name}`, 'success');
}

videoDropZone.addEventListener('click', () => videoInput.click());
videoInput.addEventListener('change', e => { if (e.target.files[0]) setVideoFile(e.target.files[0]); });

videoDropZone.addEventListener('dragover', e => { e.preventDefault(); videoDropZone.classList.add('drag-over'); });
videoDropZone.addEventListener('dragleave', () => videoDropZone.classList.remove('drag-over'));
videoDropZone.addEventListener('drop', e => {
  e.preventDefault();
  videoDropZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) setVideoFile(file);
});

clearVideoBtn.addEventListener('click', () => {
  selectedVideoFile = null;
  videoInput.value = '';
  videoDropZone.style.display = 'flex';
  videoPreviewWrap.style.display = 'none';
  btnDetectVideo.disabled = true;
  document.getElementById('video-result-content').style.display = 'none';
  document.getElementById('video-result-placeholder').style.display = 'flex';
  document.getElementById('video-labels').style.display = 'none';
});

btnDetectVideo.addEventListener('click', async () => {
  if (!selectedVideoFile) return;

  const formData = new FormData();
  formData.append('file', selectedVideoFile);

  showLoading('PROCESSING VIDEO...');
  btnDetectVideo.disabled = true;

  try {
    const res = await fetch('/detect/video', { method: 'POST', body: formData });
    const data = await res.json();
    hideLoading();

    if (!res.ok || data.error) {
      showToast(data.error || 'Detection failed.', 'error');
      return;
    }

    const resultVideo = document.getElementById('result-video');
    resultVideo.src = data.video_url;
    const dlBtn = document.getElementById('video-download-btn');
    dlBtn.href = data.video_url;
    dlBtn.download = 'ppe_detection_result.mp4';

    document.getElementById('video-result-placeholder').style.display = 'none';
    document.getElementById('video-result-content').style.display = 'block';
    document.getElementById('video-labels').style.display = 'block';

    // Show summary labels from label_counts
    const fakeDets = Object.entries(data.label_counts || {}).flatMap(([label, count]) =>
      Array(count).fill({ label, confidence: 0.85 })
    );
    renderLabels('video-labels-grid', fakeDets);
    updateDashboard(data);

    showToast(`Video processed! ${data.total} detections in ${data.frames_processed} frames.`, 'success');

  } catch (err) {
    hideLoading();
    showToast('Error processing video.', 'error');
    console.error(err);
  } finally {
    btnDetectVideo.disabled = false;
  }
});

// ===== WEBCAM =====
const webcamFeed   = document.getElementById('webcam-feed');
const webcamCanvas = document.getElementById('webcam-canvas');
const webcamOverlay = document.getElementById('webcam-overlay');
const scanAnim     = document.getElementById('scan-anim');
const btnStart     = document.getElementById('btn-start-webcam');
const btnCapture   = document.getElementById('btn-capture');
const btnStop      = document.getElementById('btn-stop-webcam');

let webcamStream = null;

btnStart.addEventListener('click', async () => {
  try {
    webcamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    webcamFeed.srcObject = webcamStream;
    webcamOverlay.classList.add('hidden');
    scanAnim.style.display = 'block';
    btnStart.disabled = true;
    btnCapture.disabled = false;
    btnStop.disabled = false;
    showToast('Camera started.', 'success');
  } catch (err) {
    showToast('Could not access camera: ' + err.message, 'error');
  }
});

btnStop.addEventListener('click', () => {
  if (webcamStream) {
    webcamStream.getTracks().forEach(t => t.stop());
    webcamStream = null;
  }
  webcamFeed.srcObject = null;
  webcamOverlay.classList.remove('hidden');
  scanAnim.style.display = 'none';
  btnStart.disabled = false;
  btnCapture.disabled = true;
  btnStop.disabled = true;
  showToast('Camera stopped.', 'info');
});

btnCapture.addEventListener('click', async () => {
  if (!webcamStream) return;

  // Draw current frame to canvas
  const ctx = webcamCanvas.getContext('2d');
  webcamCanvas.width  = webcamFeed.videoWidth;
  webcamCanvas.height = webcamFeed.videoHeight;
  ctx.drawImage(webcamFeed, 0, 0);

  // Convert canvas to blob
  webcamCanvas.toBlob(async (blob) => {
    if (!blob) { showToast('Failed to capture frame.', 'error'); return; }

    const formData = new FormData();
    formData.append('file', blob, 'capture.jpg');

    showLoading('ANALYZING FRAME...');
    btnCapture.disabled = true;

    try {
      const res = await fetch('/detect/image', { method: 'POST', body: formData });
      const data = await res.json();
      hideLoading();

      if (!res.ok || data.error) {
        showToast(data.error || 'Detection failed.', 'error');
        return;
      }

      document.getElementById('webcam-result-image').src = data.image;
      document.getElementById('webcam-result-placeholder').style.display = 'none';
      document.getElementById('webcam-result-content').style.display = 'block';
      document.getElementById('webcam-labels').style.display = 'block';
      renderLabels('webcam-labels-grid', data.detections);
      updateDashboard(data);
      showToast(`Detected ${data.total} object(s) in frame.`, data.total > 0 ? 'success' : 'warning');

    } catch (err) {
      hideLoading();
      showToast('Error during detection.', 'error');
      console.error(err);
    } finally {
      btnCapture.disabled = false;
    }
  }, 'image/jpeg', 0.92);
});

// ===== INIT =====
showToast('AI PPE Detection System initialized.', 'info', 3000);
