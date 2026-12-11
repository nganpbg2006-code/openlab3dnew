/**
 * PO2-3D.ts — Mô hình 3D thí nghiệm Đốt phosphor đỏ trong khí oxi (R18):
 * 4P + 5O₂ → 2P₂O₅ (SGK Hóa 8 Bài 24; video TikTok @thinghiemne
 * 7218026921932655899).
 *
 * Bám sát ảnh thật lọ P đỏ Johnson Fine Chemicals:
 *  - Thân lọ nhựa HDPE trắng bo vai, cổ rộng có ren, nắp vặn đỏ bóng cao.
 *  - Nhãn quấn quanh thân: nền trắng, khung & dải xanh dương "Laboratory Reagent",
 *    "PHOSPHORUS RED for Synthesis", "P — A.W. 30.97", dải cảnh báo cam
 *    (ký hiệu X + ngọn lửa đen), logo "Johnson FINE CHEMICALS" + bình nón sọc
 *    xanh, cột thông tin CAS / Net Content 25 g ở hai bên.
 *  - Khi mở nắp thấy lớp bột & hạt mịn màu đỏ thẩm nâu vón tơi tự nhiên.
 *
 * Trên màn hình KHÔNG có bàn tay — học sinh thao tác bằng con trỏ chuột.
 */
import * as THREE from 'three';
import type { AlO2State } from './nhom-oxy/dong-co';
import {
  O2_STOPPER_CLOSED_POS,
  O2_STOPPER_OPEN_POS,
} from './nhom-oxy-3d';
import {
  P_JAR_MASS_G,
  P_O2_REACTION,
  pO2EffectScale,
  type PO2State,
} from './photpho-oxy/dong-co';

function tagRuntime(group: THREE.Group, kind: string): void {
  group.userData.__pO2Runtime = { kind };
}

const _dummy = new THREE.Object3D();

/* ------------------------------------------------------------------ */
/* Vật liệu dùng chung                                                 */
/* ------------------------------------------------------------------ */

const whitePlasticMat = new THREE.MeshPhysicalMaterial({
  color: 0xf4f7fa,
  roughness: 0.42,
  metalness: 0.0,
  clearcoat: 0.14,
  clearcoatRoughness: 0.42,
});

const redCapCrownMat = new THREE.MeshPhysicalMaterial({
  color: 0xd91424,
  roughness: 0.18,
  metalness: 0.04,
  clearcoat: 0.78,
  clearcoatRoughness: 0.14,
});

const redCapGripMat = new THREE.MeshPhysicalMaterial({
  color: 0xb9101f,
  roughness: 0.58,
  metalness: 0.02,
  clearcoat: 0.12,
  clearcoatRoughness: 0.55,
});

const redCapInnerMat = new THREE.MeshStandardMaterial({
  color: 0x7f111c,
  roughness: 0.52,
  metalness: 0.0,
});

function createRedPhosphorusPowderTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');
  if (!cCtx) throw new Error('Không tạo được context 2D cho bột P đỏ');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  if (!bCtx) throw new Error('Không tạo được context 2D bump bột P đỏ');

  // Nền đỏ tía thẩm tự nhiên khớp ảnh mẫu thật (đỏ mận/burgundy mịn, không có mảng trắng)
  cCtx.fillStyle = '#561926';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(122,122,122)';
  bCtx.fillRect(0, 0, size, size);

  // Vẽ hàng nghìn hạt bột mịn & vón nhỏ tạo độ xốp thực tế (deterministic PRNG)
  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 8200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.65 + rand() * 1.95;
    const tone = rand();
    const red = Math.floor(62 + tone * 58);
    const green = Math.floor(16 + tone * 26);
    const blue = Math.floor(24 + tone * 34);
    cCtx.fillStyle = `rgb(${red},${green},${blue})`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bv = Math.floor(55 + tone * 170);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, Math.max(1, r * 1.15), Math.max(1, r * 1.15));
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.5, 2.5);
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.5, 2.5);
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

/* ------------------------------------------------------------------ */
/* Nhãn lọ P đỏ (CanvasTexture quấn quanh thân — khớp ảnh mẫu 1)      */
/* ------------------------------------------------------------------ */

function drawFlameHazardIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#111827';
  // Đường đế dưới ngọn lửa
  ctx.fillRect(-19, 20, 38, 3.5);
  // Ngọn lửa chính
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.bezierCurveTo(10, -13, 18, -3, 14, 11);
  ctx.bezierCurveTo(12, 16, 6, 18, 0, 18);
  ctx.bezierCurveTo(-7, 18, -13, 15, -14, 9);
  ctx.bezierCurveTo(-16, -2, -8, -12, 0, -24);
  ctx.fill();
  // Tia lửa phụ bên trái & phải
  ctx.beginPath();
  ctx.moveTo(-13, 8);
  ctx.bezierCurveTo(-19, 2, -18, -7, -11, -12);
  ctx.bezierCurveTo(-12, -4, -10, 2, -8, 8);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, 8);
  ctx.bezierCurveTo(18, 2, 19, -6, 13, -12);
  ctx.bezierCurveTo(12, -4, 10, 2, 7, 8);
  ctx.fill();
  // Lõi khoét sáng nhỏ giữa ngọn lửa
  ctx.fillStyle = '#e97316';
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.bezierCurveTo(5, 3, 5, 11, 0, 14);
  ctx.bezierCurveTo(-5, 11, -5, 3, 0, -4);
  ctx.fill();
  ctx.restore();
}

function drawCrossHazardIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size = 17,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#111827';
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-size, -5, size * 2, 10);
  ctx.fillRect(-5, -size, 10, size * 2);
  ctx.restore();
}

function drawJohnsonFlaskLogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const blue = '#007cc3';
  ctx.save();
  // Chữ "Johnson" kiểu cách điệu đậm nét + "FINE CHEMICALS" bên dưới
  ctx.fillStyle = blue;
  ctx.textAlign = 'left';
  ctx.font = 'italic bold 36px Georgia, "Times New Roman", serif';
  ctx.fillText('Johnson', x, y + h * 0.52);

  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText('FINE CHEMICALS', x + 22, y + h * 0.8);

  // Vòng tròn nhỏ ®
  ctx.strokeStyle = blue;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x + 150, y + h * 0.24, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 8px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TM', x + 150, y + h * 0.27);

  // Biểu tượng bình nón sọc ngang xanh dương bên phải logo
  const fx = x + w - 42;
  const fy = y + 6;
  ctx.fillStyle = blue;
  // Sọc nền sau bình nón
  for (let row = 0; row < 5; row++) {
    const sy = fy + 18 + row * 6;
    ctx.fillRect(fx - 26, sy, 52, 2.5);
  }
  // Thân bình tam giác trắng viền xanh
  ctx.beginPath();
  ctx.moveTo(fx - 5, fy);
  ctx.lineTo(fx + 5, fy);
  ctx.lineTo(fx + 5, fy + 14);
  ctx.lineTo(fx + 20, fy + 44);
  ctx.lineTo(fx - 20, fy + 44);
  ctx.lineTo(fx - 5, fy + 14);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = blue;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Phần chất lỏng xanh ở đáy bình
  ctx.beginPath();
  ctx.moveTo(fx - 13, fy + 30);
  ctx.lineTo(fx + 13, fy + 30);
  ctx.lineTo(fx + 18, fy + 42);
  ctx.lineTo(fx - 18, fy + 42);
  ctx.closePath();
  ctx.fillStyle = blue;
  ctx.fill();
  ctx.restore();
}

/**
 * Nhãn quấn quanh thân lọ P đỏ Johnson Fine Chemicals (1024×512):
 *  - u = 0.5 (x = 512, chính diện +Z): "Laboratory Reagent", "PHOSPHORUS RED",
 *    "for Synthesis", "P  A.W. 30.97", dải cảnh báo cam (X + ngọn lửa đen),
 *    logo "Johnson FINE CHEMICALS" + bình nón xanh.
 *  - Hai bên (trái & phải): cột thông tin CAS No. 7723-14-0, Product No.,
 *    Batch No., Net Content 25 g, chỉ dẫn bảo quản.
 */
export function createRedPhosphorusLabelTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được context 2D cho nhãn lọ P đỏ');

  const blue = '#007cc3';
  const ink = '#111827';
  const muted = '#334155';

  // Nền trắng sạch toàn nhãn
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Dải xanh dương trên đầu (quấn quanh giống ảnh thật)
  ctx.fillStyle = blue;
  ctx.fillRect(0, 16, width, 68);
  // Dải viền xanh dương mảnh dưới đáy
  ctx.fillRect(0, height - 26, width, 12);

  // Hai đường kẻ dọc xanh chia 3 vùng: trái | chính diện (296..728) | phải
  const fx0 = 292;
  const fx1 = 732;
  const fCenter = (fx0 + fx1) * 0.5;
  ctx.strokeStyle = blue;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fx0, 84);
  ctx.lineTo(fx0, height - 26);
  ctx.moveTo(fx1, 84);
  ctx.lineTo(fx1, height - 26);
  ctx.stroke();

  // Tiêu đề dải xanh trên mặt trước
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Laboratory Reagent', fCenter, 62);

  // Tên hóa chất chính diện
  ctx.fillStyle = ink;
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.fillText('PHOSPHORUS RED', fCenter, 142);

  ctx.fillStyle = muted;
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('for Synthesis', fCenter, 178);

  // Ký hiệu nguyên tố & nguyên tử khối
  ctx.fillStyle = ink;
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('P', fx0 + 26, 224);
  ctx.textAlign = 'right';
  ctx.fillText('A.W. 30.97', fx1 - 26, 224);

  // Dải cảnh báo màu cam (#e97316) với X + ngọn lửa đen
  const hazX = fx0 + 24;
  const hazY = 238;
  const hazW = fx1 - fx0 - 48;
  const hazH = 112;
  ctx.fillStyle = '#e97316';
  ctx.fillRect(hazX, hazY, hazW, hazH);

  drawCrossHazardIcon(ctx, hazX + hazW * 0.27, hazY + 46, 17);
  drawFlameHazardIcon(ctx, hazX + hazW * 0.73, hazY + 46, 1.0);

  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillText('TOXIC', hazX + hazW * 0.27, hazY + 95);
  ctx.fillText('FLAMMABLE', hazX + hazW * 0.73, hazY + 95);

  // Logo Johnson FINE CHEMICALS + bình nón
  drawJohnsonFlaskLogo(ctx, fx0 + 38, 368, fx1 - fx0 - 76, 98);

  // --- CỘT PHẢI (nhìn thấy khi hơi xoay phải như ảnh 1) ---
  const rx = fx1 + 26;
  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('CAS No.', rx, 134);
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText('7723-14-0', rx + 132, 134);

  ctx.fillStyle = ink;
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('Product No.', rx, 180);
  ctx.fillStyle = muted;
  ctx.fillText('JFC-PR025', rx + 132, 180);

  ctx.fillStyle = ink;
  ctx.fillText('Batch No.', rx, 224);
  ctx.fillStyle = muted;
  ctx.fillText('261204', rx + 132, 224);

  ctx.fillStyle = ink;
  ctx.fillText('Net Content', rx, 268);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('25 g', rx + 132, 268);

  ctx.fillStyle = ink;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('IMPORTANT:', rx, 344);
  ctx.fillStyle = muted;
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText('Keep container tightly closed.', rx, 370);
  ctx.fillText('Store in a cool, dry place.', rx, 392);
  ctx.fillText('Keep away from ignition sources.', rx, 414);

  // --- CỘT TRÁI (nhìn thấy ở cạnh trái / mặt sau) ---
  const lx = 34;
  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('FLAMMABLE SOLID', lx, 134);
  ctx.fillStyle = muted;
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('UN 1338 · Class 4.1', lx, 168);
  ctx.fillText('Assay (P): ≥ 99.0%', lx, 206);
  ctx.fillText('Molar Mass: 30.97 g/mol', lx, 236);
  ctx.fillText('Avoid friction, shock & heat.', lx, 274);
  ctx.fillText('Use stainless spoon only.', lx, 304);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('DANGER — FLAMMABLE', lx, 386);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Lọ bột phosphor đỏ (thân Lathe rỗng cổ + hạt mịn 3D + nắp vặn đỏ)  */
/* ------------------------------------------------------------------ */

interface PO2BottleRuntime {
  capGroup: THREE.Object3D;
  powderGroup: THREE.Object3D;
  capClosedPos: THREE.Vector3;
  capOpenPos: THREE.Vector3;
  openProgress: number;
  targetOpen: number;
  powderBaseY: number;
}

