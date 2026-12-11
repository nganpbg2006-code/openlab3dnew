import * as THREE from 'three';
import type { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  PENDULUM_BEAM_HEIGHT_M,
  PENDULUM_BOB_RADIUS_M,
  PENDULUM_DEFAULT_AMPLITUDE_RAD,
  PENDULUM_DEFAULT_LENGTH_M,
  clampPendulumLength,
  createPendulumSwingState,
  pendulumAngleAt,
  pendulumPeriodSec,
  type PendulumSwingState,
} from './con-lac/dong-co';

/**
 * QUẢ LẮC CON LẮC ĐƠN — MODEL 3D + RUNTIME.
 *
 * Hình dáng theo thực tế (thí nghiệm Vật lí 12, Bài 1): giá đỡ đế nặng
 * + cột đứng + tay kẹp ngang giữ đầu dây; dây mảnh treo quả cầu thép
 * Ø 30 mm. Điểm treo tự nâng theo chiều dài dây L để quả cầu lúc đứng
 * yên luôn treo ngang đúng tầm tia cổng quang (10 cm so với mặt bàn) —
 * như thật: khi đổi L, người ta trượt kẹp giữ dây lên/xuống trên cột để
 * cửa sổ cổng vẫn ngang tâm viên bi.
 *
 * Dao động trong mặt phẳng X–Y cục bộ (quả cầu đu theo trục X cục bộ).
 * Để đo đúng: đặt quả lắc sao cho quả cầu lúc đứng yên nằm trong khe
 * cổng quang, rồi XOAY quả lắc 90° so với cổng để mặt phẳng dao động
 * vuông góc với tia (quả cầu cắt ngang tia, chắn tia nhanh gọn như
 * thật). Chế độ T của đồng hồ đo khoảng giữa hai lần chắn liên tiếp rồi
 * nhân đôi ra chu kỳ T = 2π√(L/g).
 */

export interface PendulumWorldEntry {
  instanceId: string;
  group: THREE.Object3D;
  instance: SceneInstance;
}

export interface PendulumRuntimeData {
  assemblyRoot: THREE.Group;
  swingGroup: THREE.Group;
  stringMesh: THREE.Mesh;
  bobMesh: THREE.Mesh;
  rodMesh: THREE.Mesh;
  armMesh: THREE.Mesh;
  clampMesh: THREE.Mesh;
  state: PendulumSwingState;
  lengthM: number;
  /** Chiều cao điểm treo so với mặt bàn (m) = 0,10 + L. */
  pivotHeightM: number;
  /** Tâm quả cầu trong tọa độ thế giới (cập nhật mỗi khung hình). */
  bobWorldCenter: THREE.Vector3;
  bobWorldRadius: number;
  angleRad: number;
}

export interface PendulumTelemetry {
  instanceId: string;
  lengthM: number;
  swinging: boolean;
  angleRad: number;
  /** Chu kỳ lý thuyết T = 2π√(L/g) (s). */
  periodTheorySec: number;
  bobWorldCenter: THREE.Vector3;
}

const telemetryByInstance = new Map<string, PendulumTelemetry>();

const _tmpV = new THREE.Vector3();

/** Khoảng lùi của điểm treo khỏi cột (m) — tay kẹp vươn ra theo +Z cục bộ. */
const PIVOT_OFFSET_Z = 0.07;
/** Chiều cao đế (m). */
const BASE_HEIGHT = 0.02;

