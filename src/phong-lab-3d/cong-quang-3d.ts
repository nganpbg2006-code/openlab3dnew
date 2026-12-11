import * as THREE from 'three';
import type { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  PHOTOGATE_BEAM_HEIGHT_M,
  PHOTOGATE_FLAG_WIDTH_M,
  PHOTOGATE_GAP_M,
  PHOTOGATE_JACK_SNAP_RADIUS_M,
  blockerWidthForArchetype,
  createPhotogateSession,
  findNearestFreeTimerSocket,
  photogateSessionOnEdge,
  photogateSessionReset,
  segmentIntersectsAABB,
  segmentIntersectsSphere,
  type PhotogateChannel,
  type PhotogateSession,
  type PhotogateTimerCommand,
  type TimerSocketTarget,
} from './cong-quang/dong-co';
import {
  getDigitalTimerRuntime,
  type DigitalTimerWorldEntry,
} from './dong-ho-bam-gio-so-3d';

/**
 * CỔNG QUANG ĐIỆN (PHOTOGATE) — MODEL 3D + RUNTIME.
 *
 * Hình dáng theo thực tế (đã tra cứu): khung chữ U bằng nhựa đen, một
 * nhánh gắn đèn phát hồng ngoại, nhánh đối diện gắn bộ thu quang; tia
 * hồng ngoại mảnh chiếu ngang khe hở 5 cm; LED trạng thái trên đỉnh
 * nhánh phát (xanh = tia thông, đỏ = vật chắn tia); cáp đen nối từ thân
 * cổng tới giắc cắm DIN-5 để cắm vào ổ A/B ở mặt sau đồng hồ MC-964.
 * Đế phẳng đứng trên mặt bàn; tia cao 10 cm so với mặt bàn.
 *
 * Tích hợp: cổng chỉ phát tín hiệu khi đã cắm giắc vào đồng hồ VÀ đồng
 * hồ đã có điện (cổng lấy nguồn từ chính ổ A/B của đồng hồ, như thật).
 * Việc đếm giờ do đồng hồ thực hiện (stepDigitalTimerWorld) — module
 * này chỉ gửi lệnh timerRunning / timerElapsedSec qua callback
 * onTimerCommand để LabViewport3D áp vào instanceState của đồng hồ.
 */

export interface PhotogateWorldEntry {
  instanceId: string;
  group: THREE.Object3D;
  instance: SceneInstance;
}

export interface PhotogateBlockerEntry {
  instanceId: string;
  /** Hộp bao của vật trong tọa độ thế giới (đã tính từ bbox + transform). */
  min: THREE.Vector3;
  max: THREE.Vector3;
  /** Bề rộng chắn sáng đã biết (m) — thanh chắn sáng 0,05 m. */
  widthM?: number | null;
  /**
   * Vật chắn dạng hình cầu động (quả cầu con lắc): khi có 2 trường này
   * thì tia được kiểm tra bằng segmentIntersectsSphere thay vì hộp bao
   * (quả cầu đu đưa, hộp bao tĩnh của cả giá đỡ sẽ chắn tia giả).
   */
  sphereCenter?: THREE.Vector3;
  sphereRadius?: number;
}

export interface PhotogateRuntimeData {
  assemblyRoot: THREE.Group;
  emitterAnchor: THREE.Object3D;
  receiverAnchor: THREE.Object3D;
  beamMesh: THREE.Mesh;
  beamMaterial: THREE.MeshBasicMaterial;
  statusLedMaterial: THREE.MeshStandardMaterial;
  cableMesh: THREE.Mesh;
  cableGrommetLocal: THREE.Vector3;
  jackGroup: THREE.Group;
  jackAnchor: THREE.Object3D;
  jackHighlightMaterial: THREE.MeshBasicMaterial;

  // Trạng thái nối dây
  channel: PhotogateChannel | null;
  connectedTimerId: string | null;
  jackPlugged: boolean;
  jackDragging: boolean;
  currentPlugProgress: number;
  lastJackLocalPos: THREE.Vector3;
  lastJackLocalQuat: THREE.Quaternion;
  jackRestLocalPos: THREE.Vector3;
  jackRestLocalQuat: THREE.Quaternion;
  hasValidTargetLocal: boolean;
  lastTargetLocalPos: THREE.Vector3;
  lastTargetLocalQuat: THREE.Quaternion;
  cableDirty: boolean;

  // Trạng thái đo
  blocked: boolean;
  gatePowered: boolean;
  showBeam: boolean;
  /** Bề rộng vật đang chắn tia (ghi lúc bắt đầu chắn — dùng tính v khi hết chắn). */
  blockWidthM: number | null;
  session: PhotogateSession;
  lastMeasurementSec: number | null;
  lastSpeedMps: number | null;
  pendulumPeriodSec: number | null;
  notice: string | null;
}

export interface PhotogateTelemetry {
  instanceId: string;
  plugged: boolean;
  channel: PhotogateChannel | null;
  connectedTimerId: string | null;
  blocked: boolean;
  gatePowered: boolean;
  showBeam: boolean;
  lastMeasurementSec: number | null;
  lastSpeedMps: number | null;
  pendulumPeriodSec: number | null;
  notice: string | null;
}

