/**
 * AlO2-3D.ts — Mô hình 3D thí nghiệm Đốt bột nhôm trong không khí
 * (4Al + 3O₂ → 2Al₂O₃) của OpenLab 3D (Three.js, PBR).
 *
 * Bám sát video YouTube (Hóa học ABC, s2acQqW0zZ0) + SGK Hóa 9 Bài 18:
 *  - Lọ bột nhôm: Liberty Scientific A01060 — lọ nhựa trắng đục, nắp vặn
 *    đen, nhãn trắng "Aluminum — Powder, -325 mesh, Silver Bright",
 *    dải đỏ "FLAMMABLE SOLID" (ảnh hinh-tham-khao-al-p/lo-bot-nhom-liberty.jpg).
 *  - Đĩa kết tinh thủy tinh borosilicate 1000 mL, thành cao, đáy phẳng
 *    dày, có mỏ rót (eBay 318039796937).
 *  - Tờ giấy trắng A4 — mặt nền để đổ bột nhôm thành đống nhỏ.
 *  - Bình O₂: bình cầu 250 mL nạp sẵn O₂, ngoại hình GIỐNG HỆT bình Cl₂
 *    Tran gửi (nhãn trắng nhỏ dán ôm cổ bình, nút thủy tinh mài hình
 *    giọt nước, vạch chia 100–250 mL ôm thân) — chỉ khác khí bên trong
 *    là O₂ KHÔNG MÀU thay vì Cl₂ vàng lục. Trên cổ bình có kẹp Keck
 *    nhựa màu đỏ kẹp chặt nút bình (node trên bình, không phải món
 *    riêng — Q6 bài P + O₂; kẹp DÙNG ĐƯỢC như thật: bấm để tháo/lắp).
 *
 * Trên màn hình KHÔNG có bàn tay — học sinh thao tác bằng con trỏ chuột.
 */

import * as THREE from 'three';
import type { AlO2State } from './nhom-oxy/dong-co';
import { AL_O2_REACTION, AL2O3_G_PER_AL_G, alEffectScale } from './nhom-oxy/dong-co';

/* ------------------------------------------------------------------ */
/* Vật liệu dùng chung                                                 */
/* ------------------------------------------------------------------ */

function clearGlassMat(opacity = 0.25): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xcbe0f5,
    transparent: true,
    opacity,
    roughness: 0.03,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.8,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

const whitePlasticMat = new THREE.MeshStandardMaterial({
  color: 0xf1f5f9,
  roughness: 0.45,
  metalness: 0.0,
});

const blackCapMat = new THREE.MeshStandardMaterial({
  color: 0x1f2937,
  roughness: 0.55,
  metalness: 0.1,
});

const alPowderMat = new THREE.MeshStandardMaterial({
  color: 0x9aa0a6,
  roughness: 0.85,
  metalness: 0.55,
  envMapIntensity: 0.8,
});

const al2o3PowderMat = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  roughness: 1.0,
  metalness: 0.0,
});

const paperMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.9,
  metalness: 0.0,
  side: THREE.DoubleSide,
});

const steelMat = new THREE.MeshStandardMaterial({
  color: 0xb8c2cc,
  metalness: 0.9,
  roughness: 0.28,
  envMapIntensity: 1.4,
});

