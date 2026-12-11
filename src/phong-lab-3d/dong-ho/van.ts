import * as THREE from 'three';
import { RangeMode, formatTimerReading } from './mo-phong';

// 7-segment bitmasks: [a, b, c, d, e, f, g]
//    --a--
//   f     b
//    --g--
//   e     c
//    --d--
const DIGIT_SEGMENTS: Record<string, number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  ' ': [0, 0, 0, 0, 0, 0, 0],
};

function drawHexSegment(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  horizontal: boolean,
) {
  ctx.beginPath();
  if (horizontal) {
    const tip = h * 0.52;
    ctx.moveTo(x + tip, y);
    ctx.lineTo(x + w - tip, y);
    ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x + w - tip, y + h);
    ctx.lineTo(x + tip, y + h);
    ctx.lineTo(x, y + h / 2);
  } else {
    const tip = w * 0.52;
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w, y + tip);
    ctx.lineTo(x + w, y + h - tip);
    ctx.lineTo(x + w / 2, y + h);
    ctx.lineTo(x, y + h - tip);
    ctx.lineTo(x, y + tip);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSingleSevenSegment(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  digitW: number,
  digitH: number,
  char: string,
  hasDot: boolean,
  powerOn: boolean,
) {
  const segs = DIGIT_SEGMENTS[char] ?? DIGIT_SEGMENTS[' '];
  const t = digitW * 0.19; // segment thickness
  const gap = t * 0.24;
  const halfH = digitH / 2;

  ctx.save();
  // Classic slight italic slant (-7 deg) of laboratory 7-segment LED modules
  ctx.translate(cx, cy);
  ctx.transform(1, 0, -0.115, 1, 0, 0);

  const left = -digitW / 2;
  const top = -digitH / 2;

  const segDefs: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    horiz: boolean;
  }> = [
    // a (top)
    { x: left + gap, y: top, w: digitW - gap * 2, h: t, horiz: true },
    // b (top-right)
    {
      x: left + digitW - t,
      y: top + gap,
      w: t,
      h: halfH - gap * 1.4,
      horiz: false,
    },
    // c (bottom-right)
    {
      x: left + digitW - t,
      y: top + halfH + gap * 0.4,
      w: t,
      h: halfH - gap * 1.4,
      horiz: false,
    },
    // d (bottom)
    {
      x: left + gap,
      y: top + digitH - t,
      w: digitW - gap * 2,
      h: t,
      horiz: true,
    },
    // e (bottom-left)
    {
      x: left,
      y: top + halfH + gap * 0.4,
      w: t,
      h: halfH - gap * 1.4,
      horiz: false,
    },
    // f (top-left)
    { x: left, y: top + gap, w: t, h: halfH - gap * 1.4, horiz: false },
    // g (middle)
    {
      x: left + gap,
      y: top + halfH - t / 2,
      w: digitW - gap * 2,
      h: t,
      horiz: true,
    },
  ];

  // Draw dim unlit ghost segments first (physical LED diode substrate)
  ctx.shadowBlur = 0;
  ctx.fillStyle = powerOn ? '#2a0b0e' : '#18080a';
  for (const s of segDefs) {
    drawHexSegment(ctx, s.x, s.y, s.w, s.h, s.horiz);
  }

  // Draw lit segments with crimson glow when powered on
  if (powerOn) {
    // Outer soft crimson halo
    ctx.shadowColor = '#ff1c1c';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ff2828';
    segDefs.forEach((s, idx) => {
      if (segs[idx]) {
        drawHexSegment(ctx, s.x, s.y, s.w, s.h, s.horiz);
      }
    });

    // Bright hot LED core
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ff6b57';
    segDefs.forEach((s, idx) => {
      if (segs[idx]) {
        drawHexSegment(
          ctx,
          s.x + (s.horiz ? 4 : 2),
          s.y + (s.horiz ? 2 : 4),
          s.w - (s.horiz ? 8 : 4),
          s.h - (s.horiz ? 4 : 8),
          s.horiz,
        );
      }
    });
  }

  // Decimal point circle at bottom right of digit cell
  const dotX = left + digitW + t * 0.72;
  const dotY = top + digitH - t * 0.55;
  const dotR = t * 0.56;

  ctx.shadowBlur = 0;
  ctx.fillStyle = powerOn ? '#2a0b0e' : '#18080a';
  ctx.beginPath();
  ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
  ctx.fill();

  if (powerOn && hasDot) {
    ctx.shadowColor = '#ff1a1a';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#ff2d2d';
    ctx.beginPath();
    ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ff7b66';
    ctx.beginPath();
    ctx.arc(dotX, dotY, dotR * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export interface LedDisplayController {
  texture: THREE.CanvasTexture;
  update: (seconds: number, range: RangeMode, powerOn: boolean) => void;
  dispose: () => void;
}

export function createLedDisplayTexture(
  maxAnisotropy: number,
): LedDisplayController {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  let lastKey = '';

  const update = (seconds: number, range: RangeMode, powerOn: boolean) => {
    const formatted = formatTimerReading(seconds, range);
    const key = `${powerOn ? '1' : '0'}|${range}|${formatted}`;
    if (key === lastKey) return;
    lastKey = key;

    // Deep ruby-tinted dark acrylic substrate
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, '#0c0406');
    bgGrad.addColorStop(0.5, '#130508');
    bgGrad.addColorStop(1, '#090305');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle internal glass frame vignette
    ctx.strokeStyle = 'rgba(255, 60, 60, 0.08)';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

    // Parse 4 digits + decimal point position
    const digits: string[] = [];
    const dots: boolean[] = [false, false, false, false];
    for (let i = 0; i < formatted.length; i++) {
      const ch = formatted[i];
      if (ch === '.') {
        if (digits.length > 0) {
          dots[digits.length - 1] = true;
        }
      } else {
        digits.push(ch);
      }
    }
    while (digits.length < 4) digits.unshift('0');

    const spacing = 220;
    const startX = canvas.width / 2 - spacing * 1.5 - 12;
    const centerY = canvas.height / 2 + 4;
    const digitW = 128;
    const digitH = 236;

    for (let i = 0; i < 4; i++) {
      drawSingleSevenSegment(
        ctx,
        startX + i * spacing,
        centerY,
        digitW,
        digitH,
        digits[i],
        dots[i],
        powerOn,
      );
    }

    texture.needsUpdate = true;
  };

  update(0, '9.999', false);

  return {
    texture,
    update,
    dispose: () => texture.dispose(),
  };
}

/**
 * High-resolution brushed silver-gray front faceplate silkscreen matching Hình 1.5
 * Panel geometry dimensions: W = 2.68, H = 1.46 -> aspect = 1.8356
 * Canvas size: 2048 x 1116
 */
export function createFrontPanelTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 2048;
  const H = 1116;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Brushed metallic silver-gray anodized aluminum base
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#d5dbe2');
  grad.addColorStop(0.45, '#c7ced6');
  grad.addColorStop(1, '#bcc4ce');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Fine horizontal brushed grain lines
  for (let y = 0; y < H; y += 2) {
    const alpha = 0.015 + Math.random() * 0.025;
    ctx.fillStyle =
      Math.random() > 0.5
        ? `rgba(255,255,255,${alpha})`
        : `rgba(40,50,65,${alpha})`;
    ctx.fillRect(0, y, W, 1);
  }

  // Crisp dark-navy hairline border frame inset on panel
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 36, W - 84, H - 72);

  // Subtle corner screw clearance rings
  const screwOffsets = [
    [82, 76],
    [W - 82, 76],
    [82, H - 76],
    [W - 82, H - 76],
  ];
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
  ctx.lineWidth = 2;
  for (const [sx, sy] of screwOffsets) {
    ctx.beginPath();
    ctx.arc(sx, sy, 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Top Header Title: "ĐỒNG HỒ ĐO THỜI GIAN HIỆN SỐ"
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 62px "Inter", "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ĐỒNG HỒ ĐO THỜI GIAN HIỆN SỐ', W / 2, 118);

  // Subtle divider line beneath title
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(220, 166);
  ctx.lineTo(W - 220, 166);
  ctx.stroke();

  // Recessed LED display frame outline & "THỜI GIAN (s)" label beneath
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 40px "Inter", "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THỜI GIAN (s)', W / 2, 608);

  // Helper to convert 3D panel-local coordinates (x in [-1.34, 1.34], y in [-0.73, 0.73]) to Canvas px
  const toPx = (lx: number, ly: number): [number, number] => {
    const u = (lx + 1.34) / 2.68;
    const v = 1 - (ly + 0.73) / 1.46;
    return [u * W, v * H];
  };

  // --- ZONE (1): THANG ĐO (left toggle switch at lx = -0.84, ly = -0.34) ---
  const [swX, swY] = toPx(-0.84, -0.34);

  // Clean subtle group box around THANG ĐO
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(swX - 210, swY - 190, 420, 340, 14);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 38px "Inter", "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THANG ĐO', swX, swY - 144);

  // Top position: 9,999 s
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('9,999 s', swX + 58, swY - 56);
  ctx.fillStyle = '#475569';
  ctx.font = '500 24px "Inter", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('(0,001 s)', swX + 58, swY - 22);

  // Bottom position: 99,99 s
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText('99,99 s', swX + 58, swY + 48);
  ctx.fillStyle = '#475569';
  ctx.font = '500 24px "Inter", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('(0,01 s)', swX + 58, swY + 82);

  // Tick pointers from toggle center to labels
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(swX + 26, swY - 36);
  ctx.lineTo(swX + 48, swY - 52);
  ctx.moveTo(swX + 26, swY + 36);
  ctx.lineTo(swX + 48, swY + 52);
  ctx.stroke();

  // --- ZONE (2): MODE rotary dial (center-right at lx = 0.08, ly = -0.37) ---
  const [knobX, knobY] = toPx(0.08, -0.37);

  // Subtle dial arc
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(knobX, knobY, 134, -Math.PI / 2 - 1.22, -Math.PI / 2 + 1.22);
  ctx.stroke();

  const dialMarks: Array<{ label: string; angle: number }> = [
    { label: 'A', angle: -1.12 },
    { label: 'B', angle: -0.56 },
    { label: 'A+B', angle: 0.0 },
    { label: 'A↔B', angle: 0.56 },
    { label: 'T', angle: 1.12 },
  ];

  for (const mark of dialMarks) {
    // 0 rad is straight up (-PI/2 in canvas coords)
    const theta = -Math.PI / 2 + mark.angle;
    const rIn = 114;
    const rOut = 144;
    const rText = 178;

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = mark.label === 'A↔B' ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(knobX + Math.cos(theta) * rIn, knobY + Math.sin(theta) * rIn);
    ctx.lineTo(knobX + Math.cos(theta) * rOut, knobY + Math.sin(theta) * rOut);
    ctx.stroke();

    ctx.fillStyle = mark.label === 'A↔B' ? '#b91c1c' : '#0f172a';
    ctx.font = '700 34px "Inter", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      mark.label,
      knobX + Math.cos(theta) * rText,
      knobY + Math.sin(theta) * rText,
    );
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 38px "Inter", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MODE', knobX, knobY + 150);

  // --- ZONE (3): RESET red button (right side at lx = 0.90, ly = -0.34) ---
  const [rstX, rstY] = toPx(0.9, -0.34);

  // Subtle decorative ring around reset button
  ctx.strokeStyle = 'rgba(185, 28, 28, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(rstX, rstY, 82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#b91c1c';
  ctx.font = '700 38px "Inter", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RESET', rstX, rstY + 132);

  // Subtle bottom corner educational instrument silkscreen
  ctx.fillStyle = '#475569';
  ctx.font = '600 22px "Inter", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THIẾT BỊ THÍ NGHIỆM VẬT LÍ · KHTN', 78, H - 58);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * High-resolution rear panel texture matching Hình 1.5b:
 * - Power rocker switch "POWER" + "AC 220V" on left side (when looking at back)
 * - 3 DIN-5 circular sockets labeled A, B, C (+18V) on right side
 * - Subtle vent frame & technical silkscreen
 */
