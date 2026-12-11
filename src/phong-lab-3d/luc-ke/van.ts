import * as THREE from 'three';
import { DYNAMO_DIM, type DynamometerSpec } from './cau-hinh';

const YELLOW_FACE_HEX = '#FACC15';
const YELLOW_EDGE_HEX = '#CA8A04';
const INK_BLACK_HEX = '#000000';
const INK_CRISP_HEX = '#030712';

function configureCrispTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates an ultra-crisp 1024 x 4096 CanvasTexture for the flat front
 * yellow scale faceplate facing +Z with 1:1 aspect compensation so "1N / 2.5N / 5N",
 * STB emblem logo, numbers, and graduation ticks render razor-sharp.
 */
export function createScaleFaceplateTexture(
  spec: DynamometerSpec,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 4096;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const {
    FACE_WIDTH,
    FACE_HALF_W,
    FACE_HEIGHT,
    HEADER_TOP,
    SLOT_HALF_W,
    SLOT_TOP,
    Y_ZERO,
    L_SCALE,
  } = DYNAMO_DIM;

  const pxPerUnitX = W / FACE_WIDTH;
  const pxPerUnitY = H / FACE_HEIGHT;
  const aspectCompX = pxPerUnitX / pxPerUnitY;
  const toX = (xWorld: number) => (xWorld + FACE_HALF_W) * pxPerUnitX;
  const toY = (yWorld: number) => (HEADER_TOP - yWorld) * pxPerUnitY;

  // 1. Vibrant lab yellow base (#FACC15) with gentle cylindrical edge bevel hint
  const edgeGrad = ctx.createLinearGradient(0, 0, W, 0);
  edgeGrad.addColorStop(0.0, YELLOW_EDGE_HEX);
  edgeGrad.addColorStop(0.06, YELLOW_FACE_HEX);
  edgeGrad.addColorStop(0.94, YELLOW_FACE_HEX);
  edgeGrad.addColorStop(1.0, YELLOW_EDGE_HEX);
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical studio sheen across top header
  const topGrad = ctx.createLinearGradient(0, 0, 0, toY(SLOT_TOP));
  topGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  topGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  topGrad.addColorStop(1, 'rgba(0, 0, 0, 0.04)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, toY(SLOT_TOP));

  // 2. Crisp Bold Header Label ("1N", "2.5N", "5N")
  const cx = toX(0);
  const labelWorldH = spec.label.length >= 4 ? 0.056 : 0.076;
  const labelFontPx = Math.round(labelWorldH * pxPerUnitY);
  ctx.save();
  ctx.translate(cx, toY(0.655));
  ctx.scale(aspectCompX, 1);
  ctx.fillStyle = INK_BLACK_HEX;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${labelFontPx}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText(spec.label, 0, 0);
  ctx.restore();

  // 3. Compact Crisp Emblem Logo ("STB") below the GHĐ label
  const logoCenterY = toY(0.495);
  const boxWorldW = 0.074;
  const boxWorldH = 0.052;
  const boxPxW = boxWorldW * pxPerUnitY;
  const boxPxH = boxWorldH * pxPerUnitY;

  ctx.save();
  ctx.translate(cx, logoCenterY);
  ctx.scale(aspectCompX, 1);
  ctx.strokeStyle = INK_CRISP_HEX;
  ctx.lineWidth = Math.max(4, 0.0028 * pxPerUnitY);
  ctx.beginPath();
  ctx.roundRect(-boxPxW / 2, -boxPxH / 2, boxPxW, boxPxH, 0.008 * pxPerUnitY);
  ctx.stroke();

  ctx.lineWidth = Math.max(3, 0.002 * pxPerUnitY);
  ctx.beginPath();
  ctx.ellipse(0, 0, boxPxW * 0.41, boxPxH * 0.37, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = INK_CRISP_HEX;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const stbFontPx = Math.round(0.024 * pxPerUnitY);
  ctx.font = `800 ${stbFontPx}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText('STB', 0, 1);
  ctx.restore();

  // Hairline separator between header and scale region
  const sepY = toY(0.39);
  ctx.fillStyle = 'rgba(11, 15, 25, 0.24)';
  ctx.fillRect(toX(-FACE_HALF_W + 0.006), sepY, (FACE_WIDTH - 0.012) * pxPerUnitX, 4);

  // 4. Precision Graduation Scale — ticks along both sides of central slot
  const rightSpineX = toX(SLOT_HALF_W + 0.0012);
  const leftSpineX = toX(-(SLOT_HALF_W + 0.0012));
  const spineWidthPx = Math.max(4, Math.round(0.0011 * pxPerUnitX));
  const yZeroPx = toY(Y_ZERO);
  const yMaxPx = toY(Y_ZERO - L_SCALE);

  ctx.fillStyle = INK_BLACK_HEX;
  ctx.fillRect(rightSpineX, yZeroPx - 3, spineWidthPx, yMaxPx - yZeroPx + 6);
  ctx.fillRect(leftSpineX - spineWidthPx, yZeroPx - 3, spineWidthPx, yMaxPx - yZeroPx + 6);

  const majorTickRightPx = 0.04 * pxPerUnitX;
  const mediumTickRightPx = 0.028 * pxPerUnitX;
  const minorTickRightPx = 0.018 * pxPerUnitX;

  const majorTickLeftPx = 0.0085 * pxPerUnitX;
  const mediumTickLeftPx = 0.006 * pxPerUnitX;
  const minorTickLeftPx = 0.004 * pxPerUnitX;

  const majorThickPx = Math.max(8, Math.round(0.0032 * pxPerUnitY));
  const mediumThickPx = Math.max(6, Math.round(0.0023 * pxPerUnitY));
  const minorThickPx = Math.max(4, Math.round(0.0017 * pxPerUnitY));

  const numFontPx = Math.round(0.0265 * pxPerUnitY);
  const numAnchorX = toX(-(SLOT_HALF_W + 0.0115));

  for (let i = 0; i <= spec.totalTicks; i++) {
    const yWorld = Y_ZERO - (i / spec.totalTicks) * L_SCALE;
    const yPx = toY(yWorld);
    const isMajor = i % spec.majorEveryTicks === 0;
    const isMedium =
      !isMajor && spec.mediumEveryTicks > 0 && i % spec.mediumEveryTicks === 0;

    const rLen = isMajor
      ? majorTickRightPx
      : isMedium
        ? mediumTickRightPx
        : minorTickRightPx;
    const lLen = isMajor
      ? majorTickLeftPx
      : isMedium
        ? mediumTickLeftPx
        : minorTickLeftPx;
    const thick = isMajor
      ? majorThickPx
      : isMedium
        ? mediumThickPx
        : minorThickPx;

    ctx.fillStyle = INK_BLACK_HEX;
    ctx.fillRect(rightSpineX, Math.round(yPx - thick / 2), Math.round(rLen), thick);
    ctx.fillRect(
      Math.round(leftSpineX - lLen),
      Math.round(yPx - thick / 2),
      Math.round(lLen),
      thick,
    );

    if (isMajor) {
      const value = (i / spec.totalTicks) * spec.maxForce;
      const text = spec.formatTickLabel(value);
      ctx.save();
      ctx.translate(numAnchorX, yPx);
      ctx.scale(aspectCompX, 1);
      ctx.fillStyle = INK_BLACK_HEX;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${numFontPx}px "JetBrains Mono", "Plus Jakarta Sans", monospace`;
      ctx.fillText(text, 0, 1);
      ctx.restore();
    }
  }

  // Unit "N" indicator neatly below the bottom tick on the right side
  const unitY = toY(Y_ZERO - L_SCALE - 0.048);
  const unitFontPx = Math.round(0.026 * pxPerUnitY);
  ctx.save();
  ctx.translate(toX(SLOT_HALF_W + 0.024), unitY);
  ctx.scale(aspectCompX, 1);
  ctx.fillStyle = INK_CRISP_HEX;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${unitFontPx}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText('N', 0, 0);
  ctx.restore();

  return configureCrispTexture(canvas, maxAnisotropy);
}

/**
 * Deep soft studio contact shadow texture on the lab benchtop.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.10)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
