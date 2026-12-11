/**
 * Litmus3D.ts — Mô hình 3D giấy quỳ tím của OpenLab 3D (đợt định lượng).
 *
 * Theo STOICHIOMETRY-SPEC.md mục 6, theo mẫu giấy chỉ thị pH vạn năng
 * (PhPaper3D.ts) nhưng đơn giản hơn: tập quỳ KHÔNG có bảng so màu nên
 * KHÔNG đóng/mở — tập là một xấp giấy quỳ (xanh #2563EB hoặc đỏ #DC2626)
 * giữ bằng dải băng giấy trắng; bấm vào xấp giấy để xé 1 mẩu.
 * Mẩu quỳ rời 5 × 0,8 cm, đầu nhúng đổi màu mượt trong 0,8 giây theo
 * cơ chế azolitmin (khoảng đổi màu pH 4,5–8,3, nội suy mượt); Br₂ dư
 * tẩy màu nhạt dần sang trắng ngà sau ~1 giây.
 */
import * as THREE from 'three';
import type { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  LITMUS_BLEACHED_HEX,
  LITMUS_BLUE_HEX,
  LITMUS_RED_HEX,
  lerpHexLitmus,
  type LitmusKind,
} from './hoa-chat/dinh-luong';

export const LITMUS_STRIP_COUNT = 6;
/** Màu xanh của quỳ xanh chưa dùng. */
export const LITMUS_BLUE = 0x2563eb;
/** Màu đỏ của quỳ đỏ chưa dùng. */
export const LITMUS_RED = 0xdc2626;

/** Kích thước tập quỳ (m): dài × rộng. */
export const LITMUS_BOOKLET_LENGTH_M = 0.07;
export const LITMUS_BOOKLET_WIDTH_M = 0.05;
/** Kích thước một mẩu quỳ (m): dài × rộng. */
export const LITMUS_STRIP_LENGTH_M = 0.05;
export const LITMUS_STRIP_WIDTH_M = 0.008;

/** Màu nền (hex số) của quỳ theo loại. */
export function litmusBaseColorHex(kind: LitmusKind): number {
  return kind === 'blue' ? LITMUS_BLUE : LITMUS_RED;
}

/** Màu nền (chuỗi hex) của quỳ theo loại. */
export function litmusBaseColorHexString(kind: LitmusKind): string {
  return kind === 'blue' ? LITMUS_BLUE_HEX : LITMUS_RED_HEX;
}

/* ------------------------------------------------------------------ */
/* Tập quỳ tím (booklet)                                               */
/* ------------------------------------------------------------------ */

const PAPER_WHITE_MAT = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9, metalness: 0 });
const litmusStripMat = (kind: LitmusKind): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    color: litmusBaseColorHex(kind),
    roughness: 0.9,
    metalness: 0,
  });

const _litmusLabelTexCache = new Map<LitmusKind, THREE.CanvasTexture>();

function getSharedLitmusLabelTexture(kind: LitmusKind): THREE.CanvasTexture {
  const cached = _litmusLabelTexCache.get(kind);
  if (cached) return cached;
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 64;
  const lctx = labelCanvas.getContext('2d');
  if (lctx) {
    lctx.fillStyle = '#FFFFFF';
    lctx.fillRect(0, 0, 256, 64);
    lctx.fillStyle = '#0F172A';
    lctx.font = 'bold 34px Arial, sans-serif';
    lctx.textAlign = 'center';
    lctx.fillText(kind === 'blue' ? 'QUỲ XANH' : 'QUỲ ĐỎ', 128, 44);
  }
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelTex.userData = { __sharedCache: true };
  _litmusLabelTexCache.set(kind, labelTex);
  return labelTex;
}

/**
 * Tập quỳ tím: đế bìa trắng 7 × 5 cm + xấp 6 mẩu quỳ màu (xanh hoặc đỏ)
 * đặt song song, giữ bằng dải băng giấy trắng ở giữa.
 * Các mesh mang userData để viewport nhận diện thao tác bấm:
 *  - `litmusStripTear` (xấp quỳ màu): bấm để xé 1 mẩu quỳ.
 */
