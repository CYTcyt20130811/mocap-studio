// ============================================================
// UIController - 界面控制逻辑
// 管理按钮、面板、日志等 UI 交互
// ============================================================

import { PoseDetector } from './pose-detector.js';

export class UIController {
  constructor(state, modelLoader, poseDetector, skeletonMapper, scene) {
    this.state = state;
    this.modelLoader = modelLoader;
    this.poseDetector = poseDetector;
    this.skeletonMapper = skeletonMapper;
    this.scene = scene;

    this._bindEvents();
    this._initCameraList();
  }

  _bindEvents() {
    // 摄像头
    document.getElementById('btn-start-cam').addEventListener('click', () => this._startCamera());
    document.getElementById('btn-stop-cam').addEventListener('click', () => this._stopCamera());

    // 模型
    document.getElementById('btn-load-file').addEventListener('click', () => {
      document.getElementById('file-input').click();
    });
    document.getElementById('file-input').addEventListener('change', (e) => this._handleFileSelect(e));
    document.getElementById('btn-load-sample').addEventListener('click', () => this._loadSample());

    // 追踪
    document.getElementById('btn-start-tracking').addEventListener('click', () => this._startTracking());
    document.getElementById('btn-stop-tracking').addEventListener('click', () => this._stopTracking());

    // 开关
    document.getElementById('toggle-skeleton').addEventListener('change', (e) => {
      this.state.showSkeleton = e.target.checked;
    });
    document.getElementById('toggle-landmarks').addEventListener('change', (e) => {
      this.state.showLandmarks = e.target.checked;
    });
    document.getElementById('toggle-mirror').addEventListener('change', (e) => {
      this.state.mirror = e.target.checked;
    });

    // 滑块
    document.getElementById('smooth-slider').addEventListener('input', (e) => {
      this.state.smoothing = parseFloat(e.target.value);
      document.getElementById('smooth-val').textContent = this.state.smoothing.toFixed(2);
    });
    document.getElementById('scale-slider').addEventListener('input', (e) => {
      this.state.scale = parseFloat(e.target.value);
      document.getElementById('scale-val').textContent = this.state.scale.toFixed(2);
    });

    // 拖拽加载
    const viewport = document.getElementById('viewport');
    viewport.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); });
    viewport.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        this._loadModelFromFile(files[0]);
      }
    });
  }

  async _initCameraList() {
    try {
      // 先请求权限以获取标签
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(t => t.stop());

      const cameras = await PoseDetector.listCameras();
      const select = document.getElementById('camera-select');
      select.innerHTML = '';
      cameras.forEach((cam, i) => {
        const opt = document.createElement('option');
        opt.value = cam.deviceId;
        opt.textContent = cam.label || `摄像头 ${i + 1}`;
        select.appendChild(opt);
      });
    } catch (e) {
      this.log('获取摄像头列表失败: ' + e.message, 'warn');
    }
  }

  async _startCamera() {
    try {
      const select = document.getElementById('camera-select');
      const deviceId = select.value || null;

      if (!this.poseDetector.landmarker) {
        this.log('正在初始化 MediaPipe Pose...', 'info');
        await this.poseDetector.initialize();
        this.log('MediaPipe Pose 初始化完成', 'success');
      }

      this.log('正在开启摄像头...', 'info');
      await this.poseDetector.startCamera(deviceId);
      this.state.cameraReady = true;
      document.getElementById('track-status').textContent = '● 摄像头在线';
      document.getElementById('track-status').style.color = '#3fb950';
      this.log('摄像头已就绪', 'success');
    } catch (e) {
      this.log('摄像头启动失败: ' + e.message, 'error');
    }
  }

  _stopCamera() {
    this.poseDetector.stopCamera();
    this.state.cameraReady = false;
    this.state.tracking = false;
    document.getElementById('track-status').textContent = '● 摄像头已停止';
    document.getElementById('track-status').style.color = '#8b949e';
    this.log('摄像头已停止', 'info');
  }

  async _handleFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    await this._loadModelFromFile(file);
    e.target.value = '';
  }

  async _loadModelFromFile(file) {
    try {
      this.log(`正在加载: ${file.name}...`, 'info');
      const result = await this.modelLoader.loadFromFile(file);
      this.state.modelLoaded = true;
      this.state.modelHasSkeleton = result.hasSkeleton;

      const ext = file.name.split('.').pop().toUpperCase();
      document.getElementById('model-name').textContent = file.name;
      document.getElementById('bone-count').textContent = result.hasSkeleton ? '有骨骼' : '无骨骼（可视化骨架）';

      this._addModelToList(file.name, ext);

      this.log(`模型加载完成: ${file.name} (${ext})`, 'success');
      if (result.hasSkeleton) {
        this.log('检测到模型骨骼，已自动映射', 'success');
      } else {
        this.log('模型无内置骨骼，将使用可视化骨架追踪', 'info');
      }
    } catch (e) {
      this.log(`模型加载失败: ${e.message}`, 'error');
    }
  }

  async _loadSample() {
    try {
      this.log('正在加载示例模型...', 'info');
      const result = this.modelLoader.loadSampleModel();
      this.state.modelLoaded = true;
      this.state.modelHasSkeleton = true;

      document.getElementById('model-name').textContent = '示例人形模型';
      document.getElementById('bone-count').textContent = '内置骨骼';

      this._addModelToList('示例人形模型', 'BUILTIN');

      this.log('示例模型加载完成', 'success');
    } catch (e) {
      this.log('示例模型加载失败: ' + e.message, 'error');
    }
  }

  _startTracking() {
    if (!this.state.cameraReady) {
      this.log('请先开启摄像头', 'warn');
      return;
    }
    if (!this.state.modelLoaded) {
      this.log('请先加载模型', 'warn');
      return;
    }
    this.state.tracking = true;
    this.log('动作追踪已开启！移动身体试试吧', 'success');
  }

  _stopTracking() {
    this.state.tracking = false;
    this.log('动作追踪已停止', 'info');
  }

  _addModelToList(name, format) {
    const list = document.getElementById('model-list');
    const item = document.createElement('div');
    item.className = 'model-item';
    item.innerHTML = `
      <span class="name">${name}</span>
      <span class="format">${format}</span>
      <span class="remove">✕</span>
    `;
    item.querySelector('.remove').addEventListener('click', () => {
      item.remove();
      if (this.modelLoader.currentModel) {
        this.scene.remove(this.modelLoader.currentModel);
        this.modelLoader.currentModel = null;
      }
      this.state.modelLoaded = false;
      document.getElementById('model-name').textContent = '未加载模型';
      document.getElementById('bone-count').textContent = '';
    });
    list.appendChild(item);
  }

  log(msg, type = 'info') {
    const logEl = document.getElementById('log');
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    const time = new Date().toLocaleTimeString();
    entry.textContent = `[${time}] ${msg}`;
    logEl.appendChild(entry);
    logEl.scrollTop = logEl.scrollHeight;
  }
}