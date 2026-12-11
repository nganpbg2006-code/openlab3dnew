import * as THREE from 'three';
import { PENDULUM_BOB_DIAMETER_M } from '../con-lac/dong-co';

/**
 * CỔNG QUANG ĐIỆN (PHOTOGATE) — LOGIC THUẦN, KHÔNG PHỤ THUỘC REACT.
 *
 * Nguồn thực tế đã tra cứu:
 * - rdsic.edu.vn — "Cổng quang điện là gì? Cấu tạo, cách hoạt động và ứng dụng":
 *   khung chữ U, một bên đèn phát tia hồng ngoại, bên đối diện bộ thu quang;
 *   vật chắn tia → tín hiệu đổi mức → đồng hồ đo thời gian hiện số bắt đầu/dừng
 *   đếm; đo chính xác tới phần nghìn giây; một cổng đo tốc độ tức thời, hai
 *   cổng đo tốc độ trung bình và gia tốc.
 * - Tài liệu hướng dẫn thí nghiệm Vật lý lớp 10 (thuviengiaoan.vn):
 *   đồng hồ MC-964 hai thang đo 9,999 s (ĐCNN 0,001 s) và 99,99 s
 *   (ĐCNN 0,01 s); cổng quang gồm điôt D1 phát tia hồng ngoại và điôt D2
 *   nhận tia; hai tấm chắn có lỗ nhỏ tạo chùm tia mảnh; ổ A (5 chân) nối
 *   cổng E vừa cấp dòng vừa nhận tín hiệu, ổ B nối cổng F.
 * - Giáo án thực hành Vật lý 12 (thuviengiaoan.vn), Bài 1 — con lắc đơn:
 *   cổng quang điện hồng ngoại, dây nối và giắc cắm 5 chân; đồng hồ hai
 *   thang 9,999 s / 99,99 s; đặt cửa sổ cổng ngang tâm viên bi, cách tâm
 *   viên bi 3 cm; kéo bi tới vị trí đối diện cửa sổ rồi buông.
 * - Hướng dẫn THTN khảo sát rơi tự do (ltt-physics.violet.vn), máy đếm
 *   AT-02: Timing I đo thời gian bị chắn sáng của một cổng; Timing II đo
 *   khoảng thời gian giữa hai lần bị chắn sáng (một hoặc hai cổng).
 * - PASCO Photogate/Pulley System: đầu phát tia hồng ngoại qua khe chữ U,
 *   LED trên đỉnh đầu cổng sáng khi vật chắn tia; gá bằng lỗ ren 1/4-20
 *   hoặc kẹp thanh trụ.
 *
 * Chế độ đo (khớp đúng MODE_DISPLAY trong dongho/simulation.ts):
 * - A: đo thời gian vật chắn tia tại cổng A (một lần chắn).
 * - B: đo thời gian vật chắn tia tại cổng B.
 * - A+B: đo TỔNG thời gian vật chắn sáng tại cả cổng A và cổng B.
 * - A<->B: đo thời gian vật đi từ cổng A đến cổng B (chắn A bắt đầu,
 *   chắn B dừng).
 * - T: đo chu kì dao động — thời gian giữa hai lần chắn sáng liên tiếp
 *   của cùng một cổng. Với con lắc đơn, quả lắc chắn tia 2 lần trong một
 *   chu kỳ nên chu kỳ thật T = 2 × số đo (xem `pendulumPeriodSec`).
 */

export type PhotogateChannel = 'A' | 'B';
export type PhotogateMode = 'A' | 'B' | 'A+B' | 'A<->B' | 'T';
export type PhotogateEdge = 'blocked' | 'cleared';

