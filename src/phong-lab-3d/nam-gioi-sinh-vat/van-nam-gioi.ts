import * as THREE from 'three';
import {
  BOARD_CANVAS_HEIGHT,
  BOARD_CANVAS_WIDTH,
  FIVE_KINGDOM_NODES,
  KINGDOM_PALETTES,
  NODE_MAP,
  type OrganismNode,
} from './du-lieu-nam-gioi';

const DEFAULT_SUPERSAMPLE_SCALE = 1.5; // 3840 x 2400 ultra-crisp 4K GPU texture

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  weight: number,
  baseSize: number,
  fontFamily: string,
) {
  let size = baseSize;
  ctx.font = `${weight} ${size}px ${fontFamily}`;
  let measured = ctx.measureText(text).width;
  while (measured > maxWidth && size > 14) {
    size -= 1;
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    measured = ctx.measureText(text).width;
  }
  ctx.fillText(text, x, y);
}

function drawConnector(
  ctx: CanvasRenderingContext2D,
  from: OrganismNode,
  to: OrganismNode,
  color: string,
  lineWidth: number,
) {
  const fx = from.rect.cx;
  const fy = from.rect.cy;
  const tx = to.rect.cx;
  const ty = to.rect.cy;
  const dx = tx - fx;
  const dy = ty - fy;

  let startX = fx;
  let startY = fy;
  let endX = tx;
  let endY = ty;

  if (Math.abs(dx) > Math.abs(dy) * 0.75) {
    startX = fx + Math.sign(dx) * (from.rect.w / 2);
    endX = tx - Math.sign(dx) * (to.rect.w / 2);
  } else {
    startY = fy + Math.sign(dy) * (from.rect.h / 2);
    endY = ty - Math.sign(dy) * (to.rect.h / 2);
  }

  const midX = (startX + endX) / 2;
  const midY = (startY + endY) / 2;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  if (Math.abs(dx) > Math.abs(dy) * 0.75) {
    ctx.bezierCurveTo(midX, startY, midX, endY, endX, endY);
  } else {
    ctx.bezierCurveTo(startX, midY, endX, midY, endX, endY);
  }
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(endX, endY, lineWidth * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMiniNodeGlyph(
  ctx: CanvasRenderingContext2D,
  node: OrganismNode,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const r = size * 0.42;

  switch (node.kingdom) {
    case 'center': {
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75, 4.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'monera': {
      drawRoundedRect(ctx, -r * 0.65, -r * 0.34, r * 1.3, r * 0.68, r * 0.34);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.65, 0);
      ctx.bezierCurveTo(r * 1.0, -r * 0.35, r * 1.05, r * 0.35, r * 1.35, 0);
      ctx.stroke();
      break;
    }
    case 'protista': {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.85, r * 0.55, -0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.15, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'fungi': {
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.68, Math.PI, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeRect(-r * 0.2, -r * 0.1, r * 0.4, r * 0.72);
      break;
    }
    case 'plantae': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, r * 0.6);
      ctx.quadraticCurveTo(-r * 0.6, -r * 0.65, r * 0.65, -r * 0.65);
      ctx.quadraticCurveTo(r * 0.65, r * 0.6, -r * 0.6, r * 0.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.55);
      ctx.lineTo(r * 0.35, -r * 0.35);
      ctx.stroke();
      break;
    }
    case 'animalia': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.12, 3.2, 0, Math.PI * 2);
      ctx.arc(r * 0.22, -r * 0.12, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.25, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export function drawFiveKingdomsBoardCanvas(
  canvas: HTMLCanvasElement,
  scale = DEFAULT_SUPERSAMPLE_SCALE,
): void {
  const ctx = canvas.getContext('2d')!;
  const sansFont = 'Inter, "Plus Jakarta Sans", system-ui, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, monospace';

  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  // 1. Crisp Pure White Glass Whiteboard Background
  const bgGrad = ctx.createLinearGradient(0, 0, BOARD_CANVAS_WIDTH, BOARD_CANVAS_HEIGHT);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(0.5, '#F8FAFC');
  bgGrad.addColorStop(1, '#F1F5F9');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, BOARD_CANVAS_WIDTH, BOARD_CANVAS_HEIGHT);

  const glows: Array<{ x: number; y: number; r: number; color: string }> = [
    { x: 400, y: 370, r: 360, color: 'rgba(200, 30, 30, 0.12)' },
    { x: 370, y: 760, r: 360, color: 'rgba(21, 128, 61, 0.12)' },
    { x: 370, y: 1190, r: 380, color: 'rgba(109, 40, 217, 0.12)' },
    { x: 1030, y: 1300, r: 440, color: 'rgba(3, 105, 161, 0.12)' },
    { x: 2020, y: 630, r: 620, color: 'rgba(180, 83, 9, 0.12)' },
    { x: 1030, y: 760, r: 300, color: 'rgba(13, 148, 136, 0.14)' },
  ];
  for (const g of glows) {
    const rad = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, g.r);
    rad.addColorStop(0, g.color);
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(g.x - g.r, g.y - g.r, g.r * 2, g.r * 2);
  }

  ctx.strokeStyle = 'rgba(100, 116, 139, 0.18)';
  ctx.lineWidth = 1.4;
  for (let gx = 80; gx < BOARD_CANVAS_WIDTH; gx += 80) {
    ctx.beginPath();
    ctx.moveTo(gx, 92);
    ctx.lineTo(gx, BOARD_CANVAS_HEIGHT - 48);
    ctx.stroke();
  }
  for (let gy = 92; gy < BOARD_CANVAS_HEIGHT - 44; gy += 80) {
    ctx.beginPath();
    ctx.moveTo(40, gy);
    ctx.lineTo(BOARD_CANVAS_WIDTH - 40, gy);
    ctx.stroke();
  }

  // 2. Top Board Header Strip
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, BOARD_CANVAS_WIDTH, 92);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 92);
  ctx.lineTo(BOARD_CANVAS_WIDTH, 92);
  ctx.stroke();

  ctx.fillStyle = '#0F766E';
  ctx.font = `700 42px ${sansFont}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('OPENLAB 3D  ·  BẢNG TƯƠNG TÁC HỆ THỐNG 5 GIỚI SINH VẬT', 44, 46);

  ctx.fillStyle = '#111827';
  ctx.font = `600 28px ${sansFont}`;
  ctx.textAlign = 'right';
  ctx.fillText('Chuẩn SGK Sinh học (CT 2006 & 2018)  ·  Bấm vào từng ô để tra cứu', BOARD_CANVAS_WIDTH - 44, 46);

  // 3. Branch Connectors (Bold & Deeply Saturated)
  for (const node of FIVE_KINGDOM_NODES) {
    if (!node.parentId) continue;
    const parent = NODE_MAP[node.parentId];
    if (!parent) continue;
    const palette = KINGDOM_PALETTES[node.kingdom];
    const width = node.tier === 'kingdom' ? 9.5 : node.tier === 'group' ? 7.5 : 5.5;
    const lineColor = node.tier === 'kingdom' ? palette.border : palette.primary;
    drawConnector(ctx, parent, node, lineColor, width);
  }

  // 4. Nodes with Deep Saturated Colors & Extra-Bold Readability
  for (const node of FIVE_KINGDOM_NODES) {
    const palette = KINGDOM_PALETTES[node.kingdom];
    const { cx, cy, w, h } = node.rect;
    const x = cx - w / 2;
    const y = cy - h / 2;
    const radius = node.tier === 'center' ? 24 : node.tier === 'kingdom' ? 20 : 16;

    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.2)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    drawRoundedRect(ctx, x, y, w, h, radius);

    if (node.tier === 'center') {
      ctx.fillStyle = '#0F766E';
    } else if (node.tier === 'kingdom') {
      ctx.fillStyle = palette.primary;
    } else if (node.tier === 'group') {
      ctx.fillStyle = '#FCD34D';
    } else {
      ctx.fillStyle = palette.boardBg;
    }
    ctx.fill();
    ctx.restore();

    if (node.tier === 'taxon') {
      ctx.save();
      drawRoundedRect(ctx, x, y, w, h, radius);
      ctx.clip();
      ctx.fillStyle = palette.boardBg;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = palette.primary;
      ctx.fillRect(x, y, w, 12);
      ctx.restore();
    } else if (node.tier === 'group') {
      ctx.save();
      drawRoundedRect(ctx, x, y, w, h, radius);
      ctx.clip();
      ctx.fillStyle = '#FCD34D';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = palette.primary;
      ctx.fillRect(x, y, w, 13);
      ctx.restore();
    }

    drawRoundedRect(ctx, x, y, w, h, radius);
    ctx.strokeStyle =
      node.tier === 'center' || node.tier === 'kingdom' ? palette.boardInk : palette.border;
    ctx.lineWidth = node.tier === 'center' ? 5.5 : node.tier === 'kingdom' ? 5 : 4;
    ctx.stroke();

    const hasGlyph = node.tier === 'center' || node.tier === 'kingdom' || node.tier === 'group';
    if (hasGlyph) {
      const glyphX = x + 40;
      const glyphY = cy + 2;
      ctx.fillStyle =
        node.tier === 'group' ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.24)';
      ctx.beginPath();
      ctx.arc(glyphX, glyphY, 26, 0, Math.PI * 2);
      ctx.fill();
      if (node.tier === 'group') {
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      drawMiniNodeGlyph(
        ctx,
        node,
        glyphX,
        glyphY,
        40,
        node.tier === 'group' ? palette.boardInk : '#FFFFFF',
      );
    }

    const textCenterX = hasGlyph ? cx + 24 : cx;
    const textMaxWidth = hasGlyph ? w - 88 : w - 18;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (node.tier === 'center') {
      ctx.fillStyle = '#FFFFFF';
      drawFittedText(ctx, node.title.toUpperCase(), textCenterX, cy - 24, textMaxWidth, 800, 52, sansFont);
      ctx.fillStyle = '#FFFFFF';
      drawFittedText(ctx, node.subtitle || '', textCenterX, cy + 32, textMaxWidth, 700, 32, sansFont);
    } else if (node.tier === 'kingdom') {
      ctx.fillStyle = '#FFFFFF';
      drawFittedText(ctx, node.title, textCenterX, cy - 20, textMaxWidth, 700, 48, sansFont);
      ctx.fillStyle = '#FFFFFF';
      drawFittedText(ctx, `(${node.subtitle})`, textCenterX, cy + 28, textMaxWidth, 600, 31, monoFont);
    } else if (node.tier === 'group') {
      ctx.fillStyle = '#111827';
      const groupTitle = node.id === 'animalia-invertebrates' ? 'ĐV không xương sống' : 'ĐV có xương sống';
      drawFittedText(ctx, groupTitle, textCenterX, cy - 16, textMaxWidth, 700, 38, sansFont);
      const groupHint = node.id === 'animalia-invertebrates' ? '8 ngành không cột sống' : '5 lớp có cột sống';
      ctx.fillStyle = '#111827';
      drawFittedText(ctx, groupHint, textCenterX, cy + 24, textMaxWidth, 600, 27, sansFont);
    } else {
      ctx.fillStyle = '#111827';
      drawFittedText(ctx, node.title, textCenterX, cy + 4, textMaxWidth, 600, 48, sansFont);
    }
  }

  // 5. Bottom-Right Legend Box (Expanded, Bold 600/700 & High-Contrast #111827)
  const lx = 1580;
  const ly = 1125;
  const lw = 945;
  const lh = 415;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  drawRoundedRect(ctx, lx, ly, lw, lh, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, lx, ly, lw, lh, 20);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = `700 37px ${sansFont}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHÚ GIẢI 5 NHÁNH PHÂN LOẠI & TIẾN HÓA', lx + 26, ly + 44);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(lx + 24, ly + 78);
  ctx.lineTo(lx + lw - 24, ly + 78);
  ctx.stroke();

  const legendItems = [
    { key: 'monera', desc: 'Nhân sơ · Đơn bào · Tự / Dị dưỡng' },
    { key: 'protista', desc: 'Nhân thực · Đơn bào · Tảo, Trùng' },
    { key: 'fungi', desc: 'Nhân thực · Thành kitin · Dị dưỡng' },
    { key: 'plantae', desc: 'Nhân thực · Thành xenlulôzơ · Quang hợp' },
    { key: 'animalia', desc: 'Nhân thực · Đa bào di chuyển · Dị dưỡng' },
  ] as const;

  legendItems.forEach((item, idx) => {
    const pal = KINGDOM_PALETTES[item.key];
    const rowY = ly + 122 + idx * 57;
    ctx.fillStyle = pal.primary;
    drawRoundedRect(ctx, lx + 24, rowY - 16, 36, 32, 7);
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = pal.boardInk;
    ctx.font = `700 32px ${sansFont}`;
    ctx.fillText(pal.label + ':', lx + 72, rowY);

    ctx.fillStyle = '#111827';
    drawFittedText(ctx, item.desc, lx + 392, rowY, lw - 414, 600, 31, sansFont);
  });

  // Footer strip
  ctx.fillStyle = '#111827';
  ctx.font = `700 27px ${sansFont}`;
  ctx.textAlign = 'left';
  ctx.fillText('R. H. Whittaker (1969) · Đối chiếu Sinh học 6, 7, 10 (CT 2006) & KHTN 6 (CT 2018)', 44, BOARD_CANVAS_HEIGHT - 28);
  ctx.textAlign = 'right';
  ctx.fillText('OpenLab 3D Biology Wallboard', BOARD_CANVAS_WIDTH - 44, BOARD_CANVAS_HEIGHT - 28);

  ctx.restore();
}

export function createFiveKingdomsBoardTexture(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement; scale: number } {
  const scale = isSoftwareGl ? 1.0 : DEFAULT_SUPERSAMPLE_SCALE;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(BOARD_CANVAS_WIDTH * scale);
  canvas.height = Math.round(BOARD_CANVAS_HEIGHT * scale);
  drawFiveKingdomsBoardCanvas(canvas, scale);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = isSoftwareGl ? 1 : Math.min(16, maxAnisotropy || 16);
  texture.needsUpdate = true;
  return { texture, canvas, scale };
}
