import {
  ACTIVITY_GROUPS,
  type ActivityGroupId,
  REACTIVITY_ELEMENTS,
} from './du-lieu-day-hoat-dong';

export const BOARD_CANVAS_WIDTH = 2560;
export const BOARD_CANVAS_HEIGHT = 1280;

export interface BoardHitRegion {
  kind: 'element' | 'group';
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BoardRenderState {
  hoveredElementId: string | null;
  selectedElementId: string | null;
  hoveredGroupId: Exclude<ActivityGroupId, 'reference'> | null;
  activeGroupId: Exclude<ActivityGroupId, 'reference'> | null;
}

const CARD_START_X = 89;
const CARD_WIDTH = 182;
const CARD_GAP = 18;
const CARD_Y = 236;
const CARD_HEIGHT = 368;

function getCardX(index: number): number {
  return CARD_START_X + index * (CARD_WIDTH + CARD_GAP);
}

export function getBoardHitRegions(): BoardHitRegion[] {
  const regions: BoardHitRegion[] = [];

  REACTIVITY_ELEMENTS.forEach((el, idx) => {
    regions.push({
      kind: 'element',
      id: el.id,
      x: getCardX(idx),
      y: CARD_Y,
      w: CARD_WIDTH,
      h: CARD_HEIGHT,
    });
  });

  ACTIVITY_GROUPS.forEach((group) => {
    const x1 = getCardX(group.startIndex);
    const x2 = getCardX(group.endIndex) + CARD_WIDTH;
    regions.push({
      kind: 'group',
      id: group.id,
      x: x1,
      y: 745,
      w: x2 - x1,
      h: 455,
    });
  });

  return regions;
}

export function hitTestBoardUV(u: number, v: number): BoardHitRegion | null {
  const px = u * BOARD_CANVAS_WIDTH;
  const py = (1 - v) * BOARD_CANVAS_HEIGHT;

  const regions = getBoardHitRegions();
  for (const region of regions) {
    if (
      px >= region.x &&
      px <= region.x + region.w &&
      py >= region.y &&
      py <= region.y + region.h
    ) {
      return region;
    }
  }
  return null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function drawReactivityBoardCanvas(
  canvas: HTMLCanvasElement,
  state: BoardRenderState,
): void {
  if (
    canvas.width !== BOARD_CANVAS_WIDTH ||
    canvas.height !== BOARD_CANVAS_HEIGHT
  ) {
    canvas.width = BOARD_CANVAS_WIDTH;
    canvas.height = BOARD_CANVAS_HEIGHT;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = BOARD_CANVAS_WIDTH;
  const H = BOARD_CANVAS_HEIGHT;

  ctx.clearRect(0, 0, W, H);

  // 1. Dark glass backdrop (#111827) with subtle depth radial light
  const bgGrad = ctx.createRadialGradient(
    W * 0.5,
    160,
    80,
    W * 0.5,
    H * 0.55,
    W * 0.72,
  );
  bgGrad.addColorStop(0, '#1e293b');
  bgGrad.addColorStop(0.5, '#111827');
  bgGrad.addColorStop(1, '#0b101b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural micro-grid
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
  ctx.lineWidth = 1;
  for (let x = 64; x < W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 64; y < H; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();

  // Hairline inner perimeter frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 26);
  ctx.stroke();

  // Top subtle accent line
  const topBarGrad = ctx.createLinearGradient(89, 0, W - 89, 0);
  topBarGrad.addColorStop(0, '#DC2626');
  topBarGrad.addColorStop(0.35, '#F59E0B');
  topBarGrad.addColorStop(0.62, '#22C55E');
  topBarGrad.addColorStop(0.75, '#2563EB');
  topBarGrad.addColorStop(1, '#EAB308');
  ctx.fillStyle = topBarGrad;
  ctx.fillRect(89, 28, W - 178, 5);

  // 2. Title & Curriculum Subtitle
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 58px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  ctx.fillText('DÃY HOẠT ĐỘNG HÓA HỌC CỦA KIM LOẠI', W / 2, 108);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 25px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  ctx.fillText('Chuẩn SGK Khoa học tự nhiên 9  ·  Chương trình GDPT 2018', W / 2, 166);

  // 3. Row of 12 Rounded Gradient Element Cards
  const activeGroup = state.activeGroupId
    ? ACTIVITY_GROUPS.find((g) => g.id === state.activeGroupId)
    : null;

  REACTIVITY_ELEMENTS.forEach((el, idx) => {
    const x = getCardX(idx);
    const y = CARD_Y;
    const w = CARD_WIDTH;
    const h = CARD_HEIGHT;

    const isHovered = state.hoveredElementId === el.id;
    const isSelected = state.selectedElementId === el.id;
    const isInActiveGroup = activeGroup
      ? activeGroup.memberIds.includes(el.id)
      : false;
    const isDimmedByGroup = Boolean(
      activeGroup && !isInActiveGroup && !isSelected && !isHovered,
    );

    ctx.save();

    if (isSelected || isHovered || isInActiveGroup) {
      ctx.shadowColor = isSelected ? '#FFFFFF' : el.colorHex;
      ctx.shadowBlur = isSelected ? 34 : 26;
    } else if (el.isNonMetalLandmark) {
      ctx.shadowColor = '#3B82F6';
      ctx.shadowBlur = 22;
    }

    const cardGrad = ctx.createLinearGradient(x, y, x, y + h);
    cardGrad.addColorStop(0, el.gradientTopHex);
    cardGrad.addColorStop(0.55, el.colorHex);
    cardGrad.addColorStop(1, el.gradientBottomHex);

    drawRoundedRect(ctx, x, y, w, h, 24);
    ctx.fillStyle = cardGrad;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Subtle dark readability scrim at bottom half
    const scrimGrad = ctx.createLinearGradient(x, y + h * 0.32, x, y + h);
    scrimGrad.addColorStop(0, 'rgba(15, 23, 42, 0.05)');
    scrimGrad.addColorStop(0.58, 'rgba(15, 23, 42, 0.48)');
    scrimGrad.addColorStop(1, 'rgba(15, 23, 42, 0.78)');
    drawRoundedRect(ctx, x, y, w, h, 24);
    ctx.fillStyle = scrimGrad;
    ctx.fill();

    // Inner glass specular highlight strip along top
    const glossGrad = ctx.createLinearGradient(x, y, x, y + 90);
    glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    drawRoundedRect(ctx, x + 2, y + 2, w - 4, 88, 22);
    ctx.fillStyle = glossGrad;
    ctx.fill();

    if (isDimmedByGroup) {
      drawRoundedRect(ctx, x, y, w, h, 24);
      ctx.fillStyle = 'rgba(11, 16, 27, 0.65)';
      ctx.fill();
    }

    if (isSelected) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 6;
      drawRoundedRect(ctx, x - 3, y - 3, w + 6, h + 6, 26);
      ctx.stroke();
    } else if (isHovered || isInActiveGroup) {
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 4.5;
      drawRoundedRect(ctx, x - 1, y - 1, w + 2, h + 2, 25);
      ctx.stroke();
    } else if (el.isNonMetalLandmark) {
      ctx.strokeStyle = '#93C5FD';
      ctx.lineWidth = 5;
      drawRoundedRect(ctx, x - 3, y - 3, w + 6, h + 6, 26);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, x + 5, y + 5, w - 10, h - 10, 20);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, x, y, w, h, 24);
      ctx.stroke();
    }

    // Position index + Atomic mass M in top corners
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(String(el.position).padStart(2, '0'), x + 18, y + 32);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '600 19px "JetBrains Mono", monospace';
    ctx.fillText(`M=${el.atomicMass}`, x + w - 16, y + 32);

    if (el.isNonMetalLandmark) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#DBEAFE';
      ctx.font = '700 17px "Plus Jakarta Sans", "Inter", sans-serif';
      ctx.fillText('MỐC PHI KIM', x + w / 2, y + 72);
    }

    // Chemical Symbol
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = el.isNonMetalLandmark
      ? '800 76px "Plus Jakarta Sans", "Inter", sans-serif'
      : '800 84px "Plus Jakarta Sans", "Inter", sans-serif';
    ctx.fillText(el.symbol, x + w / 2, y + 166);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Divider line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 24, y + 236);
    ctx.lineTo(x + w - 24, y + 236);
    ctx.stroke();

    // Vietnamese Name
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 29px "Plus Jakarta Sans", "Inter", sans-serif';
    ctx.fillText(el.viName, x + w / 2, y + 276);

    // IUPAC Name
    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
    ctx.font = '500 21px "Plus Jakarta Sans", "Inter", sans-serif';
    ctx.fillText(el.iupacName, x + w / 2, y + 318);

    ctx.restore();
  });