/** Khe hở giữa hai nhánh khung chữ U (m) — vừa viên bi thép / quả lắc. */
export const PHOTOGATE_GAP_M = 0.05;
/** Chiều cao tia hồng ngoại so với mặt bàn khi cổng đứng trên đế (m). */
export const PHOTOGATE_BEAM_HEIGHT_M = 0.1;
/** Bề rộng tấm chắn sáng đi kèm (m) — dùng tính vận tốc v = d / t. */
export const PHOTOGATE_FLAG_WIDTH_M = 0.05;
/** Bán kính bắt dính khi kéo giắc cắm DIN-5 tới ổ A/B của đồng hồ (m) —
 *  cùng chuẩn với phích AC 2 chân của đồng hồ (0,068 m). */
export const PHOTOGATE_JACK_SNAP_RADIUS_M = 0.068;
/** Tầm dây cáp tối đa từ cổng quang tới đồng hồ (m). */
export const PHOTOGATE_CABLE_MAX_REACH_M = 0.78;

/**
 * Bề rộng chắn sáng đã biết của một vật theo archetype (m) — dùng tính
 * vận tốc tức thời v = d / t khi vật chắn tia. Vật lạ trả về null
 * (chỉ đo được thời gian, không tính được vận tốc).
 */
export function blockerWidthForArchetype(
  archetype: string | undefined | null,
): number | null {
  if (archetype === 'photogate-flag-card') return PHOTOGATE_FLAG_WIDTH_M;
  // Quả lắc con lắc đơn: bề rộng chắn tia = đường kính quả cầu thép.
  if (archetype === 'pendulum') return PENDULUM_BOB_DIAMETER_M;
  return null;
}

/**
 * Đoạn thẳng (tia hồng ngoại) có cắt hộp bao AABB (min/max, tọa độ thế
 * giới) không — thuật toán slab. Dùng phát hiện vật chắn tia.
 */
export function segmentIntersectsAABB(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  min: THREE.Vector3,
  max: THREE.Vector3,
): boolean {
  const d = new THREE.Vector3().subVectors(p1, p0);
  let tMin = 0;
  let tMax = 1;
  const axes: Array<'x' | 'y' | 'z'> = ['x', 'y', 'z'];
  for (const ax of axes) {
    const di = d[ax];
    if (Math.abs(di) < 1e-12) {
      // Đoạn song song với mặt phẳng slab: phải nằm trong slab mới cắt.
      if (p0[ax] < min[ax] || p0[ax] > max[ax]) return false;
      continue;
    }
    let t1 = (min[ax] - p0[ax]) / di;
    let t2 = (max[ax] - p0[ax]) / di;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }
  return true;
}

/** Đoạn thẳng có cắt hình cầu (tâm + bán kính) không. */
export function segmentIntersectsSphere(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  center: THREE.Vector3,
  radius: number,
): boolean {
  const ab = new THREE.Vector3().subVectors(p1, p0);
  const lenSq = ab.lengthSq();
  let t = 0;
  if (lenSq > 1e-12) {
    t = new THREE.Vector3().subVectors(center, p0).dot(ab) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }
  const closest = new THREE.Vector3()
    .copy(p0)
    .addScaledVector(ab, t);
  return closest.distanceTo(center) <= radius;
}

/** Có vật nào trong danh sách hộp bao chắn tia không. */
export function beamBlockedByBoxes(
  beamP0: THREE.Vector3,
  beamP1: THREE.Vector3,
  boxes: Array<{ min: THREE.Vector3; max: THREE.Vector3 }>,
): boolean {
  for (const b of boxes) {
    if (segmentIntersectsAABB(beamP0, beamP1, b.min, b.max)) return true;
  }
  return false;
}

export interface PhotogateSession {
  /** Đang trong một lần đo (đã nhận cạnh bắt đầu, chưa hoàn tất). */
  active: boolean;
  /** A<->B: đã chắn A, đang chờ chắn B. T: đã chắn lần 1, chờ lần 2. */
  waitingForSecond: boolean;
  /** Thời điểm (giây mô phỏng) bắt đầu lần chắn hiện tại. */
  blockStartSec: number;
  /** A+B: tổng thời gian đã chắn các lần trước trong cùng lần đo. */
  accumulatedSec: number;
  /** T: số lần chắn đã nhận trong lần đo này. */
  edgeCount: number;
  /** Giá trị đo vừa hoàn tất (giây) — null khi chưa có. */
  lastValueSec: number | null;
  /** Vận tốc tính được từ lần đo vừa hoàn tất (m/s) — null khi không đủ dữ kiện. */
  lastSpeedMps: number | null;
  /** Chế độ T: chu kỳ con lắc suy ra (T = 2 × khoảng giữa hai lần chắn). */
  pendulumPeriodSec: number | null;
}

