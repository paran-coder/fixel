(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('editorCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const sourceCanvas = document.createElement('canvas');
  const sourceCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const originalCanvas = document.createElement('canvas');
  const originalCtx = originalCanvas.getContext('2d');
  const restoreCanvas = document.createElement('canvas');
  const restoreCtx = restoreCanvas.getContext('2d');

  const DEFAULT_ADJUSTMENTS = Object.freeze({
    brightness: 0,
    contrast: 0,
    saturation: 0,
    temperature: 0,
    blur: 0,
    grayscale: false,
    sepia: false
  });

  const state = {
    hasImage: false,
    filename: 'image',
    mime: 'image/png',
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    tool: null,
    crop: null,
    drawing: false,
    lastPoint: null,
    history: [],
    future: [],
    lockedRatio: true,
    ratio: 1,
    comparing: false,
    maxDimension: 4096,
    historyLimit: 24,
    projectId: null,
    autosaveTimer: null,
    autosaveSuppressed: false,
    watermarkDataUrl: null,
    watermarkImage: null,
    watermarkName: '',
    overlayDraft: null,
    overlayDragOffset: null,
    batchFiles: [],
    batchRunning: false,
    batchWatermarkLogoDataUrl: null,
    batchWatermarkLogoImage: null,
    batchWatermarkLogoName: '',
    aiRunning: false,
    zoom: 1,
    zoomMode: 'fit',
    panStart: null,
    spacePanning: false,
    freePanX: 0,
    freePanY: 0,
    zoomTarget: null,
    zoomAnimationFrame: 0,
    zoomAnchorClient: null
  };

  const imageControls = [
    'resetOriginalBtn', 'rotateLeftBtn', 'rotateRightBtn', 'flipHBtn', 'flipVBtn', 'cropModeBtn',
    'magicBgBtn', 'eraserBtn', 'restoreBtn', 'toleranceRange', 'brushRange', 'widthInput', 'heightInput',
    'lockRatioBtn', 'resizeBtn', 'brightness', 'contrast', 'saturation', 'temperature', 'blur',
    'grayscaleBtn', 'sepiaBtn', 'resetAdjustBtn', 'textInput', 'textSizeInput', 'textColorInput',
    'textWeightSelect', 'textOpacityRange', 'overlayPosition', 'addTextBtn', 'watermarkInput',
    'watermarkScaleRange', 'watermarkOpacityRange', 'canvasBgColor', 'canvasPaddingInput',
    'applyBgBtn', 'addPaddingBtn', 'autoContrastBtn', 'autoWhiteBalanceBtn', 'aiBgBtn',
    'edgeThresholdRange', 'edgeFeatherRange', 'refineEdgeBtn',
    'formatSelect', 'qualityRange', 'stripMeta', 'compareBtn', 'exportBtn', 'saveProjectBtn',
    'exportPresetSelect', 'exportFitSelect', 'exportBgColor', 'exportFillBg',
    'panToolBtn', 'zoomOutBtn', 'fitZoomBtn', 'actualZoomBtn', 'zoomInBtn'
  ].map($);

  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => el.classList.remove('show'), 2100);
  }


  const DB_NAME = 'fixel-free-db';
  const DB_VERSION = 1;
  const PROJECT_STORE = 'projects';
  let projectDbPromise = null;

  function openProjectDb() {
    if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB를 지원하지 않는 브라우저입니다.'));
    if (projectDbPromise) return projectDbPromise;
    projectDbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(PROJECT_STORE)) {
          const store = db.createObjectStore(PROJECT_STORE, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('프로젝트 저장소를 열지 못했습니다.'));
    });
    return projectDbPromise;
  }

  function dbRequest(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('브라우저 저장소 작업에 실패했습니다.'));
    });
  }

  async function dbGetAllProjects() {
    const db = await openProjectDb();
    const tx = db.transaction(PROJECT_STORE, 'readonly');
    const rows = await dbRequest(tx.objectStore(PROJECT_STORE).getAll());
    return rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  async function dbPutProject(project) {
    const db = await openProjectDb();
    const tx = db.transaction(PROJECT_STORE, 'readwrite');
    await dbRequest(tx.objectStore(PROJECT_STORE).put(project));
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('프로젝트를 저장하지 못했습니다.'));
      tx.onabort = () => reject(tx.error || new Error('프로젝트 저장이 중단되었습니다.'));
    });
  }

  async function dbDeleteProject(id) {
    const db = await openProjectDb();
    const tx = db.transaction(PROJECT_STORE, 'readwrite');
    await dbRequest(tx.objectStore(PROJECT_STORE).delete(id));
  }

  async function dbClearProjects() {
    const db = await openProjectDb();
    const tx = db.transaction(PROJECT_STORE, 'readwrite');
    await dbRequest(tx.objectStore(PROJECT_STORE).clear());
  }

  function setAutosaveStatus(text, kind = '') {
    const el = $('autosaveStatus');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('saving', 'saved', 'error');
    if (kind) el.classList.add(kind);
  }

  function createProjectRecord() {
    const thumb = document.createElement('canvas');
    const scale = Math.min(1, 240 / Math.max(1, sourceCanvas.width), 160 / Math.max(1, sourceCanvas.height));
    thumb.width = Math.max(1, Math.round(sourceCanvas.width * scale));
    thumb.height = Math.max(1, Math.round(sourceCanvas.height * scale));
    const tctx = thumb.getContext('2d');
    tctx.drawImage(makeOutputCanvas(), 0, 0, thumb.width, thumb.height);
    return {
      id: state.projectId || (crypto.randomUUID ? crypto.randomUUID() : `project-${Date.now()}-${Math.random().toString(16).slice(2)}`),
      format: 'fixel-autosave',
      version: 5,
      updatedAt: new Date().toISOString(),
      filename: state.filename,
      mime: state.mime,
      source: sourceCanvas.toDataURL('image/png'),
      original: originalCanvas.toDataURL('image/png'),
      adjustments: { ...state.adjustments },
      thumbnail: thumb.toDataURL('image/jpeg', 0.72)
    };
  }

  async function persistAutosave() {
    if (!state.hasImage || state.autosaveSuppressed || state.overlayDraft || state.aiRunning) return;
    setAutosaveStatus('자동 저장 중', 'saving');
    try {
      const project = createProjectRecord();
      state.projectId = project.id;
      await dbPutProject(project);
      const projects = await dbGetAllProjects();
      await Promise.all(projects.slice(6).map((item) => dbDeleteProject(item.id)));
      const time = new Date(project.updatedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
      setAutosaveStatus(`${time} 저장됨`, 'saved');
    } catch (error) {
      console.warn('Autosave failed', error);
      setAutosaveStatus('자동 저장 실패', 'error');
    }
  }

  function scheduleAutosave(delay = 900) {
    if (!state.hasImage || state.autosaveSuppressed) return;
    clearTimeout(state.autosaveTimer);
    setAutosaveStatus('변경 사항 있음');
    state.autosaveTimer = setTimeout(persistAutosave, delay);
  }

  function historyLabelForAdjustment(id) {
    return ({ brightness: '밝기 조절', contrast: '대비 조절', saturation: '채도 조절', temperature: '색온도 조절', blur: '흐림 조절' })[id] || '기본 보정';
  }

  function formatHistoryTime(value) {
    try { return new Date(value).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }); }
    catch (_) { return ''; }
  }

  function updateHistoryPanel() {
    const list = $('historyList');
    if (!list) return;
    list.replaceChildren();
    if (!state.history.length) {
      const empty = document.createElement('p');
      empty.className = 'history-empty';
      empty.textContent = '아직 편집 기록이 없습니다.';
      list.append(empty);
    } else {
      [...state.history].reverse().forEach((item, reverseIndex) => {
        const actualIndex = state.history.length - 1 - reverseIndex;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'history-item';
        button.title = `${item.label || '편집'} 직전 상태로 이동`;
        button.innerHTML = `<span class="history-index">${state.history.length - actualIndex}</span><span class="history-label"></span><span class="history-time"></span>`;
        button.querySelector('.history-label').textContent = item.label || '편집';
        button.querySelector('.history-time').textContent = formatHistoryTime(item.at);
        button.addEventListener('click', async () => {
          const count = state.history.length - actualIndex;
          for (let i = 0; i < count; i += 1) await undo();
        });
        list.append(button);
      });
    }
    $('clearHistoryBtn').disabled = !state.hasImage || state.history.length === 0;
  }

  function setControlsEnabled(enabled) {
    imageControls.forEach((el) => {
      if (el) el.disabled = !enabled;
    });
    $('addWatermarkBtn').disabled = !enabled || !state.watermarkDataUrl;
    $('applyOverlayBtn').disabled = !enabled || !state.overlayDraft;
    $('cancelOverlayBtn').disabled = !enabled || !state.overlayDraft;
    $('workspaceControls').classList.toggle('hidden', !enabled);
    $('undoBtn').disabled = !enabled || state.history.length === 0;
    $('redoBtn').disabled = !enabled || state.future.length === 0;
    $('clearHistoryBtn').disabled = !enabled || state.history.length === 0;
    updateHistoryPanel();
  }

  function filterString() {
    const a = state.adjustments;
    const brightness = Math.max(0, 100 + a.brightness);
    const contrast = Math.max(0, 100 + a.contrast);
    const saturation = Math.max(0, 100 + a.saturation);
    return `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) blur(${a.blur}px) grayscale(${a.grayscale ? 100 : 0}%) sepia(${a.sepia ? 100 : 0}%)`;
  }

  function drawOverlayContent(targetCtx, overlay) {
    if (!overlay) return;
    targetCtx.save();
    targetCtx.globalAlpha = overlay.opacity;
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.imageSmoothingQuality = 'high';

    if (overlay.type === 'text') {
      targetCtx.font = `${overlay.weight} ${overlay.fontSize}px ${overlay.fontFamily}`;
      targetCtx.fillStyle = overlay.color;
      targetCtx.textBaseline = 'top';
      targetCtx.shadowColor = 'rgba(0,0,0,.55)';
      targetCtx.shadowBlur = Math.max(2, overlay.fontSize * 0.09);
      targetCtx.shadowOffsetY = Math.max(1, overlay.fontSize * 0.04);
      overlay.lines.forEach((line, index) => {
        targetCtx.fillText(line, overlay.x, overlay.y + index * overlay.lineHeight);
      });
    } else if (overlay.type === 'logo' && overlay.image) {
      targetCtx.drawImage(overlay.image, overlay.x, overlay.y, overlay.width, overlay.height);
    }
    targetCtx.restore();
  }

  function drawOverlayDraft(targetCtx) {
    const overlay = state.overlayDraft;
    if (!overlay || state.comparing) return;
    drawOverlayContent(targetCtx, overlay);

    const rect = canvas.getBoundingClientRect();
    const unit = sourceCanvas.width / Math.max(1, rect.width || sourceCanvas.width);
    const lineWidth = Math.max(1, unit * 1.5);
    const handle = Math.max(5, unit * 7);
    targetCtx.save();
    targetCtx.globalAlpha = 1;
    targetCtx.shadowColor = 'transparent';
    targetCtx.lineWidth = lineWidth;
    targetCtx.strokeStyle = '#ffffff';
    targetCtx.setLineDash([unit * 7, unit * 5]);
    targetCtx.strokeRect(overlay.x, overlay.y, overlay.width, overlay.height);
    targetCtx.setLineDash([]);
    targetCtx.fillStyle = '#7c5cff';
    for (const [x, y] of [
      [overlay.x, overlay.y],
      [overlay.x + overlay.width, overlay.y],
      [overlay.x, overlay.y + overlay.height],
      [overlay.x + overlay.width, overlay.y + overlay.height]
    ]) {
      targetCtx.fillRect(x - handle / 2, y - handle / 2, handle, handle);
      targetCtx.strokeRect(x - handle / 2, y - handle / 2, handle, handle);
    }
    targetCtx.restore();
  }

  function render() {
    if (!state.hasImage) return;
    canvas.width = sourceCanvas.width;
    canvas.height = sourceCanvas.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (state.comparing) {
      ctx.filter = 'none';
      ctx.drawImage(originalCanvas, 0, 0, canvas.width, canvas.height);
    } else {
      ctx.filter = filterString();
      ctx.drawImage(sourceCanvas, 0, 0);
      ctx.filter = 'none';
      applyTemperature(ctx, canvas.width, canvas.height, state.adjustments.temperature);
      drawOverlayDraft(ctx);
    }
    updateMeta();
    applyZoom();
    scheduleAutosave();
  }

  function checkerboardFitsAxis(axis) {
    if (!state.hasImage) return true;
    const stage = $('canvasStage');
    const checkerboard = $('checkerboard');
    const rect = checkerboard.getBoundingClientRect();
    const size = axis === 'x' ? rect.width : rect.height;
    const viewport = axis === 'x' ? stage.clientWidth : stage.clientHeight;
    return size <= Math.max(1, viewport - 80);
  }

  function applyFreePanTransform() {
    const checkerboard = $('checkerboard');
    checkerboard.style.transform = `translate(${Math.round(state.freePanX * 100) / 100}px, ${Math.round(state.freePanY * 100) / 100}px)`;
  }

  function resetFreePan() {
    state.freePanX = 0;
    state.freePanY = 0;
    applyFreePanTransform();
  }

  function cancelZoomAnimation() {
    if (state.zoomAnimationFrame) cancelAnimationFrame(state.zoomAnimationFrame);
    state.zoomAnimationFrame = 0;
    state.zoomTarget = null;
    state.zoomAnchorClient = null;
  }

  function fitZoomScale() {
    if (!state.hasImage) return 1;
    const stage = $('canvasStage');
    const availableWidth = Math.max(120, stage.clientWidth - 80);
    const availableHeight = Math.max(120, stage.clientHeight - 80);
    return Math.max(0.05, Math.min(1, availableWidth / sourceCanvas.width, availableHeight / sourceCanvas.height));
  }

  function applyZoom({ keepCenter = false, anchorClient = null } = {}) {
    if (!state.hasImage) return;
    const stage = $('canvasStage');
    const checkerboard = $('checkerboard');
    const oldWidth = canvas.getBoundingClientRect().width || sourceCanvas.width;
    const oldHeight = canvas.getBoundingClientRect().height || sourceCanvas.height;
    const centerX = stage.scrollLeft + stage.clientWidth / 2;
    const centerY = stage.scrollTop + stage.clientHeight / 2;

    let pointerAnchor = null;
    if (anchorClient && oldWidth > 0 && oldHeight > 0) {
      const oldRect = checkerboard.getBoundingClientRect();
      if (oldRect.width > 0 && oldRect.height > 0) {
        pointerAnchor = {
          clientX: anchorClient.x,
          clientY: anchorClient.y,
          nx: Math.max(0, Math.min(1, (anchorClient.x - oldRect.left) / oldRect.width)),
          ny: Math.max(0, Math.min(1, (anchorClient.y - oldRect.top) / oldRect.height))
        };
      }
    }

    if (state.zoomMode === 'fit') state.zoom = fitZoomScale();
    state.zoom = Math.max(0.05, Math.min(4, state.zoom));
    const cssWidth = Math.max(1, Math.round(sourceCanvas.width * state.zoom));
    const cssHeight = Math.max(1, Math.round(sourceCanvas.height * state.zoom));
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    checkerboard.style.width = `${cssWidth}px`;
    checkerboard.style.height = `${cssHeight}px`;
    $('zoomValue').textContent = `${Math.round(state.zoom * 100)}%`;
    $('fitZoomBtn').classList.toggle('active', state.zoomMode === 'fit');

    if (pointerAnchor) {
      // Keep the same source-image point under the mouse. Large canvases use
      // native scrolling; canvases smaller than the viewport use a free Pan
      // transform because scrollLeft/scrollTop cannot represent negative space.
      let newRect = checkerboard.getBoundingClientRect();
      let diffX = newRect.left + newRect.width * pointerAnchor.nx - pointerAnchor.clientX;
      let diffY = newRect.top + newRect.height * pointerAnchor.ny - pointerAnchor.clientY;

      if (checkerboardFitsAxis('x')) {
        state.freePanX -= diffX;
      } else {
        if (state.freePanX) state.freePanX = 0;
        stage.scrollLeft += diffX;
      }
      if (checkerboardFitsAxis('y')) {
        state.freePanY -= diffY;
      } else {
        if (state.freePanY) state.freePanY = 0;
        stage.scrollTop += diffY;
      }
      applyFreePanTransform();
    } else if (keepCenter && oldWidth && oldHeight) {
      const ratioX = cssWidth / oldWidth;
      const ratioY = cssHeight / oldHeight;
      stage.scrollLeft = centerX * ratioX - stage.clientWidth / 2;
      stage.scrollTop = centerY * ratioY - stage.clientHeight / 2;
    }
    if (state.crop) updateCropOverlay();
  }

  function setZoom(value, mode = 'custom', options = {}) {
    if (!options.fromAnimation) cancelZoomAnimation();
    state.zoomMode = mode;
    state.zoom = value;
    applyZoom({ keepCenter: !options.anchorClient, anchorClient: options.anchorClient || null });
  }

  function changeZoom(factor, options = {}) {
    setZoom(state.zoom * factor, 'custom', options);
  }

  function queueSmoothZoom(factor, anchorClient) {
    state.zoomMode = 'custom';
    state.zoomAnchorClient = anchorClient;
    const base = state.zoomTarget ?? state.zoom;
    state.zoomTarget = Math.max(0.05, Math.min(4, base * factor));
    if (state.zoomAnimationFrame) return;

    const tick = () => {
      const target = state.zoomTarget ?? state.zoom;
      const distance = target - state.zoom;
      const next = Math.abs(distance) < 0.001
        ? target
        : state.zoom + distance * 0.32;
      state.zoom = next;
      applyZoom({ anchorClient: state.zoomAnchorClient });
      if (Math.abs(target - state.zoom) < 0.001) {
        state.zoom = target;
        applyZoom({ anchorClient: state.zoomAnchorClient });
        state.zoomAnimationFrame = 0;
        state.zoomTarget = null;
        state.zoomAnchorClient = null;
        return;
      }
      state.zoomAnimationFrame = requestAnimationFrame(tick);
    };
    state.zoomAnimationFrame = requestAnimationFrame(tick);
  }

  function applyTemperature(targetCtx, w, h, amount) {
    if (!amount) return;
    const image = targetCtx.getImageData(0, 0, w, h);
    const d = image.data;
    const delta = amount * 0.38;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      d[i] = clamp(d[i] + delta);
      d[i + 2] = clamp(d[i + 2] - delta);
    }
    targetCtx.putImageData(image, 0, 0);
  }

  function clamp(v) {
    return Math.max(0, Math.min(255, v));
  }

  function updateMeta() {
    $('imageMeta').textContent = `${sourceCanvas.width} × ${sourceCanvas.height}px`;
    $('widthInput').value = sourceCanvas.width;
    $('heightInput').value = sourceCanvas.height;
    state.ratio = sourceCanvas.width / sourceCanvas.height;
  }

  function updateAdjustmentUI() {
    for (const key of ['brightness', 'contrast', 'saturation', 'temperature', 'blur']) {
      $(key).value = state.adjustments[key];
      $(`${key}Value`).textContent = state.adjustments[key];
    }
    $('grayscaleBtn').classList.toggle('active', state.adjustments.grayscale);
    $('sepiaBtn').classList.toggle('active', state.adjustments.sepia);
  }

  function isEraseTool(tool) {
    return tool === 'magic-bg' || tool === 'eraser' || tool === 'restore';
  }

  function syncRestoreReference() {
    if (!state.hasImage) return;
    restoreCanvas.width = sourceCanvas.width;
    restoreCanvas.height = sourceCanvas.height;
    restoreCtx.clearRect(0, 0, restoreCanvas.width, restoreCanvas.height);
    restoreCtx.drawImage(sourceCanvas, 0, 0);
  }

  function setTool(tool) {
    const previous = state.tool;
    const next = previous === tool ? null : tool;
    if (next !== 'overlay') {
      if (state.overlayDraft) {
        state.overlayDraft = null;
        state.overlayDragOffset = null;
      }
      $('overlayDraftActions').classList.add('hidden');
      $('applyOverlayBtn').disabled = true;
      $('cancelOverlayBtn').disabled = true;
    }
    if (isEraseTool(next) && !isEraseTool(previous)) syncRestoreReference();
    state.tool = next;

    $('magicBgBtn').classList.toggle('active', state.tool === 'magic-bg');
    $('eraserBtn').classList.toggle('active', state.tool === 'eraser');
    $('restoreBtn').classList.toggle('active', state.tool === 'restore');
    $('cropModeBtn').classList.toggle('active', state.tool === 'crop');
    $('panToolBtn').classList.toggle('active', state.tool === 'pan');
    $('brushCursor').classList.toggle('hidden', state.tool !== 'eraser' && state.tool !== 'restore');

    if (state.tool !== 'crop') cancelCrop();
    syncCanvasInteractionUI();
  }

  function isPanModeActive() {
    // With no editing tool selected, direct drag is the default canvas navigation.
    return state.tool === null || state.tool === 'pan' || state.spacePanning;
  }

  function syncCanvasInteractionUI() {
    const stage = $('canvasStage');
    const brushTool = state.tool === 'eraser' || state.tool === 'restore';
    const isPanning = Boolean(state.panStart);

    stage.classList.toggle('pan-mode', isPanModeActive());
    stage.classList.toggle('panning', isPanning);

    if (isPanning) {
      canvas.style.cursor = 'grabbing';
      stage.style.cursor = 'grabbing';
    } else if (isPanModeActive()) {
      canvas.style.cursor = 'grab';
      stage.style.cursor = 'grab';
    } else if (state.tool === 'overlay') {
      canvas.style.cursor = 'grab';
      stage.style.cursor = 'default';
    } else {
      canvas.style.cursor = state.tool === 'magic-bg' || state.tool === 'crop' ? 'crosshair' : brushTool ? 'none' : 'default';
      stage.style.cursor = 'default';
    }

    const labels = {
      'magic-bg': '제거할 배경색을 클릭하세요',
      eraser: '드래그해 투명하게 지우세요',
      restore: '드래그해 제거 전 픽셀을 복원하세요',
      crop: '드래그해 크롭 영역을 지정하세요',
      pan: '드래그해 확대된 캔버스를 이동하세요',
      overlay: '워터마크를 드래그해 위치를 조정한 뒤 배치를 확정하세요'
    };
    $('toolStatus').textContent = state.spacePanning
      ? 'Space: 드래그해 캔버스를 이동하세요'
      : labels[state.tool] || (state.hasImage ? '드래그해 캔버스를 이동하세요' : '준비됨');
  }

  function snapshot() {
    return {
      image: sourceCanvas.toDataURL('image/png'),
      adjustments: { ...state.adjustments },
      width: sourceCanvas.width,
      height: sourceCanvas.height
    };
  }

  function pushHistory(label = '편집') {
    if (!state.hasImage) return;
    const item = snapshot();
    item.label = label;
    item.at = new Date().toISOString();
    state.history.push(item);
    if (state.history.length > state.historyLimit) state.history.shift();
    state.future = [];
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    $('undoBtn').disabled = !state.hasImage || state.history.length === 0;
    $('redoBtn').disabled = !state.hasImage || state.future.length === 0;
    updateHistoryPanel();
  }

  async function restoreSnapshot(snap) {
    const img = await loadImage(snap.image);
    sourceCanvas.width = snap.width;
    sourceCanvas.height = snap.height;
    sourceCtx.clearRect(0, 0, snap.width, snap.height);
    sourceCtx.drawImage(img, 0, 0);
    state.adjustments = { ...snap.adjustments };
    state.comparing = false;
    $('compareBtn').textContent = '원본 보기';
    updateAdjustmentUI();
    syncRestoreReference();
    setTool(null);
    render();
  }

  async function undo() {
    if (!state.history.length) return;
    const snap = state.history.pop();
    const current = snapshot();
    current.label = snap.label || '편집';
    current.at = new Date().toISOString();
    state.future.push(current);
    await restoreSnapshot(snap);
    updateHistoryButtons();
    scheduleAutosave(300);
  }

  async function redo() {
    if (!state.future.length) return;
    const snap = state.future.pop();
    const current = snapshot();
    current.label = snap.label || '편집';
    current.at = new Date().toISOString();
    state.history.push(current);
    if (state.history.length > state.historyLimit) state.history.shift();
    await restoreSnapshot(snap);
    updateHistoryButtons();
    scheduleAutosave(300);
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('이미지를 불러오지 못했습니다.'));
      img.src = src;
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('파일을 읽지 못했습니다.'));
      reader.readAsDataURL(file);
    });
  }

  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('프로젝트 파일을 읽지 못했습니다.'));
      reader.readAsText(file);
    });
  }

  async function saveProject() {
    if (!state.hasImage) return;
    if (state.overlayDraft) return toast('워터마크 배치를 먼저 확정하거나 취소하세요.');
    const project = {
      format: 'fixel-project',
      version: 5,
      projectId: state.projectId,
      savedAt: new Date().toISOString(),
      filename: state.filename,
      mime: state.mime,
      source: sourceCanvas.toDataURL('image/png'),
      original: originalCanvas.toDataURL('image/png'),
      adjustments: { ...state.adjustments }
    };
    const blob = new Blob([JSON.stringify(project)], { type: 'application/json' });
    downloadBlob(blob, `${state.filename || 'fixel-project'}.fixel`);
    toast('편집 상태를 FIXEL 프로젝트로 저장했습니다.');
  }

  async function loadProjectObject(project, fallbackName = 'image') {
    if (!project?.source || !project.original) throw new Error('올바른 FIXEL 프로젝트가 아닙니다.');
    const [sourceImage, originalImage] = await Promise.all([loadImage(project.source), loadImage(project.original)]);
    state.autosaveSuppressed = true;
    sourceCanvas.width = sourceImage.naturalWidth || sourceImage.width;
    sourceCanvas.height = sourceImage.naturalHeight || sourceImage.height;
    sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
    sourceCtx.drawImage(sourceImage, 0, 0);
    originalCanvas.width = originalImage.naturalWidth || originalImage.width;
    originalCanvas.height = originalImage.naturalHeight || originalImage.height;
    originalCtx.clearRect(0, 0, originalCanvas.width, originalCanvas.height);
    originalCtx.drawImage(originalImage, 0, 0);
    state.hasImage = true;
    state.filename = String(project.filename || fallbackName || 'image');
    state.mime = String(project.mime || 'image/png');
    state.projectId = String(project.projectId || project.id || (crypto.randomUUID ? crypto.randomUUID() : `project-${Date.now()}`));
    state.adjustments = { ...DEFAULT_ADJUSTMENTS, ...(project.adjustments || {}) };
    state.history = [];
    state.future = [];
    state.comparing = false;
    state.overlayDraft = null;
    state.overlayDragOffset = null;
    state.zoomMode = 'fit';
    $('emptyState').classList.add('hidden');
    $('canvasStage').classList.remove('hidden');
    $('statusBar').classList.remove('hidden');
    $('compareBtn').textContent = '원본 보기';
    setControlsEnabled(true);
    updateAdjustmentUI();
    syncRestoreReference();
    setTool(null);
    render();
    state.autosaveSuppressed = false;
    setAutosaveStatus('프로젝트 불러옴', 'saved');
    updateHistoryButtons();
  }

  async function loadProjectFile(file) {
    if (!file) return;
    try {
      const project = JSON.parse(await readFileAsText(file));
      if (project?.format !== 'fixel-project') throw new Error('올바른 FIXEL 프로젝트가 아닙니다.');
      await loadProjectObject(project, file.name.replace(/\.fixel$/i, ''));
      toast('FIXEL 프로젝트를 불러왔습니다.');
    } catch (error) {
      console.error(error);
      state.autosaveSuppressed = false;
      toast(error.message || '프로젝트를 불러오지 못했습니다.');
    } finally {
      $('projectInput').value = '';
    }
  }

  async function renderRecentProjects() {
    const list = $('recentProjectsList');
    list.innerHTML = '<p class="history-empty">저장된 작업을 불러오는 중입니다.</p>';
    try {
      const projects = await dbGetAllProjects();
      list.replaceChildren();
      if (!projects.length) {
        const empty = document.createElement('p');
        empty.className = 'history-empty';
        empty.textContent = '자동 저장된 작업이 없습니다.';
        list.append(empty);
        return;
      }
      projects.forEach((project) => {
        const card = document.createElement('article');
        card.className = 'recent-project-card';
        const thumb = document.createElement('img');
        thumb.className = 'recent-project-thumb';
        thumb.alt = '';
        thumb.src = project.thumbnail || project.source;
        const meta = document.createElement('div');
        meta.className = 'recent-project-meta';
        const title = document.createElement('strong');
        title.textContent = project.filename || '이름 없는 작업';
        const detail = document.createElement('span');
        const date = new Date(project.updatedAt);
        detail.textContent = `${date.toLocaleString('ko-KR')} · 자동 저장`;
        meta.append(title, detail);
        const actions = document.createElement('div');
        actions.className = 'recent-project-actions';
        const openButton = document.createElement('button');
        openButton.type = 'button';
        openButton.className = 'primary';
        openButton.textContent = '열기';
        openButton.addEventListener('click', async () => {
          try {
            await loadProjectObject(project, project.filename);
            $('recentProjectsDialog').close();
            toast('자동 저장 작업을 불러왔습니다.');
          } catch (error) {
            console.error(error);
            toast('자동 저장 작업을 불러오지 못했습니다.');
          }
        });
        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.textContent = '삭제';
        deleteButton.addEventListener('click', async () => {
          await dbDeleteProject(project.id);
          if (state.projectId === project.id) state.projectId = null;
          await renderRecentProjects();
        });
        actions.append(openButton, deleteButton);
        card.append(thumb, meta, actions);
        list.append(card);
      });
    } catch (error) {
      console.error(error);
      list.innerHTML = '<p class="history-empty">브라우저 저장소를 사용할 수 없습니다.</p>';
    }
  }

  function setAiProgress(text, value) {
    $('aiProgressWrap').classList.remove('hidden');
    $('aiProgressText').textContent = text;
    $('aiProgress').value = Number.isFinite(value) ? value : 0;
  }

  async function removeAiBackground() {
    if (!state.hasImage || state.aiRunning) return;
    if (state.overlayDraft) return toast('워터마크 배치를 먼저 확정하거나 취소하세요.');
    state.aiRunning = true;
    $('aiBgBtn').classList.add('running');
    $('aiBgBtn').disabled = true;
    setAiProgress('AI 기능을 준비하는 중', 2);
    try {
      const before = snapshot();
      const input = makeOutputCanvas().toDataURL('image/png');
      const module = await import('./ai-bg.js');
      const blob = await module.removePortraitBackground(input, ({ status, progress }) => setAiProgress(status, progress));
      const resultUrl = URL.createObjectURL(blob);
      try {
        const result = await loadImage(resultUrl);
        before.label = 'AI 인물 배경 제거';
        before.at = new Date().toISOString();
        state.history.push(before);
        if (state.history.length > state.historyLimit) state.history.shift();
        state.future = [];
        sourceCanvas.width = result.naturalWidth || result.width;
        sourceCanvas.height = result.naturalHeight || result.height;
        sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
        sourceCtx.drawImage(result, 0, 0);
        state.adjustments = { ...DEFAULT_ADJUSTMENTS };
        updateAdjustmentUI();
        syncRestoreReference();
        setTool(null);
        render();
        updateHistoryButtons();
        toast('AI 인물 배경 제거를 적용했습니다.');
      } finally {
        URL.revokeObjectURL(resultUrl);
      }
    } catch (error) {
      console.error(error);
      toast('AI 배경 제거에 실패했습니다. 인터넷 연결과 브라우저 메모리를 확인하세요.');
      setAiProgress('처리 실패', 0);
    } finally {
      state.aiRunning = false;
      $('aiBgBtn').classList.remove('running');
      $('aiBgBtn').disabled = !state.hasImage;
      setTimeout(() => $('aiProgressWrap').classList.add('hidden'), 1800);
    }
  }


  function blurAlphaChannel(alpha, width, height, radius) {
    if (radius <= 0) return alpha;
    const horizontal = new Float32Array(alpha.length);
    const output = new Float32Array(alpha.length);
    const diameter = radius * 2 + 1;

    for (let y = 0; y < height; y += 1) {
      let sum = 0;
      for (let x = -radius; x <= radius; x += 1) {
        const clamped = Math.max(0, Math.min(width - 1, x));
        sum += alpha[y * width + clamped];
      }
      for (let x = 0; x < width; x += 1) {
        horizontal[y * width + x] = sum / diameter;
        const removeX = Math.max(0, x - radius);
        const addX = Math.min(width - 1, x + radius + 1);
        sum += alpha[y * width + addX] - alpha[y * width + removeX];
      }
    }

    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let y = -radius; y <= radius; y += 1) {
        const clamped = Math.max(0, Math.min(height - 1, y));
        sum += horizontal[clamped * width + x];
      }
      for (let y = 0; y < height; y += 1) {
        output[y * width + x] = sum / diameter;
        const removeY = Math.max(0, y - radius);
        const addY = Math.min(height - 1, y + radius + 1);
        sum += horizontal[addY * width + x] - horizontal[removeY * width + x];
      }
    }
    return output;
  }

  function smoothStep(edge0, edge1, value) {
    if (edge0 === edge1) return value >= edge1 ? 1 : 0;
    const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function refineTransparentEdges() {
    if (!state.hasImage) return;
    pushHistory('투명 경계 보정');
    commitAdjustmentsToSource();
    const width = sourceCanvas.width;
    const height = sourceCanvas.height;
    const image = sourceCtx.getImageData(0, 0, width, height);
    const alpha = new Float32Array(width * height);
    let transparentCount = 0;
    let partialCount = 0;
    for (let i = 0, p = 0; i < image.data.length; i += 4, p += 1) {
      const value = image.data[i + 3];
      alpha[p] = value;
      if (value < 255) transparentCount += 1;
      if (value > 0 && value < 255) partialCount += 1;
    }
    if (!transparentCount) {
      state.history.pop();
      updateHistoryButtons();
      return toast('투명 영역이 없어 가장자리 보정을 적용할 수 없습니다.');
    }

    const feather = Math.max(0, Math.min(12, Number($('edgeFeatherRange').value)));
    const strength = Math.max(0, Math.min(100, Number($('edgeThresholdRange').value)));
    const blurred = blurAlphaChannel(alpha, width, height, feather);
    const center = 72 + strength * 1.12;
    const transition = Math.max(7, 34 - feather * 1.6);
    const low = center - transition;
    const high = center + transition;

    for (let i = 0, p = 0; i < image.data.length; i += 4, p += 1) {
      const next = Math.round(smoothStep(low, high, blurred[p]) * 255);
      image.data[i + 3] = next;
      if (next < 8) {
        image.data[i] = 0;
        image.data[i + 1] = 0;
        image.data[i + 2] = 0;
      }
    }
    sourceCtx.putImageData(image, 0, 0);
    commitPixelOperation(`투명 경계를 보정했습니다.${partialCount ? ` 반투명 픽셀 ${partialCount.toLocaleString('ko-KR')}개 분석` : ''}`);
  }

  async function handleFile(file) {
    if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) {
      toast('JPG, PNG, WebP 파일만 지원합니다.');
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      const scale = Math.min(1, state.maxDimension / Math.max(w, h));
      if (scale < 1) {
        w = Math.round(w * scale);
        h = Math.round(h * scale);
        toast('편집 성능을 위해 긴 변을 4096px로 조정했습니다.');
      }

      sourceCanvas.width = originalCanvas.width = w;
      sourceCanvas.height = originalCanvas.height = h;
      sourceCtx.clearRect(0, 0, w, h);
      originalCtx.clearRect(0, 0, w, h);
      sourceCtx.drawImage(img, 0, 0, w, h);
      originalCtx.drawImage(img, 0, 0, w, h);

      state.hasImage = true;
      state.filename = file.name.replace(/\.[^.]+$/, '') || 'image';
      state.mime = file.type;
      state.projectId = crypto.randomUUID ? crypto.randomUUID() : `project-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      state.adjustments = { ...DEFAULT_ADJUSTMENTS };
      state.history = [];
      state.future = [];
      state.comparing = false;
      state.overlayDraft = null;
      state.overlayDragOffset = null;
      state.zoomMode = 'fit';
      state.zoom = 1;
      $('overlayDraftActions').classList.add('hidden');

      $('emptyState').classList.add('hidden');
      $('canvasStage').classList.remove('hidden');
      $('statusBar').classList.remove('hidden');
      $('compareBtn').textContent = '원본 보기';
      setControlsEnabled(true);
      updateAdjustmentUI();
      setTool(null);
      syncRestoreReference();
      render();
    } catch (error) {
      console.error(error);
      toast('이미지를 열지 못했습니다.');
    } finally {
      URL.revokeObjectURL(url);
      $('fileInput').value = '';
      $('emptyFileInput').value = '';
    }
  }

  function transformSource(draw, newW, newH, label = '이미지 변형') {
    pushHistory(label);
    const temp = document.createElement('canvas');
    temp.width = newW;
    temp.height = newH;
    const tctx = temp.getContext('2d');
    draw(tctx);
    sourceCanvas.width = newW;
    sourceCanvas.height = newH;
    sourceCtx.clearRect(0, 0, newW, newH);
    sourceCtx.drawImage(temp, 0, 0);
    syncRestoreReference();
    setTool(null);
    render();
  }

  function rotate(degrees) {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const swap = Math.abs(degrees) % 180 === 90;
    transformSource((tctx) => {
      tctx.translate(swap ? h / 2 : w / 2, swap ? w / 2 : h / 2);
      tctx.rotate(degrees * Math.PI / 180);
      tctx.drawImage(sourceCanvas, -w / 2, -h / 2);
    }, swap ? h : w, swap ? w : h, degrees < 0 ? '왼쪽으로 90° 회전' : '오른쪽으로 90° 회전');
  }

  function flip(horizontal) {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    transformSource((tctx) => {
      tctx.translate(horizontal ? w : 0, horizontal ? 0 : h);
      tctx.scale(horizontal ? -1 : 1, horizontal ? 1 : -1);
      tctx.drawImage(sourceCanvas, 0, 0);
    }, w, h, horizontal ? '좌우 반전' : '상하 반전');
  }

  function getCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(sourceCanvas.width, (event.clientX - rect.left) * sourceCanvas.width / rect.width)),
      y: Math.max(0, Math.min(sourceCanvas.height, (event.clientY - rect.top) * sourceCanvas.height / rect.height)),
      cssX: event.clientX - rect.left,
      cssY: event.clientY - rect.top,
      rect
    };
  }

  function updateCropOverlay() {
    if (!state.crop) return;
    const rect = canvas.getBoundingClientRect();
    const x1 = Math.min(state.crop.x1, state.crop.x2) / sourceCanvas.width * rect.width;
    const y1 = Math.min(state.crop.y1, state.crop.y2) / sourceCanvas.height * rect.height;
    const x2 = Math.max(state.crop.x1, state.crop.x2) / sourceCanvas.width * rect.width;
    const y2 = Math.max(state.crop.y1, state.crop.y2) / sourceCanvas.height * rect.height;
    const overlay = $('cropOverlay');
    overlay.style.left = `${x1}px`;
    overlay.style.top = `${y1}px`;
    overlay.style.width = `${Math.max(0, x2 - x1)}px`;
    overlay.style.height = `${Math.max(0, y2 - y1)}px`;
    overlay.classList.remove('hidden');
    $('cropActions').classList.remove('hidden');
  }

  function cancelCrop() {
    state.crop = null;
    $('cropOverlay').classList.add('hidden');
    $('cropActions').classList.add('hidden');
  }

  function applyCrop() {
    if (!state.crop) return;
    const x = Math.round(Math.min(state.crop.x1, state.crop.x2));
    const y = Math.round(Math.min(state.crop.y1, state.crop.y2));
    const w = Math.round(Math.abs(state.crop.x2 - state.crop.x1));
    const h = Math.round(Math.abs(state.crop.y2 - state.crop.y1));
    if (w < 8 || h < 8) return toast('크롭 영역이 너무 작습니다.');
    transformSource((tctx) => tctx.drawImage(sourceCanvas, x, y, w, h, 0, 0, w, h), w, h, '크롭');
    cancelCrop();
  }

  function createBrushPath(from, to, radius) {
    const path = new Path2D();
    if (!from || (Math.abs(from.x - to.x) < 0.01 && Math.abs(from.y - to.y) < 0.01)) {
      path.arc(to.x, to.y, radius, 0, Math.PI * 2);
      return path;
    }

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length * radius;
    const ny = dx / length * radius;
    path.moveTo(from.x + nx, from.y + ny);
    path.lineTo(to.x + nx, to.y + ny);
    path.lineTo(to.x - nx, to.y - ny);
    path.lineTo(from.x - nx, from.y - ny);
    path.closePath();
    path.moveTo(from.x + radius, from.y);
    path.arc(from.x, from.y, radius, 0, Math.PI * 2);
    path.moveTo(to.x + radius, to.y);
    path.arc(to.x, to.y, radius, 0, Math.PI * 2);
    return path;
  }

  function paintBrush(point, previousPoint) {
    const radius = Number($('brushRange').value) / 2;
    const path = createBrushPath(previousPoint, point, radius);
    sourceCtx.save();

    if (state.tool === 'eraser') {
      sourceCtx.globalCompositeOperation = 'destination-out';
      sourceCtx.fill(path);
    } else if (state.tool === 'restore') {
      if (restoreCanvas.width !== sourceCanvas.width || restoreCanvas.height !== sourceCanvas.height) {
        syncRestoreReference();
      }
      if (previousPoint) {
        sourceCtx.lineWidth = radius * 2;
        sourceCtx.lineCap = 'round';
        sourceCtx.lineJoin = 'round';
        sourceCtx.clip(path);
        sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
        sourceCtx.drawImage(restoreCanvas, 0, 0);
      } else {
        sourceCtx.clip(path);
        sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
        sourceCtx.drawImage(restoreCanvas, 0, 0);
      }
    }

    sourceCtx.restore();
    render();
  }

  function removeConnectedBackground(startX, startY, tolerance) {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const x0 = Math.floor(startX);
    const y0 = Math.floor(startY);
    if (x0 < 0 || y0 < 0 || x0 >= w || y0 >= h) return;
    pushHistory('배경색 클릭 제거');
    const image = sourceCtx.getImageData(0, 0, w, h);
    const d = image.data;
    const start = (y0 * w + x0) * 4;
    const target = [d[start], d[start + 1], d[start + 2]];
    const visited = new Uint8Array(w * h);
    const stack = [y0 * w + x0];
    const limit = tolerance * tolerance * 3;
    let removed = 0;

    while (stack.length) {
      const idx = stack.pop();
      if (visited[idx]) continue;
      visited[idx] = 1;
      const p = idx * 4;
      const dr = d[p] - target[0];
      const dg = d[p + 1] - target[1];
      const db = d[p + 2] - target[2];
      if (dr * dr + dg * dg + db * db > limit) continue;
      d[p + 3] = 0;
      removed += 1;
      const x = idx % w;
      const y = (idx / w) | 0;
      if (x > 0) stack.push(idx - 1);
      if (x < w - 1) stack.push(idx + 1);
      if (y > 0) stack.push(idx - w);
      if (y < h - 1) stack.push(idx + w);
    }

    sourceCtx.putImageData(image, 0, 0);
    render();
    toast(removed ? `연결된 배경 ${removed.toLocaleString()}px을 제거했습니다.` : '선택 영역을 제거하지 못했습니다.');
  }

  function resizeImage() {
    const w = Math.round(Number($('widthInput').value));
    const h = Math.round(Number($('heightInput').value));
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1 || w > 8192 || h > 8192) {
      return toast('가로·세로는 1~8192px 범위로 입력하세요.');
    }
    transformSource((tctx) => {
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(sourceCanvas, 0, 0, w, h);
    }, w, h, `크기 변경 ${w}×${h}`);
  }

  function hasActiveAdjustments() {
    return Object.keys(DEFAULT_ADJUSTMENTS).some((key) => state.adjustments[key] !== DEFAULT_ADJUSTMENTS[key]);
  }

  function commitAdjustmentsToSource() {
    if (!hasActiveAdjustments()) return;
    const temp = document.createElement('canvas');
    temp.width = sourceCanvas.width;
    temp.height = sourceCanvas.height;
    const tctx = temp.getContext('2d', { willReadFrequently: true });
    tctx.filter = filterString();
    tctx.drawImage(sourceCanvas, 0, 0);
    tctx.filter = 'none';
    applyTemperature(tctx, temp.width, temp.height, state.adjustments.temperature);
    sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
    sourceCtx.drawImage(temp, 0, 0);
    state.adjustments = { ...DEFAULT_ADJUSTMENTS };
    updateAdjustmentUI();
  }

  function commitPixelOperation(message) {
    syncRestoreReference();
    setTool(null);
    render();
    if (message) toast(message);
  }

  function histogramPercentile(histogram, total, ratio) {
    const target = Math.max(0, Math.min(total - 1, Math.floor(total * ratio)));
    let count = 0;
    for (let value = 0; value < histogram.length; value += 1) {
      count += histogram[value];
      if (count > target) return value;
    }
    return 255;
  }

  function autoContrast() {
    if (!state.hasImage) return;
    pushHistory('자동 대비');
    commitAdjustmentsToSource();
    const image = sourceCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const data = image.data;
    const histogram = new Uint32Array(256);
    let total = 0;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 8) continue;
      const luminance = Math.round(data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722);
      histogram[luminance] += 1;
      total += 1;
    }
    if (!total) {
      state.history.pop();
      updateHistoryButtons();
      return toast('보정할 불투명 픽셀이 없습니다.');
    }

    const low = histogramPercentile(histogram, total, 0.01);
    const high = histogramPercentile(histogram, total, 0.99);
    if (high - low < 12) {
      state.history.pop();
      updateHistoryButtons();
      return toast('이미 대비 범위가 충분합니다.');
    }

    const scale = 255 / (high - low);
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      data[i] = clamp((data[i] - low) * scale);
      data[i + 1] = clamp((data[i + 1] - low) * scale);
      data[i + 2] = clamp((data[i + 2] - low) * scale);
    }
    sourceCtx.putImageData(image, 0, 0);
    commitPixelOperation(`자동 대비를 적용했습니다. 밝기 범위 ${low}–${high}`);
  }

  function autoWhiteBalance() {
    if (!state.hasImage) return;
    pushHistory('자동 화이트밸런스');
    commitAdjustmentsToSource();
    const image = sourceCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const data = image.data;
    const pixelCount = sourceCanvas.width * sourceCanvas.height;
    const sampleStride = Math.max(1, Math.floor(pixelCount / 500000));
    let red = 0;
    let green = 0;
    let blue = 0;
    let samples = 0;

    for (let pixel = 0; pixel < pixelCount; pixel += sampleStride) {
      const i = pixel * 4;
      if (data[i + 3] < 32) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luminance = r * 0.2126 + g * 0.7152 + b * 0.0722;
      if (luminance < 18 || luminance > 242) continue;
      red += r;
      green += g;
      blue += b;
      samples += 1;
    }
    if (samples < 32) {
      state.history.pop();
      updateHistoryButtons();
      return toast('화이트밸런스를 계산할 색상 정보가 부족합니다.');
    }

    const averages = [red / samples, green / samples, blue / samples];
    const target = (averages[0] + averages[1] + averages[2]) / 3;
    const gains = averages.map((value) => Math.max(0.65, Math.min(1.5, target / Math.max(1, value))));
    const maxDeviation = Math.max(...gains.map((gain) => Math.abs(1 - gain)));
    if (maxDeviation < 0.015) {
      state.history.pop();
      updateHistoryButtons();
      return toast('이미 색 균형이 안정적입니다.');
    }

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      data[i] = clamp(data[i] * gains[0]);
      data[i + 1] = clamp(data[i + 1] * gains[1]);
      data[i + 2] = clamp(data[i + 2] * gains[2]);
    }
    sourceCtx.putImageData(image, 0, 0);
    commitPixelOperation('자동 화이트밸런스를 적용했습니다.');
  }

  function applyBackgroundColor() {
    if (!state.hasImage) return;
    pushHistory('배경색 적용');
    commitAdjustmentsToSource();
    const temp = document.createElement('canvas');
    temp.width = sourceCanvas.width;
    temp.height = sourceCanvas.height;
    const tctx = temp.getContext('2d');
    tctx.fillStyle = $('canvasBgColor').value;
    tctx.fillRect(0, 0, temp.width, temp.height);
    tctx.drawImage(sourceCanvas, 0, 0);
    sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
    sourceCtx.drawImage(temp, 0, 0);
    commitPixelOperation('투명 영역에 배경색을 적용했습니다.');
  }

  function addCanvasPadding() {
    if (!state.hasImage) return;
    const padding = Math.round(Number($('canvasPaddingInput').value));
    if (!Number.isFinite(padding) || padding < 0 || padding > 2048) {
      return toast('여백은 0~2048px 범위로 입력하세요.');
    }
    const width = sourceCanvas.width + padding * 2;
    const height = sourceCanvas.height + padding * 2;
    if (width > 8192 || height > 8192) return toast('여백 적용 후 크기는 8192px을 넘을 수 없습니다.');
    if (padding === 0) return applyBackgroundColor();

    pushHistory(`여백 ${padding}px 추가`);
    commitAdjustmentsToSource();
    const temp = document.createElement('canvas');
    temp.width = width;
    temp.height = height;
    const tctx = temp.getContext('2d');
    tctx.fillStyle = $('canvasBgColor').value;
    tctx.fillRect(0, 0, width, height);
    tctx.drawImage(sourceCanvas, padding, padding);
    sourceCanvas.width = width;
    sourceCanvas.height = height;
    sourceCtx.clearRect(0, 0, width, height);
    sourceCtx.drawImage(temp, 0, 0);
    commitPixelOperation(`사방에 ${padding}px 여백을 추가했습니다.`);
  }

  function getOverlayOrigin(position, itemWidth, itemHeight, margin) {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const left = margin;
    const right = Math.max(margin, w - itemWidth - margin);
    const top = margin;
    const bottom = Math.max(margin, h - itemHeight - margin);
    if (position === 'top-left') return { x: left, y: top };
    if (position === 'top-right') return { x: right, y: top };
    if (position === 'bottom-left') return { x: left, y: bottom };
    if (position === 'center') return { x: (w - itemWidth) / 2, y: (h - itemHeight) / 2 };
    return { x: right, y: bottom };
  }

  function clampOverlayPosition(overlay) {
    overlay.x = Math.max(0, Math.min(sourceCanvas.width - overlay.width, overlay.x));
    overlay.y = Math.max(0, Math.min(sourceCanvas.height - overlay.height, overlay.y));
    return overlay;
  }

  function positionOverlay(overlay, position = $('overlayPosition').value) {
    const margin = Math.max(12, Math.round(Math.min(sourceCanvas.width, sourceCanvas.height) * 0.035));
    const origin = getOverlayOrigin(position, overlay.width, overlay.height, margin);
    overlay.x = origin.x;
    overlay.y = origin.y;
    return clampOverlayPosition(overlay);
  }

  function isPointInOverlay(point, overlay = state.overlayDraft) {
    return Boolean(overlay && point.x >= overlay.x && point.x <= overlay.x + overlay.width && point.y >= overlay.y && point.y <= overlay.y + overlay.height);
  }

  function buildTextOverlay(showMessage = true) {
    const raw = $('textInput').value.trim();
    if (!raw) {
      if (showMessage) toast('배치할 텍스트를 입력하세요.');
      return null;
    }
    const lines = raw.split(/\r?\n/).slice(0, 5);
    const maxAllowedWidth = sourceCanvas.width * 0.9;
    let fontSize = Math.max(8, Math.min(400, Number($('textSizeInput').value) || 48));
    const weight = $('textWeightSelect').value;
    const fontFamily = 'Pretendard, Inter, Arial, sans-serif';
    const measureCanvas = document.createElement('canvas');
    const measureCtx = measureCanvas.getContext('2d');

    do {
      measureCtx.font = `${weight} ${fontSize}px ${fontFamily}`;
      const widest = Math.max(...lines.map((line) => measureCtx.measureText(line || ' ').width));
      if (widest <= maxAllowedWidth || fontSize <= 8) break;
      fontSize -= 2;
    } while (fontSize > 8);

    const lineHeight = fontSize * 1.22;
    const width = Math.max(...lines.map((line) => measureCtx.measureText(line || ' ').width));
    const height = lineHeight * lines.length;
    return {
      type: 'text',
      lines,
      fontSize,
      weight,
      fontFamily,
      color: $('textColorInput').value,
      opacity: Number($('textOpacityRange').value) / 100,
      lineHeight,
      width,
      height,
      x: 0,
      y: 0
    };
  }

  function buildLogoOverlay() {
    const logo = state.watermarkImage;
    if (!logo) {
      toast('먼저 로고 이미지를 선택하세요.');
      return null;
    }
    const widthRatio = Number($('watermarkScaleRange').value) / 100;
    let width = Math.max(8, sourceCanvas.width * widthRatio);
    let height = width * logo.naturalHeight / logo.naturalWidth;
    const maxHeight = sourceCanvas.height * 0.6;
    if (height > maxHeight) {
      const scale = maxHeight / height;
      width *= scale;
      height *= scale;
    }
    return {
      type: 'logo',
      image: logo,
      opacity: Number($('watermarkOpacityRange').value) / 100,
      width,
      height,
      x: 0,
      y: 0
    };
  }

  function activateOverlayDraft(overlay) {
    if (!overlay) return;
    positionOverlay(overlay);
    state.overlayDraft = overlay;
    if (state.tool === 'overlay') state.tool = null;
    setTool('overlay');
    $('overlayDraftActions').classList.remove('hidden');
    $('applyOverlayBtn').disabled = false;
    $('cancelOverlayBtn').disabled = false;
    render();
    toast('캔버스에서 워터마크를 드래그해 배치하세요.');
  }

  function addTextWatermark() {
    activateOverlayDraft(buildTextOverlay());
  }

  async function selectWatermark(file) {
    if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) {
      state.watermarkDataUrl = null;
      state.watermarkImage = null;
      state.watermarkName = '';
      $('watermarkName').textContent = '선택된 로고 없음';
      $('addWatermarkBtn').disabled = true;
      if (file) toast('JPG, PNG, WebP 로고만 지원합니다.');
      return;
    }
    try {
      state.watermarkDataUrl = await readFileAsDataUrl(file);
      state.watermarkImage = await loadImage(state.watermarkDataUrl);
      state.watermarkName = file.name;
      $('watermarkName').textContent = file.name;
      $('addWatermarkBtn').disabled = !state.hasImage;
    } catch (error) {
      console.error(error);
      state.watermarkDataUrl = null;
      state.watermarkImage = null;
      toast('로고 파일을 읽지 못했습니다.');
    }
  }

  function addLogoWatermark() {
    activateOverlayDraft(buildLogoOverlay());
  }

  function refreshOverlayDraft() {
    if (!state.overlayDraft) return;
    const previous = state.overlayDraft;
    let next = null;
    if (previous.type === 'text') next = buildTextOverlay(false);
    if (previous.type === 'logo') next = buildLogoOverlay();
    if (!next) return;
    next.x = previous.x;
    next.y = previous.y;
    state.overlayDraft = clampOverlayPosition(next);
    render();
  }

  function applyOverlayDraft() {
    if (!state.overlayDraft) return;
    const overlay = state.overlayDraft;
    pushHistory(overlay.type === 'text' ? '텍스트 워터마크' : '로고 워터마크');
    commitAdjustmentsToSource();
    drawOverlayContent(sourceCtx, overlay);
    state.overlayDraft = null;
    state.overlayDragOffset = null;
    setTool(null);
    syncRestoreReference();
    render();
    toast(overlay.type === 'text' ? '텍스트 배치를 확정했습니다.' : '로고 배치를 확정했습니다.');
  }

  function cancelOverlayDraft() {
    if (!state.overlayDraft) return;
    state.overlayDraft = null;
    state.overlayDragOffset = null;
    setTool(null);
    render();
    toast('워터마크 배치를 취소했습니다.');
  }

  function makeOutputCanvas() {
    const out = document.createElement('canvas');
    out.width = sourceCanvas.width;
    out.height = sourceCanvas.height;
    const octx = out.getContext('2d', { willReadFrequently: true });
    octx.filter = filterString();
    octx.drawImage(sourceCanvas, 0, 0);
    octx.filter = 'none';
    applyTemperature(octx, out.width, out.height, state.adjustments.temperature);
    return out;
  }

  function exportPresetSize() {
    const value = $('exportPresetSelect').value;
    if (value === 'original') return null;
    const match = /^(\d+)x(\d+)$/.exec(value);
    return match ? { width: Number(match[1]), height: Number(match[2]) } : null;
  }

  function createExportCanvas(mime) {
    const base = makeOutputCanvas();
    const preset = exportPresetSize();
    if (!preset) {
      if (mime !== 'image/jpeg') return base;
      const flat = document.createElement('canvas');
      flat.width = base.width;
      flat.height = base.height;
      const fctx = flat.getContext('2d');
      fctx.fillStyle = $('exportBgColor').value || '#ffffff';
      fctx.fillRect(0, 0, flat.width, flat.height);
      fctx.drawImage(base, 0, 0);
      return flat;
    }

    const target = document.createElement('canvas');
    target.width = preset.width;
    target.height = preset.height;
    const tctx = target.getContext('2d');
    const fit = $('exportFitSelect').value;
    const fillBackground = mime === 'image/jpeg' || $('exportFillBg').checked;
    if (fillBackground) {
      tctx.fillStyle = $('exportBgColor').value || '#ffffff';
      tctx.fillRect(0, 0, target.width, target.height);
    }

    const scale = fit === 'cover'
      ? Math.max(target.width / base.width, target.height / base.height)
      : Math.min(target.width / base.width, target.height / base.height);
    const drawWidth = base.width * scale;
    const drawHeight = base.height * scale;
    const x = (target.width - drawWidth) / 2;
    const y = (target.height - drawHeight) / 2;
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(base, x, y, drawWidth, drawHeight);
    return target;
  }

  function exportImage() {
    if (!state.hasImage) return;
    if (state.overlayDraft) return toast('워터마크 배치를 먼저 확정하거나 취소하세요.');
    const mime = $('formatSelect').value;
    const out = createExportCanvas(mime);
    const quality = Number($('qualityRange').value) / 100;
    const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
    const preset = exportPresetSize();
    const suffix = preset ? `-${preset.width}x${preset.height}` : '-edited';
    downloadCanvas(out, mime, quality, `${state.filename}${suffix}.${ext}`);
  }

  function canvasToBlob(target, mime, quality) {
    return new Promise((resolve, reject) => {
      target.toBlob((blob) => blob ? resolve(blob) : reject(new Error('파일 생성에 실패했습니다.')), mime, quality);
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function downloadCanvas(target, mime, quality, filename) {
    canvasToBlob(target, mime, quality)
      .then((blob) => {
        downloadBlob(blob, filename);
        toast(`${filename} 저장을 시작했습니다.`);
      })
      .catch((error) => {
        console.error(error);
        toast('파일 생성에 실패했습니다.');
      });
  }

  function resetOriginal() {
    pushHistory('원본으로 초기화');
    sourceCanvas.width = originalCanvas.width;
    sourceCanvas.height = originalCanvas.height;
    sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
    sourceCtx.drawImage(originalCanvas, 0, 0);
    state.adjustments = { ...DEFAULT_ADJUSTMENTS };
    updateAdjustmentUI();
    syncRestoreReference();
    setTool(null);
    render();
  }

  function updateBrushCursor(event) {
    if (state.tool !== 'eraser' && state.tool !== 'restore') return;
    const rect = canvas.getBoundingClientRect();
    const cssSize = Number($('brushRange').value) * rect.width / sourceCanvas.width;
    const cursor = $('brushCursor');
    cursor.style.left = `${event.clientX}px`;
    cursor.style.top = `${event.clientY}px`;
    cursor.style.width = `${cssSize}px`;
    cursor.style.height = `${cssSize}px`;
    cursor.classList.toggle('restore-cursor', state.tool === 'restore');
    cursor.classList.remove('hidden');
  }

  // ZIP creation: uncompressed ZIP keeps the app dependency-free and fully local.
  const crcTable = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function dosDateTime(date = new Date()) {
    const year = Math.max(1980, date.getFullYear());
    return {
      time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
      date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
    };
  }

  function concatBytes(parts) {
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    const result = new Uint8Array(total);
    let offset = 0;
    parts.forEach((part) => {
      result.set(part, offset);
      offset += part.length;
    });
    return result;
  }

  function createZip(entries) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const stamp = dosDateTime();

    entries.forEach((entry) => {
      const name = encoder.encode(entry.name);
      const data = entry.data;
      const crc = crc32(data);

      const local = new Uint8Array(30 + name.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, stamp.time, true);
      lv.setUint16(12, stamp.date, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true);
      lv.setUint16(28, 0, true);
      local.set(name, 30);
      localParts.push(local, data);

      const central = new Uint8Array(46 + name.length);
      const cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, stamp.time, true);
      cv.setUint16(14, stamp.date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      central.set(name, 46);
      centralParts.push(central);

      offset += local.length + data.length;
    });

    const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([concatBytes([...localParts, ...centralParts, end])], { type: 'application/zip' });
  }

  function updateBatchSummary() {
    const files = state.batchFiles;
    if (!files.length) {
      $('batchFileSummary').textContent = '선택된 파일이 없습니다.';
      $('startBatchBtn').disabled = true;
      return;
    }
    const preview = files.slice(0, 4).map((file) => file.name).join(', ');
    const more = files.length > 4 ? ` 외 ${files.length - 4}개` : '';
    $('batchFileSummary').textContent = `${files.length}개 · ${preview}${more}`;
    $('startBatchBtn').disabled = state.batchRunning;
  }

  function selectBatchFiles(fileList) {
    const valid = Array.from(fileList || []).filter((file) => /^image\/(png|jpeg|webp)$/.test(file.type));
    state.batchFiles = valid.slice(0, 50);
    if (valid.length > 50) toast('일괄 변환은 한 번에 최대 50개까지 지원합니다.');
    updateBatchSummary();
  }

  function uniqueFilename(name, usedNames) {
    const dot = name.lastIndexOf('.');
    const base = dot >= 0 ? name.slice(0, dot) : name;
    const ext = dot >= 0 ? name.slice(dot) : '';
    let candidate = name;
    let index = 2;
    while (usedNames.has(candidate.toLowerCase())) {
      candidate = `${base}-${index}${ext}`;
      index += 1;
    }
    usedNames.add(candidate.toLowerCase());
    return candidate;
  }

  function batchWatermarkOrigin(position, width, height, itemWidth, itemHeight, margin) {
    const left = margin;
    const right = Math.max(margin, width - itemWidth - margin);
    const top = margin;
    const bottom = Math.max(margin, height - itemHeight - margin);
    if (position === 'top-left') return { x: left, y: top };
    if (position === 'top-right') return { x: right, y: top };
    if (position === 'bottom-left') return { x: left, y: bottom };
    if (position === 'center') return { x: (width - itemWidth) / 2, y: (height - itemHeight) / 2 };
    return { x: right, y: bottom };
  }

  function applyBatchWatermark(octx, width, height) {
    if (!$('batchWatermarkEnabled').checked) return;
    const type = $('batchWatermarkType').value;
    const opacity = Number($('batchWatermarkOpacity').value) / 100;
    const position = $('batchWatermarkPosition').value;
    const margin = Math.max(8, Math.round(Math.min(width, height) * 0.035));
    octx.save();
    octx.globalAlpha = opacity;
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    if (type === 'logo') {
      const logo = state.batchWatermarkLogoImage;
      if (!logo) throw new Error('일괄 워터마크 로고를 선택하세요.');
      const itemWidth = Math.max(1, width * Number($('batchLogoScale').value) / 100);
      const itemHeight = itemWidth * logo.naturalHeight / logo.naturalWidth;
      const origin = batchWatermarkOrigin(position, width, height, itemWidth, itemHeight, margin);
      octx.drawImage(logo, origin.x, origin.y, itemWidth, itemHeight);
    } else {
      const text = $('batchWatermarkText').value.trim();
      if (!text) throw new Error('일괄 워터마크 텍스트를 입력하세요.');
      const fontSize = Math.max(10, Math.round(Math.min(width, height) * Number($('batchTextScale').value) / 100));
      const lines = text.split(/\r?\n/).slice(0, 3);
      const lineHeight = fontSize * 1.22;
      octx.font = `700 ${fontSize}px system-ui, sans-serif`;
      const itemWidth = Math.max(...lines.map((line) => octx.measureText(line).width));
      const itemHeight = lines.length * lineHeight;
      const origin = batchWatermarkOrigin(position, width, height, itemWidth, itemHeight, margin);
      octx.fillStyle = $('batchTextColor').value;
      octx.textBaseline = 'top';
      octx.shadowColor = 'rgba(0,0,0,.5)';
      octx.shadowBlur = Math.max(2, fontSize * .08);
      lines.forEach((line, index) => octx.fillText(line, origin.x, origin.y + index * lineHeight));
    }
    octx.restore();
  }

  async function selectBatchWatermarkLogo(file) {
    if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) return toast('로고는 JPG, PNG, WebP만 지원합니다.');
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const image = await loadImage(dataUrl);
      state.batchWatermarkLogoDataUrl = dataUrl;
      state.batchWatermarkLogoImage = image;
      state.batchWatermarkLogoName = file.name;
      $('batchWatermarkLogoName').textContent = file.name;
    } catch (error) {
      console.error(error);
      toast('일괄 워터마크 로고를 열지 못했습니다.');
    } finally {
      $('batchWatermarkLogoInput').value = '';
    }
  }

  async function processBatch() {
    if (state.batchRunning || !state.batchFiles.length) return;
    const maxWidth = Math.round(Number($('batchWidthInput').value));
    const maxHeight = Math.round(Number($('batchHeightInput').value));
    if (!Number.isFinite(maxWidth) || !Number.isFinite(maxHeight) || maxWidth < 1 || maxHeight < 1 || maxWidth > 8192 || maxHeight > 8192) {
      return toast('최대 가로·세로는 1~8192px 범위로 입력하세요.');
    }

    state.batchRunning = true;
    $('startBatchBtn').disabled = true;
    $('cancelBatchBtn').disabled = true;
    $('closeBatchBtn').disabled = true;
    $('batchProgressWrap').classList.remove('hidden');
    $('batchProgress').value = 0;

    if ($('batchWatermarkEnabled').checked) {
      if ($('batchWatermarkType').value === 'text' && !$('batchWatermarkText').value.trim()) return toast('일괄 워터마크 텍스트를 입력하세요.');
      if ($('batchWatermarkType').value === 'logo' && !state.batchWatermarkLogoImage) return toast('일괄 워터마크 로고를 선택하세요.');
    }

    const mime = $('batchFormatSelect').value;
    const quality = Number($('batchQualityRange').value) / 100;
    const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
    const entries = [];
    const failures = [];
    const usedNames = new Set();

    try {
      for (let i = 0; i < state.batchFiles.length; i += 1) {
        const file = state.batchFiles[i];
        $('batchProgressText').textContent = `${i + 1}/${state.batchFiles.length} · ${file.name}`;
        $('batchProgress').value = Math.round((i / state.batchFiles.length) * 100);
        await new Promise((resolve) => requestAnimationFrame(resolve));

        const url = URL.createObjectURL(file);
        try {
          const img = await loadImage(url);
          const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
          const w = Math.max(1, Math.round(img.naturalWidth * scale));
          const h = Math.max(1, Math.round(img.naturalHeight * scale));
          const out = document.createElement('canvas');
          out.width = w;
          out.height = h;
          const octx = out.getContext('2d');
          if (mime === 'image/jpeg') {
            octx.fillStyle = '#ffffff';
            octx.fillRect(0, 0, w, h);
          }
          octx.imageSmoothingEnabled = true;
          octx.imageSmoothingQuality = 'high';
          octx.drawImage(img, 0, 0, w, h);
          applyBatchWatermark(octx, w, h);
          const blob = await canvasToBlob(out, mime, quality);
          const data = new Uint8Array(await blob.arrayBuffer());
          const base = file.name.replace(/\.[^.]+$/, '') || `image-${i + 1}`;
          const filename = uniqueFilename(`${base}-${w}x${h}.${ext}`, usedNames);
          entries.push({ name: filename, data });
        } catch (error) {
          console.error(`Batch failed: ${file.name}`, error);
          failures.push(file.name);
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      $('batchProgress').value = 100;
      $('batchProgressText').textContent = 'ZIP 파일 생성 중';
      await new Promise((resolve) => setTimeout(resolve, 20));
      if (!entries.length) throw new Error('변환 가능한 이미지가 없습니다.');
      const zip = createZip(entries);
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
      downloadBlob(zip, `fixel-batch-${stamp}.zip`);
      toast(failures.length ? `${entries.length}개 완료, ${failures.length}개 실패했습니다.` : `${entries.length}개 이미지를 ZIP으로 저장했습니다.`);
      $('batchProgressText').textContent = failures.length ? `완료 · 실패 ${failures.length}개` : '완료';
    } catch (error) {
      console.error(error);
      toast(error.message || '일괄 변환에 실패했습니다.');
      $('batchProgressText').textContent = '처리 실패';
    } finally {
      state.batchRunning = false;
      $('cancelBatchBtn').disabled = false;
      $('closeBatchBtn').disabled = false;
      updateBatchSummary();
    }
  }

  // File input and drag/drop
  $('fileInput').addEventListener('change', (event) => handleFile(event.target.files[0]));
  $('emptyFileInput').addEventListener('change', (event) => handleFile(event.target.files[0]));
  $('projectInput').addEventListener('change', (event) => loadProjectFile(event.target.files[0]));
  const dropZone = $('dropZone');
  ['dragenter', 'dragover'].forEach((type) => dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    dropZone.classList.add('dragover');
  }));
  ['dragleave', 'drop'].forEach((type) => dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    dropZone.classList.remove('dragover');
  }));
  dropZone.addEventListener('drop', (event) => handleFile(event.dataTransfer.files[0]));

  // Toolbar
  $('undoBtn').addEventListener('click', undo);
  $('redoBtn').addEventListener('click', redo);
  $('rotateLeftBtn').addEventListener('click', () => rotate(-90));
  $('rotateRightBtn').addEventListener('click', () => rotate(90));
  $('flipHBtn').addEventListener('click', () => flip(true));
  $('flipVBtn').addEventListener('click', () => flip(false));
  $('cropModeBtn').addEventListener('click', () => setTool('crop'));
  $('magicBgBtn').addEventListener('click', () => setTool('magic-bg'));
  $('eraserBtn').addEventListener('click', () => setTool('eraser'));
  $('restoreBtn').addEventListener('click', () => setTool('restore'));
  $('aiBgBtn').addEventListener('click', removeAiBackground);
  $('refineEdgeBtn').addEventListener('click', refineTransparentEdges);
  $('saveProjectBtn').addEventListener('click', saveProject);
  $('panToolBtn').addEventListener('click', () => setTool('pan'));
  $('zoomOutBtn').addEventListener('click', () => changeZoom(0.8));
  $('zoomInBtn').addEventListener('click', () => changeZoom(1.25));
  $('fitZoomBtn').addEventListener('click', () => { resetFreePan(); setZoom(fitZoomScale(), 'fit'); });
  $('actualZoomBtn').addEventListener('click', () => setZoom(1));
  $('applyCropBtn').addEventListener('click', applyCrop);
  $('cancelCropBtn').addEventListener('click', () => {
    cancelCrop();
    setTool(null);
  });
  $('resizeBtn').addEventListener('click', resizeImage);
  $('applyBgBtn').addEventListener('click', applyBackgroundColor);
  $('addPaddingBtn').addEventListener('click', addCanvasPadding);
  $('autoContrastBtn').addEventListener('click', autoContrast);
  $('autoWhiteBalanceBtn').addEventListener('click', autoWhiteBalance);
  $('resetOriginalBtn').addEventListener('click', resetOriginal);
  $('exportBtn').addEventListener('click', exportImage);
  $('addTextBtn').addEventListener('click', addTextWatermark);
  $('watermarkInput').addEventListener('change', (event) => selectWatermark(event.target.files[0]));
  $('addWatermarkBtn').addEventListener('click', addLogoWatermark);
  $('applyOverlayBtn').addEventListener('click', applyOverlayDraft);
  $('cancelOverlayBtn').addEventListener('click', cancelOverlayDraft);
  $('clearHistoryBtn').addEventListener('click', () => {
    state.history = [];
    state.future = [];
    updateHistoryButtons();
    toast('편집 히스토리를 비웠습니다.');
  });

  $('compareBtn').addEventListener('click', () => {
    state.comparing = !state.comparing;
    $('compareBtn').textContent = state.comparing ? '편집본 보기' : '원본 보기';
    render();
  });

  $('lockRatioBtn').addEventListener('click', () => {
    state.lockedRatio = !state.lockedRatio;
    $('lockRatioBtn').classList.toggle('active', state.lockedRatio);
  });
  $('widthInput').addEventListener('input', () => {
    if (state.lockedRatio && Number($('widthInput').value) > 0) {
      $('heightInput').value = Math.round(Number($('widthInput').value) / state.ratio);
    }
  });
  $('heightInput').addEventListener('input', () => {
    if (state.lockedRatio && Number($('heightInput').value) > 0) {
      $('widthInput').value = Math.round(Number($('heightInput').value) * state.ratio);
    }
  });

  // Adjustments
  document.querySelectorAll('[data-adjustment]').forEach((input) => {
    let before = null;
    input.addEventListener('pointerdown', () => {
      before = snapshot();
    });
    input.addEventListener('input', () => {
      state.adjustments[input.id] = Number(input.value);
      $(`${input.id}Value`).textContent = input.value;
      render();
    });
    input.addEventListener('change', () => {
      if (before) {
        before.label = historyLabelForAdjustment(input.id);
        before.at = new Date().toISOString();
        state.history.push(before);
        if (state.history.length > state.historyLimit) state.history.shift();
        state.future = [];
        before = null;
        updateHistoryButtons();
        scheduleAutosave(350);
      }
    });
  });

  document.querySelectorAll('[data-effect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.effect;
      pushHistory(key === 'grayscale' ? '흑백 효과' : '세피아 효과');
      state.adjustments[key] = !state.adjustments[key];
      btn.classList.toggle('active', state.adjustments[key]);
      render();
    });
  });

  $('resetAdjustBtn').addEventListener('click', () => {
    pushHistory('기본 보정 초기화');
    state.adjustments = { ...DEFAULT_ADJUSTMENTS };
    updateAdjustmentUI();
    render();
  });

  $('toleranceRange').addEventListener('input', (event) => {
    $('toleranceValue').textContent = event.target.value;
  });
  $('edgeThresholdRange').addEventListener('input', (event) => {
    $('edgeThresholdValue').textContent = event.target.value;
  });
  $('edgeFeatherRange').addEventListener('input', (event) => {
    $('edgeFeatherValue').textContent = event.target.value;
  });
  $('brushRange').addEventListener('input', (event) => {
    $('brushValue').textContent = event.target.value;
    if (!state.hasImage) return;
    const rect = canvas.getBoundingClientRect();
    const cssSize = Number(event.target.value) * rect.width / sourceCanvas.width;
    $('brushCursor').style.width = `${cssSize}px`;
    $('brushCursor').style.height = `${cssSize}px`;
  });
  ['textInput', 'textSizeInput', 'textColorInput', 'textWeightSelect'].forEach((id) => {
    $(id).addEventListener('input', () => {
      if (state.overlayDraft?.type === 'text') refreshOverlayDraft();
    });
  });
  $('textOpacityRange').addEventListener('input', (event) => {
    $('textOpacityValue').textContent = event.target.value;
    if (state.overlayDraft?.type === 'text') refreshOverlayDraft();
  });
  $('watermarkScaleRange').addEventListener('input', (event) => {
    $('watermarkScaleValue').textContent = `${event.target.value}%`;
    if (state.overlayDraft?.type === 'logo') refreshOverlayDraft();
  });
  $('watermarkOpacityRange').addEventListener('input', (event) => {
    $('watermarkOpacityValue').textContent = event.target.value;
    if (state.overlayDraft?.type === 'logo') refreshOverlayDraft();
  });
  $('overlayPosition').addEventListener('change', (event) => {
    if (!state.overlayDraft) return;
    positionOverlay(state.overlayDraft, event.target.value);
    render();
  });
  function syncExportControls() {
    const presetActive = $('exportPresetSelect').value !== 'original';
    const jpeg = $('formatSelect').value === 'image/jpeg';
    $('exportFitOptions').classList.toggle('hidden', !presetActive);
    $('exportFillBgRow').classList.toggle('hidden', !presetActive);
    $('qualityRow').classList.toggle('hidden', $('formatSelect').value === 'image/png');
    if (jpeg) {
      $('exportFillBg').checked = true;
      $('exportFillBg').disabled = true;
    } else {
      $('exportFillBg').disabled = !state.hasImage;
    }
  }
  $('formatSelect').addEventListener('change', syncExportControls);
  $('exportPresetSelect').addEventListener('change', syncExportControls);
  $('qualityRange').addEventListener('input', (event) => {
    $('qualityValue').textContent = event.target.value;
  });

  // Canvas interactions
  const canvasStage = $('canvasStage');

  function beginCanvasPan(event) {
    if (!state.hasImage || state.comparing || !isPanModeActive()) return false;
    if (event.pointerType === 'mouse' && event.button !== 0) return false;

    event.preventDefault();
    event.stopPropagation();
    state.panStart = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: canvasStage.scrollLeft,
      top: canvasStage.scrollTop,
      freeX: state.freePanX,
      freeY: state.freePanY
    };
    canvasStage.setPointerCapture(event.pointerId);
    syncCanvasInteractionUI();
    return true;
  }

  function endCanvasPan(event) {
    if (!state.panStart) return;
    const pointerId = state.panStart.pointerId;
    state.panStart = null;
    try {
      if (canvasStage.hasPointerCapture(pointerId)) canvasStage.releasePointerCapture(pointerId);
    } catch (_) {
      // Pointer capture may already be released by the browser.
    }
    syncCanvasInteractionUI();
    if (event) event.preventDefault();
  }

  canvasStage.addEventListener('pointerdown', (event) => {
    beginCanvasPan(event);
  }, true);

  canvasStage.addEventListener('pointermove', (event) => {
    if (!state.panStart || event.pointerId !== state.panStart.pointerId) return;
    event.preventDefault();
    const dx = event.clientX - state.panStart.x;
    const dy = event.clientY - state.panStart.y;
    if (checkerboardFitsAxis('x')) {
      state.freePanX = state.panStart.freeX + dx;
    } else {
      state.freePanX = 0;
      canvasStage.scrollLeft = state.panStart.left - dx;
    }
    if (checkerboardFitsAxis('y')) {
      state.freePanY = state.panStart.freeY + dy;
    } else {
      state.freePanY = 0;
      canvasStage.scrollTop = state.panStart.top - dy;
    }
    applyFreePanTransform();
  });

  canvasStage.addEventListener('pointerup', (event) => {
    if (state.panStart && event.pointerId === state.panStart.pointerId) endCanvasPan(event);
  });

  canvasStage.addEventListener('pointercancel', (event) => {
    if (state.panStart && event.pointerId === state.panStart.pointerId) endCanvasPan(event);
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (!state.hasImage || state.comparing) return;
    const point = getCanvasPoint(event);
    if (state.tool === 'overlay' && state.overlayDraft) {
      if (!isPointInOverlay(point)) {
        toast('점선 영역 안을 드래그해 위치를 옮기세요.');
        return;
      }
      state.drawing = true;
      state.overlayDragOffset = {
        x: point.x - state.overlayDraft.x,
        y: point.y - state.overlayDraft.y
      };
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (state.tool === 'magic-bg') {
      removeConnectedBackground(point.x, point.y, Number($('toleranceRange').value));
      return;
    }
    if (state.tool === 'crop') {
      state.drawing = true;
      state.crop = { x1: point.x, y1: point.y, x2: point.x, y2: point.y };
      updateCropOverlay();
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (state.tool === 'eraser' || state.tool === 'restore') {
      pushHistory(state.tool === 'eraser' ? '지우개' : '복원 브러시');
      state.drawing = true;
      state.lastPoint = null;
      paintBrush(point, null);
      state.lastPoint = point;
      canvas.setPointerCapture(event.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    updateBrushCursor(event);
    if (!state.drawing) return;
    const point = getCanvasPoint(event);
    if (state.tool === 'overlay' && state.overlayDraft && state.overlayDragOffset) {
      state.overlayDraft.x = point.x - state.overlayDragOffset.x;
      state.overlayDraft.y = point.y - state.overlayDragOffset.y;
      clampOverlayPosition(state.overlayDraft);
      render();
    } else if (state.tool === 'crop' && state.crop) {
      state.crop.x2 = point.x;
      state.crop.y2 = point.y;
      updateCropOverlay();
    } else if (state.tool === 'eraser' || state.tool === 'restore') {
      paintBrush(point, state.lastPoint);
      state.lastPoint = point;
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    state.drawing = false;
    state.lastPoint = null;
    state.overlayDragOffset = null;
    syncCanvasInteractionUI();
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch (_) {
      // Pointer capture may already be released by the browser.
    }
    updateHistoryButtons();
  });
  canvas.addEventListener('pointercancel', () => {
    state.drawing = false;
    state.lastPoint = null;
    state.overlayDragOffset = null;
    syncCanvasInteractionUI();
  });
  canvas.addEventListener('pointerleave', () => {
    if (!state.drawing) $('brushCursor').classList.add('hidden');
  });

  // Recent projects and shortcut dialogs
  const recentProjectsDialog = $('recentProjectsDialog');
  const shortcutsDialog = $('shortcutsDialog');
  $('recentProjectsBtn').addEventListener('click', async () => {
    await renderRecentProjects();
    if (typeof recentProjectsDialog.showModal === 'function') recentProjectsDialog.showModal();
    else recentProjectsDialog.setAttribute('open', '');
  });
  $('closeRecentProjectsBtn').addEventListener('click', () => recentProjectsDialog.close());
  $('closeRecentProjectsBottomBtn').addEventListener('click', () => recentProjectsDialog.close());
  $('clearRecentProjectsBtn').addEventListener('click', async () => {
    await dbClearProjects();
    state.projectId = null;
    await renderRecentProjects();
    setAutosaveStatus(state.hasImage ? '변경 사항 있음' : '자동 저장 대기');
    toast('자동 저장된 작업을 모두 삭제했습니다.');
  });
  $('shortcutsBtn').addEventListener('click', () => {
    if (typeof shortcutsDialog.showModal === 'function') shortcutsDialog.showModal();
    else shortcutsDialog.setAttribute('open', '');
  });
  $('closeShortcutsBtn').addEventListener('click', () => shortcutsDialog.close());
  $('closeShortcutsBottomBtn').addEventListener('click', () => shortcutsDialog.close());

  // Batch dialog
  const batchDialog = $('batchDialog');
  $('batchBtn').addEventListener('click', () => {
    if (typeof batchDialog.showModal === 'function') batchDialog.showModal();
    else batchDialog.setAttribute('open', '');
  });
  $('batchForm').addEventListener('submit', (event) => event.preventDefault());
  $('closeBatchBtn').addEventListener('click', () => batchDialog.close());
  $('cancelBatchBtn').addEventListener('click', () => batchDialog.close());
  $('batchFileInput').addEventListener('change', (event) => selectBatchFiles(event.target.files));
  $('batchFormatSelect').addEventListener('change', (event) => {
    $('batchQualityField').classList.toggle('disabled-field', event.target.value === 'image/png');
    $('batchQualityRange').disabled = event.target.value === 'image/png';
  });
  $('batchQualityRange').addEventListener('input', (event) => {
    $('batchQualityValue').textContent = event.target.value;
  });
  $('startBatchBtn').addEventListener('click', processBatch);
  $('batchWatermarkEnabled').addEventListener('change', (event) => {
    $('batchWatermarkControls').classList.toggle('muted-controls', !event.target.checked);
  });
  $('batchWatermarkType').addEventListener('change', (event) => {
    const logo = event.target.value === 'logo';
    $('batchTextWatermarkFields').classList.toggle('hidden', logo);
    $('batchLogoWatermarkFields').classList.toggle('hidden', !logo);
  });
  $('batchWatermarkLogoInput').addEventListener('change', (event) => selectBatchWatermarkLogo(event.target.files[0]));
  $('batchWatermarkOpacity').addEventListener('input', (event) => {
    $('batchWatermarkOpacityValue').textContent = event.target.value;
  });
  batchDialog.addEventListener('cancel', (event) => {
    if (state.batchRunning) event.preventDefault();
  });

  // Keyboard shortcuts
  $('canvasStage').addEventListener('wheel', (event) => {
    if (!state.hasImage || dialogsOpen()) return;
    event.preventDefault();

    // Plain wheel and Alt+wheel both zoom. Alt uses a slightly finer rate for
    // precision work. Wheel bursts accumulate into a target value and ease
    // toward it, producing a Photoshop-like continuous zoom feel.
    const deltaUnit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvasStage.clientHeight : 1;
    const pixelDelta = event.deltaY * deltaUnit;
    const sensitivity = event.altKey ? 0.00085 : 0.00135;
    const rawFactor = Math.exp(-pixelDelta * sensitivity);
    const factor = Math.max(0.78, Math.min(1.28, rawFactor));
    queueSmoothZoom(factor, { x: event.clientX, y: event.clientY });
  }, { passive: false });
  window.addEventListener('resize', () => {
    if (state.hasImage && state.zoomMode === 'fit') applyZoom();
  });

  function isTextEntryTarget(target) {
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target?.isContentEditable) return true;
    if (!(target instanceof HTMLInputElement)) return false;
    const type = (target.type || 'text').toLowerCase();
    return ['text', 'search', 'email', 'url', 'tel', 'password'].includes(type);
  }

  function dialogsOpen() {
    return batchDialog.open || recentProjectsDialog.open || shortcutsDialog.open;
  }

  window.addEventListener('keydown', (event) => {
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    const editable = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement || event.target?.isContentEditable;
    const space = event.code === 'Space' || event.key === ' ';

    // Space is the temporary hand tool. Handle it before the general editable guard
    // so a previously focused range/number/button in a sidebar cannot scroll that panel.
    if (space && !mod && state.hasImage && !dialogsOpen() && !isTextEntryTarget(event.target)) {
      event.preventDefault();
      if (!state.spacePanning) {
        if (event.target instanceof HTMLElement && typeof event.target.blur === 'function') event.target.blur();
        state.spacePanning = true;
        syncCanvasInteractionUI();
      }
      return;
    }

    if (mod && key === 'z') {
      event.preventDefault();
      event.shiftKey ? redo() : undo();
      return;
    }
    if (mod && key === 'y') {
      event.preventDefault();
      redo();
      return;
    }
    if (mod && key === 's') {
      event.preventDefault();
      if (state.hasImage) saveProject();
      return;
    }
    if (mod && key === 'e') {
      event.preventDefault();
      if (state.hasImage) exportImage();
      return;
    }
    if (editable || dialogsOpen()) return;
    if (event.key === 'Escape') {
      setTool(null);
      return;
    }
    if (!state.hasImage) return;
    if (key === 'c') setTool('crop');
    else if (key === 'e') setTool('eraser');
    else if (key === 'r') setTool('restore');
    else if (key === 'b') setTool('magic-bg');
    else if (key === 'v') setTool('pan');
    else if (key === '0') setZoom(fitZoomScale(), 'fit');
    else if (key === '1') setZoom(1);
    else if (event.key === '+' || event.key === '=') changeZoom(1.25);
    else if (event.key === '-' || event.key === '_') changeZoom(0.8);
  });

  window.addEventListener('keyup', (event) => {
    const space = event.code === 'Space' || event.key === ' ';
    if (!space || !state.spacePanning) return;
    event.preventDefault();
    state.spacePanning = false;
    syncCanvasInteractionUI();
  });

  window.addEventListener('blur', () => {
    if (!state.spacePanning && !state.panStart) return;
    state.spacePanning = false;
    if (state.panStart) endCanvasPan();
    else syncCanvasInteractionUI();
  });

  window.addEventListener('resize', () => {
    if (state.crop) updateCropOverlay();
  });

  syncExportControls();
  updateHistoryPanel();
  openProjectDb().then(() => setAutosaveStatus('자동 저장 준비')).catch(() => setAutosaveStatus('자동 저장 미지원', 'error'));

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', async () => {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let refreshing = false;

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || refreshing) return;
        if (state.hasImage) {
          toast('새 버전이 준비되었습니다. 작업을 저장한 뒤 새로고침하세요.');
          return;
        }
        refreshing = true;
        location.reload();
      });

      try {
        const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
        // Ask for an update immediately instead of waiting for the browser's
        // normal service-worker update interval.
        await registration.update();
      } catch (error) {
        console.warn('Service worker update failed', error);
      }
    });
  }
})();
