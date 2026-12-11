/**
 * Test màu nước thường (H₂O) theo skill nước openlab-water
 * (Tran yêu cầu 16:25 +07 ngày 2026-12-04: xem cách rót + màu nước thường).
 * Chạy bằng: npx tsx kiem-thu/mau-nuoc.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Đổi màu nước thường sang bảng FLUID_PROFILES 'clean-water' của skill:
 * baseColor 0x0284c7 (xanh lơ đại dương), attenuation 0x004e89, ior 1.333,
 * transmission 0 (tắt renderTransmissionPass để tránh nháy đen WebGL2),
 * roughness 0.010, opacity 0.80; tia rót cùng màu, attenuationDistance 0.022,
 * clearcoat 1.0; vòng ngấn meniscus highlight giữ 0x7dd3fc. CHỈ đổi nước thường H₂O —
 * CuSO₄/KMnO₄/acid/base giữ nguyên màu cũ. KHÔNG mang hệ vật lý nước của skill sang.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';

// --- Shim DOM tối thiểu (ProceduralLabModels tạo texture canvas) — chỉ dùng trong test Node. ---
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'canvas') return undefined;
        return (..._args: unknown[]) => ctxProxy;
      },
      set() {
        return true;
      },
    },
  );
  const fakeCanvas = () => {
    const canvas: Record<string, unknown> = {
      width: 256,
      height: 256,
      getContext: () => ctxProxy,
      toDataURL: () => '',
    };
    return canvas;
  };
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') return fakeCanvas();
      return {};
    },
  };
}
installDomShim();

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import {
  FLUID_PROFILES,
  buildProceduralEquipmentGroup,
  createStreamMaterial,
  createWaterMaterial,
} from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import { PIPETTE_LIQUID_STYLE } from '../src/phong-lab-3d/hoa-chat/pipet-3d';

let failures = 0;
let checks = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

function readSrc(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf-8');
}

function hex(n: number): string {
  return `0x${n.toString(16).padStart(6, '0')}`;
}

function testCleanWaterProfile(): void {
  console.log('A. Bảng FLUID_PROFILES — nước thường đúng số của skill:');
  const w = FLUID_PROFILES['clean-water'];
  check('A1. baseColor nước thường = 0x0284c7', w.baseColor === 0x0284c7, hex(w.baseColor));
  check('A2. attenuationColor = 0x004e89', w.attenuationColor === 0x004e89, hex(w.attenuationColor));
  check('A3. ior = 1.333', approx(w.ior, 1.333));
  check('A4. transmission = 0 (tránh feedback loop WebGL2)', approx(w.transmission, 0));
  check('A5. roughness = 0.010', approx(w.roughness, 0.01));
  check('A6. opacity = 0.80', approx(w.opacity, 0.8));
  check('A7. attenuationDistance = 0.022', approx(w.attenuationDistance, 0.022));
  check('A8. clearcoat = 1.0', approx(w.clearcoat, 1.0));
  check('A9. meniscusHighlight giữ 0x7dd3fc', w.meniscusHighlight === 0x7dd3fc, hex(w.meniscusHighlight));
  check('A10. meniscusColor = 0x004e89', w.meniscusColor === 0x004e89, hex(w.meniscusColor));
  // Dung dịch khác KHÔNG bị đổi theo:
  check(
    'A11. CuSO₄ giữ baseColor 0x0369a1',
    FLUID_PROFILES['copper-sulfate'].baseColor === 0x0369a1,
    hex(FLUID_PROFILES['copper-sulfate'].baseColor),
  );
  check(
    'A12. KMnO₄ giữ baseColor 0x831843',
    FLUID_PROFILES.permanganate.baseColor === 0x831843,
    hex(FLUID_PROFILES.permanganate.baseColor),
  );
  check(
    'A13. Huyền phù đục giữ baseColor 0xf1f5f9',
    FLUID_PROFILES['precipitate-cloudy'].baseColor === 0xf1f5f9,
    hex(FLUID_PROFILES['precipitate-cloudy'].baseColor),
  );
}

function testWaterMaterial(): void {
  console.log('B. createWaterMaterial dùng đúng profile nước thường:');
  const mat = createWaterMaterial('clean-water');
  check('B1. mặc định là clean-water', mat.name === 'fluid_mat_clean-water', mat.name);
  check('B2. color = 0x0284c7', mat.color.getHex() === 0x0284c7, hex(mat.color.getHex()));
  check(
    'B3. attenuationColor = 0x004e89',
    (mat.attenuationColor as THREE.Color).getHex() === 0x004e89,
    hex((mat.attenuationColor as THREE.Color).getHex()),
  );
  check('B4. ior = 1.333', approx(mat.ior, 1.333));
  check('B5. transmission = 0 (FrontSide, chống nháy đen)', approx(mat.transmission, 0) && mat.side === THREE.FrontSide);
  check('B6. roughness = 0.010', approx(mat.roughness, 0.01));
  check('B7. opacity = 0.80', approx(mat.opacity, 0.8));
  check('B8. không gọi đối số vẫn ra nước thường', createWaterMaterial().color.getHex() === 0x0284c7);
  // Đổi kind thì ra đúng màu dung dịch đó (không bị cứng 0x0284c7):
  const cu = createWaterMaterial('copper-sulfate');
  check('B9. copper-sulfate ra màu 0x0369a1, opacity 0.76', cu.color.getHex() === 0x0369a1 && approx(cu.opacity, 0.76));
  const km = createWaterMaterial('permanganate');
  check('B10. permanganate ra màu 0x831843', km.color.getHex() === 0x831843);
}

function testStreamMaterial(): void {
  console.log('C. createStreamMaterial — tia rót cùng màu nước trong bình:');
  const mat = createStreamMaterial('clean-water');
  check('C1. color tia = 0x0284c7', mat.color.getHex() === 0x0284c7, hex(mat.color.getHex()));
  check(
    'C2. attenuationColor tia = 0x004e89',
    (mat.attenuationColor as THREE.Color).getHex() === 0x004e89,
    hex((mat.attenuationColor as THREE.Color).getHex()),
  );
  check('C3. attenuationDistance tia = 0.022', approx(mat.attenuationDistance, 0.022));
  check('C4. transmission tia = 0 (FrontSide)', approx(mat.transmission, 0) && mat.side === THREE.FrontSide);
  check('C5. ior tia = 1.333', approx(mat.ior, 1.333));
  check('C6. clearcoat tia = 1.0', approx(mat.clearcoat, 1.0));
  check('C7. opacity mặc định tia = 0.90', approx(mat.opacity, 0.9));
  check('C8. không gọi đối số vẫn ra tia nước thường', createStreamMaterial().color.getHex() === 0x0284c7);
  const cu = createStreamMaterial('copper-sulfate');
  check('C9. tia CuSO₄ ra màu 0x0369a1 (không lẫn với nước)', cu.color.getHex() === 0x0369a1);
}

function testPipetteWater(): void {
  console.log('D. Nước trong ống hút pipette:');
  check(
    'D1. nước trong pipette = 0x0284c7',
    PIPETTE_LIQUID_STYLE.water.color === 0x0284c7,
    hex(PIPETTE_LIQUID_STYLE.water.color),
  );
  check(
    'D2. CuSO₄ trong pipette giữ 0x0369a1',
    PIPETTE_LIQUID_STYLE.cuso4.color === 0x0369a1,
    hex(PIPETTE_LIQUID_STYLE.cuso4.color),
  );
  check(
    'D3. HCl trong pipette giữ không màu 0xe8f4fc',
    PIPETTE_LIQUID_STYLE.hcl.color === 0xe8f4fc,
    hex(PIPETTE_LIQUID_STYLE.hcl.color),
  );
}

function findLiquidMeshes(group: THREE.Group): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) out.push(obj);
  });
  return out;
}

function testBuiltVesselWater(): void {
  console.log('E. Bình dựng thật trong app dùng đúng màu nước mới:');
  for (const arch of ['graduated-cylinder', 'beaker-250'] as const) {
    const asset = MOCK_EQUIPMENT_ASSETS.find(
      (a) => a.geometry?.proceduralArchetype === arch,
    );
    check(`E1. tìm được món ${arch} trong catalog`, asset !== undefined);
    if (!asset) continue;
    const group = buildProceduralEquipmentGroup(asset, false);
    const liquid = group.getObjectByName('liquid_surface') as THREE.Group | undefined;
    check(`E2. ${arch} có nhóm liquid_surface`, liquid !== undefined);
    if (!liquid) continue;
    const body = findLiquidMeshes(liquid).find(
      (m) => m.material instanceof THREE.MeshPhysicalMaterial && m.name !== 'surface_cap',
    );
    const bodyMat = body?.material as THREE.MeshPhysicalMaterial | undefined;
    check(
      `E3. ${arch}: thân nước = 0x0284c7`,
      bodyMat !== undefined && bodyMat.color.getHex() === 0x0284c7,
      bodyMat ? hex(bodyMat.color.getHex()) : 'không thấy thân nước',
    );
    const cap = liquid.getObjectByName('surface_cap') as THREE.Mesh | undefined;
    const capMat = cap?.material as THREE.MeshBasicMaterial | undefined;
    check(
      `E4. ${arch}: mặt nước = 0x0284c7`,
      capMat !== undefined && capMat.color.getHex() === 0x0284c7,
      capMat ? hex(capMat.color.getHex()) : 'không thấy surface_cap',
    );
    const ring = liquid.getObjectByName('meniscus_ring') as THREE.Mesh | undefined;
    const ringMat = ring?.material as THREE.MeshBasicMaterial | undefined;
    check(
      `E5. ${arch}: vòng ngấn giữ 0x7dd3fc`,
      ringMat !== undefined && ringMat.color.getHex() === 0x7dd3fc,
      ringMat ? hex(ringMat.color.getHex()) : 'không thấy meniscus_ring',
    );
    const meniscusWall = liquid.getObjectByName('meniscus_wall') as THREE.Mesh | undefined;
    const ripple = liquid.getObjectByName('surface_ripple') as THREE.Mesh | undefined;
    const bottomCap = liquid.getObjectByName('liquid_bottom_cap') as THREE.Mesh | undefined;
    check(
      `E6. ${arch}: có liquid_bottom_cap (cylinder openEnded chống Z-fighting mặt nước)`,
      bottomCap !== undefined,
    );
    check(
      `E7. ${arch}: renderOrder tăng dần (thân < mặt thoáng < meniscus < vòng ngấn < gợn sóng)`,
      body !== undefined &&
        cap !== undefined &&
        meniscusWall !== undefined &&
        ring !== undefined &&
        ripple !== undefined &&
        body.renderOrder < cap.renderOrder &&
        cap.renderOrder < meniscusWall.renderOrder &&
        meniscusWall.renderOrder < ring.renderOrder &&
        ring.renderOrder < ripple.renderOrder,
    );
  }
}

function testPourStreamDefaultsInSource(): void {
  console.log('F. Tia rót trong LabViewport3D (đọc code):');
  const src = readSrc('src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx');
  const block1 = src.slice(src.indexOf('const pourStreamColorHex'), src.indexOf('const pourCoreColorHex'));
  check('F1. tia rót kéo-thả: nhánh mặc định (nước) = 0x0284c7', block1.trimEnd().endsWith(': 0x0284c7;'), block1.slice(-80));
  const block2 = src.slice(src.indexOf('const tiltOuterHex'), src.indexOf('const tiltCoreHex'));
  check('F2. tia rót nghiêng: nhánh mặc định (nước) = 0x0284c7', block2.trimEnd().endsWith(': 0x0284c7;'), block2.slice(-80));
  check(
    'F3. lõi tia nước trong mờ 0.5 (không còn lõi trắng 0.94)',
    src.includes('const pourCoreOpacity = isCuSO4Pour || isBr2Pour ? 0.94 : 0.5;') &&
      src.includes("tiltSub === 'cuso4' || tiltSub === 'br2' ? 0.94 : 0.5;"),
  );
  check(
    'F4. CuSO₄ vẫn rót màu 0x0284c7, Br₂ giữ 0xd97706, không màu giữ 0xf8fafc',
    src.includes("? 0x0284c7") && src.includes('? 0xd97706') && src.includes('? 0xf8fafc'),
  );
  const proc = readSrc('src/phong-lab-3d/mo-hinh-dung-cu-3d.ts');
  check(
    'F5. không còn điểm gọi createWaterMaterial màu cũ 0x7dd3fc',
    !proc.includes('createWaterMaterial(0x7dd3fc'),
  );
  check(
    'F6. không còn điểm gọi createStreamMaterial màu cũ 0x7dd3fc/0x38bdf8/0x0ea5e9',
    !proc.includes('createStreamMaterial(0x7dd3fc') &&
      !proc.includes('createStreamMaterial(0x38bdf8') &&
      !proc.includes('createStreamMaterial(0x0ea5e9'),
  );
}

async function main(): Promise<void> {
  testCleanWaterProfile();
  testWaterMaterial();
  testStreamMaterial();
  testPipetteWater();
  testBuiltVesselWater();
  testPourStreamDefaultsInSource();
  console.log(`\nwaterColor: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
