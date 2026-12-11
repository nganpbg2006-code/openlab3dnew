/**
 * Test quy tắc chung: NHẤP 1 LẦN VÀO NẮP thì lọ hóa chất MỞ RA.
 * Chạy bằng: npx tsx kiem-thu/nap-chai.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Bối cảnh (đợt sửa 2026-12-04, việc 2 — Tran chốt 14:46 +07): với MỌI
 * lọ hóa chất, nhấp 1 lần vào nắp thì nắp mở ra (bấm lại thì đóng).
 * Trước đợt này đã có 2 chỗ hổng: lọ phenolphthalein (nắp không bấm
 * được, không có hoạt hình mở nắp) và lọ AgNO₃ (nắp xanh GL45 không
 * bấm được trong 3D, chỉ mở được bằng nút trong InspectorPanel). Cả 2
 * đã sửa: nắp gắn cờ `chemCapHit` để handler 'chem-cap' trong viewport
 * bật/tắt `instanceState.capOpen` + hiện thông báo; lọ phenolphthalein
 * có thêm `stepPhenolphthaleinBottleAnimation`.
 *
 * Gồm 3 tầng:
 *  A. Mọi lọ hóa chất chính đều có nắp bấm được trong model thật
 *     (chemCapHit / isNaClSodiumCap / isAlO2JarCap / isPO2JarCap).
 *  B. Hoạt hình mở nắp: nắp phenolphthalein nhấc lên + nghiêng khi
 *     capOpen=true, hạ về khi capOpen=false; nắp GL45 lọ AgNO₃ cũng vậy.
 *  C. Văn bản catalog: lọ NaOH rắn không còn ghi "nhấp đúp" (đã đổi
 *     thành nhấp 1 lần); "nhấp đúp" chỉ còn ở thanh nam châm (đảo cực).
 */

import * as THREE from 'three';

// --- Shim DOM tối thiểu cho builder (texture canvas) — chỉ dùng trong test Node. ---
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'measureText') return () => ({ width: 42 });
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
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';
import { stepChemicalEquipmentAnimation } from '../src/phong-lab-3d/mo-hinh-hoa-chat-3d';
import { stepPhenolphthaleinBottleAnimation } from '../src/phong-lab-3d/natri-nuoc-3d';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';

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

function buildBottle(assetId: string): THREE.Group | null {
  const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === assetId);
  if (!asset) return null;
  return buildProceduralEquipmentGroup(asset, false);
}

/** Nắp có bấm được không: bất kỳ mesh nào mang cờ bấm nắp. */
function hasClickableCap(group: THREE.Group): boolean {
  let found = false;
  group.traverse((obj) => {
    const ud = obj.userData ?? {};
    if (
      ud.chemCapHit === true ||
      ud.isNaClSodiumCap === true ||
      ud.isAlO2JarCap === true ||
      ud.isPO2JarCap === true
    ) {
      found = true;
    }
  });
  return found;
}

