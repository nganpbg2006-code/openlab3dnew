import * as THREE from 'three';

export function createLaserTopPlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, w, h);

  const labels = ['TIA 1', 'TIA 2', 'TIA 3'];
  const yPositions = [h * 0.21, h * 0.5, h * 0.79];
  labels.forEach((txt, i) => {
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 54px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, w * 0.25, yPositions[i]);

    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.76, yPositions[i]);
    ctx.lineTo(w * 0.93, yPositions[i]);
    ctx.stroke();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createRockerSwitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(w * 0.485, 0, w * 0.03, h);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(w * 0.25, h * 0.34);
  ctx.lineTo(w * 0.25, h * 0.66);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w * 0.75, h * 0.5, w * 0.11, 0, Math.PI * 2);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Texture vết nứt trên mặt thấu kính: các đường nứt răng cưa tỏa ra từ một
 * điểm va đập, kèm vài vòng nứt đồng tâm đứt đoạn. Nền trong suốt để chỉ
 * hiện các đường nứt trên mặt kính. Dùng cho cảnh báo thấu kính để quá lâu
 * trong vùng tiêu điểm của tia laser (xem laser/focusDanger.ts).
 * Vẽ bằng bộ sinh số giả ngẫu nhiên cố định (LCG) để texture ổn định.
 */
export function createLensCrackTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  let seed = 20261202;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const cx = size * 0.5;
  const cy = size * 0.52;

  const drawJaggedLine = (
    angle: number,
    length: number,
    strokeStyle: string,
    lineWidth: number,
  ) => {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let x = cx;
    let y = cy;
    ctx.moveTo(x, y);
    const steps = 9 + Math.floor(rand() * 5);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const r = length * t;
      const wobble = (rand() - 0.5) * length * 0.16;
      const a = angle + (rand() - 0.5) * 0.35;
      x = cx + Math.cos(a) * r + Math.cos(a + Math.PI / 2) * wobble;
      y = cy + Math.sin(a) * r + Math.sin(a + Math.PI / 2) * wobble;
      ctx.lineTo(x, y);
      // Nhánh nứt phụ ở giữa đường chính
      if (i > 2 && i < steps - 1 && rand() < 0.45) {
        const bx = x;
        const by = y;
        const bAngle = a + (rand() < 0.5 ? 1 : -1) * (0.5 + rand() * 0.5);
        const bLen = length * (0.12 + rand() * 0.16);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(bAngle) * bLen, by + Math.sin(bAngle) * bLen);
        ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  };

  // Vòng nứt đồng tâm đứt đoạn quanh điểm va đập
  for (const ringR of [size * 0.09, size * 0.16, size * 0.24]) {
    for (let k = 0; k < 5; k++) {
      const a0 = rand() * Math.PI * 2;
      const a1 = a0 + 0.5 + rand() * 0.9;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, a0, a1);
      ctx.stroke();
    }
  }

  // Các đường nứt chính (vẽ 2 lớp: viền sáng rồi lõi tối để nổi trên kính)
  const rayCount = 11;
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    const length = size * (0.28 + rand() * 0.22);
    drawJaggedLine(angle, length, 'rgba(255, 255, 255, 0.4)', 5);
    drawJaggedLine(angle, length, 'rgba(15, 23, 42, 0.85)', 2.5);
  }

  // Điểm va đập: vùng kính mẻ nhỏ ở tâm
  ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.arc(cx - size * 0.012, cy - size * 0.012, size * 0.014, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