export function buildLitmusBookletModel(kind: LitmusKind): THREE.Group {
  const root = new THREE.Group();
  root.name = `litmus-paper-booklet-${kind}`;

  const len = LITMUS_BOOKLET_LENGTH_M; // 0,07
  const width = LITMUS_BOOKLET_WIDTH_M; // 0,05

  // Đế bìa trắng.
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(len, 0.002, width),
    PAPER_WHITE_MAT(),
  );
  base.name = 'litmus_booklet_base';
  base.position.set(0, 0.001, 0);
  base.castShadow = false;
  base.receiveShadow = true;
  root.add(base);

  // Xấp quỳ: 6 dải song song, dài theo Z, xếp dọc X, có khe răng cưa.
  const stripLen = 0.046;
  const stripW = 0.0072;
  const stripGap = 0.0012;
  const stackW =
    LITMUS_STRIP_COUNT * stripW + (LITMUS_STRIP_COUNT - 1) * stripGap;
  const stackX0 = -stackW / 2 + stripW / 2;
  for (let i = 0; i < LITMUS_STRIP_COUNT; i++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(stripW, 0.0012, stripLen),
      litmusStripMat(kind),
    );
    strip.name = `litmus_booklet_strip_${i}`;
    strip.position.set(stackX0 + i * (stripW + stripGap), 0.0026, 0);
    strip.castShadow = false;
    strip.userData.litmusStripTear = true;
    strip.userData.litmusStripIndex = i;
    root.add(strip);
    // Đường răng cưa giữa các dải (vạch tối mảnh).
    if (i < LITMUS_STRIP_COUNT - 1) {
      const perf = new THREE.Mesh(
        new THREE.BoxGeometry(0.0006, 0.0013, stripLen),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 }),
      );
      perf.name = `litmus_booklet_perf_${i}`;
      perf.position.set(
        stackX0 + i * (stripW + stripGap) + stripW / 2 + stripGap / 2,
        0.0026,
        0,
      );
      root.add(perf);
    }
  }

  // Dải băng giấy trắng giữ xấp quỳ ở giữa (ngang qua các dải).
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.0016, width - 0.004),
    PAPER_WHITE_MAT(),
  );
  band.name = 'litmus_booklet_band';
  band.position.set(0, 0.003, 0);
  band.castShadow = false;
  root.add(band);

  // Nhãn nhỏ "QUỲ XANH" / "QUỲ ĐỎ" ở mép bìa (chữ canvas, dùng chung cache).
  const labelTex = getSharedLitmusLabelTexture(kind);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.024, 0.006),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.85 }),
  );
  label.name = 'litmus_booklet_label';
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, 0.0022, width / 2 - 0.008);
  root.add(label);

  return root;
}

/** Đồng bộ trạng thái tĩnh của tập quỳ (số mẩu quỳ còn lại). */
export function applyLitmusBookletState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const stripsLeft =
    instance.instanceState.litmusStripsLeft ?? LITMUS_STRIP_COUNT;
  for (let i = 0; i < LITMUS_STRIP_COUNT; i++) {
    const strip = instanceRoot.getObjectByName(`litmus_booklet_strip_${i}`);
    if (strip) strip.visible = i < stripsLeft;
  }
}

/* ------------------------------------------------------------------ */
/* Mẩu quỳ rời (sau khi xé)                                            */
/* ------------------------------------------------------------------ */

/**
 * Một mẩu quỳ rời: dải giấy 5 × 0,8 cm màu gốc (xanh hoặc đỏ), đầu nhúng
 * (−X) là mesh riêng để đổi màu mượt khi đo. Gốc ở giữa dải.
 */