  // 4. Long Decreasing Activity Arrow directly below the 12 cards
  const arrowY = 660;
  const arrowLeft = CARD_START_X;
  const arrowRight = CARD_START_X + 12 * CARD_WIDTH + 11 * CARD_GAP;

  const arrowGrad = ctx.createLinearGradient(arrowLeft, 0, arrowRight, 0);
  arrowGrad.addColorStop(0, '#DC2626');
  arrowGrad.addColorStop(0.25, '#F59E0B');
  arrowGrad.addColorStop(0.55, '#22C55E');
  arrowGrad.addColorStop(0.75, '#2563EB');
  arrowGrad.addColorStop(1, '#EAB308');

  ctx.save();
  ctx.fillStyle = arrowGrad;
  drawRoundedRect(
    ctx,
    arrowLeft,
    arrowY - 11,
    arrowRight - arrowLeft - 38,
    22,
    11,
  );
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(arrowRight - 48, arrowY - 25);
  ctx.lineTo(arrowRight, arrowY);
  ctx.lineTo(arrowRight - 48, arrowY + 25);
  ctx.closePath();
  ctx.fill();

  const labelText = 'Mức độ hoạt động hóa học giảm dần  →';
  ctx.font = '700 26px "Plus Jakarta Sans", "Inter", sans-serif';
  const labelW = ctx.measureText(labelText).width + 64;
  ctx.fillStyle = '#0F172A';
  drawRoundedRect(ctx, W / 2 - labelW / 2, arrowY - 24, labelW, 48, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, W / 2, arrowY + 1);
  ctx.restore();

