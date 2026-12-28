/* ========== IMAGE ZOOM & PAN ========== */
let imageZoom = 1;
let imagePanX = 0;
let imagePanY = 0;
let isPanning = false;
let panStartX = 0;
let panStartY = 0;
let activePanPointerId = null;
let panRafPending = false;
// True until someone zooms or moves the view. Until then the photo is fitted again whenever its panel changes size.
let photoIsWhole = true;

const imageContainer = document.querySelector('.image-canvas-container');
if (imageContainer) {
  imageContainer.style.touchAction = 'none';
}

// Use centralized tool accessor from image-layers.js
function getActiveTool() {
  return window.getCurrentTool ? window.getCurrentTool() : 
    ((window.drawingRouter && drawingRouter.state && drawingRouter.state.tool) || 'pan');
}

imageContainer.addEventListener('wheel', (e) => {
  if (imageLayers.length === 0) return;
  
  e.preventDefault();
  
  const delta = e.deltaY > 0 ? 0.9 : 1.1;
  const newZoom = Math.max(0.1, Math.min(imageZoom * delta, 10));
  
  const rect = imageCanvas.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;
  
  imagePanX = mouseX - (mouseX - imagePanX) * (newZoom / imageZoom);
  imagePanY = mouseY - (mouseY - imagePanY) * (newZoom / imageZoom);
  
  imageZoom = newZoom;
  photoIsWhole = false;
  updateImageTransform();
}, { passive: false });

function isNonMousePointerEvent(event) {
  return event
    && typeof event.type === 'string'
    && event.type.startsWith('pointer')
    && event.pointerType
    && event.pointerType !== 'mouse';
}

function startImagePan(e) {
  // Pan only for presses on the photo canvas itself (the drawing overlay forwards presses on its
  // empty background there). A press on a drawn shape or a note bubbles up here too, and must
  // move only that item.
  if (e.target !== imageCanvas) return;
  const tool = getActiveTool();
  const leftClick = e.button === 0;
  const midClick = e.button === 1;
  
  // Check if we're using a drawing tool
  const isDrawingTool = window.drawingRouter && typeof window.drawingRouter.isDrawingTool === 'function' 
    ? window.drawingRouter.isDrawingTool(tool) 
    : false;
  
  // Only pan if: middle click OR (left click AND pan tool AND not drawing tool AND not dragging/resizing)
  if ((midClick || (leftClick && tool === 'pan' && !isDrawingTool)) && !isDraggingLayer && !isResizingLayer && !isRotatingLayer) {
    e.preventDefault();
    isPanning = true;
    panStartX = e.clientX - imagePanX;
    panStartY = e.clientY - imagePanY;
    imageContainer.classList.add('panning');
  }
}

function moveImagePan(e) {
  if (isPanning) {
    e.preventDefault();
    imagePanX = e.clientX - panStartX;
    imagePanY = e.clientY - panStartY;
    photoIsWhole = false;
    if (!panRafPending) {
      panRafPending = true;
      requestAnimationFrame(() => {
        panRafPending = false;
        updateImageTransform();
      });
    }
  }
}

function finishImagePan() {
  if (isPanning || activePanPointerId !== null) {
    isPanning = false;
    activePanPointerId = null;
    imageContainer.classList.remove('panning');
  }
}

imageContainer.addEventListener('mousedown', (e) => {
  startImagePan(e);
});

imageContainer.addEventListener('pointerdown', (e) => {
  if (!isNonMousePointerEvent(e)) return;
  activePanPointerId = e.pointerId;
  e.preventDefault();
  if (typeof imageContainer.setPointerCapture === 'function') {
    try {
      imageContainer.setPointerCapture(e.pointerId);
    } catch (_err) {
      // Ignore capture failures; global listeners still clean up pan state.
    }
  }
  startImagePan(e);
});

imageContainer.addEventListener('mousemove', (e) => {
  moveImagePan(e);
});