const telemetryByInstance = new Map<string, PhotogateTelemetry>();

const _beamP0 = new THREE.Vector3();
const _beamP1 = new THREE.Vector3();
const _beamMid = new THREE.Vector3();
const _jackWorldPos = new THREE.Vector3();
const _jackWorldQuat = new THREE.Quaternion();
const _sockWorldPos = new THREE.Vector3();
const _sockWorldQuat = new THREE.Quaternion();
const _tmpV = new THREE.Vector3();
const _tmpQ = new THREE.Quaternion();
const _plugQuatOffset = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(Math.PI / 2, 0, 0),
);

const JACK_REST_POS = new THREE.Vector3(0.085, 0.009, 0.025);
const JACK_REST_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0, 0, Math.PI / 2),
);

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

function cyl(
  rTop: number,
  rBottom: number,
  h: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  radialSegments = 20,
): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBottom, h, radialSegments),
    mat,
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/**
 * Xây model cổng quang điện (đơn vị mét, gốc tại tâm đáy đế).
 * Khung chữ U mở lên trên; tia hồng ngoại nằm ngang ở độ cao 10 cm.
 */
export function buildPhotogateModel(_isSoftwareGl = false): THREE.Group {
  const root = new THREE.Group();
  root.name = 'photogate_root';

  const blackPlastic = makeMaterial(0x1f2937, 0.55, 0.05);
  const darkGray = makeMaterial(0x374151, 0.6, 0.1);
  const armInner = makeMaterial(0x111827, 0.5, 0.05);
  const emitterLensMat = makeMaterial(0x7f1d1d, 0.25, 0.1);
  (emitterLensMat as THREE.MeshStandardMaterial).emissive =
    new THREE.Color(0xef4444);
  (emitterLensMat as THREE.MeshStandardMaterial).emissiveIntensity = 0.35;
  const receiverLensMat = makeMaterial(0x1e3a5f, 0.25, 0.2);
  const metalMat = makeMaterial(0x9ca3af, 0.35, 0.85);
  const cableMat = makeMaterial(0x111827, 0.7, 0.0);

  const halfGap = PHOTOGATE_GAP_M / 2; // 0,025 m
  const armX = halfGap + 0.006; // tâm nhánh: 0,031 m
  const armTopY = 0.112;
  const armH = armTopY - 0.012;
  const armCenterY = 0.012 + armH / 2;
  const beamY = PHOTOGATE_BEAM_HEIGHT_M;

  // Đế phẳng + hai nhánh khung chữ U.
  root.add(box(0.11, 0.012, 0.08, blackPlastic, 0, 0.006, 0));
  root.add(box(0.012, armH, 0.03, blackPlastic, -armX, armCenterY, 0));
  root.add(box(0.012, armH, 0.03, blackPlastic, armX, armCenterY, 0));
  // Nẹp ngang đáy chữ U (nối hai nhánh, dưới tia).
  root.add(box(0.074, 0.01, 0.03, darkGray, 0, 0.017, 0));

  // Đầu phát hồng ngoại (nhánh trái, mặt trong) + đầu thu (nhánh phải).
  const emitter = cyl(0.006, 0.006, 0.004, emitterLensMat, 0, 0, 0, 16);
  emitter.rotation.z = Math.PI / 2;
  emitter.position.set(-halfGap + 0.002, beamY, 0);
  root.add(emitter);
  const receiver = cyl(0.006, 0.006, 0.004, receiverLensMat, 0, 0, 0, 16);
  receiver.rotation.z = Math.PI / 2;
  receiver.position.set(halfGap - 0.002, beamY, 0);
  root.add(receiver);

  // Mắt thần: tấm chắn lỗ nhỏ trước đầu phát / đầu thu (tạo chùm tia mảnh).
  root.add(box(0.002, 0.014, 0.014, armInner, -halfGap + 0.0045, beamY, 0));
  root.add(box(0.002, 0.014, 0.014, armInner, halfGap - 0.0045, beamY, 0));

  // Tia hồng ngoại (mảnh, mờ — tia thật không nhìn thấy bằng mắt thường).
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.22,
  });
  const beamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0012, 0.0012, PHOTOGATE_GAP_M - 0.004, 8),
    beamMaterial,
  );
  beamMesh.rotation.z = Math.PI / 2;
  beamMesh.position.set(0, beamY, 0);
  beamMesh.name = 'photogate_ir_beam';
  root.add(beamMesh);

  // LED trạng thái trên đỉnh nhánh phát (xanh = tia thông, đỏ = chắn tia).
  const statusLedMaterial = new THREE.MeshStandardMaterial({
    color: 0x065f46,
    emissive: new THREE.Color(0x10b981),
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const statusLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.0045, 12, 10),
    statusLedMaterial,
  );
  statusLed.position.set(-armX, armTopY + 0.004, 0);
  statusLed.name = 'photogate_status_led';
  root.add(statusLed);

  // Tab kẹp gá lên thanh trụ giá đỡ (chỉ là chi tiết hình dáng ở đợt này).
  root.add(box(0.02, 0.03, 0.012, darkGray, 0, 0.03, -0.046));
  const clampHole = cyl(0.005, 0.005, 0.014, armInner, 0, 0.03, -0.046, 12);
  clampHole.rotation.x = Math.PI / 2;
  root.add(clampHole);

  // Lỗ ra dây cáp ở sau đế.
  const grommet = cyl(0.005, 0.006, 0.008, cableMat, 0, 0.008, -0.04, 12);
  grommet.rotation.x = Math.PI / 2;
  root.add(grommet);

  // --- Giắc cắm DIN-5 + dây cáp (kéo thả như phích AC của đồng hồ). ---
  const jackGroup = new THREE.Group();
  jackGroup.name = 'photogate_din5_jack';
  const jackBody = cyl(0.009, 0.009, 0.028, blackPlastic, 0, 0, 0, 16);
  jackGroup.add(jackBody);
  const jackCollar = cyl(0.011, 0.011, 0.006, metalMat, 0, -0.014, 0, 16);
  jackGroup.add(jackCollar);
  // 5 chân kim loại ở đầu giắc (mẫu nửa vòng tròn kiểu DIN-5).
  const pinAngles = [
    -Math.PI * 0.5,
    -Math.PI * 0.25,
    0,
    Math.PI * 0.25,
    Math.PI * 0.5,
  ];
  for (const ang of pinAngles) {
    const pin = cyl(0.0011, 0.0011, 0.004, metalMat, 0, 0, 0, 8);
    pin.position.set(Math.sin(ang) * 0.005, 0.016, Math.cos(ang) * 0.005);
    jackGroup.add(pin);
  }
  // Vòng sáng báo bắt dính quanh giắc (xám lúc thường, xanh khi gần ổ trống).
  const jackHighlightMaterial = new THREE.MeshBasicMaterial({
    color: 0x64748b,
    transparent: true,
    opacity: 0.85,
  });
  const jackHighlight = new THREE.Mesh(
    new THREE.TorusGeometry(0.013, 0.0016, 8, 24),
    jackHighlightMaterial,
  );
  jackHighlight.rotation.x = Math.PI / 2;
  jackHighlight.position.y = 0.006;
  jackHighlight.name = 'photogate_jack_highlight';
  jackGroup.add(jackHighlight);
  // Điểm neo đầu giắc (để tính vị trí bắt dính).
  const jackAnchor = new THREE.Object3D();
  jackAnchor.position.set(0, 0.018, 0);
  jackGroup.add(jackAnchor);
  // Vùng bấm rộng để kéo giắc.
  const jackHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.05, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  jackHit.userData = { photogateAction: 'dragJack' };
  jackGroup.add(jackHit);

  jackGroup.position.copy(JACK_REST_POS);
  jackGroup.quaternion.copy(JACK_REST_QUAT);
  root.add(jackGroup);

  // Dây cáp (vẽ lại động theo vị trí giắc).
  const cableMesh = new THREE.Mesh(
    new THREE.BufferGeometry(),
    cableMat,
  );
  cableMesh.name = 'photogate_cable';
  cableMesh.castShadow = false;
  cableMesh.frustumCulled = false;
  root.add(cableMesh);

  // Neo đầu phát / đầu thu để tính đoạn tia trong tọa độ thế giới.
  const emitterAnchor = new THREE.Object3D();
  emitterAnchor.position.set(-halfGap + 0.002, beamY, 0);
  root.add(emitterAnchor);
  const receiverAnchor = new THREE.Object3D();
  receiverAnchor.position.set(halfGap - 0.002, beamY, 0);
  root.add(receiverAnchor);

  const runtime: PhotogateRuntimeData = {
    assemblyRoot: root,
    emitterAnchor,
    receiverAnchor,
    beamMesh,
    beamMaterial,
    statusLedMaterial,
    cableMesh,
    cableGrommetLocal: new THREE.Vector3(0, 0.008, -0.04),
    jackGroup,
    jackAnchor,
    jackHighlightMaterial,
    channel: null,
    connectedTimerId: null,
    jackPlugged: false,
    jackDragging: false,
    currentPlugProgress: 0,
    lastJackLocalPos: JACK_REST_POS.clone(),
    lastJackLocalQuat: JACK_REST_QUAT.clone(),
    jackRestLocalPos: JACK_REST_POS.clone(),
    jackRestLocalQuat: JACK_REST_QUAT.clone(),
    hasValidTargetLocal: false,
    lastTargetLocalPos: new THREE.Vector3(),
    lastTargetLocalQuat: new THREE.Quaternion(),
    cableDirty: true,
    blocked: false,
    gatePowered: false,
    showBeam: false,
    blockWidthM: null,
    session: createPhotogateSession(),
    lastMeasurementSec: null,
    lastSpeedMps: null,
    pendulumPeriodSec: null,
    notice:
      'Chưa cắm giắc vào đồng hồ — Hãy kéo giắc DIN-5 vào ổ A hoặc ổ B ở mặt sau Đồng hồ đo thời gian hiện số.',
  };

  root.userData.photogateRuntime = runtime;
  updatePhotogateCable(runtime);
  return root;
}

