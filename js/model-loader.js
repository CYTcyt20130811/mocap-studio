// ============================================================
// ModelLoader - 多格式 3D 模型加载器
// 支持：GLB, GLTF, FBX, OBJ, STL, DAE, PLY, 3DS
// ============================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { ColladaLoader } from 'three/addons/loaders/ColladaLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';
import { TDSLoader } from 'three/addons/loaders/TDSLoader.js';

const FORMAT_MAP = {
  glb: 'gltf', gltf: 'gltf',
  fbx: 'fbx',
  obj: 'obj',
  stl: 'stl',
  dae: 'dae',
  ply: 'ply',
  '3ds': '3ds',
};

export class ModelLoader {
  constructor(scene) {
    this.scene = scene;
    this.currentModel = null;
    this.loadedModels = [];
    this._gltfLoader = new GLTFLoader();
    this._fbxLoader = new FBXLoader();
    this._objLoader = new OBJLoader();
    this._stlLoader = new STLLoader();
    this._daeLoader = new ColladaLoader();
    this._plyLoader = new PLYLoader();
    this._tdsLoader = new TDSLoader();

    // 默认材质
    this.defaultMaterial = new THREE.MeshStandardMaterial({
      color: 0x8b7fd8,
      roughness: 0.5,
      metalness: 0.1,
    });
    this.defaultMaterial.name = '_mocap_default';
  }

  /**
   * 从文件对象加载模型
   */
  async loadFromFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    const format = FORMAT_MAP[ext] || ext;
    const url = URL.createObjectURL(file);

    let model;
    switch (format) {
      case 'gltf':
        model = await this._loadGLTF(url);
        break;
      case 'fbx':
        model = await this._loadFBX(url);
        break;
      case 'obj':
        model = await this._loadOBJ(url);
        break;
      case 'stl':
        model = await this._loadSTL(url);
        break;
      case 'dae':
        model = await this._loadDAE(url);
        break;
      case 'ply':
        model = await this._loadPLY(url);
        break;
      case '3ds':
        model = await this._load3DS(url);
        break;
      default:
        URL.revokeObjectURL(url);
        throw new Error(`不支持的格式: .${ext}`);
    }

    URL.revokeObjectURL(url);

    // 处理模型
    this._processModel(model, file.name, ext);

