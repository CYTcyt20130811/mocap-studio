// ============================================================
// SkeletonMapper - 姿态数据映射到 3D 模型骨骼
// 将 MediaPipe 33 关键点映射到骨骼动画
// ============================================================

import * as THREE from 'three';
import { POSE_LANDMARKS } from './pose-detector.js';

// MediaPipe 关键点 → 通用人体骨骼关节映射
// 每个关节由 1-2 个 MediaPipe 关键点计算
const JOINT_MAP = {
  // 髋部（用左右髋中点）
  hips: { landmarks: [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.RIGHT_HIP], method: 'midpoint' },
  // 脊柱
  spine: { landmarks: [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.RIGHT_HIP, POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER], method: 'spine' },
  // 胸部
  chest: { landmarks: [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER], method: 'midpoint' },
  // 颈部
  neck: { landmarks: [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.NOSE], method: 'neck' },
  // 头部
  head: { landmarks: [POSE_LANDMARKS.NOSE], method: 'direct' },
  // 左肩
  leftShoulder: { landmarks: [POSE_LANDMARKS.LEFT_SHOULDER], method: 'direct' },
  // 右肩
  rightShoulder: { landmarks: [POSE_LANDMARKS.RIGHT_SHOULDER], method: 'direct' },
  // 左肘
  leftElbow: { landmarks: [POSE_LANDMARKS.LEFT_ELBOW], method: 'direct' },
  // 右肘
  rightElbow: { landmarks: [POSE_LANDMARKS.RIGHT_ELBOW], method: 'direct' },
  // 左腕
  leftWrist: { landmarks: [POSE_LANDMARKS.LEFT_WRIST], method: 'direct' },
  // 右腕
  rightWrist: { landmarks: [POSE_LANDMARKS.RIGHT_WRIST], method: 'direct' },
  // 左髋
  leftHip: { landmarks: [POSE_LANDMARKS.LEFT_HIP], method: 'direct' },
  // 右髋
  rightHip: { landmarks: [POSE_LANDMARKS.RIGHT_HIP], method: 'direct' },
  // 左膝
  leftKnee: { landmarks: [POSE_LANDMARKS.LEFT_KNEE], method: 'direct' },
  // 右膝
  rightKnee: { landmarks: [POSE_LANDMARKS.RIGHT_KNEE], method: 'direct' },
  // 左踝
  leftAnkle: { landmarks: [POSE_LANDMARKS.LEFT_ANKLE], method: 'direct' },
  // 右踝
  rightAnkle: { landmarks: [POSE_LANDMARKS.RIGHT_ANKLE], method: 'direct' },
  // 左脚
  leftFoot: { landmarks: [POSE_LANDMARKS.LEFT_FOOT_INDEX], method: 'direct' },
  // 右脚
  rightFoot: { landmarks: [POSE_LANDMARKS.RIGHT_FOOT_INDEX], method: 'direct' },
};

// 模型骨骼名称匹配（常见骨骼命名）
const BONE_NAME_PATTERNS = {
  hips: ['hip', 'pelvis', 'root', 'hips', 'mixamorighips'],
  spine: ['spine', 'spine1', 'spine0', 'mixamorigspine'],
  chest: ['spine2', 'chest', 'spine3', 'mixamorigspine2'],
  neck: ['neck', 'mixamorigneck'],
  head: ['head', 'mixamorighead'],
  leftShoulder: ['leftshoulder', 'shoulder.l', 'l_shoulder', 'clavicle_l', 'mixamorigleftshoulder'],
  rightShoulder: ['rightshoulder', 'shoulder.r', 'r_shoulder', 'clavicle_r', 'mixamorigrightshoulder'],
  leftElbow: ['leftarm', 'leftforearm', 'forearm.l', 'l_forearm', 'mixamorigleftarm'],
  rightElbow: ['rightarm', 'rightforearm', 'forearm.r', 'r_forearm', 'mixamorigrightarm'],
  leftWrist: ['lefthand', 'hand.l', 'l_hand', 'mixamoriglefthand'],
  rightWrist: ['righthand', 'hand.r', 'r_hand', 'mixamorigrighthand'],
  leftHip: ['leftupleg', 'thigh.l', 'l_thigh', 'mixamorigleftupleg'],
  rightHip: ['rightupleg', 'thigh.r', 'r_thigh', 'mixamorigrightupleg'],
  leftKnee: ['leftleg', 'calf.l', 'l_calf', 'mixamorigleftleg'],
  rightKnee: ['rightleg', 'calf.r', 'r_calf', 'mixamorigrightleg'],
  leftAnkle: ['leftfoot', 'foot.l', 'l_foot', 'mixamorigleftfoot'],
  rightAnkle: ['rightfoot', 'foot.r', 'r_foot', 'mixamorigrightfoot'],
};

export class SkeletonMapper {
  constructor(scene, state) {
    this.scene = scene;
    this.state = state;
    this.jointPositions = {};  // 当前关节位置
    this.prevJointPositions = {};  // 上一帧关节位置（用于平滑）

    // 可视化：骨骼线
    this.boneLines = null;
    this.landmarkSpheres = [];

    // 创建可视化对象
    this._createVisualization();
  }