function makeMaterial(
  color: number,
  roughness = 0.6,
  metalness = 0.1,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/**
 * Xây model quả lắc (đơn vị mét, gốc tại tâm đáy đế). Chiều dài dây mặc
 * định 0,50 m; đổi L bằng setPendulumLength (cột + tay kẹp tự cao lên).
 */
export function buildPendulumModel(_isSoftwareGl = false): THREE.Group {
  const root = new THREE.Group();
  root.name = 'pendulum_root';

  const baseMat = makeMaterial(0x374151, 0.5, 0.6);
  const rodMat = makeMaterial(0x9ca3af, 0.35, 0.85);
  const clampMat = makeMaterial(0x1f2937, 0.55, 0.2);
  const stringMat = makeMaterial(0xe5e7eb, 0.8, 0.0);
  const bobMat = makeMaterial(0xd1d5db, 0.25, 0.95);

  // Đế nặng hình chữ nhật + cột đứng (chiều cao chỉnh động theo L).
  root.add(box(0.16, BASE_HEIGHT, 0.12, baseMat, 0, BASE_HEIGHT / 2, 0));
  const rodGeo = new THREE.CylinderGeometry(0.006, 0.006, 1, 16);
  const rodMesh = new THREE.Mesh(rodGeo, rodMat);
  rodMesh.castShadow = true;
  root.add(rodMesh);
  // Vòng cổ cột (chi tiết).
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.012, 16),
    clampMat,
  );
  collar.castShadow = true;
  collar.name = 'pendulum_rod_collar';
  root.add(collar);

  // Tay kẹp ngang vươn ra theo +Z + kẹp giữ đầu dây ở đầu tay.
  const armMesh = box(0.012, 0.012, 0.09, clampMat, 0, 0, 0.035);
  root.add(armMesh);
  const clampMesh = box(0.02, 0.024, 0.02, clampMat, 0, 0, PIVOT_OFFSET_Z);
  root.add(clampMesh);

  // Nhóm đu: gốc tại điểm treo, xoay quanh Z theo góc lệch θ.
  const swingGroup = new THREE.Group();
  swingGroup.name = 'pendulum_swing';
  root.add(swingGroup);

  // Dây mảnh: hình trụ đơn vị, gốc ở đầu trên (dịch hình học xuống
  // −0,5 rồi scale theo L) để đầu trên luôn bám điểm treo.
  const stringGeo = new THREE.CylinderGeometry(0.0008, 0.0008, 1, 8);
  stringGeo.translate(0, -0.5, 0);
  const stringMesh = new THREE.Mesh(stringGeo, stringMat);
  stringMesh.castShadow = true;
  swingGroup.add(stringMesh);

  // Quả cầu thép Ø 30 mm + khuyên móc nhỏ trên đỉnh quả cầu.
  const bobMesh = new THREE.Mesh(
    new THREE.SphereGeometry(PENDULUM_BOB_RADIUS_M, 24, 18),
    bobMat,
  );
  bobMesh.castShadow = true;
  bobMesh.name = 'pendulum_bob';
  swingGroup.add(bobMesh);
  const eyelet = new THREE.Mesh(
    new THREE.TorusGeometry(0.004, 0.0012, 8, 16),
    bobMat,
  );
  eyelet.name = 'pendulum_bob_eyelet';
  swingGroup.add(eyelet);

  const runtime: PendulumRuntimeData = {
    assemblyRoot: root,
    swingGroup,
    stringMesh,
    bobMesh,
    rodMesh,
    armMesh,
    clampMesh,
    state: createPendulumSwingState(PENDULUM_DEFAULT_LENGTH_M),
    lengthM: PENDULUM_DEFAULT_LENGTH_M,
    pivotHeightM: PENDULUM_BEAM_HEIGHT_M + PENDULUM_DEFAULT_LENGTH_M,
    bobWorldCenter: new THREE.Vector3(),
    bobWorldRadius: PENDULUM_BOB_RADIUS_M,
    angleRad: PENDULUM_DEFAULT_AMPLITUDE_RAD,
  };
  root.userData.pendulumRuntime = runtime;
  applyPendulumLength(runtime, PENDULUM_DEFAULT_LENGTH_M);
  return root;
}

/** Áp chiều dài dây L vào hình học: cột cao lên, điểm treo lên theo. */
function applyPendulumLength(rt: PendulumRuntimeData, lengthM: number): void {
  const L = clampPendulumLength(lengthM);
  rt.lengthM = L;
  rt.pivotHeightM = PENDULUM_BEAM_HEIGHT_M + L;
  const rodHeight = Math.max(0.05, rt.pivotHeightM - BASE_HEIGHT);
  rt.rodMesh.scale.y = rodHeight;
  rt.rodMesh.position.set(0, BASE_HEIGHT + rodHeight / 2, 0);
  rt.armMesh.position.set(0, rt.pivotHeightM, 0.035);
  rt.clampMesh.position.set(0, rt.pivotHeightM, PIVOT_OFFSET_Z);
  rt.swingGroup.position.set(0, rt.pivotHeightM, PIVOT_OFFSET_Z);
  rt.stringMesh.scale.y = L;
  rt.bobMesh.position.set(0, -L, 0);
  const eyelet = rt.swingGroup.getObjectByName('pendulum_bob_eyelet');
  if (eyelet) eyelet.position.set(0, -L + PENDULUM_BOB_RADIUS_M + 0.002, 0);
  const collar = rt.assemblyRoot.getObjectByName('pendulum_rod_collar');
  if (collar) collar.position.set(0, rt.pivotHeightM - 0.01, 0);
}