/**
 * Thanh chắn sáng đi kèm (thẻ chắn tia): tấm nhựa đen 5 cm × 6 cm, dày
 * 2 mm, có tay cầm — bề rộng chắn sáng đúng 5 cm nên tính được vận tốc
 * v = d / t khi kéo qua cổng.
 */
export function buildPhotogateFlagCardModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'photogate_flag_card_root';
  const plateMat = makeMaterial(0x111827, 0.5, 0.05);
  const handleMat = makeMaterial(0x6b7280, 0.55, 0.1);
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  root.add(box(PHOTOGATE_FLAG_WIDTH_M, 0.06, 0.002, plateMat, 0, 0.03, 0));
  root.add(box(0.012, 0.02, 0.002, handleMat, 0, 0.07, 0));
  // Vạch trắng ngang giữa tấm (đánh dấu bề rộng chắn sáng 5 cm).
  const stripe = box(0.05, 0.004, 0.0022, stripeMat, 0, 0.03, 0);
  stripe.castShadow = false;
  root.add(stripe);
  return root;
}

export function getPhotogateRuntime(
  obj?: THREE.Object3D | null,
): PhotogateRuntimeData | null {
  let curr: THREE.Object3D | null | undefined = obj;
  while (curr) {
    if (curr.userData?.photogateRuntime) {
      return curr.userData.photogateRuntime as PhotogateRuntimeData;
    }
    curr = curr.parent;
  }
  return null;
}

