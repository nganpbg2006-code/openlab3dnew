import * as THREE from 'three';
import type { BeamSlitPlateId } from './du-lieu';

export interface BeamKitTextureSet {
  paperMap: THREE.Texture;
  lightBeamMap: THREE.Texture;
  contactShadowMap: THREE.Texture;
  slitIcons: Record<BeamSlitPlateId, THREE.Texture>;
  trayLabelMap: THREE.Texture;
  dispose: () => void;
}

function makeSeededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeFallbackTexture(
  r: number,
  g: number,
  b: number,
  a = 255,
  srgb = true,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBeamKitTextures(maxAnisotropy = 4): BeamKitTextureSet {
  // Headless Node.js test fallback (when document is unavailable)
  if (typeof document === 'undefined') {
    const paperMap = makeFallbackTexture(241, 245, 249, 255, true);
    const lightBeamMap = makeFallbackTexture(254, 240, 138, 220, true);
    const contactShadowMap = makeFallbackTexture(15, 23, 42, 90, false);
    const slitIcons: Record<BeamSlitPlateId, THREE.Texture> = {
      single: makeFallbackTexture(30, 41, 59, 255, true),
      parallel: makeFallbackTexture(30, 41, 59, 255, true),
      fan: makeFallbackTexture(30, 41, 59, 255, true),
    };
    const trayLabelMap = makeFallbackTexture(43, 52, 66, 255, true);
    return {
      paperMap,
      lightBeamMap,
      contactShadowMap,
      slitIcons,
      trayLabelMap,
      dispose: () => {
        paperMap.dispose();
        lightBeamMap.dispose();
        contactShadowMap.dispose();
        slitIcons.single.dispose();
        slitIcons.parallel.dispose();
        slitIcons.fan.dispose();
        trayLabelMap.dispose();
      },
    };
  }

  const rand = makeSeededRandom(70421);

  // 1. Matte White A3 Paper Texture (#F1F5F9 soft white for crisp beam contrast)
  const paperCanvas = document.createElement('canvas');
  paperCanvas.width = 1024;
  paperCanvas.height = 724;
  const pCtx = paperCanvas.getContext('2d')!;
  pCtx.fillStyle = '#F1F5F9';
  pCtx.fillRect(0, 0, 1024, 724);

  for (let i = 0; i < 4500; i++) {
    const x = rand() * 1024;
    const y = rand() * 724;
    const lum = rand() > 0.5 ? 248 : 226;
    pCtx.fillStyle = `rgba(${lum},${lum + 2},${lum + 5},0.16)`;
    pCtx.fillRect(x, y, 2, 1.5);
  }

  pCtx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  pCtx.lineWidth = 2;
  pCtx.strokeRect(20, 20, 984, 684);
  pCtx.fillStyle = 'rgba(100, 116, 139, 0.48)';
  pCtx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  pCtx.textAlign = 'right';
  pCtx.fillText('MẶT GIẤY QUAN SÁT (A3)', 984, 688);

  const paperMap = new THREE.CanvasTexture(paperCanvas);
  paperMap.colorSpace = THREE.SRGBColorSpace;
  paperMap.anisotropy = maxAnisotropy;

  // 2. Vivid Warm Yellow Light Beam Texture (#FDE047 glowing halo -> #FEF08A bright core)
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 256;
  beamCanvas.height = 256;
  const bCtx = beamCanvas.getContext('2d')!;
  const imgData = bCtx.createImageData(256, 256);

  for (let y = 0; y < 256; y++) {
    const v = y / 255;
    const longFade = 1.0 - 0.22 * Math.pow(v, 1.25);
    for (let x = 0; x < 256; x++) {
      const u = x / 255;
      const distFromCenter = Math.abs(u - 0.5) * 2.0;
      const core = Math.exp(-Math.pow(distFromCenter * 2.35, 2.2));
      const halo = Math.max(0, 1.0 - Math.pow(distFromCenter, 2.4));
      const alpha = THREE.MathUtils.clamp((0.76 * core + 0.36 * halo) * longFade, 0, 1);

      const r = Math.round(THREE.MathUtils.lerp(253, 254, core));
      const g = Math.round(THREE.MathUtils.lerp(224, 244, core));
      const b = Math.round(THREE.MathUtils.lerp(65, 148, core));

      const idx = (y * 256 + x) * 4;
      imgData.data[idx] = r;
      imgData.data[idx + 1] = g;
      imgData.data[idx + 2] = b;
      imgData.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  bCtx.putImageData(imgData, 0, 0);

  const lightBeamMap = new THREE.CanvasTexture(beamCanvas);
  lightBeamMap.colorSpace = THREE.SRGBColorSpace;
  lightBeamMap.wrapS = THREE.ClampToEdgeWrapping;
  lightBeamMap.wrapT = THREE.ClampToEdgeWrapping;

  // 3. Radial Contact Shadow Texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(128, 128, 18, 128, 128, 126);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 256, 256);

  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);

  // 4. Crisp Top Handle Badges for the 3 Slit Plates
  const makeSlitIcon = (kind: BeamSlitPlateId): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);

    ctx.fillStyle = '#FEF3C7';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 5;

    if (kind === 'single') {
      ctx.fillRect(123, 18, 10, 56);
    } else if (kind === 'parallel') {
      ctx.fillRect(80, 18, 8, 56);
      ctx.fillRect(124, 18, 8, 56);
      ctx.fillRect(168, 18, 8, 56);
    } else {
      ctx.beginPath();
      ctx.moveTo(128, 46);
      ctx.lineTo(74, 20);
      ctx.moveTo(128, 46);
      ctx.lineTo(182, 20);
      ctx.moveTo(128, 46);
      ctx.lineTo(74, 72);
      ctx.moveTo(128, 46);
      ctx.lineTo(182, 72);
      ctx.stroke();
    }

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const label =
      kind === 'single'
        ? '1 KHE HẸP'
        : kind === 'parallel'
          ? '3 KHE SONG SONG'
          : 'PHÂN KÌ / HỘI TỤ';
    ctx.fillText(label, 128, 108);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const slitIcons: Record<BeamSlitPlateId, THREE.Texture> = {
    single: makeSlitIcon('single'),
    parallel: makeSlitIcon('parallel'),
    fan: makeSlitIcon('fan'),
  };

  // 5. Crisp Front Label Strip for the 3-Slot Slit Tray
  const trayCanvas = document.createElement('canvas');
  trayCanvas.width = 1024;
  trayCanvas.height = 192;
  const tCtx = trayCanvas.getContext('2d')!;
  tCtx.fillStyle = '#2B3442';
  tCtx.fillRect(0, 0, 1024, 192);
  tCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  tCtx.fillRect(0, 0, 1024, 6);

  const slotCentersPx = [228, 512, 796];
  const slotLabels = ['1 khe', '3 khe', 'Phân kì/Hội tụ'];
  tCtx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  tCtx.lineWidth = 3;
  tCtx.beginPath();
  tCtx.moveTo(370, 24);
  tCtx.lineTo(370, 168);
  tCtx.moveTo(654, 24);
  tCtx.lineTo(654, 168);
  tCtx.stroke();

  tCtx.textAlign = 'center';
  tCtx.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    const cx = slotCentersPx[i];
    tCtx.fillStyle = '#38BDF8';
    tCtx.fillRect(cx - 18, 18, 36, 6);
    tCtx.fillStyle = '#F8FAFC';
    tCtx.font =
      i === 2
        ? '600 32px "Plus Jakarta Sans", sans-serif'
        : '600 36px "Plus Jakarta Sans", sans-serif';
    tCtx.fillText(slotLabels[i], cx, 106);
  }

  const trayLabelMap = new THREE.CanvasTexture(trayCanvas);
  trayLabelMap.colorSpace = THREE.SRGBColorSpace;
  trayLabelMap.anisotropy = Math.min(16, maxAnisotropy);

  return {
    paperMap,
    lightBeamMap,
    contactShadowMap,
    slitIcons,
    trayLabelMap,
    dispose: () => {
      paperMap.dispose();
      lightBeamMap.dispose();
      contactShadowMap.dispose();
      slitIcons.single.dispose();
      slitIcons.parallel.dispose();
      slitIcons.fan.dispose();
      trayLabelMap.dispose();
    },
  };
}
