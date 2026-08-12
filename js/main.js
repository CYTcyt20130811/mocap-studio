// ============================================================
// MoCap Studio - 实时动作捕捉 & 3D 模型驱动
// 主入口 - 应用编排
// ============================================================

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PoseDetector } from './pose-detector.js';
import { ModelLoader } from './model-loader.js';
import { SkeletonMapper } from './skeleton-mapper.js';
import { UIController } from './ui-controller.js';

// ============================================================
// 全局状态
// ============================================================
const state = {
  cameraReady: false,
  tracking: false,
  modelLoaded: false,
  modelHasSkeleton: false,
  smoothing: 0.6,
  scale: 1.0,
  showSkeleton: true,
  showLandmarks: true,
  mirror: true,
};

// ============================================================
// Three.js 场景初始化
// ============================================================
const viewport = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(viewport.clientWidth, viewport.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, viewport.clientWidth / viewport.clientHeight, 0.1, 100);
camera.position.set(0, 1.5, 5);
camera.lookAt(0, 1, 0);

// 光照
const ambientLight = new THREE.AmbientLight(0x404060, 1.5);
scene.add(ambientLight);
const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
keyLight.position.set(3, 5, 4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x58a6ff, 1.2);
rimLight.position.set(-3, 2, -2);
scene.add(rimLight);
const fillLight = new THREE.DirectionalLight(0xff8855, 0.8);
fillLight.position.set(0, 0.5, -3);
scene.add(fillLight);

// 地面
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x1a1f2e, roughness: 0.8 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.01;
ground.receiveShadow = true;
scene.add(ground);

// 网格线
const grid = new THREE.GridHelper(10, 20, 0x30363d, 0x21262d);
grid.position.y = 0;
scene.add(grid);

// OrbitControls
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.update();

// ============================================================
// 模块实例化
// ============================================================
const modelLoader = new ModelLoader(scene);
const skeletonMapper = new SkeletonMapper(scene, state);
const poseDetector = new PoseDetector();
const uiController = new UIController(state, modelLoader, poseDetector, skeletonMapper, scene);

// ============================================================
// 主循环
// ============================================================
let lastTime = performance.now();
let frameCount = 0;
let fpsTimer = 0;

function animate(timestamp) {
  requestAnimationFrame(animate);

  // FPS
  frameCount++;
  if (timestamp - fpsTimer >= 1000) {
    const fps = Math.round(frameCount / ((timestamp - fpsTimer) / 1000));
    document.getElementById('fps').textContent = `FPS: ${fps}`;
    frameCount = 0;
    fpsTimer = timestamp;
  }

  const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  // 更新姿态数据
  if (state.cameraReady && state.tracking) {
    const poseData = poseDetector.getLatestPose();
    if (poseData && poseData.worldLandmarks) {
      skeletonMapper.applyPose(poseData, dt);
    }
  }

  // 更新骨骼可视化
  skeletonMapper.updateVisualization();

  // 渲染
  controls.update();
  renderer.render(scene, camera);
}

// ============================================================
// 窗口大小调整
// ============================================================
window.addEventListener('resize', () => {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
});

// ============================================================
// 键盘快捷键
// ============================================================
window.addEventListener('keydown', (e) => {
  switch (e.key.toLowerCase()) {
    case 'r': camera.position.set(0, 1.5, 5); controls.target.set(0, 1, 0); controls.update(); break;
    case 'f': if (modelLoader.currentModel) {
      const box = new THREE.Box3().setFromObject(modelLoader.currentModel);
      const center = box.getCenter(new THREE.Vector3());
      controls.target.copy(center);
      camera.position.set(center.x, center.y + 1.5, center.z + 4);
      controls.update();
    } break;
    case 't': state.tracking = !state.tracking; uiController.log(state.tracking ? '追踪已开启' : '追踪已暂停', 'info'); break;
    case 's': state.showSkeleton = !state.showSkeleton; document.getElementById('toggle-skeleton').checked = state.showSkeleton; break;
    case 'l': state.showLandmarks = !state.showLandmarks; document.getElementById('toggle-landmarks').checked = state.showLandmarks; break;
  }
});

// ============================================================
// 启动
// ============================================================
uiController.log('MoCap Studio 已就绪', 'success');
uiController.log('点击「开启摄像头」开始', 'info');
uiController.log('然后加载模型文件，点击「开始追踪」', 'info');

requestAnimationFrame(animate);