export function createPhotogateSession(): PhotogateSession {
  return {
    active: false,
    waitingForSecond: false,
    blockStartSec: 0,
    accumulatedSec: 0,
    edgeCount: 0,
    lastValueSec: null,
    lastSpeedMps: null,
    pendulumPeriodSec: null,
  };
}

export function photogateSessionReset(session: PhotogateSession): void {
  session.active = false;
  session.waitingForSecond = false;
  session.blockStartSec = 0;
  session.accumulatedSec = 0;
  session.edgeCount = 0;
  session.lastValueSec = null;
  session.lastSpeedMps = null;
  session.pendulumPeriodSec = null;
}

export interface PhotogateTimerCommand {
  /** Lần này máy trạng thái có ra lệnh gì cho đồng hồ không (bắt đầu /
   *  dừng / kết thúc đo). false = không có cạnh đáng kể — phía gọi
   *  không được gửi patch nào (đặc biệt KHÔNG được gửi timerRunning:
   *  false chỉ vì lệnh rỗng mang running = false mặc định). */
  hasCommand: boolean;
  /** Đặt số chỉ đồng hồ về 0 trước khi bắt đầu lần đo mới. */
  resetElapsed: boolean;
  /** Trạng thái chạy/dừng mới của bộ đếm đồng hồ. */
  running: boolean;
  /** Lần đo vừa hoàn tất (đủ dữ kiện để hiện kết quả). */
  measurementComplete: boolean;
  /** Giá trị đo vừa hoàn tất (giây). */
  measurementSec: number | null;
  /** Vận tốc tính được (m/s) — null khi không đủ dữ kiện. */
  speedMps: number | null;
  /** Chu kỳ con lắc suy ra ở chế độ T (giây) — null khi không áp dụng. */
  pendulumPeriodSec: number | null;
  /** Ghi chú tiếng Việt để hiện lên bảng điều khiển. */
  notice: string | null;
}

export interface PhotogateEdgeOptions {
  /** Bề rộng vật chắn (m) — dùng tính vận tốc v = d / t ở chế độ A/B. */
  blockerWidthM?: number | null;
  /** Khoảng cách giữa cổng A và cổng B (m) — dùng tính vận tốc trung bình ở chế độ A<->B. */
  gateSeparationM?: number | null;
}

const NO_COMMAND: PhotogateTimerCommand = {
  hasCommand: false,
  resetElapsed: false,
  running: false,
  measurementComplete: false,
  measurementSec: null,
  speedMps: null,
  pendulumPeriodSec: null,
  notice: null,
};

/**
 * Đưa một cạnh tín hiệu (chắn tia / hết chắn) của một cổng vào máy trạng
 * thái đo, theo đúng chế độ MODE của đồng hồ. Trả về lệnh cho đồng hồ
 * (chỉ đổi timerRunning / timerElapsedSec — việc đếm giờ do chính đồng
 * hồ thực hiện trong stepDigitalTimerWorld khi timerRunning = true).
 *
 * Quy ước: `nowSec` là thời gian mô phỏng (giây, tăng đều theo dt).
 */
