/**
 * PhPaper3D.ts — Mô hình 3D bộ Giấy chỉ thị pH vạn năng (pH 1–14)
 * của OpenLab 3D (Three.js / React Three Fiber, PBR).
 *
 * Bám sát ảnh mẫu Tran gửi (image-c5c853ba.png, image-443607ba.png):
 *  - Tập bìa gập đôi dài ~14 cm (khi mở), rộng ~5 cm, nằm gọn trên bàn.
 *  - Mặt trái: gáy bìa trắng + 1 ghim bấm kim loại bạc giữ xấp giấy
 *    chỉ thị pH màu vàng tươi (#FACC15), chia đường răng cưa thành
 *    từng dải nhỏ song song (mỗi mẩu ~5 × 0,8 cm).
 *  - Mặt phải: bảng so màu chuẩn pH 1–14 (CanvasTexture, 2 hàng đúng
 *    ảnh mẫu: hàng lẻ 1,3,5,7,9,11,13 và hàng chẵn 2,4,6,8,10,12,14).
 *  - Bìa gập có bản lề Pivot ở giữa: bấm chuột đóng/mở mượt (góc bản
 *    lề nội suy trong render loop).
 *  - Mẩu giấy rời (khi xé): dải giấy vàng 5 × 0,8 cm, đầu nhúng đổi
 *    màu mượt trong 0,8 giây theo pH đo được; Br₂ làm nhạt dần sang
 *    trắng ngà sau ~1 giây (tính tẩy màu).
 */
import * as THREE from 'three';
import type { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  PH_BLEACHED_HEX,
  PH_CHART_CELLS,
  PH_STRIP_YELLOW_HEX,
  lerpHex,
} from './giay-ph/dong-co';

export const PH_PAPER_STRIP_COUNT = 6;
/** Màu vàng tươi của xấp giấy chỉ thị pH chưa dùng. */
export const PH_STRIP_YELLOW = 0xfacc15;

/** Kích thước tập giấy khi mở (m): dài × rộng. */
export const PH_BOOKLET_OPEN_LENGTH_M = 0.14;
export const PH_BOOKLET_WIDTH_M = 0.05;
/** Kích thước một mẩu giấy (m): dài × rộng. */
export const PH_STRIP_LENGTH_M = 0.05;
export const PH_STRIP_WIDTH_M = 0.008;

/* ------------------------------------------------------------------ */
/* Bảng so màu pH 1–14 (CanvasTexture)                                 */
/* ------------------------------------------------------------------ */

const CHART_CANVAS_W = 1024;
const CHART_CANVAS_H = 640;
const CHART_CELL_W = 128;
const CHART_CELL_GAP = 12;
const CHART_X0 = 26;
const CHART_TOP_ROW_Y = 60;
const CHART_TOP_ROW_H = 160;
const CHART_BOTTOM_ROW_Y = 300;
const CHART_BOTTOM_ROW_H = 160;
const CHART_NUM_FONT = 'bold 46px Arial, sans-serif';

/** Tọa độ canvas (px) của tâm ô màu pH n (1–14). */
export function phChartCellCanvasCenter(cell: number): { x: number; y: number } {
  const n = Math.max(1, Math.min(14, Math.round(cell)));
  const col = (n - 1) >> 1;
  const isTop = n % 2 === 1;
  return {
    x: CHART_X0 + col * (CHART_CELL_W + CHART_CELL_GAP) + CHART_CELL_W / 2,
    y: (isTop ? CHART_TOP_ROW_Y : CHART_BOTTOM_ROW_Y) +
      (isTop ? CHART_TOP_ROW_H : CHART_BOTTOM_ROW_H) / 2,
  };
}

/**
 * Tọa độ cục bộ (m) của tâm ô màu pH n trên mặt bảng của tập giấy
 * (gốc tại bản lề, trục X dọc theo chiều dài tập giấy, Z dọc chiều rộng).
 * Dùng để đặt khung khoanh sáng và để đưa mẩu giấy tới sát ô đúng khi so màu.
 */
export function phChartCellLocalPosition(cell: number): { x: number; z: number } {
  const c = phChartCellCanvasCenter(cell);
  return {
    x: 0.035 + (c.x / CHART_CANVAS_W - 0.5) * 0.064,
    z: -(c.y / CHART_CANVAS_H - 0.5) * 0.044,
  };
}