    return model;
  }

  /**
   * 加载示例模型（内置简单人形）
   */
  loadSampleModel() {
    // 移除旧模型
    if (this.currentModel) {
      this.scene.remove(this.currentModel);
    }

    const group = new THREE.Group();
    group.name = 'sample_humanoid';

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x8b7fd8, roughness: 0.4, metalness: 0.1 });
    const jointMat = new THREE.MeshStandardMaterial({ color: 0x58a6ff, roughness: 0.3, metalness: 0.2, emissive: 0x111133 });

    // 辅助函数
    const addJoint = (pos, radius = 0.08, mat = jointMat) => {
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 16), mat);
      sphere.position.copy(pos);
      sphere.castShadow = true;
      group.add(sphere);
      return sphere;
    };

    const addBone = (start, end, radius = 0.04) => {
      const dir = new THREE.Vector3().subVectors(end, start);
      const len = dir.length();
      const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), bodyMat);
      cyl.position.copy(mid);
      cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      cyl.castShadow = true;
      group.add(cyl);
    };

    // 构建骨骼 - 使用 MediaPipe 坐标系 (Y轴朝上)
    // 髋部（中心）
    const hip = new THREE.Vector3(0, 0.85, 0);
    addJoint(hip, 0.1);

    // 躯干
    const spine = new THREE.Vector3(0, 1.1, 0);
    const chest = new THREE.Vector3(0, 1.35, 0);
    addJoint(spine, 0.08);
    addJoint(chest, 0.09);
    addBone(hip, spine);
    addBone(spine, chest);

    // 头部
    const neck = new THREE.Vector3(0, 1.52, 0);
    const head = new THREE.Vector3(0, 1.62, 0);
    addJoint(neck, 0.06);
    addJoint(head, 0.1);
    addBone(chest, neck);
    addBone(neck, head);

    // 左右肩膀
    const lShoulder = new THREE.Vector3(-0.2, 1.35, 0);
    const rShoulder = new THREE.Vector3(0.2, 1.35, 0);
    addJoint(lShoulder, 0.07);
    addJoint(rShoulder, 0.07);
    addBone(chest, lShoulder);
    addBone(chest, rShoulder);

    // 手臂
    [-1, 1].forEach(side => {
      const s = side;
      const shoulder = new THREE.Vector3(s * 0.2, 1.35, 0);
      const elbow = new THREE.Vector3(s * 0.35, 1.25, 0);
      const wrist = new THREE.Vector3(s * 0.5, 1.1, 0);
      addJoint(elbow, 0.06);
      addJoint(wrist, 0.05);
      addBone(shoulder, elbow);
      addBone(elbow, wrist);
    });

    // 腿
    [-1, 1].forEach(side => {
      const s = side;
      const hipJ = new THREE.Vector3(s * 0.1, 0.85, 0);
      const knee = new THREE.Vector3(s * 0.12, 0.45, 0);
      const ankle = new THREE.Vector3(s * 0.12, 0.08, 0);
      addJoint(hipJ, 0.07);
      addJoint(knee, 0.06);
      addJoint(ankle, 0.05);
      addBone(hipJ, knee);
      addBone(knee, ankle);
    });

    // 躯干填充
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.15, 0.5, 8, 12),
      bodyMat
    );
    torso.position.set(0, 1.1, 0);
    torso.castShadow = true;
    group.add(torso);

    this.currentModel = group;
    this.scene.add(group);
    this._setupModelBones(group);

    return {
      object: group,
      hasSkeleton: true,
      format: 'builtin',
      name: '示例人形模型',
    };
  }

  // ============================================================
  // 私有方法
  // ============================================================

  _loadGLTF(url) {
    return new Promise((resolve, reject) => {
      this._gltfLoader.load(url, resolve, undefined, reject);
    });
  }

  _loadFBX(url) {
    return new Promise((resolve, reject) => {
      this._fbxLoader.load(url, resolve, undefined, reject);
    });
  }

  _loadOBJ(url) {
    return new Promise((resolve, reject) => {
      this._objLoader.load(url, resolve, undefined, reject);
    });
  }

  _loadSTL(url) {
    return new Promise((resolve, reject) => {
      this._stlLoader.load(url, geometry => {
        const mesh = new THREE.Mesh(geometry, this.defaultMaterial.clone());
        resolve(mesh);
      }, undefined, reject);
    });
  }

  _loadDAE(url) {
    return new Promise((resolve, reject) => {
      this._daeLoader.load(url, resolve, undefined, reject);
    });
  }

  _loadPLY(url) {
    return new Promise((resolve, reject) => {
      this._plyLoader.load(url, geometry => {
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, this.defaultMaterial.clone());
        resolve(mesh);
      }, undefined, reject);
    });
  }

  _load3DS(url) {
    return new Promise((resolve, reject) => {
      this._tdsLoader.load(url, resolve, undefined, reject);
    });
  }

  _processModel(model, name, ext) {
    // 移除旧模型
    if (this.currentModel) {
      this.scene.remove(this.currentModel);
    }

    let object;
    let hasSkeleton = false;

    if (model.scene) {
      // GLTF / DAE
      object = model.scene;
      hasSkeleton = this._hasSkeleton(object);
    } else if (model.isMesh) {
      // OBJ / STL / PLY 单 mesh
      object = model;
    } else if (model.isGroup || model.isObject3D) {
      // FBX / 3DS
      object = model;
      hasSkeleton = this._hasSkeleton(object);
    } else {
      throw new Error('无法解析模型结构');
    }

    object.name = name;
    this._normalizeModel(object);
    this.scene.add(object);
    this.currentModel = object;

    if (hasSkeleton) {
      this._setupModelBones(object);
    }

    if (!hasSkeleton) {
      // 无骨骼模型：创建一个默认骨骼映射到关键点
      console.warn('模型无骨骼，将使用可视化骨架');
    }

    return { object, hasSkeleton, format: ext, name };
  }

  _hasSkeleton(object) {
    let found = false;
    object.traverse(child => {
      if (child.isBone || child.isSkinnedMesh) found = true;
    });
    return found;
  }

  _normalizeModel(object) {
    // 计算包围盒并居中
    const box = new THREE.Box3().setFromObject(object);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    // 将模型放到原点
    object.position.sub(center);
    object.position.y += size.y / 2;

    // 缩放至合适大小（目标高度约 1.8m）
    const targetHeight = 1.8;
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim > 0 && maxDim < 10) {
      const scale = targetHeight / maxDim;
      object.scale.setScalar(scale);
    }

    // 设置阴影
    object.traverse(child => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  _setupModelBones(object) {
    // 收集骨骼，建立名称到骨骼的映射
    object._boneMap = {};
    object._allBones = [];

    object.traverse(child => {
      if (child.isBone) {
        object._allBones.push(child);
        object._boneMap[child.name.toLowerCase()] = child;
      }
    });

    if (object._allBones.length > 0) {
      console.log(`检测到 ${object._allBones.length} 根骨骼:`, object._allBones.map(b => b.name));
    }
  }
}