export function getPhotogateTelemetry(
  instanceId: string,
): PhotogateTelemetry | undefined {
  return telemetryByInstance.get(instanceId);
}

/** Mọi telemetry cổng quang trong cảnh — bảng con lắc đọc số đo mới nhất. */
export function getAllPhotogateTelemetries(): PhotogateTelemetry[] {
  return [...telemetryByInstance.values()];
}

/**
 * Phiên đo dùng chung theo đồng hồ (không theo từng cổng) cho các chế
 * độ cần NHIỀU cổng hoặc NHIỀU lần chắn mới hoàn tất một lần đo:
 * - A+B: tổng thời gian chắn tại cả hai cổng của CÙNG một đồng hồ —
 *   đồng hồ chạy khi CÒN ÍT NHẤT một cổng đang bị chắn, chỉ dừng khi
 *   cả hai cổng đều thông.
 * - A<->B: chắn cổng A bắt đầu, chắn cổng B dừng — hai cạnh thuộc về
 *   hai cổng khác nhau nên phiên phải lưu theo đồng hồ.
 * - T: hai lần chắn liên tiếp — thường chỉ dùng một cổng, nhưng lưu
 *   theo đồng hồ để hai cổng không tạo hai phiên rời nhau.
 * Các chế độ A / B chỉ dùng một cổng nên giữ phiên riêng theo cổng.
 */
const sharedSessionsByTimer = new Map<string, PhotogateSession>();

function getOrCreateSharedSession(timerInstanceId: string): PhotogateSession {
  let session = sharedSessionsByTimer.get(timerInstanceId);
  if (!session) {
    session = createPhotogateSession();
    sharedSessionsByTimer.set(timerInstanceId, session);
  }
  return session;
}

export function resetPhotogateSessionsForTimer(
  gateEntries: PhotogateWorldEntry[],
  timerInstanceId: string,
): void {
  for (const entry of gateEntries) {
    const rt = getPhotogateRuntime(entry.group);
    if (!rt || rt.connectedTimerId !== timerInstanceId) continue;
    photogateSessionReset(rt.session);
    rt.lastMeasurementSec = null;
    rt.lastSpeedMps = null;
    rt.pendulumPeriodSec = null;
  }
  const sharedSession = sharedSessionsByTimer.get(timerInstanceId);
  if (sharedSession) photogateSessionReset(sharedSession);
}

/** Vẽ lại dây cáp từ lỗ ra dây tới giắc (theo vị trí giắc hiện tại). */
export function updatePhotogateCable(rt: PhotogateRuntimeData): void {
  const jackPos = rt.lastJackLocalPos;
  const g = rt.cableGrommetLocal;
  const mid = _tmpV
    .copy(g)
    .lerp(jackPos, 0.5);
  mid.y = Math.max(0.003, Math.min(g.y, jackPos.y) - 0.002);
  const pts = [
    g.clone(),
    new THREE.Vector3(
      g.x + (mid.x - g.x) * 0.5,
      Math.max(0.003, g.y - 0.004),
      g.z + (mid.z - g.z) * 0.5,
    ),
    mid.clone(),
    new THREE.Vector3(
      mid.x + (jackPos.x - mid.x) * 0.5,
      Math.max(0.003, jackPos.y - 0.002),
      mid.z + (jackPos.z - mid.z) * 0.5,
    ),
    jackPos.clone(),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 32, 0.0028, 8, false);
  rt.cableMesh.geometry.dispose();
  rt.cableMesh.geometry = geo;
  rt.cableDirty = false;
}

/**
 * Thu thập các ổ A/B còn trống trên các đồng hồ trong cảnh (để kéo giắc
 * tới bắt dính). Ổ C (+18V nam châm) không nhận giắc cổng quang.
 */
