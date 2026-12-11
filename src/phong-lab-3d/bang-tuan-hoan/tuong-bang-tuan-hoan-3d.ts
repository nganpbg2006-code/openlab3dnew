import * as THREE from 'three';
import {
  PERIODIC_COLORS,
  PERIODIC_ELEMENTS,
  PeriodicElementData,
  PeriodicFilterKey,
  ROMAN_NUMERALS,
} from './du-lieu-bang-tuan-hoan';
import { drawElementIllustration } from './minh-hoa-bang-tuan-hoan';

/**
 * Right-wall mounting constants for OpenLab 3D room (14m x 10m x 4.2m):
 * Inner face of room_wall_right is at X = +6.95 m.
 */
export const PERIODIC_WALL_SCALE = 0.215;
export const PERIODIC_WALL_BOARD_W = 17.54;
export const PERIODIC_WALL_BOARD_H = 12.45;
export const PERIODIC_WALL_BOARD_D = 0.18;
export const PERIODIC_WALL_POS_X = 6.95 - PERIODIC_WALL_BOARD_D * PERIODIC_WALL_SCALE;
export const PERIODIC_WALL_POS_Y = 2.28;
export const PERIODIC_WALL_POS_Z = -0.25;

export interface PeriodicTableTileUserData {
  isPeriodicTableTile: true;
  periodicElement: PeriodicElementData;
  baseZ: number;
  targetZ: number;
  frontMat: THREE.MeshStandardMaterial;
  sideMat: THREE.MeshStandardMaterial;
}