/** Ngọn lửa mồi trong đĩa (vàng cam, gốc hơi xanh như video). */
const pilotFlameMat = new THREE.MeshBasicMaterial({
  color: 0xffa726,
  transparent: true,
  opacity: 0.85,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const pilotFlameCoreMat = new THREE.MeshBasicMaterial({
  color: 0x4fc3f7,
  transparent: true,
  opacity: 0.7,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

/** Lửa bột nhôm đang cháy: vàng cam sáng chói, lõi trắng. */
const burnFlameMat = new THREE.MeshBasicMaterial({
  color: 0xffb300,
  transparent: true,
  opacity: 0.92,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const burnFlameCoreMat = new THREE.MeshBasicMaterial({
  color: 0xfffde7,
  transparent: true,
  opacity: 0.95,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

function tagRuntime(group: THREE.Group, kind: string): void {
  group.userData.__alO2Runtime = { kind };
}

/* ------------------------------------------------------------------ */
/* Nhãn CanvasTexture                                                  */
/* ------------------------------------------------------------------ */

/** Nhãn lọ bột nhôm Liberty A01060 (theo ảnh thật): nền trắng, tiêu đề
 *  "Aluminum", "Powder, -325 mesh", "Silver Bright — A.W. 26.98",
 *  dải đỏ "FLAMMABLE SOLID" ở đáy nhãn. */
function createAlPowderLabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được context 2D cho nhãn bột nhôm');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 512, 384);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 52px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Aluminum', 256, 52);
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('Powder, -325 mesh', 256, 118);
  ctx.fillText('Silver Bright', 256, 162);
  ctx.font = '28px Arial, sans-serif';
  ctx.fillText('Al  A.W. 26.98', 256, 208);
  ctx.font = '26px Arial, sans-serif';
  ctx.fillStyle = '#64748B';
  ctx.fillText('100 g', 256, 252);
  // Dải đỏ FLAMMABLE SOLID ở đáy nhãn (như ảnh thật).
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 300, 512, 56);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('FLAMMABLE SOLID', 256, 328);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Nhãn nhận diện khí O₂ / Oxygen độ phân giải cao dán gọn trên mặt vát trước thân bình. */
function createO2NeckLabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 464;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được context 2D cho nhãn bình O₂');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.strokeStyle = '#0EA5E9';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, canvas.width - 44, canvas.height - 44);

  ctx.fillStyle = '#0F172A';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.font = 'bold 172px Arial, sans-serif';
  ctx.fillText('O', 274, 154);
  ctx.textAlign = 'left';
  ctx.font = 'bold 116px Arial, sans-serif';
  ctx.fillText('2', 278, 192);

  ctx.textAlign = 'center';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillStyle = '#0369A1';
  ctx.fillText('OXYGEN', canvas.width / 2, 312);

  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('250 mL · PURE GAS', canvas.width / 2, 390);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

/** Vạch chia thể tích 100–250 mL màu trắng mờ & ô vuông trắng phòng thí nghiệm. */
function createO2GraduationTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được context 2D cho vạch chia bình O₂');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 1;

  // Ô vuông trắng nhỏ đặc trưng để ghi chú trên bình tam giác phòng thí nghiệm
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.fillRect(42, 386, 114, 128);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 386, 114, 128);

  // Các vạch chia thể tích mảnh màu trắng mờ (100, 150, 200, 250 mL)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.textBaseline = 'middle';

  const marks: Array<{ y: number; label: string | null }> = [
    { y: 902, label: '100' },
    { y: 794, label: null },
    { y: 682, label: '150' },
    { y: 560, label: null },
    { y: 428, label: '200' },
    { y: 282, label: null },
    { y: 124, label: '250' },
  ];

  for (const m of marks) {
    const major = m.label !== null;
    ctx.lineWidth = major ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(272, m.y);
    ctx.lineTo(major ? 416 : 362, m.y);
    ctx.stroke();
    if (major) {
      ctx.textAlign = 'right';
      ctx.font = 'bold 46px Arial, sans-serif';
      ctx.fillText(m.label as string, 256, m.y);
    }
  }

  ctx.textAlign = 'left';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('250 ml', 356, 208);
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.fillText('APPROX', 358, 246);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------------------------------------------ */
/* 1. Lọ bột nhôm — Liberty Scientific A01060                          */
/* ------------------------------------------------------------------ */

export function buildAlPowderBottleModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'al-powder-bottle';
  tagRuntime(root, 'al-powder-bottle');

  // Thân lọ nhựa trắng đục: Ø 7 cm, cao 11 cm (phần thân, chưa tính nắp).
  const bodyGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.11, 32);
  const body = new THREE.Mesh(bodyGeo, whitePlasticMat);
  body.name = 'al_bottle_body';
  body.position.y = 0.055;
  root.add(body);
  // Vai lọ thu nhỏ dần lên miệng.
  const shoulderGeo = new THREE.CylinderGeometry(0.02, 0.035, 0.02, 32);
  const shoulder = new THREE.Mesh(shoulderGeo, whitePlasticMat);
  shoulder.name = 'al_bottle_shoulder';
  shoulder.position.y = 0.12;
  root.add(shoulder);

  // Bề mặt bột nhôm xám bạc nhìn thấy khi mở nắp (ẩn khi đậy nắp).
  const powderGeo = new THREE.CircleGeometry(0.018, 32);
  const powder = new THREE.Mesh(powderGeo, alPowderMat);
  powder.name = 'al_powder_surface';
  powder.rotation.x = -Math.PI / 2;
  powder.position.y = 0.128;
  powder.visible = false;
  root.add(powder);

  // Nắp vặn nhựa đen (nhấp để mở/đóng — userData để viewport bắt tap).
  const capGroup = new THREE.Group();
  capGroup.name = 'al_cap';
  const capGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.022, 32);
  const cap = new THREE.Mesh(capGeo, blackCapMat);
  cap.position.y = 0.011;
  capGroup.add(cap);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.002, 0.02, 0.003),
      blackCapMat,
    );
    rib.position.set(Math.cos(a) * 0.024, 0.011, Math.sin(a) * 0.024);
    rib.rotation.y = -a;
    capGroup.add(rib);
  }
  capGroup.position.set(0, 0.13, 0);
  capGroup.userData.isAlO2JarCap = true;
  root.add(capGroup);

  // Nhãn quấn quanh thân: "Aluminum — Powder, -325 mesh" + dải đỏ.
  const labelTex = createAlPowderLabelTexture();
  const labelGeo = new THREE.CylinderGeometry(0.0355, 0.0355, 0.075, 32, 1, true);
  const label = new THREE.Mesh(
    labelGeo,
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.5,
      metalness: 0.0,
    }),
  );
  label.name = 'al_label';
  label.position.y = 0.055;
  root.add(label);

  return root;
}