export function collectTimerPhotogateSockets(
  timerEntries: DigitalTimerWorldEntry[],
  occupiedByGate: Map<string, string>,
  selfGateId: string,
): TimerSocketTarget[] {
  const out: TimerSocketTarget[] = [];
  for (const entry of timerEntries) {
    const dtRt = getDigitalTimerRuntime(entry.group);
    if (!dtRt) continue;
    (['A', 'B'] as PhotogateChannel[]).forEach((channel) => {
      const anchor = dtRt.timer.socketAnchors[channel];
      anchor.getWorldPosition(_sockWorldPos);
      anchor.getWorldQuaternion(_sockWorldQuat);
      out.push({
        timerInstanceId: entry.instanceId,
        channel,
        worldPos: _sockWorldPos.clone(),
        worldQuat: _sockWorldQuat.clone(),
        occupiedByGateId:
          occupiedByGate.get(`${entry.instanceId}:${channel}`) ?? null,
      });
    });
  }
  void selfGateId;
  return out;
}

/**
 * Kéo giắc DIN-5 của cổng quang theo điểm chuột (tọa độ thế giới) — tìm
 * ổ A/B gần nhất còn trống để bắt dính (vòng quanh giắc chuyển xanh).
 * Trả về ổ đang kề (nếu có).
 */
export function dragPhotogateJackAtWorldPoint(
  gateObj: THREE.Object3D,
  worldPoint: THREE.Vector3,
  timerEntries: DigitalTimerWorldEntry[],
  occupiedByGate: Map<string, string>,
  gateInstanceId: string,
): { nearTimerId: string | null; nearSocket: PhotogateChannel | null } {
  const rt = getPhotogateRuntime(gateObj);
  if (!rt) return { nearTimerId: null, nearSocket: null };

  rt.jackDragging = true;
  rt.assemblyRoot.updateWorldMatrix(true, false);
  const local = rt.assemblyRoot.worldToLocal(worldPoint.clone());
  // Giắc nằm trên mặt bàn khi kéo (không chui xuống dưới bàn).
  local.y = Math.max(0.009, local.y);
  rt.lastJackLocalPos.copy(local);
  rt.jackGroup.position.copy(local);
  rt.cableDirty = true;

  const sockets = collectTimerPhotogateSockets(
    timerEntries,
    occupiedByGate,
    gateInstanceId,
  );
  const snap = findNearestFreeTimerSocket(
    worldPoint,
    sockets,
    gateInstanceId,
    PHOTOGATE_JACK_SNAP_RADIUS_M,
  );
  rt.jackHighlightMaterial.color.setHex(snap ? 0x22c55e : 0x64748b);
  return {
    nearTimerId: snap ? snap.timerInstanceId : null,
    nearSocket: snap ? snap.channel : null,
  };
}

/**
 * Thả giắc sau khi kéo: nếu đang kề một ổ A/B còn trống thì ghim vào ổ
 * đó (trả về thông tin nối dây), ngược lại giắc nằm lại trên bàn.
 */
export function releasePhotogateJack(
  gateObj: THREE.Object3D,
  worldPoint: THREE.Vector3,
  timerEntries: DigitalTimerWorldEntry[],
  occupiedByGate: Map<string, string>,
  gateInstanceId: string,
): {
  plugged: boolean;
  timerInstanceId: string | null;
  channel: PhotogateChannel | null;
} {
  const rt = getPhotogateRuntime(gateObj);
  if (!rt) {
    return { plugged: false, timerInstanceId: null, channel: null };
  }
  rt.jackDragging = false;
  const sockets = collectTimerPhotogateSockets(
    timerEntries,
    occupiedByGate,
    gateInstanceId,
  );
  const snap = findNearestFreeTimerSocket(
    worldPoint,
    sockets,
    gateInstanceId,
    PHOTOGATE_JACK_SNAP_RADIUS_M,
  );
  rt.jackHighlightMaterial.color.setHex(0x64748b);
  if (!snap) {
    rt.jackPlugged = false;
    rt.channel = null;
    rt.connectedTimerId = null;
    rt.hasValidTargetLocal = false;
    rt.notice =
      'Giắc chưa cắm vào ổ nào — Hãy kéo giắc DIN-5 vào ổ A hoặc ổ B ở mặt sau đồng hồ.';
    return { plugged: false, timerInstanceId: null, channel: null };
  }
  // Ghi lại vị trí/quay của ổ trong hệ tọa độ cổng để giắc trượt tới đó.
  rt.assemblyRoot.updateWorldMatrix(true, false);
  const localPos = rt.assemblyRoot.worldToLocal(snap.worldPos.clone());
  const assemblyQuat = rt.assemblyRoot.getWorldQuaternion(_tmpQ);
  const localQuat = assemblyQuat
    .clone()
    .invert()
    .multiply(snap.worldQuat)
    .multiply(_plugQuatOffset);
  rt.lastTargetLocalPos.copy(localPos);
  rt.lastTargetLocalQuat.copy(localQuat);
  rt.hasValidTargetLocal = true;
  rt.jackPlugged = true;
  rt.channel = snap.channel;
  rt.connectedTimerId = snap.timerInstanceId;
  rt.notice = `Đã cắm giắc vào ổ ${snap.channel} của đồng hồ — Cổng quang đã nối dây, bật nguồn đồng hồ để đo.`;
  return {
    plugged: true,
    timerInstanceId: snap.timerInstanceId,
    channel: snap.channel,
  };
}