imageContainer.addEventListener('pointermove', (e) => {
  if (!isNonMousePointerEvent(e)) return;
  if (activePanPointerId !== null && e.pointerId !== activePanPointerId) return;
  e.preventDefault();
  moveImagePan(e);
});

imageContainer.addEventListener('mouseup', () => {
  finishImagePan();
});

imageContainer.addEventListener('pointerup', (e) => {
  if (!isNonMousePointerEvent(e)) return;
  if (activePanPointerId !== null && e.pointerId !== activePanPointerId) return;
  e.preventDefault();
  finishImagePan();
});

imageContainer.addEventListener('pointercancel', (e) => {
  if (!isNonMousePointerEvent(e)) return;
  if (activePanPointerId !== null && e.pointerId !== activePanPointerId) return;
  e.preventDefault();
  finishImagePan();
});

window.addEventListener('mouseup', () => {
  if (isPanning) {
    finishImagePan();
  }
}, true);

window.addEventListener('pointerup', (e) => {
  if (!isNonMousePointerEvent(e)) return;
  if (activePanPointerId !== null && e.pointerId !== activePanPointerId) return;
  finishImagePan();
}, true);

window.addEventListener('pointercancel', (e) => {
  if (!isNonMousePointerEvent(e)) return;
  if (activePanPointerId !== null && e.pointerId !== activePanPointerId) return;
  finishImagePan();
}, true);

window.addEventListener('blur', () => {
  finishImagePan();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    finishImagePan();
  }
});

imageContainer.addEventListener('mouseleave', () => {
  if (isPanning || activePanPointerId !== null) {
    finishImagePan();
  }
});

imageContainer.addEventListener('dblclick', (e) => {
  if (e.target === imageContainer) resetImageZoom();
});

function updateImageTransform() {
  if (typeof markProjectDirty === 'function') markProjectDirty();
  redrawAllLayers();
  syncImageOverlay();
}

// The buttons on the photo, for phones and for anyone without a wheel: zooms around the middle of the panel.
function zoomPhoto(factor) {
  const rect = imageCanvas.getBoundingClientRect();
  const newZoom = Math.max(0.1, Math.min(imageZoom * factor, 10));
  imagePanX = rect.width / 2 - (rect.width / 2 - imagePanX) * (newZoom / imageZoom);
  imagePanY = rect.height / 2 - (rect.height / 2 - imagePanY) * (newZoom / imageZoom);
  imageZoom = newZoom;
  photoIsWhole = false;
  updateImageTransform();
}

// "Whole photo": the zoom at which every photo that is shown fits into the panel, in the middle. Only the view
// changes, so drawings and pins stay where they are on the photo.
function resetImageZoom() {
  const { width, height } = imageCanvas;
  const corners = imageLayers.filter((layer) => layer.visible).flatMap((layer) =>
    [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => layerCoordsToWorld({ x: x * layer.image.width, y: y * layer.image.height }, layer)));
  imageZoom = 1;
  imagePanX = 0;
  imagePanY = 0;
  if (corners.length && width && height) {
    const xs = corners.map((p) => p.x), ys = corners.map((p) => p.y);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    imageZoom = Math.max(0.1, Math.min(0.95 * Math.min(width / (right - left), height / (bottom - top)), 10));
    imagePanX = width / 2 - (left + right) / 2 * imageZoom;
    imagePanY = height / 2 - (top + bottom) / 2 * imageZoom;
  }
  photoIsWhole = true;
  updateImageTransform();
}

function syncImageOverlay() {
  if (!window.drawingRouter || !drawingRouter.konvaManager) return;
  const panel = drawingRouter.konvaManager.getPanel('image');
  if (!panel || typeof panel.applyViewportTransform !== 'function') return;
  panel.applyViewportTransform({
    scaleX: imageZoom,
    scaleY: imageZoom,
    translateX: imagePanX,
    translateY: imagePanY
  });
  if (typeof syncStickyNotesWithImageLayer === 'function') syncStickyNotesWithImageLayer();
}

// Sync will be called after drawingRouter is initialized and when images are loaded/transformed