export function photogateSessionOnEdge(
  session: PhotogateSession,
  gate: PhotogateChannel,
  edge: PhotogateEdge,
  nowSec: number,
  mode: PhotogateMode,
  opts: PhotogateEdgeOptions = {},
): PhotogateTimerCommand {
  const out: PhotogateTimerCommand = { ...NO_COMMAND };

  if (mode === 'A' || mode === 'B') {
    // Một cổng: chắn bắt đầu đo, hết chắn dừng và giữ thời gian chắn.
    const wanted: PhotogateChannel = mode;
    if (gate !== wanted) return out;
    if (edge === 'blocked') {
      session.active = true;
      session.waitingForSecond = false;
      session.edgeCount = 1;
      session.blockStartSec = nowSec;
      session.lastValueSec = null;
      session.lastSpeedMps = null;
      session.pendulumPeriodSec = null;
      out.hasCommand = true;
      out.resetElapsed = true;
      out.running = true;
      return out;
    }
    // edge === 'cleared'
    if (!session.active) return out;
    const blockedSec = Math.max(0, nowSec - session.blockStartSec);
    session.active = false;
    session.edgeCount = 0;
    session.lastValueSec = blockedSec;
    session.lastSpeedMps =
      opts.blockerWidthM && blockedSec > 0
        ? opts.blockerWidthM / blockedSec
        : null;
    out.hasCommand = true;
    out.running = false;
    out.measurementComplete = true;
    out.measurementSec = blockedSec;
    out.speedMps = session.lastSpeedMps;
    out.notice =
      session.lastSpeedMps !== null
        ? `Vật chắn tia ${blockedSec.toFixed(3)} s — vận tốc v = d / t = ${session.lastSpeedMps.toFixed(2)} m/s.`
        : `Vật chắn tia ${blockedSec.toFixed(3)} s tại cổng ${mode}.`;
    return out;
  }

  if (mode === 'A+B') {
    // Tổng thời gian chắn tại cả hai cổng — cộng dồn tới khi RESET.
    if (edge === 'blocked') {
      if (!session.active) {
        // Lần chắn đầu tiên của lần đo: bắt đầu cộng dồn từ 0.
        session.active = true;
        session.accumulatedSec = 0;
        session.blockStartSec = nowSec;
        session.lastValueSec = null;
        session.lastSpeedMps = null;
        out.hasCommand = true;
        out.resetElapsed = true;
        out.running = true;
        return out;
      }
      // Đang đo dở mà cổng còn lại chắn thêm: vẫn chạy tiếp, không reset,
      // không cần gửi lại lệnh (đồng hồ đã chạy từ lúc cổng đầu chắn).
      return out;
    }
    // edge === 'cleared' — "không còn cổng nào chắn" (phía gọi đã gộp
    // trạng thái hai cổng): cộng dồn khoảng vừa chắn rồi kết thúc lần đo.
    if (!session.active) return out;
    session.accumulatedSec += Math.max(0, nowSec - session.blockStartSec);
    session.active = false;
    session.waitingForSecond = false;
    session.lastValueSec = session.accumulatedSec;
    out.hasCommand = true;
    out.running = false;
    out.measurementComplete = true;
    out.measurementSec = session.accumulatedSec;
    out.notice = `Tổng thời gian chắn sáng tại cổng A và B: ${session.accumulatedSec.toFixed(3)} s.`;
    return out;
  }

  if (mode === 'A<->B') {
    // Chắn A bắt đầu, chắn B dừng — đo thời gian vật đi từ A đến B.
    if (gate === 'A' && edge === 'blocked') {
      session.active = true;
      session.waitingForSecond = true;
      session.edgeCount = 1;
      session.blockStartSec = nowSec;
      session.lastValueSec = null;
      session.lastSpeedMps = null;
      session.pendulumPeriodSec = null;
      out.hasCommand = true;
      out.resetElapsed = true;
      out.running = true;
      return out;
    }
    if (gate === 'B' && edge === 'blocked') {
      if (!session.active || !session.waitingForSecond) return out;
      const intervalSec = Math.max(0, nowSec - session.blockStartSec);
      session.active = false;
      session.waitingForSecond = false;
      session.edgeCount = 0;
      session.lastValueSec = intervalSec;
      session.lastSpeedMps =
        opts.gateSeparationM && intervalSec > 0
          ? opts.gateSeparationM / intervalSec
          : null;
      out.hasCommand = true;
      out.running = false;
      out.measurementComplete = true;
      out.measurementSec = intervalSec;
      out.speedMps = session.lastSpeedMps;
      out.notice =
        session.lastSpeedMps !== null
          ? `Vật đi từ cổng A đến cổng B hết ${intervalSec.toFixed(3)} s — vận tốc trung bình v = s / t = ${session.lastSpeedMps.toFixed(2)} m/s.`
          : `Vật đi từ cổng A đến cổng B hết ${intervalSec.toFixed(3)} s.`;
      return out;
    }
    // Các cạnh còn lại (hết chắn) không đổi trạng thái ở chế độ này.
    return out;
  }

  // mode === 'T' — chu kì dao động: hai lần chắn liên tiếp.
  if (edge !== 'blocked') return out;
  if (!session.active) {
    session.active = true;
    session.waitingForSecond = true;
    session.edgeCount = 1;
    session.blockStartSec = nowSec;
    session.lastValueSec = null;
    session.lastSpeedMps = null;
    session.pendulumPeriodSec = null;
    out.hasCommand = true;
    out.resetElapsed = true;
    out.running = true;
    return out;
  }
  if (session.waitingForSecond) {
    const intervalSec = Math.max(0, nowSec - session.blockStartSec);
    session.active = false;
    session.waitingForSecond = false;
    session.edgeCount = 2;
    session.lastValueSec = intervalSec;
    // Quả lắc chắn tia 2 lần trong một chu kỳ nên chu kỳ thật gấp đôi.
    session.pendulumPeriodSec = intervalSec * 2;
    out.hasCommand = true;
    out.running = false;
    out.measurementComplete = true;
    out.measurementSec = intervalSec;
    out.pendulumPeriodSec = session.pendulumPeriodSec;
    out.notice = `Hai lần chắn liên tiếp cách nhau ${intervalSec.toFixed(3)} s — với con lắc đơn, quả lắc chắn tia 2 lần trong một chu kỳ nên chu kỳ T = 2 × ${intervalSec.toFixed(3)} = ${session.pendulumPeriodSec.toFixed(3)} s.`;
    return out;
  }
  return out;
}

