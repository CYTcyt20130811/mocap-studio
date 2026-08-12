// ============================================================
// PoseDetector - MediaPipe Pose 姿态检测
// 使用 MediaPipe Pose Landmarker 检测 33 个关键点
// ============================================================

import { PoseLandmarker, FilesetResolver, DrawingUtils } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';

// MediaPipe Pose 33 个关键点索引及名称
export const POSE_LANDMARKS = {
  NOSE: 0,
  LEFT_EYE_INNER: 1, LEFT_EYE: 2, LEFT_EYE_OUTER: 3,
  RIGHT_EYE_INNER: 4, RIGHT_EYE: 5, RIGHT_EYE_OUTER: 6,
  LEFT_EAR: 7, RIGHT_EAR: 8,
  MOUTH_LEFT: 9, MOUTH_RIGHT: 10,
  LEFT_SHOULDER: 11, RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13, RIGHT_ELBOW: 14,
  LEFT_WRIST: 15, RIGHT_WRIST: 16,
  LEFT_PINKY: 17, RIGHT_PINKY: 18,
  LEFT_INDEX: 19, RIGHT_INDEX: 20,
  LEFT_THUMB: 21, RIGHT_THUMB: 22,
  LEFT_HIP: 23, RIGHT_HIP: 24,
  LEFT_KNEE: 25, RIGHT_KNEE: 26,
  LEFT_ANKLE: 27, RIGHT_ANKLE: 28,
  LEFT_HEEL: 29, RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31, RIGHT_FOOT_INDEX: 32,
};

// 骨骼连线定义
export const POSE_CONNECTIONS = [
  [0, 1], [0, 4], [1, 2], [2, 3], [4, 5], [5, 6],   // 面部
  [9, 10],                                             // 嘴巴
  [11, 12],                                            // 肩膀
  [11, 13], [13, 15], [15, 17], [15, 19], [15, 21],  // 左臂
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22],  // 右臂
  [11, 23], [12, 24], [23, 24],                       // 躯干
  [23, 25], [25, 27], [27, 29], [27, 31],             // 左腿
  [24, 26], [26, 28], [28, 30], [28, 32],             // 右腿
];

export class PoseDetector {
  constructor() {
    this.landmarker = null;
    this.latestPose = null;
    this.running = false;
    this.video = document.getElementById('video');
    this.canvas = document.getElementById('pose-overlay');
    this.ctx = this.canvas.getContext('2d');
    this.drawingUtils = null;
    this._frameId = null;
  }

  async initialize() {
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );
      this.landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        outputSegmentationMasks: false,
      });
      this.drawingUtils = new DrawingUtils(this.ctx);
      return true;
    } catch (e) {
      console.error('PoseDetector init failed:', e);
      throw e;
    }
  }

  async startCamera(deviceId = null) {
    const constraints = {
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        facingMode: 'user',
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      },
    };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.video.srcObject = stream;
    await this.video.play();

    this.canvas.width = this.video.videoWidth;
    this.canvas.height = this.video.videoHeight;
    this.running = true;
    this._detectLoop();
  }

  stopCamera() {
    this.running = false;
    if (this._frameId) cancelAnimationFrame(this._frameId);
    if (this.video.srcObject) {
      this.video.srcObject.getTracks().forEach(t => t.stop());
      this.video.srcObject = null;
    }
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.latestPose = null;
  }

  async _detectLoop() {
    if (!this.running || !this.landmarker) return;
    this._frameId = requestAnimationFrame(() => this._detectLoop());

    if (this.video.readyState < 2) return;

    const timestamp = performance.now();
    const results = this.landmarker.detectForVideo(this.video, timestamp);

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.save();

    if (results.landmarks && results.landmarks.length > 0) {
      this.latestPose = results;
      // 绘制关键点
      for (const lm of results.landmarks) {
        this.drawingUtils.drawLandmarks(lm, { color: '#58a6ff', lineWidth: 1.5, radius: 3 });
        this.drawingUtils.drawConnectors(lm, POSE_CONNECTIONS, { color: '#3fb950', lineWidth: 1.5 });
      }
    }

    this.ctx.restore();
  }

  getLatestPose() {
    return this.latestPose;
  }

  static async listCameras() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter(d => d.kind === 'videoinput');
  }
}