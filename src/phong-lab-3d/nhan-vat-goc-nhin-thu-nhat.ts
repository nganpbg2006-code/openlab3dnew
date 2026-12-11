import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BENCH_SURFACE_Y, DEFAULT_LAB_ROOM_CONFIG } from './dong-co-moi-truong-phong-lab';

export type CharacterViewMode =
  | 'overview'
  | 'first-person'
  | 'third-person'
  | 'bench-look';

export function isCharacterControlMode(mode: CharacterViewMode): boolean {
  return mode === 'first-person' || mode === 'third-person';
}

export const CHARACTER_MODEL_GLB_URL =
  'https://huggingface.co/datasets/tuongvytrinhnguyen/3D-boy/resolve/main/Meshy_AI_Boy_Cartoon_Figure_20261207_image-to-3d-texture.glb';
export const CHARACTER_TARGET_HEIGHT_M = 1.7;

export const FP_EYE_HEIGHT_M = 1.65;
export const FP_EYE_FORWARD_OFFSET_M = 0.12;
export const TP_CAMERA_DISTANCE_M = 2.45;
export const TP_TARGET_HEIGHT_M = 1.28;
export const GLB_HEAD_CLIP_LOCAL_Y = 1.18;
export const FP_CHARACTER_RADIUS_M = 0.28;
export const FP_PITCH_MIN_RAD = (-80 * Math.PI) / 180;
export const FP_PITCH_MAX_RAD = (80 * Math.PI) / 180;
export const FP_WALK_SPEED_MPS = 2.45;
export const FP_SPRINT_SPEED_MPS = 4.35;
export const FP_JUMP_VELOCITY_MPS = 4.65;
export const FP_GRAVITY_MPS2 = 13.8;

/**
 * Nhận diện điện thoại cảm ứng nhỏ (`pointer: coarse` && cạnh ngắn < 600px).
 * Laptop / PC / Máy tính bảng (>= 600px) sẽ ẩn hoàn toàn Joystick ảo và dùng phím tắt WASD.
 */
export function detectIsMobilePhone(
  viewportW?: number,
  viewportH?: number,
): boolean {
  if (typeof window === 'undefined') return false;
  const w = viewportW ?? window.innerWidth;
  const h = viewportH ?? window.innerHeight;
  const shortEdge = Math.min(w, h);
  const coarsePointer =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : 'ontouchstart' in window;
  return coarsePointer && shortEdge > 0 && shortEdge < 600;
}

export interface LabObstacleSpec {
  id: string;
  labelVi: string;
  box: THREE.Box3;
}

const ROOM_INNER_MIN_X = -6.94;
const ROOM_INNER_MAX_X = 6.94;
const ROOM_INNER_MIN_Z = -3.74;
const ROOM_INNER_MAX_Z = 6.14;

/**
 * Các khối va chạm tĩnh trong phòng thí nghiệm (tính bằng mét):
 * - Bàn thí nghiệm trung tâm: 5.20 × 2.52 m tại (0, 0..0.92, 0)
 * - Tủ kính 2 tầng phía sau bàn
 * - 2 cụm Kệ gỗ & Tủ vật phẩm hai bên bàn
 */
export function createLabCollisionObstacles(): LabObstacleSpec[] {
  const halfBenchW = DEFAULT_LAB_ROOM_CONFIG.bench.widthM * 0.5;
  const halfBenchD = DEFAULT_LAB_ROOM_CONFIG.bench.depthM * 0.5;
  const sideOffsetX = halfBenchW + 0.52;

  return [
    {
      id: 'main-bench',
      labelVi: 'Bàn thí nghiệm trung tâm',
      box: new THREE.Box3(
        new THREE.Vector3(-halfBenchW, 0, -halfBenchD),
        new THREE.Vector3(halfBenchW, 0.92, halfBenchD),
      ),
    },
    {
      id: 'bench-glass-cabinet',
      labelVi: 'Tủ kính 2 tầng phía sau bàn',
      box: new THREE.Box3(
        new THREE.Vector3(-0.88, 0, -halfBenchD - 0.42),
        new THREE.Vector3(0.88, 1.48, -halfBenchD),
      ),
    },
    {
      id: 'side-shelf-left',
      labelVi: 'Kệ & tủ vật phẩm bên trái',
      box: new THREE.Box3(
        new THREE.Vector3(-sideOffsetX - 0.48, 0, -0.46),
        new THREE.Vector3(-sideOffsetX + 0.48, 1.22, 0.26),
      ),
    },
    {
      id: 'side-shelf-right',
      labelVi: 'Kệ & tủ vật phẩm bên phải',
      box: new THREE.Box3(
        new THREE.Vector3(sideOffsetX - 0.48, 0, -0.46),
        new THREE.Vector3(sideOffsetX + 0.48, 1.22, 0.26),
      ),
    },
  ];
}

const _charScratchBox = new THREE.Box3();
const _charScratchMin = new THREE.Vector3();
const _charScratchMax = new THREE.Vector3();

/**
 * Kiểm tra va chạm Box3 và trượt mượt theo tường/cạnh bàn trên mặt phẳng ngang XZ.
 */
export function resolveCharacterCollisionXZ(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextZ: number,
  obstacles: readonly LabObstacleSpec[],
  radius = FP_CHARACTER_RADIUS_M,
): { x: number; z: number; collided: boolean } {
  const minX = ROOM_INNER_MIN_X + radius;
  const maxX = ROOM_INNER_MAX_X - radius;
  const minZ = ROOM_INNER_MIN_Z + radius;
  const maxZ = ROOM_INNER_MAX_Z - radius;

  let resolvedX = THREE.MathUtils.clamp(nextX, minX, maxX);
  let resolvedZ = THREE.MathUtils.clamp(nextZ, minZ, maxZ);
  let collided = resolvedX !== nextX || resolvedZ !== nextZ;

  const hitsAny = (cx: number, cz: number): boolean => {
    _charScratchMin.set(cx - radius, 0.05, cz - radius);
    _charScratchMax.set(cx + radius, FP_EYE_HEIGHT_M, cz + radius);
    _charScratchBox.set(_charScratchMin, _charScratchMax);
    for (let i = 0; i < obstacles.length; i++) {
      if (_charScratchBox.intersectsBox(obstacles[i].box)) {
        return true;
      }
    }
    return false;
  };

  if (hitsAny(resolvedX, prevZ)) {
    resolvedX = THREE.MathUtils.clamp(prevX, minX, maxX);
    collided = true;
  }
  if (hitsAny(resolvedX, resolvedZ)) {
    resolvedZ = THREE.MathUtils.clamp(prevZ, minZ, maxZ);
    collided = true;
  }
  if (hitsAny(resolvedX, resolvedZ)) {
    resolvedX = THREE.MathUtils.clamp(prevX, minX, maxX);
    resolvedZ = THREE.MathUtils.clamp(prevZ, minZ, maxZ);
    collided = true;
  }

  return { x: resolvedX, z: resolvedZ, collided };
}

export interface LookTargetPreset {
  id: string;
  labelVi: string;
  camPos: THREE.Vector3;
  camTarget: THREE.Vector3;
}

/**
 * Xác định bàn thí nghiệm hoặc bảng tường phù hợp nhất khi bấm phím L ("Chế độ chuyên sâu").
 */