/** Cập nhật lọ bột nhôm theo trạng thái: nắp mở thì nắp lệch sang bên
 *  và thấy bề mặt bột; nắp đóng thì nắp đậy kín. */
export function updateAlO2BottleVisuals(root: THREE.Group, jarOpen: boolean): void {
  const cap = root.getObjectByName('al_cap');
  if (cap) {
    cap.position.set(jarOpen ? 0.045 : 0, jarOpen ? 0.145 : 0.13, jarOpen ? 0.02 : 0);
    cap.rotation.z = jarOpen ? 0.5 : 0;
  }
  const powder = root.getObjectByName('al_powder_surface');
  if (powder) powder.visible = jarOpen;
}

/* ------------------------------------------------------------------ */
/* 2. Đĩa kết tinh thủy tinh borosilicate 1000 mL (có mỏ rót)         */
/* ------------------------------------------------------------------ */

let cachedSoftSmokeTex: THREE.CanvasTexture | null = null;
/** Texture tròn mềm cho khói: trắng đặc ở tâm, mờ dần ra rìa. */
function getSoftSmokeTexture(): THREE.CanvasTexture {
  if (cachedSoftSmokeTex) return cachedSoftSmokeTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.__sharedCache = true;
  cachedSoftSmokeTex = tex;
  return tex;
}

function buildFlameCone(
  radius: number,
  height: number,
  outerMat: THREE.Material,
  innerMat: THREE.Material,
  name: string,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const outer = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 24), outerMat);
  outer.name = `${name}_outer`;
  outer.position.y = height / 2;
  g.add(outer);
  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.55, height * 0.62, 24),
    innerMat,
  );
  inner.name = `${name}_inner`;
  inner.position.y = height * 0.31;
  g.add(inner);
  return g;
}

/** Tia lửa trắng bắn tung khi bột nhôm cháy (36 hạt, bay lên rồi rơi). */
function buildSparkPoints(): THREE.Points {
  const count = 36;
  const positions = new Float32Array(count * 3);
  const speeds: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.03;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = 0.01 + Math.random() * 0.09;
    positions[i * 3 + 2] = Math.sin(a) * r;
    speeds.push(0.08 + Math.random() * 0.12);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.0055,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'burn_sparks';
  points.userData.speeds = speeds;
  points.userData.baseY = Array.from({ length: count }, (_, i) => positions[i * 3 + 1]);
  return points;
}