export function buildLitmusStripModel(kind: LitmusKind): THREE.Group {
  const root = new THREE.Group();
  root.name = `litmus-paper-strip-${kind}`;

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(
      LITMUS_STRIP_LENGTH_M,
      0.0008,
      LITMUS_STRIP_WIDTH_M,
    ),
    new THREE.MeshStandardMaterial({
      color: litmusBaseColorHex(kind),
      roughness: 0.9,
      metalness: 0,
    }),
  );
  body.name = 'litmus_strip_body';
  body.castShadow = false;
  body.receiveShadow = true;
  root.add(body);

  // Đầu nhúng (1,5 cm ở đầu −X): mesh riêng để loang màu khi đo.
  const tip = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.001, LITMUS_STRIP_WIDTH_M),
    new THREE.MeshStandardMaterial({
      color: litmusBaseColorHex(kind),
      roughness: 0.9,
      metalness: 0,
    }),
  );
  tip.name = 'litmus_strip_tip';
  tip.position.set(-LITMUS_STRIP_LENGTH_M / 2 + 0.0075, 0.00015, 0);
  tip.castShadow = false;
  root.add(tip);

  // Vạch chia nhẹ ở giữa dải (chỗ nhỏ giọt khi dùng pipette).
  const mid = new THREE.Mesh(
    new THREE.BoxGeometry(0.0008, 0.0009, LITMUS_STRIP_WIDTH_M),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 }),
  );
  mid.name = 'litmus_strip_mid_mark';
  mid.position.set(0, 0.0001, 0);
  root.add(mid);

  return root;
}

/**
 * Loang màu đầu mẩu quỳ sau khi đo (0,8 giây), rồi nhạt dần sang trắng
 * ngà nếu Br₂ còn dư (bắt đầu sau ~1 giây, nhạt hết trong ~2 giây nữa).
 * Trả về true khi còn đang chuyển màu (để render loop vẽ thêm khung).
 */
export function stepLitmusStripAnimation(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  nowSec: number,
): boolean {
  const tip = instanceRoot.getObjectByName(
    'litmus_strip_tip',
  ) as THREE.Mesh | undefined;
  if (!tip) return false;
  const mat = tip.material as THREE.MeshStandardMaterial;
  const st = instance.instanceState;
  const kind: LitmusKind = st.litmusStripColor ?? 'blue';
  const baseHex = litmusBaseColorHexString(kind);
  if (st.litmusStripState !== 'measured' || !st.litmusMeasuredColorHex) {
    if (mat.color.getHex() !== litmusBaseColorHex(kind)) {
      mat.color.setHex(litmusBaseColorHex(kind));
    }
    return false;
  }
  const startSec =
    typeof st.litmusMeasuredAtSec === 'number' ? st.litmusMeasuredAtSec : nowSec;
  const elapsed = Math.max(0, nowSec - startSec);
  const targetHex = st.litmusMeasuredColorHex;
  if (elapsed < 0.8) {
    // Loang màu mượt trong 0,8 giây (ease-out).
    const t = 1 - Math.pow(1 - elapsed / 0.8, 2);
    mat.color.set(lerpHexLitmus(baseHex, targetHex, t));
    return true;
  }
  if (st.litmusBleaching && elapsed >= 1.0) {
    // Br₂ tẩy màu: nhạt dần sang trắng ngà trong 2 giây.
    const t2 = Math.min(1, (elapsed - 1.0) / 2.0);
    mat.color.set(lerpHexLitmus(targetHex, LITMUS_BLEACHED_HEX, t2));
    return t2 < 1;
  }
  mat.color.set(targetHex);
  return false;
}

/** Đặt lại màu đầu mẩu quỳ về màu gốc (khi xé mẩu mới / reset). */
export function resetLitmusStripColor(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const tip = instanceRoot.getObjectByName(
    'litmus_strip_tip',
  ) as THREE.Mesh | undefined;
  if (!tip) return;
  const kind: LitmusKind = instance.instanceState.litmusStripColor ?? 'blue';
  (tip.material as THREE.MeshStandardMaterial).color.setHex(
    litmusBaseColorHex(kind),
  );
}