export function createPhPaperChartTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CHART_CANVAS_W;
  canvas.height = CHART_CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được context 2D cho bảng màu pH');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CHART_CANVAS_W, CHART_CANVAS_H);

  for (const cell of PH_CHART_CELLS) {
    const col = (cell.ph - 1) >> 1;
    const isTop = cell.ph % 2 === 1;
    const x = CHART_X0 + col * (CHART_CELL_W + CHART_CELL_GAP);
    const y = isTop ? CHART_TOP_ROW_Y : CHART_BOTTOM_ROW_Y;
    const h = isTop ? CHART_TOP_ROW_H : CHART_BOTTOM_ROW_H;
    ctx.fillStyle = cell.hex;
    ctx.fillRect(x, y, CHART_CELL_W, h);
    ctx.strokeStyle = 'rgba(15,23,42,0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, CHART_CELL_W, h);
    // Số pH dưới mỗi ô.
    ctx.fillStyle = '#0F172A';
    ctx.font = CHART_NUM_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const numY = y + h + 12;
    ctx.fillText(String(cell.ph), x + CHART_CELL_W / 2, numY);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

/** Bìa ngoài tập giấy khi gấp lại (như hộp "UNIVERSAL INDICATOR PAPER pH 1-14"). */
export function createPhPaperCoverTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được context 2D cho bìa giấy pH');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 512, 384);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('UNIVERSAL INDICATOR PAPER', 256, 52);
  // Dải xanh dương + chữ pH 1-14 (như hộp thật).
  ctx.fillStyle = '#1E3A8A';
  ctx.fillRect(36, 96, 440, 92);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText('pH 1-14', 256, 108);
  // Dải vàng dưới.
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(36, 208, 440, 26);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('Giấy chỉ thị pH vạn năng', 256, 268);
  ctx.font = '22px Arial, sans-serif';
  ctx.fillText('Đo pH 1 – 14 bằng so màu', 256, 306);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Tập giấy pH (booklet)                                               */
/* ------------------------------------------------------------------ */

const PAPER_WHITE_MAT = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9, metalness: 0 });
/**
 * Màu vàng tươi của xấp giấy chỉ thị pH — dùng vật liệu KHÔNG CHỊU ÁNH
 * SÁNG (MeshBasicMaterial, toneMapped: false) để mặt giấy luôn sáng và
 * rõ đúng màu hex chuẩn, kể cả khi giấy nằm trong bóng của thành cốc
 * sau khi nhúng (đợt sửa 2026-12-04, việc 5 — Tran báo mặt giấy tối/mờ
 * khó đọc). Giấy in là 1 mặt màu phẳng nên không cần shading PBR.
 */
const STRIP_YELLOW_MAT = (): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color: PH_STRIP_YELLOW, toneMapped: false });
const STEEL_MAT = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.9 });

/**
 * Tập giấy pH (trạng thái ban đầu: ĐÓNG — trang trái gấp lên trên trang
 * phải). Gốc tại bản lề giữa, trang phải kéo dài +X, trang trái −X khi mở.
 * Các mesh mang userData để viewport nhận diện thao tác bấm:
 *  - `phBookletToggle` (bìa / trang phải): bấm để đóng/mở tập giấy.
 *  - `phStripTear` (xấp giấy vàng): bấm để xé 1 mẩu giấy.
 */