export function buildCrystallizingDishModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'crystallizing-dish';
  tagRuntime(root, 'crystallizing-dish');

  // Thân đĩa: thành cao 10 cm, Ø 19 cm, thủy tinh trong suốt.
  const wallGeo = new THREE.CylinderGeometry(0.095, 0.092, 0.1, 48, 1, true);
  const wall = new THREE.Mesh(wallGeo, clearGlassMat(0.22));
  wall.name = 'dish_wall';
  wall.position.y = 0.05;
  wall.renderOrder = 4;
  root.add(wall);
  // Đáy phẳng dày.
  const bottomGeo = new THREE.CircleGeometry(0.092, 48);
  const bottom = new THREE.Mesh(
    bottomGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xcbe0f5,
      transparent: true,
      opacity: 0.3,
      roughness: 0.05,
    }),
  );
  bottom.name = 'dish_bottom';
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.002;
  root.add(bottom);
  // Vành đĩa.
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.002, 8, 48),
    clearGlassMat(0.4),
  );
  rim.name = 'dish_rim';
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.1;
  root.add(rim);
  // Mỏ rót trên vành đĩa (như ảnh thật).
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.025, 16), clearGlassMat(0.35));
  spout.name = 'dish_spout';
  spout.position.set(0.098, 0.1, 0);
  spout.rotation.z = -Math.PI / 2.3;
  root.add(spout);

  // Ngọn lửa mồi trong đĩa (đốt bằng đèn cồn) — ẩn mặc định.
  const dishFire = buildFlameCone(0.02, 0.05, pilotFlameMat, pilotFlameCoreMat, 'dish_fire');
  dishFire.position.set(0, 0.005, 0);
  dishFire.visible = false;
  root.add(dishFire);

  // Đống bột nhôm đã rắc vào đĩa nhưng chưa cháy — ẩn mặc định.
  const powderPile = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 24, 12),
    alPowderMat,
  );
  powderPile.name = 'powder_pile';
  powderPile.scale.set(1, 0.22, 1);
  powderPile.position.y = 0.006;
  powderPile.visible = false;
  root.add(powderPile);

  // Ngọn lửa bột nhôm đang cháy: vàng cam sáng chói + tia lửa trắng.
  const burnFlame = buildFlameCone(0.045, 0.11, burnFlameMat, burnFlameCoreMat, 'burn_flame');
  burnFlame.position.set(0, 0.005, 0);
  burnFlame.visible = false;
  burnFlame.add(buildSparkPoints());
  root.add(burnFlame);

  // Bột trắng Al₂O₃ còn lại sau khi cháy — ẩn mặc định.
  const al2o3 = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 24, 12),
    al2o3PowderMat,
  );
  al2o3.name = 'al2o3_powder';
  al2o3.scale.set(1, 0.18, 1);
  al2o3.position.y = 0.005;
  al2o3.visible = false;
  root.add(al2o3);

  return root;
}

/** Cập nhật đĩa theo trạng thái engine (gọi sau mỗi action + mỗi tick). */
export function updateAlO2DishVisuals(root: THREE.Group, s: AlO2State): void {
  const dishFire = root.getObjectByName('dish_fire');
  if (dishFire) dishFire.visible = s.dishFireLit && !s.burning;
  const powderPile = root.getObjectByName('powder_pile');
  if (powderPile) {
    powderPile.visible = s.powderInDishG > 0;
    const k = Math.max(0.25, Math.min(1.2, 0.3 + s.powderInDishG * 0.4));
    powderPile.scale.set(k, 0.22 * k, k);
  }
  const burnFlame = root.getObjectByName('burn_flame');
  if (burnFlame) {
    burnFlame.visible = s.burning;
    const k = alEffectScale(Math.max(s.burnEpisodeTotalG, 0.1));
    burnFlame.scale.set(k, Math.min(1.4, k), k);
  }
  const al2o3 = root.getObjectByName('al2o3_powder');
  if (al2o3) {
    al2o3.visible = s.al2o3MassG > 0;
    const k = Math.max(0.3, Math.min(1.3, 0.3 + s.al2o3MassG * 0.3));
    al2o3.scale.set(k, 0.18 * k, k);
  }
}

