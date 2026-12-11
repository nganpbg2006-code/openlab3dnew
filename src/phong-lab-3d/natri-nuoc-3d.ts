/**
 * NaH2O3D.ts — Mô hình 3D thí nghiệm Natri tác dụng với nước
 * (2Na + 2H₂O → 2NaOH + H₂↑) của OpenLab 3D (Three.js, PBR).
 *
 * Bám sát 2 video tham khảo (THẦY TUẤN XIPO + @hoahocvacuocsong) + SGK:
 *  - Chậu thủy tinh lớn: bát thủy tinh borosilicate rộng, nông, đáy phẳng,
 *    Ø ~20–25 cm, chứa 500 mL nước; mẩu natri nổi, nóng chảy thành viên
 *    cầu bạc sáng bóng, chạy trên mặt nước theo đường ngoằn ngoèo, sủi bọt
 *    khí H₂; mẩu vừa/to bắt lửa cháy vàng cam; mẩu to khói trắng dày, nước
 *    đục trắng như sữa (quan sát trong video — dung dịch NaOH vốn trong).
 *  - Đĩa Petri: đĩa lớn Ø ~15 cm (~20 mL nước + phenolphthalein) + đĩa
 *    nhỏ Ø ~9 cm (đựng mẩu natri khô, đặt khối natri để cắt); vệt hồng
 *    phenolphthalein lan ra phía sau mẩu natri đang chạy rồi cả đĩa hồng
 *    đậm khi natri tan hết.
 *  - Lọ phenolphthalein Home Science Tools 30 mL: lọ trong suốt, nắp có
 *    ống nhỏ giọt, nhãn + dải cam FLAMMABLE.
 *
 * Hiệu ứng lửa/khói/nước đục theo 4 MỨC ĐỊNH TÍNH cố định theo cỡ mẩu
 * (nhỏ/vừa/to/rất to) — KHÔNG dùng effectScale (tỉ lệ tuyến tính).
 * Trạng thái thí nghiệm sống trên instance của ĐĨA PETRI; chậu đọc trạng
 * thái đó qua viewport (findNaH2ODish).
 */

import * as THREE from 'three';
import type { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  NA_H2O_BLOCK_LENGTH_MM,
  NA_H2O_BASIN_WATER_ML,
  NA_H2O_DISH_WATER_ML,
  visualLevelForMass,
  type NaH2OState,
  type NaH2OVisualLevel,
} from './natri-nuoc/dong-co';

/* ------------------------------------------------------------------ */
/* Vật liệu dùng chung                                                 */
/* ------------------------------------------------------------------ */

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xd6e8f0,
  metalness: 0,
  roughness: 0.08,
  transmission: 0,
  transparent: true,
  opacity: 0.30,
  clearcoat: 0.9,
  envMapIntensity: 1.35,
  side: THREE.FrontSide,
  depthWrite: false,
});

const waterMat = new THREE.MeshPhysicalMaterial({
  color: 0x7fb8d9,
  metalness: 0,
  roughness: 0.05,
  transmission: 0,
  transparent: true,
  opacity: 0.72,
  clearcoat: 0.9,
  envMapIntensity: 1.3,
  side: THREE.FrontSide,
  depthWrite: false,
});

const waterPinkMat = new THREE.MeshPhysicalMaterial({
  color: 0xe0218a,
  metalness: 0,
  roughness: 0.15,
  transparent: true,
  opacity: 0.55,
});

const waterMilkyMat = new THREE.MeshPhysicalMaterial({
  color: 0xf5f5f0,
  metalness: 0,
  roughness: 0.9,
  transparent: true,
  opacity: 0.4,
});

const sodiumDullMat = new THREE.MeshStandardMaterial({
  color: 0x8f9296,
  metalness: 0.55,
  roughness: 0.75,
});

const sodiumFreshMat = new THREE.MeshStandardMaterial({
  color: 0xe8ecef,
  metalness: 0.95,
  roughness: 0.12,
  envMapIntensity: 1.6,
});

const sodiumMoltenMat = new THREE.MeshStandardMaterial({
  color: 0xf2f4f6,
  metalness: 0.95,
  roughness: 0.08,
  envMapIntensity: 1.8,
  emissive: 0xffc46b,
  emissiveIntensity: 0.25,
});