export function buildPhPaperBookletModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'ph-paper-booklet';

  const halfLen = PH_BOOKLET_OPEN_LENGTH_M / 2; // 0,07
  const width = PH_BOOKLET_WIDTH_M; // 0,05
  const topY = 0.004;

  // --- Trang phải (cố định): đế bìa trắng + bảng so màu trên mặt. ---
  const rightBase = new THREE.Mesh(
    new THREE.BoxGeometry(halfLen, 0.002, width),
    PAPER_WHITE_MAT(),
  );
  rightBase.name = 'ph_booklet_right_base';
  rightBase.position.set(halfLen / 2, 0.001, 0);
  rightBase.castShadow = true;
  rightBase.receiveShadow = true;
  rightBase.userData.phBookletToggle = true;
  root.add(rightBase);

  const chartTex = createPhPaperChartTexture();
  const chart = new THREE.Mesh(
    new THREE.PlaneGeometry(0.064, 0.044),
    new THREE.MeshStandardMaterial({ map: chartTex, roughness: 0.85, metalness: 0 }),
  );
  chart.name = 'ph_booklet_chart';
  chart.rotation.x = -Math.PI / 2;
  chart.position.set(halfLen / 2, 0.0022, 0);
  chart.userData.phBookletToggle = true;
  root.add(chart);

  // Khung khoanh sáng ô pH đúng khi so màu (ẩn mặc định).
  const hl = new THREE.Group();
  hl.name = 'ph_chart_highlight';
  hl.visible = false;
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const hlW = 0.0105;
  const hlH = 0.0155;
  const hlT = 0.0012;
  const mkBar = (w: number, h: number, x: number, z: number) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.0006, h), hlMat);
    bar.position.set(x, 0, z);
    return bar;
  };
  hl.add(mkBar(hlW, hlT, 0, -hlH / 2));
  hl.add(mkBar(hlW, hlT, 0, hlH / 2));
  hl.add(mkBar(hlT, hlH, -hlW / 2, 0));
  hl.add(mkBar(hlT, hlH, hlW / 2, 0));
  hl.position.set(0.035, 0.0026, 0);
  root.add(hl);

  // --- Trang trái (bản lề tại X=0, xoay quanh trục Z): gáy bìa + xấp giấy.
  // Bản lề đặt cao hơn mặt bìa phải (0,002) để khi gấp lại trang trái nằm
  // chồng lên trên mà không chìm vào trang phải.
  const leftPage = new THREE.Group();
  leftPage.name = 'ph_booklet_left_page';
  leftPage.position.set(0, 0.003, 0);
  root.add(leftPage);

  const leftBase = new THREE.Mesh(
    new THREE.BoxGeometry(halfLen, 0.0015, width),
    PAPER_WHITE_MAT(),
  );
  leftBase.name = 'ph_booklet_left_base';
  leftBase.position.set(-halfLen / 2, 0, 0);
  leftBase.castShadow = true;
  leftBase.userData.phBookletToggle = true;
  leftPage.add(leftBase);

  // Mặt bìa ngoài (hiện ra khi gấp lại).
  const coverTex = createPhPaperCoverTexture();
  const cover = new THREE.Mesh(
    new THREE.PlaneGeometry(halfLen - 0.004, width - 0.004),
    new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.85, metalness: 0 }),
  );
  cover.name = 'ph_booklet_cover';
  cover.rotation.x = Math.PI / 2; // quay xuống dưới
  cover.rotation.z = Math.PI; // chữ đúng chiều khi gấp lại
  cover.position.set(-halfLen / 2, -0.0009, 0);
  cover.userData.phBookletToggle = true;
  leftPage.add(cover);

  // Xấp giấy vàng: 6 dải song song, dài theo Z, xếp dọc X, có khe răng cưa.
  const stripLen = 0.046;
  const stripW = 0.0072;
  const stripGap = 0.0012;
  const stackW = PH_PAPER_STRIP_COUNT * stripW + (PH_PAPER_STRIP_COUNT - 1) * stripGap;
  const stackX0 = -halfLen / 2 - stackW / 2 + stripW / 2;
  for (let i = 0; i < PH_PAPER_STRIP_COUNT; i++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(stripW, 0.0012, stripLen),
      STRIP_YELLOW_MAT(),
    );
    strip.name = `ph_booklet_strip_${i}`;
    strip.position.set(stackX0 + i * (stripW + stripGap), 0.0014, 0);
    strip.castShadow = true;
    strip.userData.phStripTear = true;
    strip.userData.phStripIndex = i;
    leftPage.add(strip);
    // Đường răng cưa giữa các dải (vạch tối mảnh).
    if (i < PH_PAPER_STRIP_COUNT - 1) {
      const perf = new THREE.Mesh(
        new THREE.BoxGeometry(0.0006, 0.0013, stripLen),
        new THREE.MeshStandardMaterial({ color: 0xd9a406, roughness: 0.9 }),
      );
      perf.name = `ph_booklet_perf_${i}`;
      perf.position.set(
        stackX0 + i * (stripW + stripGap) + stripW / 2 + stripGap / 2,
        0.0014,
        0,
      );
      leftPage.add(perf);
    }
  }

  // Ghim bấm kim loại bạc giữ xấp giấy ở đầu +Z.
  const staple = new THREE.Mesh(
    new THREE.BoxGeometry(stackW + 0.004, 0.0016, 0.006),
    STEEL_MAT(),
  );
  staple.name = 'ph_booklet_staple';
  staple.position.set(-halfLen / 2, 0.0018, width / 2 - 0.006);
  staple.castShadow = true;
  staple.userData.phBookletToggle = true;
  leftPage.add(staple);

  // Ghi chú: góc bản lề hiện tại lưu ở userData để animation nội suy.
  root.userData.phHingeAngle = Math.PI; // ban đầu ĐÓNG
  return root;
}