  // Subtle vertical dashed marker line from (H) downward between Group 2 & Group 3
  const hCenterX = getCardX(8) + CARD_WIDTH / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(hCenterX, 715);
  ctx.lineTo(hCenterX, 1170);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#93C5FD';
  ctx.font = '700 21px "Plus Jakarta Sans", "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Mốc (H)', hCenterX, 1205);
  ctx.restore();

  // 5. Three Precision-Aligned Brackets & Group Explanations
  ACTIVITY_GROUPS.forEach((group) => {
    const x1 = getCardX(group.startIndex);
    const x2 = getCardX(group.endIndex) + CARD_WIDTH;
    const spanW = x2 - x1;
    const midX = (x1 + x2) / 2;

    const isGroupActive = state.activeGroupId === group.id;
    const isGroupHovered = state.hoveredGroupId === group.id;
    const isGroupDimmed = Boolean(state.activeGroupId && !isGroupActive);

    const bracketTopY = 725;
    const bracketMidY = 758;
    const bracketTipY = 786;

    ctx.save();
    if (isGroupDimmed) {
      ctx.globalAlpha = 0.45;
    }

    ctx.strokeStyle =
      isGroupActive || isGroupHovered ? '#FFFFFF' : group.accentHex;
    ctx.lineWidth = isGroupActive || isGroupHovered ? 6 : 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const r = 16;
    ctx.beginPath();
    ctx.moveTo(x1 + 8, bracketTopY);
    ctx.lineTo(x1 + 8, bracketMidY - r);
    ctx.quadraticCurveTo(x1 + 8, bracketMidY, x1 + 8 + r, bracketMidY);
    ctx.lineTo(midX - r, bracketMidY);
    ctx.quadraticCurveTo(midX, bracketMidY, midX, bracketTipY);
    ctx.moveTo(midX, bracketTipY);
    ctx.quadraticCurveTo(midX, bracketMidY, midX + r, bracketMidY);
    ctx.lineTo(x2 - 8 - r, bracketMidY);
    ctx.quadraticCurveTo(x2 - 8, bracketMidY, x2 - 8, bracketMidY - r);
    ctx.lineTo(x2 - 8, bracketTopY);
    ctx.stroke();

    const boxY = 804;
    const boxH = 380;
    const boxX = x1 + 4;
    const boxW = spanW - 8;

    if (isGroupActive || isGroupHovered) {
      ctx.shadowColor = group.accentHex;
      ctx.shadowBlur = 24;
    }

    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 24);
    ctx.fillStyle = isGroupActive
      ? 'rgba(30, 41, 59, 0.96)'
      : 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle =
      isGroupActive || isGroupHovered
        ? group.accentHex
        : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = isGroupActive || isGroupHovered ? 4 : 2;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 24);
    ctx.stroke();

    ctx.fillStyle = group.accentHex;
    drawRoundedRect(ctx, boxX + 26, boxY + 22, boxW - 52, 7, 4);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 34px "Plus Jakarta Sans", "Inter", sans-serif';
    ctx.fillText(group.title, midX, boxY + 74);

    ctx.fillStyle = group.accentHex;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(group.memberIds.join(' · '), midX, boxY + 124);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(boxX + 28, boxY + 156);
    ctx.lineTo(boxX + boxW - 28, boxY + 156);
    ctx.stroke();

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 26px "Plus Jakarta Sans", "Inter", sans-serif';
    const descLines = wrapLines(ctx, group.description, boxW - 56);
    const lineHeight = 38;
    const startDescY = boxY + 206;
    descLines.forEach((line, lIdx) => {
      ctx.fillText(line, midX, startDescY + lIdx * lineHeight);
    });

    ctx.fillStyle = isGroupActive
      ? group.accentHex
      : 'rgba(148, 163, 184, 0.72)';
    ctx.font = '600 19px "Plus Jakarta Sans", "Inter", sans-serif';
    ctx.fillText(
      isGroupActive
        ? 'Đang lọc nhóm này (bấm để bỏ lọc)'
        : 'Bấm để làm nổi bật nhóm',
      midX,
      boxY + boxH - 32,
    );

    ctx.restore();
  });
}