export function createBackPanelTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 2048;
  const H = 1116;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Powder-coated light warm-gray sheet metal back plate
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#dcd8cc');
  grad.addColorStop(0.5, '#d1cdc0');
  grad.addColorStop(1, '#c6c1b3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle brushed/pebbled metallic grain
  for (let i = 0; i < 6500; i++) {
    const rx = Math.random() * W;
    const ry = Math.random() * H;
    ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(30,30,30,0.05)';
    ctx.fillRect(rx, ry, 2, 2);
  }

  // Border outline
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 36, W - 84, H - 72);

  // Helper matching back panel local coords (width 2.68, height 1.46)
  const toPx = (lx: number, ly: number): [number, number] => {
    const u = (lx + 1.34) / 2.68;
    const v = 1 - (ly + 0.73) / 1.46;
    return [u * W, v * H];
  };

  // Top rear specification line
  ctx.fillStyle = '#334155';
  ctx.font = '700 32px "Inter", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MẶT SAU — NGUỒN ĐIỆN & CỔNG QUANG ĐIỆN', W / 2, 92);

  // --- LEFT SIDE: (4) POWER switch & AC 220V cord (lx = -0.82) ---
  const [pwrX, pwrY] = toPx(-0.82, 0.04);

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.32)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(pwrX - 210, pwrY - 215, 420, 560, 16);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 42px "Inter", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', pwrX, pwrY - 152);

  // ON / OFF indicators beside rocker
  ctx.fillStyle = '#b91c1c';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText('I', pwrX + 110, pwrY - 46);
  ctx.fillStyle = '#334155';
  ctx.fillText('O', pwrX + 110, pwrY + 48);

  // AC 220V label between rocker and cord grommet
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 38px "JetBrains Mono", monospace';
  ctx.fillText('AC 220V', pwrX, pwrY + 148);
  ctx.fillStyle = '#475569';
  ctx.font = '600 26px "Inter", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('50 Hz · 5W', pwrX, pwrY + 190);

  // --- RIGHT SIDE: (5) 3 DIN-5 Photogate Sockets A, B, C (+18V) ---
  const [boxLeft] = toPx(0.02, 0);
  const [boxRight] = toPx(1.26, 0);
  const [, sockTopY] = toPx(0, 0.05);
  const [, sockBotY] = toPx(0, -0.52);

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.32)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(
    boxLeft,
    sockTopY,
    boxRight - boxLeft,
    sockBotY - sockTopY,
    16,
  );
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 34px "Inter", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CỔNG QUANG ĐIỆN', (boxLeft + boxRight) / 2, sockTopY + 52);

  const sockets: Array<{ lx: number; label: string; sub?: string }> = [
    { lx: 0.24, label: 'A', sub: 'Cổng A' },
    { lx: 0.66, label: 'B', sub: 'Cổng B' },
    { lx: 1.08, label: 'C', sub: '+18V' },
  ];

  for (const s of sockets) {
    const [sx, sy] = toPx(s.lx, -0.22);

    // Socket silkscreen halo
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, 86, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 48px "Inter", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.label, sx, sy + 132);

    if (s.sub) {
      ctx.fillStyle = s.label === 'C' ? '#b91c1c' : '#475569';
      ctx.font = '700 26px "JetBrains Mono", monospace';
      ctx.fillText(s.sub, sx, sy + 172);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Subtle powder-coat micro-pebble bump map for cream metal enclosure (linear data space)
 */
export function createPowderCoatBumpTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = 115 + Math.floor(Math.random() * 26);
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural silkscreen & embossed top face of Vietnamese "điện quang" 3-outlet white power strip
 * with red OFF / RESET master switch (matching reference photo).
 * Aspect ratio stripW=0.64 : stripL=1.88 -> 512 x 1504
 */
export function createPowerStripTopTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 512;
  const H = 1504;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Clean satin white molded ABS base
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#f7f9fc');
  grad.addColorStop(0.5, '#eff2f7');
  grad.addColorStop(1, '#e4e9f0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle molded inner rim border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  // Embossed "điện quang" brand mark at top
  ctx.font = '700 44px "Inter", "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillText('điện quang', W / 2 - 1, 90 - 1);
  ctx.fillStyle = 'rgba(100, 116, 139, 0.52)';
  ctx.fillText('điện quang', W / 2 + 1, 90 + 1);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('điện quang', W / 2, 90);

  // Dark bezel label strip for master OFF / RESET rocker switch (centered around y = 248)
  ctx.fillStyle = '#11161f';
  ctx.beginPath();
  ctx.roundRect(74, 186, W - 148, 124, 10);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px "Inter", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('OFF', 114, 248);
  ctx.fillText('RESET', W - 118, 248);

  // 3 recessed socket panel outlines below the master switch
  const socketYs = [540, 892, 1244];
  for (const sy of socketYs) {
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(72, sy - 122, W - 144, 244, 16);
    ctx.stroke();
  }

  // Two center screw recess rings between sockets
  for (const cy of [716, 1068]) {
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.38)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W / 2, cy, 32, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Bottom embossed technical rating "250V~ 16A"
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fillText('250V~ 16A', W / 2 - 1, 1442 - 1);
  ctx.fillStyle = 'rgba(100, 116, 139, 0.62)';
  ctx.fillText('250V~ 16A', W / 2, 1442);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Soft radial contact shadow decal texture for grounded lab apparatus
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}