/** Hiệu ứng động mỗi frame: lửa cháy nhấp nháy + tia lửa bay lên. */
export function animateAlO2Dish(root: THREE.Group, tSec: number, s: AlO2State): void {
  const burnFlame = root.getObjectByName('burn_flame');
  if (burnFlame?.visible) {
    const flicker = 1 + 0.12 * Math.sin(tSec * 23) + 0.06 * Math.sin(tSec * 41);
    const k = alEffectScale(Math.max(s.burnEpisodeTotalG, 0.1)) * flicker;
    burnFlame.scale.set(k, Math.min(1.5, k * 1.05), k);
    const sparks = burnFlame.getObjectByName('burn_sparks') as THREE.Points | undefined;
    if (sparks) {
      const pos = sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
      const speeds = (sparks.userData.speeds as number[]) ?? [];
      const baseY = (sparks.userData.baseY as number[]) ?? [];
      for (let i = 0; i < pos.count; i++) {
        const y = baseY[i] + ((tSec * (speeds[i] ?? 0.1)) % 0.12);
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      (sparks.material as THREE.PointsMaterial).opacity =
        0.6 + 0.35 * Math.sin(tSec * 31);
    }
  }
  const dishFire = root.getObjectByName('dish_fire');
  if (dishFire?.visible) {
    const flicker = 1 + 0.08 * Math.sin(tSec * 17);
    dishFire.scale.set(flicker, 1 + 0.1 * Math.sin(tSec * 29), flicker);
  }
}

/* ------------------------------------------------------------------ */
/* 3. Tờ giấy trắng A4                                                 */
/* ------------------------------------------------------------------ */

export function buildWhitePaperModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'white-paper';
  tagRuntime(root, 'white-paper');

  // Tờ giấy A4 nằm trên mặt bàn (297 × 210 mm, dày ~0,1 mm → vẽ 1 mm cho nhìn thấy).
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.297, 0.001, 0.21), paperMat);
  sheet.name = 'paper_sheet';
  sheet.position.y = 0.0005;
  root.add(sheet);

  // Đống bột nhôm xám trên giấy — ẩn mặc định.
  const pile = new THREE.Mesh(new THREE.SphereGeometry(0.035, 24, 12), alPowderMat);
  pile.name = 'powder_pile';
  pile.scale.set(1, 0.3, 1);
  pile.position.y = 0.003;
  pile.visible = false;
  root.add(pile);

  return root;
}

/** Cập nhật tờ giấy theo lượng bột trên giấy (g). */
export function updateAlO2PaperVisuals(root: THREE.Group, powderG: number): void {
  const pile = root.getObjectByName('powder_pile');
  if (pile) {
    pile.visible = powderG > 0;
    const k = Math.max(0.3, Math.min(1.6, 0.4 + powderG * 0.5));
    pile.scale.set(k, 0.3 * k, k);
  }
}

/* ------------------------------------------------------------------ */
/* 4. Bình tam giác cổ mài O₂ 250 mL kèm nút cầu thủy tinh (Al + P)    */
/* ------------------------------------------------------------------ */

export const O2_FLASK_MOUTH_Y = 0.144;
export const O2_STOPPER_CLOSED_POS = new THREE.Vector3(0, O2_FLASK_MOUTH_Y, 0);
export const O2_STOPPER_OPEN_POS = new THREE.Vector3(0.056, 0.166, 0.018);

function o2ConeRadiusAt(y: number): number {
  const t = THREE.MathUtils.clamp((y - 0.017) / (0.105 - 0.017), 0, 1);
  return 0.041 - t * (0.041 - 0.0172);
}