/** Đồng bộ trạng thái tĩnh của tập giấy (số giấy còn lại, khoanh sáng ô pH). */
export function applyPhPaperBookletState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const stripsLeft = instance.instanceState.phStripsLeft ?? PH_PAPER_STRIP_COUNT;
  for (let i = 0; i < PH_PAPER_STRIP_COUNT; i++) {
    const strip = instanceRoot.getObjectByName(`ph_booklet_strip_${i}`);
    if (strip) strip.visible = i < stripsLeft;
  }
  const hl = instanceRoot.getObjectByName('ph_chart_highlight');
  if (hl) {
    const show =
      Boolean(instance.instanceState.phMatchHighlight) &&
      typeof instance.instanceState.phMatchCell === 'number';
    hl.visible = show;
    if (show) {
      const pos = phChartCellLocalPosition(
        instance.instanceState.phMatchCell as number,
      );
      hl.position.set(pos.x, 0.0026, pos.z);
    }
  }
}

/**
 * Nội suy góc bản lề đóng/mở tập giấy (mượt ~0,5 giây, 60 FPS).
 * Trả về true khi còn đang chuyển động (để render loop vẽ thêm khung).
 */
export function stepPhPaperBookletAnimation(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  dt: number,
): boolean {
  const leftPage = instanceRoot.getObjectByName('ph_booklet_left_page');
  if (!leftPage) return false;
  const target = instance.instanceState.phPaperOpen ? 0 : Math.PI;
  let current = instanceRoot.userData.phHingeAngle as number | undefined;
  if (typeof current !== 'number') {
    current = target;
    instanceRoot.userData.phHingeAngle = current;
  }
  const diff = target - current;
  if (Math.abs(diff) < 0.002) {
    leftPage.rotation.z = target;
    instanceRoot.userData.phHingeAngle = target;
    return false;
  }
  const next = current + diff * Math.min(1, dt * 7);
  instanceRoot.userData.phHingeAngle = next;
  leftPage.rotation.z = next;
  return true;
}

/* ------------------------------------------------------------------ */
/* Mẩu giấy pH rời (sau khi xé)                                        */
/* ------------------------------------------------------------------ */

/**
 * Một mẩu giấy pH rời: dải vàng 5 × 0,8 cm, đầu nhúng (−X) là mesh riêng
 * để đổi màu mượt khi đo. Gốc ở giữa dải.
 */
export function buildPhPaperStripModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'ph-paper-strip';

  // Đợt sửa 2026-12-04 việc 5: thân + đầu giấy dùng MeshBasicMaterial
  // (toneMapped: false) để mặt giấy luôn sáng đúng màu hex chuẩn, không
  // bị ánh sáng/bóng trong phòng lab làm tối mờ.
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(PH_STRIP_LENGTH_M, 0.0008, PH_STRIP_WIDTH_M),
    new THREE.MeshBasicMaterial({ color: PH_STRIP_YELLOW, toneMapped: false }),
  );
  body.name = 'ph_strip_body';
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Đầu nhúng (1,5 cm ở đầu −X): mesh riêng để loang màu khi đo.
  const tip = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.001, PH_STRIP_WIDTH_M),
    new THREE.MeshBasicMaterial({ color: PH_STRIP_YELLOW, toneMapped: false }),
  );
  tip.name = 'ph_strip_tip';
  tip.position.set(-PH_STRIP_LENGTH_M / 2 + 0.0075, 0.00015, 0);
  tip.castShadow = true;
  root.add(tip);

  // Vạch chia nhẹ ở giữa dải (chỗ nhỏ giọt khi dùng pipette).
  const mid = new THREE.Mesh(
    new THREE.BoxGeometry(0.0008, 0.0009, PH_STRIP_WIDTH_M),
    new THREE.MeshStandardMaterial({ color: 0xd9a406, roughness: 0.9 }),
  );
  mid.name = 'ph_strip_mid_mark';
  mid.position.set(0, 0.0001, 0);
  root.add(mid);

  return root;
}

/**
 * Loang màu đầu mẩu giấy sau khi đo (0,8 giây), rồi nhạt dần sang trắng
 * ngà nếu Br₂ còn dư (bắt đầu sau ~1 giây, nhạt hết trong ~2 giây nữa).
 * Trả về true khi còn đang chuyển màu (để render loop vẽ thêm khung).
 */