/** Vận tốc tức thời v = d / t (m/s) — null khi thiếu dữ kiện. */
export function computePhotogateSpeed(
  blockerWidthM: number | null | undefined,
  blockedDurationSec: number,
): number | null {
  if (!blockerWidthM || blockerWidthM <= 0 || blockedDurationSec <= 0) {
    return null;
  }
  return blockerWidthM / blockedDurationSec;
}

export interface TimerSocketTarget {
  timerInstanceId: string;
  channel: PhotogateChannel;
  worldPos: THREE.Vector3;
  worldQuat: THREE.Quaternion;
  /** Cổng đã có cổng quang khác cắm chưa (null = còn trống). */
  occupiedByGateId: string | null;
}

/**
 * Tìm ổ A/B còn trống gần nhất trên các đồng hồ để ghim giắc DIN-5 của
 * cổng quang (khi người dùng kéo giắc). Trả về null khi không có ổ nào
 * trong tầm bắt dính.
 */
export function findNearestFreeTimerSocket(
  jackWorldPos: THREE.Vector3,
  sockets: TimerSocketTarget[],
  selfGateId: string,
  maxSnapDistM: number = PHOTOGATE_JACK_SNAP_RADIUS_M,
): TimerSocketTarget | null {
  let best: TimerSocketTarget | null = null;
  let bestDist = Infinity;
  for (const s of sockets) {
    if (s.occupiedByGateId && s.occupiedByGateId !== selfGateId) continue;
    const dist = jackWorldPos.distanceTo(s.worldPos);
    if (dist < maxSnapDistM && dist < bestDist) {
      best = s;
      bestDist = dist;
    }
  }
  return best;
}