export function findBestLookTargetNearCharacter(
  charX: number,
  charZ: number,
  yaw: number,
): LookTargetPreset {
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);

  interface CandidateStation {
    id: string;
    labelVi: string;
    anchorX: number;
    anchorZ: number;
    maxDistM: number;
    build: () => LookTargetPreset;
  }

  const stations: CandidateStation[] = [
    {
      id: 'blackboard',
      labelVi: 'Bảng đen phòng thí nghiệm',
      anchorX: 0,
      anchorZ: -3.72,
      maxDistM: 4.1,
      build: () => ({
        id: 'blackboard',
        labelVi: 'Bảng đen phòng thí nghiệm',
        camPos: new THREE.Vector3(THREE.MathUtils.clamp(charX * 0.4, -1.2, 1.2), 1.94, -1.78),
        camTarget: new THREE.Vector3(THREE.MathUtils.clamp(charX * 0.3, -0.8, 0.8), 1.98, -3.72),
      }),
    },
    {
      id: 'reactivity-wall',
      labelVi: 'Bảng Dãy hoạt động hóa học',
      anchorX: -4.62,
      anchorZ: -3.65,
      maxDistM: 3.8,
      build: () => ({
        id: 'reactivity-wall',
        labelVi: 'Bảng Dãy hoạt động hóa học',
        camPos: new THREE.Vector3(-4.62, 1.96, -1.65),
        camTarget: new THREE.Vector3(-4.62, 2.0, -3.67),
      }),
    },
    {
      id: 'periodic-wall',
      labelVi: 'Bảng Tuần hoàn Nguyên tố 3D',
      anchorX: 6.9,
      anchorZ: -0.25,
      maxDistM: 4.0,
      build: () => ({
        id: 'periodic-wall',
        labelVi: 'Bảng Tuần hoàn Nguyên tố 3D',
        camPos: new THREE.Vector3(4.35, 2.22, -0.25),
        camTarget: new THREE.Vector3(6.91, 2.28, -0.25),
      }),
    },
    {
      id: 'codon-wall',
      labelVi: 'Bảng Mã di truyền 64 Codon',
      anchorX: 6.9,
      anchorZ: 3.42,
      maxDistM: 4.0,
      build: () => ({
        id: 'codon-wall',
        labelVi: 'Bảng Mã di truyền 64 Codon',
        camPos: new THREE.Vector3(4.38, 2.22, 3.42),
        camTarget: new THREE.Vector3(6.91, 2.28, 3.42),
      }),
    },
    {
      id: 'five-kingdoms-wall',
      labelVi: 'Bảng Hệ thống 5 Giới Sinh vật',
      anchorX: -6.85,
      anchorZ: 0.65,
      maxDistM: 4.2,
      build: () => ({
        id: 'five-kingdoms-wall',
        labelVi: 'Bảng Hệ thống 5 Giới Sinh vật',
        camPos: new THREE.Vector3(-4.15, 2.12, 0.65),
        camTarget: new THREE.Vector3(-6.86, 2.16, 0.65),
      }),
    },
    {
      id: 'wall-shelves',
      labelVi: 'Kệ mô hình Nguyên tử & DNA/RNA',
      anchorX: 3.82,
      anchorZ: -3.55,
      maxDistM: 3.8,
      build: () => ({
        id: 'wall-shelves',
        labelVi: 'Kệ mô hình Nguyên tử & DNA/RNA',
        camPos: new THREE.Vector3(3.82, 2.05, -1.85),
        camTarget: new THREE.Vector3(3.82, 2.02, -3.58),
      }),
    },
  ];

  const clampedBenchX = THREE.MathUtils.clamp(charX, -2.2, 2.2);
  const clampedBenchZ = THREE.MathUtils.clamp(charZ, -1.2, 1.2);
  const distToBench = Math.hypot(charX - clampedBenchX, charZ - clampedBenchZ);

  let bestScore = Infinity;
  let bestPreset: LookTargetPreset | null = null;

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const dx = s.anchorX - charX;
    const dz = s.anchorZ - charZ;
    const dist = Math.hypot(dx, dz);
    if (dist > s.maxDistM) continue;
    const invD = dist > 1e-4 ? 1 / dist : 1;
    const dot = dx * invD * fwdX + dz * invD * fwdZ;
    if (dot < 0.22 && dist > 1.8) continue;
    const score = dist - dot * 1.45;
    if (score < bestScore) {
      bestScore = score;
      bestPreset = s.build();
    }
  }

  const benchDx = clampedBenchX - charX;
  const benchDz = clampedBenchZ - charZ;
  const benchInvD = distToBench > 1e-4 ? 1 / distToBench : 1;
  const benchDot = benchDx * benchInvD * fwdX + benchDz * benchInvD * fwdZ;
  const benchScore = distToBench - benchDot * 1.2;

  if (!bestPreset || (distToBench < 2.6 && benchScore <= bestScore + 0.35)) {
    const focusX = THREE.MathUtils.clamp(charX, -1.65, 1.65);
    const fromBack = charZ < -0.2;
    return {
      id: 'lab-bench',
      labelVi: 'Bàn thí nghiệm trung tâm',
      camPos: new THREE.Vector3(
        focusX,
        BENCH_SURFACE_Y + 0.64,
        fromBack ? -2.05 : 1.92,
      ),
      camTarget: new THREE.Vector3(
        focusX,
        BENCH_SURFACE_Y + 0.06,
        fromBack ? -0.15 : 0.05,
      ),
    };
  }

  return bestPreset;
}

/**
 * Chỉ trả về nhãn gợi ý [L] dưới tâm ngắm khi nhân vật đứng gần bàn thí nghiệm hoặc bảng tường.
 */
export function findNearbyLookHintNearCharacter(
  charX: number,
  charZ: number,
  yaw: number,
): string | null {
  const preset = findBestLookTargetNearCharacter(charX, charZ, yaw);
  if (preset.id !== 'lab-bench') {
    return preset.labelVi;
  }
  const clampedBenchX = THREE.MathUtils.clamp(charX, -2.35, 2.35);
  const clampedBenchZ = THREE.MathUtils.clamp(charZ, -1.3, 1.3);
  const distToBench = Math.hypot(charX - clampedBenchX, charZ - clampedBenchZ);
  return distToBench <= 2.35 ? preset.labelVi : null;
}

export interface LabCharacterModelOptions {
  modelUrl?: string | null;
  onLoaded?: () => void;
}

export interface LabCharacterModelHandle {
  group: THREE.Group;
  hasLoadedGltf: () => boolean;
  hasBoneRig: () => boolean;
  isFirstPersonHeadHidden: () => boolean;
  setFirstPersonMode: (isFirstPerson: boolean) => void;
  setPose: (
    walkPhase: number,
    moveBlend: number,
    isSprint: boolean,
    jumpOffsetY?: number,
    dtSec?: number,
  ) => void;
  dispose: () => void;
}

/**
 * Chuẩn hóa mô hình nhân vật 3D về đúng chiều cao mục tiêu (mặc định 1.7 đơn vị)
 * và đặt phần đáy bàn chân chạm chính xác mặt sàn (min.y = 0), căn giữa X/Z.
 */
export function normalizeCharacterModelScaleAndFloor(
  modelRoot: THREE.Object3D,
  targetHeight = CHARACTER_TARGET_HEIGHT_M,
): { height: number; minY: number; scaleFactor: number } {
  modelRoot.position.set(0, 0, 0);
  modelRoot.scale.setScalar(1);
  modelRoot.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(modelRoot);
  const rawHeight = rawBox.max.y - rawBox.min.y;
  const scaleFactor =
    Number.isFinite(rawHeight) && rawHeight > 1e-4 ? targetHeight / rawHeight : 1;

  modelRoot.scale.setScalar(scaleFactor);
  modelRoot.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(modelRoot);
  const center = scaledBox.getCenter(new THREE.Vector3());
  if (Number.isFinite(center.x)) modelRoot.position.x -= center.x;
  if (Number.isFinite(center.z)) modelRoot.position.z -= center.z;
  if (Number.isFinite(scaledBox.min.y)) modelRoot.position.y -= scaledBox.min.y;
  modelRoot.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(modelRoot);
  return {
    height: finalBox.max.y - finalBox.min.y,
    minY: finalBox.min.y,
    scaleFactor,
  };
}

interface DiscoveredCharacterBones {
  leftUpLeg: THREE.Object3D | null;
  rightUpLeg: THREE.Object3D | null;
  leftLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  restRotations: Map<THREE.Object3D, THREE.Euler>;
}

function discoverSkeletonBones(root: THREE.Object3D): DiscoveredCharacterBones {
  const restRotations = new Map<THREE.Object3D, THREE.Euler>();
  let leftUpLeg: THREE.Object3D | null = null;
  let rightUpLeg: THREE.Object3D | null = null;
  let leftLeg: THREE.Object3D | null = null;
  let rightLeg: THREE.Object3D | null = null;
  let leftArm: THREE.Object3D | null = null;
  let rightArm: THREE.Object3D | null = null;
  let spine: THREE.Object3D | null = null;

  root.traverse((node) => {
    const isBoneLike = (node as THREE.Bone).isBone || node.type === 'Bone';
    if (!isBoneLike) return;
    const n = node.name.toLowerCase();
    const isLeft = /(left|mixamorigl|\bl_|\bleft)/.test(n) || /_l$/.test(n) || /\.l$/.test(n);
    const isRight =
      /(right|mixamorigr|\br_|\bright)/.test(n) || /_r$/.test(n) || /\.r$/.test(n);

    if (!leftUpLeg && isLeft && /(upleg|thigh|hip)/.test(n)) leftUpLeg = node;
    else if (!rightUpLeg && isRight && /(upleg|thigh|hip)/.test(n)) rightUpLeg = node;
    else if (!leftLeg && isLeft && /(calf|shin|knee|\bleg)/.test(n) && !/(upleg|thigh)/.test(n))
      leftLeg = node;
    else if (!rightLeg && isRight && /(calf|shin|knee|\bleg)/.test(n) && !/(upleg|thigh)/.test(n))
      rightLeg = node;
    else if (!leftArm && isLeft && /(upperarm|arm|shoulder)/.test(n) && !/forearm/.test(n))
      leftArm = node;
    else if (!rightArm && isRight && /(upperarm|arm|shoulder)/.test(n) && !/forearm/.test(n))
      rightArm = node;
    else if (!spine && /(spine|torso|chest)/.test(n)) spine = node;

    restRotations.set(node, node.rotation.clone());
  });

  return {
    leftUpLeg,
    rightUpLeg,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    spine,
    restRotations,
  };
}

/**
 * Mô hình nhân vật 3D (ưu tiên nạp GLB Boy Cartoon Figure qua GLTFLoader và tự động chuẩn hóa 1.7m
 * chạm sàn y = 0; giữ sẵn nhân vật dự phòng có khớp gối bước chân trong lúc tải hoặc ngoại tuyến).
 * Hỗ trợ:
 * - AnimationClip có sẵn (AnimationMixer)
 * - Xương chân / tay nếu GLB có Skeleton
 * - Chuyển động nhún nhẹ + nghiêng người + xoay hông giả lập nếu file chưa có xương sẵn
 */