export interface PeriodicTableWallHandle {
  group: THREE.Group;
  tileMeshes: THREE.Mesh[];
  boardInteractiveMeshes: THREE.Object3D[];
  tileMap: Map<number, THREE.Mesh>;
  setHoveredMesh: (mesh: THREE.Mesh | null) => boolean;
  setSelectedZ: (z: number | null) => void;
  setFilter: (category: PeriodicFilterKey, searchQuery: string) => void;
  stepAnimation: (dt: number) => boolean;
  getTileWorldCenter: (z: number, out: THREE.Vector3) => boolean;
  getBoardWorldCenter: (out: THREE.Vector3) => void;
  dispose: () => void;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const test = cur ? `${cur} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = words[i];
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function createTileTexture(
  el: PeriodicElementData,
  maxAniso: number,
  isSoftwareGl: boolean,
): THREE.CanvasTexture {
  const scaleFactor = isSoftwareGl ? 0.75 : 1.0;
  const w = Math.round(320 * scaleFactor);
  const h = Math.round(400 * scaleFactor);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scaleFactor, scaleFactor);

  const vw = 320;
  const vh = 400;
  const padX = 12;
  const maxTextW = vw - padX * 2; // 296px strict text width limit

  // Rich, distinct group background color
  ctx.fillStyle = el.color;
  ctx.fillRect(0, 0, vw, vh);

  // Subtle 3D bevel shading
  const topBevel = ctx.createLinearGradient(0, 0, 0, vh * 0.26);
  topBevel.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  topBevel.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topBevel;
  ctx.fillRect(4, 4, vw - 8, vh * 0.26);

  const botBevel = ctx.createLinearGradient(0, vh * 0.8, 0, vh);
  botBevel.addColorStop(0, 'rgba(15, 23, 42, 0)');
  botBevel.addColorStop(1, 'rgba(15, 23, 42, 0.16)');
  ctx.fillStyle = botBevel;
  ctx.fillRect(4, vh * 0.8, vw - 8, vh * 0.2 - 4);

  // Crisp dark border around tile
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, vw - 5, vh - 5);

  // BAND 1: Top-left Symbol & Top-right Atomic Number
  ctx.fillStyle = '#0f172a';
  ctx.textBaseline = 'middle';

  ctx.font = '800 28px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(el.symbol, padX + 2, 26);

  ctx.font = '800 26px Inter, Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(el.z), vw - padX - 2, 26);

  // BAND 2: Element Name with strict auto-scaling
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0f172a';
  let nameSize = 31;
  ctx.font = `800 ${nameSize}px Inter, Arial, sans-serif`;
  while (ctx.measureText(el.name).width > maxTextW && nameSize > 16) {
    nameSize -= 1;
    ctx.font = `800 ${nameSize}px Inter, Arial, sans-serif`;
  }
  ctx.fillText(el.name, vw / 2, 65);

  if (!el.isSuperheavy) {
    // BAND 3: Strictly clipped Large Crisp Illustration
    ctx.save();
    ctx.beginPath();
    ctx.rect(14, 88, 292, 228);
    ctx.clip();
    drawElementIllustration(ctx, el.z, vw / 2, 202, 102);
    ctx.restore();

    // BAND 4: Wrapped Usage Caption with auto-scaling
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let useFont = 21;
    let lines: string[] = [];
    while (useFont >= 14) {
      ctx.font = `700 ${useFont}px Inter, Arial, sans-serif`;
      lines = wrapTextLines(ctx, el.use, maxTextW);
      const tooWide = lines.some((ln) => ctx.measureText(ln).width > maxTextW);
      if (lines.length <= 2 && !tooWide) break;
      useFont -= 1;
    }
    if (lines.length > 2) {
      lines = [lines[0], lines.slice(1).join(' ')];
      while (ctx.measureText(lines[1]).width > maxTextW && useFont > 12) {
        useFont -= 1;
        ctx.font = `700 ${useFont}px Inter, Arial, sans-serif`;
      }
    }
    const lineH = useFont + 5;
    const bandCenterY = 356;
    const startY = bandCenterY - ((lines.length - 1) * lineH) / 2;
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, vw / 2, startY + idx * lineH);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPlaceholderTileTexture(
  rangeText: string,
  titleText: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const w = 320;
  const h = 400;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = PERIODIC_COLORS.transition;
  ctx.fillRect(0, 0, w, h);

  const topBevel = ctx.createLinearGradient(0, 0, 0, h * 0.28);
  topBevel.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
  topBevel.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topBevel;
  ctx.fillRect(4, 4, w - 8, h * 0.28);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, w - 5, h - 5);

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 36px Inter, Arial, sans-serif';
  ctx.fillText(rangeText, w / 2, 72);

  ctx.font = '800 34px Inter, Arial, sans-serif';
  const lines = wrapTextLines(ctx, titleText, w - 36);
  lines.forEach((ln, i) => {
    ctx.fillText(ln, w / 2, 195 + i * 42);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBoardBackingTexture(
  boardW: number,
  boardH: number,
  tileW: number,
  tileH: number,
  gapX: number,
  gapY: number,
  gridOriginX: number,
  gridOriginY: number,
  maxAniso: number,
  isSoftwareGl: boolean,
): THREE.CanvasTexture {
  const cw = isSoftwareGl ? 2048 : 3072;
  const ch = Math.round(cw * (boardH / boardW));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  const sf = cw / 3072;
  ctx.scale(sf, sf);
  const vw = 3072;
  const vh = Math.round(vw * (boardH / boardW));

  // Crisp matte off-white chart background
  ctx.fillStyle = '#fcfdfe';
  ctx.fillRect(0, 0, vw, vh);

  const toPxX = (x: number) => ((x + boardW / 2) / boardW) * vw;
  const toPxY = (y: number) => ((boardH / 2 - y) / boardH) * vh;
  const colCenterX = (col: number) => toPxX(gridOriginX + (col - 1) * (tileW + gapX));
  const rowCenterY = (row: number) => toPxY(gridOriginY - (row - 1) * (tileH + gapY));

  // 1. Main Blue Title at top (faithful to reference image & HTML spec)
  ctx.fillStyle = '#0c6e9e';
  ctx.font = '800 108px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('The Periodic Table of the Elements, in Pictures', vw / 2, toPxY(boardH / 2 - 0.62));

  // 2. Group Labels (Roman Numerals I through XVIII)
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const drawGroupLabel = (col: number, rowAbove: number, lines: string[]) => {
    const x = colCenterX(col);
    const baseY = rowCenterY(rowAbove) + (tileH / boardH) * vh * 0.42;
    for (let i = 0; i < lines.length; i++) {
      const isRomanLine = i === lines.length - 1;
      ctx.font = isRomanLine
        ? '800 35px Inter, Arial, sans-serif'
        : '700 31px Inter, Arial, sans-serif';
      const y = baseY - (lines.length - 1 - i) * 39;
      ctx.fillText(lines[i], x, y);
    }
  };

  drawGroupLabel(1, 0, ['Alkali', 'Metals', 'Group I']);
  drawGroupLabel(2, 1, ['Alkali', 'Earth', 'Metals', 'II']);
  drawGroupLabel(13, 1, ['Boron', 'Group', 'XIII']);
  drawGroupLabel(14, 1, ['Carbon', 'Group', 'XIV']);
  drawGroupLabel(15, 1, ['Nitrogen', 'Group', 'XV']);
  drawGroupLabel(16, 1, ['Oxygen', 'Group', 'XVI']);
  drawGroupLabel(17, 1, ['Halogens', 'XVII']);
  drawGroupLabel(18, 0, ['Noble', 'Gases', 'XVIII']);

  // Transition Metals spanning III..XII
  const tmCenterX = (colCenterX(3) + colCenterX(12)) / 2;
  const tmY = rowCenterY(3) - (tileH / boardH) * vh * 0.05;
  ctx.font = '800 38px Inter, Arial, sans-serif';
  ctx.fillText('Transition Metals', tmCenterX, tmY);

  const numY = rowCenterY(3) + (tileH / boardH) * vh * 0.38;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(colCenterX(3) - 65, tmY + 26);
  ctx.lineTo(colCenterX(12) + 65, tmY + 26);
  ctx.stroke();

  ctx.font = '800 36px Inter, Arial, sans-serif';
  for (let g = 3; g <= 12; g++) {
    ctx.fillText(ROMAN_NUMERALS[g], colCenterX(g), numY);
  }

  // 3. Period Numbers (1..7 on left & right)
  const leftPeriodX = colCenterX(1) - (tileW / boardW) * vw * 0.85;
  const rightPeriodX = colCenterX(18) + (tileW / boardW) * vw * 0.85;
  ctx.font = '700 32px Inter, Arial, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.textBaseline = 'middle';
  for (let p = 1; p <= 7; p++) {
    const py = rowCenterY(p);
    ctx.fillText(String(p), leftPeriodX, py);
    ctx.fillText(String(p), rightPeriodX, py);
  }

  // "← Periods" vertical label at top-left
  ctx.save();
  ctx.translate(leftPeriodX, rowCenterY(0.25));
  ctx.rotate(-Math.PI / 2);
  ctx.font = '700 28px Inter, Arial, sans-serif';
  ctx.fillText('← Periods', 0, 0);
  ctx.restore();

  // Period 8 subtle reference ("8" and "119 120 121...")
  ctx.fillStyle = '#64748b';
  ctx.font = '600 28px Inter, Arial, sans-serif';
  const p8y = rowCenterY(7.68);
  ctx.fillText('8', leftPeriodX, p8y);
  ctx.font = '600 24px Inter, Arial, sans-serif';
  ctx.fillText('119', colCenterX(1) + 40, p8y - 12);
  ctx.fillText('120', colCenterX(2) + 40, p8y - 12);
  ctx.fillText('121...', colCenterX(3) + 12, p8y - 12);

  // 4. Lanthanides & Actinides side labels + right period numbers 6, 7
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 34px Inter, Arial, sans-serif';
  ctx.textAlign = 'right';
  const fLabelX = colCenterX(4) - (tileW / boardW) * vw * 0.72;
  const lanY = rowCenterY(8.35);
  const actY = rowCenterY(9.35);
  ctx.fillText('Rare', fLabelX, lanY - 38);
  ctx.fillText('Earth', fLabelX, lanY);
  ctx.fillText('Metals', fLabelX, lanY + 38);

  ctx.fillText('Actinide', fLabelX, actY - 18);
  ctx.fillText('Metals', fLabelX, actY + 22);

  ctx.textAlign = 'center';
  ctx.fillText('6', rightPeriodX, lanY);
  ctx.fillText('7', rightPeriodX, actY);

  // 5. Footer credit
  ctx.fillStyle = '#475569';
  ctx.font = '600 26px Inter, Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(
    '© 2005-2016 Keith Enevoldsen  •  elements.wlonk.com  •  Creative Commons Attribution-ShareAlike 4.0  •  3D Lab Edition',
    colCenterX(18) + 60,
    vh - 42,
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBannerOverlayTexture(
  title: string,
  subtitle: string,
  widthPx: number,
  heightPx: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, widthPx, heightPx);

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (title) {
    ctx.font = '800 54px Inter, Arial, sans-serif';
    ctx.fillText(title, widthPx / 2, heightPx * 0.38);
    ctx.font = '600 34px Inter, Arial, sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText(subtitle, widthPx / 2, heightPx * 0.76);
  } else {
    ctx.font = '600 32px Inter, Arial, sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText(subtitle, widthPx / 2, heightPx * 0.62);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the complete wall-mounted 3D Periodic Table of the Elements,
 * mounted flush on the right wall of the OpenLab 3D room.
 */
export function buildPeriodicTableWall3D(
  maxAniso = 8,
  isSoftwareGl = false,
): PeriodicTableWallHandle {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'interactive_periodic_table_wall_group';

  // Mount prominently & flush on the right wall (x = 6.95 m), facing inward (-X)
  rootGroup.position.set(PERIODIC_WALL_POS_X, PERIODIC_WALL_POS_Y, PERIODIC_WALL_POS_Z);
  rootGroup.rotation.y = -Math.PI / 2;
  rootGroup.scale.setScalar(PERIODIC_WALL_SCALE);

  const effectiveAniso = isSoftwareGl ? 1 : Math.min(16, Math.max(1, maxAniso));

  // Local board coordinates (matching 320x400 tile aspect ratio)
  const tileW = 0.86;
  const tileH = 1.075;
  const tileD = 0.09;
  const gapX = 0.03;
  const gapY = 0.03;

  const gridW = 18 * tileW + 17 * gapX; // 15.99
  const boardW = PERIODIC_WALL_BOARD_W; // 17.54
  const boardH = PERIODIC_WALL_BOARD_H; // 12.45
  const boardD = PERIODIC_WALL_BOARD_D; // 0.18

  const gridOriginX = -gridW / 2 + tileW / 2;
  const gridOriginY = boardH / 2 - 2.02;

  const getGridPosition = (col: number, row: number) => ({
    x: gridOriginX + (col - 1) * (tileW + gapX),
    y: gridOriginY - (row - 1) * (tileH + gapY),
  });

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const boardInteractiveMeshes: THREE.Object3D[] = [];

  // 1. Backing Panel
  const backingTex = createBoardBackingTexture(
    boardW,
    boardH,
    tileW,
    tileH,
    gapX,
    gapY,
    gridOriginX,
    gridOriginY,
    effectiveAniso,
    isSoftwareGl,
  );
  disposableTexs.push(backingTex);

  const backingSideMat = new THREE.MeshStandardMaterial({
    color: '#d8e0e8',
    roughness: 0.45,
    metalness: 0.15,
  });
  const backingFrontMat = new THREE.MeshStandardMaterial({
    map: backingTex,
    roughness: 0.52,
    metalness: 0.02,
  });
  disposableMats.push(backingSideMat, backingFrontMat);

  const backingGeo = new THREE.BoxGeometry(boardW, boardH, boardD);
  disposableGeos.push(backingGeo);

  const backingMesh = new THREE.Mesh(backingGeo, [
    backingSideMat,
    backingSideMat,
    backingSideMat,
    backingSideMat,
    backingFrontMat,
    backingSideMat,
  ]);
  backingMesh.name = 'periodic_table_backing';
  backingMesh.position.z = -boardD / 2;
  backingMesh.receiveShadow = true;
  backingMesh.castShadow = !isSoftwareGl;
  backingMesh.userData = { isPeriodicTableBoard: true };
  rootGroup.add(backingMesh);
  boardInteractiveMeshes.push(backingMesh);

  // 2. Brushed Aluminum Frame & Corner Brackets
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#c2cdd8',
    roughness: 0.28,
    metalness: 0.82,
  });
  const bracketMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.36,
    metalness: 0.68,
  });
  disposableMats.push(frameMat, bracketMat);

  const ft = 0.18;
  const fd = 0.28;

  const hBarGeo = new THREE.BoxGeometry(boardW + ft * 2, ft, fd);
  const vBarGeo = new THREE.BoxGeometry(ft, boardH, fd);
  const cornerGeo = new THREE.BoxGeometry(ft * 1.45, ft * 1.45, fd + 0.04);
  disposableGeos.push(hBarGeo, vBarGeo, cornerGeo);

  const topBar = new THREE.Mesh(hBarGeo, frameMat);
  topBar.position.set(0, boardH / 2 + ft / 2, -0.02);
  topBar.castShadow = !isSoftwareGl;
  topBar.userData = { isPeriodicTableBoard: true };

  const botBar = new THREE.Mesh(hBarGeo, frameMat);
  botBar.position.set(0, -boardH / 2 - ft / 2, -0.02);
  botBar.castShadow = !isSoftwareGl;
  botBar.userData = { isPeriodicTableBoard: true };

  const leftBar = new THREE.Mesh(vBarGeo, frameMat);
  leftBar.position.set(-boardW / 2 - ft / 2, 0, -0.02);
  leftBar.castShadow = !isSoftwareGl;
  leftBar.userData = { isPeriodicTableBoard: true };

  const rightBar = new THREE.Mesh(vBarGeo, frameMat);
  rightBar.position.set(boardW / 2 + ft / 2, 0, -0.02);
  rightBar.castShadow = !isSoftwareGl;
  rightBar.userData = { isPeriodicTableBoard: true };

  rootGroup.add(topBar, botBar, leftBar, rightBar);
  boardInteractiveMeshes.push(topBar, botBar, leftBar, rightBar);

  const cornerCoords: Array<[number, number]> = [
    [-boardW / 2 - ft / 2, boardH / 2 + ft / 2],
    [boardW / 2 + ft / 2, boardH / 2 + ft / 2],
    [-boardW / 2 - ft / 2, -boardH / 2 - ft / 2],
    [boardW / 2 + ft / 2, -boardH / 2 - ft / 2],
  ];
  cornerCoords.forEach(([cx, cy]) => {
    const br = new THREE.Mesh(cornerGeo, bracketMat);
    br.position.set(cx, cy, -0.02);
    rootGroup.add(br);
  });

  // 3. Overhead Sleek LED Gallery Light Bar + Soft Museum Light
  const ledHousingGeo = new THREE.BoxGeometry(boardW * 0.72, 0.12, 0.24);
  const ledStripGeo = new THREE.BoxGeometry(boardW * 0.68, 0.035, 0.12);
  const armGeo = new THREE.BoxGeometry(0.09, 0.09, 0.78);
  const postGeo = new THREE.BoxGeometry(0.09, 0.36, 0.09);
  disposableGeos.push(ledHousingGeo, ledStripGeo, armGeo, postGeo);

  const ledStripMat = new THREE.MeshBasicMaterial({ color: '#f8fdff' });
  disposableMats.push(ledStripMat);

  const ledHousing = new THREE.Mesh(ledHousingGeo, bracketMat);
  ledHousing.position.set(0, boardH / 2 + 0.42, 0.65);

  const ledStrip = new THREE.Mesh(ledStripGeo, ledStripMat);
  ledStrip.position.set(0, boardH / 2 + 0.355, 0.65);

  [-boardW * 0.28, boardW * 0.28].forEach((ax) => {
    const arm = new THREE.Mesh(armGeo, frameMat);
    arm.position.set(ax, boardH / 2 + 0.42, 0.3);
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(ax, boardH / 2 + 0.24, -0.04);
    rootGroup.add(arm, post);
  });
  rootGroup.add(ledHousing, ledStrip);

  // Soft gallery lights mounted in front of the right-wall Periodic Table so all 118 tiles stay crisp & vivid
  const galleryLightLeft = new THREE.PointLight('#fffdf9', 2.05, 7.5, 1.35);
  galleryLightLeft.position.set(-4.2, 2.2, 7.5);
  const galleryLightRight = new THREE.PointLight('#f8fcff', 2.05, 7.5, 1.35);
  galleryLightRight.position.set(4.2, 2.2, 7.5);
  rootGroup.add(galleryLightLeft, galleryLightRight);

  // 4. All 118 Interactive 3D Element Tiles
  const tileGeo = new THREE.BoxGeometry(tileW, tileH, tileD);
  disposableGeos.push(tileGeo);

  const tileMeshes: THREE.Mesh[] = [];
  const tileMap = new Map<number, THREE.Mesh>();

  PERIODIC_ELEMENTS.forEach((el) => {
    const frontTex = createTileTexture(el, effectiveAniso, isSoftwareGl);
    disposableTexs.push(frontTex);

    const sideMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(el.color).multiplyScalar(0.72),
      roughness: 0.38,
      metalness: 0.12,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.32,
      metalness: 0.05,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
    });
    disposableMats.push(sideMat, frontMat);

    const mesh = new THREE.Mesh(tileGeo, [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      frontMat,
      sideMat,
    ]);
    const pos = getGridPosition(el.col, el.row);
    mesh.name = `periodic_tile_${el.z}_${el.symbol}`;
    mesh.position.set(pos.x, pos.y, tileD / 2);
    mesh.castShadow = false;
    mesh.receiveShadow = true;

    const uData: PeriodicTableTileUserData = {
      isPeriodicTableTile: true,
      periodicElement: el,
      baseZ: tileD / 2,
      targetZ: tileD / 2,
      frontMat,
      sideMat,
    };
    mesh.userData = uData;
    rootGroup.add(mesh);
    tileMeshes.push(mesh);
    tileMap.set(el.z, mesh);
  });

  // 5. Two Placeholder Tiles (57-71 Rare Earth Metals & 89-103 Actinide Metals)
  const placeholders = [
    { col: 3, row: 6, range: '57 - 71', title: 'Rare Earth Metals', cat: 'lanthanide' },
    { col: 3, row: 7, range: '89 - 103', title: 'Actinide Metals', cat: 'actinide' },
  ];
  placeholders.forEach((ph) => {
    const tex = createPlaceholderTileTexture(ph.range, ph.title, effectiveAniso);
    disposableTexs.push(tex);

    const sideMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(PERIODIC_COLORS.transition).multiplyScalar(0.76),
      roughness: 0.44,
      metalness: 0.1,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.42,
      metalness: 0.04,
    });
    disposableMats.push(sideMat, frontMat);

    const mesh = new THREE.Mesh(tileGeo, [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      frontMat,
      sideMat,
    ]);
    const pos = getGridPosition(ph.col, ph.row);
    mesh.position.set(pos.x, pos.y, tileD / 2);
    mesh.receiveShadow = true;
    mesh.userData = { isPeriodicTableBoard: true, isPlaceholder: true, cat: ph.cat };
    rootGroup.add(mesh);
    boardInteractiveMeshes.push(mesh);
  });

  // 6. Spanning Banners over Superheavy (104-118) & Trans-californium (99-103)
  const shStartX = getGridPosition(4, 7).x - tileW / 2;
  const shEndX = getGridPosition(18, 7).x + tileW / 2;
  const shW = shEndX - shStartX;
  const shBannerTex = createBannerOverlayTexture(
    'Superheavy Elements',
    'radioactive, never found in nature, no uses except atomic research',
    1800,
    220,
    effectiveAniso,
  );
  disposableTexs.push(shBannerTex);

  const shBannerMat = new THREE.MeshBasicMaterial({
    map: shBannerTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const shBannerGeo = new THREE.PlaneGeometry(shW, tileH * 0.56);
  disposableMats.push(shBannerMat);
  disposableGeos.push(shBannerGeo);

  const shBanner = new THREE.Mesh(shBannerGeo, shBannerMat);
  shBanner.position.set(
    (shStartX + shEndX) / 2,
    getGridPosition(4, 7).y - tileH * 0.16,
    tileD + 0.012,
  );
  rootGroup.add(shBanner);

  const tcStartX = getGridPosition(14, 9.35).x - tileW / 2;
  const tcEndX = getGridPosition(18, 9.35).x + tileW / 2;
  const tcW = tcEndX - tcStartX;
  const tcBannerTex = createBannerOverlayTexture(
    '',
    'radioactive, never found in nature, no uses except atomic research',
    1200,
    180,
    effectiveAniso,
  );
  disposableTexs.push(tcBannerTex);

  const tcBannerMat = new THREE.MeshBasicMaterial({
    map: tcBannerTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const tcBannerGeo = new THREE.PlaneGeometry(tcW, tileH * 0.48);
  disposableMats.push(tcBannerMat);
  disposableGeos.push(tcBannerGeo);

  const tcBanner = new THREE.Mesh(tcBannerGeo, tcBannerMat);
  tcBanner.position.set(
    (tcStartX + tcEndX) / 2,
    getGridPosition(14, 9.35).y - tileH * 0.2,
    tileD + 0.012,
  );
  rootGroup.add(tcBanner);

  // Interactive runtime state
  let hoveredMesh: THREE.Mesh | null = null;
  let selectedZ: number | null = null;
  let activeCategory: PeriodicFilterKey = 'all';
  let activeSearch = '';

  const matchesFilter = (el: PeriodicElementData): boolean => {
    const catOk = activeCategory === 'all' || el.cat === activeCategory;
    if (!catOk) return false;
    if (!activeSearch) return true;
    const q = activeSearch.toLowerCase();
    return (
      el.symbol.toLowerCase().includes(q) ||
      el.name.toLowerCase().includes(q) ||
      el.use.toLowerCase().includes(q) ||
      String(el.z) === q
    );
  };

  const updateTileTargets = () => {
    const hasFilter = activeCategory !== 'all' || activeSearch.length > 0;
    let anySuperheavyActive = false;

    for (let i = 0; i < tileMeshes.length; i++) {
      const mesh = tileMeshes[i];
      const uData = mesh.userData as PeriodicTableTileUserData;
      const el = uData.periodicElement;
      const isMatch = matchesFilter(el);
      const isHovered = mesh === hoveredMesh;
      const isSelected = el.z === selectedZ;

      let targetZ = uData.baseZ;
      if (hasFilter && isMatch) targetZ += 0.22;
      if (isHovered) targetZ += 0.16;
      if (isSelected) targetZ += 0.30;
      uData.targetZ = targetZ;

      if (hasFilter && !isMatch && !isSelected) {
        uData.frontMat.color.setHex(0x8894a0);
        uData.frontMat.emissive.setHex(0x000000);
        uData.frontMat.emissiveIntensity = 0;
      } else {
        uData.frontMat.color.setHex(0xffffff);
        if (isSelected) {
          uData.frontMat.emissive.setHex(0x0c6e9e);
          uData.frontMat.emissiveIntensity = 0.24;
        } else if (isHovered) {
          uData.frontMat.emissive.setHex(0x38bdf8);
          uData.frontMat.emissiveIntensity = 0.18;
        } else {
          uData.frontMat.emissive.setHex(0x000000);
          uData.frontMat.emissiveIntensity = 0;
        }
      }

      if (el.isSuperheavy && (isHovered || isSelected || (hasFilter && isMatch))) {
        anySuperheavyActive = true;
      }
    }

    shBannerMat.opacity = anySuperheavyActive ? 0.16 : 1.0;
    tcBannerMat.opacity = anySuperheavyActive ? 0.16 : 1.0;
  };

  return {
    group: rootGroup,
    tileMeshes,
    boardInteractiveMeshes,
    tileMap,
    setHoveredMesh(mesh: THREE.Mesh | null): boolean {
      if (mesh === hoveredMesh) return false;
      hoveredMesh = mesh;
      updateTileTargets();
      return true;
    },
    setSelectedZ(z: number | null): void {
      selectedZ = z;
      updateTileTargets();
    },
    setFilter(category: PeriodicFilterKey, searchQuery: string): void {
      activeCategory = category;
      activeSearch = searchQuery.trim();
      updateTileTargets();
    },
    stepAnimation(dt: number): boolean {
      let moving = false;
      for (let i = 0; i < tileMeshes.length; i++) {
        const m = tileMeshes[i];
        const uData = m.userData as PeriodicTableTileUserData;
        const diff = uData.targetZ - m.position.z;
        if (Math.abs(diff) > 0.0008) {
          m.position.z = THREE.MathUtils.damp(m.position.z, uData.targetZ, 13, dt);
          moving = true;
        } else if (m.position.z !== uData.targetZ) {
          m.position.z = uData.targetZ;
        }
      }
      return moving;
    },
    getTileWorldCenter(z: number, out: THREE.Vector3): boolean {
      const mesh = tileMap.get(z);
      if (!mesh) return false;
      rootGroup.updateMatrixWorld(true);
      mesh.getWorldPosition(out);
      return true;
    },
    getBoardWorldCenter(out: THREE.Vector3): void {
      out.set(PERIODIC_WALL_POS_X, PERIODIC_WALL_POS_Y, PERIODIC_WALL_POS_Z);
    },
    dispose(): void {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}