/** Rút giắc khỏi đồng hồ (nút bấm trên bảng điều khiển). */
export function unplugPhotogateJack(gateObj: THREE.Object3D): void {
  const rt = getPhotogateRuntime(gateObj);
  if (!rt) return;
  rt.jackPlugged = false;
  rt.channel = null;
  rt.connectedTimerId = null;
  rt.hasValidTargetLocal = false;
  photogateSessionReset(rt.session);
  rt.notice =
    'Đã rút giắc khỏi đồng hồ — Hãy kéo giắc DIN-5 vào ổ A hoặc ổ B để nối lại.';
}

export interface PhotogateTimerPatch {
  timerRunning: boolean;
  timerElapsedSec?: number;
  timerNotice?: string;
}

/**
 * Bước mô phỏng cổng quang mỗi khung hình (LabViewport3D gọi ngay sau
 * stepDigitalTimerWorld): tính đoạn tia trong tọa độ thế giới, kiểm tra
 * vật chắn tia, chạy máy trạng thái đo theo MODE của đồng hồ đã nối dây,
 * cập nhật LED/tia/dây cáp, và gửi lệnh đếm cho đồng hồ qua callback.
 */
export function stepPhotogateWorld(
  gateEntries: PhotogateWorldEntry[],
  timerEntries: DigitalTimerWorldEntry[],
  blockers: PhotogateBlockerEntry[],
  dt: number,
  simTimeSec: number,
  onTimerCommand: (
    timerInstanceId: string,
    patch: PhotogateTimerPatch,
  ) => void,
): boolean {
  const clampedDt = Math.min(dt, 0.1);
  let needsRender = false;

  const timerById = new Map<string, DigitalTimerWorldEntry>();
  for (const t of timerEntries) timerById.set(t.instanceId, t);

  interface GateFrame {
    entry: PhotogateWorldEntry;
    rt: PhotogateRuntimeData;
    timerEntry?: DigitalTimerWorldEntry;
    timerPowered: boolean;
    blocked: boolean;
    blockingWidthM: number | null;
    /** Điểm giữa đoạn tia hồng ngoại (tọa độ thế giới). */
    beamMid: THREE.Vector3;
  }

  // Lượt 1 — tính đoạn tia + trạng thái chắn của từng cổng (cần biết
  // trạng thái của CẢ hai cổng trước khi xử lý chế độ A+B).
  const frames: GateFrame[] = [];
  for (const entry of gateEntries) {
    const rt = getPhotogateRuntime(entry.group);
    if (!rt) continue;

    rt.emitterAnchor.getWorldPosition(_beamP0);
    rt.receiverAnchor.getWorldPosition(_beamP1);
    _beamMid.copy(_beamP0).add(_beamP1).multiplyScalar(0.5);

    const timerEntry = rt.connectedTimerId
      ? timerById.get(rt.connectedTimerId)
      : undefined;
    const dtRt = timerEntry ? getDigitalTimerRuntime(timerEntry.group) : null;
    const timerPowered = dtRt
      ? dtRt.acPlugged && dtRt.outletPowerOn && dtRt.powerOn
      : false;

    let blocked = false;
    let blockingWidthM: number | null = null;
    if (rt.jackPlugged && timerPowered) {
      for (const b of blockers) {
        // Quả cầu con lắc: kiểm tra bằng hình cầu động (chính xác hơn
        // hộp bao — hộp bao tĩnh của cả giá đỡ sẽ chắn tia giả).
        if (b.sphereCenter !== undefined && b.sphereRadius !== undefined) {
          _tmpV.copy(b.sphereCenter);
          if (_tmpV.distanceTo(_beamMid) > 0.8) continue;
          if (
            segmentIntersectsSphere(
              _beamP0,
              _beamP1,
              b.sphereCenter,
              b.sphereRadius,
            )
          ) {
            blocked = true;
            if (b.widthM) blockingWidthM = b.widthM;
            break;
          }
          continue;
        }
        _tmpV.set(
          (b.min.x + b.max.x) / 2,
          (b.min.y + b.max.y) / 2,
          (b.min.z + b.max.z) / 2,
        );
        if (_tmpV.distanceTo(_beamMid) > 0.8) continue;
        if (segmentIntersectsAABB(_beamP0, _beamP1, b.min, b.max)) {
          blocked = true;
          if (b.widthM) blockingWidthM = b.widthM;
          break;
        }
      }
    }
    frames.push({
      entry,
      rt,
      timerEntry,
      timerPowered,
      blocked,
      blockingWidthM,
      beamMid: _beamMid.clone(),
    });
  }

  // Chế độ A<->B: khoảng cách giữa hai cổng nối cùng một đồng hồ (đo
  // giữa hai điểm giữa tia) — dùng tính vận tốc trung bình v = s / t.
  const gateSeparationByTimer = new Map<string, number>();
  {
    const framesByTimer = new Map<string, GateFrame[]>();
    for (const f of frames) {
      if (!f.timerEntry) continue;
      const list = framesByTimer.get(f.timerEntry.instanceId) ?? [];
      list.push(f);
      framesByTimer.set(f.timerEntry.instanceId, list);
    }
    for (const [timerId, list] of framesByTimer) {
      if (list.length === 2) {
        gateSeparationByTimer.set(
          timerId,
          list[0].beamMid.distanceTo(list[1].beamMid),
        );
      }
    }
  }

  // Chế độ A+B: trạng thái chắn gộp theo từng đồng hồ (còn ít nhất một
  // cổng chắn thì đồng hồ vẫn chạy).
  const combinedBlockedByTimer = new Map<string, boolean>();
  for (const f of frames) {
    if (!f.timerEntry) continue;
    if (f.blocked) combinedBlockedByTimer.set(f.timerEntry.instanceId, true);
    else if (!combinedBlockedByTimer.has(f.timerEntry.instanceId)) {
      combinedBlockedByTimer.set(f.timerEntry.instanceId, false);
    }
  }
  const abEdgeHandledForTimer = new Set<string>();

  // Lượt 2 — cạnh tín hiệu → máy trạng thái đo → lệnh cho đồng hồ,
  // LED/tia/dây cáp/telemetry.
  for (const f of frames) {
    const { rt, timerEntry } = f;
    const dtRt = timerEntry ? getDigitalTimerRuntime(timerEntry.group) : null;
    const wasPowered = rt.gatePowered;
    rt.gatePowered = rt.jackPlugged && f.timerPowered;
    if (wasPowered !== rt.gatePowered) needsRender = true;

    // Ghi lại bề rộng vật đang chắn (lúc hết chắn vật đã ra khỏi tia nên
    // không đọc được nữa — phải nhớ từ lúc bắt đầu chắn).
    if (f.blocked && f.blockingWidthM) rt.blockWidthM = f.blockingWidthM;

    if (f.blocked !== rt.blocked) {
      rt.blocked = f.blocked;
      needsRender = true;
      if (dtRt && rt.channel && timerEntry) {
        const mode = dtRt.mode;
        if (mode === 'A+B') {
          // Chỉ xử lý một lần cho mỗi đồng hồ trong một khung hình.
          if (!abEdgeHandledForTimer.has(timerEntry.instanceId)) {
            abEdgeHandledForTimer.add(timerEntry.instanceId);
            const session = getOrCreateSharedSession(timerEntry.instanceId);
            const combinedBlocked =
              combinedBlockedByTimer.get(timerEntry.instanceId) ?? false;
            const cmd = photogateSessionOnEdge(
              session,
              rt.channel,
              combinedBlocked ? 'blocked' : 'cleared',
              simTimeSec,
              'A+B',
            );
            if (cmd.hasCommand) {
              const patch: PhotogateTimerPatch = {
                timerRunning: cmd.running,
              };
              if (cmd.resetElapsed) patch.timerElapsedSec = 0;
              if (cmd.measurementComplete && cmd.notice) {
                patch.timerNotice = cmd.notice;
              }
              onTimerCommand(timerEntry.instanceId, patch);
            }
            if (cmd.measurementComplete) {
              // Số đo A+B thuộc về CẢ đồng hồ (cả hai cổng) nên ghi lên
              // mọi cổng đang nối vào đồng hồ này.
              for (const other of frames) {
                if (
                  other.timerEntry?.instanceId !== timerEntry.instanceId
                ) {
                  continue;
                }
                other.rt.lastMeasurementSec = cmd.measurementSec;
                if (cmd.notice) other.rt.notice = cmd.notice;
              }
            }
          }
        } else {
          // Chế độ A<->B / T dùng phiên chung theo đồng hồ (cạnh bắt đầu
          // và cạnh kết thúc có thể thuộc về hai cổng khác nhau).
          const session =
            mode === 'A<->B' || mode === 'T'
              ? getOrCreateSharedSession(timerEntry.instanceId)
              : rt.session;
          const cmd: PhotogateTimerCommand = photogateSessionOnEdge(
            session,
            rt.channel,
            f.blocked ? 'blocked' : 'cleared',
            simTimeSec,
            mode,
            {
              // Lúc hết chắn, vật đã ra khỏi tia: dùng bề rộng đã ghi
              // lúc bắt đầu chắn để tính vận tốc v = d / t.
              blockerWidthM: f.blocked ? f.blockingWidthM : rt.blockWidthM,
              // Chế độ A<->B: khoảng cách giữa hai cổng cùng đồng hồ.
              gateSeparationM: timerEntry
                ? gateSeparationByTimer.get(timerEntry.instanceId)
                : undefined,
            },
          );
          if (cmd.hasCommand) {
            const patch: PhotogateTimerPatch = {
              timerRunning: cmd.running,
            };
            if (cmd.resetElapsed) patch.timerElapsedSec = 0;
            if (cmd.measurementComplete) {
              // Số đo A<->B thuộc về CẢ CẶP cổng của đồng hồ nên ghi lên
              // mọi cổng đang nối vào đồng hồ này (như chế độ A+B).
              const targets =
                mode === 'A<->B'
                  ? frames.filter(
                      (other) =>
                        other.timerEntry?.instanceId ===
                        timerEntry.instanceId,
                    )
                  : [f];
              for (const target of targets) {
                target.rt.lastMeasurementSec = cmd.measurementSec;
                target.rt.lastSpeedMps = cmd.speedMps;
                target.rt.pendulumPeriodSec = cmd.pendulumPeriodSec;
                if (cmd.notice) target.rt.notice = cmd.notice;
              }
              if (cmd.notice) patch.timerNotice = cmd.notice;
            }
            onTimerCommand(timerEntry.instanceId, patch);
          }
          if (cmd.measurementComplete && cmd.notice) {
            rt.notice = cmd.notice;
          }
        }
      }
    }

    // LED trạng thái + tia hồng ngoại.
    const ledColor = !rt.gatePowered
      ? 0x000000
      : rt.blocked
        ? 0xef4444
        : 0x10b981;
    const ledIntensity = rt.gatePowered ? 0.9 : 0.0;
    if (
      (rt.statusLedMaterial.emissive as THREE.Color).getHex() !== ledColor ||
      Math.abs(rt.statusLedMaterial.emissiveIntensity - ledIntensity) > 0.01
    ) {
      rt.statusLedMaterial.emissive.setHex(ledColor);
      rt.statusLedMaterial.emissiveIntensity = ledIntensity;
      needsRender = true;
    }
    const targetBeamOpacity = !rt.gatePowered
      ? 0
      : rt.showBeam
        ? 0.85
        : 0.22;
    if (Math.abs(rt.beamMaterial.opacity - targetBeamOpacity) > 0.01) {
      rt.beamMaterial.opacity = targetBeamOpacity;
      needsRender = true;
    }
    rt.beamMesh.visible = rt.gatePowered;

    // Giắc trượt tới ổ khi đã ghim (damp như phích AC của đồng hồ);
    // rút giắc thì trượt về vị trí nghỉ trên bàn.
    if (!rt.jackDragging) {
      const target = rt.jackPlugged && rt.hasValidTargetLocal ? 1 : 0;
      const prev = rt.currentPlugProgress;
      rt.currentPlugProgress = THREE.MathUtils.damp(
        rt.currentPlugProgress,
        target,
        10,
        clampedDt,
      );
      if (Math.abs(rt.currentPlugProgress - prev) > 0.0005) {
        needsRender = true;
      }
      if (rt.currentPlugProgress > 0.002 && rt.hasValidTargetLocal) {
        _tmpV
          .copy(rt.jackRestLocalPos)
          .lerp(rt.lastTargetLocalPos, rt.currentPlugProgress);
        rt.lastJackLocalPos.copy(_tmpV);
        rt.jackGroup.position.copy(_tmpV);
        _tmpQ
          .copy(rt.jackRestLocalQuat)
          .slerp(rt.lastTargetLocalQuat, rt.currentPlugProgress);
        rt.lastJackLocalQuat.copy(_tmpQ);
        rt.jackGroup.quaternion.copy(_tmpQ);
        rt.cableDirty = true;
      } else if (rt.currentPlugProgress <= 0.002) {
        rt.currentPlugProgress = 0;
        if (
          rt.lastJackLocalPos.distanceTo(rt.jackRestLocalPos) > 0.0005
        ) {
          rt.lastJackLocalPos.copy(rt.jackRestLocalPos);
          rt.lastJackLocalQuat.copy(rt.jackRestLocalQuat);
          rt.jackGroup.position.copy(rt.jackRestLocalPos);
          rt.jackGroup.quaternion.copy(rt.jackRestLocalQuat);
          rt.cableDirty = true;
        }
      }
    } else {
      needsRender = true;
    }

    // Vẽ lại dây cáp khi vị trí giắc đổi.
    if (rt.cableDirty) {
      updatePhotogateCable(rt);
      needsRender = true;
    }
  }

  // Lượt 3 — ghi telemetry SAU khi đã xử lý hết các cạnh trong khung
  // hình: số đo A+B thuộc về cả đồng hồ nên có thể được ghi lên một cổng
  // trong lúc xử lý cổng còn lại — telemetry phải đọc sau cùng mới đúng.
  for (const f of frames) {
    const { rt } = f;
    telemetryByInstance.set(f.entry.instanceId, {
      instanceId: f.entry.instanceId,
      plugged: rt.jackPlugged,
      channel: rt.channel,
      connectedTimerId: rt.connectedTimerId,
      blocked: rt.blocked,
      gatePowered: rt.gatePowered,
      showBeam: rt.showBeam,
      lastMeasurementSec: rt.lastMeasurementSec,
      lastSpeedMps: rt.lastSpeedMps,
      pendulumPeriodSec: rt.pendulumPeriodSec,
      notice: rt.notice,
    });
  }

  return needsRender;
}

export { blockerWidthForArchetype };