export function buildO2FlaskModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'o2-flask';
  tagRuntime(root, 'o2-flask');

  const erlenmeyerGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.24,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.85,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const frostedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.78,
    roughness: 0.65,
    metalness: 0.0,
    clearcoat: 0.08,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  // 1. Thân bình tam giác Erlenmeyer 250 mL (đáy phẳng Ø 8,5 cm, bo góc đáy mềm,
  // vát nón thuôn lên cổ, cao thân+cổ = 14,2 cm từ đáy y = 0,002 m).
  const outerConeProfile: Array<[number, number]> = [
    [0.0, 0.002],
    [0.035, 0.002],
    [0.0398, 0.0036],
    [0.0422, 0.0072],
    [0.0425, 0.0112],
    [0.041, 0.017],
    [0.0172, 0.105],
    [0.016, 0.112],
  ];
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(
      outerConeProfile.map(([r, y]) => new THREE.Vector2(r, y)),
      48,
    ),
    erlenmeyerGlassMat,
  );
  body.name = 'o2_body';
  body.renderOrder = 4;
  root.add(body);

  // Thành trong & đáy trong tạo độ dày thủy tinh thực tế (2,6–3,6 mm), không bị
  // mất thành hay nhìn xuyên xuống mặt bàn khi mở nút.
  const innerConeProfile: Array<[number, number]> = [
    [0.0124, 0.112],
    [0.014, 0.105],
    [0.038, 0.018],
    [0.039, 0.0112],
    [0.0372, 0.0076],
    [0.0335, 0.0056],
    [0.0, 0.0056],
  ];
  const bodyInner = new THREE.Mesh(
    new THREE.LatheGeometry(
      innerConeProfile.map(([r, y]) => new THREE.Vector2(r, y)),
      48,
    ),
    erlenmeyerGlassMat,
  );
  bodyInner.name = 'o2_body_inner';
  bodyInner.renderOrder = 3;
  root.add(bodyInner);

  // 2. Cổ mài nhám cao 3,2 cm (y = 0,112 -> 0,144 m), Ø ngoài 3,2 cm, vành miệng
  // loe dày bo tròn nối liền xuống lòng cổ nhám (khép kín thành vật lý).
  const frostedNeckProfile: Array<[number, number]> = [
    [0.016, 0.112],
    [0.016, 0.1365],
    [0.0182, 0.1388],
    [0.0196, 0.1408],
    [0.0196, 0.1426],
    [0.018, 0.144],
    [0.0156, 0.144],
    [0.0138, 0.1424],
    [0.013, 0.1378],
    [0.0124, 0.112],
  ];
  const neck = new THREE.Mesh(
    new THREE.LatheGeometry(
      frostedNeckProfile.map(([r, y]) => new THREE.Vector2(r, y)),
      44,
    ),
    frostedGlassMat,
  );
  neck.name = 'o2_neck';
  neck.renderOrder = 5;
  root.add(neck);

  // Khí O₂ không màu trong lòng bình nón — lớp ánh sáng cực nhẹ giữ ranh giới khí.
  const gas = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.036, 0.088, 32, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.04,
      roughness: 0.1,
      depthWrite: false,
    }),
  );
  gas.name = 'o2_gas';
  gas.position.y = 0.054;
  root.add(gas);

  // 3. Vạch chia thể tích mảnh trắng mờ (100, 150, 200, 250 mL) + ô vuông trắng
  // ôm sát mặt vát trước-trái thân bình (anisotropy: 16).
  const gradTex = createO2GraduationTexture();
  const gradGeo = new THREE.CylinderGeometry(
    o2ConeRadiusAt(0.098) + 0.0005,
    o2ConeRadiusAt(0.024) + 0.0005,
    0.074,
    48,
    1,
    true,
    -1.25,
    1.3,
  );
  const gradMesh = new THREE.Mesh(
    gradGeo,
    new THREE.MeshBasicMaterial({
      map: gradTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  gradMesh.name = 'o2_graduation_0';
  gradMesh.position.y = (0.024 + 0.098) / 2;
  gradMesh.renderOrder = 6;
  root.add(gradMesh);

  // 4. Nhãn "O₂ / Oxygen" sắc nét dán gọn trên mặt vát phía trước thân bình.
  const labelTex = createO2NeckLabelTexture();
  const labelGeo = new THREE.CylinderGeometry(
    o2ConeRadiusAt(0.06) + 0.0007,
    o2ConeRadiusAt(0.03) + 0.0007,
    0.03,
    40,
    1,
    true,
    -0.18,
    1.0,
  );
  const label = new THREE.Mesh(
    labelGeo,
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.45,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  label.name = 'o2_label';
  label.position.y = (0.03 + 0.06) / 2;
  label.renderOrder = 6;
  root.add(label);

  // 5. Nút đậy thủy tinh đầu cầu (Stopper):
  // - Chuôi nút hình nón cụt mài nhám cắm khít lòng cổ bình
  // - Cổ thắt ngắn nối lên đầu nắm quả cầu thủy tinh rỗng Ø ~3,0 cm
  // - Tổng chiều cao khi đậy nút: 0,174 - 0,002 = 0,172 m (17,2 cm).
  const stopperGroup = new THREE.Group();
  stopperGroup.name = 'o2_stopper';
  stopperGroup.userData.isO2FlaskStopper = true;

  const plugProfile: Array<[number, number]> = [
    [0.0, -0.028],
    [0.0112, -0.028],
    [0.0133, 0.0],
    [0.0144, 0.0015],
    [0.0136, 0.003],
    [0.0076, 0.0035],
    [0.0, 0.0035],
  ];
  const stopperStem = new THREE.Mesh(
    new THREE.LatheGeometry(
      plugProfile.map(([r, y]) => new THREE.Vector2(r, y)),
      32,
    ),
    frostedGlassMat,
  );
  stopperStem.name = 'o2_stopper_stem';
  stopperStem.renderOrder = 5;
  stopperGroup.add(stopperStem);

  const stopperBulbProfile: Array<[number, number]> = [
    [0.0074, 0.0025],
    [0.0086, 0.0045],
    [0.0124, 0.0078],
    [0.0146, 0.0122],
    [0.015, 0.0165],
    [0.0143, 0.021],
    [0.0116, 0.0255],
    [0.0068, 0.0288],
    [0.0, 0.03],
  ];
  const stopperBall = new THREE.Mesh(
    new THREE.LatheGeometry(
      stopperBulbProfile.map(([r, y]) => new THREE.Vector2(r, y)),
      36,
    ),
    erlenmeyerGlassMat,
  );
  stopperBall.name = 'o2_stopper_ball';
  stopperBall.renderOrder = 6;
  stopperGroup.add(stopperBall);

  // Vỏ rỗng bên trong đầu cầu thủy tinh tạo hiệu ứng thủy tinh thổi 2 lớp sáng bóng.
  const stopperInnerShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.0122, 24, 18),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.18,
      roughness: 0.04,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    }),
  );
  stopperInnerShell.name = 'o2_stopper_inner_shell';
  stopperInnerShell.position.y = 0.0165;
  stopperInnerShell.renderOrder = 6;
  stopperGroup.add(stopperInnerShell);

  const stopperHitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.062, 16),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  stopperHitProxy.name = 'o2_stopper_hit_proxy';
  stopperHitProxy.position.y = 0.004;
  stopperHitProxy.userData = {
    isO2FlaskStopper: true,
    isO2FlaskStopperHitProxy: true,
  };
  stopperGroup.add(stopperHitProxy);

  stopperGroup.position.copy(O2_STOPPER_CLOSED_POS);
  root.add(stopperGroup);

  // 6. Collider / Hitbox ôm sát dáng bình tam giác mới (chống hụt chuột khi chọn/kéo).
  const bodyHitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0195, 0.043, 0.142, 20),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  bodyHitbox.name = 'o2_body_hitbox';
  bodyHitbox.position.y = 0.073;
  bodyHitbox.userData = { isO2FlaskHitProxy: true };
  root.add(bodyHitbox);

  // Ngọn lửa sáng chói khi bột cháy trong bình — ẩn mặc định.
  const burnFlame = buildFlameCone(0.02, 0.05, burnFlameMat, burnFlameCoreMat, 'flask_burn_flame');
  burnFlame.position.set(0, 0.01, 0);
  burnFlame.visible = false;
  root.add(burnFlame);

  // Khói trắng P₂O₅ / bột trắng Al₂O₃ sau khi cháy trong bình — ẩn mặc định.
  const smoke = new THREE.Mesh(
    new THREE.SphereGeometry(0.03, 24, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: getSoftSmokeTexture(),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  smoke.name = 'flask_smoke';
  smoke.scale.set(1, 0.9, 1);
  smoke.position.y = 0.044;
  smoke.visible = false;
  root.add(smoke);

  // Bột trắng Al₂O₃ đọng ở đáy bình sau khi cháy — ẩn mặc định.
  const residue = new THREE.Mesh(
    new THREE.SphereGeometry(0.02, 16, 8),
    al2o3PowderMat,
  );
  residue.name = 'flask_al2o3';
  residue.scale.set(1, 0.25, 1);
  residue.position.y = 0.008;
  residue.visible = false;
  root.add(residue);

  // --- Thí nghiệm P + O₂ (R18) — chớp sáng trắng-vàng chói lòa, bột
  // trắng P₂O₅, dung dịch H₃PO₄ sau khi phun nước. Ẩn mặc định. ---
  const flash = new THREE.Group();
  flash.name = 'flask_flash';
  const flashBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 24, 16),
    new THREE.MeshBasicMaterial({
      color: 0xfff6c0,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flashBall.name = 'flask_flash_ball';
  flash.add(flashBall);
  const flashLight = new THREE.PointLight(0xfff2b0, 0, 0.6, 1.6);
  flashLight.name = 'flask_flash_light';
  flash.add(flashLight);
  flash.position.y = 0.044;
  flash.visible = false;
  root.add(flash);

  // Bột trắng P₂O₅ đọng ở đáy bình sau khi cháy — ẩn mặc định.
  const p2o5 = new THREE.Mesh(
    new THREE.SphereGeometry(0.02, 16, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0 }),
  );
  p2o5.name = 'flask_p2o5';
  p2o5.scale.set(1, 0.25, 1);
  p2o5.position.y = 0.008;
  p2o5.visible = false;
  root.add(p2o5);

  // Dung dịch H₃PO₄ trong suốt ở đáy bình sau khi phun nước — ẩn mặc định.
  const solution = new THREE.Mesh(
    new THREE.CylinderGeometry(0.029, 0.033, 0.007, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.35,
      roughness: 0.05,
    }),
  );
  solution.name = 'flask_solution';
  solution.position.y = 0.009;
  solution.visible = false;
  root.add(solution);

  // Căn đáy bình chuẩn xác bằng Box3().setFromObject() (min.y === 0.002 m trên mặt bàn).
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (Number.isFinite(box.min.y) && Math.abs(box.min.y - 0.002) > 1e-5) {
    const dy = 0.002 - box.min.y;
    for (const child of root.children) {
      child.position.y += dy;
    }
  }

  return root;
}