const flameMat = new THREE.MeshBasicMaterial({
  color: 0xffa726,
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const flameCoreMat = new THREE.MeshBasicMaterial({
  color: 0xffe082,
  transparent: true,
  opacity: 0.95,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const smokeMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.35,
  depthWrite: false,
});

const pinkTrailMat = new THREE.MeshBasicMaterial({
  color: 0xe0218a,
  transparent: true,
  opacity: 0.5,
  depthWrite: false,
});

const ppLiquidMat = new THREE.MeshPhysicalMaterial({
  color: 0xf8f8f8,
  metalness: 0,
  roughness: 0.1,
  transmission: 0,
  transparent: true,
  opacity: 0.72,
  clearcoat: 0.85,
  envMapIntensity: 1.25,
  side: THREE.FrontSide,
  depthWrite: false,
});

const plasticWhiteMat = new THREE.MeshStandardMaterial({
  color: 0xf1f5f9,
  metalness: 0.05,
  roughness: 0.5,
});

function tagRuntime(group: THREE.Group, kind: string): void {
  group.userData.__naH2ORuntime = { kind };
}

/* ------------------------------------------------------------------ */
/* 1. Chậu thủy tinh lớn — bát borosilicate Ø 0,23 m, cao 0,09 m       */
/* ------------------------------------------------------------------ */

export function buildGlassBasinModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'glass-basin';
  tagRuntime(root, 'glass-basin');

  // Thân chậu: hình trụ rỗng đáy phẳng (thành thủy tinh trong).
  const wallGeo = new THREE.CylinderGeometry(0.115, 0.095, 0.085, 48, 1, true);
  const wall = new THREE.Mesh(wallGeo, glassMat);
  wall.name = 'basin_wall';
  wall.position.y = 0.0425;
  root.add(wall);
  const bottomGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.006, 48);
  const bottom = new THREE.Mesh(bottomGeo, glassMat);
  bottom.name = 'basin_bottom';
  bottom.position.y = 0.003;
  root.add(bottom);
  // Vành miệng chậu.
  const rimGeo = new THREE.TorusGeometry(0.115, 0.0035, 10, 48);
  const rim = new THREE.Mesh(rimGeo, glassMat);
  rim.name = 'basin_rim';
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.085;
  root.add(rim);

  // Mặt nước (500 mL, mực ~3–4 cm) — ẩn khi chưa đổ nước.
  const waterGeo = new THREE.CylinderGeometry(0.108, 0.1, 0.004, 48);
  const water = new THREE.Mesh(waterGeo, waterMat.clone());
  water.name = 'basin_water';
  water.position.y = 0.038;
  water.visible = false;
  root.add(water);
  // Lớp nước đục trắng như sữa (mẩu to — quan sát trong video).
  const milky = new THREE.Mesh(waterGeo, waterMilkyMat.clone());
  milky.name = 'basin_water_milky';
  milky.position.y = 0.0395;
  milky.visible = false;
  root.add(milky);
  // Lớp nước hồng (sau khi nhỏ phenolphthalein vào chậu — bước 6).
  const pink = new THREE.Mesh(waterGeo, waterPinkMat.clone());
  pink.name = 'basin_water_pink';
  pink.position.y = 0.039;
  pink.visible = false;
  root.add(pink);

  // Viên natri nóng chảy chạy trên mặt nước (hiện khi phản ứng trong chậu).
  const ballGeo = new THREE.SphereGeometry(0.008, 24, 18);
  const ball = new THREE.Mesh(ballGeo, sodiumMoltenMat);
  ball.name = 'sodium_ball';
  ball.position.y = 0.042;
  ball.visible = false;
  root.add(ball);

  // Ngọn lửa vàng cam (mẩu vừa/to) + lõi lửa vàng sáng.
  const flameGeo = new THREE.ConeGeometry(0.014, 0.045, 16);
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.name = 'flame';
  flame.position.y = 0.065;
  flame.visible = false;
  root.add(flame);
  const flameCoreGeo = new THREE.ConeGeometry(0.007, 0.028, 16);
  const flameCore = new THREE.Mesh(flameCoreGeo, flameCoreMat);
  flameCore.name = 'flame_core';
  flameCore.position.y = 0.058;
  flameCore.visible = false;
  root.add(flameCore);

  // Khói/hơi trắng: 3 cụm cầu mờ bốc lên (mẩu to).
  for (let i = 0; i < 3; i++) {
    const puffGeo = new THREE.SphereGeometry(0.02 + i * 0.006, 12, 10);
    const puff = new THREE.Mesh(puffGeo, smokeMat.clone());
    puff.name = `smoke_${i}`;
    puff.position.set(0.01 * i, 0.1 + i * 0.03, -0.01 * i);
    puff.visible = false;
    root.add(puff);
  }

  return root;
}