export function getPendulumRuntime(
  obj?: THREE.Object3D | null,
): PendulumRuntimeData | null {
  let curr: THREE.Object3D | null | undefined = obj;
  while (curr) {
    if (curr.userData?.pendulumRuntime) {
      return curr.userData.pendulumRuntime as PendulumRuntimeData;
    }
    curr = curr.parent;
  }
  return null;
}

export function getPendulumTelemetry(
  instanceId: string,
): PendulumTelemetry | undefined {
  return telemetryByInstance.get(instanceId);
}

/**
 * Hình cầu chắn tia của quả cầu (tâm + bán kính, tọa độ thế giới) —
 * LabViewport3D đưa vào danh sách vật chắn tia của cổng quang. Trả về
 * null khi runtime chưa có tâm quả cầu (chưa chạy khung hình nào).
 */
export function getPendulumBobSphere(
  obj?: THREE.Object3D | null,
): { center: THREE.Vector3; radius: number } | null {
  const rt = getPendulumRuntime(obj);
  if (!rt) return null;
  return { center: rt.bobWorldCenter.clone(), radius: rt.bobWorldRadius };
}

/**
 * Đổi chiều dài dây: kẹp vào [0,20 – 0,60] m, cột tự cao lên để quả cầu
 * lúc đứng yên vẫn ngang tia, rồi buông lại từ biên độ ban đầu để chu
 * kỳ mới đo được ngay.
 */
export function setPendulumLength(
  rt: PendulumRuntimeData,
  lengthM: number,
  simTimeSec: number,
): number {
  const L = clampPendulumLength(lengthM);
  rt.state.lengthM = L;
  rt.state.startSimTimeSec = simTimeSec;
  rt.state.running = true;
  applyPendulumLength(rt, L);
  return L;
}

/** Buông quả lắc từ biên độ ban đầu (6°) tại thời điểm mô phỏng. */
export function releasePendulum(
  rt: PendulumRuntimeData,
  simTimeSec: number,
): void {
  rt.state.startSimTimeSec = simTimeSec;
  rt.state.running = true;
}

/** Dừng quả lắc (quả cầu treo đứng yên ngang tia). */
export function stopPendulum(rt: PendulumRuntimeData): void {
  rt.state.running = false;
  rt.angleRad = 0;
  rt.swingGroup.rotation.z = 0;
}

/**
 * Bước mô phỏng quả lắc mỗi khung hình (LabViewport3D gọi TRƯỚC khối
 * cổng quang để vị trí quả cầu trong khung hình này là mới nhất khi
 * tính tia): cập nhật góc đu, vị trí quả cầu, telemetry.
 */
export function stepPendulumWorld(
  entries: PendulumWorldEntry[],
  _dt: number,
  simTimeSec: number,
): boolean {
  let needsRender = false;
  for (const entry of entries) {
    const rt = getPendulumRuntime(entry.group);
    if (!rt) continue;
    const theta = pendulumAngleAt(rt.state, simTimeSec);
    if (Math.abs(theta - rt.angleRad) > 0.00001) needsRender = true;
    rt.angleRad = theta;
    rt.swingGroup.rotation.z = theta;
    rt.bobMesh.getWorldPosition(_tmpV);
    rt.bobWorldCenter.copy(_tmpV);
    if (rt.state.running) needsRender = true;
    telemetryByInstance.set(entry.instanceId, {
      instanceId: entry.instanceId,
      lengthM: rt.lengthM,
      swinging: rt.state.running,
      angleRad: theta,
      periodTheorySec: pendulumPeriodSec(rt.lengthM),
      bobWorldCenter: rt.bobWorldCenter.clone(),
    });
  }
  return needsRender;
}