  _createVisualization() {
    // 骨骼线
    const boneGeom = new THREE.BufferGeometry();
    const positions = new Float32Array(3 * 2 * 20); // 最多 20 条线
    boneGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    boneGeom.setDrawRange(0, 0);
    const boneMat = new THREE.LineBasicMaterial({ color: 0x3fb950, linewidth: 1, transparent: true, opacity: 0.8 });
    this.boneLines = new THREE.LineSegments(boneGeom, boneMat);
    this.boneLines.name = '_mocap_bones';
    this.boneLines.frustumCulled = false;
    this.scene.add(this.boneLines);

    // 关键点球体
    for (let i = 0; i < 33; i++) {
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.03, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x58a6ff })
      );
      sphere.name = `_mocap_lm_${i}`;
      sphere.frustumCulled = false;
      sphere.visible = false;
      this.scene.add(sphere);
      this.landmarkSpheres.push(sphere);
    }
  }

  /**
   * 应用姿态数据到模型
   */
  applyPose(poseData, dt) {
    const landmarks = poseData.worldLandmarks?.[0];
    if (!landmarks || landmarks.length < 33) return;

    const { smoothing, scale, mirror } = this.state;

    // 计算关节位置
    const newPositions = this._computeJointPositions(landmarks, mirror, scale);

    // 平滑处理
    const smoothFactor = Math.pow(smoothing, dt * 60);
    for (const [name, pos] of Object.entries(newPositions)) {
      if (!this.jointPositions[name]) {
        this.jointPositions[name] = pos.clone();
      } else {
        this.jointPositions[name].lerp(pos, 1 - smoothFactor);
      }
    }

    // 更新模型骨骼
    this._updateModelBones();

    // 更新可视化
    this._updateBoneLines();
    this._updateLandmarkSpheres(landmarks);
  }

  _computeJointPositions(landmarks, mirror, scale) {
    const positions = {};

    const getPos = (idx) => {
      const lm = landmarks[idx];
      let x = lm.x;
      if (mirror) x = -x;
      return new THREE.Vector3(x * scale, lm.y * scale, lm.z * scale);
    };

    const midpoint = (idx1, idx2) => {
      return getPos(idx1).add(getPos(idx2)).multiplyScalar(0.5);
    };

    for (const [jointName, config] of Object.entries(JOINT_MAP)) {
      switch (config.method) {
        case 'direct':
          positions[jointName] = getPos(config.landmarks[0]);
          break;
        case 'midpoint':
          positions[jointName] = midpoint(config.landmarks[0], config.landmarks[1]);
          break;
        case 'neck':
          positions[jointName] = midpoint(config.landmarks[0], config.landmarks[1])
            .add(getPos(config.landmarks[2]))
            .multiplyScalar(0.5);
          break;
        case 'spine':
          const hipMid = midpoint(config.landmarks[0], config.landmarks[1]);
          const shoulderMid = midpoint(config.landmarks[2], config.landmarks[3]);
          positions[jointName] = hipMid.clone().add(shoulderMid).multiplyScalar(0.5);
          break;
      }
    }

    return positions;
  }

  _updateModelBones() {
    // 尝试驱动已加载模型的骨骼
    const model = this.scene.children.find(c => c._boneMap);
    if (!model) return;

    for (const [jointName, targetPos] of Object.entries(this.jointPositions)) {
      const patterns = BONE_NAME_PATTERNS[jointName];
      if (!patterns) continue;

      for (const pattern of patterns) {
        const bone = model._boneMap[pattern];
        if (bone) {
          // 更新骨骼世界位置
          bone.getWorldPosition(bone.position);
          // 计算目标位置（相对于父骨骼）
          if (bone.parent && bone.parent.isBone) {
            const parentWorldPos = new THREE.Vector3();
            bone.parent.getWorldPosition(parentWorldPos);
            const localTarget = targetPos.clone().sub(parentWorldPos);
            bone.position.lerp(localTarget, 0.5);
          } else {
            bone.position.lerp(targetPos, 0.5);
          }
          break;
        }
      }
    }
  }

  _updateBoneLines() {
    const connections = [
      ['hips', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head'],
      ['chest', 'leftShoulder'], ['chest', 'rightShoulder'],
      ['leftShoulder', 'leftElbow'], ['leftElbow', 'leftWrist'],
      ['rightShoulder', 'rightElbow'], ['rightElbow', 'rightWrist'],
      ['hips', 'leftHip'], ['hips', 'rightHip'],
      ['leftHip', 'leftKnee'], ['leftKnee', 'leftAnkle'], ['leftAnkle', 'leftFoot'],
      ['rightHip', 'rightKnee'], ['rightKnee', 'rightAnkle'], ['rightAnkle', 'rightFoot'],
    ];

    const positions = [];
    for (const [a, b] of connections) {
      const pa = this.jointPositions[a];
      const pb = this.jointPositions[b];
      if (pa && pb) {
        positions.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
      }
    }

    if (positions.length > 0) {
      const arr = new Float32Array(positions);
      this.boneLines.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      this.boneLines.geometry.setDrawRange(0, positions.length / 3);
      this.boneLines.geometry.attributes.position.needsUpdate = true;
    }
  }

  _updateLandmarkSpheres(landmarks) {
    const { mirror, scale } = this.state;
    for (let i = 0; i < Math.min(landmarks.length, this.landmarkSpheres.length); i++) {
      const lm = landmarks[i];
      const sphere = this.landmarkSpheres[i];
      sphere.position.set(
        (mirror ? -lm.x : lm.x) * scale,
        lm.y * scale,
        lm.z * scale
      );
    }
  }

  updateVisualization() {
    const showSkeleton = this.state.showSkeleton;
    const showLandmarks = this.state.showLandmarks;

    this.boneLines.visible = showSkeleton;
    this.landmarkSpheres.forEach(s => { s.visible = showLandmarks; });
  }
}