/* ------------------------------------------------------------------ */
/* 2. Đĩa Petri — đĩa lớn Ø 0,15 m + đĩa nhỏ Ø 0,09 m (cắt natri)      */
/* ------------------------------------------------------------------ */

export function buildPetriDishModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'petri-dish';
  tagRuntime(root, 'petri-dish');

  // Đĩa lớn: đáy nông + thành thấp + nắp đậy lỏng (lệch sang một bên).
  const dishGeo = new THREE.CylinderGeometry(0.075, 0.072, 0.018, 48, 1, true);
  const dish = new THREE.Mesh(dishGeo, glassMat);
  dish.name = 'dish_wall';
  dish.position.y = 0.009;
  root.add(dish);
  const dishBottomGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.003, 48);
  const dishBottom = new THREE.Mesh(dishBottomGeo, glassMat);
  dishBottom.name = 'dish_bottom';
  dishBottom.position.y = 0.0015;
  root.add(dishBottom);
  const lidGeo = new THREE.CylinderGeometry(0.078, 0.078, 0.004, 48);
  const lid = new THREE.Mesh(lidGeo, glassMat);
  lid.name = 'dish_lid';
  lid.position.set(0.02, 0.022, 0.01);
  lid.visible = false;
  root.add(lid);

  // Nước trong đĩa lớn (~20 mL, mực ~2 mm) — ẩn khi chưa thêm nước.
  const waterGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.002, 48);
  const water = new THREE.Mesh(waterGeo, waterMat.clone());
  water.name = 'dish_water';
  water.position.y = 0.004;
  water.visible = false;
  root.add(water);
  // Vệt hồng phenolphthalein lan theo mẩu natri đang chạy (đĩa tròn hồng
  // nở dần theo tiến trình phản ứng — hiện khi đã nhỏ phenolphthalein).
  const trailGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.0012, 48);
  const trail = new THREE.Mesh(trailGeo, pinkTrailMat.clone());
  trail.name = 'pink_trail';
  trail.position.y = 0.0052;
  trail.visible = false;
  trail.scale.set(0.01, 1, 0.01);
  root.add(trail);
  // Toàn bộ nước trong đĩa chuyển hồng đậm khi natri tan hết.
  const pink = new THREE.Mesh(waterGeo, waterPinkMat.clone());
  pink.name = 'dish_water_pink';
  pink.position.y = 0.0048;
  pink.visible = false;
  root.add(pink);

  // Viên natri nóng chảy chạy trên mặt nước trong đĩa (chế độ B).
  const ballGeo = new THREE.SphereGeometry(0.006, 24, 18);
  const ball = new THREE.Mesh(ballGeo, sodiumMoltenMat);
  ball.name = 'sodium_ball';
  ball.position.y = 0.007;
  ball.visible = false;
  root.add(ball);
  // Lửa nhỏ trong đĩa (chỉ khi mẩu ≥ 1 g ở chế độ B — hiếm, theo video 2
  // mẩu nhỏ không cháy; giữ lại cho mẩu to).
  const flameGeo = new THREE.ConeGeometry(0.01, 0.03, 16);
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.name = 'flame';
  flame.position.y = 0.022;
  flame.visible = false;
  root.add(flame);

  // Đĩa nhỏ Ø 9 cm đựng mẩu natri khô — đặt lệch sang phải đĩa lớn.
  const smallGroup = new THREE.Group();
  smallGroup.name = 'small_dish_group';
  smallGroup.position.set(0.13, 0, 0.02);
  const smallWallGeo = new THREE.CylinderGeometry(0.045, 0.043, 0.014, 40, 1, true);
  const smallWall = new THREE.Mesh(smallWallGeo, glassMat);
  smallWall.name = 'small_dish_wall';
  smallWall.position.y = 0.007;
  smallGroup.add(smallWall);
  const smallBottomGeo = new THREE.CylinderGeometry(0.043, 0.043, 0.003, 40);
  const smallBottom = new THREE.Mesh(smallBottomGeo, glassMat);
  smallBottom.name = 'small_dish_bottom';
  smallBottom.position.y = 0.0015;
  smallGroup.add(smallBottom);
  root.add(smallGroup);

  // Khối natri trên đĩa nhỏ (thỏi dài 40 mm, tiết diện 8 × 8 mm; mặt
  // ngoài xỉn do oxi hóa, mặt cắt mới trắng bạc) — ẩn khi chưa lấy ra.
  const blockGeo = new THREE.BoxGeometry(0.04, 0.008, 0.008);
  const block = new THREE.Mesh(blockGeo, sodiumDullMat);
  block.name = 'sodium_block';
  block.position.set(0.13, 0.006, 0.02);
  block.visible = false;
  root.add(block);
  // Mặt cắt mới trắng bạc ở đầu thỏi (hiện sau lần cắt đầu tiên).
  const cutFaceGeo = new THREE.PlaneGeometry(0.008, 0.008);
  const cutFace = new THREE.Mesh(cutFaceGeo, sodiumFreshMat);
  cutFace.name = 'sodium_cut_face';
  cutFace.rotation.y = -Math.PI / 2;
  cutFace.position.set(0.13 + 0.02, 0.006, 0.02);
  cutFace.visible = false;
  root.add(cutFace);
  // Vạch cắt (đường sáng ngang thỏi ở vị trí cắt cuối cùng).
  const cutLineGeo = new THREE.BoxGeometry(0.0008, 0.0084, 0.0084);
  const cutLine = new THREE.Mesh(
    cutLineGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  cutLine.name = 'sodium_cut_line';
  cutLine.position.set(0.13, 0.006, 0.02);
  cutLine.visible = false;
  root.add(cutLine);

  // Các mẩu natri đã cắt (tối đa 4 mẩu hiển thị) — hộp nhỏ bạc sáng,
  // kích thước theo khối lượng (căn bậc 3: 0,5 g ≈ 8 mm).
  for (let i = 0; i < 4; i++) {
    const pieceGeo = new THREE.BoxGeometry(0.008, 0.006, 0.008);
    const piece = new THREE.Mesh(pieceGeo, sodiumFreshMat);
    piece.name = `cut_piece_${i}`;
    piece.position.set(0.105 + i * 0.016, 0.005, 0.055);
    piece.visible = false;
    root.add(piece);
  }

  return root;
}