function fakeInstance(assetId: string, capOpen: boolean): SceneInstance {
  return {
    instanceId: `test-${assetId}`,
    assetId,
    transform: {
      positionM: [0, 0, 0],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    visible: true,
    instanceState: { capOpen },
  } as unknown as SceneInstance;
}

function testAllBottlesClickable(): void {
  console.log('\nA. Mọi lọ hóa chất chính đều có nắp bấm được (nhấp 1 lần để mở)');
  const bottles: Array<[string, string, string]> = [
    ['OL3D-EQP-CHM-NA', 'lọ natri ngâm dầu', 'isNaClSodiumCap'],
    ['OL3D-EQP-CHM-NAOH', 'lọ NaOH rắn', 'chemCapHit'],
    ['OL3D-EQP-CHM-HCL', 'lọ HCl 1M', 'chemCapHit'],
    ['OL3D-EQP-CHM-H2SO4', 'lọ H₂SO₄ 1M', 'chemCapHit'],
    ['OL3D-EQP-ALP-0001', 'lọ bột nhôm', 'isAlO2JarCap'],
    ['OL3D-EQP-PRP-0001', 'lọ phosphor đỏ', 'isPO2JarCap'],
    ['OL3D-EQP-PP-0001', 'lọ phenolphthalein', 'chemCapHit'],
    ['OL3D-EQP-AGNO3-0001', 'lọ AgNO₃', 'chemCapHit'],
    ['OL3D-EQP-CHM-BR2', 'lọ Br₂', 'chemCapHit'],
    ['OL3D-EQP-CHM-CUSO4', 'lọ CuSO₄', 'chemCapHit'],
    ['OL3D-EQP-CHM-ZN', 'lọ kẽm Zn', 'chemCapHit'],
    ['OL3D-EQP-CHM-S', 'lọ lưu huỳnh S', 'chemCapHit'],
    ['OL3D-EQP-CHM-CACO3', 'lọ CaCO₃', 'chemCapHit'],
  ];
  for (const [assetId, label, flag] of bottles) {
    const group = buildBottle(assetId);
    check(
      `A. ${label} (${assetId}) — nắp bấm được (${flag})`,
      group !== null && hasClickableCap(group),
      group === null ? 'không tìm thấy trong catalog / build lỗi' : undefined,
    );
  }
}

function testCapAnimations(): void {
  console.log('\nB. Hoạt hình mở nắp (capOpen=true → nắp nhấc lên, =false → hạ về)');
  // B1: lọ phenolphthalein.
  const ppGroup = buildBottle('OL3D-EQP-PP-0001');
  if (ppGroup) {
    const cap = ppGroup.getObjectByName('pp_cap');
    const closedY = cap?.position.y ?? 0;
    const openInst = fakeInstance('OL3D-EQP-PP-0001', true);
    let moving = false;
    for (let i = 0; i < 40; i += 1) {
      moving = stepPhenolphthaleinBottleAnimation(ppGroup, openInst, 0.05);
    }
    check(
      'B1. Nắp phenolphthalein mở: nhấc lên + nghiêng sang bên',
      cap !== undefined &&
        cap.position.y > closedY + 0.03 &&
        Math.abs(cap.rotation.z) > 0.2,
      `y=${cap?.position.y.toFixed(3)} rotZ=${cap?.rotation.z.toFixed(2)}`,
    );
    void moving;
    const closedInst = fakeInstance('OL3D-EQP-PP-0001', false);
    for (let i = 0; i < 40; i += 1) {
      stepPhenolphthaleinBottleAnimation(ppGroup, closedInst, 0.05);
    }
    check(
      'B2. Nắp phenolphthalein đóng: hạ về đúng vị trí cũ',
      cap !== undefined &&
        Math.abs(cap.position.y - closedY) < 0.002 &&
        Math.abs(cap.rotation.z) < 0.01,
      `y=${cap?.position.y.toFixed(3)}`,
    );
  } else {
    check('B1. Nắp phenolphthalein mở: nhấc lên + nghiêng sang bên', false, 'build lỗi');
    check('B2. Nắp phenolphthalein đóng: hạ về đúng vị trí cũ', false, 'build lỗi');
  }
  // B3: lọ AgNO₃ (nắp xanh GL45, group 'handle').
  const agGroup = buildBottle('OL3D-EQP-AGNO3-0001');
  if (agGroup) {
    const handle = agGroup.getObjectByName('handle');
    const closedY = handle?.position.y ?? 0;
    const openInst = fakeInstance('OL3D-EQP-AGNO3-0001', true);
    for (let i = 0; i < 40; i += 1) {
      stepChemicalEquipmentAnimation(
        agGroup,
        openInst,
        'reagent-bottle-agno3-400',
        0.05,
        0,
      );
    }
    check(
      'B3. Nắp xanh GL45 lọ AgNO₃ mở: nhấc lên khỏi miệng lọ',
      handle !== undefined && handle.position.y > closedY + 0.5,
      `y=${handle?.position.y.toFixed(2)} (đóng: ${closedY.toFixed(2)})`,
    );
  } else {
    check('B3. Nắp xanh GL45 lọ AgNO₃ mở: nhấc lên khỏi miệng lọ', false, 'build lỗi');
  }
}

function testCatalogText(): void {
  console.log('\nC. Văn bản catalog: không còn "nhấp đúp" ở lọ hóa chất');
  const naoh = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-CHM-NAOH',
  );
  const naohJson = JSON.stringify(naoh ?? {});
  check(
    'C1. Lọ NaOH rắn không còn ghi "nhấp đúp" (đã đổi thành nhấp 1 lần)',
    naoh !== undefined &&
      !naohJson.includes('nhấp đúp') &&
      naohJson.includes('nhấp 1 lần'),
  );
  const catalogJson = JSON.stringify(MOCK_EQUIPMENT_ASSETS);
  const doubleClickCount = (catalogJson.match(/nhấp đúp/g) ?? []).length;
  check(
    'C2. Toàn catalog chỉ còn "nhấp đúp" ở thanh nam châm (đảo cực, không phải nắp lọ)',
    doubleClickCount === 2,
    `tìm thấy ${doubleClickCount} lần`,
  );
}

testAllBottlesClickable();
testCapAnimations();
testCatalogText();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