export function buildLabCharacterModel3D(
  options?: LabCharacterModelOptions,
): LabCharacterModelHandle {
  const root = new THREE.Group();
  root.name = 'fp_scientist_character_model';

  const fallbackDisposables: Array<{ dispose: () => void }> = [];
  const trackFallback = <T extends { dispose: () => void }>(item: T): T => {
    fallbackDisposables.push(item);
    return item;
  };

  // --- Mô hình cơ thể thống nhất (vai, cánh tay có đồng hồ, thân, chân gắn kết chặt chẽ, chỉ ẩn Đầu ở Góc nhìn 1) ---
  const fallbackPivot = new THREE.Group();
  fallbackPivot.name = 'fp_fallback_character_pivot';
  root.add(fallbackPivot);

  const coatMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.68,
      metalness: 0.03,
    }),
  );
  const innerCuffMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.72,
      metalness: 0.03,
    }),
  );
  const pantsMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const shirtMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.55,
      metalness: 0.06,
    }),
  );
  const shoeMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.42,
      metalness: 0.18,
    }),
  );
  const soleMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.55,
      metalness: 0.05,
    }),
  );
  const skinMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0xf3c6a3,
      roughness: 0.64,
      metalness: 0.01,
    }),
  );
  const nailMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0xfdeee3,
      roughness: 0.34,
      metalness: 0.04,
    }),
  );
  const hairMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0x1e1b18,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const glassesMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.14,
      metalness: 0.5,
      transparent: true,
      opacity: 0.76,
    }),
  );
  const watchStrapMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.68,
      metalness: 0.12,
    }),
  );
  const watchCaseMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.36,
      metalness: 0.55,
    }),
  );
  const watchBezelMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.24,
      roughness: 0.26,
      metalness: 0.38,
    }),
  );
  const watchDialMat = trackFallback(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.14,
      metalness: 0.42,
    }),
  );

  const thighGeo = trackFallback(new THREE.CapsuleGeometry(0.066, 0.28, 6, 14));
  const calfGeo = trackFallback(new THREE.CapsuleGeometry(0.054, 0.28, 6, 14));
  const shoeUpperGeo = trackFallback(new THREE.CapsuleGeometry(0.052, 0.12, 6, 14));
  const shoeSoleGeo = trackFallback(new THREE.CapsuleGeometry(0.054, 0.125, 6, 14));
  const upperArmGeo = trackFallback(new THREE.CapsuleGeometry(0.048, 0.20, 8, 14));
  const shoulderCapGeo = trackFallback(new THREE.SphereGeometry(0.064, 14, 12));
  const sharedSleeveGeo = trackFallback(createSoftLabSleeveGeometry());
  const sharedWristGeo = trackFallback(createSoftWristGeometry());
  const sharedCuffRimGeo = trackFallback(new THREE.TorusGeometry(0.036, 0.0045, 12, 28));
  const sharedDorsalPadGeo = trackFallback(new THREE.SphereGeometry(1, 16, 12));
  const sharedNailGeo = trackFallback(new THREE.SphereGeometry(0.0052, 10, 8));

  // Hai chân nối khít vào khung chậu (y = 0.78 -> đế giày chạm sát y = 0)
  const createArticulatedLeg = (side: -1 | 1) => {
    const hipPivot = new THREE.Group();
    hipPivot.name = side === -1 ? 'fp_leg_left_hip' : 'fp_leg_right_hip';
    hipPivot.position.set(0.098 * side, 0.78, 0);

    const hipJoint = new THREE.Mesh(
      trackFallback(new THREE.SphereGeometry(0.068, 14, 12)),
      pantsMat,
    );
    hipJoint.castShadow = true;
    hipPivot.add(hipJoint);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.set(0, -0.175, 0);
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.name = side === -1 ? 'fp_leg_left_knee' : 'fp_leg_right_knee';
    kneePivot.position.set(0, -0.35, 0);

    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.position.set(0, -0.175, 0);
    calf.castShadow = true;

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.36, 0);

    const shoeUpper = new THREE.Mesh(shoeUpperGeo, glassesMat);
    shoeUpper.material = shirtMat;
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(1.06, 1.0, 0.72);
    shoeUpper.position.set(0, 0.015, -0.055);
    shoeUpper.castShadow = true;

    const shoeSole = new THREE.Mesh(shoeSoleGeo, soleMat);
    shoeSole.rotation.x = Math.PI / 2;
    shoeSole.scale.set(1.1, 1.02, 0.42);
    shoeSole.position.set(0, -0.014, -0.055);
    shoeSole.castShadow = true;

    anklePivot.add(shoeUpper, shoeSole);
    kneePivot.add(calf, anklePivot);
    hipPivot.add(kneePivot);
    return { hipPivot, kneePivot, anklePivot };
  };

  const leftLeg = createArticulatedLeg(-1);
  const rightLeg = createArticulatedLeg(1);
  fallbackPivot.add(leftLeg.hipPivot, rightLeg.hipPivot);

  // Thân áo blouse (từ khung chậu y = 0.74 lên vai y = 1.38)
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'char_torso_group';
  torsoGroup.position.set(0, 1.07, 0);

  const pelvisMesh = new THREE.Mesh(
    trackFallback(new THREE.CylinderGeometry(0.168, 0.155, 0.16, 18)),
    pantsMat,
  );
  pelvisMesh.position.set(0, -0.28, 0);
  pelvisMesh.castShadow = true;
  torsoGroup.add(pelvisMesh);

  const torsoMesh = new THREE.Mesh(
    trackFallback(new THREE.CylinderGeometry(0.176, 0.19, 0.60, 20)),
    coatMat,
  );
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  const shoulderYoke = new THREE.Mesh(
    trackFallback(new THREE.CapsuleGeometry(0.088, 0.25, 8, 14)),
    coatMat,
  );
  shoulderYoke.rotation.z = Math.PI / 2;
  shoulderYoke.scale.set(0.95, 1.0, 0.78);
  shoulderYoke.position.set(0, 0.24, 0);
  shoulderYoke.castShadow = true;
  torsoGroup.add(shoulderYoke);

  const coatSkirt = new THREE.Mesh(
    trackFallback(new THREE.CylinderGeometry(0.19, 0.214, 0.28, 20)),
    coatMat,
  );
  coatSkirt.position.set(0, -0.27, 0);
  coatSkirt.castShadow = true;
  torsoGroup.add(coatSkirt);

  const shirtFront = new THREE.Mesh(
    trackFallback(new THREE.CapsuleGeometry(0.048, 0.22, 6, 12)),
    shirtMat,
  );
  shirtFront.scale.set(1.15, 1.0, 0.42);
  shirtFront.position.set(0, 0.13, -0.158);
  torsoGroup.add(shirtFront);

  const badge = new THREE.Mesh(
    trackFallback(new THREE.CapsuleGeometry(0.018, 0.036, 6, 10)),
    glassesMat,
  );
  badge.rotation.z = Math.PI / 2;
  badge.scale.set(1.0, 1.0, 0.35);
  badge.position.set(0.092, 0.14, -0.172);
  torsoGroup.add(badge);

  // Vai, cánh tay, cổ tay đồng hồ & bàn tay mềm mại gắn trực tiếp vào thân
  const buildConnectedArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.name = side === -1 ? 'fp_left_arm' : 'fp_right_arm';
    shoulderPivot.position.set(0.21 * side, 0.245, 0.0);

    const shoulderCap = new THREE.Mesh(shoulderCapGeo, coatMat);
    shoulderCap.castShadow = true;
    shoulderPivot.add(shoulderCap);

    const upperArm = new THREE.Mesh(upperArmGeo, coatMat);
    upperArm.position.set(0, -0.12, 0);
    upperArm.castShadow = true;
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.name = side === -1 ? 'fp_left_elbow' : 'fp_right_elbow';
    elbowPivot.position.set(0, -0.24, 0);
    // Gập khuỷu tay tự nhiên ra phía trước (-Z)
    elbowPivot.rotation.set(0.72, -0.18 * side, 0.08 * side);
    shoulderPivot.add(elbowPivot);

    // Cụm cẳng tay áo blouse + đồng hồ trái + bàn tay mềm mại nối khít từ khuỷu tay
    const forearmGroup = new THREE.Group();
    forearmGroup.name = side === -1 ? 'fp_left_hand_local' : 'fp_right_hand_local';
    forearmGroup.position.set(0, -0.21, 0);
    forearmGroup.rotation.set(-Math.PI / 2, 0, -0.22 * side);
    elbowPivot.add(forearmGroup);

    const sleeveMesh = new THREE.Mesh(sharedSleeveGeo, coatMat);
    sleeveMesh.scale.set(0.9, 0.9, 0.9);
    sleeveMesh.position.set(0, -0.002, 0.036);
    sleeveMesh.castShadow = true;
    forearmGroup.add(sleeveMesh);

    const innerCuffRing = new THREE.Mesh(sharedCuffRimGeo, innerCuffMat);
    innerCuffRing.scale.set(1.0, 0.76, 0.9);
    innerCuffRing.position.set(0, -0.001, 0.024);
    forearmGroup.add(innerCuffRing);

    const wristMesh = new THREE.Mesh(sharedWristGeo, skinMat);
    wristMesh.scale.set(0.92, 0.92, 0.92);
    wristMesh.position.set(0, 0.001, -0.004);
    forearmGroup.add(wristMesh);

    if (side === -1) {
      const watchGroup = new THREE.Group();
      watchGroup.name = 'fp_left_watch';
      watchGroup.position.set(0, 0.001, 0.01);

      const strapMesh = new THREE.Mesh(
        trackFallback(new THREE.TorusGeometry(0.025, 0.0048, 12, 26)),
        watchStrapMat,
      );
      strapMesh.scale.set(1.18, 0.82, 1.12);
      watchGroup.add(strapMesh);

      const watchHead = new THREE.Group();
      watchHead.position.set(-0.002, 0.022, 0);
      watchHead.rotation.z = 0.14;

      const watchCase = new THREE.Mesh(
        trackFallback(new THREE.CylinderGeometry(0.0155, 0.0162, 0.0068, 20)),
        watchCaseMat,
      );
      watchHead.add(watchCase);

      const watchBezel = new THREE.Mesh(
        trackFallback(new THREE.TorusGeometry(0.0145, 0.0022, 10, 24)),
        watchBezelMat,
      );
      watchBezel.rotation.x = Math.PI / 2;
      watchBezel.position.y = 0.0026;
      watchHead.add(watchBezel);

      const watchDial = new THREE.Mesh(
        trackFallback(new THREE.CylinderGeometry(0.0128, 0.0128, 0.002, 20)),
        watchDialMat,
      );
      watchDial.position.y = 0.0029;
      watchHead.add(watchDial);

      watchGroup.add(watchHead);
      forearmGroup.add(watchGroup);
    }

    const palmGeo = trackFallback(createSoftOrganicPalmGeometry(side));
    const palmMesh = new THREE.Mesh(palmGeo, skinMat);
    palmMesh.name = side === -1 ? 'fp_left_palm' : 'fp_right_palm';
    palmMesh.scale.set(0.92, 0.92, 0.92);
    palmMesh.position.set(0, 0.002, -0.002);
    forearmGroup.add(palmMesh);

    const dorsalPad = new THREE.Mesh(sharedDorsalPadGeo, skinMat);
    dorsalPad.scale.set(0.025, 0.012, 0.032);
    dorsalPad.position.set(0.001 * side, 0.003, -0.036);
    forearmGroup.add(dorsalPad);

    const thumbRoot = new THREE.Group();
    thumbRoot.position.set(-0.022 * side, -0.003, -0.026);
    thumbRoot.rotation.set(-0.16, 0.42 * side, -0.32 * side);
    const thumbMesh = new THREE.Mesh(
      trackFallback(new THREE.CapsuleGeometry(0.0072, 0.034, 6, 10)),
      skinMat,
    );
    thumbMesh.rotation.x = Math.PI / 2;
    thumbMesh.position.set(0, 0, -0.017);
    thumbRoot.add(thumbMesh);
    forearmGroup.add(thumbRoot);

    const fingerOffsets = [
      { x: -0.0185, z: -0.062, r: 0.0064, l: 0.042, curl: 0.24 },
      { x: -0.006, z: -0.068, r: 0.0068, l: 0.047, curl: 0.28 },
      { x: 0.0075, z: -0.064, r: 0.0064, l: 0.043, curl: 0.32 },
      { x: 0.019, z: -0.056, r: 0.0056, l: 0.034, curl: 0.36 },
    ];
    fingerOffsets.forEach((f) => {
      const fPivot = new THREE.Group();
      fPivot.position.set(f.x * side, 0.002, f.z);
      fPivot.rotation.set(-f.curl, 0, 0);
      const fMesh = new THREE.Mesh(
        trackFallback(new THREE.CapsuleGeometry(f.r, f.l, 6, 10)),
        skinMat,
      );
      fMesh.rotation.x = Math.PI / 2;
      fMesh.position.set(0, 0, -f.l * 0.5);
      const nail = new THREE.Mesh(sharedNailGeo, nailMat);
      nail.scale.set(0.85, 0.28, 1.05);
      nail.position.set(0, f.r * 0.72, -f.l * 0.92);
      fPivot.add(fMesh, nail);
      forearmGroup.add(fPivot);
    });

    torsoGroup.add(shoulderPivot);
    return { shoulderPivot, elbowPivot };
  };

  const leftArm = buildConnectedArm(-1);
  const rightArm = buildConnectedArm(1);

  // Phần Đầu & Cổ (tách riêng trong char_head_group để ẩn duy nhất Đầu khi ở Góc nhìn thứ nhất)
  const headGroup = new THREE.Group();
  headGroup.name = 'char_head_group';
  headGroup.position.set(0, 0.45, 0);

  const neck = new THREE.Mesh(
    trackFallback(new THREE.CylinderGeometry(0.055, 0.064, 0.1, 14)),
    skinMat,
  );
  neck.position.set(0, -0.105, 0);
  headGroup.add(neck);

  const head = new THREE.Mesh(
    trackFallback(new THREE.SphereGeometry(0.125, 18, 16)),
    skinMat,
  );
  head.scale.set(0.95, 1.06, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  const hairTop = new THREE.Mesh(
    trackFallback(
      new THREE.SphereGeometry(0.13, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    ),
    hairMat,
  );
  hairTop.position.set(0, 0.015, 0.012);
  hairTop.rotation.x = 0.22;
  headGroup.add(hairTop);

  const visor = new THREE.Mesh(
    trackFallback(new THREE.CapsuleGeometry(0.022, 0.145, 6, 12)),
    glassesMat,
  );
  visor.rotation.z = Math.PI / 2;
  visor.scale.set(1.0, 1.0, 0.55);
  visor.position.set(0, 0.018, -0.112);
  headGroup.add(visor);

  torsoGroup.add(headGroup);
  fallbackPivot.add(torsoGroup);

  normalizeCharacterModelScaleAndFloor(fallbackPivot, CHARACTER_TARGET_HEIGHT_M);
  const fallbackRestPos = fallbackPivot.position.clone();

  // --- Trạng thái nạp mô hình GLB thật từ GLTFLoader ---
  const glbAnimPivot = new THREE.Group();
  glbAnimPivot.name = 'fp_glb_character_pivot';
  root.add(glbAnimPivot);

  const glbHeadClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 999);
  const glbNamedHeadMeshes: THREE.Object3D[] = [];
  const glbShadowMeshes: THREE.Mesh[] = [];
  let glbAllowThirdPersonShadow = true;
  let loadedGltfScene: THREE.Object3D | null = null;
  let glbMixer: THREE.AnimationMixer | null = null;
  let glbPrimaryAction: THREE.AnimationAction | null = null;
  let glbBones: DiscoveredCharacterBones | null = null;
  let hasRealBones = false;
  let isDisposed = false;
  let firstPersonHeadHidden = false;
  let lastJumpOffsetY = 0;
  let idleClock = 0;

  const syncHeadVisibility = (jumpOffsetY: number) => {
    headGroup.visible = !firstPersonHeadHidden;
    for (let i = 0; i < glbNamedHeadMeshes.length; i++) {
      glbNamedHeadMeshes[i].visible = !firstPersonHeadHidden;
    }
    const enableGlbShadow = !firstPersonHeadHidden && glbAllowThirdPersonShadow;
    for (let i = 0; i < glbShadowMeshes.length; i++) {
      glbShadowMeshes[i].castShadow = enableGlbShadow;
    }
    glbHeadClipPlane.constant = firstPersonHeadHidden
      ? Math.max(0, jumpOffsetY) + GLB_HEAD_CLIP_LOCAL_Y
      : 999;
  };

  const targetUrl = options?.modelUrl === undefined ? CHARACTER_MODEL_GLB_URL : options.modelUrl;
  if (targetUrl && typeof window !== 'undefined' && typeof fetch !== 'undefined') {
    const loader = new GLTFLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      targetUrl,
      (gltf) => {
        if (isDisposed) {
          gltf.scene.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.geometry?.dispose?.();
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((m) => m?.dispose?.());
            }
          });
          return;
        }

        const modelWrapper = new THREE.Group();
        modelWrapper.name = 'fp_loaded_glb_wrapper';
        // Chuẩn glTF hướng mặt về +Z; xoay PI để nhân vật quay mặt về hướng di chuyển -Z
        gltf.scene.rotation.y = Math.PI;
        modelWrapper.add(gltf.scene);

        let totalTriangles = 0;
        modelWrapper.traverse((obj) => {
          if (
            /(head|hair|face|eye|brow|neck|hat|cap|glasses|visor|scalp|ear|jaw|mouth|teeth|tongue)/i.test(
              obj.name,
            )
          ) {
            glbNamedHeadMeshes.push(obj);
          }
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            const geom = mesh.geometry;
            if (geom) {
              const indexCount = geom.index ? geom.index.count : geom.attributes?.position?.count ?? 0;
              totalTriangles += indexCount / 3;
            }
            glbShadowMeshes.push(mesh);
            mesh.castShadow = false;
            mesh.receiveShadow = true;
            mesh.frustumCulled = true;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => {
              if (!m) return;
              if ('envMapIntensity' in m) {
                (m as THREE.MeshStandardMaterial).envMapIntensity = 0.75;
              }
              m.clipShadows = false;
              m.clippingPlanes = m.clippingPlanes
                ? [...m.clippingPlanes, glbHeadClipPlane]
                : [glbHeadClipPlane];
              m.needsUpdate = true;
            });
          }
        });
        glbAllowThirdPersonShadow = totalTriangles <= 35000;

        normalizeCharacterModelScaleAndFloor(modelWrapper, CHARACTER_TARGET_HEIGHT_M);
        glbAnimPivot.add(modelWrapper);
        loadedGltfScene = modelWrapper;

        // Xóa hoàn toàn các khối tay/chân/thân mặc định cũ để tránh hai nhân vật đè lên nhau
        fallbackPivot.visible = false;
        root.remove(fallbackPivot);
        fallbackDisposables.forEach((d) => d.dispose());
        fallbackDisposables.length = 0;

        if (gltf.animations && gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(gltf.scene);
          const walkClip =
            gltf.animations.find((c) => /walk|run|move/i.test(c.name)) ?? gltf.animations[0];
          const action = mixer.clipAction(walkClip);
          action.play();
          glbMixer = mixer;
          glbPrimaryAction = action;
        } else {
          const bones = discoverSkeletonBones(gltf.scene);
          if (bones.leftUpLeg || bones.rightUpLeg || bones.leftLeg || bones.rightLeg) {
            glbBones = bones;
            hasRealBones = true;
          }
        }

        syncHeadVisibility(lastJumpOffsetY);
        options?.onLoaded?.();
      },
      undefined,
      () => {
        // Giữ fallbackPivot gắn kết nếu mạng ngoại tuyến hoặc CORS tạm thời gián đoạn
      },
    );
  }

  return {
    group: root,
    hasLoadedGltf: () => loadedGltfScene !== null,
    hasBoneRig: () => hasRealBones || glbMixer !== null,
    isFirstPersonHeadHidden: () => firstPersonHeadHidden,
    setFirstPersonMode: (isFirstPerson: boolean) => {
      if (firstPersonHeadHidden === isFirstPerson) return;
      firstPersonHeadHidden = isFirstPerson;
      syncHeadVisibility(lastJumpOffsetY);
    },
    setPose: (
      walkPhase: number,
      moveBlend: number,
      isSprint: boolean,
      jumpOffsetY = 0,
      dtSec = 0.016,
    ) => {
      idleClock += dtSec;
      const clampedJumpY = Math.max(0, jumpOffsetY);
      lastJumpOffsetY = clampedJumpY;
      syncHeadVisibility(clampedJumpY);

      if (loadedGltfScene) {
        if (glbMixer && glbPrimaryAction) {
          glbPrimaryAction.timeScale = moveBlend > 0.05 ? (isSprint ? 1.65 : 1.05) : 0.2;
          glbPrimaryAction.setEffectiveWeight(moveBlend > 0.05 ? 1 : 0.35);
          glbMixer.update(dtSec);
          glbAnimPivot.position.y = 0;
          glbAnimPivot.rotation.set(0, 0, 0);
        } else if (glbBones && hasRealBones) {
          const amp = moveBlend * (isSprint ? 0.58 : 0.38);
          const s = Math.sin(walkPhase);
          const resetOrRotate = (
            bone: THREE.Object3D | null,
            dx: number,
            dz = 0,
          ) => {
            if (!bone) return;
            const base = glbBones!.restRotations.get(bone);
            if (!base) return;
            bone.rotation.set(base.x + dx, base.y, base.z + dz);
          };
          resetOrRotate(glbBones.leftUpLeg, s * amp);
          resetOrRotate(glbBones.rightUpLeg, -s * amp);
          resetOrRotate(glbBones.leftLeg, -Math.max(0, -s) * amp * 0.85);
          resetOrRotate(glbBones.rightLeg, -Math.max(0, s) * amp * 0.85);
          resetOrRotate(glbBones.leftArm, -s * amp * 0.7);
          resetOrRotate(glbBones.rightArm, s * amp * 0.7);
          resetOrRotate(glbBones.spine, 0);
          const bounceY = Math.abs(s) * moveBlend * (isSprint ? 0.028 : 0.014);
          glbAnimPivot.position.y = bounceY;
          glbAnimPivot.rotation.set(0, 0, 0);
        } else {
          // Luôn đứng thẳng vuông góc mặt sàn (rotation.x = 0, rotation.z = 0), chỉ nhún nhẹ & xoay hông Yaw theo bước
          const s = Math.sin(walkPhase);
          const c = Math.cos(walkPhase);
          const bounceAmp = isSprint ? 0.032 : 0.016;
          const idleBreath = Math.sin(idleClock * 2.1) * 0.003 * (1 - moveBlend);
          const bounceY = Math.abs(s) * moveBlend * bounceAmp + Math.max(0, idleBreath);
          const hipTwist = c * moveBlend * (isSprint ? 0.075 : 0.042);
          glbAnimPivot.position.y = bounceY;
          glbAnimPivot.rotation.set(0, hipTwist, 0);
        }
        return;
      }

      // Mô hình thống nhất luôn đứng thẳng vuông góc sàn y = 0 (không nghiêng rotation.x / rotation.z)
      const amp = moveBlend * (isSprint ? 0.56 : 0.36);
      const s = Math.sin(walkPhase);
      const jumpTuck = clampedJumpY > 0.02 ? 0.3 * Math.min(1, clampedJumpY * 2.5) : 0;

      leftLeg.hipPivot.rotation.x = s * amp + jumpTuck;
      leftLeg.kneePivot.rotation.x = -Math.max(0, -s) * amp * 0.85 - jumpTuck * 1.4;
      leftLeg.anklePivot.rotation.x = -leftLeg.kneePivot.rotation.x * 0.35;

      rightLeg.hipPivot.rotation.x = -s * amp + jumpTuck * 0.7;
      rightLeg.kneePivot.rotation.x = -Math.max(0, s) * amp * 0.85 - jumpTuck * 1.1;
      rightLeg.anklePivot.rotation.x = -rightLeg.kneePivot.rotation.x * 0.35;

      const armSwing = moveBlend * (isSprint ? 0.42 : 0.24);
      const idleBreathY = Math.sin(idleClock * 2.0) * 0.004 * (1 - moveBlend);
      leftArm.shoulderPivot.rotation.x = -s * armSwing - jumpTuck * 0.45;
      rightArm.shoulderPivot.rotation.x = s * armSwing - jumpTuck * 0.45;
      leftArm.elbowPivot.rotation.x = 0.72 + Math.max(0, s) * armSwing * 0.45;
      rightArm.elbowPivot.rotation.x = 0.72 + Math.max(0, -s) * armSwing * 0.45;

      const bodyBounce = Math.abs(s) * moveBlend * (isSprint ? 0.022 : 0.011);
      fallbackPivot.position.copy(fallbackRestPos);
      fallbackPivot.rotation.set(0, 0, 0);
      torsoGroup.position.y = 1.07 + bodyBounce + idleBreathY;
    },
    dispose: () => {
      isDisposed = true;
      glbMixer?.stopAllAction();
      if (loadedGltfScene) {
        loadedGltfScene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.geometry?.dispose?.();
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => m?.dispose?.());
          }
        });
      }
      fallbackDisposables.forEach((d) => d.dispose());
    },
  };
}