function createRedPhosphorusPowderBed(
  innerRadius: number,
  baseY: number,
  moundHeight: number,
  textures: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture },
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'p_powder_surface';

  const { map, bumpMap } = textures;
  const powderMat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.0028,
    roughness: 0.96,
    metalness: 0.0,
  });

  // Gò bột P đỏ thẩm mịn đầy khít cổ lọ — không để lộ khe trắng quanh thành trong
  const rFill = innerRadius + 0.0012;
  const pts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = t * rFill;
    const ridge = Math.pow(1 - t, 1.35) * 0.72 + Math.pow(1 - t * t, 1.2) * 0.28;
    const y = baseY + ridge * moundHeight;
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(rFill, baseY - 0.022));
  pts.push(new THREE.Vector2(0, baseY - 0.022));

  const moundGeo = new THREE.LatheGeometry(pts, 40);
  const posAttr = moundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    if (vy >= baseY - 0.001 && Math.hypot(vx, vz) > 0.0015) {
      const wobble =
        Math.sin(vx * 360 + vz * 290) * 0.0011 +
        Math.cos(vz * 410 - vx * 230) * 0.0009;
      posAttr.setY(i, vy + wobble);
    }
  }
  moundGeo.computeVertexNormals();

  const mound = new THREE.Mesh(moundGeo, powderMat);
  mound.receiveShadow = true;
  mound.castShadow = true;
  group.add(mound);

  // ~260 hạt & vón mịn đỏ tía thẩm trên bề mặt (nền vật liệu tối, tuyệt đối không có hạt trắng)
  const granuleGeo = new THREE.DodecahedronGeometry(0.00125, 0);
  const granuleMat = new THREE.MeshStandardMaterial({
    color: 0x6b2231,
    roughness: 0.96,
    metalness: 0.0,
    bumpMap,
    bumpScale: 0.0018,
  });
  const count = 260;
  const granules = new THREE.InstancedMesh(granuleGeo, granuleMat, count);
  const tint = new THREE.Color();

  let seed = 91823;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const t = Math.sqrt(rand()) * 0.94;
    const rad = t * (rFill - 0.0006);
    const ridge = Math.pow(1 - t, 1.35) * 0.72 + Math.pow(1 - t * t, 1.2) * 0.28;
    const y = baseY + ridge * moundHeight + 0.00035;
    _dummy.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
    _dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    const isClump = i % 8 === 0;
    const s = isClump ? 1.1 + rand() * 0.9 : 0.4 + rand() * 0.7;
    _dummy.scale.set(s * (0.85 + rand() * 0.35), s * 0.65, s * (0.85 + rand() * 0.35));
    _dummy.updateMatrix();
    granules.setMatrixAt(i, _dummy.matrix);

    const shade = 0.74 + rand() * 0.44;
    tint.setRGB(shade, shade * 0.92, shade * 0.95);
    granules.setColorAt(i, tint);
  }
  granules.instanceMatrix.needsUpdate = true;
  if (granules.instanceColor) granules.instanceColor.needsUpdate = true;
  granules.computeBoundingSphere();
  granules.castShadow = true;
  granules.receiveShadow = true;
  group.add(granules);

  return group;
}

/**
 * Lọ P đỏ Johnson Fine Chemicals: lọ nhựa trắng HDPE Ø 7 cm, cao ~13,8 cm,
 * nắp vặn đỏ có gờ chống trượt sắc nét (nhấp để mở/đóng mượt mà sang cạnh bàn),
 * nhãn trắng xanh dương quấn quanh thân, bên trong đầy lớp bột hạt mịn đỏ thẩm không hở nền trắng.
 */
export function buildRedPhosphorusBottleModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'red-phosphorus-bottle';
  tagRuntime(root, 'red-phosphorus-bottle');

  // Thân lọ HDPE trắng đục rỗng cổ (LatheGeometry bám sát dáng ảnh mẫu 1)
  const r = 0.0355;
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(r - 0.004, 0),
    new THREE.Vector2(r, 0.005),
    new THREE.Vector2(r, 0.083),
    new THREE.Vector2(r + 0.0012, 0.085), // gờ vai dưới cổ
    new THREE.Vector2(r, 0.088),
    new THREE.Vector2(0.031, 0.096), // vai bo cong lên cổ
    new THREE.Vector2(0.0255, 0.104),
    new THREE.Vector2(0.025, 0.121),
    new THREE.Vector2(0.0265, 0.1225), // mép miệng lọ ngoài
    new THREE.Vector2(0.0265, 0.1245),
    new THREE.Vector2(0.0222, 0.1245),
    new THREE.Vector2(0.0216, 0.088), // thành trong cổ lọ
    new THREE.Vector2(0, 0.088),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), whitePlasticMat);
  body.name = 'p_bottle_body';
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Vòng ren cổ lọ
  for (let t = 0; t < 2; t++) {
    const thread = new THREE.Mesh(
      new THREE.TorusGeometry(0.0254, 0.0009, 8, 36),
      whitePlasticMat,
    );
    thread.rotation.x = Math.PI / 2;
    thread.position.y = 0.111 + t * 0.0055;
    root.add(thread);
  }

  const powderTextures = createRedPhosphorusPowderTextures();

  // Lớp lót bột P đỏ bám kín toàn bộ thành trong & đáy cổ lọ -> mở nắp chỉ thấy đỏ, tuyệt đối không lộ mảng trắng
  const innerStainMat = new THREE.MeshStandardMaterial({
    map: powderTextures.map,
    bumpMap: powderTextures.bumpMap,
    bumpScale: 0.002,
    color: 0xd4b6bc,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const innerSleevePts = [
    new THREE.Vector2(0, 0.089),
    new THREE.Vector2(0.0213, 0.089),
    new THREE.Vector2(0.0217, 0.1243),
    new THREE.Vector2(0.0225, 0.1246),
  ];
  const innerSleeve = new THREE.Mesh(
    new THREE.LatheGeometry(innerSleevePts, 44),
    innerStainMat,
  );
  innerSleeve.name = 'p_inner_red_lining';
  innerSleeve.receiveShadow = true;
  root.add(innerSleeve);

  // Lớp bột & hạt mịn phosphor đỏ thẩm đầy đặn ngay sát miệng lọ (ẩn khi đóng nắp)
  const powderBaseY = 0.111;
  const powderGroup = createRedPhosphorusPowderBed(0.021, powderBaseY, 0.013, powderTextures);
  powderGroup.visible = false;
  root.add(powderGroup);

  // Nắp vặn nhựa đỏ cao cấp với vành đỉnh vát cạnh & cụm gân chống trượt sắc nét
  const capGroup = new THREE.Group();
  capGroup.name = 'p_cap';
  const capRadius = 0.0282;
  const capHeight = 0.033;

  // Vỏ chính phần đỉnh bo vát + gờ chân đế chống bung
  const capPts = [
    new THREE.Vector2(0, 0.0314), // lòng chảo lõm nhẹ trên đỉnh nắp
    new THREE.Vector2(0.0215, 0.0314),
    new THREE.Vector2(0.0226, 0.033), // vành nổi trên mặt nắp
    new THREE.Vector2(0.0248, 0.033),
    new THREE.Vector2(capRadius, 0.0286), // vai nắp vát tròn
    new THREE.Vector2(capRadius, 0.0246),
    new THREE.Vector2(0.0266, 0.024), // rãnh cắt chuyển sang vòng chống trượt
    new THREE.Vector2(0.0266, 0.0052),
    new THREE.Vector2(capRadius + 0.0005, 0.0044), // gờ vành dưới
    new THREE.Vector2(capRadius + 0.0005, 0.0008),
    new THREE.Vector2(capRadius - 0.0005, 0),
    new THREE.Vector2(capRadius - 0.0032, 0),
    new THREE.Vector2(capRadius - 0.0032, 0.0278),
    new THREE.Vector2(0, 0.0278),
  ];
  const capMesh = new THREE.Mesh(new THREE.LatheGeometry(capPts, 24), redCapCrownMat);
  capMesh.castShadow = true;
  capMesh.receiveShadow = true;
  capGroup.add(capMesh);

  // Lõi trong nắp màu đỏ sẫm + 2 vòng ren vặn (không lộ màu trắng khi nắp mở đặt trên bàn)
  const capInnerCavity = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0245, 0.0245, 0.0272, 24, 1, true),
    redCapInnerMat,
  );
  capInnerCavity.position.y = 0.0138;
  capGroup.add(capInnerCavity);
  const capInnerCeiling = new THREE.Mesh(
    new THREE.CircleGeometry(0.0246, 24),
    redCapInnerMat,
  );
  capInnerCeiling.rotation.x = Math.PI / 2;
  capInnerCeiling.position.y = 0.0274;
  capGroup.add(capInnerCeiling);
  for (let t = 0; t < 2; t++) {
    const innerThread = new THREE.Mesh(
      new THREE.TorusGeometry(0.0241, 0.0008, 6, 20),
      redCapInnerMat,
    );
    innerThread.rotation.x = Math.PI / 2;
    innerThread.position.y = 0.008 + t * 0.007;
    capGroup.add(innerThread);
  }

  // Đĩa đệm mặt đỉnh lì nhẹ tạo tương phản vật liệu với vành bóng
  const topMedallion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0192, 0.0192, 0.0007, 24),
    redCapGripMat,
  );
  topMedallion.position.y = 0.0315;
  topMedallion.receiveShadow = true;
  capGroup.add(topMedallion);

  // Dải nền chống trượt lì (roughness cao hơn vỏ bóng để nổi khối răng khía)
  const gripCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0271, 0.0271, 0.0188, 24, 1, true),
    redCapGripMat,
  );
  gripCore.position.y = 0.0146;
  gripCore.castShadow = true;
  gripCore.receiveShadow = true;
  capGroup.add(gripCore);

  // 2 vòng gờ viền sắc nét ôm trên và dưới dải chống trượt
  for (const ringY of [0.0051, 0.0242]) {
    const retainerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.0275, 0.00065, 6, 24),
      redCapCrownMat,
    );
    retainerRing.rotation.x = Math.PI / 2;
    retainerRing.position.y = ringY;
    capGroup.add(retainerRing);
  }

  // 44 gân chống trượt dạng trụ bo tròn hai đầu (CapsuleGeometry) xếp đều sát nhau chuẩn nắp PTN
  const ribCount = 44;
  const ribGeo = new THREE.CapsuleGeometry(0.00105, 0.0156, 3, 6);
  const ribs = new THREE.InstancedMesh(ribGeo, redCapGripMat, ribCount);
  ribs.castShadow = false;
  ribs.receiveShadow = true;
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    _dummy.position.set(
      Math.cos(a) * 0.0274,
      0.0146,
      Math.sin(a) * 0.0274,
    );
    _dummy.rotation.set(0, -a, 0);
    _dummy.scale.set(1.05, 1, 0.88);
    _dummy.updateMatrix();
    ribs.setMatrixAt(i, _dummy.matrix);
  }
  ribs.instanceMatrix.needsUpdate = true;
  ribs.computeBoundingSphere();
  capGroup.add(ribs);

  // Hitbox vô hình hơi rộng hơn giúp nhấp vào nắp cực dễ
  const capHit = new THREE.Mesh(
    new THREE.CylinderGeometry(capRadius * 1.18, capRadius * 1.18, capHeight * 1.3, 16),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  capHit.position.y = capHeight * 0.55;
  capGroup.add(capHit);

  capGroup.traverse((child) => {
    child.userData.isPO2JarCap = true;
  });

  const capClosedPos = new THREE.Vector3(0, 0.106, 0);
  const capOpenPos = new THREE.Vector3(0.056, 0.0, 0.01);
  capGroup.position.copy(capClosedPos);
  root.add(capGroup);

  // Nhãn quấn quanh thân lọ (thetaStart = -Math.PI → u = 0.5 chính diện hướng +Z)
  const labelTex = createRedPhosphorusLabelTexture();
  const labelGeo = new THREE.CylinderGeometry(
    r + 0.0004,
    r + 0.0004,
    0.068,
    48,
    1,
    true,
    -Math.PI,
    Math.PI * 2,
  );
  const label = new THREE.Mesh(
    labelGeo,
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.52,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  label.name = 'p_label';
  label.position.y = 0.045;
  label.renderOrder = 4;
  root.add(label);

  root.userData.__pO2BottleRuntime = {
    capGroup,
    powderGroup,
    capClosedPos,
    capOpenPos,
    openProgress: 0,
    targetOpen: 0,
    powderBaseY,
  } satisfies PO2BottleRuntime;

  return root;
}

/** Cập nhật tức thì lọ P đỏ theo trạng thái (dùng cho test & đồng bộ nhanh). */
export function updatePO2BottleVisuals(root: THREE.Group, jarOpen: boolean): void {
  const rt = root.userData.__pO2BottleRuntime as PO2BottleRuntime | undefined;
  if (rt) {
    rt.targetOpen = jarOpen ? 1 : 0;
    rt.openProgress = rt.targetOpen;
    if (jarOpen) {
      rt.capGroup.position.copy(rt.capOpenPos);
      rt.capGroup.rotation.set(0, Math.PI * 3.2, 0);
    } else {
      rt.capGroup.position.copy(rt.capClosedPos);
      rt.capGroup.rotation.set(0, 0, 0);
    }
    rt.powderGroup.visible = jarOpen;
    return;
  }
  const cap = root.getObjectByName('p_cap');
  if (cap) {
    cap.position.set(jarOpen ? 0.056 : 0, jarOpen ? 0 : 0.106, jarOpen ? 0.01 : 0);
    cap.rotation.set(0, jarOpen ? Math.PI * 3.2 : 0, 0);
  }
  const powder = root.getObjectByName('p_powder_surface');
  if (powder) powder.visible = jarOpen;
}

/**
 * Hoạt hình vặn mở & nhấc nắp đỏ đặt xuống mặt bàn cạnh lọ P đỏ,
 * đồng thời cập nhật độ cao lớp bột mịn theo khối lượng còn lại trong lọ.
 */
export function stepPO2BottleAnimation(
  root: THREE.Group,
  jarOpen: boolean,
  remainingG: number,
  dt: number,
): boolean {
  const rt = root.userData.__pO2BottleRuntime as PO2BottleRuntime | undefined;
  if (!rt) {
    updatePO2BottleVisuals(root, jarOpen);
    return false;
  }

  rt.targetOpen = jarOpen ? 1 : 0;
  let moving = false;
  const diff = Math.abs(rt.targetOpen - rt.openProgress);
  if (diff > 0.0015) {
    rt.openProgress = THREE.MathUtils.damp(rt.openProgress, rt.targetOpen, 7.2, dt);
    moving = true;
  } else if (rt.openProgress !== rt.targetOpen) {
    rt.openProgress = rt.targetOpen;
  }

  const p = rt.openProgress;
  if (p <= 0.45) {
    const t = p / 0.45;
    rt.capGroup.position.set(0, rt.capClosedPos.y + t * 0.028, 0);
    rt.capGroup.rotation.set(0, t * Math.PI * 3.2, 0);
  } else {
    const t = (p - 0.45) / 0.55;
    const smooth = t * t * (3 - 2 * t);
    const liftArc = Math.sin(smooth * Math.PI) * 0.036;
    rt.capGroup.position.set(
      THREE.MathUtils.lerp(0, rt.capOpenPos.x, smooth),
      THREE.MathUtils.lerp(rt.capClosedPos.y + 0.028, rt.capOpenPos.y, smooth) + liftArc,
      THREE.MathUtils.lerp(0, rt.capOpenPos.z, smooth),
    );
    rt.capGroup.rotation.set(0, Math.PI * 3.2, 0);
  }

  const frac = THREE.MathUtils.clamp(remainingG / Math.max(1, P_JAR_MASS_G), 0, 1);
  rt.powderGroup.visible = p > 0.18 && remainingG > 0.02;
  if (rt.powderGroup.visible) {
    rt.powderGroup.position.y = -(1 - frac) * 0.008;
  }

  return moving;
}

/* ------------------------------------------------------------------ */
/* Bình O₂ — visual riêng cho bài P (gộp với visual bài Al)            */
/* ------------------------------------------------------------------ */

export function updatePO2FlaskVisuals(
  root: THREE.Group,
  p: PO2State,
  al: AlO2State | null,
  _keckClampOn: boolean,
  standaloneCapOpen = false,
): void {
  const stopper = root.getObjectByName('o2_stopper');
  if (stopper) {
    const open = p.flaskOpen || al?.o2FlaskOpen === true || standaloneCapOpen;
    if (open) {
      stopper.position.copy(O2_STOPPER_OPEN_POS);
      stopper.rotation.z = -0.62;
    } else {
      stopper.position.copy(O2_STOPPER_CLOSED_POS);
      stopper.rotation.z = 0;
    }
  }
  const flash = root.getObjectByName('flask_flash');
  if (flash) {
    flash.visible = p.burning;
    const k = pO2EffectScale(p.flaskBurnMassG, p.dampPowder);
    flash.scale.set(k, k, k);
  }
  const smoke = root.getObjectByName('flask_smoke');
  if (smoke instanceof THREE.Mesh) {
    const alSmoke = al?.flaskBurning ? 0.25 + 0.45 * al.flaskBurnProgress : al?.flaskBurnDone ? 0.55 : 0;
    const pSmoke = p.burning ? 0.4 + 0.5 * p.burnProgress : p.smokeLevel > 0.02 ? 0.55 * p.smokeLevel + 0.2 : 0;
    const opacity = Math.max(alSmoke, pSmoke);
    smoke.visible = opacity > 0.02;
    const mat = smoke.material as THREE.MeshStandardMaterial;
    mat.opacity = opacity;
  }
  const p2o5 = root.getObjectByName('flask_p2o5');
  if (p2o5) {
    p2o5.visible = p.p2o5MassG > 0.001;
    const k = Math.max(0.4, Math.min(1.4, 0.4 + p.p2o5MassG * 0.8));
    p2o5.scale.set(k, 0.25 * k, k);
  }
  const solution = root.getObjectByName('flask_solution');
  if (solution) {
    solution.visible = p.dissolvedMl > 0;
    const k = Math.max(0.5, Math.min(1.6, 0.5 + p.dissolvedMl * 0.02));
    solution.scale.set(k, 1 + p.dissolvedMl * 0.02, k);
  }
}

/** Hiệu ứng động mỗi frame cho bình O₂ khi P đang cháy: chớp sáng
 *  trắng-vàng nhấp nháy mạnh + đèn point light chói lòa. */
export function stepPO2FlaskAnimation(
  root: THREE.Group,
  p: PO2State,
  al: AlO2State | null,
  keckClampOn: boolean,
  dtSec: number,
  tSec: number,
  standaloneCapOpen = false,
): boolean {
  updatePO2FlaskVisuals(root, p, al, keckClampOn, standaloneCapOpen);
  const flash = root.getObjectByName('flask_flash');
  if (flash?.visible) {
    const flicker = 1 + 0.25 * Math.sin(tSec * 31) + 0.15 * Math.sin(tSec * 53);
    const k = pO2EffectScale(p.flaskBurnMassG, p.dampPowder) * flicker;
    flash.scale.set(k, k, k);
    const light = flash.getObjectByName('flask_flash_light') as THREE.PointLight | undefined;
    if (light) light.intensity = 1.2 + 0.8 * Math.sin(tSec * 31);
  }
  return p.burning || p.smokeLevel > 0.005 || p.hotSec > 0;
}

/* ------------------------------------------------------------------ */
/* Muỗng đốt — bột P trên muỗng                                        */
/* ------------------------------------------------------------------ */

/**
 * Bột P đỏ nâu trên muỗng đốt: hiện khi muỗng có P và chưa đưa vào
 * bình (từ trạng thái bình O₂ hoặc trạng thái riêng trên muỗng);
 * sáng cam rực + nhấp nháy khi P đang cháy trong không khí.
 */
export function updateSpoonPhosphorusVisuals(
  obj: THREE.Object3D,
  p: PO2State,
  tSec: number,
  localSpoonMassG = 0,
): void {
  const piece = obj.getObjectByName('spoon_phosphorus') as THREE.Mesh | undefined;
  if (!piece) return;
  const activeMassG = Math.max(
    !p.spoonInFlask ? p.powderOnSpoonG : 0,
    localSpoonMassG,
  );
  const show = activeMassG > 0.001 && !p.spoonInFlask;
  piece.visible = show;
  if (!show) return;
  const k = Math.max(0.55, Math.min(1.55, 0.55 + Math.min(activeMassG, 2.0) * 1.4));
  piece.scale.set(k, 0.48 * k, k);
  const mat = piece.material as THREE.MeshStandardMaterial;
  if (p.spoonIgnited) {
    const flicker = 1 + 0.3 * Math.sin(tSec * 25);
    mat.emissive.setHex(0xff6a00);
    mat.emissiveIntensity = 1.8 * flicker;
  } else {
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
  }
}

/* ------------------------------------------------------------------ */
/* Kết quả thí nghiệm — dữ liệu cho thẻ Kết Quả Phản Ứng               */
/* ------------------------------------------------------------------ */

export interface PO2ResultCardData {
  equation: string;
  nameVi: string;
  pBurnedG: number;
  p2o5MassG: number;
  o2UsedMl: number;
  o2RemainingMl: number;
  heatKj: number;
  solutionPh: number | null;
  dissolvedMl: number;
  residueG: number;
  comparison: string;
}

export function buildPO2ResultCardData(state: PO2State): PO2ResultCardData | null {
  if (!state.finished && state.p2o5MassG <= 0.001) return null;
  return {
    equation: P_O2_REACTION.equation,
    nameVi: P_O2_REACTION.nameVi,
    pBurnedG: state.pBurnedG,
    p2o5MassG: state.p2o5MassG,
    o2UsedMl: 250 - state.o2RemainingMl,
    o2RemainingMl: state.o2RemainingMl,
    heatKj: state.pBurnedG * 24.27,
    solutionPh: state.solutionPh,
    dissolvedMl: state.dissolvedMl,
    residueG: state.residueG,
    comparison: P_O2_REACTION.comparison,
  };
}