/** Cập nhật bình O₂ theo trạng thái engine. */
export function updateAlO2FlaskVisuals(
  root: THREE.Group,
  s: AlO2State,
  _keckClampOn?: boolean,
): void {
  const stopper = root.getObjectByName('o2_stopper');
  if (stopper) {
    // Mở nút: nút cầu nhấc lên và nghiêng sang bên; đậy: cắm khít vào cổ mài.
    if (s.o2FlaskOpen) {
      stopper.position.copy(O2_STOPPER_OPEN_POS);
      stopper.rotation.z = -0.62;
    } else {
      stopper.position.copy(O2_STOPPER_CLOSED_POS);
      stopper.rotation.z = 0;
    }
  }
  const flame = root.getObjectByName('flask_burn_flame');
  if (flame) {
    flame.visible = s.flaskBurning;
    const k = 0.8 + 0.5 * s.flaskBurnProgress;
    flame.scale.set(k, k, k);
  }
  const smoke = root.getObjectByName('flask_smoke');
  if (smoke instanceof THREE.Mesh) {
    const showSmoke = s.flaskBurning || s.flaskBurnDone;
    smoke.visible = showSmoke;
    const mat = smoke.material as THREE.MeshStandardMaterial;
    mat.opacity = s.flaskBurning
      ? 0.25 + 0.45 * s.flaskBurnProgress
      : s.flaskBurnDone
        ? 0.55
        : 0;
  }
  const residue = root.getObjectByName('flask_al2o3');
  if (residue) {
    residue.visible = s.flaskAl2o3MassG > 0;
    const k = Math.max(0.4, Math.min(1.4, 0.4 + s.flaskAl2o3MassG * 0.5));
    residue.scale.set(k, 0.25 * k, k);
  }
}