export interface FirstPersonLegsRigHandle {
  group: THREE.Group;
  update: (
    charPos: THREE.Vector3,
    yaw: number,
    stridePhase: number,
    moveBlend: number,
    isSprint: boolean,
    jumpOffsetY: number,
  ) => void;
  dispose: () => void;
}

/**
 * Cặp xương chân 3D hiển thị dưới thân ở Góc nhìn Thứ nhất:
 * - Khi đứng yên: hai chân chạm sàn cân đối dưới thân (không che tầm nhìn phía trước)
 * - Khi di chuyển / cúi nhìn xuống: đùi, đầu gối & giày cử động lần lượt từng chân bước lên
 * - Khi nhảy Space: co nhẹ gối và nhấc bổng khỏi sàn đồng bộ camera
 */
export function buildFirstPersonLegsRig3D(): FirstPersonLegsRigHandle {
  const root = new THREE.Group();
  root.name = 'fp_first_person_legs_rig';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const legPantsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const sneakerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.45,
      metalness: 0.14,
    }),
  );
  const soleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.55,
      metalness: 0.05,
    }),
  );

  const thighGeo = track(new THREE.CapsuleGeometry(0.062, 0.27, 6, 12));
  const calfGeo = track(new THREE.CapsuleGeometry(0.05, 0.27, 6, 12));
  const shoeUpperGeo = track(new THREE.CapsuleGeometry(0.05, 0.12, 6, 12));
  const shoeSoleGeo = track(new THREE.CapsuleGeometry(0.052, 0.125, 6, 12));

  const legsRootOffset = new THREE.Group();
  // Lùi nhẹ về +Z (0.11m sau mắt) để khi nhìn thẳng không vướng mắt, cúi xuống là thấy chân bước
  legsRootOffset.position.set(0, 0, 0.11);
  root.add(legsRootOffset);

  const buildLegChain = (side: -1 | 1) => {
    const hipPivot = new THREE.Group();
    hipPivot.name = side === -1 ? 'fp_leg_left_hip' : 'fp_leg_right_hip';
    hipPivot.position.set(0.095 * side, 0.78, 0);

    const thigh = new THREE.Mesh(thighGeo, legPantsMat);
    thigh.position.set(0, -0.175, 0);
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.name = side === -1 ? 'fp_leg_left_knee' : 'fp_leg_right_knee';
    kneePivot.position.set(0, -0.35, 0);

    const calf = new THREE.Mesh(calfGeo, legPantsMat);
    calf.position.set(0, -0.175, 0);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.36, 0);

    const shoeUpper = new THREE.Mesh(shoeUpperGeo, sneakerMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(1.06, 1.0, 0.72);
    shoeUpper.position.set(0, 0.015, -0.055);

    const shoeSole = new THREE.Mesh(shoeSoleGeo, soleMat);
    shoeSole.rotation.x = Math.PI / 2;
    shoeSole.scale.set(1.1, 1.02, 0.42);
    shoeSole.position.set(0, -0.014, -0.055);

    anklePivot.add(shoeUpper, shoeSole);
    kneePivot.add(calf, anklePivot);
    hipPivot.add(kneePivot);
    legsRootOffset.add(hipPivot);

    return { hipPivot, kneePivot, anklePivot };
  };

  const leftLeg = buildLegChain(-1);
  const rightLeg = buildLegChain(1);

  root.traverse((ch) => {
    ch.castShadow = false;
    ch.receiveShadow = false;
    ch.frustumCulled = false;
    ch.userData.nonPickable = true;
    ch.userData.isFirstPersonHand = true;
  });

  return {
    group: root,
    update: (
      charPos: THREE.Vector3,
      yaw: number,
      stridePhase: number,
      moveBlend: number,
      isSprint: boolean,
      jumpOffsetY: number,
    ) => {
      root.position.set(charPos.x, Math.max(0, jumpOffsetY), charPos.z);
      root.rotation.set(0, yaw, 0);

      const swingAmp = moveBlend * (isSprint ? 0.62 : 0.42);
      const jumpTuck = jumpOffsetY > 0.02 ? 0.36 * Math.min(1, jumpOffsetY * 2.4) : 0;

      const applyLegStep = (
        leg: { hipPivot: THREE.Group; kneePivot: THREE.Group; anklePivot: THREE.Group },
        phaseOffset: number,
        jumpFactor: number,
      ) => {
        const s = Math.sin(stridePhase + phaseOffset);
        // Bước chân lên phía trước (-Z): dương rotation.x nâng đùi về -Z!
        const hipForwardAngle = s * swingAmp + jumpTuck * jumpFactor;
        const liftKneeFlex =
          Math.max(0, s) * swingAmp * 0.75 + Math.max(0, -s) * swingAmp * 0.35 + jumpTuck * 1.45 * jumpFactor;
        leg.hipPivot.rotation.x = hipForwardAngle;
        leg.kneePivot.rotation.x = -liftKneeFlex;
        leg.anklePivot.rotation.x = liftKneeFlex * 0.35 - hipForwardAngle * 0.2;
      };

      applyLegStep(leftLeg, 0, 1.0);
      applyLegStep(rightLeg, Math.PI, 0.78);
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface FirstPersonHandRigHandle {
  group: THREE.Group;
  update: (
    camera: THREE.PerspectiveCamera,
    idleTimeSec: number,
    stridePhase: number,
    moveBlend: number,
    isSprint: boolean,
    jumpOffsetY?: number,
  ) => void;
  dispose: () => void;
}

/**
 * Tạo hình khối lòng bàn tay bo tròn hữu cơ (không vuông cạnh) bằng đường cong kín Catmull-Rom
 * kết hợp ExtrudeGeometry vát cạnh mịn nhiều lớp cho cả tay trái và tay phải.
 */
function createSoftOrganicPalmGeometry(side: -1 | 1): THREE.ExtrudeGeometry {
  const controlPts = [
    new THREE.Vector3(0, -0.004, 0),
    new THREE.Vector3(0.020 * side, 0.004, 0),
    new THREE.Vector3(0.026 * side, 0.034, 0),
    new THREE.Vector3(0.024 * side, 0.058, 0),
    new THREE.Vector3(0.012 * side, 0.070, 0),
    new THREE.Vector3(-0.005 * side, 0.075, 0),
    new THREE.Vector3(-0.022 * side, 0.068, 0),
    new THREE.Vector3(-0.027 * side, 0.044, 0),
    new THREE.Vector3(-0.026 * side, 0.018, 0),
    new THREE.Vector3(-0.016 * side, 0.0, 0),
  ];
  const closedSpline = new THREE.CatmullRomCurve3(controlPts, true, 'centripetal');
  const sampled2D = closedSpline.getPoints(48).map((p) => new THREE.Vector2(p.x, p.y));
  if (THREE.ShapeUtils.isClockWise(sampled2D)) {
    sampled2D.reverse();
  }
  const palmShape = new THREE.Shape(sampled2D);
  const palmGeo = new THREE.ExtrudeGeometry(palmShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.0085,
    bevelSize: 0.008,
    bevelSegments: 7,
    curveSegments: 20,
  });
  palmGeo.rotateX(-Math.PI / 2);
  palmGeo.translate(0, -0.004, 0);
  palmGeo.computeVertexNormals();
  return palmGeo;
}

/**
 * Tạo ống tay áo blouse trắng bo mềm tự nhiên theo đường cong spline (LatheGeometry).
 */
function createSoftLabSleeveGeometry(): THREE.LatheGeometry {
  const profileCurve = new THREE.SplineCurve([
    new THREE.Vector2(0.031, -0.015),
    new THREE.Vector2(0.039, -0.011),
    new THREE.Vector2(0.0445, 0.002),
    new THREE.Vector2(0.045, 0.024),
    new THREE.Vector2(0.043, 0.055),
    new THREE.Vector2(0.049, 0.135),
    new THREE.Vector2(0.058, 0.245),
  ]);
  const geo = new THREE.LatheGeometry(profileCurve.getPoints(24), 28);
  geo.rotateX(Math.PI / 2);
  geo.scale(1.1, 0.85, 1.0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tạo cổ tay chuyển tiếp mềm mại từ tay áo sang bàn tay bằng LatheGeometry bầu dục.
 */
function createSoftWristGeometry(): THREE.LatheGeometry {
  const wristCurve = new THREE.SplineCurve([
    new THREE.Vector2(0.022, -0.012),
    new THREE.Vector2(0.0255, 0.010),
    new THREE.Vector2(0.029, 0.032),
    new THREE.Vector2(0.032, 0.056),
  ]);
  const geo = new THREE.LatheGeometry(wristCurve.getPoints(16), 24);
  geo.rotateX(Math.PI / 2);
  geo.scale(1.14, 0.78, 1.0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Cặp bàn tay / cánh tay 3D góc nhìn thứ nhất gắn theo camera (hai bên góc dưới,
 * mặc áo blouse trắng, tay trái đeo đồng hồ thông minh mặt tròn, đường nét bo tròn mềm mại):
 * - Đứng yên: nhịp thở nhẹ (idle sway)
 * - Đi bộ: đánh hai tay ngược pha tự nhiên đồng bộ bước chân
 * - Chạy nhanh: đánh tay nhanh và dứt khoát hơn
 */
export function buildFirstPersonHandRig3D(): FirstPersonHandRigHandle {
  const root = new THREE.Group();
  root.name = 'fp_first_person_hand_rig';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const sleeveMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f7fb,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  const innerCuffMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.72,
      metalness: 0.03,
    }),
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf3c6a3,
      roughness: 0.64,
      metalness: 0.01,
    }),
  );
  const nailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfdeee3,
      roughness: 0.34,
      metalness: 0.04,
    }),
  );
  const watchStrapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.68,
      metalness: 0.12,
    }),
  );
  const watchCaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.36,
      metalness: 0.55,
    }),
  );
  const watchBezelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.24,
      roughness: 0.26,
      metalness: 0.38,
    }),
  );
  const watchDialMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.14,
      metalness: 0.42,
    }),
  );

  const sharedSleeveGeo = track(createSoftLabSleeveGeometry());
  const sharedWristGeo = track(createSoftWristGeometry());
  const sharedCuffRimGeo = track(new THREE.TorusGeometry(0.036, 0.0045, 12, 28));
  const sharedDorsalPadGeo = track(new THREE.SphereGeometry(1, 18, 14));
  const sharedNailGeo = track(new THREE.SphereGeometry(0.0052, 10, 8));

  const buildSingleArm = (side: -1 | 1): { armPivot: THREE.Group; handLocal: THREE.Group } => {
    const armPivot = new THREE.Group();
    armPivot.name = side === -1 ? 'fp_left_arm' : 'fp_right_arm';
    armPivot.position.set(0.175 * side, -0.135, -0.35);
    root.add(armPivot);

    const handLocal = new THREE.Group();
    handLocal.name = side === -1 ? 'fp_left_hand_local' : 'fp_right_hand_local';
    handLocal.rotation.set(0.28, 0.36 * side, 0.22 * side);
    armPivot.add(handLocal);

    // Ống tay áo blouse trắng bo mềm tự nhiên
    const sleeveMesh = new THREE.Mesh(sharedSleeveGeo, sleeveMat);
    sleeveMesh.position.set(0, -0.002, 0.042);
    handLocal.add(sleeveMesh);

    // Viền cổ tay áo lót mềm bên trong
    const innerCuffRing = new THREE.Mesh(sharedCuffRimGeo, innerCuffMat);
    innerCuffRing.scale.set(1.12, 0.84, 1.0);
    innerCuffRing.position.set(0, -0.001, 0.028);
    handLocal.add(innerCuffRing);

    // Cổ tay hữu cơ chuyển tiếp vào lòng bàn tay
    const wristMesh = new THREE.Mesh(sharedWristGeo, skinMat);
    wristMesh.position.set(0, 0.001, -0.005);
    handLocal.add(wristMesh);

    // Đồng hồ thông minh mặt tròn ở cổ tay TRÁI (giống bố cục tham chiếu)
    if (side === -1) {
      const watchGroup = new THREE.Group();
      watchGroup.name = 'fp_left_watch';
      watchGroup.position.set(0, 0.001, 0.011);

      const strapMesh = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.0275, 0.0054, 14, 30)),
        watchStrapMat,
      );
      strapMesh.scale.set(1.18, 0.82, 1.12);
      watchGroup.add(strapMesh);

      const watchHead = new THREE.Group();
      watchHead.position.set(-0.003, 0.0235, 0);
      watchHead.rotation.z = 0.14;

      const watchCase = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0168, 0.0176, 0.0072, 24)),
        watchCaseMat,
      );
      watchHead.add(watchCase);

      const watchBezel = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.0158, 0.0024, 12, 26)),
        watchBezelMat,
      );
      watchBezel.rotation.x = Math.PI / 2;
      watchBezel.position.y = 0.0028;
      watchHead.add(watchBezel);

      const watchDial = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0138, 0.0138, 0.002, 24)),
        watchDialMat,
      );
      watchDial.position.y = 0.0031;
      watchHead.add(watchDial);

      const dialRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.0086, 0.0009, 8, 20)),
        watchBezelMat,
      );
      dialRing.rotation.x = Math.PI / 2;
      dialRing.position.y = 0.0042;
      watchHead.add(dialRing);

      watchGroup.add(watchHead);
      handLocal.add(watchGroup);
    }

    // Lòng bàn tay hữu cơ bo cong vát cạnh mịn
    const palmGeo = track(createSoftOrganicPalmGeometry(side));
    const palmMesh = new THREE.Mesh(palmGeo, skinMat);
    palmMesh.name = side === -1 ? 'fp_left_palm' : 'fp_right_palm';
    palmMesh.position.set(0, 0.002, -0.002);
    handLocal.add(palmMesh);

    // Đệm mu bàn tay & mô cái mềm mại tạo độ phồng tự nhiên
    const dorsalPad = new THREE.Mesh(sharedDorsalPadGeo, skinMat);
    dorsalPad.scale.set(0.028, 0.0135, 0.036);
    dorsalPad.position.set(0.001 * side, 0.0035, -0.04);
    handLocal.add(dorsalPad);

    const thenarPad = new THREE.Mesh(sharedDorsalPadGeo, skinMat);
    thenarPad.scale.set(0.0155, 0.0125, 0.023);
    thenarPad.position.set(-0.021 * side, -0.0025, -0.027);
    thenarPad.rotation.y = 0.28 * side;
    handLocal.add(thenarPad);

    // Ngón cái 2 đốt mềm mại bằng CapsuleGeometry
    const thumbRoot = new THREE.Group();
    thumbRoot.position.set(-0.025 * side, -0.0035, -0.029);
    thumbRoot.rotation.set(-0.16, 0.44 * side, -0.34 * side);

    const thumbProxLen = 0.023;
    const thumbDistLen = 0.019;
    const thumbProxMesh = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.008, thumbProxLen, 8, 12)),
      skinMat,
    );
    thumbProxMesh.rotation.x = Math.PI / 2;
    thumbProxMesh.position.set(0, 0, -thumbProxLen * 0.5);
    thumbRoot.add(thumbProxMesh);

    const thumbDistPivot = new THREE.Group();
    thumbDistPivot.position.set(0, 0, -thumbProxLen);
    thumbDistPivot.rotation.set(-0.22, -0.14 * side, 0);
    const thumbDistMesh = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.0069, thumbDistLen, 8, 12)),
      skinMat,
    );
    thumbDistMesh.rotation.x = Math.PI / 2;
    thumbDistMesh.position.set(0, 0, -thumbDistLen * 0.5);
    const thumbNail = new THREE.Mesh(sharedNailGeo, nailMat);
    thumbNail.scale.set(0.95, 0.3, 1.15);
    thumbNail.position.set(0, 0.0052, -thumbDistLen * 0.92);
    thumbDistPivot.add(thumbDistMesh, thumbNail);
    thumbRoot.add(thumbDistPivot);
    handLocal.add(thumbRoot);

    // 4 ngón tay thon mềm 2 đốt khớp khít tự nhiên
    const fingerSpecs = [
      { x: -0.0205, z: -0.068, rProx: 0.0072, rDist: 0.0062, lProx: 0.029, lDist: 0.023, curl1: 0.17, curl2: 0.22, splay: 0.06 },
      { x: -0.0065, z: -0.074, rProx: 0.0076, rDist: 0.0065, lProx: 0.033, lDist: 0.025, curl1: 0.21, curl2: 0.26, splay: 0.01 },
      { x: 0.0085, z: -0.070, rProx: 0.0071, rDist: 0.0061, lProx: 0.030, lDist: 0.023, curl1: 0.25, curl2: 0.30, splay: -0.03 },
      { x: 0.021, z: -0.061, rProx: 0.0062, rDist: 0.0053, lProx: 0.023, lDist: 0.019, curl1: 0.30, curl2: 0.34, splay: -0.08 },
    ];

    fingerSpecs.forEach((fs) => {
      const knucklePivot = new THREE.Group();
      knucklePivot.position.set(fs.x * side, 0.0025, fs.z);
      knucklePivot.rotation.set(-fs.curl1, fs.splay * side, 0);

      const proxMesh = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(fs.rProx, fs.lProx, 8, 12)),
        skinMat,
      );
      proxMesh.rotation.x = Math.PI / 2;
      proxMesh.position.set(0, 0, -fs.lProx * 0.5);
      knucklePivot.add(proxMesh);

      const midPivot = new THREE.Group();
      midPivot.position.set(0, 0, -fs.lProx);
      midPivot.rotation.x = -fs.curl2;

      const distMesh = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(fs.rDist, fs.lDist, 8, 12)),
        skinMat,
      );
      distMesh.rotation.x = Math.PI / 2;
      distMesh.position.set(0, 0, -fs.lDist * 0.5);

      const nail = new THREE.Mesh(sharedNailGeo, nailMat);
      nail.scale.set((fs.rDist / 0.0062) * 0.88, 0.28, 1.12);
      nail.position.set(0, fs.rDist * 0.78, -fs.lDist * 0.92);

      midPivot.add(distMesh, nail);
      knucklePivot.add(midPivot);
      handLocal.add(knucklePivot);
    });

    return { armPivot, handLocal };
  };

  const leftArm = buildSingleArm(-1);
  const rightArm = buildSingleArm(1);

  root.traverse((ch) => {
    ch.castShadow = false;
    ch.receiveShadow = false;
    ch.frustumCulled = false;
    ch.userData.nonPickable = true;
    ch.userData.isFirstPersonHand = true;
  });

  return {
    group: root,
    update: (
      camera: THREE.PerspectiveCamera,
      idleTimeSec: number,
      stridePhase: number,
      moveBlend: number,
      isSprint: boolean,
      jumpOffsetY = 0,
    ) => {
      root.position.copy(camera.position);
      root.quaternion.copy(camera.quaternion);

      // Thu gọn nhẹ khoảng cách ngang nếu khung hình hẹp/dọc để hai tay luôn lọt gọn hai góc dưới
      const aspectPull =
        camera.aspect < 1.15
          ? THREE.MathUtils.lerp(0.66, 1.0, Math.max(0, (camera.aspect - 0.52) / 0.63))
          : 1.0;

      const idleWeight = 1 - Math.min(1, moveBlend * 0.82);
      const sprintGain = isSprint ? 1.95 : 1.0;
      const jumpLift = Math.min(0.028, jumpOffsetY * 0.045);

      const applySideMotion = (
        side: -1 | 1,
        arm: { armPivot: THREE.Group; handLocal: THREE.Group },
        phaseOffset: number,
      ) => {
        const idleY =
          Math.sin(idleTimeSec * 1.85 + (side === -1 ? 0.25 : 0)) * 0.0042 * idleWeight;
        const idleX =
          Math.cos(idleTimeSec * 0.95 + (side === -1 ? 0.4 : 0)) * 0.0026 * idleWeight * side;
        const idleRoll = Math.sin(idleTimeSec * 1.15) * 0.016 * idleWeight * side;

        const phase = stridePhase + phaseOffset;
        const swingZ = Math.sin(phase) * 0.028 * moveBlend * sprintGain;
        const swingY = Math.abs(Math.sin(phase)) * -0.011 * moveBlend * sprintGain;
        const swingX = Math.cos(phase) * 0.012 * moveBlend * sprintGain;

        const rotPitch =
          Math.sin(phase) * 0.075 * moveBlend * sprintGain +
          (isSprint ? 0.09 * moveBlend : 0) +
          jumpLift * 3.5;
        const rotYaw = Math.cos(phase) * 0.048 * moveBlend * sprintGain;
        const rotRoll = Math.sin(phase) * 0.055 * moveBlend * sprintGain;

        arm.armPivot.position.set(
          0.175 * aspectPull * side + idleX + swingX,
          -0.135 + idleY + swingY - jumpLift * 0.45,
          -0.35 + swingZ,
        );
        arm.handLocal.rotation.set(
          0.28 + rotPitch,
          0.36 * side + rotYaw,
          0.22 * side + idleRoll + rotRoll,
        );
      };

      applySideMotion(-1, leftArm, Math.PI);
      applySideMotion(1, rightArm, 0);
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface FirstPersonStepInput {
  forward: number;
  strafe: number;
  sprint: boolean;
}

export interface FirstPersonStepCallbacks {
  onFootstep?: (isSprint: boolean, stepParity: 0 | 1) => void;
  onJump?: () => void;
  onLand?: () => void;
}

/**
 * Bộ điều khiển Nhân vật Góc nhìn Thứ nhất:
 * - Di chuyển theo hướng tâm ngắm (chiếu XZ), kiểm tra va chạm Box3 trượt mượt
 * - Hỗ trợ nhảy Space có trọng lực & tiếp đất
 * - Hỗ trợ chuyển vào Chế độ chuyên sâu (phím L) & Thoát (phím X / Esc)
 * - Hiệu ứng rung lắc camera (head-bobbing) + nhịp bước chân đồng bộ + xương chân bước lần lượt
 */
export class FirstPersonController {
  public mode: CharacterViewMode = 'overview';
  public charPos = new THREE.Vector3(0, 0, 2.25);
  public yaw = 0;
  public pitch = -0.14;
  public jumpY = 0;
  public isGrounded = true;

  private jumpVelocityY = 0;
  private stridePhase = 0;
  private prevStrideSin = 0;
  private stepParity: 0 | 1 = 0;
  private moveBlend = 0;
  private idleTimeSec = 0;
  private activeSprintBlend = 0;

  public readonly obstacles: LabObstacleSpec[];
  public lookGlideCamPos: THREE.Vector3 | null = null;
  public lookGlideCamTarget: THREE.Vector3 | null = null;
  public activeLookLabelVi: string | null = null;
  public enteredBenchLookFromFp = false;
  public hasActivated = false;

  constructor(obstacles: LabObstacleSpec[] = createLabCollisionObstacles()) {
    this.obstacles = obstacles;
  }

  jump(callbacks?: FirstPersonStepCallbacks): boolean {
    if (!isCharacterControlMode(this.mode) || !this.isGrounded) return false;
    this.jumpVelocityY = FP_JUMP_VELOCITY_MPS;
    this.isGrounded = false;
    callbacks?.onJump?.();
    return true;
  }

  enterFirstPerson(preserveCurrentStopPos = true): void {
    this.hasActivated = true;
    if (!preserveCurrentStopPos) {
      this.charPos.set(0, 0, 2.25);
      this.yaw = 0;
      this.pitch = -0.14;
    } else {
      const safe = resolveCharacterCollisionXZ(
        this.charPos.x,
        this.charPos.z,
        this.charPos.x,
        this.charPos.z,
        this.obstacles,
      );
      if (safe.collided) {
        this.charPos.set(0, 0, 2.25);
      }
    }
    this.mode = 'first-person';
    this.lookGlideCamPos = null;
    this.lookGlideCamTarget = null;
    this.activeLookLabelVi = null;
    this.enteredBenchLookFromFp = false;
    this.stridePhase = 0;
    this.prevStrideSin = 0;
    this.jumpY = 0;
    this.jumpVelocityY = 0;
    this.isGrounded = true;
  }

  enterThirdPerson(preserveCurrentStopPos = true): void {
    this.hasActivated = true;
    if (!preserveCurrentStopPos) {
      this.charPos.set(0, 0, 2.25);
      this.yaw = 0;
      this.pitch = -0.18;
    }
    this.mode = 'third-person';
    this.lookGlideCamPos = null;
    this.lookGlideCamTarget = null;
    this.activeLookLabelVi = null;
    this.enteredBenchLookFromFp = false;
  }

  togglePerspective(): 'first-person' | 'third-person' {
    if (this.mode === 'first-person') {
      this.enterThirdPerson(true);
      return 'third-person';
    }
    this.enterFirstPerson(true);
    return 'first-person';
  }

  enterBenchLook(fromFirstPerson = isCharacterControlMode(this.mode)): LookTargetPreset {
    const preset = findBestLookTargetNearCharacter(
      this.charPos.x,
      this.charPos.z,
      this.yaw,
    );
    this.mode = 'bench-look';
    this.enteredBenchLookFromFp = fromFirstPerson;
    this.lookGlideCamPos = preset.camPos.clone();
    this.lookGlideCamTarget = preset.camTarget.clone();
    this.activeLookLabelVi = preset.labelVi;
    this.moveBlend = 0;
    this.jumpY = 0;
    this.jumpVelocityY = 0;
    this.isGrounded = true;
    return preset;
  }

  exitToOverview(): void {
    this.mode = 'overview';
    this.lookGlideCamPos = null;
    this.lookGlideCamTarget = null;
    this.activeLookLabelVi = null;
    this.enteredBenchLookFromFp = false;
    this.moveBlend = 0;
    this.jumpY = 0;
    this.jumpVelocityY = 0;
    this.isGrounded = true;
  }

  applyLookDelta(deltaYawRad: number, deltaPitchRad: number): void {
    if (!isCharacterControlMode(this.mode)) return;
    this.yaw -= deltaYawRad;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - deltaPitchRad,
      FP_PITCH_MIN_RAD,
      FP_PITCH_MAX_RAD,
    );
  }

  isActivelyMovingOrSettling(input: FirstPersonStepInput): boolean {
    if (!isCharacterControlMode(this.mode)) return false;
    if (!this.isGrounded) return true;
    const rawMag = Math.hypot(input.strafe, input.forward);
    if (rawMag > 0.04) return true;
    return this.moveBlend > 0.006 || this.activeSprintBlend > 0.006;
  }

  step(
    dtSec: number,
    input: FirstPersonStepInput,
    camera: THREE.PerspectiveCamera,
    characterModel: LabCharacterModelHandle | null,
    handRig: FirstPersonHandRigHandle | null,
    callbacks?: FirstPersonStepCallbacks,
    legsRig?: FirstPersonLegsRigHandle | null,
  ): void {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));
    this.idleTimeSec += dt;

    // Luôn ẩn các rig rời cũ để tay/chân gắn trực tiếp vào thân (hoặc GLB) không bị trùng lơ lửng
    if (handRig) {
      handRig.group.visible = false;
    }
    if (legsRig) {
      legsRig.group.visible = false;
    }

    if (this.mode === 'overview' || this.mode === 'bench-look') {
      if (characterModel) {
        characterModel.group.visible = this.hasActivated;
        characterModel.setFirstPersonMode(false);
        if (this.hasActivated) {
          characterModel.group.position.set(this.charPos.x, 0, this.charPos.z);
          characterModel.group.rotation.set(0, this.yaw, 0);
          characterModel.setPose(0, 0, false, 0, dt);
        }
      }
      return;
    }

    // Vật lý nhảy Space + trọng lực
    if (!this.isGrounded) {
      this.jumpVelocityY -= FP_GRAVITY_MPS2 * dt;
      this.jumpY += this.jumpVelocityY * dt;
      if (this.jumpY <= 0) {
        this.jumpY = 0;
        this.jumpVelocityY = 0;
        this.isGrounded = true;
        callbacks?.onLand?.();
        callbacks?.onFootstep?.(input.sprint, this.stepParity);
      }
    }

    const rawMag = Math.hypot(input.strafe, input.forward);
    const hasMove = rawMag > 0.04;
    const normFwd = hasMove ? input.forward / Math.max(1, rawMag) : 0;
    const normStrafe = hasMove ? input.strafe / Math.max(1, rawMag) : 0;
    const isSprint = hasMove && input.sprint;

    const targetMoveBlend = hasMove ? Math.min(1, rawMag) : 0;
    this.moveBlend = THREE.MathUtils.damp(this.moveBlend, targetMoveBlend, 14, dt);
    this.activeSprintBlend = THREE.MathUtils.damp(
      this.activeSprintBlend,
      isSprint ? 1 : 0,
      12,
      dt,
    );
    if (!hasMove) {
      if (this.moveBlend < 0.004) this.moveBlend = 0;
      if (this.activeSprintBlend < 0.004) this.activeSprintBlend = 0;
    }

    const speed = isSprint ? FP_SPRINT_SPEED_MPS : FP_WALK_SPEED_MPS;
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    if (hasMove) {
      const dx = (fwdX * normFwd + rightX * normStrafe) * speed * dt;
      const dz = (fwdZ * normFwd + rightZ * normStrafe) * speed * dt;
      const resolved = resolveCharacterCollisionXZ(
        this.charPos.x,
        this.charPos.z,
        this.charPos.x + dx,
        this.charPos.z + dz,
        this.obstacles,
      );
      this.charPos.x = resolved.x;
      this.charPos.z = resolved.z;

      const cadenceRadPerSec = isSprint ? 10.6 : 6.9;
      this.stridePhase += cadenceRadPerSec * dt * Math.min(1, rawMag);
      const curSin = Math.sin(this.stridePhase);
      if (
        this.isGrounded &&
        ((this.prevStrideSin >= 0 && curSin < 0) ||
          (this.prevStrideSin <= 0 && curSin > 0))
      ) {
        this.stepParity = this.stepParity === 0 ? 1 : 0;
        callbacks?.onFootstep?.(isSprint, this.stepParity);
      }
      this.prevStrideSin = curSin;
    } else {
      this.prevStrideSin = Math.sin(this.stridePhase);
    }

    // Toàn bộ cơ thể nhân vật CHỈ xoay ngang theo Yaw (trục Y) và luôn đứng thẳng vuông góc mặt sàn y = 0
    if (characterModel) {
      characterModel.group.visible = true;
      characterModel.group.position.set(this.charPos.x, Math.max(0, this.jumpY), this.charPos.z);
      characterModel.group.rotation.set(0, this.yaw, 0);
      characterModel.setFirstPersonMode(this.mode === 'first-person');
      characterModel.setPose(
        this.stridePhase,
        this.moveBlend,
        this.activeSprintBlend > 0.45,
        this.jumpY,
        dt,
      );
    }

    const airAttenuation = this.isGrounded ? 1.0 : 0.2;
    const bobAmpY = THREE.MathUtils.lerp(0.018, 0.036, this.activeSprintBlend) * airAttenuation;
    const bobAmpX = THREE.MathUtils.lerp(0.01, 0.02, this.activeSprintBlend) * airAttenuation;
    const bobY =
      Math.abs(Math.sin(this.stridePhase)) * bobAmpY * this.moveBlend -
      bobAmpY * 0.4 * this.moveBlend;
    const bobX = Math.cos(this.stridePhase) * bobAmpX * this.moveBlend;

    if (this.mode === 'third-person') {
      const targetX = this.charPos.x;
      const targetY = TP_TARGET_HEIGHT_M + this.jumpY + bobY * 0.45;
      const targetZ = this.charPos.z;

      const cosP = Math.cos(this.pitch);
      const lookDirX = -Math.sin(this.yaw) * cosP;
      const lookDirY = Math.sin(this.pitch);
      const lookDirZ = -Math.cos(this.yaw) * cosP;

      const camX = THREE.MathUtils.clamp(
        targetX - lookDirX * TP_CAMERA_DISTANCE_M,
        ROOM_INNER_MIN_X + 0.22,
        ROOM_INNER_MAX_X - 0.22,
      );
      const camY = THREE.MathUtils.clamp(
        targetY - lookDirY * TP_CAMERA_DISTANCE_M,
        0.24,
        3.85,
      );
      const camZ = THREE.MathUtils.clamp(
        targetZ - lookDirZ * TP_CAMERA_DISTANCE_M,
        ROOM_INNER_MIN_Z + 0.22,
        ROOM_INNER_MAX_Z - 0.22,
      );

      camera.position.set(camX, camY, camZ);
      camera.lookAt(targetX, targetY, targetZ);
      camera.updateMatrixWorld(true);
      return;
    }

    // Góc nhìn Thứ nhất: Chỉ Camera xoay Pitch (trục X), đặt đúng tầm mắt 1.65m và dịch trước 0.12m
    camera.rotation.order = 'YXZ';
    camera.rotation.set(this.pitch, this.yaw, 0);
    camera.position.set(
      this.charPos.x + fwdX * FP_EYE_FORWARD_OFFSET_M + rightX * bobX,
      FP_EYE_HEIGHT_M + this.jumpY + bobY,
      this.charPos.z + fwdZ * FP_EYE_FORWARD_OFFSET_M + rightZ * bobX,
    );
    camera.updateMatrixWorld(true);
  }
}
