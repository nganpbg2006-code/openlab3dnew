/**
 * Rich Vector Canvas2D Illustrations for Periodic Table Elements 1..98
 * + Superheavy Atom Symbol (99..118) + Animated Bohr Electron Shell Renderer
 */

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTrefoil(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color = '#111',
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const a = ((i * 120 - 90) * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(0, 0, r, a - 0.52, a + 0.52);
    ctx.arc(0, 0, r * 0.34, a + 0.52, a - 0.52, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawElementIllustration(
  ctx: CanvasRenderingContext2D,
  z: number,
  cx: number,
  cy: number,
  s: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const lw = Math.max(2.2, s * 0.048);

  switch (z) {
    case 1: {
      // H: Sun and Stars
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < 12; i++) {
        const a = (i * 30 * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.8, Math.sin(a) * s * 0.8);
        ctx.lineTo(Math.cos(a - 0.14) * s * 0.45, Math.sin(a - 0.14) * s * 0.45);
        ctx.lineTo(Math.cos(a + 0.14) * s * 0.45, Math.sin(a + 0.14) * s * 0.45);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.48, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 2: {
      // He: Balloons
      const b: Array<[number, number, string]> = [
        [-0.36, -0.18, '#ef4444'],
        [0.32, -0.1, '#38bdf8'],
        [0.02, -0.34, '#facc15'],
        [-0.08, 0.05, '#22c55e'],
      ];
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = lw * 0.8;
      b.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.moveTo(x * s, y * s + s * 0.32);
        ctx.quadraticCurveTo(x * s * 0.5, s * 0.6, 0, s * 0.85);
        ctx.stroke();
      });
      b.forEach(([x, y, col]) => {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = lw * 0.7;
        ctx.beginPath();
        ctx.ellipse(x * s, y * s, s * 0.32, s * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(x * s - s * 0.1, y * s - s * 0.14, s * 0.08, s * 0.13, -0.4, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 3: {
      // Li: Batteries
      ctx.rotate(-0.55);
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.7, -s * 0.42, s * 1.32, s * 0.84, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      roundRectPath(ctx, -s * 0.7, -s * 0.42, s * 0.42, s * 0.84, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(s * 0.62, -s * 0.2, s * 0.16, s * 0.4);
      ctx.strokeRect(s * 0.62, -s * 0.2, s * 0.16, s * 0.4);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(s * 0.05, -s * 0.26);
      ctx.lineTo(-s * 0.14, s * 0.02);
      ctx.lineTo(s * 0.02, s * 0.02);
      ctx.lineTo(-s * 0.06, s * 0.28);
      ctx.lineTo(s * 0.18, -s * 0.04);
      ctx.lineTo(s * 0.02, -s * 0.04);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 4: {
      // Be: Emeralds
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#064e3b';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, -s * 0.78);
      ctx.lineTo(s * 0.4, -s * 0.78);
      ctx.lineTo(s * 0.64, -s * 0.48);
      ctx.lineTo(s * 0.64, s * 0.48);
      ctx.lineTo(s * 0.4, s * 0.78);
      ctx.lineTo(-s * 0.4, s * 0.78);
      ctx.lineTo(-s * 0.64, s * 0.48);
      ctx.lineTo(-s * 0.64, -s * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.fillRect(-s * 0.34, -s * 0.46, s * 0.68, s * 0.92);
      ctx.strokeRect(-s * 0.34, -s * 0.46, s * 0.68, s * 0.92);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, -s * 0.46);
      ctx.lineTo(s * 0.1, -s * 0.46);
      ctx.lineTo(-s * 0.34, 0.1 * s);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 5: {
      // B: Sports Equipment (Tennis racket & ball)
      ctx.rotate(0.5);
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = lw * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.25);
      ctx.lineTo(0, s * 0.85);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.24, s * 0.46, s * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = lw * 0.5;
      for (let i = -0.3; i <= 0.31; i += 0.15) {
        ctx.beginPath();
        ctx.moveTo(i * s, -s * 0.7);
        ctx.lineTo(i * s, s * 0.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s * 0.4, -s * 0.24 + i * s);
        ctx.lineTo(s * 0.4, -s * 0.24 + i * s);
        ctx.stroke();
      }
      ctx.rotate(-0.5);
      ctx.fillStyle = '#bef264';
      ctx.strokeStyle = '#4d7c0f';
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath();
      ctx.arc(-s * 0.5, s * 0.45, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 6: {
      // C: Basis of Life's Molecules (Branch, leaf, bird)
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = lw * 1.8;
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, s * 0.45);
      ctx.quadraticCurveTo(0, s * 0.25, s * 0.85, s * 0.1);
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath();
      ctx.ellipse(-s * 0.42, s * 0.12, s * 0.32, s * 0.18, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.ellipse(s * 0.12, -s * 0.15, s * 0.38, s * 0.26, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(s * 0.36, -s * 0.36, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(s * 0.52, -s * 0.4);
      ctx.lineTo(s * 0.72, -s * 0.33);
      ctx.lineTo(s * 0.52, -s * 0.28);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 7: {
      // N: Protein (Strong flexing figure)
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = lw * 0.9;
      ctx.beginPath();
      ctx.arc(0, -s * 0.54, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = lw * 2.2;
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, -s * 0.15);
      ctx.lineTo(-s * 0.68, -s * 0.15);
      ctx.lineTo(-s * 0.62, -s * 0.52);
      ctx.moveTo(s * 0.35, -s * 0.15);
      ctx.lineTo(s * 0.68, -s * 0.15);
      ctx.lineTo(s * 0.62, -s * 0.52);
      ctx.stroke();
      ctx.fillStyle = '#2563eb';
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.38, -s * 0.28);
      ctx.lineTo(s * 0.38, -s * 0.28);
      ctx.lineTo(s * 0.24, s * 0.65);
      ctx.lineTo(-s * 0.24, s * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 8: {
      // O: Air (Sky & fluffy clouds)
      ctx.fillStyle = '#38bdf8';
      roundRectPath(ctx, -s * 0.85, -s * 0.65, s * 1.7, s * 1.3, s * 0.2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      const clouds: Array<[number, number, number]> = [
        [-0.35, 0.05, 0.34],
        [0, -0.1, 0.42],
        [0.38, 0.05, 0.32],
        [-0.1, 0.22, 0.32],
        [0.22, 0.22, 0.28],
      ];
      clouds.forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 9: {
      // F: Toothpaste & Toothbrush
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, -s * 0.5);
      ctx.lineTo(-s * 0.15, -s * 0.5);
      ctx.lineTo(-s * 0.22, s * 0.55);
      ctx.lineTo(-s * 0.58, s * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillRect(-s * 0.52, -s * 0.22, s * 0.26, s * 0.45);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-s * 0.48, s * 0.55, s * 0.18, s * 0.16);
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = lw * 1.8;
      ctx.beginPath();
      ctx.moveTo(s * 0.22, -s * 0.55);
      ctx.lineTo(s * 0.55, s * 0.7);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw * 0.7;
      ctx.fillRect(s * 0.02, -s * 0.62, s * 0.24, s * 0.3);
      ctx.strokeRect(s * 0.02, -s * 0.62, s * 0.24, s * 0.3);
      break;
    }
    case 10: {
      // Ne: Advertising Signs (Neon Cup Sign)
      ctx.fillStyle = '#312e81';
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = lw * 1.4;
      roundRectPath(ctx, -s * 0.78, -s * 0.66, s * 1.56, s * 1.32, s * 0.22);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = lw * 1.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, -s * 0.05);
      ctx.lineTo(s * 0.35, -s * 0.05);
      ctx.lineTo(s * 0.24, s * 0.42);
      ctx.lineTo(-s * 0.24, s * 0.42);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.36, s * 0.16, s * 0.14, -1.3, 1.3);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      for (let x = -0.18; x <= 0.19; x += 0.18) {
        ctx.beginPath();
        ctx.moveTo(x * s, -s * 0.18);
        ctx.quadraticCurveTo((x + 0.08) * s, -s * 0.32, x * s, -s * 0.46);
        ctx.stroke();
      }
      break;
    }
    case 11: {
      // Na: Salt Shaker
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, -s * 0.42);
      ctx.lineTo(s * 0.32, -s * 0.42);
      ctx.lineTo(s * 0.44, s * 0.72);
      ctx.lineTo(-s * 0.44, s * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, s * 0.05);
      ctx.lineTo(s * 0.34, s * 0.05);
      ctx.lineTo(s * 0.42, s * 0.68);
      ctx.lineTo(-s * 0.42, s * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(0, -s * 0.42, s * 0.32, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 12: {
      // Mg: Chlorophyll Leaf
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.lineTo(s * 0.22, -s * 0.32);
      ctx.lineTo(s * 0.72, -s * 0.4);
      ctx.lineTo(s * 0.46, 0.05 * s);
      ctx.lineTo(s * 0.68, s * 0.45);
      ctx.lineTo(s * 0.12, s * 0.4);
      ctx.lineTo(0, s * 0.55);
      ctx.lineTo(-s * 0.12, s * 0.4);
      ctx.lineTo(-s * 0.68, s * 0.45);
      ctx.lineTo(-s * 0.46, 0.05 * s);
      ctx.lineTo(-s * 0.72, -s * 0.4);
      ctx.lineTo(-s * 0.22, -s * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.lineTo(0, s * 0.82);
      ctx.stroke();
      break;
    }
    case 13: {
      // Al: Airplanes
      ctx.rotate(-0.3);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.82, s * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, 0);
      ctx.lineTo(-s * 0.38, -s * 0.68);
      ctx.lineTo(-s * 0.05, -s * 0.68);
      ctx.lineTo(s * 0.22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, 0);
      ctx.lineTo(-s * 0.38, s * 0.68);
      ctx.lineTo(-s * 0.05, s * 0.68);
      ctx.lineTo(s * 0.22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(-s * 0.62, 0);
      ctx.lineTo(-s * 0.85, -s * 0.38);
      ctx.lineTo(-s * 0.62, -s * 0.38);
      ctx.lineTo(-s * 0.44, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 14: {
      // Si: Stone, Sand, and Soil
      ctx.fillStyle = '#d6b47c';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.42, s * 0.82, s * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.38);
      ctx.lineTo(-s * 0.48, -s * 0.28);
      ctx.lineTo(s * 0.15, -s * 0.45);
      ctx.lineTo(s * 0.52, s * 0.2);
      ctx.lineTo(s * 0.1, s * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, s * 0.42);
      ctx.lineTo(s * 0.25, -s * 0.12);
      ctx.lineTo(s * 0.76, s * 0.08);
      ctx.lineTo(s * 0.65, s * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 15: {
      // P: Bones
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.84, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -s * 0.32, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-s * 0.11, -s * 0.34, s * 0.07, 0, Math.PI * 2);
      ctx.arc(s * 0.11, -s * 0.34, s * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.04);
      ctx.lineTo(0, s * 0.62);
      ctx.stroke();
      for (let y = 0.08; y <= 0.46; y += 0.18) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.36, y * s);
        ctx.lineTo(s * 0.36, y * s);
        ctx.stroke();
      }
      break;
    }
    case 16: {
      // S: Eggs
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(-s * 0.12, s * 0.08, s * 0.72, s * 0.54, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath();
      ctx.arc(s * 0.06, -s * 0.02, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(-s * 0.05, -s * 0.12, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 17: {
      // Cl: Swimming Pools
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.84, s * 0.1, s * 1.68, s * 0.62, s * 0.12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fdba74';
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath();
      ctx.arc(0, -s * 0.26, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = lw * 1.6;
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.05);
      ctx.lineTo(0, s * 0.08);
      ctx.lineTo(s * 0.55, -s * 0.15);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, s * 0.38);
      ctx.quadraticCurveTo(-s * 0.25, s * 0.22, 0, s * 0.38);
      ctx.quadraticCurveTo(s * 0.3, s * 0.52, s * 0.65, s * 0.38);
      ctx.stroke();
      break;
    }
    case 18: {
      // Ar: Light Bulbs
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, -s * 0.18, s * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#334155';
      roundRectPath(ctx, -s * 0.24, s * 0.3, s * 0.48, s * 0.38, s * 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.15, s * 0.28);
      ctx.lineTo(-s * 0.1, -s * 0.15);
      ctx.lineTo(s * 0.1, -s * 0.15);
      ctx.lineTo(s * 0.15, s * 0.28);
      ctx.stroke();
      break;
    }
    case 19: {
      // K: Fruits and Vegetables
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = lw * 3;
      ctx.beginPath();
      ctx.arc(-s * 0.1, -s * 0.25, s * 0.52, 0.3, 2.2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath();
      ctx.arc(s * 0.32, s * 0.22, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-s * 0.62, s * 0.55);
      ctx.lineTo(-s * 0.1, s * 0.05);
      ctx.lineTo(s * 0.05, s * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(-s * 0.48, -s * 0.12, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 20: {
      // Ca: Shells and Bones
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#9d174d';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.08, s * 0.62, s * 0.52, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#be185d';
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath();
      ctx.arc(s * 0.1, -s * 0.1, s * 0.34, 0, Math.PI * 1.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.1, -s * 0.1, s * 0.18, 0, Math.PI * 1.4);
      ctx.stroke();
      break;
    }
    case 21: {
      // Sc: Bicycles
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = lw * 1.1;
      ctx.beginPath();
      ctx.arc(-s * 0.52, s * 0.24, s * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.52, s * 0.24, s * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = lw * 1.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.52, s * 0.24);
      ctx.lineTo(-s * 0.12, -s * 0.26);
      ctx.lineTo(s * 0.35, -s * 0.26);
      ctx.lineTo(0, s * 0.24);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.52, s * 0.24);
      ctx.lineTo(s * 0.3, -s * 0.42);
      ctx.lineTo(s * 0.48, -s * 0.42);
      ctx.stroke();
      break;
    }
    case 22: {
      // Ti: Aerospace (Stealth Jet)
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.72);
      ctx.lineTo(s * 0.82, s * 0.28);
      ctx.lineTo(s * 0.3, s * 0.45);
      ctx.lineTo(0, s * 0.25);
      ctx.lineTo(-s * 0.3, s * 0.45);
      ctx.lineTo(-s * 0.82, s * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.15, s * 0.12, s * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 23: {
      // V: Springs
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw * 1.6;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(0, i * s * 0.24, s * 0.5, s * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 24: {
      // Cr: Stainless Steel (Cutlery)
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.64, -s * 0.55);
      ctx.lineTo(-s * 0.64, s * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.64, -s * 0.55);
      ctx.lineTo(s * 0.64, s * 0.65);
      ctx.stroke();
      break;
    }
    case 25: {
      // Mn: Earthmovers (Yellow Bulldozer)
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.55, -s * 0.48, s * 0.72, s * 0.58, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(-s * 0.42, -s * 0.38, s * 0.34, s * 0.28);
      ctx.fillStyle = '#334155';
      roundRectPath(ctx, -s * 0.66, s * 0.14, s * 0.94, s * 0.34, s * 0.16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ca8a04';
      ctx.beginPath();
      ctx.moveTo(s * 0.28, s * 0.35);
      ctx.lineTo(s * 0.78, s * 0.35);
      ctx.lineTo(s * 0.64, -s * 0.2);
      ctx.lineTo(s * 0.4, s * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 26: {
      // Fe: Steel Structures (Arched Bridge)
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, s * 0.32);
      ctx.lineTo(s * 0.85, s * 0.32);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, s * 0.45, s * 0.78, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.lineWidth = lw * 0.8;
      for (let x = -0.55; x <= 0.56; x += 0.275) {
        ctx.beginPath();
        ctx.moveTo(x * s, s * 0.32);
        ctx.lineTo(x * s, -s * 0.25 + Math.abs(x) * s * 0.35);
        ctx.stroke();
      }
      break;
    }
    case 27: {
      // Co: Magnets
      ctx.lineWidth = lw * 3.2;
      ctx.strokeStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, -s * 0.08, s * 0.44, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.44, -s * 0.08);
      ctx.lineTo(-s * 0.44, s * 0.5);
      ctx.moveTo(s * 0.44, -s * 0.08);
      ctx.lineTo(s * 0.44, s * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-s * 0.56, s * 0.34, s * 0.24, s * 0.24);
      ctx.fillRect(s * 0.32, s * 0.34, s * 0.24, s * 0.24);
      break;
    }
    case 28: {
      // Ni: Coins
      const pts: Array<[number, number]> = [
        [-0.28, -0.22],
        [0.3, -0.05],
        [-0.1, 0.28],
      ];
      pts.forEach(([x, y]) => {
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(x * s, y * s, s * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(x * s, y * s, s * 0.24, 0, Math.PI * 2);
        ctx.stroke();
      });
      break;
    }
    case 29: {
      // Cu: Electric Wires
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw * 3;
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.42);
      ctx.lineTo(-s * 0.05, 0);
      ctx.stroke();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = lw * 1.4;
      [-0.25, 0, 0.25].forEach((dy) => {
        ctx.beginPath();
        ctx.moveTo(-s * 0.05, 0);
        ctx.lineTo(s * 0.68, dy * s - s * 0.15);
        ctx.stroke();
      });
      break;
    }
    case 30: {
      // Zn: Brass Instruments (Trumpet)
      ctx.rotate(-0.3);
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, -s * 0.08);
      ctx.lineTo(s * 0.25, -s * 0.08);
      ctx.lineTo(s * 0.72, -s * 0.44);
      ctx.lineTo(s * 0.72, s * 0.44);
      ctx.lineTo(s * 0.25, s * 0.08);
      ctx.lineTo(-s * 0.75, s * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-s * 0.22, -s * 0.3, s * 0.32, s * 0.22);
      break;
    }
    case 31: {
      // Ga: LEDs (Digital Clock 12:30)
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.84, -s * 0.46, s * 1.68, s * 0.92, s * 0.16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.font = `bold ${Math.round(s * 0.56)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('12:30', 0, s * 0.03);
      break;
    }
    case 32: {
      // Ge: Semiconductor Electronics (Chip)
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.48, -s * 0.48, s * 0.96, s * 0.96, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = lw * 1.1;
      for (let i = -0.3; i <= 0.31; i += 0.2) {
        ctx.beginPath();
        ctx.moveTo(i * s, -s * 0.48);
        ctx.lineTo(i * s, -s * 0.76);
        ctx.moveTo(i * s, s * 0.48);
        ctx.lineTo(i * s, s * 0.76);
        ctx.moveTo(-s * 0.48, i * s);
        ctx.lineTo(-s * 0.76, i * s);
        ctx.moveTo(s * 0.48, i * s);
        ctx.lineTo(s * 0.76, i * s);
        ctx.stroke();
      }
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-s * 0.22, -s * 0.22, s * 0.44, s * 0.44);
      break;
    }
    case 33: {
      // As: Poison Bottle
      ctx.fillStyle = '#9333ea';
      ctx.strokeStyle = '#3b0764';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.46, -s * 0.25, s * 0.92, s * 0.95, s * 0.22);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-s * 0.18, -s * 0.62, s * 0.36, s * 0.38);
      ctx.strokeRect(-s * 0.18, -s * 0.62, s * 0.36, s * 0.38);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, s * 0.14, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b0764';
      ctx.beginPath();
      ctx.arc(-s * 0.08, s * 0.12, s * 0.06, 0, Math.PI * 2);
      ctx.arc(s * 0.08, s * 0.12, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 34: {
      // Se: Copiers
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.66, -s * 0.2, s * 1.32, s * 0.8, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-s * 0.56, -s * 0.42, s * 1.12, s * 0.24);
      ctx.strokeRect(-s * 0.56, -s * 0.42, s * 1.12, s * 0.24);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s * 0.32, -s * 0.02, s * 0.48, s * 0.26);
      ctx.strokeRect(s * 0.32, -s * 0.02, s * 0.48, s * 0.26);
      break;
    }
    case 35: {
      // Br: Photography Film
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = lw;
      ctx.fillRect(-s * 0.82, -s * 0.45, s * 1.64, s * 0.9);
      ctx.fillStyle = '#f8fafc';
      for (let x = -0.68; x <= 0.68; x += 0.26) {
        ctx.fillRect(x * s - s * 0.06, -s * 0.38, s * 0.12, s * 0.1);
        ctx.fillRect(x * s - s * 0.06, s * 0.28, s * 0.12, s * 0.1);
      }
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-s * 0.65, -s * 0.2, s * 0.55, s * 0.4);
      ctx.fillRect(s * 0.1, -s * 0.2, s * 0.55, s * 0.4);
      break;
    }
    case 36: {
      // Kr: Flashlights
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(s * 0.28, -s * 0.26);
      ctx.lineTo(s * 0.86, -s * 0.6);
      ctx.lineTo(s * 0.86, s * 0.6);
      ctx.lineTo(s * 0.28, s * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.8, -s * 0.26, s * 0.96, s * 0.52, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(s * 0.14, -s * 0.34, s * 0.2, s * 0.68);
      ctx.strokeRect(s * 0.14, -s * 0.34, s * 0.2, s * 0.68);
      break;
    }
    case 37: {
      // Rb: Global Navigation (Globe + Satellite)
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(-s * 0.12, s * 0.18, s * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(-s * 0.24, s * 0.1, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.78, s * 0.28, -0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(s * 0.35, -s * 0.58, s * 0.26, s * 0.22);
      break;
    }
    case 38: {
      // Sr: Fireworks
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.84, 0, Math.PI * 2);
      ctx.fill();
      const cols = ['#ef4444', '#facc15', '#38bdf8', '#f472b6', '#4ade80'];
      for (let i = 0; i < 12; i++) {
        const a = (i * 30 * Math.PI) / 180;
        ctx.strokeStyle = cols[i % cols.length];
        ctx.lineWidth = lw * 1.1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * s * 0.66, Math.sin(a) * s * 0.66);
        ctx.stroke();
      }
      break;
    }
    case 39: {
      // Y: Lasers
      ctx.fillStyle = '#475569';
      ctx.fillRect(-s * 0.8, -s * 0.22, s * 0.58, s * 0.44);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = lw * 1.6;
      ctx.beginPath();
      ctx.moveTo(-s * 0.22, 0);
      ctx.lineTo(s * 0.82, 0);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(s * 0.65, 0, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 40: {
      // Zr: Chemical Pipelines
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = lw * 3.4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, -s * 0.35);
      ctx.lineTo(0, -s * 0.35);
      ctx.lineTo(0, s * 0.35);
      ctx.lineTo(s * 0.75, s * 0.35);
      ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, -s * 0.35);
      ctx.lineTo(0, -s * 0.35);
      ctx.lineTo(0, s * 0.35);
      ctx.lineTo(s * 0.75, s * 0.35);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 41: {
      // Nb: Mag Lev Trains
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-s * 0.85, s * 0.35, s * 1.7, s * 0.2);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.8, s * 0.2);
      ctx.lineTo(-s * 0.8, -s * 0.25);
      ctx.lineTo(s * 0.25, -s * 0.25);
      ctx.quadraticCurveTo(s * 0.75, -s * 0.22, s * 0.84, s * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(-s * 0.75, -s * 0.05, s * 1.25, s * 0.12);
      break;
    }
    case 42: {
      // Mo: Cutting Tools (Scissors)
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = lw * 1.8;
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, -s * 0.35);
      ctx.lineTo(s * 0.35, s * 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, s * 0.35);
      ctx.lineTo(s * 0.35, -s * 0.25);
      ctx.stroke();
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = lw * 1.6;
      ctx.beginPath();
      ctx.arc(s * 0.48, -s * 0.34, s * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.48, s * 0.34, s * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 43: {
      // Tc: Radioactive Diagnosis
      ctx.fillStyle = '#1e3a8a';
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.74, -s * 0.62, s * 1.48, s * 1.24, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#93c5fd';
      ctx.beginPath();
      ctx.arc(0, -s * 0.04, s * 0.38, 0, Math.PI * 2);
      ctx.fill();
      drawTrefoil(ctx, 0, -s * 0.04, s * 0.26, '#1e3a8a');
      break;
    }
    case 44: {
      // Ru: Electric Switches
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, s * 0.15);
      ctx.lineTo(-s * 0.3, s * 0.15);
      ctx.moveTo(s * 0.3, s * 0.15);
      ctx.lineTo(s * 0.75, s * 0.15);
      ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = lw * 1.8;
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, s * 0.15);
      ctx.lineTo(s * 0.25, -s * 0.35);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(-s * 0.3, s * 0.15, s * 0.12, 0, Math.PI * 2);
      ctx.arc(s * 0.3, s * 0.15, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 45: {
      // Rh: Searchlight Reflectors
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.1);
      ctx.lineTo(-s * 0.75, -s * 0.72);
      ctx.lineTo(s * 0.75, -s * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, s * 0.1, s * 0.45, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-s * 0.16, s * 0.52, s * 0.32, s * 0.24);
      break;
    }
    case 46: {
      // Pd: Pollution Control (Car)
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, s * 0.32);
      ctx.lineTo(-s * 0.72, -s * 0.04);
      ctx.lineTo(-s * 0.38, -s * 0.42);
      ctx.lineTo(s * 0.34, -s * 0.42);
      ctx.lineTo(s * 0.68, -s * 0.04);
      ctx.lineTo(s * 0.76, s * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(-s * 0.3, -s * 0.32, s * 0.58, s * 0.28);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-s * 0.42, s * 0.34, s * 0.2, 0, Math.PI * 2);
      ctx.arc(s * 0.42, s * 0.34, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 47: {
      // Ag: Silver Jewelry (Ring/Bracelet)
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = lw * 3.2;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.05, s * 0.56, s * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = lw * 1.2;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.02, s * 0.56, s * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 48: {
      // Cd: Paint (Palette & Brush)
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(-s * 0.06, s * 0.05, s * 0.68, s * 0.56, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const dabs: Array<[number, number, string]> = [
        [-0.36, -0.1, '#ef4444'],
        [-0.08, -0.28, '#eab308'],
        [0.24, -0.2, '#22c55e'],
        [0.32, 0.14, '#3b82f6'],
      ];
      dabs.forEach(([x, y, c]) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x * s, y * s, s * 0.14, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 49: {
      // In: LCDs
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.64, -s * 0.62, s * 1.28, s * 0.88, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-s * 0.52, -s * 0.5, s * 1.04, s * 0.64);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-s * 0.78, s * 0.32, s * 1.56, s * 0.22);
      ctx.strokeRect(-s * 0.78, s * 0.32, s * 1.56, s * 0.22);
      break;
    }
    case 50: {
      // Sn: Plated Food Cans
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.44, -s * 0.56, s * 0.88, s * 1.18, s * 0.12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-s * 0.44, -s * 0.24, s * 0.88, s * 0.56);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, s * 0.04, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 51: {
      // Sb: Car Batteries
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.72, -s * 0.32, s * 1.44, s * 0.92, s * 0.12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-s * 0.5, -s * 0.52, s * 0.24, s * 0.2);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(s * 0.26, -s * 0.52, s * 0.24, s * 0.2);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(s * 0.08, -s * 0.14);
      ctx.lineTo(-s * 0.16, s * 0.18);
      ctx.lineTo(0, s * 0.18);
      ctx.lineTo(-s * 0.08, s * 0.46);
      ctx.lineTo(s * 0.2, s * 0.1);
      ctx.lineTo(s * 0.02, s * 0.1);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 52: {
      // Te: Thermoelectric Coolers
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-s * 0.64, -s * 0.52, s * 0.64, s * 1.04);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, -s * 0.52, s * 0.64, s * 1.04);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = lw;
      ctx.strokeRect(-s * 0.64, -s * 0.52, s * 1.28, s * 1.04);
      break;
    }
    case 53: {
      // I: Disinfectant
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.46, -s * 0.24, s * 0.92, s * 0.92, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillRect(-s * 0.34, -s * 0.06, s * 0.68, s * 0.56);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-s * 0.08, s * 0.04, s * 0.16, s * 0.36);
      ctx.fillRect(-s * 0.18, s * 0.14, s * 0.36, s * 0.16);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-s * 0.2, -s * 0.58, s * 0.4, s * 0.34);
      break;
    }
    case 54: {
      // Xe: High-Intensity Lamps (Lighthouse)
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.48);
      ctx.lineTo(-s * 0.86, -s * 0.72);
      ctx.lineTo(-s * 0.86, -s * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.48);
      ctx.lineTo(s * 0.86, -s * 0.72);
      ctx.lineTo(s * 0.86, -s * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, -s * 0.38);
      ctx.lineTo(s * 0.24, -s * 0.38);
      ctx.lineTo(s * 0.38, s * 0.74);
      ctx.lineTo(-s * 0.38, s * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-s * 0.28, -s * 0.1, s * 0.56, s * 0.26);
      ctx.fillRect(-s * 0.33, s * 0.38, s * 0.66, s * 0.24);
      break;
    }
    case 55: {
      // Cs: Atomic Clocks
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.84, -s * 0.42, s * 1.68, s * 0.84, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-s * 0.7, -s * 0.26, s * 1.4, s * 0.52);
      ctx.fillStyle = '#38bdf8';
      ctx.font = `bold ${Math.round(s * 0.34)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('11:59:59', 0, 0);
      break;
    }
    case 56: {
      // Ba: X-Ray Diagnosis
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.64, -s * 0.68, s * 1.28, s * 1.36, s * 0.12);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = lw * 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.5);
      ctx.lineTo(0, s * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(s * 0.12, s * 0.12, s * 0.28, s * 0.36, 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 57: {
      // La: Telescope Lenses
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.05);
      ctx.lineTo(-s * 0.42, s * 0.75);
      ctx.moveTo(0, s * 0.05);
      ctx.lineTo(s * 0.42, s * 0.75);
      ctx.stroke();
      ctx.rotate(-0.45);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.fillRect(-s * 0.68, -s * 0.2, s * 1.36, s * 0.4);
      ctx.strokeRect(-s * 0.68, -s * 0.2, s * 1.36, s * 0.4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(s * 0.54, -s * 0.24, s * 0.18, s * 0.48);
      break;
    }
    case 58: {
      // Ce: Lighter Flints
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.32, -s * 0.04, s * 0.64, s * 0.78, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-s * 0.32, -s * 0.24, s * 0.64, s * 0.24);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.quadraticCurveTo(s * 0.32, -s * 0.4, 0, -s * 0.26);
      ctx.quadraticCurveTo(-s * 0.32, -s * 0.4, 0, -s * 0.8);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -s * 0.42, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 59: {
      // Pr: Torchworkers' Eyeglasses
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.58, -s * 0.24, s * 0.5, s * 0.34, s * 0.1);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, s * 0.08, -s * 0.24, s * 0.5, s * 0.34, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.08, -s * 0.1);
      ctx.lineTo(s * 0.08, -s * 0.1);
      ctx.stroke();
      break;
    }
    case 60: {
      // Nd: Electric Motor Magnets (Electric Car)
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, s * 0.32);
      ctx.lineTo(-s * 0.68, -s * 0.06);
      ctx.lineTo(-s * 0.32, -s * 0.42);
      ctx.lineTo(s * 0.32, -s * 0.42);
      ctx.lineTo(s * 0.72, -s * 0.04);
      ctx.lineTo(s * 0.76, s * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-s * 0.42, s * 0.34, s * 0.2, 0, Math.PI * 2);
      ctx.arc(s * 0.42, s * 0.34, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, s * 0.06, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 61: {
      // Pm: Luminous Dials
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -s * 0.42);
      ctx.moveTo(0, 0);
      ctx.lineTo(s * 0.34, s * 0.16);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * 30 * Math.PI) / 180;
        ctx.fillStyle = '#86efac';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * s * 0.54, Math.sin(a) * s * 0.54, s * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 62: {
      // Sm: Electric Motor Magnets (Model Plane)
      ctx.rotate(-0.25);
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.78, s * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-s * 0.18, -s * 0.58, s * 0.32, s * 1.16);
      ctx.strokeRect(-s * 0.18, -s * 0.58, s * 0.32, s * 1.16);
      break;
    }
    case 63: {
      // Eu: Color Televisions
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.76, -s * 0.52, s * 1.52, s * 1.08, s * 0.14);
      ctx.fill();
      ctx.stroke();
      const cols = ['#ef4444', '#22c55e', '#3b82f6', '#facc15'];
      cols.forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.fillRect(-s * 0.6 + idx * s * 0.3, -s * 0.38, s * 0.3, s * 0.76);
      });
      break;
    }
    case 64: {
      // Gd: MRI Diagnosis
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.68, -s * 0.64, s * 1.36, s * 1.28, s * 0.22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(0, -s * 0.04, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-s * 0.3, s * 0.14, s * 0.6, s * 0.42);
      break;
    }
    case 65: {
      // Tb: Fluorescent Lamps
      ctx.rotate(-0.45);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = lw * 1.4;
      roundRectPath(ctx, -s * 0.84, -s * 0.18, s * 1.68, s * 0.36, s * 0.12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-s * 0.88, -s * 0.2, s * 0.16, s * 0.4);
      ctx.fillRect(s * 0.72, -s * 0.2, s * 0.16, s * 0.4);
      break;
    }
    case 66: {
      // Dy: Smart Material Actuators
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = lw;
      ctx.fillRect(-s * 0.7, -s * 0.28, s * 0.84, s * 0.56);
      ctx.strokeRect(-s * 0.7, -s * 0.28, s * 0.84, s * 0.56);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(s * 0.14, -s * 0.14, s * 0.62, s * 0.28);
      ctx.strokeRect(s * 0.14, -s * 0.14, s * 0.62, s * 0.28);
      break;
    }
    case 67:
    case 69: {
      // Ho & Tm: Laser Surgery
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, -s * 0.38, s * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      roundRectPath(ctx, -s * 0.42, -s * 0.08, s * 0.84, s * 0.72, s * 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = lw * 1.5;
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, -s * 0.65);
      ctx.lineTo(0, s * 0.28);
      ctx.stroke();
      break;
    }
    case 68: {
      // Er: Optical Fiber Communications
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = lw * 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.65, s * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.45, s * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(s * 0.65, 0, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 70: {
      // Yb: Scientific Fiber Lasers
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.fillRect(-s * 0.8, s * 0.18, s * 1.6, s * 0.42);
      ctx.strokeRect(-s * 0.8, s * 0.18, s * 1.6, s * 0.42);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = lw * 1.5;
      ctx.beginPath();
      ctx.moveTo(-s * 0.6, -s * 0.22);
      ctx.lineTo(s * 0.68, -s * 0.22);
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-s * 0.72, -s * 0.4, s * 0.34, s * 0.36);
      break;
    }
    case 71: {
      // Lu: Photodynamic Medicine
      ctx.fillStyle = '#0d9488';
      ctx.strokeStyle = '#115e59';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, s * 0.15, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(250,204,21,0.55)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.15, -s * 0.75);
      ctx.lineTo(s * 0.15, -s * 0.75);
      ctx.lineTo(s * 0.45, s * 0.2);
      ctx.lineTo(-s * 0.45, s * 0.2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 72: {
      // Hf: Nuclear Submarines
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.18, s * 0.78, s * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-s * 0.16, -s * 0.44, s * 0.32, s * 0.36);
      ctx.strokeRect(-s * 0.16, -s * 0.44, s * 0.32, s * 0.36);
      ctx.strokeStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.44);
      ctx.lineTo(0, -s * 0.68);
      ctx.lineTo(s * 0.16, -s * 0.68);
      ctx.stroke();
      break;
    }
    case 73: {
      // Ta: Mobile Phones
      ctx.rotate(0.25);
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.38, -s * 0.68, s * 0.76, s * 1.36, s * 0.16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(-s * 0.26, -s * 0.52, s * 0.52, s * 0.5);
      ctx.fillStyle = '#334155';
      for (let r = 0; r < 3; r++) {
        for (let c = -1; c <= 1; c++) {
          ctx.fillRect(c * s * 0.18 - s * 0.06, s * 0.1 + r * s * 0.16, s * 0.12, s * 0.1);
        }
      }
      break;
    }
    case 74: {
      // W: Lamp Filaments
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, -s * 0.18, s * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, s * 0.28);
      ctx.lineTo(-s * 0.16, -s * 0.2);
      ctx.lineTo(-s * 0.06, -s * 0.05);
      ctx.lineTo(0, -s * 0.22);
      ctx.lineTo(s * 0.08, -s * 0.05);
      ctx.lineTo(s * 0.16, -s * 0.2);
      ctx.lineTo(s * 0.2, s * 0.28);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-s * 0.22, s * 0.3, s * 0.44, s * 0.36);
      break;
    }
    case 75: {
      // Re: Rocket Engines
      ctx.rotate(0.5);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, s * 0.45);
      ctx.lineTo(0, s * 0.88);
      ctx.lineTo(s * 0.2, s * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.quadraticCurveTo(s * 0.36, -s * 0.2, s * 0.26, s * 0.45);
      ctx.lineTo(-s * 0.26, s * 0.45);
      ctx.quadraticCurveTo(-s * 0.36, -s * 0.2, 0, -s * 0.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-s * 0.26, s * 0.15);
      ctx.lineTo(-s * 0.52, s * 0.52);
      ctx.lineTo(-s * 0.24, s * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * 0.26, s * 0.15);
      ctx.lineTo(s * 0.52, s * 0.52);
      ctx.lineTo(s * 0.24, s * 0.45);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 76: {
      // Os: Pen Points
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = lw;
      ctx.fillRect(-s * 0.72, -s * 0.25, s * 1.44, s * 0.92);
      ctx.strokeRect(-s * 0.72, -s * 0.25, s * 1.44, s * 0.92);
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = lw * 2.2;
      ctx.beginPath();
      ctx.moveTo(s * 0.6, -s * 0.68);
      ctx.lineTo(-s * 0.12, s * 0.18);
      ctx.stroke();
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, s * 0.35);
      ctx.quadraticCurveTo(-s * 0.2, s * 0.1, s * 0.2, s * 0.38);
      ctx.stroke();
      break;
    }
    case 77: {
      // Ir: Spark Plugs
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.fillRect(-s * 0.22, -s * 0.65, s * 0.44, s * 0.66);
      ctx.strokeRect(-s * 0.22, -s * 0.65, s * 0.44, s * 0.66);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-s * 0.32, 0, s * 0.64, s * 0.45);
      ctx.strokeRect(-s * 0.32, 0, s * 0.64, s * 0.45);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.45);
      ctx.lineTo(-s * 0.14, s * 0.65);
      ctx.lineTo(s * 0.12, s * 0.75);
      ctx.stroke();
      break;
    }
    case 78: {
      // Pt: Labware
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.28);
      ctx.lineTo(s * 0.55, -s * 0.28);
      ctx.lineTo(s * 0.35, s * 0.56);
      ctx.lineTo(-s * 0.35, s * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, s * 0.1);
      ctx.lineTo(s * 0.4, s * 0.1);
      ctx.lineTo(s * 0.32, s * 0.52);
      ctx.lineTo(-s * 0.32, s * 0.52);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 79: {
      // Au: Gold Jewelry (Crown)
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, s * 0.5);
      ctx.lineTo(-s * 0.76, -s * 0.32);
      ctx.lineTo(-s * 0.3, s * 0.05);
      ctx.lineTo(0, -s * 0.55);
      ctx.lineTo(s * 0.3, s * 0.05);
      ctx.lineTo(s * 0.76, -s * 0.32);
      ctx.lineTo(s * 0.68, s * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, s * 0.22, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(-s * 0.38, s * 0.24, s * 0.09, 0, Math.PI * 2);
      ctx.arc(s * 0.38, s * 0.24, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 80:
    case 81: {
      // Hg & Tl: Thermometers
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.52, -s * 0.68, s * 0.34, s * 1.1, s * 0.16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = z === 80 ? '#ef4444' : '#0284c7';
      ctx.beginPath();
      ctx.arc(-s * 0.35, s * 0.48, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(
        -s * 0.42,
        z === 80 ? -s * 0.32 : s * 0.02,
        s * 0.14,
        z === 80 ? s * 0.72 : s * 0.4,
      );
      if (z === 80) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(s * 0.35, -s * 0.15, s * 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = lw * 1.2;
        for (let i = 0; i < 6; i++) {
          const a = (i * 60 * Math.PI) / 180;
          ctx.beginPath();
          ctx.moveTo(s * 0.34, -s * 0.08);
          ctx.lineTo(s * 0.34 + Math.cos(a) * s * 0.32, -s * 0.08 + Math.sin(a) * s * 0.32);
          ctx.stroke();
        }
      }
      break;
    }
    case 82: {
      // Pb: Weights (Dumbbell)
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = lw;
      ctx.fillRect(-s * 0.55, -s * 0.12, s * 1.1, s * 0.24);
      ctx.strokeRect(-s * 0.55, -s * 0.12, s * 1.1, s * 0.24);
      roundRectPath(ctx, -s * 0.78, -s * 0.44, s * 0.32, s * 0.88, s * 0.1);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, s * 0.46, -s * 0.44, s * 0.32, s * 0.88, s * 0.1);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 83: {
      // Bi: Fire Sprinklers
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, s * 0.65);
      ctx.quadraticCurveTo(-s * 0.2, 0, 0, s * 0.65);
      ctx.quadraticCurveTo(s * 0.2, -s * 0.05, s * 0.5, s * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-s * 0.25, -s * 0.72, s * 0.5, s * 0.28);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = lw;
      for (let x = -0.4; x <= 0.41; x += 0.2) {
        ctx.beginPath();
        ctx.moveTo(x * s * 0.4, -s * 0.4);
        ctx.lineTo(x * s, s * 0.22);
        ctx.stroke();
      }
      break;
    }
    case 84: {
      // Po: Anti-Static Brushes
      ctx.rotate(-0.4);
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.72, -s * 0.24, s * 1.0, s * 0.34, s * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(s * 0.24, -s * 0.32, s * 0.52, s * 0.5);
      ctx.strokeRect(s * 0.24, -s * 0.32, s * 0.52, s * 0.5);
      break;
    }
    case 85: {
      // At: Radioactive Medicine
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawTrefoil(ctx, 0, 0, s * 0.48, '#1e293b');
      break;
    }
    case 86: {
      // Rn: Surgical Implants
      ctx.fillStyle = '#fca5a5';
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.62, s * 0.48, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#334155';
      roundRectPath(ctx, -s * 0.26, -s * 0.12, s * 0.52, s * 0.24, s * 0.1);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 87: {
      // Fr: Laser Atom Traps
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = lw * 1.3;
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, -s * 0.75);
      ctx.lineTo(s * 0.75, s * 0.75);
      ctx.moveTo(s * 0.75, -s * 0.75);
      ctx.lineTo(-s * 0.75, s * 0.75);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 88: {
      // Ra: Luminous Watches
      ctx.fillStyle = '#334155';
      ctx.fillRect(-s * 0.28, -s * 0.82, s * 0.56, s * 1.64);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -s * 0.34);
      ctx.moveTo(0, 0);
      ctx.lineTo(s * 0.28, 0);
      ctx.stroke();
      break;
    }
    case 89: {
      // Ac: Radioactive Medicine (Syringe)
      ctx.rotate(-0.6);
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.fillRect(-s * 0.52, -s * 0.2, s * 0.9, s * 0.4);
      ctx.strokeRect(-s * 0.52, -s * 0.2, s * 0.9, s * 0.4);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(-s * 0.15, -s * 0.16, s * 0.48, s * 0.32);
      ctx.beginPath();
      ctx.moveTo(s * 0.38, 0);
      ctx.lineTo(s * 0.82, 0);
      ctx.moveTo(-s * 0.75, 0);
      ctx.lineTo(-s * 0.52, 0);
      ctx.stroke();
      break;
    }
    case 90: {
      // Th: Gas Lamp Mantles (Lantern)
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = lw;
      ctx.fillRect(-s * 0.38, s * 0.3, s * 0.76, s * 0.38);
      ctx.strokeRect(-s * 0.38, s * 0.3, s * 0.76, s * 0.38);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#ca8a04';
      ctx.fillRect(-s * 0.3, -s * 0.32, s * 0.6, s * 0.62);
      ctx.strokeRect(-s * 0.3, -s * 0.32, s * 0.6, s * 0.62);
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(0, -s * 0.32, s * 0.36, Math.PI, 0);
      ctx.fill();
      break;
    }
    case 91:
    case 93:
    case 97: {
      // Pa, Np, Bk: Radioactive / Nuclear Waste
      ctx.fillStyle = z === 93 ? '#38bdf8' : '#facc15';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      roundRectPath(ctx, -s * 0.46, -s * 0.62, s * 0.92, s * 1.24, s * 0.1);
      ctx.fill();
      ctx.stroke();
      drawTrefoil(ctx, 0, 0, s * 0.34, '#0f172a');
      break;
    }
    case 92: {
      // U: Nuclear Power (Cooling Towers)
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-s * 0.58, s * 0.65);
      ctx.quadraticCurveTo(-s * 0.34, 0, -s * 0.42, -s * 0.35);
      ctx.lineTo(s * 0.14, -s * 0.35);
      ctx.quadraticCurveTo(s * 0.06, 0, s * 0.3, s * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-s * 0.14, -s * 0.52, s * 0.2, 0, Math.PI * 2);
      ctx.arc(s * 0.06, -s * 0.6, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 94: {
      // Pu: Nuclear Weapons (Mushroom Cloud)
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-s * 0.22, -s * 0.05, s * 0.44, s * 0.72);
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.26, s * 0.68, s * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.32, s * 0.42, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 95: {
      // Am: Smoke Detectors
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.18, s * 0.72, s * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(s * 0.26, -s * 0.16, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, s * 0.68);
      ctx.quadraticCurveTo(0, s * 0.42, -s * 0.14, s * 0.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.15, s * 0.68);
      ctx.quadraticCurveTo(s * 0.3, s * 0.42, s * 0.12, s * 0.22);
      ctx.stroke();
      break;
    }
    case 96: {
      // Cm: Mineral Analyzers (Mars Rover)
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-s * 0.8, s * 0.42, s * 1.6, s * 0.28);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw;
      ctx.fillRect(-s * 0.5, -s * 0.12, s * 0.9, s * 0.38);
      ctx.strokeRect(-s * 0.5, -s * 0.12, s * 0.9, s * 0.38);
      ctx.fillStyle = '#1e293b';
      [-0.4, 0, 0.35].forEach((x) => {
        ctx.beginPath();
        ctx.arc(x * s, s * 0.36, s * 0.15, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.beginPath();
      ctx.moveTo(s * 0.22, -s * 0.12);
      ctx.lineTo(s * 0.22, -s * 0.52);
      ctx.lineTo(s * 0.44, -s * 0.52);
      ctx.stroke();
      break;
    }
    case 98: {
      // Cf: Mineral Analyzers (Drill Rig)
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-s * 0.8, s * 0.25, s * 1.6, s * 0.45);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = lw * 1.4;
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, s * 0.25);
      ctx.lineTo(0, -s * 0.68);
      ctx.lineTo(s * 0.32, s * 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.5);
      ctx.lineTo(0, s * 0.6);
      ctx.stroke();
      break;
    }
    default: {
      // Superheavy (99-118) subtle atom symbol for Detail Card
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = lw * 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.65, s * 0.25, 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.65, s * 0.25, -0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#0c6e9e';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

export function drawBohrAtomCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  shells: number[],
  symbol: string,
  timeSec: number,
): void {
  const cx = width / 2;
  const cy = height / 2;
  ctx.clearRect(0, 0, width, height);

  const maxR = Math.min(width, height) * 0.44;
  const minR = 24;
  const step = shells.length > 1 ? (maxR - minR) / (shells.length - 1) : 0;

  // Nucleus
  const nucGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 15);
  nucGrad.addColorStop(0, '#7dd3fc');
  nucGrad.addColorStop(1, '#0c6e9e');
  ctx.fillStyle = nucGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, cx, cy + 0.5);

  // Orbit rings & electrons
  shells.forEach((count, sIdx) => {
    const r = minR + sIdx * step;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const speed = (sIdx % 2 === 0 ? 1 : -1) * (0.85 / (1 + sIdx * 0.35));
    for (let e = 0; e < count; e++) {
      const angle = (e / count) * Math.PI * 2 + timeSec * speed;
      const ex = cx + Math.cos(angle) * r;
      const ey = cy + Math.sin(angle) * r;
      ctx.fillStyle = sIdx === shells.length - 1 ? '#fde047' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(ex, ey, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}