/** Hiệu ứng động mỗi frame cho bình O₂: lửa nhấp nháy khi đang cháy. */
export function animateAlO2Flask(root: THREE.Group, tSec: number, s: AlO2State): void {
  const flame = root.getObjectByName('flask_burn_flame');
  if (flame?.visible) {
    const flicker = 1 + 0.15 * Math.sin(tSec * 27) + 0.08 * Math.sin(tSec * 47);
    const k = (0.8 + 0.5 * s.flaskBurnProgress) * flicker;
    flame.scale.set(k, k, k);
  }
}

/* ------------------------------------------------------------------ */
/* Kết quả thí nghiệm — dữ liệu cho thẻ Kết Quả Phản Ứng               */
/* ------------------------------------------------------------------ */

export interface AlO2ResultCardData {
  equation: string;
  nameVi: string;
  /** Đã cháy trong đĩa (không khí mở). */
  dishBurnedG: number;
  dishAl2o3G: number;
  dishHeatKJ: number;
  /** Đã cháy trong bình O₂. */
  flaskBurnedG: number;
  flaskAl2o3G: number;
  flaskHeatKJ: number;
  o2RemainingMl: number;
}

export function alO2ResultCard(s: AlO2State): AlO2ResultCardData {
  return {
    equation: AL_O2_REACTION.equation,
    nameVi: AL_O2_REACTION.nameVi,
    dishBurnedG: s.totalBurnedG,
    dishAl2o3G: s.al2o3MassG,
    dishHeatKJ: s.heatKJ,
    flaskBurnedG: s.flaskAl2o3MassG / AL2O3_G_PER_AL_G,
    flaskAl2o3G: s.flaskAl2o3MassG,
    flaskHeatKJ: s.flaskHeatKJ,
    o2RemainingMl: s.o2RemainingMl,
  };
}
