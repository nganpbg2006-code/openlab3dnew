import * as THREE from 'three';
import { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  HOACHAT_BY_ARCHETYPE,
  HoachatChemicalId,
  HoachatChemicalSpec,
} from './du-lieu';

export const HOACHAT_WORLD_SCALE = 0.105;

const _dummy = new THREE.Object3D();
const _naSurfaceTmp = new THREE.Vector3();
const _feoh2Color = new THREE.Color(0xbbf7d0);
const _feoh3Color = new THREE.Color(0x7c2d12);

const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
};

interface TextSegment {
  text: string;
  isSub: boolean;
}

function parseChemicalSegments(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let buffer = '';
  let currentIsSub = false;
  for (const ch of input) {
    const mapped = SUBSCRIPT_MAP[ch];
    const isSub = mapped !== undefined;
    const outChar = mapped ?? ch;
    if (buffer.length > 0 && isSub !== currentIsSub) {
      segments.push({ text: buffer, isSub: currentIsSub });
      buffer = outChar;
      currentIsSub = isSub;
    } else {
      buffer += outChar;
      currentIsSub = isSub;
    }
  }
  if (buffer.length > 0) {
    segments.push({ text: buffer, isSub: currentIsSub });
  }
  return segments;
}

function measureChemTextWidth(
  ctx: CanvasRenderingContext2D,
  segments: TextSegment[],
  fontSize: number,
  weight: string,
  fontFamily: string,
): number {
  const subSize = Math.round(fontSize * 0.68);
  let totalWidth = 0;
  for (const seg of segments) {
    ctx.font = `${weight} ${seg.isSub ? subSize : fontSize}px ${fontFamily}`;
    totalWidth += ctx.measureText(seg.text).width;
  }
  return totalWidth;
}

function drawChemTextCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  baselineY: number,
  preferredFontSize: number,
  weight: string,
  fontFamily: string,
  color: string,
  maxWidth?: number,
) {
  const segments = parseChemicalSegments(text);
  let fontSize = preferredFontSize;
  if (maxWidth) {
    let measured = measureChemTextWidth(ctx, segments, fontSize, weight, fontFamily);
    if (measured > maxWidth) {
      fontSize = Math.max(22, Math.floor(fontSize * (maxWidth / measured)));
      measured = measureChemTextWidth(ctx, segments, fontSize, weight, fontFamily);
      if (measured > maxWidth) {
        fontSize = Math.max(20, Math.floor(fontSize * (maxWidth / measured)));
      }
    }
  }
  const subSize = Math.round(fontSize * 0.68);
  const subOffset = Math.round(fontSize * 0.22);
  const totalWidth = measureChemTextWidth(ctx, segments, fontSize, weight, fontFamily);
  let cursorX = centerX - totalWidth / 2;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const seg of segments) {
    const size = seg.isSub ? subSize : fontSize;
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    ctx.fillText(seg.text, cursorX, seg.isSub ? baselineY + subOffset : baselineY);
    cursorX += ctx.measureText(seg.text).width;
  }
}

function drawCorrosionPictogram(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfDiag: number,
): void {
  // GHS05 — ăn mòn: hình thoi viền đỏ, bên trong 2 ống nghiệm nghiêng
  // đang rót giọt acid xuống thanh kim loại (đơn giản hóa nhưng nhận diện được).
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - halfDiag);
  ctx.lineTo(cx + halfDiag, cy);
  ctx.lineTo(cx, cy + halfDiag);
  ctx.lineTo(cx - halfDiag, cy);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#DC2626';
  ctx.lineJoin = 'miter';
  ctx.stroke();
  ctx.clip();

  const ink = '#111111';
  ctx.fillStyle = ink;
  // Ống nghiệm trái nghiêng rót xuống.
  ctx.save();
  ctx.translate(cx - 26, cy - 34);
  ctx.rotate(-0.45);
  ctx.fillRect(-7, -22, 14, 40);
  ctx.fillRect(-9, -26, 18, 6);
  ctx.restore();
  // Ống nghiệm phải nghiêng rót xuống.
  ctx.save();
  ctx.translate(cx + 26, cy - 34);
  ctx.rotate(0.45);
  ctx.fillRect(-7, -22, 14, 40);
  ctx.fillRect(-9, -26, 18, 6);
  ctx.restore();
  // Giọt acid rơi.
  ctx.beginPath();
  ctx.arc(cx - 30, cy + 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + 30, cy + 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Thanh kim loại bị ăn mòn ở đáy (có vết lõm trắng).
  ctx.fillRect(cx - 44, cy + 22, 88, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cx - 30, cy + 22, 7, 6);
  ctx.fillRect(cx + 4, cy + 22, 7, 6);
  ctx.fillRect(cx + 24, cy + 22, 6, 5);
  ctx.restore();
}

/**
 * Nhãn quấn quanh thân lọ NaOH rắn 500 g (2048×512, tỉ lệ ~4:1 khớp chu vi
 * lọ). Mặt trước (giữa texture, u = 0.5 → hướng +Z): GHS ăn mòn + tên +
 * công thức + M.W./CAS + AR/Net. Hai mép texture gặp nhau ở mặt sau lọ:
 * bảng "Specification (Assay ≥ 96%)" bên trái, "UN 1823 — Corrosive"
 * bên phải. KHÔNG có watermark.
 */
function createNaohWrapLabelTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const fontSans = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  const inkBlack = '#000000';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  // Dải viền đen + vàng cam phía trên, quấn quanh thân lọ.
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, width, 34);
  ctx.fillStyle = '#D97706';
  ctx.fillRect(0, 34, width, 30);

  // Mặt trước: GHS ăn mòn bên trái, chữ bên phải.
  drawCorrosionPictogram(ctx, 620, 290, 92);
  drawChemTextCentered(ctx, 'Sodium hydroxide', 1180, 158, 74, '800', fontSans, inkBlack, 800);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(800, 186);
  ctx.lineTo(1560, 186);
  ctx.stroke();
  drawChemTextCentered(ctx, 'NaOH', 1180, 330, 148, '900', fontSans, inkBlack, 800);
  drawChemTextCentered(ctx, 'M.W.: 40.00  •  CAS: 1310-73-2', 1180, 408, 50, '800', fontSans, inkBlack, 800);
  drawChemTextCentered(ctx, 'AR (Analytical Reagent)  •  Net: 500 g', 1180, 470, 50, '800', fontSans, inkBlack, 800);

  // Mặt sau — mép trái: bảng thông số.
  ctx.strokeStyle = inkBlack;
  ctx.lineWidth = 5;
  ctx.strokeRect(40, 120, 432, 300);
  ctx.fillStyle = inkBlack;
  ctx.font = `800 44px ${fontSans}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Specification', 256, 178);
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 196);
  ctx.lineTo(448, 196);
  ctx.stroke();
  ctx.font = `700 40px ${fontSans}`;
  ctx.fillText('Assay ≥ 96%', 256, 252);
  ctx.fillText('M.W. 40.00', 256, 312);
  ctx.fillText('CAS 1310-73-2', 256, 372);

  // Mặt sau — mép phải: số UN + cảnh báo ăn mòn.
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 6;
  ctx.strokeRect(1576, 150, 432, 230);
  ctx.fillStyle = inkBlack;
  ctx.font = `900 64px ${fontSans}`;
  ctx.fillText('UN 1823', 1792, 252);
  ctx.fillStyle = '#DC2626';
  ctx.font = `800 44px ${fontSans}`;
  ctx.fillText('Corrosive', 1792, 322);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function createChemicalLabelTexture(spec: HoachatChemicalSpec): THREE.CanvasTexture {
  // Nhãn quấn quanh lọ NaOH rắn dùng texture riêng (2048×512).
  if (spec.labelStyle === 'naoh-ar') {
    return createNaohWrapLabelTexture();
  }
  const width = 1024;
  const height = 682;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const s = width / 768;
  ctx.scale(s, s);

  const lw = 768;
  const lh = 512;
  const fontSans = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  const paperBg = '#F4F6F8';
  const inkBlack = '#000000';

  if (spec.labelStyle === 'yellow-border') {
    ctx.fillStyle = paperBg;
    ctx.fillRect(0, 0, lw, lh);
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 12;
    ctx.strokeRect(12, 12, lw - 24, lh - 24);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 22;
    ctx.strokeRect(29, 29, lw - 58, lh - 58);
    ctx.strokeStyle = inkBlack;
    ctx.lineWidth = 5;
    ctx.strokeRect(44, 44, lw - 88, lh - 88);

    drawChemTextCentered(ctx, spec.labelTitle, lw / 2, 148, 72, '800', fontSans, inkBlack, lw - 120);
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(86, 178);
    ctx.lineTo(lw - 86, 178);
    ctx.stroke();

    drawChemTextCentered(ctx, spec.labelFormula, lw / 2, 326, 154, '900', fontSans, inkBlack, lw - 120);
    drawChemTextCentered(ctx, spec.labelAmount, lw / 2, 428, 62, '800', fontSans, inkBlack, lw - 120);
  } else if (spec.labelStyle === 'stb-yellow') {
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(0, 0, lw, lh);
    ctx.strokeStyle = '#713F12';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, lw - 16, lh - 16);

    const badgeX = 24;
    const badgeY = 36;
    const badgeW = 136;
    const badgeH = lh - 72;
    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 12);
    ctx.fill();
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(badgeX + 52, badgeY + 68);
    ctx.lineTo(badgeX + 84, badgeY + 68);
    ctx.moveTo(badgeX + 58, badgeY + 68);
    ctx.lineTo(badgeX + 58, badgeY + 114);
    ctx.lineTo(badgeX + 30, badgeY + 190);
    ctx.lineTo(badgeX + 106, badgeY + 190);
    ctx.lineTo(badgeX + 78, badgeY + 114);
    ctx.lineTo(badgeX + 78, badgeY + 68);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 48px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('STB', badgeX + badgeW / 2, badgeY + 278);
    ctx.fillStyle = '#DBEAFE';
    ctx.font = `700 18px ${fontSans}`;
    ctx.fillText('KHTN LAB', badgeX + badgeW / 2, badgeY + 322);

    const panelX = 178;
    const panelY = 30;
    const panelW = lw - panelX - 24;
    const panelH = lh - 60;
    ctx.fillStyle = paperBg;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 14);
    ctx.fill();
    ctx.strokeStyle = inkBlack;
    ctx.lineWidth = 6;
    ctx.stroke();

    const centerX = panelX + panelW / 2;
    const textMaxW = panelW - 44;
    drawChemTextCentered(ctx, spec.labelTitle, centerX, 144, 68, '800', fontSans, inkBlack, textMaxW);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(panelX + 28, 176);
    ctx.lineTo(panelX + panelW - 28, 176);
    ctx.stroke();

    drawChemTextCentered(ctx, spec.labelFormula, centerX, 322, 134, '900', fontSans, inkBlack, textMaxW);
    drawChemTextCentered(ctx, spec.labelAmount, centerX, 428, 60, '800', fontSans, inkBlack, textMaxW);
  } else if (spec.labelStyle === 'hcl-ghs') {
    ctx.fillStyle = paperBg;
    ctx.fillRect(0, 0, lw, lh);
    ctx.strokeStyle = inkBlack;
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, lw - 28, lh - 28);
    ctx.strokeStyle = inkBlack;
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, lw - 64, lh - 64);

    const textMaxW = lw - 104;
    drawChemTextCentered(ctx, spec.labelTitle, lw / 2, 144, 72, '800', fontSans, inkBlack, textMaxW);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, 178);
    ctx.lineTo(lw - 64, 178);
    ctx.stroke();

    // Công thức + thể tích lấy từ spec (có hỗ trợ chỉ số dưới, vd H₂SO₄):
    // HCl → 'HCl 1 M' / '250 mL'; H₂SO₄ → 'H₂SO₄ 1 M (Loãng)' / '250 mL'.
    drawChemTextCentered(ctx, spec.labelFormula, lw / 2, 314, 128, '900', fontSans, inkBlack, textMaxW);
    if (spec.labelAmount) {
      drawChemTextCentered(ctx, spec.labelAmount, lw / 2, 434, 66, '800', fontSans, inkBlack, textMaxW);
    }

    const cx = 122;
    const cy = 406;
    const halfDiag = 46;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - halfDiag);
    ctx.lineTo(cx + halfDiag, cy);
    ctx.lineTo(cx, cy + halfDiag);
    ctx.lineTo(cx - halfDiag, cy);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#DC2626';
    ctx.lineJoin = 'miter';
    ctx.stroke();

    ctx.fillStyle = inkBlack;
    ctx.beginPath();
    ctx.roundRect(cx - 5.5, cy - 25, 11, 30, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + 17, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = paperBg;
    ctx.fillRect(0, 0, lw, lh);
    ctx.strokeStyle = inkBlack;
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, lw - 28, lh - 28);
    ctx.strokeStyle = inkBlack;
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, lw - 64, lh - 64);

    const textMaxW = lw - 104;
    drawChemTextCentered(ctx, spec.labelTitle, lw / 2, 148, 72, '800', fontSans, inkBlack, textMaxW);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64, 180);
    ctx.lineTo(lw - 64, 180);
    ctx.stroke();

    drawChemTextCentered(ctx, spec.labelFormula, lw / 2, 326, 126, '900', fontSans, inkBlack, textMaxW);
    drawChemTextCentered(ctx, spec.labelAmount, lw / 2, 434, 64, '800', fontSans, inkBlack, textMaxW);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function createPowderBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(128,128,128)';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = Math.floor(80 + Math.random() * 140);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createVaporSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(245, 158, 11, 0.42)');
  grad.addColorStop(0.45, 'rgba(251, 191, 36, 0.20)');
  grad.addColorStop(1, 'rgba(245, 158, 11, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface VaporParticle {
  sprite: THREE.Sprite;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
}

interface HoachatBottleRuntime {
  spec: HoachatChemicalSpec;
  capGroup: THREE.Group;
  capClosedPos: THREE.Vector3;
  capOpenPos: THREE.Vector3;
  capType: 'screw' | 'stopper';
  openProgress: number;
  targetOpen: number;
  liquidGroup?: THREE.Group;
  liquidMeniscusGroup?: THREE.Group;
  liquidBaseY?: number;
  liquidMaxTopY?: number;
  solidFillGroup?: THREE.Object3D;
  solidRestY?: number;
  headspaceSprites?: THREE.Sprite[];
  plumeParticles?: VaporParticle[];
}

function markCapHitRecursive(obj: THREE.Object3D, chemicalId: HoachatChemicalId) {
  obj.traverse((child) => {
    child.userData.chemCapHit = true;
    child.userData.chemicalId = chemicalId;
  });
}

function createRibbedScrewCap(
  radius: number,
  height: number,
  mat: THREE.Material,
  chemicalId: HoachatChemicalId,
): THREE.Group {
  const cap = new THREE.Group();
  const bodyGeo = new THREE.CylinderGeometry(radius, radius * 1.01, height, 36);
  const body = new THREE.Mesh(bodyGeo, mat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  cap.add(body);

  const topGeo = new THREE.CylinderGeometry(radius * 0.9, radius, 0.024, 36);
  const top = new THREE.Mesh(topGeo, mat);
  top.position.y = height + 0.012;
  top.castShadow = true;
  cap.add(top);

  const ribCount = 24;
  const ribGeo = new THREE.BoxGeometry(0.014, height * 0.8, 0.014);
  const ribs = new THREE.InstancedMesh(ribGeo, mat, ribCount);
  for (let i = 0; i < ribCount; i++) {
    const angle = (i / ribCount) * Math.PI * 2;
    _dummy.position.set(
      Math.sin(angle) * radius * 0.995,
      height * 0.5,
      Math.cos(angle) * radius * 0.995,
    );
    _dummy.rotation.set(0, angle, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    ribs.setMatrixAt(i, _dummy.matrix);
  }
  ribs.instanceMatrix.needsUpdate = true;
  ribs.computeBoundingSphere();
  cap.add(ribs);

  // Invisible slightly wider click hitbox so clicking the cap is effortless
  const hitGeo = new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, height * 1.35, 16);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = height * 0.55;
  cap.add(hitMesh);

  markCapHitRecursive(cap, chemicalId);
  return cap;
}

function createJarNeckShadowLiner(
  innerRadius: number,
  bottomY: number,
  topY: number,
): THREE.Mesh {
  const height = topY - bottomY;
  const geo = new THREE.CylinderGeometry(
    innerRadius - 0.002,
    innerRadius - 0.002,
    height,
    36,
    1,
    true,
  );
  const mat = new THREE.MeshBasicMaterial({
    color: 0x090e1a,
    transparent: true,
    opacity: 0.34,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = bottomY + height / 2;
  return mesh;
}

function createNaohPelletFill(
  innerRadius: number,
  baseY: number,
  moundHeight: number,
  mat: THREE.Material,
  pelletCount = 36,
): THREE.Group {
  // Gò viên NaOH trắng đục hình bán cầu, hơi bóng (hút ẩm/chảy rữa).
  const group = new THREE.Group();
  const rFill = innerRadius - 0.004;
  const pts: THREE.Vector2[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = t * rFill;
    const y = baseY + Math.pow(1 - t * t, 1.1) * moundHeight;
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(rFill, baseY - 0.03));
  pts.push(new THREE.Vector2(0, baseY - 0.03));
  const mound = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), mat);
  mound.receiveShadow = true;
  group.add(mound);

  const pelletGeo = new THREE.SphereGeometry(0.016, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const pellets = new THREE.InstancedMesh(pelletGeo, mat, pelletCount);
  for (let i = 0; i < pelletCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const t = Math.sqrt(Math.random()) * 0.92;
    const r = t * rFill;
    const y = baseY + Math.pow(1 - t * t, 1.1) * moundHeight + 0.002;
    _dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    _dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const s = 0.7 + Math.random() * 0.6;
    _dummy.scale.set(s, s * 0.85, s);
    _dummy.updateMatrix();
    pellets.setMatrixAt(i, _dummy.matrix);
  }
  pellets.instanceMatrix.needsUpdate = true;
  pellets.computeBoundingSphere();
  group.add(pellets);
  return group;
}

function createJarPowderFill(
  innerRadius: number,
  baseY: number,
  moundHeight: number,
  mat: THREE.Material,
  crumbCount = 42,
): THREE.Group {
  const group = new THREE.Group();
  const rFill = innerRadius - 0.003;
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = t * rFill;
    const y = baseY + Math.pow(1 - t * t, 1.15) * moundHeight;
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(rFill, baseY - 0.03));
  pts.push(new THREE.Vector2(0, baseY - 0.03));

  const geo = new THREE.LatheGeometry(pts, 36);
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    if (vy >= baseY - 0.002 && Math.hypot(vx, vz) > 0.008) {
      const wobble =
        Math.sin(vx * 42 + vz * 31) * 0.005 +
        Math.cos(vz * 48 - vx * 24) * 0.004;
      posAttr.setY(i, vy + wobble);
    }
  }
  geo.computeVertexNormals();

  const mound = new THREE.Mesh(geo, mat);
  mound.receiveShadow = true;
  mound.castShadow = true;
  group.add(mound);

  const crumbGeo = new THREE.DodecahedronGeometry(0.0085, 0);
  const crumbs = new THREE.InstancedMesh(crumbGeo, mat, crumbCount);
  for (let i = 0; i < crumbCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const t = Math.sqrt(Math.random()) * 0.9;
    const r = t * rFill;
    const y = baseY + Math.pow(1 - t * t, 1.15) * moundHeight + 0.003;
    _dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    _dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    const s = 0.55 + Math.random() * 0.85;
    _dummy.scale.set(s, s * 0.7, s);
    _dummy.updateMatrix();
    crumbs.setMatrixAt(i, _dummy.matrix);
  }
  crumbs.instanceMatrix.needsUpdate = true;
  crumbs.computeBoundingSphere();
  group.add(crumbs);
  return group;
}

function createGroundGlassStopper(
  mat: THREE.Material,
  chemicalId: HoachatChemicalId,
): THREE.Group {
  const group = new THREE.Group();
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, -0.15),
    new THREE.Vector2(0.112, -0.15),
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.155, 0.03),
    new THREE.Vector2(0.095, 0.055),
    new THREE.Vector2(0.095, 0.11),
    new THREE.Vector2(0.19, 0.14),
    new THREE.Vector2(0.19, 0.195),
    new THREE.Vector2(0.165, 0.21),
    new THREE.Vector2(0, 0.21),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 11;
  mesh.castShadow = true;
  group.add(mesh);

  const hitGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.36, 16);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 0.05;
  group.add(hitMesh);

  markCapHitRecursive(group, chemicalId);
  return group;
}

function createMushroomGlassStopper(
  frostedMat: THREE.Material,
  glossyCapMat: THREE.Material,
  chemicalId: HoachatChemicalId,
): THREE.Group {
  const group = new THREE.Group();
  const plugPts: THREE.Vector2[] = [
    new THREE.Vector2(0, -0.15),
    new THREE.Vector2(0.128, -0.15),
    new THREE.Vector2(0.16, 0.025),
    new THREE.Vector2(0.11, 0.025),
    new THREE.Vector2(0, 0.025),
  ];
  const plugGeo = new THREE.LatheGeometry(plugPts, 48);
  const plugMesh = new THREE.Mesh(plugGeo, frostedMat);
  plugMesh.renderOrder = 11;
  plugMesh.castShadow = true;
  group.add(plugMesh);

  const capPts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0.02),
    new THREE.Vector2(0.158, 0.02),
    new THREE.Vector2(0.222, 0.055),
    new THREE.Vector2(0.228, 0.088),
    new THREE.Vector2(0.205, 0.118),
    new THREE.Vector2(0.13, 0.138),
    new THREE.Vector2(0, 0.144),
  ];
  const capGeo = new THREE.LatheGeometry(capPts, 48);
  const capMesh = new THREE.Mesh(capGeo, glossyCapMat);
  capMesh.renderOrder = 12;
  capMesh.castShadow = true;
  group.add(capMesh);

  const hitGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 16);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 0.03;
  group.add(hitMesh);

  markCapHitRecursive(group, chemicalId);
  return group;
}

function createCylindricalLabel(
  radius: number,
  height: number,
  centerY: number,
  tex: THREE.CanvasTexture,
  renderOrder = 4,
  thetaLength?: number,
): THREE.Mesh {
  const theta = thetaLength ?? Math.min(Math.PI * 1.25, (1.5 * height) / radius);
  const geo = new THREE.CylinderGeometry(
    radius,
    radius,
    height,
    64,
    1,
    true,
    -theta / 2,
    theta,
  );
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'bottle_label';
  mesh.position.y = centerY;
  mesh.renderOrder = renderOrder;
  return mesh;
}

export function buildHoachatBottleModel(
  archetype: string,
): THREE.Group {
  const spec = HOACHAT_BY_ARCHETYPE[archetype];
  const outerRoot = new THREE.Group();
  outerRoot.name = archetype;
  if (!spec) return outerRoot;

  const modelRoot = new THREE.Group();
  modelRoot.scale.setScalar(HOACHAT_WORLD_SCALE);
  outerRoot.add(modelRoot);

  const powderBump = createPowderBumpTexture();
  const labelTex = createChemicalLabelTexture(spec);

  const hdpeTranslucent = new THREE.MeshPhysicalMaterial({
    color: 0xd3dde8,
    roughness: 0.44,
    metalness: 0.0,
    clearcoat: 0.1,
    clearcoatRoughness: 0.5,
  });
  const hdpeWhite = new THREE.MeshPhysicalMaterial({
    color: 0xdde4ec,
    roughness: 0.4,
    metalness: 0.0,
    clearcoat: 0.14,
    clearcoatRoughness: 0.4,
  });
  const hdpeNaohWhite = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    metalness: 0.0,
    clearcoat: 0.1,
    clearcoatRoughness: 0.5,
  });
  const naohPelletMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.38,
    metalness: 0.0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.9,
  });
  const capBlackMatte = new THREE.MeshStandardMaterial({
    color: 0x0f141c,
    roughness: 0.6,
    metalness: 0.08,
  });
  const capCreamWhite = new THREE.MeshStandardMaterial({
    color: 0xe3dac5,
    roughness: 0.46,
    metalness: 0.02,
  });
  const capDarkBlue = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.34,
    metalness: 0.08,
  });
  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: 0xcbe0f5,
    transparent: true,
    opacity: 0.24,
    roughness: 0.025,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 1.8,
    ior: 1.52,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const clearWhiteGlass = new THREE.MeshPhysicalMaterial({
    color: 0xf4f8fc,
    transparent: true,
    opacity: 0.25,
    roughness: 0.06,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0,
    envMapIntensity: 1.85,
    ior: 1.52,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const groundGlassStopperMat = new THREE.MeshPhysicalMaterial({
    color: 0xc5d3e3,
    transparent: true,
    opacity: 0.8,
    roughness: 0.32,
    metalness: 0.0,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.4,
    depthWrite: false,
  });
  const frostedGlassNeckMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce5f0,
    transparent: true,
    opacity: 0.86,
    roughness: 0.55,
    metalness: 0.0,
    clearcoat: 0.12,
    envMapIntensity: 1.25,
    depthWrite: false,
  });
  const mushroomCapGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef5fc,
    transparent: true,
    opacity: 0.48,
    roughness: 0.05,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 1.85,
    depthWrite: false,
  });
  const zincMetalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.22,
    envMapIntensity: 1.5,
  });
  const sulfurPowderMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.9,
    metalness: 0.0,
    bumpMap: powderBump,
    bumpScale: 0.024,
  });
  const caco3PowderMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.95,
    metalness: 0.0,
    bumpMap: powderBump,
    bumpScale: 0.016,
  });

  const capGroup = new THREE.Group();
  let capClosedPos = new THREE.Vector3(0, 0.88, 0);
  let capOpenPos = new THREE.Vector3(0.48, 0, 0.08);
  let capType: 'screw' | 'stopper' = 'screw';
  let liquidGroup: THREE.Group | undefined;
  let liquidMeniscusGroup: THREE.Group | undefined;
  let liquidBaseY = 0.03;
  let liquidMaxTopY = 0.56;
  let solidFillGroup: THREE.Object3D | undefined;
  let solidRestY = 0;
  let headspaceSprites: THREE.Sprite[] | undefined;
  let plumeParticles: VaporParticle[] | undefined;

  if (spec.id === 'zn') {
    const r = 0.28;
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(r - 0.02, 0),
      new THREE.Vector2(r, 0.025),
      new THREE.Vector2(r, 0.68),
      new THREE.Vector2(r - 0.015, 0.76),
      new THREE.Vector2(0.185, 0.85),
      new THREE.Vector2(0.185, 0.96),
      new THREE.Vector2(0.16, 0.96),
      new THREE.Vector2(0.16, 0.78),
      new THREE.Vector2(0, 0.78),
    ];
    const bottle = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), hdpeTranslucent);
    bottle.castShadow = true;
    bottle.receiveShadow = true;
    modelRoot.add(bottle);

    modelRoot.add(createJarNeckShadowLiner(0.16, 0.78, 0.955));

    const fillGrp = new THREE.Group();
    const innerFloor = new THREE.Mesh(
      new THREE.CircleGeometry(0.158, 32),
      new THREE.MeshBasicMaterial({ color: 0x334155 }),
    );
    innerFloor.rotation.x = -Math.PI / 2;
    innerFloor.position.y = 0.785;
    fillGrp.add(innerFloor);

    const innerGranGeo = new THREE.DodecahedronGeometry(0.022, 0);
    const innerGranCount = 56;
    const innerGranules = new THREE.InstancedMesh(innerGranGeo, zincMetalMat, innerGranCount);
    const innerTint = new THREE.Color();
    for (let i = 0; i < innerGranCount; i++) {
      const layer = i < 20 ? 0 : i < 40 ? 1 : 2;
      const maxR = layer === 0 ? 0.138 : layer === 1 ? 0.132 : 0.105;
      const angle = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * maxR;
      const y = 0.805 + layer * 0.032 + Math.random() * 0.014;
      _dummy.position.set(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
      _dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      _dummy.scale.set(
        0.78 + Math.random() * 0.6,
        0.48 + Math.random() * 0.45,
        0.78 + Math.random() * 0.6,
      );
      _dummy.updateMatrix();
      innerGranules.setMatrixAt(i, _dummy.matrix);
      const shade = 0.82 + Math.random() * 0.24;
      innerTint.setRGB(shade, shade * 1.01, shade * 1.04);
      innerGranules.setColorAt(i, innerTint);
    }
    innerGranules.instanceMatrix.needsUpdate = true;
    if (innerGranules.instanceColor) innerGranules.instanceColor.needsUpdate = true;
    innerGranules.computeBoundingSphere();
    fillGrp.add(innerGranules);
    modelRoot.add(fillGrp);
    solidFillGroup = fillGrp;

    for (let t = 0; t < 2; t++) {
      const thread = new THREE.Mesh(
        new THREE.TorusGeometry(0.187, 0.008, 8, 32),
        hdpeTranslucent,
      );
      thread.rotation.x = Math.PI / 2;
      thread.position.y = 0.89 + t * 0.036;
      modelRoot.add(thread);
    }

    modelRoot.add(createCylindricalLabel(r + 0.003, 0.48, 0.37, labelTex));
    const cap = createRibbedScrewCap(0.205, 0.17, capBlackMatte, spec.id);
    capGroup.add(cap);
    capClosedPos = new THREE.Vector3(0, 0.85, 0);
    capOpenPos = new THREE.Vector3(0.46, 0, 0.08);
    capType = 'screw';
    capGroup.position.copy(capClosedPos);
    modelRoot.add(capGroup);
  } else if (spec.id === 's') {
    const r = 0.3;
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(r - 0.02, 0),
      new THREE.Vector2(r, 0.025),
      new THREE.Vector2(r, 0.74),
      new THREE.Vector2(r - 0.018, 0.82),
      new THREE.Vector2(0.19, 0.91),
      new THREE.Vector2(0.19, 1.02),
      new THREE.Vector2(0.165, 1.02),
      new THREE.Vector2(0.165, 0.82),
      new THREE.Vector2(0, 0.82),
    ];
    const bottle = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), hdpeWhite);
    bottle.castShadow = true;
    bottle.receiveShadow = true;
    modelRoot.add(bottle);

    modelRoot.add(createJarNeckShadowLiner(0.165, 0.82, 1.015));
    const fillGrp = createJarPowderFill(0.165, 0.87, 0.075, sulfurPowderMat, 40);
    modelRoot.add(fillGrp);
    solidFillGroup = fillGrp;

    for (let t = 0; t < 2; t++) {
      const thread = new THREE.Mesh(
        new THREE.TorusGeometry(0.192, 0.008, 8, 32),
        hdpeWhite,
      );
      thread.rotation.x = Math.PI / 2;
      thread.position.y = 0.95 + t * 0.036;
      modelRoot.add(thread);
    }

    modelRoot.add(createCylindricalLabel(r + 0.003, 0.5, 0.4, labelTex));
    const cap = createRibbedScrewCap(0.21, 0.175, capCreamWhite, spec.id);
    capGroup.add(cap);
    capClosedPos = new THREE.Vector3(0, 0.91, 0);
    capOpenPos = new THREE.Vector3(0.48, 0, 0.08);
    capType = 'screw';
    capGroup.position.copy(capClosedPos);
    modelRoot.add(capGroup);
  } else if (spec.id === 'caco3') {
    const w = 0.56;
    const d = 0.52;
    const rad = 0.09;
    const hw = w / 2;
    const hd = d / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-hw + rad, -hd);
    shape.lineTo(hw - rad, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + rad);
    shape.lineTo(hw, hd - rad);
    shape.quadraticCurveTo(hw, hd, hw - rad, hd);
    shape.lineTo(-hw + rad, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - rad);
    shape.lineTo(-hw, -hd + rad);
    shape.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);
    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.74,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.025,
      bevelSegments: 4,
      curveSegments: 10,
    });
    extrudeGeo.rotateX(-Math.PI / 2);
    extrudeGeo.translate(0, 0.035, 0);
    const body = new THREE.Mesh(extrudeGeo, hdpeWhite);
    body.castShadow = true;
    body.receiveShadow = true;
    modelRoot.add(body);

    const neckPts = [
      new THREE.Vector2(0.24, 0.79),
      new THREE.Vector2(0.195, 0.88),
      new THREE.Vector2(0.195, 1.01),
      new THREE.Vector2(0.165, 1.01),
      new THREE.Vector2(0.165, 0.82),
      new THREE.Vector2(0, 0.82),
    ];
    const neck = new THREE.Mesh(new THREE.LatheGeometry(neckPts, 36), hdpeWhite);
    neck.castShadow = true;
    modelRoot.add(neck);

    modelRoot.add(createJarNeckShadowLiner(0.165, 0.82, 1.005));
    const fillGrp = createJarPowderFill(0.165, 0.865, 0.075, caco3PowderMat, 40);
    modelRoot.add(fillGrp);
    solidFillGroup = fillGrp;

    for (let t = 0; t < 2; t++) {
      const thread = new THREE.Mesh(
        new THREE.TorusGeometry(0.197, 0.008, 8, 32),
        hdpeWhite,
      );
      thread.rotation.x = Math.PI / 2;
      thread.position.y = 0.935 + t * 0.036;
      modelRoot.add(thread);
    }

    const labelGeo = new THREE.PlaneGeometry(0.495, 0.33);
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.set(0, 0.41, hd + 0.026);
    labelMesh.renderOrder = 4;
    modelRoot.add(labelMesh);

    const cap = createRibbedScrewCap(0.215, 0.175, capDarkBlue, spec.id);
    capGroup.add(cap);
    capClosedPos = new THREE.Vector3(0, 0.89, 0);
    capOpenPos = new THREE.Vector3(0.48, 0, 0.08);
    capType = 'screw';
    capGroup.position.copy(capClosedPos);
    modelRoot.add(capGroup);
  } else if (spec.id === 'cuso4' || spec.id === 'br2') {
    const r = 0.285;
    const isCu = spec.id === 'cuso4';
    const fillHeight = isCu ? 0.64 : 0.62;
    liquidBaseY = 0.035;
    liquidMaxTopY = fillHeight;
    const liqR = r - 0.022;

    const liqMat = new THREE.MeshPhysicalMaterial({
      color: isCu ? 0x0369a1 : 0xd97706,
      emissive: isCu ? 0x075985 : 0x92400e,
      emissiveIntensity: isCu ? 0.22 : 0.24,
      transparent: true,
      opacity: 0.94,
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 0.95,
      envMapIntensity: 1.35,
      depthWrite: true,
      side: THREE.FrontSide,
    });
    const menMat = new THREE.MeshPhysicalMaterial({
      color: isCu ? 0x0284c7 : 0xf59e0b,
      emissive: isCu ? 0x0369a1 : 0xb45309,
      emissiveIntensity: 0.2,
      transparent: true,
      opacity: 0.96,
      roughness: 0.02,
      metalness: 0.06,
      clearcoat: 1.0,
      envMapIntensity: 1.55,
      depthWrite: true,
    });

    const liqRoot = new THREE.Group();
    liqRoot.name = 'liquid_surface';
    const liqColGroup = new THREE.Group();
    liqColGroup.name = 'bottle_liquid_cylinder';
    liqColGroup.position.y = liquidBaseY;
    const liqSpan = liquidMaxTopY - liquidBaseY;
    const liqColGeo = new THREE.CylinderGeometry(liqR, liqR * 0.96, liqSpan, 40);
    liqColGeo.translate(0, liqSpan / 2, 0);
    const liqMesh = new THREE.Mesh(liqColGeo, liqMat);
    liqMesh.renderOrder = 2;
    liqColGroup.add(liqMesh);
    liqRoot.add(liqColGroup);

    const menGroup = new THREE.Group();
    menGroup.position.y = liquidMaxTopY;
    const meniscusGeo = new THREE.CircleGeometry(liqR, 40);
    meniscusGeo.rotateX(-Math.PI / 2);
    const meniscus = new THREE.Mesh(meniscusGeo, menMat);
    meniscus.name = 'surface_cap';
    meniscus.renderOrder = 3;
    menGroup.add(meniscus);

    const meniscusRimGeo = new THREE.TorusGeometry(liqR - 0.002, 0.005, 8, 40);
    meniscusRimGeo.rotateX(Math.PI / 2);
    const meniscusRim = new THREE.Mesh(meniscusRimGeo, menMat);
    meniscusRim.position.y = 0.002;
    meniscusRim.renderOrder = 4;
    menGroup.add(meniscusRim);
    liqRoot.add(menGroup);

    modelRoot.add(liqRoot);
    liquidGroup = liqColGroup;
    liquidMeniscusGroup = menGroup;

    const glassPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(r - 0.025, 0),
      new THREE.Vector2(r, 0.03),
      new THREE.Vector2(r, 0.78),
      new THREE.Vector2(r - 0.02, 0.86),
      new THREE.Vector2(0.165, 0.95),
      new THREE.Vector2(0.165, 1.09),
      new THREE.Vector2(0.185, 1.11),
      new THREE.Vector2(0.185, 1.14),
      new THREE.Vector2(0.145, 1.14),
      new THREE.Vector2(0.138, 0.94),
    ];
    const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(glassPts, 48), clearGlass);
    glassMesh.renderOrder = 10;
    glassMesh.castShadow = true;
    modelRoot.add(glassMesh);

    const labelMesh = createCylindricalLabel(r + 0.002, 0.49, 0.41, labelTex, 12);
    modelRoot.add(labelMesh);

    const pouringLip = new THREE.Object3D();
    pouringLip.name = 'pouring_lip';
    pouringLip.position.set(0.18, 1.14, 0);
    modelRoot.add(pouringLip);

    const stopper = createGroundGlassStopper(groundGlassStopperMat, spec.id);
    capGroup.add(stopper);
    capClosedPos = new THREE.Vector3(0, 1.12, 0);
    capOpenPos = new THREE.Vector3(0.45, 0.15, 0.06);
    capType = 'stopper';
    capGroup.position.copy(capClosedPos);
    modelRoot.add(capGroup);

    if (!isCu) {
      const vaporSpriteTex = createVaporSpriteTexture();
      headspaceSprites = [];
      for (let i = 0; i < 5; i++) {
        const sMat = new THREE.SpriteMaterial({
          map: vaporSpriteTex,
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(sMat);
        const angle = (i / 5) * Math.PI * 2;
        sp.position.set(
          Math.cos(angle) * 0.08,
          fillHeight + 0.1 + (i % 3) * 0.07,
          Math.sin(angle) * 0.08,
        );
        sp.scale.set(0.3, 0.2, 1);
        sp.renderOrder = 4;
        modelRoot.add(sp);
        headspaceSprites.push(sp);
      }

      plumeParticles = [];
      for (let i = 0; i < 12; i++) {
        const pMat = new THREE.SpriteMaterial({
          map: vaporSpriteTex,
          color: 0xf59e0b,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(pMat);
        sp.position.set(0, 1.12, 0);
        sp.renderOrder = 14;
        modelRoot.add(sp);
        plumeParticles.push({
          sprite: sp,
          age: (i / 12) * 2.4,
          maxAge: 2.2 + Math.random() * 0.8,
          vx: (Math.random() - 0.5) * 0.06,
          vy: 0.24 + Math.random() * 0.12,
          vz: (Math.random() - 0.5) * 0.06,
          baseScale: 0.16 + Math.random() * 0.12,
        });
      }
    }
  } else if (spec.id === 'hcl' || spec.id === 'h2so4') {
    // Lọ acid loãng 250 mL (HCl 1 M và H₂SO₄ 1 M): cùng dáng lọ thủy tinh
    // trắng nút mài đầu nấm, dung dịch trong suốt không màu, meniscus lõm.
    const r = 0.325;
    const fillHeight = 0.72;
    liquidBaseY = 0.068;
    liquidMaxTopY = fillHeight;
    const liqR = r - 0.026;

    const hclLiquidMat = new THREE.MeshPhysicalMaterial({
      color: 0xe8f4fc,
      transparent: true,
      opacity: 0.25,
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.95,
      envMapIntensity: 1.55,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const hclMeniscusMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f8ff,
      transparent: true,
      opacity: 0.52,
      roughness: 0.02,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      reflectivity: 1.0,
      envMapIntensity: 2.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const liqRoot = new THREE.Group();
    liqRoot.name = 'liquid_surface';
    const liqColGroup = new THREE.Group();
    liqColGroup.name = 'bottle_liquid_cylinder';
    liqColGroup.position.y = liquidBaseY;
    const liqSpan = liquidMaxTopY - liquidBaseY;
    const liqColGeo = new THREE.CylinderGeometry(liqR, liqR * 0.96, liqSpan, 40);
    liqColGeo.translate(0, liqSpan / 2, 0);
    const liqMesh = new THREE.Mesh(liqColGeo, hclLiquidMat);
    liqMesh.renderOrder = 2;
    liqColGroup.add(liqMesh);
    liqRoot.add(liqColGroup);

    const menGroup = new THREE.Group();
    menGroup.position.y = liquidMaxTopY;
    const meniscusPts: THREE.Vector2[] = [];
    const mSteps = 14;
    for (let i = 0; i <= mSteps; i++) {
      const t = i / mSteps;
      meniscusPts.push(new THREE.Vector2(t * liqR, Math.pow(t, 2.8) * 0.018));
    }
    const meniscus = new THREE.Mesh(new THREE.LatheGeometry(meniscusPts, 40), hclMeniscusMat);
    meniscus.name = 'surface_cap';
    meniscus.renderOrder = 3;
    menGroup.add(meniscus);

    const meniscusRimGeo = new THREE.TorusGeometry(liqR - 0.002, 0.0045, 8, 40);
    meniscusRimGeo.rotateX(Math.PI / 2);
    const meniscusRim = new THREE.Mesh(meniscusRimGeo, hclMeniscusMat);
    meniscusRim.position.y = 0.018;
    meniscusRim.renderOrder = 4;
    menGroup.add(meniscusRim);
    liqRoot.add(menGroup);

    modelRoot.add(liqRoot);
    liquidGroup = liqColGroup;
    liquidMeniscusGroup = menGroup;

    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(r - 0.022, r - 0.032, 0.062, 40),
      clearWhiteGlass,
    );
    baseDisc.position.y = 0.031;
    baseDisc.renderOrder = 5;
    modelRoot.add(baseDisc);

    const glassPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(r - 0.03, 0),
      new THREE.Vector2(r, 0.032),
      new THREE.Vector2(r, 0.82),
      new THREE.Vector2(r - 0.015, 0.9),
      new THREE.Vector2(r - 0.06, 0.97),
      new THREE.Vector2(0.185, 1.03),
      new THREE.Vector2(0.185, 1.19),
      new THREE.Vector2(0.212, 1.215),
      new THREE.Vector2(0.212, 1.245),
      new THREE.Vector2(0.162, 1.245),
      new THREE.Vector2(0.155, 1.02),
    ];
    const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(glassPts, 48), clearWhiteGlass);
    glassMesh.renderOrder = 10;
    glassMesh.castShadow = true;
    modelRoot.add(glassMesh);

    const labelMesh = createCylindricalLabel(r + 0.002, 0.54, 0.45, labelTex, 12);
    modelRoot.add(labelMesh);

    const pouringLip = new THREE.Object3D();
    pouringLip.name = 'pouring_lip';
    pouringLip.position.set(0.205, 1.24, 0);
    modelRoot.add(pouringLip);

    const mushroomStopper = createMushroomGlassStopper(
      frostedGlassNeckMat,
      mushroomCapGlassMat,
      spec.id,
    );
    capGroup.add(mushroomStopper);
    capClosedPos = new THREE.Vector3(0, 1.23, 0);
    capOpenPos = new THREE.Vector3(0.49, 0.15, 0.06);
    capType = 'stopper';
    capGroup.position.copy(capClosedPos);
    modelRoot.add(capGroup);
  } else if (spec.id === 'naoh') {
    // Lọ nhựa HDPE trắng đục đựng NaOH rắn 500 g (AR): thân trụ tròn vai
    // bo cong, cổ rộng, nắp vặn đen nhám có vành rộng + gân chống trượt,
    // nhãn quấn quanh thân (trước: tên/công thức/M.W./CAS/AR/Net + GHS ăn
    // mòn; sau: Specification + UN 1823). Viên NaOH trắng đục hình bán cầu.
    const r = 0.355;
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(r - 0.03, 0),
      new THREE.Vector2(r, 0.03),
      new THREE.Vector2(r, 0.86),
      new THREE.Vector2(r - 0.015, 0.94),
      new THREE.Vector2(0.28, 1.02),
      new THREE.Vector2(0.235, 1.08),
      new THREE.Vector2(0.235, 1.24),
      new THREE.Vector2(0.26, 1.25),
      new THREE.Vector2(0.26, 1.28),
      new THREE.Vector2(0.21, 1.28),
      new THREE.Vector2(0.205, 1.06),
      new THREE.Vector2(0, 1.06),
    ];
    const bottle = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), hdpeNaohWhite);
    bottle.castShadow = true;
    bottle.receiveShadow = true;
    modelRoot.add(bottle);

    modelRoot.add(createJarNeckShadowLiner(0.205, 1.06, 1.275));
    const fillGrp = createNaohPelletFill(0.205, 1.0, 0.1, naohPelletMat, 36);
    fillGrp.name = 'naoh_pellet_fill';
    modelRoot.add(fillGrp);
    solidFillGroup = fillGrp;

    for (let t = 0; t < 2; t++) {
      const thread = new THREE.Mesh(
        new THREE.TorusGeometry(0.237, 0.008, 8, 32),
        hdpeNaohWhite,
      );
      thread.rotation.x = Math.PI / 2;
      thread.position.y = 1.16 + t * 0.036;
      modelRoot.add(thread);
    }

    // Nhãn quấn quanh thân lọ (full 2π): mặt trước + mặt sau đều có nội dung.
    modelRoot.add(createCylindricalLabel(r + 0.003, 0.58, 0.5, labelTex, 4, Math.PI * 2));

    const cap = createRibbedScrewCap(0.26, 0.2, capBlackMatte, spec.id);
    // Vành rộng dưới đáy nắp (giống ảnh mẫu).
    const brimGeo = new THREE.CylinderGeometry(0.272, 0.272, 0.018, 36);
    const brim = new THREE.Mesh(brimGeo, capBlackMatte);
    brim.position.y = 0.009;
    brim.castShadow = true;
    cap.add(brim);
    capGroup.add(cap);
    capClosedPos = new THREE.Vector3(0, 1.1, 0);
    capOpenPos = new THREE.Vector3(0.48, 0, 0.08);
    capType = 'screw';
    capGroup.position.copy(capClosedPos);
    modelRoot.add(capGroup);
  }

  outerRoot.userData.__hoachatRuntime = {
    spec,
    capGroup,
    capClosedPos,
    capOpenPos,
    capType,
    openProgress: 0,
    targetOpen: 0,
    liquidGroup,
    liquidMeniscusGroup,
    liquidBaseY,
    liquidMaxTopY,
    solidFillGroup,
    solidRestY,
    headspaceSprites,
    plumeParticles,
  } satisfies HoachatBottleRuntime;

  return outerRoot;
}

export function applyHoachatBottleState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const innerGroup = instanceRoot.getObjectByName(
    HOACHAT_BY_ARCHETYPE[
      Object.keys(HOACHAT_BY_ARCHETYPE).find((k) => Boolean(instanceRoot.getObjectByName(k))) || ''
    ]?.archetype ?? '',
  ) || instanceRoot;
  let rt = innerGroup.userData.__hoachatRuntime as HoachatBottleRuntime | undefined;
  if (!rt) {
    instanceRoot.traverse((ch) => {
      if (!rt && ch.userData?.__hoachatRuntime) {
        rt = ch.userData.__hoachatRuntime as HoachatBottleRuntime;
      }
    });
  }
  if (!rt) return;

  rt.targetOpen = instance.instanceState.capOpen ? 1 : 0;

  if (
    rt.spec.state === 'liquid' &&
    rt.liquidGroup?.scale &&
    rt.liquidMeniscusGroup?.position
  ) {
    const curMl =
      instance.instanceState.liquidLevelMl ??
      instance.instanceState.baseLiquidLevelMl ??
      rt.spec.initialCapacity;
    const frac = THREE.MathUtils.clamp(curMl / Math.max(1, rt.spec.initialCapacity), 0, 1);
    const hasLiq = curMl > 0.25;
    rt.liquidGroup.visible = hasLiq;
    rt.liquidMeniscusGroup.visible = hasLiq;
    if (hasLiq) {
      const safeFrac = Math.max(0.03, frac);
      rt.liquidGroup.scale.set(1, safeFrac, 1);
      const baseY = rt.liquidBaseY ?? 0.035;
      const topY = rt.liquidMaxTopY ?? 0.64;
      rt.liquidMeniscusGroup.position.y = baseY + safeFrac * (topY - baseY);
    }
  } else if (rt.spec.state === 'solid' && rt.solidFillGroup?.position) {
    const curG = instance.instanceState.solidMassG ?? rt.spec.initialCapacity;
    const frac = THREE.MathUtils.clamp(curG / Math.max(1, rt.spec.initialCapacity), 0, 1);
    rt.solidFillGroup.visible = curG > 0.2;
    if (curG > 0.2) {
      rt.solidFillGroup.position.y = -(1 - frac) * 0.22;
    }
  }
}

export function updateHoachatBottlePourVolume(
  instanceRoot: THREE.Object3D,
  currentMl: number,
): void {
  let rt: HoachatBottleRuntime | undefined;
  instanceRoot.traverse((ch) => {
    if (!rt && ch.userData?.__hoachatRuntime) {
      rt = ch.userData.__hoachatRuntime as HoachatBottleRuntime;
    }
  });
  if (
    !rt ||
    rt.spec.state !== 'liquid' ||
    !rt.liquidGroup?.scale ||
    !rt.liquidMeniscusGroup?.position
  ) {
    return;
  }
  const frac = THREE.MathUtils.clamp(currentMl / Math.max(1, rt.spec.initialCapacity), 0, 1);
  const hasLiq = currentMl > 0.25;
  rt.liquidGroup.visible = hasLiq;
  rt.liquidMeniscusGroup.visible = hasLiq;
  if (hasLiq) {
    const safeFrac = Math.max(0.03, frac);
    rt.liquidGroup.scale.set(1, safeFrac, 1);
    const baseY = rt.liquidBaseY ?? 0.035;
    const topY = rt.liquidMaxTopY ?? 0.64;
    rt.liquidMeniscusGroup.position.y = baseY + safeFrac * (topY - baseY);
  }
}

export function stepHoachatBottleAnimation(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance | undefined,
  dt: number,
  elapsed: number,
  isSoftwareGl: boolean,
): boolean {
  let rt: HoachatBottleRuntime | undefined;
  instanceRoot.traverse((ch) => {
    if (!rt && ch.userData?.__hoachatRuntime) {
      rt = ch.userData.__hoachatRuntime as HoachatBottleRuntime;
    }
  });
  if (!rt || !rt.capGroup?.position || !rt.capGroup?.rotation) return false;

  if (instance) {
    rt.targetOpen = instance.instanceState.capOpen ? 1 : 0;
  }

  let moving = false;
  const diff = Math.abs(rt.targetOpen - rt.openProgress);
  if (diff > 0.0015) {
    rt.openProgress = THREE.MathUtils.damp(rt.openProgress, rt.targetOpen, 7.2, dt);
    moving = true;
  } else if (rt.openProgress !== rt.targetOpen) {
    rt.openProgress = rt.targetOpen;
  }

  const p = rt.openProgress;
  if (rt.capType === 'screw') {
    if (p <= 0.45) {
      const t = p / 0.45;
      rt.capGroup.position.set(0, rt.capClosedPos.y + t * 0.24, 0);
      rt.capGroup.rotation.set(0, t * Math.PI * 3.5, 0);
    } else {
      const t = (p - 0.45) / 0.55;
      const smooth = t * t * (3 - 2 * t);
      const liftArc = Math.sin(smooth * Math.PI) * 0.34;
      rt.capGroup.position.set(
        THREE.MathUtils.lerp(0, rt.capOpenPos.x, smooth),
        THREE.MathUtils.lerp(rt.capClosedPos.y + 0.24, rt.capOpenPos.y, smooth) + liftArc,
        THREE.MathUtils.lerp(0, rt.capOpenPos.z, smooth),
      );
      rt.capGroup.rotation.set(0, Math.PI * 3.5, 0);
    }
  } else {
    if (p <= 0.4) {
      const t = p / 0.4;
      rt.capGroup.position.set(0, rt.capClosedPos.y + t * 0.28, 0);
      rt.capGroup.rotation.set(0, 0, 0);
    } else {
      const t = (p - 0.4) / 0.6;
      const smooth = t * t * (3 - 2 * t);
      const liftArc = Math.sin(smooth * Math.PI) * 0.28;
      rt.capGroup.position.set(
        THREE.MathUtils.lerp(0, rt.capOpenPos.x, smooth),
        THREE.MathUtils.lerp(rt.capClosedPos.y + 0.28, rt.capOpenPos.y, smooth) + liftArc,
        THREE.MathUtils.lerp(0, rt.capOpenPos.z, smooth),
      );
      rt.capGroup.rotation.set(0, 0, smooth * 0.14);
    }
  }

  // Bromine vapor animation (headspace drift + plume when cap is open)
  if (!isSoftwareGl && rt.headspaceSprites) {
    rt.headspaceSprites.forEach((sp, idx) => {
      const angle = (idx / 5) * Math.PI * 2 + elapsed * 0.35;
      sp.position.x = Math.cos(angle) * 0.075;
      sp.position.z = Math.sin(angle) * 0.075;
      sp.position.y = 0.6 + (idx % 3) * 0.075 + Math.sin(elapsed * 1.4 + idx) * 0.02;
    });
    if (p > 0.35) moving = true;
  }

  if (!isSoftwareGl && rt.plumeParticles) {
    const isOpenEnough = p > 0.35;
    rt.plumeParticles.forEach((vp) => {
      if (!isOpenEnough) {
        if (vp.sprite.material.opacity > 0.005) {
          vp.sprite.material.opacity = THREE.MathUtils.damp(vp.sprite.material.opacity, 0, 8, dt);
          moving = true;
        } else {
          vp.sprite.material.opacity = 0;
        }
        return;
      }
      moving = true;
      vp.age += dt;
      if (vp.age >= vp.maxAge) {
        vp.age = 0;
        vp.sprite.position.set(
          (Math.random() - 0.5) * 0.08,
          1.12,
          (Math.random() - 0.5) * 0.08,
        );
      }
      const life = vp.age / vp.maxAge;
      vp.sprite.position.x += vp.vx * dt + Math.sin(elapsed * 2 + vp.age * 3) * 0.03 * dt;
      vp.sprite.position.y += vp.vy * dt;
      vp.sprite.position.z += vp.vz * dt;
      const scale = vp.baseScale * (1 + life * 2.2);
      vp.sprite.scale.set(scale, scale, 1);
      const alpha = life < 0.2 ? life / 0.2 : 1 - (life - 0.2) / 0.8;
      vp.sprite.material.opacity = Math.max(0, alpha * 0.42 * p);
    });
  }

  return moving;
}

/**
 * Stainless Steel Double-Ended Lab Chemical Spoon / Spatula ("Muỗng lấy hóa chất Inox")
 * Fits comfortably inside Zn/S/CaCO3 jar mouths and displays scooped chemical granules/powder.
 */
export function buildChemicalSpoonModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'chemical-lab-spoon';

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.88,
    roughness: 0.24,
  });

  // Main slender handle + resting elevation (rests slightly above bench at y = 0.007)
  const stemGeo = new THREE.CylinderGeometry(0.0018, 0.0022, 0.142, 16);
  stemGeo.rotateZ(Math.PI / 2);
  const stem = new THREE.Mesh(stemGeo, steelMat);
  stem.position.set(-0.008, 0.0075, 0);
  stem.castShadow = true;
  root.add(stem);

  // Ribbed grip ferrule near middle
  const gripGeo = new THREE.CylinderGeometry(0.0028, 0.0028, 0.044, 18);
  gripGeo.rotateZ(Math.PI / 2);
  const grip = new THREE.Mesh(gripGeo, new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.2,
  }));
  grip.position.set(-0.028, 0.0075, 0);
  root.add(grip);

  // Flattened spatula paddle at -X end
  const paddleGeo = new THREE.BoxGeometry(0.026, 0.0014, 0.0095);
  const paddle = new THREE.Mesh(paddleGeo, steelMat);
  paddle.position.set(-0.082, 0.0075, 0);
  paddle.castShadow = true;
  root.add(paddle);

  // Shallow concave scoop spoon bowl at +X end (outer width ~1.4 cm -> easily fits 3.3 cm jar necks!)
  const bowlGroup = new THREE.Group();
  bowlGroup.position.set(0.072, 0.0085, 0);
  const bowlGeo = new THREE.SphereGeometry(0.0082, 20, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52);
  const bowlMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.88,
    roughness: 0.22,
    side: THREE.DoubleSide,
  });
  const bowl = new THREE.Mesh(bowlGeo, bowlMat);
  bowl.scale.set(1.42, 0.55, 0.88);
  bowl.castShadow = true;
  bowlGroup.add(bowl);

  // Scooped chemical payload mounts on top of bowl (toggled by spoonSolidType)
  const payloadRoot = new THREE.Group();
  payloadRoot.name = 'spoon_payload_root';

  const znPayload = new THREE.Group();
  znPayload.name = 'spoon_payload_zn';
  const znMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.22 });
  const granGeo = new THREE.DodecahedronGeometry(0.0019, 0);
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Mesh(granGeo, znMat);
    const a = (i / 8) * Math.PI * 2;
    const r = i === 0 ? 0 : 0.0036;
    g.position.set(Math.cos(a) * r * 1.2, 0.0005 + (i === 0 ? 0.0018 : 0), Math.sin(a) * r * 0.8);
    g.scale.set(1.1, 0.65, 1.0);
    znPayload.add(g);
  }
  znPayload.visible = false;
  payloadRoot.add(znPayload);

  const sPayloadGeo = new THREE.SphereGeometry(0.0066, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const sPayload = new THREE.Mesh(
    sPayloadGeo,
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.92 }),
  );
  sPayload.name = 'spoon_payload_s';
  sPayload.scale.set(1.32, 0.72, 0.82);
  sPayload.position.set(0, -0.0005, 0);
  sPayload.visible = false;
  payloadRoot.add(sPayload);

  const caco3Payload = new THREE.Mesh(
    sPayloadGeo,
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 }),
  );
  caco3Payload.name = 'spoon_payload_caco3';
  caco3Payload.scale.set(1.32, 0.72, 0.82);
  caco3Payload.position.set(0, -0.0005, 0);
  caco3Payload.visible = false;
  payloadRoot.add(caco3Payload);

  // Viên NaOH trắng đục hình bán cầu, hơi bóng (múc từ lọ NaOH rắn 500 g).
  const naohPayload = new THREE.Group();
  naohPayload.name = 'spoon_payload_naoh';
  const naohPelletMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.38,
    clearcoat: 0.5,
    clearcoatRoughness: 0.3,
  });
  const naohPelletGeo = new THREE.SphereGeometry(0.0022, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 7; i++) {
    const p = new THREE.Mesh(naohPelletGeo, naohPelletMat);
    const a = (i / 7) * Math.PI * 2;
    const rr = i === 0 ? 0 : 0.0038;
    p.position.set(Math.cos(a) * rr * 1.2, 0.0004 + (i === 0 ? 0.0016 : 0), Math.sin(a) * rr * 0.8);
    naohPayload.add(p);
  }
  naohPayload.visible = false;
  payloadRoot.add(naohPayload);

  // Tái sử dụng — chất rắn thu hồi múc bằng thìa từ bình (đống bột nhỏ
  // theo mẫu sPayloadGeo; màu theo bảng RECOVERED_SOLID_SPECS).
  const recoveredPayloadColors: Array<[string, number]> = [
    ['cu', 0xb45309],
    ['fe', 0x9ca3af],
    ['ag', 0xe5e7eb],
    ['agcl', 0xf8fafc],
    ['agbr', 0xfef08a],
    ['ag2so4', 0xf8fafc],
    ['cuoh2', 0x0d47a1],
    ['caso4', 0xf8fafc],
    ['zns', 0xe7e5e4],
    ['fes', 0x374151],
    ['cus', 0x18181b],
    ['fe3o4', 0x271c19],
    ['zno', 0xf8fafc],
    ['cao', 0xf1f5f9],
    ['p2o5', 0xffffff],
    ['feoh2', 0xbbf7d0],
    ['znoh2', 0xf8fafc],
    ['fecl3', 0x9a3412],
    ['feoh3', 0x7c2d12],
    ['cuo', 0x1f2937],
  ];
  for (const [id, color] of recoveredPayloadColors) {
    const mound = new THREE.Mesh(
      sPayloadGeo,
      new THREE.MeshStandardMaterial({ color, roughness: 0.92 }),
    );
    mound.name = `spoon_payload_${id}`;
    mound.scale.set(1.32, 0.72, 0.82);
    mound.position.set(0, -0.0005, 0);
    mound.visible = false;
    payloadRoot.add(mound);
  }
  // NaCl: tinh thể trắng dạng hạt (giống kẽm).
  const naclPayload = new THREE.Group();
  naclPayload.name = 'spoon_payload_nacl';
  const naclMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.3 });
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Mesh(granGeo, naclMat);
    const a = (i / 8) * Math.PI * 2;
    const r = i === 0 ? 0 : 0.0036;
    g.position.set(Math.cos(a) * r * 1.2, 0.0005 + (i === 0 ? 0.0018 : 0), Math.sin(a) * r * 0.8);
    g.scale.set(1.1, 0.65, 1.0);
    naclPayload.add(g);
  }
  naclPayload.visible = false;
  payloadRoot.add(naclPayload);

  // Phosphor đỏ thẩm dạng bột + hạt mịn (múc từ lọ P đỏ Johnson).
  const pPayload = new THREE.Group();
  pPayload.name = 'spoon_payload_p';
  const pPowderMat = new THREE.MeshStandardMaterial({ color: 0x5c1a15, roughness: 0.95 });
  const pClumpMat = new THREE.MeshStandardMaterial({ color: 0x47120e, roughness: 0.92 });
  const pMound = new THREE.Mesh(sPayloadGeo, pPowderMat);
  pMound.scale.set(1.26, 0.68, 0.8);
  pMound.position.set(0, -0.0004, 0);
  pPayload.add(pMound);
  const pGranGeo = new THREE.DodecahedronGeometry(0.00095, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.3;
    const rad = i < 4 ? i * 0.0008 : 0.0022 + (i % 4) * 0.00085;
    const cl = new THREE.Mesh(pGranGeo, i % 3 === 0 ? pClumpMat : pPowderMat);
    cl.position.set(Math.cos(a) * rad * 1.25, 0.0018 + (i < 4 ? 0.0016 : 0), Math.sin(a) * rad * 0.8);
    cl.rotation.set(i, i * 1.3, i * 0.7);
    cl.scale.set(1.0 + (i % 3) * 0.25, 0.75, 1.0 + ((i + 1) % 3) * 0.25);
    pPayload.add(cl);
  }
  pPayload.visible = false;
  payloadRoot.add(pPayload);

  bowlGroup.add(payloadRoot);
  root.add(bowlGroup);
  return root;
}

export function setSpoonPayloadVisual(
  instanceRoot: THREE.Object3D,
  solidType: string,
  massG = 5,
): void {
  const payloadRoot = instanceRoot.getObjectByName('spoon_payload_root');
  if (payloadRoot) {
    const s = THREE.MathUtils.clamp(0.75 + massG / 16, 0.75, 1.45);
    payloadRoot.scale.set(Math.min(1.22, s), s, Math.min(1.18, s));
  }
  // Bật đúng 1 mesh theo loại chất rắn (gồm cả chất rắn thu hồi).
  const payloadIds = [
    'zn', 's', 'caco3', 'naoh', 'p',
    'cu', 'fe', 'ag', 'agcl', 'agbr', 'ag2so4', 'cuoh2', 'caso4', 'zns', 'fes', 'cus',
    'fe3o4', 'zno', 'cao', 'p2o5', 'feoh2', 'znoh2',
    'nacl', 'fecl3', 'feoh3', 'cuo',
  ];
  for (const id of payloadIds) {
    const obj = instanceRoot.getObjectByName(`spoon_payload_${id}`);
    if (obj) obj.visible = solidType === id;
  }
}

export function applyChemicalSpoonState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const solidType = (instance.instanceState.spoonSolidType ?? 'none') as string;
  const solidMassG = instance.instanceState.spoonSolidMassG ?? 0;
  setSpoonPayloadVisual(instanceRoot, solidType, solidMassG);
}

/**
 * Renders solid granules/powders deposited inside any receiving beaker/dish/flask
 * and animates H2 / CO2 effervescence gas bubbles when mixed with HCl!
 */
export function syncVesselSolidAndReactionFx(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  archetype: string,
): void {
  const solidType = instance.instanceState.vesselSolidType ?? 'none';
  const solidMassG = instance.instanceState.vesselSolidMassG ?? 0;
  const secondSolidType = instance.instanceState.vesselSecondSolidType ?? 'none';
  const secondSolidMassG = instance.instanceState.vesselSecondSolidMassG ?? 0;
  const gasReaction = instance.instanceState.vesselGasReaction ?? 'none';
  const precipitate = instance.instanceState.vesselPrecipitate ?? 'none';
  const progress = THREE.MathUtils.clamp(instance.instanceState.reactionProgress ?? 0, 0, 1);
  const liquidMl = instance.instanceState.liquidLevelMl ?? 0;
  const liquidSubstance = instance.instanceState.liquidSubstance;

  const existing = instanceRoot.getObjectByName('chem_vessel_solid_group');
  // Nhóm chất rắn/kết tủa cũng phải hiện khi chỉ có kết tủa lỏng–lỏng
  // (AgCl, Cu(OH)2) mà không có chất rắn nào trong bình. CaCO₃ + H₂SO₄
  // KHÔNG giữ nhóm hiện sau khi tan hết (không có kết tủa trắng CaSO₄).
  const hasVisibleSolids =
    (solidType !== 'none' && solidMassG > 0.01) ||
    (secondSolidType !== 'none' && secondSolidMassG > 0.01) ||
    precipitate !== 'none';
  if (!hasVisibleSolids) {
    if (existing) existing.visible = false;
  } else {
    let grp = existing;
    if (!grp) {
      grp = new THREE.Group();
      grp.name = 'chem_vessel_solid_group';

      // Fit safely inside narrow & wide vessels (bomex 100ml has r ~0.025m, beaker-250 ~0.032m, dish ~0.034m)
      const scaleR =
        archetype === 'graduated-cylinder'
          ? 0.55
          : archetype === 'beaker-bomex-100'
            ? 0.82
            : 1.05;
      grp.scale.setScalar(scaleR);
      const baseFloorY =
        archetype === 'porcelain-dish' || archetype === 'evaporating-porcelain-dish'
          ? 0.009
          : 0.006;
      grp.position.set(0, baseFloorY, 0);

      // Zn granules layer
      const znGrp = new THREE.Group();
      znGrp.name = 'vessel_solid_zn';
      const znMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.86,
        roughness: 0.25,
      });
      const granGeo = new THREE.DodecahedronGeometry(0.0034, 0);
      for (let i = 0; i < 14; i++) {
        const g = new THREE.Mesh(granGeo, znMat);
        const a = (i / 14) * Math.PI * 2 + (i % 3) * 0.4;
        const r = i < 3 ? i * 0.0035 : 0.008 + ((i * 37) % 10) * 0.0012;
        g.position.set(Math.cos(a) * r, 0.0018, Math.sin(a) * r);
        g.rotation.set(i, i * 1.7, i * 0.6);
        g.scale.set(1.15, 0.55, 1.0);
        znGrp.add(g);
      }
      grp.add(znGrp);

      // S yellow powder mound
      const moundGeo = new THREE.SphereGeometry(0.017, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
      const sMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.92 }),
      );
      sMesh.name = 'vessel_solid_s';
      sMesh.scale.set(1.0, 0.46, 1.0);
      grp.add(sMesh);

      // CaCO3 white powder mound
      const caMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95 }),
      );
      caMesh.name = 'vessel_solid_caco3';
      caMesh.scale.set(1.0, 0.46, 1.0);
      grp.add(caMesh);

      // Cu reddish-brown precipitate (when Zn reacts with CuSO4)
      const cuMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.72, roughness: 0.42 }),
      );
      cuMesh.name = 'vessel_solid_cu';
      cuMesh.scale.set(1.05, 0.35, 1.05);
      grp.add(cuMesh);

      // ZnS white-grey solid left after Zn + S is heated (Zn + S —(t°)→ ZnS)
      const znsMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 }),
      );
      znsMesh.name = 'vessel_solid_zns';
      znsMesh.scale.set(1.05, 0.4, 1.05);
      grp.add(znsMesh);

      // AgCl white precipitate (AgNO3 + HCl → AgCl↓ + HNO3)
      const agclMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
      );
      agclMesh.name = 'vessel_solid_agcl';
      agclMesh.scale.set(1.0, 0.3, 1.0);
      grp.add(agclMesh);

      // AgBr pale yellow precipitate (Br2 + H2O + AgNO3 → AgBr↓ + HBrO + HNO3)
      const agbrMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.92 }),
      );
      agbrMesh.name = 'vessel_solid_agbr';
      agbrMesh.scale.set(1.0, 0.3, 1.0);
      grp.add(agbrMesh);

      // Ag2SO4 sparingly soluble white turbidity/precipitate (concentrated H2SO4 + AgNO3)
      const ag2so4Mesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.94 }),
      );
      ag2so4Mesh.name = 'vessel_solid_ag2so4';
      ag2so4Mesh.scale.set(1.06, 0.22, 1.06);
      grp.add(ag2so4Mesh);

      // CaSO4 white turbidity settling/coating at the bottom
      // (CaCO3 + H2SO4 → CaSO4↓ + CO2↑ + H2O — CaSO4 ít tan bám quanh CaCO3).
      const caso4Mesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.95 }),
      );
      caso4Mesh.name = 'vessel_solid_caso4';
      caso4Mesh.scale.set(1.02, 0.34, 1.02);
      grp.add(caso4Mesh);

      // NaOH white pellets (hemispherical, slightly glossy) — visible as
      // a white pellet mound; shrinks as the pellets dissolve.
      const naohMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          roughness: 0.38,
          clearcoat: 0.5,
          clearcoatRoughness: 0.3,
        }),
      );
      naohMesh.name = 'vessel_solid_naoh';
      naohMesh.scale.set(1.0, 0.42, 1.0);
      grp.add(naohMesh);

      // Cu(OH)2 deep blue gelatinous precipitate (#0D47A1)
      const cuoh2Mesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0x0d47a1, roughness: 0.88 }),
      );
      cuoh2Mesh.name = 'vessel_solid_cuoh2';
      cuoh2Mesh.scale.set(1.05, 0.42, 1.05);
      grp.add(cuoh2Mesh);

      // Ag2O brown-black precipitate (2NaOH + AgNO3 → Ag2O↓ + 2NaNO3 + H2O)
      // AgOH chỉ là chất trung gian không bền — kết tủa thật là Ag2O nâu
      // đen, KHÔNG phải trắng (R22 — Tran quyết 2026-12-03).
      const ag2oMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0x5d3a1a, roughness: 0.9 }),
      );
      ag2oMesh.name = 'vessel_solid_ag2o';
      ag2oMesh.scale.set(1.05, 0.42, 1.05);
      grp.add(ag2oMesh);

      // Phosphor đỏ thẩm dạng bột & hạt mịn trong bình / đĩa thủy tinh
      const pGrp = new THREE.Group();
      pGrp.name = 'vessel_solid_p';
      const pVesselMat = new THREE.MeshStandardMaterial({ color: 0x5c1a15, roughness: 0.94 });
      const pVesselMound = new THREE.Mesh(moundGeo, pVesselMat);
      pVesselMound.scale.set(0.95, 0.42, 0.95);
      pGrp.add(pVesselMound);
      const pClumpGeo = new THREE.DodecahedronGeometry(0.002, 0);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rad = i < 4 ? i * 0.003 : 0.007 + (i % 4) * 0.0025;
        const cl = new THREE.Mesh(pClumpGeo, pVesselMat);
        cl.position.set(Math.cos(a) * rad, 0.0025 + (i < 4 ? 0.003 : 0), Math.sin(a) * rad);
        cl.rotation.set(i, i * 1.5, 0);
        pGrp.add(cl);
      }
      grp.add(pGrp);

      // Thanh / mạt sắt trắng xám ánh kim (Fe)
      const feGrp = new THREE.Group();
      feGrp.name = 'vessel_solid_fe';
      const feMat = new THREE.MeshStandardMaterial({
        color: 0x9ca3af,
        metalness: 0.88,
        roughness: 0.28,
      });
      const feBarGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.026, 12);
      feBarGeo.rotateZ(Math.PI / 2);
      for (let i = 0; i < 4; i++) {
        const bar = new THREE.Mesh(feBarGeo, feMat);
        bar.position.set((i - 1.5) * 0.003, 0.0022 + (i % 2) * 0.002, (i - 1.5) * 0.004);
        bar.rotation.y = i * 0.65;
        feGrp.add(bar);
      }
      grp.add(feGrp);

      // FeS (đen xám, hỗ trợ phát sáng đỏ rực khi tỏa nhiệt)
      const fesMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({
          color: 0x374151,
          roughness: 0.86,
          emissive: 0x000000,
          emissiveIntensity: 0,
        }),
      );
      fesMesh.name = 'vessel_solid_fes';
      fesMesh.scale.set(1.05, 0.42, 1.05);
      grp.add(fesMesh);

      // CuS (đen)
      const cusMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 }),
      );
      cusMesh.name = 'vessel_solid_cus';
      cusMesh.scale.set(1.02, 0.38, 1.02);
      grp.add(cusMesh);

      // CuO (đen)
      const cuoMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.88 }),
      );
      cuoMesh.name = 'vessel_solid_cuo';
      cuoMesh.scale.set(1.02, 0.36, 1.02);
      grp.add(cuoMesh);

      // Fe3O4 (nâu đen)
      const fe3o4Mesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0x271c19, roughness: 0.84 }),
      );
      fe3o4Mesh.name = 'vessel_solid_fe3o4';
      fe3o4Mesh.scale.set(1.02, 0.38, 1.02);
      grp.add(fe3o4Mesh);

      // ZnO (bột trắng)
      const znoMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.94 }),
      );
      znoMesh.name = 'vessel_solid_zno';
      znoMesh.scale.set(1.02, 0.38, 1.02);
      grp.add(znoMesh);

      // CaO (rắn trắng xốp)
      const caoMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.96 }),
      );
      caoMesh.name = 'vessel_solid_cao';
      caoMesh.scale.set(1.0, 0.44, 1.0);
      grp.add(caoMesh);

      // P2O5 (bột trắng mịn bám đáy)
      const p2o5Mesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
      );
      p2o5Mesh.name = 'vessel_solid_p2o5';
      p2o5Mesh.scale.set(1.06, 0.3, 1.06);
      grp.add(p2o5Mesh);

      // Ag (kim loại bạc trắng ánh kim lắng đáy)
      const agMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.92, roughness: 0.18 }),
      );
      agMesh.name = 'vessel_solid_ag';
      agMesh.scale.set(1.02, 0.32, 1.02);
      grp.add(agMesh);

      // Muối AgNO3 khô kết tinh trắng trước khi nhiệt phân thành Ag
      const saltMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }),
      );
      saltMesh.name = 'vessel_solid_agno3_salt';
      saltMesh.scale.set(0.92, 0.28, 0.92);
      grp.add(saltMesh);

      // Kết tủa Fe(OH)2 (trắng xanh nhạt)
      const feoh2Mesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xbbf7d0, roughness: 0.88 }),
      );
      feoh2Mesh.name = 'vessel_solid_feoh2';
      feoh2Mesh.scale.set(1.04, 0.4, 1.04);
      grp.add(feoh2Mesh);

      // Kết tủa Fe(OH)3 (nâu đỏ)
      const feoh3Mesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.9 }),
      );
      feoh3Mesh.name = 'vessel_solid_feoh3';
      feoh3Mesh.scale.set(1.04, 0.42, 1.04);
      grp.add(feoh3Mesh);

      // Kết tủa Zn(OH)2 (keo trắng)
      const znoh2Mesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }),
      );
      znoh2Mesh.name = 'vessel_solid_znoh2';
      znoh2Mesh.scale.set(1.04, 0.38, 1.04);
      grp.add(znoh2Mesh);

      // Fe2O3 (bột đỏ nâu gạch)
      const fe2o3Mesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.9 }),
      );
      fe2o3Mesh.name = 'vessel_solid_fe2o3';
      fe2o3Mesh.scale.set(1.04, 0.38, 1.04);
      grp.add(fe2o3Mesh);

      // Ag2S (kết tủa đen)
      const ag2sMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 }),
      );
      ag2sMesh.name = 'vessel_solid_ag2s';
      ag2sMesh.scale.set(1.02, 0.36, 1.02);
      grp.add(ag2sMesh);

      // CaSO3 / CaCO3 kết tủa trắng
      const caso3Mesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 }),
      );
      caso3Mesh.name = 'vessel_solid_caso3';
      caso3Mesh.scale.set(1.04, 0.36, 1.04);
      grp.add(caso3Mesh);

      const caco3PptMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.92 }),
      );
      caco3PptMesh.name = 'vessel_solid_caco3_ppt';
      caco3PptMesh.scale.set(1.04, 0.36, 1.04);
      grp.add(caco3PptMesh);

      // Vẩn vàng S kết tủa
      const sPrecipMesh = new THREE.Mesh(
        moundGeo,
        new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.94 }),
      );
      sPrecipMesh.name = 'vessel_solid_s_precip';
      sPrecipMesh.scale.set(1.04, 0.34, 1.04);
      grp.add(sPrecipMesh);

      instanceRoot.add(grp);
    }

    // Thin white foam layer floating on the surface (CaCO3 + HCl → CO2↑).
    // Created once on the vessel root (not inside the solid group, so it
    // stays at the liquid surface instead of sinking with the powder).
    let foamGrp = instanceRoot.getObjectByName('chem_vessel_foam');
    if (!foamGrp) {
      foamGrp = new THREE.Group();
      foamGrp.name = 'chem_vessel_foam';
      const foamMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const foamDisc = new THREE.Mesh(new THREE.CircleGeometry(0.02, 24), foamMat);
      foamDisc.rotation.x = -Math.PI / 2;
      foamDisc.name = 'foam_disc';
      foamGrp.add(foamDisc);
      const foamRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.019, 0.0022, 8, 24),
        foamMat,
      );
      foamRim.rotation.x = Math.PI / 2;
      foamRim.name = 'foam_rim';
      foamGrp.add(foamRim);
      foamGrp.visible = false;
      instanceRoot.add(foamGrp);
    }

    grp.visible = true;
    const isCuDeposit = gasReaction === 'zn-cuso4' || gasReaction === 'fe-cuso4';
    const znsDone = gasReaction === 'zn-s-heated' && progress >= 0.5;
    const fesDone = gasReaction === 'fe-s-heated' && progress >= 0.45;
    const cusDone = gasReaction === 'cu-s-heated' && progress >= 0.5;
    const cuoDone = gasReaction === 'cu-o2' && progress >= 0.5;
    const fe3o4Done = gasReaction === 'fe-o2' && progress >= 0.55;
    const znoDone = gasReaction === 'zn-o2' && progress >= 0.55;
    const caoDone = gasReaction === 'caco3-heated' && progress >= 0.5;
    const p2o5Done = gasReaction === 'p-o2-air' && progress >= 0.35;
    const agno3SaltShown = gasReaction === 'agno3-heated' && progress >= 0.42 && progress < 0.72;
    const agno3AgDone = gasReaction === 'agno3-heated' && progress >= 0.72;

    const znGrp = grp.getObjectByName('vessel_solid_zn');
    const feGrp = grp.getObjectByName('vessel_solid_fe');
    const sMesh = grp.getObjectByName('vessel_solid_s');
    const caMesh = grp.getObjectByName('vessel_solid_caco3');
    const cuMesh = grp.getObjectByName('vessel_solid_cu');
    const znsMesh = grp.getObjectByName('vessel_solid_zns');
    const fesMesh = grp.getObjectByName('vessel_solid_fes') as THREE.Mesh | undefined;
    const cusMesh = grp.getObjectByName('vessel_solid_cus');
    const cuoMesh = grp.getObjectByName('vessel_solid_cuo');
    const fe3o4Mesh = grp.getObjectByName('vessel_solid_fe3o4');
    const znoMesh = grp.getObjectByName('vessel_solid_zno');
    const caoMesh = grp.getObjectByName('vessel_solid_cao');
    const p2o5Mesh = grp.getObjectByName('vessel_solid_p2o5');
    const agMesh = grp.getObjectByName('vessel_solid_ag');
    const saltMesh = grp.getObjectByName('vessel_solid_agno3_salt');
    const agclMesh = grp.getObjectByName('vessel_solid_agcl');
    const agbrMesh = grp.getObjectByName('vessel_solid_agbr');
    const ag2so4Mesh = grp.getObjectByName('vessel_solid_ag2so4');
    const cuoh2Mesh = grp.getObjectByName('vessel_solid_cuoh2');
    const ag2oMesh = grp.getObjectByName('vessel_solid_ag2o');
    const feoh2Mesh = grp.getObjectByName('vessel_solid_feoh2');
    const feoh3Mesh = grp.getObjectByName('vessel_solid_feoh3');
    const znoh2Mesh = grp.getObjectByName('vessel_solid_znoh2');
    const fe2o3Mesh = grp.getObjectByName('vessel_solid_fe2o3');
    const ag2sMesh = grp.getObjectByName('vessel_solid_ag2s');
    const caso3Mesh = grp.getObjectByName('vessel_solid_caso3');
    const caco3PptMesh = grp.getObjectByName('vessel_solid_caco3_ppt');
    const sPrecipMesh = grp.getObjectByName('vessel_solid_s_precip');
    const caso4Mesh = grp.getObjectByName('vessel_solid_caso4');
    const naohMesh = grp.getObjectByName('vessel_solid_naoh');
    const pMesh = grp.getObjectByName('vessel_solid_p');

    // Kẽm nhỏ dần khi tan trong HCl / H₂SO₄ / Br2 / H2SO4 đặc / AgNO3 (theo tiến trình phản ứng).
    const znShrink =
      gasReaction === 'zn-hcl' ||
      gasReaction === 'zn-h2so4' ||
      gasReaction === 'zn-br2' ||
      gasReaction === 'zn-h2so4-conc' ||
      gasReaction === 'zn-agno3'
        ? 1 - 0.62 * progress
        : 1;
    // Sắt nhỏ dần khi tan trong acid / CuSO4 / Br2 / AgNO3.
    const feShrink =
      gasReaction === 'fe-hcl' ||
      gasReaction === 'fe-h2so4' ||
      gasReaction === 'fe-cuso4' ||
      gasReaction === 'fe-br2' ||
      gasReaction === 'fe-h2so4-conc' ||
      gasReaction === 'fe-agno3'
        ? 1 - 0.58 * progress
        : 1;
    const cuShrink =
      gasReaction === 'cu-h2so4-conc' || gasReaction === 'cu-agno3' || gasReaction === 'cu-br2'
        ? 1 - 0.55 * progress
        : 1;
    // Viên NaOH nhỏ dần khi tan trong nước / acid / CuSO₄ / Br₂ / AgNO3 / muối.
    const naohShrink = gasReaction.startsWith('naoh-') ? 1 - 0.62 * progress : 1;
    if (naohMesh) {
      naohMesh.visible = solidType === 'naoh';
      const s = Math.max(0.35, naohShrink);
      naohMesh.scale.set(s, 0.42 * s, s);
    }
    // Bột CaCO₃ nhỏ dần khi tan trong HCl; với H₂SO₄ loãng bị lớp CaSO₄ bao bọc nên ngừng tan sớm.
    const caShrink =
      gasReaction === 'caco3-h2so4'
        ? 1 - 0.22 * Math.min(1, progress / 0.55)
        : gasReaction === 'caco3-hcl'
          ? 1 - 0.85 * progress
          : gasReaction === 'caco3-heated'
            ? 1 - 0.45 * progress
            : 1;
    if (znGrp) {
      znGrp.visible = solidType === 'zn' && !isCuDeposit && !znsDone && !znoDone;
      znGrp.scale.setScalar(Math.max(0.35, znShrink));
    }
    if (feGrp) {
      feGrp.visible = solidType === 'fe' && !fesDone && !fe3o4Done;
      feGrp.scale.setScalar(Math.max(0.35, feShrink));
    }
    // Lưu huỳnh: hiện khi là chất rắn chính hoặc chất rắn thứ hai (Fe/Zn/Cu + S), hoặc đang cháy / pứ H2SO4 đặc.
    const sShrink =
      gasReaction === 's-o2' || gasReaction === 's-h2so4-conc'
        ? Math.max(0.12, 1 - 0.88 * progress)
        : 1;
    if (sMesh) {
      sMesh.visible =
        (solidType === 's' || secondSolidType === 's') &&
        !znsDone &&
        !fesDone &&
        !cusDone &&
        !(gasReaction === 's-o2' && progress >= 0.92);
      sMesh.scale.set(sShrink, 0.46 * sShrink, sShrink);
    }
    if (caMesh) {
      caMesh.visible = solidType === 'caco3' && !caoDone;
      const caScale = Math.max(0.08, caShrink);
      caMesh.scale.set(caScale, 0.46 * caScale, caScale);
    }
    if (cuMesh) {
      cuMesh.visible =
        (solidType === 'cu' && !cuoDone && !cusDone) ||
        ((solidType === 'zn' || solidType === 'fe') && isCuDeposit);
      const cs = Math.max(0.35, cuShrink);
      cuMesh.scale.set(1.05 * cs, 0.35 * cs, 1.05 * cs);
    }
    if (znsMesh) znsMesh.visible = znsDone || solidType === 'zns';
    if (fesMesh) {
      fesMesh.visible = fesDone || solidType === 'fes';
      if (fesMesh.material instanceof THREE.MeshStandardMaterial) {
        const glowUntil = Number(instance.instanceState.exothermicGlowUntilMs ?? 0);
        const nowMs = Date.now();
        if (gasReaction === 'fe-s-heated' && (glowUntil > nowMs || (Boolean(instance.instanceState.vesselHeating) && progress > 0.25))) {
          const glowFade = glowUntil > nowMs ? THREE.MathUtils.clamp((glowUntil - nowMs) / 4000, 0.25, 1) : 1;
          fesMesh.material.emissive.setHex(0xff3b00);
          fesMesh.material.emissiveIntensity = 1.45 * glowFade;
        } else {
          fesMesh.material.emissive.setHex(0x000000);
          fesMesh.material.emissiveIntensity = 0;
        }
      }
    }
    if (cusMesh) cusMesh.visible = cusDone || solidType === 'cus';
    if (cuoMesh) cuoMesh.visible = cuoDone || solidType === 'cuo';
    if (fe3o4Mesh) fe3o4Mesh.visible = fe3o4Done || solidType === 'fe3o4';
    if (znoMesh) znoMesh.visible = znoDone || solidType === 'zno';
    if (caoMesh) caoMesh.visible = caoDone || solidType === 'cao';
    if (p2o5Mesh) p2o5Mesh.visible = p2o5Done || solidType === 'p2o5';
    if (saltMesh) saltMesh.visible = agno3SaltShown;
    if (agMesh) {
      agMesh.visible =
        agno3AgDone ||
        solidType === 'ag' ||
        ((gasReaction === 'zn-agno3' || gasReaction === 'cu-agno3' || gasReaction === 'fe-agno3') &&
          progress >= 0.12);
    }
    if (agclMesh) agclMesh.visible = precipitate === 'agcl' || solidType === 'agcl';
    if (agbrMesh) {
      agbrMesh.visible =
        precipitate === 'agbr' ||
        solidType === 'agbr' ||
        instance.instanceState.liquidReaction === 'agno3-br2';
    }
    if (ag2so4Mesh) {
      ag2so4Mesh.visible =
        precipitate === 'ag2so4' ||
        solidType === 'ag2so4' ||
        instance.instanceState.liquidReaction === 'agno3-h2so4-conc';
    }
    if (cuoh2Mesh) {
      cuoh2Mesh.visible =
        precipitate === 'cuoh2' ||
        solidType === 'cuoh2' ||
        gasReaction === 'naoh-cuso4' ||
        gasReaction === 'naoh-cuno32';
      if (cuoh2Mesh instanceof THREE.Mesh && cuoh2Mesh.material instanceof THREE.MeshStandardMaterial) {
        cuoh2Mesh.material.color.setHex(
          instance.instanceState.vesselHeating && precipitate === 'cuoh2' ? 0x1e293b : 0x0d47a1,
        );
      }
    }
    if (ag2oMesh) ag2oMesh.visible = precipitate === 'ag2o' || gasReaction === 'naoh-agno3';
    if (feoh2Mesh) {
      feoh2Mesh.visible =
        precipitate === 'feoh2' ||
        solidType === 'feoh2' ||
        gasReaction === 'naoh-feno32';
      if (
        feoh2Mesh instanceof THREE.Mesh &&
        feoh2Mesh.material instanceof THREE.MeshStandardMaterial
      ) {
        const createdAt = instance.instanceState.feoh2CreatedAtMs;
        if (precipitate === 'feoh2' && typeof createdAt === 'number') {
          const oxT = THREE.MathUtils.clamp((Date.now() - createdAt) / 4000, 0, 1);
          feoh2Mesh.material.color.copy(_feoh2Color).lerp(_feoh3Color, oxT);
        } else {
          feoh2Mesh.material.color.copy(_feoh2Color);
        }
      }
    }
    if (feoh3Mesh) {
      feoh3Mesh.visible =
        precipitate === 'feoh3' ||
        solidType === 'feoh3' ||
        gasReaction === 'naoh-fecl3' ||
        gasReaction === 'naoh-feno33';
    }
    if (znoh2Mesh) {
      // Zn(OH)2 tan một phần khi NaOH rất dư, nhưng mặc định hiển thị kết tủa trắng keo
      znoh2Mesh.visible =
        precipitate === 'znoh2' ||
        solidType === 'znoh2' ||
        gasReaction === 'naoh-znno32';
    }
    if (fe2o3Mesh) {
      fe2o3Mesh.visible =
        solidType === 'fe2o3' ||
        secondSolidType === 'fe2o3' ||
        (instance.instanceState.vesselContents?.solidsG?.['fe2o3'] ?? 0) > 0.005;
    }
    if (ag2sMesh) {
      ag2sMesh.visible =
        precipitate === 'ag2s' ||
        solidType === 'ag2s' ||
        (instance.instanceState.vesselContents?.solidsG?.['ag2s'] ?? 0) > 0.005;
    }
    if (caso3Mesh) {
      caso3Mesh.visible =
        precipitate === 'caso3' ||
        solidType === 'caso3' ||
        (instance.instanceState.vesselContents?.solidsG?.['caso3'] ?? 0) > 0.005;
    }
    if (caco3PptMesh) {
      caco3PptMesh.visible =
        precipitate === 'caco3-ppt' ||
        solidType === 'caco3-ppt' ||
        (instance.instanceState.vesselContents?.solidsG?.['caco3-ppt'] ?? 0) > 0.005;
    }
    if (sPrecipMesh) {
      sPrecipMesh.visible =
        precipitate === 's-precip' ||
        solidType === 's-precip' ||
        (instance.instanceState.vesselContents?.solidsG?.['s-precip'] ?? 0) > 0.005;
    }
    if (pMesh) {
      const pVisible =
        (solidType === 'p' || secondSolidType === 'p') &&
        !(gasReaction === 'p-o2-air' && progress >= 0.85) &&
        !((gasReaction === 'p-h2so4-conc' || gasReaction === 'p-br2') && progress >= 0.9);
      pMesh.visible = pVisible;
      const pShrink =
        gasReaction === 'p-o2-air' || gasReaction === 'p-h2so4-conc' || gasReaction === 'p-br2'
          ? Math.max(0.15, 1 - 0.85 * progress)
          : 1;
      pMesh.scale.setScalar(pShrink);
    }
    // CaCO₃ + H₂SO₄ loãng tạo lớp kết tủa trắng ít tan CaSO₄ bám bọc bề mặt đá vôi.
    if (caso4Mesh) {
      caso4Mesh.visible =
        precipitate === 'caso4' ||
        solidType === 'caso4' ||
        (gasReaction === 'caco3-h2so4' && progress >= 0.12);
    }

    // Bột S không thấm nước: khi cho vào nước hoặc dung dịch mà không phản ứng thì
    // nổi lơ lửng một phần trên mặt thoáng thay vì chìm xuống đáy.
    const sFloating =
      (solidType === 's' || secondSolidType === 's') &&
      liquidMl > 0.3 &&
      gasReaction === 'none' &&
      liquidSubstance !== undefined;
    const surfaceY = 0.007 + THREE.MathUtils.clamp(0.015 + liquidMl * 0.00045, 0.018, 0.075);
    const baseFloorY =
      archetype === 'porcelain-dish' || archetype === 'evaporating-porcelain-dish'
        ? 0.009
        : 0.006;
    grp.position.y = sFloating ? baseFloorY + surfaceY * 0.85 : baseFloorY;

    // Lớp bọt trắng mỏng trên mặt thoáng (CaCO3 + HCl): hiện lúc sủi mạnh
    // rồi tan dần theo tiến trình phản ứng.
    foamGrp = instanceRoot.getObjectByName('chem_vessel_foam');
    if (foamGrp) {
      const showFoam = gasReaction === 'caco3-hcl' && progress < 0.6;
      foamGrp.visible = showFoam;
      if (showFoam) {
        foamGrp.position.y = baseFloorY + surfaceY;
        foamGrp.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            const mat = child.material as THREE.MeshBasicMaterial;
            mat.opacity = 0.85 * (1 - progress / 0.6);
          }
        });
      }
    }

    const massScale = THREE.MathUtils.clamp(
      0.75 + Math.max(solidMassG, secondSolidMassG) / 20,
      0.75,
      1.35,
    );
    const scaleBase =
      archetype === 'graduated-cylinder'
        ? 0.55
        : archetype === 'beaker-bomex-100'
          ? 0.82
          : 1.05;
    grp.scale.setScalar(scaleBase * massScale);
  }

  // Dry cut Na piece placed by tweezers onto dry dish / filter paper / beaker
  const dryNaPiece = Boolean(instance.instanceState.vesselDryNaPiece);
  const naReactionActive = typeof instance.instanceState.vesselNaH2OStartedAtSec === 'number';
  let dryNaMesh = instanceRoot.getObjectByName('vessel_na_dry_piece') as THREE.Mesh | undefined;
  if (dryNaPiece && !naReactionActive) {
    if (!dryNaMesh) {
      dryNaMesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.0072, 0),
        new THREE.MeshPhysicalMaterial({
          color: 0xcbd5e1,
          metalness: 0.78,
          roughness: 0.24,
          clearcoat: 0.78,
          clearcoatRoughness: 0.14,
          envMapIntensity: 1.45,
        }),
      );
      dryNaMesh.name = 'vessel_na_dry_piece';
      dryNaMesh.scale.set(1.12, 0.86, 0.92);
      instanceRoot.add(dryNaMesh);
    }
    const dryFloorY =
      archetype === 'white-paper'
        ? 0.0055
        : archetype === 'watch-glass-dish'
          ? 0.009
          : archetype === 'porcelain-dish' ||
              archetype === 'evaporating-porcelain-dish' ||
              archetype === 'crystallizing-dish' ||
              archetype === 'petri-dish'
            ? 0.008
            : 0.011;
    dryNaMesh.position.set(0, dryFloorY, 0);
    dryNaMesh.visible = true;
  } else if (dryNaMesh) {
    dryNaMesh.visible = false;
  }

  // Gas bubble particles (H2, CO2, SO2, H2S, NO) — stop when the reaction is done (or CaSO4 passivates CaCO3).
  let bubbleGrp = instanceRoot.getObjectByName('chem_vessel_bubbles');
  const reactionDone = progress >= 0.98 || (gasReaction === 'caco3-h2so4' && progress >= 0.6);
  const cascadeGas = instance.instanceState.vesselCascadeGasFx ?? 'none';
  const cascadeGasActive =
    cascadeGas !== 'none' &&
    cascadeGas !== 'h2-pop' &&
    (instance.instanceState.vesselCascadeGasUntilMs ?? 0) > Date.now();
  const activeGas =
    ((gasReaction === 'zn-hcl' ||
      gasReaction === 'zn-h2so4' ||
      gasReaction === 'zn-naoh-aq' ||
      gasReaction === 'caco3-hcl' ||
      gasReaction === 'caco3-h2so4' ||
      gasReaction === 'fe-hcl' ||
      gasReaction === 'fe-h2so4' ||
      gasReaction === 'cu-h2so4-conc' ||
      gasReaction === 'fe-h2so4-conc' ||
      gasReaction === 'zn-h2so4-conc' ||
      gasReaction === 's-h2so4-conc' ||
      gasReaction === 'p-h2so4-conc') &&
      !reactionDone) ||
    cascadeGasActive;
  if (!activeGas) {
    if (bubbleGrp) bubbleGrp.visible = false;
  } else {
    if (!bubbleGrp) {
      bubbleGrp = new THREE.Group();
      bubbleGrp.name = 'chem_vessel_bubbles';
      const bGeo = new THREE.SphereGeometry(0.0018, 10, 8);
      const bMat = new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.72,
      });
      for (let i = 0; i < 16; i++) {
        const b = new THREE.Mesh(bGeo, bMat);
        const angle = (i / 16) * Math.PI * 2;
        const rad = 0.004 + (i % 4) * 0.0038;
        b.userData = {
          baseX: Math.cos(angle) * rad,
          baseZ: Math.sin(angle) * rad,
          phase: i / 16,
          speed: 0.9 + (i % 5) * 0.22,
        };
        bubbleGrp.add(b);
      }
      instanceRoot.add(bubbleGrp);
    }
    bubbleGrp.visible = true;
  }
}

function ensureVesselNaReactionGroup(instanceRoot: THREE.Object3D): THREE.Group {
  const existing = instanceRoot.getObjectByName('vessel_na_reaction_group');
  if (existing instanceof THREE.Group) return existing;

  const grp = new THREE.Group();
  grp.name = 'vessel_na_reaction_group';
  grp.visible = false;

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.0058, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.75,
      roughness: 0.18,
      emissive: 0xffb347,
      emissiveIntensity: 0.48,
    }),
  );
  ball.name = 'vessel_na_ball';
  grp.add(ball);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.0078, 0.024, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffaa22,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  flame.name = 'vessel_na_flame';
  flame.position.set(0, 0.014, 0);
  grp.add(flame);

  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.0072, 10, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    puff.name = `vessel_na_smoke_${i}`;
    grp.add(puff);
  }

  instanceRoot.add(grp);
  return grp;
}

/**
 * Animates a Na metal chunk skittering on the water surface of any receiving
 * vessel (beaker, flask, cylinder, basin, porcelain dish) when dropped via
 * metal tongs in sandbox mode.
 */
export function stepVesselNaH2OAnimation(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  archetype: string,
  nowSec: number,
): boolean {
  const startSec = instance.instanceState.vesselNaH2OStartedAtSec;
  if (typeof startSec !== 'number') {
    const grp = instanceRoot.getObjectByName('vessel_na_reaction_group');
    if (grp) grp.visible = false;
    return false;
  }

  const REACTION_DURATION_SEC = 6.5;
  const elapsed = Math.max(0, nowSec - startSec);
  const progress = Math.min(1, elapsed / REACTION_DURATION_SEC);

  if (progress >= 1) {
    const grp = instanceRoot.getObjectByName('vessel_na_reaction_group');
    if (grp) grp.visible = false;
    return false;
  }

  const grp = ensureVesselNaReactionGroup(instanceRoot);
  grp.visible = true;

  const liqMl = instance.instanceState.liquidLevelMl ?? 0;
  let surfaceY = 0.007 + THREE.MathUtils.clamp(0.015 + liqMl * 0.00045, 0.018, 0.075);
  const cap = instanceRoot.getObjectByName('surface_cap');
  if (cap) {
    instanceRoot.updateWorldMatrix(true, false);
    cap.getWorldPosition(_naSurfaceTmp);
    surfaceY = Math.max(0.008, _naSurfaceTmp.y - instanceRoot.position.y);
  } else if (archetype === 'glass-basin') {
    surfaceY = 0.036;
  } else if (archetype === 'petri-dish' || archetype === 'porcelain-dish' || archetype === 'evaporating-porcelain-dish') {
    surfaceY = 0.016;
  }

  const rMax =
    archetype === 'graduated-cylinder'
      ? 0.012
      : archetype === 'beaker-bomex-100'
        ? 0.019
        : archetype === 'glass-basin'
          ? 0.052
          : 0.024;

  const t = nowSec * 5.2;
  const amp = rMax * (1 - 0.15 * progress);
  const bx = Math.sin(t * 1.9 + 0.4) * amp * 0.85 + Math.cos(t * 3.1) * amp * 0.25;
  const bz = Math.cos(t * 2.3) * amp * 0.85 + Math.sin(t * 2.7) * amp * 0.25;

  const ball = grp.getObjectByName('vessel_na_ball') as THREE.Mesh | undefined;
  const flame = grp.getObjectByName('vessel_na_flame') as THREE.Mesh | undefined;

  if (ball) {
    const ballScale = Math.max(0.18, 1 - progress * 0.85);
    ball.position.set(bx, surfaceY + 0.002 * ballScale, bz);
    ball.scale.setScalar(ballScale);
  }

  if (flame) {
    const showFlame = progress > 0.05 && progress < 0.82;
    flame.visible = showFlame;
    if (showFlame) {
      const flicker = 0.82 + 0.36 * Math.sin(nowSec * 36);
      flame.position.set(bx, surfaceY + 0.013 * flicker, bz);
      flame.scale.set(0.85 * flicker, flicker, 0.85 * flicker);
    }
  }

  for (let i = 0; i < 4; i++) {
    const puff = grp.getObjectByName(`vessel_na_smoke_${i}`) as THREE.Mesh | undefined;
    if (!puff) continue;
    const frac = (nowSec * 0.72 + i * 0.25) % 1;
    puff.position.set(
      bx + Math.sin(nowSec * 3.5 + i * 1.4) * 0.008 * frac,
      surfaceY + 0.01 + frac * 0.068,
      bz + Math.cos(nowSec * 2.8 + i * 1.2) * 0.008 * frac,
    );
    puff.scale.setScalar(0.55 + frac * 1.2);
    const mat = puff.material as THREE.MeshBasicMaterial;
    mat.opacity = Math.max(0, 0.36 * (1 - frac) * (1 - progress * 0.5));
  }

  return true;
}

export function stepVesselReactionBubbles(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  dt: number,
  elapsed: number,
): boolean {
  const bubbleGrp = instanceRoot.getObjectByName('chem_vessel_bubbles');
  if (!bubbleGrp || !bubbleGrp.visible) return false;
  const liqMl = instance.instanceState.liquidLevelMl ?? 0;
  const maxRise = THREE.MathUtils.clamp(0.015 + liqMl * 0.00045, 0.018, 0.075);
  const gasRx = instance.instanceState.vesselGasReaction;
  const rxP = THREE.MathUtils.clamp(instance.instanceState.reactionProgress ?? 0, 0, 1);
  let speedMul = 1.0;
  if (gasRx === 'caco3-hcl') {
    speedMul = 1.55;
  } else if (gasRx === 'caco3-h2so4') {
    speedMul = rxP < 0.25 ? 1.55 : Math.max(0.25, 1.55 * (1 - (rxP - 0.25) / 0.35));
  } else if (gasRx === 'zn-hcl' || gasRx === 'zn-h2so4' || gasRx === 'zn-h2so4-conc') {
    speedMul = 1.35;
  } else if (gasRx === 'fe-hcl' || gasRx === 'fe-h2so4') {
    speedMul = 0.85;
  }
  if (instance.instanceState.vesselHeating) {
    speedMul *= 1.55;
  }

  bubbleGrp.children.forEach((ch, idx) => {
    const ud = ch.userData as { baseX: number; baseZ: number; phase: number; speed: number };
    ud.phase = (ud.phase + dt * ud.speed * speedMul) % 1;
    const t = ud.phase;
    ch.position.set(
      ud.baseX + Math.sin(elapsed * 7 + idx) * 0.0015,
      0.007 + t * maxRise,
      ud.baseZ + Math.cos(elapsed * 6 + idx) * 0.0015,
    );
    const s = 0.65 + t * 0.65;
    ch.scale.setScalar(s);
  });
  return true;
}

interface ZnsFlashRuntime {
  light: THREE.PointLight;
  smoke: THREE.Sprite[];
  smokeAge: number[];
  flame: THREE.Mesh;
  sparks: THREE.Mesh[];
  sparkAge: number[];
  depositWall: THREE.Mesh;
  fading: number;
}

function getZnsFlashRuntime(instanceRoot: THREE.Object3D): ZnsFlashRuntime {
  const ud = instanceRoot.userData as Record<string, unknown>;
  let rt = ud.__znsFlash as ZnsFlashRuntime | undefined;
  if (rt) return rt;
  const light = new THREE.PointLight(0xbfefff, 0, 0.9, 1.6);
  light.position.set(0, 0.065, 0);
  instanceRoot.add(light);

  // Flame cone (ngọn lửa xanh nhạt S + O2 hoặc sáng rực P/Fe)
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.011, 0.032, 12),
    new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  flame.name = 'chem_vessel_reaction_flame';
  flame.position.set(0, 0.028, 0);
  flame.visible = false;
  instanceRoot.add(flame);

  // Lớp P2O5 trắng bám nhẹ trên thành bình thủy tinh khi đốt P
  const depositWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.023, 0.022, 0.065, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  depositWall.name = 'chem_vessel_p2o5_wall_deposit';
  depositWall.position.set(0, 0.044, 0);
  depositWall.visible = false;
  instanceRoot.add(depositWall);

  // Tia lửa nhỏ bắn ra khi đốt Fe ở nhiệt độ cao
  const sparks: THREE.Mesh[] = [];
  const sparkAge: number[] = [];
  const sparkGeo = new THREE.SphereGeometry(0.0014, 6, 6);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xfdba74,
    transparent: true,
    opacity: 0,
  });
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Mesh(sparkGeo, sparkMat);
    sp.visible = false;
    instanceRoot.add(sp);
    sparks.push(sp);
    sparkAge.push(i / 8);
  }

  // White radial-gradient sprite (khói trắng / khí SO2 / NO2 đổi tint qua material.color)
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = 128;
  smokeCanvas.height = 128;
  const sctx = smokeCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.26)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const smokeTex = new THREE.CanvasTexture(smokeCanvas);
  smokeTex.colorSpace = THREE.SRGBColorSpace;
  const smoke: THREE.Sprite[] = [];
  const smokeAge: number[] = [];
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(0, 0.09, 0);
    sp.scale.set(0.02, 0.02, 1);
    sp.renderOrder = 15;
    instanceRoot.add(sp);
    smoke.push(sp);
    smokeAge.push(i / 10);
  }
  rt = { light, smoke, smokeAge, flame, sparks, sparkAge, depositWall, fading: 1 };
  ud.__znsFlash = rt;
  return rt;
}

/**
 * Hiệu ứng đốt / đun nóng / khí bay ra cho các phản ứng Nhóm 1, Nhóm 2,
 * nhiệt phân AgNO3 và H2SO4 đặc nóng (0 GC per-frame allocations).
 */
export function stepTubeReactionFx(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  dt: number,
  elapsed: number,
): boolean {
  const reaction = instance.instanceState.vesselGasReaction ?? 'none';
  const progress = THREE.MathUtils.clamp(instance.instanceState.reactionProgress ?? 0, 0, 1);
  const heating = Boolean(instance.instanceState.vesselHeating);
  const exothermicActive =
    reaction === 'fe-s-heated' &&
    Number(instance.instanceState.exothermicGlowUntilMs ?? 0) > Date.now();

  const cascadeGas = instance.instanceState.vesselCascadeGasFx ?? 'none';
  const cascadeFumeActive =
    (cascadeGas === 'no-to-no2' ||
      cascadeGas === 'no2' ||
      cascadeGas === 'so2' ||
      cascadeGas === 'h2s' ||
      cascadeGas === 'h2-pop') &&
    (instance.instanceState.vesselCascadeGasUntilMs ?? 0) > Date.now();

  const isHeatOrFumeReaction =
    reaction === 'zn-s-heated' ||
    reaction === 'fe-s-heated' ||
    reaction === 'cu-s-heated' ||
    reaction === 's-o2' ||
    reaction === 'p-o2-air' ||
    reaction === 'cu-o2' ||
    reaction === 'fe-o2' ||
    reaction === 'zn-o2' ||
    reaction === 'caco3-heated' ||
    reaction === 'agno3-heated' ||
    reaction === 'cu-h2so4-conc' ||
    reaction === 'fe-h2so4-conc' ||
    reaction === 'zn-h2so4-conc' ||
    reaction === 's-h2so4-conc' ||
    reaction === 'p-h2so4-conc' ||
    reaction === 's-br2-heated' ||
    reaction === 's-naoh-heated';

  const active =
    (isHeatOrFumeReaction && ((heating && progress < 1) || exothermicActive)) ||
    cascadeFumeActive;

  const rt = getZnsFlashRuntime(instanceRoot);
  if (!active) {
    rt.flame.visible = false;
    rt.sparks.forEach((s) => {
      s.visible = false;
    });
    if (rt.depositWall.visible && reaction !== 'p-o2-air') {
      rt.depositWall.visible = false;
    }
    if (rt.light.intensity > 0.01 || rt.smoke.some((s) => s.material.opacity > 0.01)) {
      rt.fading = Math.max(0, rt.fading - dt * 1.5);
      rt.light.intensity = 0;
      rt.smoke.forEach((s) => {
        s.material.opacity *= Math.max(0, 1 - dt * 2);
      });
      return rt.fading > 0;
    }
    rt.light.intensity = 0;
    return false;
  }

  rt.fading = 1;
  let moving = false;

  // 1. Ánh sáng & ngọn lửa đặc trưng theo từng phản ứng
  const flameMat = rt.flame.material as THREE.MeshBasicMaterial;
  if (reaction === 's-o2') {
    rt.light.color.setHex(0x60a5fa);
    rt.light.intensity = progress > 0.05 ? 2.4 + Math.sin(elapsed * 18) * 0.45 : 0.4;
    rt.flame.visible = progress > 0.05 && progress < 0.96;
    flameMat.color.setHex(0x60a5fa);
    flameMat.opacity = 0.78;
    const flick = 0.85 + 0.25 * Math.sin(elapsed * 24);
    rt.flame.scale.set(0.95 * flick, 1.0 * flick, 0.95 * flick);
    moving = true;
  } else if (reaction === 'p-o2-air') {
    rt.light.color.setHex(0xfef08a);
    rt.light.intensity = progress > 0.04 ? 8.5 + Math.sin(elapsed * 22) * 1.2 : 1.5;
    rt.flame.visible = progress > 0.04 && progress < 0.92;
    flameMat.color.setHex(0xfef9c3);
    flameMat.opacity = 0.92;
    const flick = 1.05 + 0.3 * Math.sin(elapsed * 28);
    rt.flame.scale.set(1.1 * flick, 1.35 * flick, 1.1 * flick);
    // Bám khói trắng P2O5 trên thành thủy tinh
    rt.depositWall.visible = progress >= 0.2;
    (rt.depositWall.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(
      (progress - 0.2) * 0.48,
      0,
      0.38,
    );
    moving = true;
  } else if (reaction === 'zn-s-heated') {
    rt.light.color.setHex(0xbfefff);
    const flashT = progress / 0.3;
    rt.light.intensity =
      flashT <= 0 ? 0 : flashT < 1 ? Math.sin(flashT * Math.PI * 0.5) * 7 : Math.max(0, 7 * (1 - (flashT - 1) * 1.6));
    rt.flame.visible = false;
  } else if (reaction === 'fe-s-heated') {
    rt.light.color.setHex(0xff4500);
    const glowRemaining = exothermicActive
      ? THREE.MathUtils.clamp((Number(instance.instanceState.exothermicGlowUntilMs ?? 0) - Date.now()) / 4000, 0.2, 1)
      : progress > 0.2
        ? 0.9
        : 0.2;
    rt.light.intensity = 3.8 * glowRemaining + Math.sin(elapsed * 14) * 0.3;
    rt.flame.visible = false;
    moving = true;
  } else if (reaction === 'fe-o2') {
    rt.light.color.setHex(0xff7a18);
    rt.light.intensity = 3.4 + Math.sin(elapsed * 16) * 0.5;
    rt.flame.visible = false;
    // Tia lửa bắn ra khi sắt cháy nóng đỏ
    rt.sparks.forEach((sp, i) => {
      sp.visible = progress > 0.15;
      rt.sparkAge[i] = (rt.sparkAge[i] + dt * (1.2 + (i % 3) * 0.35)) % 1;
      const a = rt.sparkAge[i];
      const ang = (i / rt.sparks.length) * Math.PI * 2 + elapsed * 1.5;
      sp.position.set(
        Math.cos(ang) * a * 0.026,
        0.02 + Math.sin(a * Math.PI) * 0.032,
        Math.sin(ang) * a * 0.026,
      );
      (sp.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - a);
    });
    moving = true;
  } else if (reaction === 'cu-o2' || reaction === 'zn-o2') {
    rt.light.color.setHex(reaction === 'zn-o2' ? 0xf8fafc : 0xff4500);
    rt.light.intensity = reaction === 'zn-o2' ? 2.6 : 1.6;
    rt.flame.visible = false;
  } else {
    rt.light.intensity = 0;
    rt.flame.visible = false;
  }

  if (reaction !== 'fe-o2') {
    rt.sparks.forEach((s) => {
      s.visible = false;
    });
  }

  // 2. Khói / khí bay lên (P2O5 trắng dày, SO2 mờ, NO2/NO->NO2 nâu đỏ ở miệng bình, ZnO trắng nhẹ...)
  const smokeColorHex =
    (reaction === 'agno3-heated' && progress >= 0.42) ||
    (cascadeFumeActive && (cascadeGas === 'no-to-no2' || cascadeGas === 'no2'))
      ? 0x9a3412
      : reaction === 's-o2' || (cascadeFumeActive && cascadeGas === 'so2')
        ? 0xdbeafe
        : cascadeFumeActive && cascadeGas === 'h2s'
          ? 0xfef9c3
          : 0xffffff;
  const smokeDensity =
    cascadeFumeActive
      ? cascadeGas === 'no-to-no2' || cascadeGas === 'no2'
        ? 0.8
        : 0.45
      : reaction === 'p-o2-air'
        ? 0.85
        : reaction === 'agno3-heated'
          ? progress >= 0.42
            ? 0.78
            : 0.25
          : reaction === 'zn-s-heated' || reaction === 'fe-s-heated' || reaction === 'zn-o2'
            ? 0.55
            : reaction === 'cu-o2' || reaction === 'fe-o2'
              ? 0
              : 0.42;

  if (smokeDensity <= 0.01) {
    rt.smoke.forEach((s) => {
      s.material.opacity = 0;
    });
  } else {
    rt.smoke.forEach((sp, i) => {
      rt.smokeAge[i] = (rt.smokeAge[i] + dt * (reaction === 'p-o2-air' ? 0.4 : 0.28)) % 1;
      const age = rt.smokeAge[i];
      const baseMouthY = cascadeFumeActive && cascadeGas === 'no-to-no2' ? 0.088 : 0.065;
      sp.position.set(
        Math.sin(age * 9 + i * 1.7) * 0.008,
        baseMouthY + age * 0.1,
        Math.cos(age * 7 + i) * 0.008,
      );
      const scaleBase = reaction === 'p-o2-air' ? 0.032 : 0.02;
      const scale = scaleBase + age * (reaction === 'p-o2-air' ? 0.075 : 0.05);
      sp.scale.set(scale, scale, 1);
      sp.material.color.setHex(smokeColorHex);
      sp.material.opacity = Math.max(
        0,
        smokeDensity * (1 - age) * (cascadeFumeActive || progress < 0.92 ? 1 : 0.45),
      );
      if (sp.material.opacity > 0.01) moving = true;
    });
  }

  if (rt.light.intensity > 0.01) moving = true;
  return moving;
}