/* ------------------------------------------------------------------ */
/* 3. Lọ phenolphthalein Home Science Tools 30 mL (có ống nhỏ giọt)    */
/* ------------------------------------------------------------------ */

/**
 * Vẽ chữ căn giữa theo chiều ngang, tự thu nhỏ cỡ chữ khi vượt maxWidth
 * (cùng cách với drawChemTextCentered trong HoachatBottles3D.ts — nhãn
 * phenolphthalein không có công thức cần chỉ số dưới nên dùng bản đơn giản).
 * Chỉ thu 2 lần, không dùng vòng while để an toàn với shim DOM trong test.
 */
function drawPpLabelTextCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  baselineY: number,
  preferredFontSize: number,
  weight: string,
  fontFamily: string,
  color: string,
  maxWidth?: number,
): void {
  let fontSize = preferredFontSize;
  ctx.font = `${weight} ${fontSize}px ${fontFamily}`;
  if (maxWidth) {
    let measured = ctx.measureText(text).width;
    if (measured > maxWidth) {
      fontSize = Math.max(28, Math.floor(fontSize * (maxWidth / measured)));
      ctx.font = `${weight} ${fontSize}px ${fontFamily}`;
      measured = ctx.measureText(text).width;
      if (measured > maxWidth) {
        fontSize = Math.max(24, Math.floor(fontSize * (maxWidth / measured)));
      }
    }
  }
  ctx.font = `${weight} ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, centerX, baselineY);
}

/**
 * Nhãn trắng quấn quanh thân lọ phenolphthalein (2048×640, tỉ lệ ~3,2:1
 * khớp chu vi lọ Ø 4 cm / cao nhãn 4 cm), theo nhãn thật Home Science
 * Tools "Phenolphthalein Solution, 30 mL" (NA-H2O-SPEC.md mục 1c/2).
 * Mặt trước (giữa texture, u = 0,5 → hướng +Z sau khi xoay mesh π):
 * mã sản phẩm + tên + nồng độ + khoảng pH + cảnh báo. Hai mép texture
 * gặp nhau ở mặt sau lọ: số UN + khoảng pH đầy đủ.
 * Lưu ý: 15% dưới cùng của canvas (y 544–640) bị dải cam che khuất
 * (dải cao 8 mm chồng lên 6 mm dưới của nhãn 40 mm) nên không vẽ chữ ở đó.
 */
function createPhenolphthaleinLabelTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const fontSans = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  const inkBlack = '#000000';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Mặt trước.
  drawPpLabelTextCentered(ctx, 'UN-PHENOLS · 30 mL', 1024, 96, 46, '700', fontSans, '#475569');
  drawPpLabelTextCentered(ctx, 'Phenolphthalein', 1024, 252, 108, '800', fontSans, inkBlack, 700);
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(724, 292);
  ctx.lineTo(1324, 292);
  ctx.stroke();
  drawPpLabelTextCentered(ctx, '1% in isopropyl alcohol', 1024, 392, 54, '700', fontSans, inkBlack, 800);
  drawPpLabelTextCentered(ctx, 'pH indicator 8–10', 1024, 466, 54, '700', fontSans, inkBlack, 800);
  drawPpLabelTextCentered(ctx, 'WARNING! FLAMMABLE!', 1024, 530, 58, '800', fontSans, '#DC2626', 800);

  // Mặt sau — mép trái: số UN; mép phải: khoảng pH đầy đủ.
  drawPpLabelTextCentered(ctx, 'UN1219', 256, 340, 44, '700', fontSans, '#475569');
  drawPpLabelTextCentered(ctx, 'pH 8.2–10.0', 1792, 340, 44, '700', fontSans, '#475569');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Dải cam FLAMMABLE (2048×128, tỉ lệ ~16:1 khớp chu vi lọ / cao dải 8 mm).
 * Chữ FLAMMABLE trắng lặp 3 lần quanh dải (u = 1/6, 1/2, 5/6) để đọc được
 * từ nhiều góc; mặt trước ở giữa texture (u = 0,5).
 */
function createPhenolphthaleinBandTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const fontSans = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';

  ctx.fillStyle = '#EA580C';
  ctx.fillRect(0, 0, width, height);
  for (const cx of [width / 6, width / 2, (5 * width) / 6]) {
    drawPpLabelTextCentered(ctx, 'FLAMMABLE', cx, 88, 76, '800', fontSans, '#FFFFFF');
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function buildPhenolphthaleinBottleModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'phenolphthalein-bottle';
  tagRuntime(root, 'phenolphthalein-bottle');

  // Thân lọ nhựa trong suốt, cao 12 cm, Ø 4 cm.
  const bodyGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.09, 32);
  const body = new THREE.Mesh(bodyGeo, ppLiquidMat);
  body.name = 'pp_body';
  body.position.y = 0.045;
  root.add(body);
  // Dung dịch phenolphthalein 1% (không màu) trong lọ.
  const liquidGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.06, 32);
  const liquid = new THREE.Mesh(liquidGeo, ppLiquidMat.clone());
  liquid.name = 'pp_liquid';
  liquid.position.y = 0.032;
  root.add(liquid);
  // Nắp đen + ống nhỏ giọt cắm trong chai.
  const capGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.02, 24);
  const cap = new THREE.Mesh(capGeo, plasticWhiteMat);
  cap.name = 'pp_cap';
  cap.position.y = 0.1;
  // Đợt sửa 2026-12-04 việc 2: nhấp 1 lần vào nắp thì lọ mở ra (như mọi
  // lọ hóa chất khác) — trước đây nắp này không bấm được.
  cap.userData.chemCapHit = true;
  root.add(cap);
  const dropperGeo = new THREE.CylinderGeometry(0.003, 0.0015, 0.07, 12);
  const dropper = new THREE.Mesh(dropperGeo, glassMat);
  dropper.name = 'dropper';
  dropper.position.y = 0.06;
  root.add(dropper);
  // Nhãn trắng có chữ + dải cam FLAMMABLE (CanvasTexture quấn quanh thân lọ,
  // cùng cách vẽ với createChemicalLabelTexture / createNaohWrapLabelTexture
  // trong HoachatBottles3D.ts). Hình trụ đầy 360° có u = 0,5 ở mặt sau (-Z)
  // nên xoay mesh π để mặt trước của nhãn hướng +Z (hướng camera mặc định).
  const labelTex = createPhenolphthaleinLabelTexture();
  const labelGeo = new THREE.CylinderGeometry(0.0205, 0.0205, 0.04, 32, 1, true);
  const label = new THREE.Mesh(
    labelGeo,
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.6, metalness: 0 }),
  );
  label.name = 'label';
  label.position.y = 0.05;
  label.rotation.y = Math.PI;
  root.add(label);
  const bandTex = createPhenolphthaleinBandTexture();
  const bandGeo = new THREE.CylinderGeometry(0.0206, 0.0206, 0.008, 32, 1, true);
  const band = new THREE.Mesh(
    bandGeo,
    new THREE.MeshStandardMaterial({ map: bandTex, roughness: 0.6, metalness: 0 }),
  );
  band.name = 'flammable_band';
  band.position.y = 0.032;
  band.rotation.y = Math.PI;
  root.add(band);

  return root;
}

/* ------------------------------------------------------------------ */
/* Đồng bộ trạng thái → mô hình (gọi mỗi frame trong vòng lặp viewport) */
/* ------------------------------------------------------------------ */

/** Mức hiển thị của lần chạy này (từ khối lượng mẩu vừa thả). */
function runLevel(s: NaH2OState): NaH2OVisualLevel | null {
  if (s.droppedMassG === null) return null;
  return visualLevelForMass(s.droppedMassG);
}

/** Chậu có đang chứa nước không (đã đổ 500 mL). */
function setVisible(obj: THREE.Object3D, name: string, visible: boolean): void {
  const m = obj.getObjectByName(name);
  if (m) m.visible = visible;
}

export function applyNaH2OBasinState(obj: THREE.Object3D, s: NaH2OState): void {
  const hasWater = s.basinWaterMl >= NA_H2O_BASIN_WATER_ML;
  const inBasin = s.sodiumInVessel === 'basin';
  const reacting = s.reactionRunning && inBasin;
  const level = runLevel(s);
  setVisible(obj, 'basin_water', hasWater);
  // Nước đục trắng như sữa (mẩu to/rất to — quan sát trong video).
  const milky = obj.getObjectByName('basin_water_milky') as THREE.Mesh | undefined;
  if (milky) {
    const showMilky =
      hasWater && (level === 'large' || level === 'very-large') &&
      (s.reactionRunning || s.reactionDone);
    milky.visible = showMilky && inBasin;
    if (showMilky) {
      (milky.material as THREE.MeshPhysicalMaterial).opacity =
        level === 'very-large' ? 0.55 : 0.35;
    }
  }
  // Nước hồng sau khi nhỏ phenolphthalein vào chậu (bước 6).
  setVisible(obj, 'basin_water_pink', hasWater && s.ppAddedAfter && inBasin);
  setVisible(obj, 'sodium_ball', reacting);
  const showFlame = reacting && (level === 'medium' || level === 'large' || level === 'very-large');
  setVisible(obj, 'flame', showFlame);
  setVisible(obj, 'flame_core', showFlame);
  const showSmoke = reacting && (level === 'large' || level === 'very-large');
  for (let i = 0; i < 3; i++) setVisible(obj, `smoke_${i}`, showSmoke);
}

export function applyNaH2ODishState(obj: THREE.Object3D, s: NaH2OState): void {
  const hasWater = s.dishWaterMl >= NA_H2O_DISH_WATER_ML;
  const inDish = s.sodiumInVessel === 'dish';
  const reacting = s.reactionRunning && inDish;
  const level = runLevel(s);
  setVisible(obj, 'dish_water', hasWater);
  // Vệt hồng phenolphthalein lan theo mẩu đang chạy (đã nhỏ pp trước).
  const trail = obj.getObjectByName('pink_trail') as THREE.Mesh | undefined;
  if (trail) {
    const showTrail =
      hasWater && s.ppDrops >= 2 && (reacting || s.reactionDone) && inDish;
    trail.visible = showTrail;
    if (showTrail) {
      // Vệt hồng nở dần theo tiến trình phản ứng.
      const k = s.reactionDone ? 1 : Math.max(0.05, s.reactionProgress);
      trail.scale.set(k, 1, k);
    }
  }
  // Toàn bộ nước trong đĩa chuyển hồng đậm khi natri tan hết.
  setVisible(obj, 'dish_water_pink', hasWater && s.reactionDone && inDish && s.ppDrops >= 2);
  setVisible(obj, 'sodium_ball', reacting);
  setVisible(obj, 'flame', reacting && (level === 'large' || level === 'very-large'));

  // Khối natri trên đĩa nhỏ: dài theo phần thỏi còn lại.
  const block = obj.getObjectByName('sodium_block') as THREE.Mesh | undefined;
  if (block) {
    block.visible = s.blockOnDish;
    if (s.blockOnDish) {
      const remain = Math.max(0, s.blockRemainingMm) / NA_H2O_BLOCK_LENGTH_MM;
      block.scale.x = Math.max(0.02, remain);
      block.position.x = 0.13 - (1 - Math.max(0.02, remain)) * 0.02;
    }
  }
  // Mặt cắt mới trắng bạc ở đầu thỏi (sau lần cắt đầu tiên).
  setVisible(obj, 'sodium_cut_face', s.blockOnDish && s.oxideRemoved);
  // Vạch cắt ở vị trí cắt cuối cùng (nếu đã cắt ít nhất 1 mẩu).
  const cutLine = obj.getObjectByName('sodium_cut_line');
  if (cutLine) {
    const last = s.cutPieces[s.cutPieces.length - 1];
    cutLine.visible = s.blockOnDish && last !== undefined;
    if (last) {
      // Vị trí cắt tính từ đầu thỏi (thỏi nằm dọc trục X, đầu phải ở x = 0,15).
      cutLine.position.x = 0.15 - (last.cutPositionMm / 1000);
    }
  }
  // Các mẩu đã cắt nằm trên đĩa nhỏ — kích thước theo khối lượng.
  s.cutPieces.slice(0, 4).forEach((piece, i) => {
    const m = obj.getObjectByName(`cut_piece_${i}`) as THREE.Mesh | undefined;
    if (!m) return;
    m.visible = true;
    // 0,5 g ≈ 8 mm → tỉ lệ căn bậc 3 theo khối lượng.
    const k = Math.cbrt(Math.max(0.05, piece.massG) / 0.5);
    m.scale.set(k, k, k);
    // Mẩu đang chọn thì nâng lên một chút để dễ thấy.
    m.position.y = piece.id === s.selectedPieceId ? 0.008 : 0.005;
  });
  for (let i = s.cutPieces.length; i < 4; i++) {
    setVisible(obj, `cut_piece_${i}`, false);
  }
}

export function applyNaH2OPhenolphthaleinState(obj: THREE.Object3D): void {
  // Lọ phenolphthalein là vật tĩnh (mức dung dịch không đổi trong đợt này).
  setVisible(obj, 'pp_liquid', true);
}

/**
 * Hoạt hình nắp lọ phenolphthalein (đợt sửa 2026-12-04, việc 2): nắp đen
 * + ống nhỏ giọt gắn liền nắp — mở thì nhấc lên + nghiêng sang bên, đóng
 * thì hạ về. Đọc cờ `instanceState.capOpen` (do handler 'chem-cap' trong
 * viewport bật/tắt khi nhấp nắp). Trả về true khi đang chuyển động (cần
 * vẽ thêm frame nữa).
 */
export function stepPhenolphthaleinBottleAnimation(
  obj: THREE.Object3D,
  inst: SceneInstance | undefined,
  dtSec: number,
): boolean {
  const cap = obj.getObjectByName('pp_cap');
  if (!cap) return false;
  const dropper = obj.getObjectByName('dropper');
  const target = inst?.instanceState.capOpen ? 1 : 0;
  const cur = Number(obj.userData.ppCapOpenT ?? 0);
  const next = THREE.MathUtils.damp(cur, target, 7.2, dtSec);
  const settled = Math.abs(next - target) < 0.0015;
  const p = settled ? target : next;
  obj.userData.ppCapOpenT = p;
  const smooth = p * p * (3 - 2 * p);
  cap.position.set(0.024 * smooth, 0.1 + 0.055 * smooth, 0);
  cap.rotation.z = -0.5 * smooth;
  if (dropper) {
    dropper.position.set(0.024 * smooth, 0.06 + 0.055 * smooth, 0);
    dropper.rotation.z = -0.5 * smooth;
  }
  return !settled;
}

/* ------------------------------------------------------------------ */
/* Hoạt hình theo thời gian (gọi mỗi frame khi phản ứng đang chạy)      */
/* ------------------------------------------------------------------ */

/**
 * Viên natri nóng chảy chạy trên mặt nước theo đường ngoằn ngoèo, lửa
 * nhấp nháy, khói bốc lên. Trả về true khi cần vẽ thêm frame nữa.
 */
export function stepNaH2OAnimation(
  obj: THREE.Object3D,
  s: NaH2OState,
  dtSec: number,
  nowSec: number,
): boolean {
  void dtSec;
  if (!s.reactionRunning) return false;
  const inVessel = s.sodiumInVessel;
  if (!inVessel) return false;
  const level = runLevel(s);
  const radius = inVessel === 'basin' ? 0.07 : 0.045;
  const speed = inVessel === 'basin' ? 1.6 : 2.2;

  // Viên natri: chạy ngoằn ngoèo (góc quay + bán kính dao động), nhỏ dần
  // theo tiến trình phản ứng (tan hết khi progress → 1).
  const ball = obj.getObjectByName('sodium_ball') as THREE.Mesh | undefined;
  if (ball && ball.visible) {
    const a = nowSec * speed + Math.sin(nowSec * 0.7) * 1.3;
    const r = radius * (0.35 + 0.55 * Math.abs(Math.sin(nowSec * 0.9 + 1.2)));
    ball.position.x = Math.cos(a) * r;
    ball.position.z = Math.sin(a * 1.3) * r * 0.8;
    const shrink = 1 - s.reactionProgress * 0.75;
    ball.scale.setScalar(Math.max(0.25, shrink));
    // Viên cầu lăn nhẹ theo hướng chạy.
    ball.rotation.y = a;
  }

  // Lửa vàng cam nhấp nháy (mẩu vừa trở lên).
  if (level === 'medium' || level === 'large' || level === 'very-large') {
    const flame = obj.getObjectByName('flame') as THREE.Mesh | undefined;
    const core = obj.getObjectByName('flame_core') as THREE.Mesh | undefined;
    const flicker = 0.85 + 0.3 * Math.sin(nowSec * 13) * Math.sin(nowSec * 7.3);
    if (flame && flame.visible) {
      flame.scale.set(flicker, 0.8 + 0.4 * Math.abs(Math.sin(nowSec * 11)), flicker);
      if (ball) flame.position.set(ball.position.x, 0.065, ball.position.z);
    }
    if (core && core.visible) {
      core.scale.set(flicker, 0.9 + 0.3 * Math.abs(Math.sin(nowSec * 15)), flicker);
      if (ball) core.position.set(ball.position.x, 0.058, ball.position.z);
    }
  }

  // Khói trắng bốc lên, nở dần rồi tan (mẩu to/rất to, trong chậu).
  if ((level === 'large' || level === 'very-large') && inVessel === 'basin') {
    for (let i = 0; i < 3; i++) {
      const puff = obj.getObjectByName(`smoke_${i}`) as THREE.Mesh | undefined;
      if (!puff || !puff.visible) continue;
      const cyc = (nowSec * 0.25 + i / 3) % 1;
      puff.position.y = 0.1 + cyc * 0.12;
      puff.scale.setScalar(0.7 + cyc * 1.1);
      (puff.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - cyc);
    }
  }
  return true;
}