export function stepPhPaperStripAnimation(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  nowSec: number,
): boolean {
  const tip = instanceRoot.getObjectByName('ph_strip_tip') as THREE.Mesh | undefined;
  if (!tip) return false;
  // Đợt sửa 2026-12-04 việc 5: đầu giấy là MeshBasicMaterial (không chịu
  // ánh sáng) — chỉ đổi .color, giữ nguyên độ sáng chuẩn của bảng màu.
  const mat = tip.material as THREE.MeshBasicMaterial;
  const st = instance.instanceState;
  if (st.phStripState !== 'measured' || !st.phMeasuredColorHex) {
    if (mat.color.getHex() !== PH_STRIP_YELLOW) {
      mat.color.setHex(PH_STRIP_YELLOW);
    }
    return false;
  }
  const startSec = typeof st.phMeasuredAtSec === 'number' ? st.phMeasuredAtSec : nowSec;
  const elapsed = Math.max(0, nowSec - startSec);
  const targetHex = st.phMeasuredColorHex;
  if (elapsed < 0.8) {
    // Loang màu mượt trong 0,8 giây (ease-out).
    const t = 1 - Math.pow(1 - elapsed / 0.8, 2);
    mat.color.set(lerpHex(PH_STRIP_YELLOW_HEX, targetHex, t));
    return true;
  }
  if (st.phBleaching && elapsed >= 1.0) {
    // Br₂ tẩy màu: nhạt dần sang trắng ngà trong 2 giây.
    const t2 = Math.min(1, (elapsed - 1.0) / 2.0);
    mat.color.set(lerpHex(targetHex, PH_BLEACHED_HEX, t2));
    return t2 < 1;
  }
  mat.color.set(targetHex);
  return false;
}

/** Đặt lại màu đầu mẩu giấy về vàng tươi (khi xé mẩu mới / reset). */
export function resetPhPaperStripColor(instanceRoot: THREE.Object3D): void {
  const tip = instanceRoot.getObjectByName('ph_strip_tip') as THREE.Mesh | undefined;
  if (!tip) return;
  (tip.material as THREE.MeshBasicMaterial).color.setHex(PH_STRIP_YELLOW);
}

/* ------------------------------------------------------------------ */
/* Tư thế nhúng mẩu giấy vào dung dịch (đợt sửa 2026-12-04, việc 4)   */
/* ------------------------------------------------------------------ */

/** Đầu mẩu giấy ngập dưới mặt chất lỏng bao nhiêu (m). */
export const PH_STRIP_DIP_DEPTH_M = 0.008;

export interface PhStripDipPoseInput {
  /** Đường kính miệng bình (m) — chỗ hẹp nhất mà dải giấy phải lọt qua. */
  mouthDiameterM: number;
  /** Cao độ mặt chất lỏng (m, trục Y tuyệt đối trong hệ tọa độ bàn). */
  liquidSurfaceYM: number;
  /** Cao độ đáy trong của bình (m, trục Y tuyệt đối). */
  vesselBottomYM: number;
}

export interface PhStripDipPose {
  /** Cao độ tâm dải giấy (m, trục Y tuyệt đối). */
  centerYM: number;
  /** Góc nghiêng quanh trục Z (rad) — đầu −X chúc xuống vào dung dịch. */
  tiltRadZ: number;
  /** Cao độ đầu giấy (m) — luôn < liquidSurfaceYM (đầu ngập dưới mặt lỏng). */
  tipYM: number;
}

/**
 * Tính tư thế nhúng mẩu giấy pH (dài 5 cm, đầu nhúng ở đầu −X) vào trong
 * dung dịch: đầu giấy ngập dưới mặt chất lỏng, dải nghiêng vừa đủ để bề
 * ngang chiếm lọt miệng bình, đầu không chạm đáy bình. Hàm thuần — test
 * được trực tiếp không cần scene 3D.
 */
export function computePhStripDipPose(input: PhStripDipPoseInput): PhStripDipPose {
  const halfLen = PH_STRIP_LENGTH_M / 2;
  // Bề ngang chiếm của dải khi nghiêng phải lọt miệng bình (chừa 20%):
  // cos(tilt) = 0,8 · miệng / dài — miệng càng hẹp thì dải càng dựng đứng.
  const mouthD = Math.max(0.012, input.mouthDiameterM);
  const spanRatio = THREE.MathUtils.clamp(
    (0.8 * mouthD) / PH_STRIP_LENGTH_M,
    0.15,
    1,
  );
  const tiltRadZ = THREE.MathUtils.clamp(Math.acos(spanRatio), 0.17, 1.4);
  // Đầu giấy ngập 8 mm dưới mặt lỏng; dung dịch quá nông thì đầu chạm đáy
  // trong (vẫn ngập trong màng dung dịch), không bao giờ cao hơn mặt lỏng.
  const tipYM = THREE.MathUtils.clamp(
    input.liquidSurfaceYM - PH_STRIP_DIP_DEPTH_M,
    input.vesselBottomYM + 0.001,
    input.liquidSurfaceYM - 0.001,
  );
  const centerYM = tipYM + halfLen * Math.sin(tiltRadZ);
  return { centerYM, tiltRadZ, tipYM };
}
