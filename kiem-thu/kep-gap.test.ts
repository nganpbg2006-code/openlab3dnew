/**
 * Test kẹp gắp kim loại dài + giấy quỳ lấy ra khỏi bình (đợt 2026-12-04,
 * việc 2 + việc 3; làm lại kẹp 2026-12-05 theo đặc tả Tran).
 * Chạy bằng: npx tsx kiem-thu/kep-gap.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Việc 2 — Kẹp gắp OL3D-EQP-TON-0001 (Panh 22 cm) không dùng được: 2 càng
 * thép chỉ dày 6 mm, không có hit-proxy nên vùng bấm thật quá nhỏ, gần như
 * không cầm/kéo được (nhất là trên cảm ứng). Sửa: thêm hit-proxy vô hình
 * 0,26×0,04×0,06 m bao đủ 22 cm (cờ tongsHitProxy, theo mẫu
 * robervalWeightHitProxy) + tách isPreciselyPickableHit ra module riêng.
 * Việc 3 — Giấy quỳ tím đỏ trong cốc không lấy ra được: tia bấm trúng thành
 * thủy tinh của cốc trước nên chỉ kéo được cốc, không bao giờ chạm tới mẩu
 * giấy đang nhúng trong lòng. Sửa: ưu tiên hit giấy đang nhúng khi bấm vào
 * bình có giấy + slot 'tongs-grab-strip' để gắp bằng kẹp gắp.
 *
 * Làm lại kẹp 2026-12-05 (Tran đổi ý, nhờ Muse tự làm lại theo ảnh mẫu
 * kep-dai-nguyen-cay-1.jpg): dài ~15 cm (Inox 304 #D1D5DB), 2 nhánh thép
 * dẹt đối xứng hàn chập + bo tròn đuôi, mở chữ V hở ~2,6 cm ở đầu mũi lúc
 * nghỉ (sửa lỗi Preview vòng 2 05/12/2026: kẹp ở tỉ lệ bàn vẫn nhìn như 1
 * thanh mỏng — nhánh rộng 8 mm + dày 5 mm + góc mở 0,09 rad để nhìn rõ 2
 * nhánh riêng, vân khía là gờ nổi thật 5 gờ/nhánh (2 mm), răng cưa to
 * 3 mm so le), chống xuyên bàn
 * (Box3 min.y = 0,002), khép/mở mượt pivot đuôi, gắp được Na/Zn/giấy pH/
 * dây sắt + thả đúng cặp kích hoạt phản ứng (Smart Pickup & Release).
 */

import * as THREE from 'three';
import { readFileSync } from 'node:fs';

// --- Shim DOM tối thiểu (NaCl3D tạo texture canvas) — chỉ dùng trong test Node. ---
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

import {
  applyNaClToolState,
  buildMetalTongsModel,
  setTongsJawOpenness,
  stepTongsGripAnimation,
  TONGS_CLOSED_HALF_ANGLE_RAD,
  TONGS_REST_HALF_ANGLE_RAD,
} from '../src/phong-lab-3d/natri-clo-3d';
import {
  stepVesselNaH2OAnimation,
  syncVesselSolidAndReactionFx,
} from '../src/phong-lab-3d/hoa-chat/chai-3d';
import { isPreciselyPickableHit } from '../src/phong-lab-3d/chon-thiet-bi';
import {
  findTongsNearbyAction,
  isTongsEmpty,
  isTongsHolding,
  type TongsPeer,
} from '../src/nghiep-vu/kep-gap-mang-mau';
import { resolveTongsSodiumGrabTarget } from '../src/nghiep-vu/kep-gap-gap-natri';
import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import {
  findDippedStripInVessel,
  isDippedStripInstance,
  isReceivingVesselArchetype,
  isStripArchetype,
} from '../src/nghiep-vu/ghep-mau-giay-thu';
import {
  initialNaClState,
  naClReduce,
} from '../src/phong-lab-3d/natri-clo/dong-co';
import {
  feClReduce,
  initialFeClState,
} from '../src/phong-lab-3d/sat-clo/dong-co';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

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

function fakeHit(object: THREE.Object3D): THREE.Intersection {
  return { object } as THREE.Intersection;
}

function mkInst(
  id: string,
  pos: [number, number, number],
  rotZ = 0,
): SceneInstance {
  return {
    instanceId: id,
    assetId: `asset-${id}`,
    transform: {
      positionM: pos,
      rotationRad: [0, 0, rotZ],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: {},
  } as unknown as SceneInstance;
}

// ---------------------------------------------------------------------------
// A. Model kẹp gắp làm lại: ~15 cm, Inox 304, hit-proxy bao đủ
// ---------------------------------------------------------------------------
function testTongsModel(): void {
  console.log('A. Model kẹp gắp kim loại dài (~15 cm, Inox 304):');
  const model = buildMetalTongsModel();
  check('A1. Model kẹp tên metal-tongs', model.name === 'metal-tongs');
  let hitProxy: THREE.Mesh | null = null;
  model.traverse((node) => {
    if (node instanceof THREE.Mesh && node.userData?.tongsHitProxy === true) {
      hitProxy = node;
    }
  });
  check('A2. Có hit-proxy vô hình cờ tongsHitProxy', hitProxy !== null);
  if (hitProxy) {
    const geo = (hitProxy as THREE.Mesh).geometry as THREE.BoxGeometry;
    check(
      'A3. Hit-proxy 0,19×0,04×0,06 m — bao đủ 2 nhánh ~15 cm + đầu kẹp',
      approx(geo.parameters.width, 0.19, 0.001) &&
        approx(geo.parameters.height, 0.04, 0.001) &&
        approx(geo.parameters.depth, 0.06, 0.001),
      `w=${geo.parameters.width} h=${geo.parameters.height} d=${geo.parameters.depth}`,
    );
    const mat = (hitProxy as THREE.Mesh).material as THREE.Material;
    check('A4. Hit-proxy vô hình (không vẽ ra màn hình)', mat.visible === false);
    (hitProxy as THREE.Mesh).geometry.computeBoundingBox();
    const bb = (hitProxy as THREE.Mesh).geometry.boundingBox!;
    check(
      'A5. Hit-proxy phủ từ chuôi (−0,093 m) tới đầu kẹp (+0,097 m)',
      (hitProxy as THREE.Mesh).position.x + bb.min.x <= -0.09 &&
        (hitProxy as THREE.Mesh).position.x + bb.max.x >= 0.09,
      `x=[${((hitProxy as THREE.Mesh).position.x + bb.min.x).toFixed(3)}, ${((hitProxy as THREE.Mesh).position.x + bb.max.x).toFixed(3)}]`,
    );
  }
  // Tổng dài ~15 cm: hộp nhìn thấy được (loại hit-proxy + mẩu đang giữ).
  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const isEffectivelyVisible = (o: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = o;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  };
  model.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const m = o as THREE.Mesh;
    if (!isEffectivelyVisible(m)) return;
    if ((m.material as THREE.Material).visible === false) return;
    box.expandByObject(m);
  });
  const size = new THREE.Vector3();
  box.getSize(size);
  check(
    'A6. Kẹp dài ~15 cm (hộp nhìn thấy x ≈ 0,154 m)',
    approx(size.x, 0.154, 0.01),
    `x=${size.x.toFixed(4)}`,
  );
  // 2 nhánh riêng, pivot tại đuôi (x = −0,072), mở chữ V lúc nghỉ.
  const branchA = model.getObjectByName('tongs_branch_a');
  const branchB = model.getObjectByName('tongs_branch_b');
  check(
    'A7. Có 2 nhánh riêng (tongs_branch_a/b), pivot tại đuôi x = −0,072',
    branchA !== undefined &&
      branchB !== undefined &&
      approx(branchA.position.x, -0.072, 0.001) &&
      approx(branchB.position.x, -0.072, 0.001),
  );
  check(
    'A8. Lúc nghỉ 2 nhánh mở chữ V ∓0,09 rad (hở ~2,6 cm ở đầu mũi)',
    branchA !== undefined &&
      branchB !== undefined &&
      approx(branchA.rotation.y, -TONGS_REST_HALF_ANGLE_RAD, 0.001) &&
      approx(branchB.rotation.y, TONGS_REST_HALF_ANGLE_RAD, 0.001),
  );
}

// ---------------------------------------------------------------------------
// B. Bộ lọc bấm chính xác: cho qua hit-proxy kẹp, loại mesh vô hình thường
// ---------------------------------------------------------------------------
function testPickingFilter(): void {
  console.log('B. Bộ lọc isPreciselyPickableHit:');
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.04, 0.06),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxy.userData = { tongsHitProxy: true };
  check('B1. Hit-proxy kẹp (vô hình + cờ) ĐƯỢC bấm', isPreciselyPickableHit(fakeHit(proxy)));
  const invisiblePlain = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  check('B2. Mesh vô hình thường (không cờ) KHÔNG được bấm', !isPreciselyPickableHit(fakeHit(invisiblePlain)));
  const solid = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x999999 }),
  );
  check('B3. Thân thép đặc ĐƯỢC bấm', isPreciselyPickableHit(fakeHit(solid)));
  const faintGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.02 }),
  );
  check('B4. Thủy tinh gần như trong suốt (opacity 0,02) KHÔNG được bấm', !isPreciselyPickableHit(fakeHit(faintGlass)));
  const weightProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  weightProxy.userData = { robervalWeightHitProxy: true };
  check('B5. Hồi quy: hit-proxy quả cân vẫn ĐƯỢC bấm', isPreciselyPickableHit(fakeHit(weightProxy)));
  const hiddenProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.04, 0.06),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hiddenProxy.userData = { tongsHitProxy: true };
  hiddenProxy.visible = false;
  check('B6. Hit-proxy bị ẩn (visible=false) KHÔNG được bấm', !isPreciselyPickableHit(fakeHit(hiddenProxy)));
}

// ---------------------------------------------------------------------------
// C. Engine: lấy natri / chuẩn bị dây sắt đều cần kẹp gắp trên bàn
// ---------------------------------------------------------------------------
function testEngineGates(): void {
  console.log('C. Engine yêu cầu kẹp gắp (toolsReady):');
  {
    let s = initialNaClState();
    s = naClReduce(s, { type: 'toggle-ppe' }).state;
    s = naClReduce(s, { type: 'open-sodium-cap' }).state;
    s = naClReduce(s, { type: 'choose-mass', massG: 0.5 }).state;
    const noTools = naClReduce(s, { type: 'take-sodium', toolsReady: false });
    check(
      'C1. Na+Cl₂: chưa có kẹp gắp trên bàn → không lấy được natri',
      noTools.ok === false && (noTools.hint ?? '').includes('kẹp gắp'),
      noTools.hint,
    );
    const withTools = naClReduce(s, { type: 'take-sodium', toolsReady: true });
    check(
      'C2. Na+Cl₂: đủ dao + kẹp gắp + muỗng đốt → lấy được natri',
      withTools.ok === true && withTools.state.sodiumTaken === true,
      withTools.hint,
    );
  }
  {
    let s = initialFeClState();
    s = feClReduce(s, { type: 'toggle-ppe' }).state;
    const noTools = feClReduce(s, { type: 'prepare-wire', toolsReady: false });
    check(
      'C3. Fe+Cl₂: chưa có kẹp gắp trên bàn → không chuẩn bị được dây sắt',
      noTools.ok === false && (noTools.hint ?? '').includes('kẹp gắp'),
      noTools.hint,
    );
    const withTools = feClReduce(s, { type: 'prepare-wire', toolsReady: true });
    check(
      'C4. Fe+Cl₂: có kẹp gắp → chuẩn bị dây sắt xong, kẹp đang giữ dây',
      withTools.ok === true &&
        withTools.state.wireReady === true &&
        withTools.state.tongsHoldingWire === true,
      withTools.hint,
    );
  }
}

// ---------------------------------------------------------------------------
// D–E. Giấy quỳ: nhận biết đang nhúng, tìm trong bình, lấy ra dùng tiếp được
// ---------------------------------------------------------------------------
function testStripDocking(): void {
  console.log('D–E. Giấy quỳ / giấy pH nhúng trong bình → lấy ra được:');
  check(
    'D1. isStripArchetype nhận quỳ đỏ / quỳ xanh / giấy pH, từ chối cốc',
    isStripArchetype('litmus-paper-strip-red') &&
      isStripArchetype('litmus-paper-strip-blue') &&
      isStripArchetype('ph-paper-strip') &&
      !isStripArchetype('beaker-250'),
  );
  check(
    'D2. isReceivingVesselArchetype nhận cốc / bình nón / chậu, từ chối kẹp',
    isReceivingVesselArchetype('beaker-250') &&
      isReceivingVesselArchetype('erlenmeyer-flask') &&
      isReceivingVesselArchetype('glass-basin') &&
      !isReceivingVesselArchetype('metal-tongs'),
  );
  const archOf = (inst: SceneInstance): string | undefined => {
    if (inst.instanceId.startsWith('quy-do')) return 'litmus-paper-strip-red';
    if (inst.instanceId.startsWith('quy-xanh')) return 'litmus-paper-strip-blue';
    if (inst.instanceId.startsWith('giay-ph')) return 'ph-paper-strip';
    if (inst.instanceId.startsWith('coc')) return 'beaker-250';
    return undefined;
  };
  const beaker = mkInst('coc-1', [0.2, 0, 0.1]);
  const dippedRed = mkInst('quy-do-1', [0.2, 0, 0.1], 0.35);
  const flatRed = mkInst('quy-do-2', [0.5, 0, -0.2], 0);
  const dippedBlue = mkInst('quy-xanh-1', [0.2, 0, 0.1], -0.3);
  const dippedFar = mkInst('quy-do-3', [-0.6, 0, -0.3], 0.4);
  check(
    'D3. isDippedStripInstance: nghiêng = đang nhúng, phẳng = đã lấy ra',
    isDippedStripInstance(dippedRed, 'litmus-paper-strip-red') &&
      !isDippedStripInstance(flatRed, 'litmus-paper-strip-red') &&
      !isDippedStripInstance(beaker, 'beaker-250'),
  );
  const instances = [beaker, dippedRed, flatRed, dippedBlue, dippedFar];
  check(
    'D4. findDippedStripInVessel tìm đúng mẩu quỳ đỏ đang nhúng trong cốc',
    findDippedStripInVessel(instances, beaker, archOf)?.instanceId === 'quy-do-1',
  );
  check(
    'D5. Mẩu quỳ phẳng (nằm trên bàn) không bị nhận nhầm là đang nhúng',
    findDippedStripInVessel([beaker, flatRed], beaker, archOf) === undefined,
  );
  check(
    'D6. Mẩu quỳ nhúng ở cốc khác (xa tâm cốc) không bị nhận nhầm',
    findDippedStripInVessel([beaker, dippedFar], beaker, archOf) === undefined,
  );
  // E. Chu trình đầy đủ: nhúng vào được → lấy ra được (kéo tay / kẹp gắp)
  // → giấy phẳng lại, vẫn dùng được tiếp cho dung dịch khác.
  const strip = mkInst('quy-do-9', [0.2, 0, 0.1], 0);
  const vessel = mkInst('coc-9', [0.2, 0, 0.1]);
  check('E1. Ban đầu giấy phẳng trên bàn, chưa nhúng', !isDippedStripInstance(strip, 'litmus-paper-strip-red'));
  strip.transform.rotationRad[2] = 0.35; // nhúng vào (App ghi dipTiltRadZ)
  check(
    'E2. Nhúng vào được: giấy nghiêng trong lòng cốc, tìm thấy để lấy ra',
    isDippedStripInstance(strip, 'litmus-paper-strip-red') &&
      findDippedStripInVessel([vessel, strip], vessel, archOf)?.instanceId === 'quy-do-9',
  );
  strip.transform.rotationRad[2] = 0; // kéo ra (tay hoặc kẹp gắp) → phẳng lại
  check(
    'E3. Lấy ra xong: giấy phẳng lại, không còn "đang nhúng", dùng tiếp được',
    !isDippedStripInstance(strip, 'litmus-paper-strip-red') &&
      findDippedStripInVessel([vessel, strip], vessel, archOf) === undefined,
  );
  strip.transform.rotationRad[2] = -0.3; // nhúng lại vào dung dịch khác
  check(
    'E4. Giấy lấy ra vẫn dùng tiếp được: nhúng lại vào dung dịch khác được',
    isDippedStripInstance(strip, 'litmus-paper-strip-red'),
  );
  const phStrip = mkInst('giay-ph-1', [0.2, 0, 0.1], 0.25);
  check(
    'E5. Mẩu giấy pH cùng cơ chế: nghiêng trong cốc thì tìm thấy để lấy ra',
    findDippedStripInVessel([vessel, phStrip], vessel, archOf)?.instanceId === 'giay-ph-1',
  );
}

// ---------------------------------------------------------------------------
// F. Model kẹp làm lại: Inox 304, vân khía, răng cưa, chống xuyên bàn,
//    khép/mở mượt, mẩu đang giữ hiện đúng loại
// ---------------------------------------------------------------------------
function testTongsRebuildDetails(): void {
  console.log('F. Model kẹp làm lại — chi tiết theo đặc tả Tran:');
  const model = buildMetalTongsModel();
  // F1: vật liệu Inox 304 trên thân nhánh.
  let barMat: THREE.MeshStandardMaterial | null = null;
  model.traverse((o) => {
    if (
      o instanceof THREE.Mesh &&
      o.geometry instanceof THREE.BoxGeometry &&
      approx(o.geometry.parameters.width, 0.116, 0.001)
    ) {
      barMat = o.material as THREE.MeshStandardMaterial;
    }
  });
  check(
    'F1. Thân nhánh Inox 304 (#D1D5DB, metalness 0.9, roughness 0.25)',
    barMat !== null &&
      (barMat as THREE.MeshStandardMaterial).color.getHex() === 0xd1d5db &&
      (barMat as THREE.MeshStandardMaterial).metalness === 0.9 &&
      (barMat as THREE.MeshStandardMaterial).roughness === 0.25,
    barMat
      ? `color=${(barMat as THREE.MeshStandardMaterial).color.getHexString()} m=${(barMat as THREE.MeshStandardMaterial).metalness} r=${(barMat as THREE.MeshStandardMaterial).roughness}`
      : 'không tìm thấy thanh nhánh',
  );
  // F2: tấm vân khía ngang ở giữa mặt ngoài 2 nhánh (có bumpMap rãnh).
  const gripA = model.getObjectByName('tongs_grip_a') as THREE.Mesh | undefined;
  const gripB = model.getObjectByName('tongs_grip_b') as THREE.Mesh | undefined;
  check(
    'F2. Có tấm vân khía ngang ở giữa mặt ngoài 2 nhánh, kèm bumpMap',
    gripA !== undefined &&
      gripB !== undefined &&
      (gripA.material as THREE.MeshStandardMaterial).bumpMap !== null &&
      (gripB.material as THREE.MeshStandardMaterial).bumpMap !== null,
  );
  // F2b: 5 gờ nổi ngang thật trên mỗi nhánh (vân khía nhìn rõ ở mức
  // zoom bình thường, không chỉ bumpMap mờ). Gờ: 2 × 2 × 8 mm.
  let ribs = 0;
  model.traverse((o) => {
    if (
      o instanceof THREE.Mesh &&
      o.geometry instanceof THREE.BoxGeometry &&
      approx(o.geometry.parameters.width, 0.002, 0.0001) &&
      approx(o.geometry.parameters.height, 0.002, 0.0001) &&
      approx(o.geometry.parameters.depth, 0.008, 0.0001)
    ) {
      ribs += 1;
    }
  });
  check(
    'F2b. Vân khía là gờ nổi thật: 10 gờ (5/nhánh)',
    ribs === 10,
    `ribs=${ribs}`,
  );
  // F3: răng cưa ở mặt trong 2 đầu mũi (3 mấu mỗi nhánh = 6 mấu, to
  // 3 mm, so le vị trí x giữa 2 nhánh để khép vào thì cài nhau).
  let teeth = 0;
  model.traverse((o) => {
    if (
      o instanceof THREE.Mesh &&
      o.geometry instanceof THREE.BoxGeometry &&
      approx(o.geometry.parameters.width, 0.003, 0.0001) &&
      approx(o.geometry.parameters.height, 0.003, 0.0001) &&
      approx(o.geometry.parameters.depth, 0.003, 0.0001)
    ) {
      teeth += 1;
    }
  });
  check('F3. Răng cưa ở mặt trong 2 đầu mũi: 6 mấu to 3 mm (3/nhánh)', teeth === 6, `teeth=${teeth}`);
  // F4: khoảng hở đầu mũi lúc nghỉ ≈ 2,6 cm — và khe hở TRỐNG giữa 2
  // mép trong đầu mũi (trừ độ rộng đầu mũi 6 mm) còn > 8 mm nên 2 nhánh
  // nhìn tách rõ thành chữ V ở mức zoom bình thường.
  model.updateMatrixWorld(true);
  const branchA = model.getObjectByName('tongs_branch_a');
  const branchB = model.getObjectByName('tongs_branch_b');
  if (branchA && branchB) {
    const tipA = new THREE.Vector3(0.144, 0, 0);
    const tipB = new THREE.Vector3(0.144, 0, 0);
    branchA.localToWorld(tipA);
    branchB.localToWorld(tipB);
    const gap = Math.abs(tipA.z - tipB.z);
    check(
      'F4. Khoảng hở đầu mũi lúc nghỉ ≈ 2,6 cm, khe trống giữa 2 đầu mũi > 8 mm',
      approx(gap, 0.0259, 0.001) && gap - 0.006 > 0.008,
      `gap=${gap.toFixed(4)} khe trống=${(gap - 0.006).toFixed(4)}`,
    );
  } else {
    check('F4. Khoảng hở đầu mũi lúc nghỉ ≈ 2,6 cm', false, 'thiếu nhánh');
  }
  // F5: chống xuyên bàn — hộp nhìn thấy được có đáy y ≈ 0,002.
  const box = new THREE.Box3();
  model.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const m = o as THREE.Mesh;
    let cur: THREE.Object3D | null = m;
    let vis = true;
    while (cur) {
      if (!cur.visible) {
        vis = false;
        break;
      }
      cur = cur.parent;
    }
    if (!vis) return;
    if ((m.material as THREE.Material).visible === false) return;
    box.expandByObject(m);
  });
  check(
    'F5. Chống xuyên bàn: đáy hộp nhìn thấy y ≈ 0,002 (mặt bàn + 2 mm)',
    approx(box.min.y, 0.002, 0.0005),
    `min.y=${box.min.y.toFixed(4)}`,
  );
  // F6: 4 mẩu đang giữ đều ẩn mặc định.
  const heldNames = ['tongs_sodium', 'tongs_zinc', 'tongs_phstrip', 'tongs_wire'];
  const allHidden = heldNames.every((n) => {
    const o = model.getObjectByName(n);
    return o !== undefined && o.visible === false;
  });
  check(
    'F6. Có đủ 4 mẩu đang giữ (natri/kẽm/giấy/dây sắt), ẩn mặc định',
    allHidden,
  );
  // F7: cơ chế khép/mở — giữ mẫu thì khép về ~0,005 rad, thả thì mở
  // lại về ~0,0401 rad (pivot đuôi, nội suy mượt).
  const holdingInst = mkInst('kep-1', [0, 0, 0]);
  holdingInst.instanceState.naClTongsHolding = true;
  const modelHold = buildMetalTongsModel();
  for (let i = 0; i < 120; i++) {
    stepTongsGripAnimation(modelHold, holdingInst, 0.016);
  }
  const closedA = modelHold.getObjectByName('tongs_branch_a');
  check(
    'F7. Đang giữ mẫu: 2 nhánh khép về ~0,005 rad',
    closedA !== undefined &&
      approx(Math.abs(closedA.rotation.y), TONGS_CLOSED_HALF_ANGLE_RAD, 0.002),
    `rotY=${closedA?.rotation.y.toFixed(4)}`,
  );
  holdingInst.instanceState.naClTongsHolding = false;
  for (let i = 0; i < 120; i++) {
    stepTongsGripAnimation(modelHold, holdingInst, 0.016);
  }
  const openedA = modelHold.getObjectByName('tongs_branch_a');
  check(
    'F8. Thả mẫu: 2 nhánh đàn hồi mở về ~0,0401 rad',
    openedA !== undefined &&
      approx(Math.abs(openedA.rotation.y), TONGS_REST_HALF_ANGLE_RAD, 0.002),
    `rotY=${openedA?.rotation.y.toFixed(4)}`,
  );
  // F9: applyNaClToolState hiện đúng mẩu đang giữ theo tongsHeldKind.
  const cases: Array<[string, string]> = [
    ['zinc', 'tongs_zinc'],
    ['ph-strip', 'tongs_phstrip'],
    ['iron-wire', 'tongs_wire'],
  ];
  for (const [kind, meshName] of cases) {
    const inst = mkInst('kep-2', [0, 0, 0]);
    inst.instanceState.tongsHeldKind = kind as 'zinc' | 'ph-strip' | 'iron-wire';
    const m = buildMetalTongsModel();
    applyNaClToolState(m, inst);
    const shown = m.getObjectByName(meshName)?.visible === true;
    const othersHidden = heldNames
      .filter((n) => n !== meshName)
      .every((n) => m.getObjectByName(n)?.visible === false);
    check(`F9. Giữ ${kind} → chỉ hiện ${meshName}`, shown && othersHidden);
  }
  const naInst = mkInst('kep-3', [0, 0, 0]);
  naInst.instanceState.naClTongsHolding = true;
  const mNa = buildMetalTongsModel();
  applyNaClToolState(mNa, naInst);
  check(
    'F10. Giữ mẩu natri → chỉ hiện tongs_sodium',
    mNa.getObjectByName('tongs_sodium')?.visible === true &&
      mNa.getObjectByName('tongs_zinc')?.visible === false,
  );
}

// ---------------------------------------------------------------------------
// G. Định tuyến Smart Pickup & Release (domain thuần)
// ---------------------------------------------------------------------------
function testTongsCarryRouting(): void {
  console.log('G. Định tuyến gắp/thả của kẹp (findTongsNearbyAction):');
  const tongsPos: [number, number, number] = [0, 0, 0];
  const ctx = {
    naClFlaskPresent: true,
    naClSodiumTaken: false,
    naH2ODishPresent: false,
    naH2OBlockOnDish: false,
  };
  const peer = (
    id: string,
    arch: string,
    pos: [number, number, number],
    state: TongsPeer['state'] = {},
  ): TongsPeer => ({ instanceId: id, archetype: arch, positionM: pos, state });
  const naJar = peer('lo-na', 'chemical-bottle-na-metal', [0.1, 0, 0], {
    naClSodiumCapOpen: true,
  });
  check(
    'G1. Kẹp trống gần lọ natri mở nắp → gắp mẩu natri (Na+Cl₂)',
    (() => {
      const a = findTongsNearbyAction(tongsPos, {}, [naJar], ctx);
      return (
        a?.action === 'grab' &&
        a.slot === 'tongs-grab-sodium' &&
        a.kind === 'sodium-na-cl'
      );
    })(),
  );
  check(
    'G2. Bình clo đã lấy + có đĩa Petri → gắp khối natri (Na+H₂O)',
    (() => {
      const a = findTongsNearbyAction(
        tongsPos,
        {},
        [naJar],
        { ...ctx, naClSodiumTaken: true, naH2ODishPresent: true },
      );
      return a?.action === 'grab' && a.kind === 'sodium-na-h2o';
    })(),
  );
  const znBottle = peer('lo-zn', 'chemical-bottle-zn', [0.1, 0, 0], {
    capOpen: true,
  });
  check(
    'G3. Kẹp trống gần lọ Zn mở nắp → gắp hạt kẽm',
    (() => {
      const a = findTongsNearbyAction(tongsPos, {}, [znBottle], ctx);
      return a?.action === 'grab' && a.slot === 'tongs-grab-zinc' && a.kind === 'zinc';
    })(),
  );
  const wire = peer('day-sat', 'iron-wire-coil', [0.1, 0, 0], {});
  check(
    'G4. Kẹp trống gần dây sắt xoắn → gắp dây sắt',
    (() => {
      const a = findTongsNearbyAction(tongsPos, {}, [wire], ctx);
      return (
        a?.action === 'grab' &&
        a.slot === 'tongs-grab-wire' &&
        a.kind === 'iron-wire'
      );
    })(),
  );
  const strip = peer('giay-ph', 'ph-paper-strip', [0.1, 0, 0], {
    phStripState: 'fresh',
  });
  check(
    'G5. Kẹp trống gần mẩu giấy pH tươi → gắp mẩu giấy',
    (() => {
      const a = findTongsNearbyAction(tongsPos, {}, [strip], ctx);
      return (
        a?.action === 'grab' &&
        a.slot === 'tongs-grab-phstrip' &&
        a.kind === 'ph-strip'
      );
    })(),
  );
  const closedJar = peer('lo-na-dong', 'chemical-bottle-na-metal', [0.1, 0, 0], {
    naClSodiumCapOpen: false,
  });
  check(
    'G6. Lọ natri còn đóng nắp → kẹp không gắp được (null)',
    findTongsNearbyAction(tongsPos, {}, [closedJar], ctx) === null,
  );
  const measuredStrip = peer('giay-da-do', 'ph-paper-strip', [0.1, 0, 0], {
    phStripState: 'measured',
  });
  check(
    'G7. Mẩu giấy đã đo rồi → kẹp không gắp (null)',
    findTongsNearbyAction(tongsPos, {}, [measuredStrip], ctx) === null,
  );
  check(
    'G8. Mẫu ở xa (> 0,175 m) → kẹp không với tới (null)',
    findTongsNearbyAction(
      tongsPos,
      {},
      [peer('lo-zn-xa', 'chemical-bottle-zn', [0.5, 0, 0], { capOpen: true })],
      ctx,
    ) === null,
  );
  check(
    'G9. Gần 2 mẫu → chọn mẫu gần nhất (Zn 0,05 m thắng giấy 0,12 m)',
    (() => {
      const a = findTongsNearbyAction(
        tongsPos,
        {},
        [
          peer('lo-zn', 'chemical-bottle-zn', [0.05, 0, 0], { capOpen: true }),
          peer('giay-ph', 'ph-paper-strip', [0.12, 0, 0], { phStripState: 'fresh' }),
        ],
        ctx,
      );
      return a?.kind === 'zinc';
    })(),
  );
  const spoon = peer('muong', 'combustion-spoon', [0.1, 0, 0], {});
  check(
    'G10. Kẹp giữ natri gần muỗng đốt → thả mẩu vào muỗng',
    (() => {
      const a = findTongsNearbyAction(
        tongsPos,
        { naClTongsHolding: true },
        [spoon],
        ctx,
      );
      return a?.action === 'drop' && a.slot === 'tongs-drop-sodium-spoon';
    })(),
  );
  const lamp = peer('den-con', 'alcohol-burner', [0.1, 0, 0], {});
  const flask = peer('binh-clo', 'chlorine-flask-erlenmeyer', [0.12, 0, 0], {});
  check(
    'G11. Kẹp giữ dây sắt gần đèn cồn → hơ nóng dây',
    (() => {
      const a = findTongsNearbyAction(
        tongsPos,
        { tongsHeldKind: 'iron-wire' },
        [lamp],
        ctx,
      );
      return a?.action === 'drop' && a.slot === 'tongs-heat-wire';
    })(),
  );
  check(
    'G12. Bình khí clo đã bị gỡ → kẹp giữ dây sắt gần peer cũ không còn nhận nhầm',
    (() => {
      const a = findTongsNearbyAction(
        tongsPos,
        { tongsHeldKind: 'iron-wire' },
        [flask],
        ctx,
      );
      return a === null;
    })(),
  );
  const beaker = peer('coc', 'beaker-250', [0.1, 0, 0], {
    baseLiquidLevelMl: 100,
  });
  check(
    'G13. Kẹp giữ hạt kẽm gần cốc → thả hạt kẽm vào cốc',
    (() => {
      const a = findTongsNearbyAction(
        tongsPos,
        { tongsHeldKind: 'zinc', tongsHeldSolidMassG: 5 },
        [beaker],
        ctx,
      );
      return a?.action === 'drop' && a.slot === 'tongs-drop-solid';
    })(),
  );
  check(
    'G14. Kẹp giữ mẩu giấy gần cốc có dung dịch → nhúng mẩu giấy',
    (() => {
      const a = findTongsNearbyAction(
        tongsPos,
        { tongsHeldKind: 'ph-strip' },
        [beaker],
        ctx,
      );
      return a?.action === 'drop' && a.slot === 'tongs-drop-strip';
    })(),
  );
  check(
    'G15. Kẹp giữ mẩu giấy mà không có bình gần kẹp → đặt giấy xuống bàn',
    (() => {
      const a = findTongsNearbyAction(
        tongsPos,
        { tongsHeldKind: 'ph-strip' },
        [],
        ctx,
      );
      return (
        a?.action === 'drop' &&
        a.slot === 'tongs-putdown-strip' &&
        a.targetInstanceId === null
      );
    })(),
  );
  check(
    'G16. Kẹp giữ hạt kẽm mà không có bình gần kẹp → không thả được (null)',
    findTongsNearbyAction(tongsPos, { tongsHeldKind: 'zinc' }, [], ctx) === null,
  );
  check(
    'G17. isTongsHolding/isTongsEmpty phân biệt đúng trạng thái kẹp',
    isTongsHolding({ naClTongsHolding: true }) &&
      isTongsHolding({ tongsHeldKind: 'zinc' }) &&
      isTongsEmpty({}) &&
      isTongsEmpty({ tongsHeldKind: 'none' }) &&
      !isTongsEmpty({ tongsHeldKind: 'ph-strip' }),
  );
  check(
    'G18. resolveTongsSodiumGrabTarget: bình clo chưa lấy → na-cl; đã lấy + đĩa → na-h2o; hết → null',
    resolveTongsSodiumGrabTarget(true, false, false, false) === 'na-cl' &&
      resolveTongsSodiumGrabTarget(true, true, true, false) === 'na-h2o' &&
      resolveTongsSodiumGrabTarget(true, true, true, true) === null,
  );
}

// ---------------------------------------------------------------------------
// H. Nối dây: slot + chặn thả + đồng bộ FeCl + panel + catalog + khóa camera
// ---------------------------------------------------------------------------
function testTongsWiring(): void {
  console.log('H. Nối dây gắp/thả của kẹp trong viewport + App + catalog:');
  const viewportSrc = readFileSync(
    'src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx',
    'utf-8',
  );
  const appSrc = readFileSync('src/App.tsx', 'utf-8');
  const panelSrc = readFileSync(
    'src/giao-dien/khung-nhin/dieu-khien-kep-gap.tsx',
    'utf-8',
  );
  const typesSrc = readFileSync('src/nghiep-vu/kieu-du-lieu.ts', 'utf-8');
  const newSlots = [
    'tongs-grab-zinc',
    'tongs-grab-wire',
    'tongs-heat-wire',
    'tongs-insert-wire',
    'tongs-drop-sodium-spoon',
    'tongs-drop-solid',
    'tongs-grab-phstrip',
    'tongs-drop-strip',
  ];
  check(
    'H1. Viewport có đủ 8 slot gắp/thả mới của kẹp',
    newSlots.every((s) => viewportSrc.includes(`'${s}'`)),
  );
  check(
    "H2. Viewport chặn thả chuột qua performTongsDockAction (1 đường chung cho kéo-thả + nút bấm)",
    viewportSrc.includes('performTongsDockAction'),
  );
  check(
    'H3. Viewport gọi stepTongsGripAnimation mỗi khung cho metal-tongs',
    viewportSrc.includes("arch === 'metal-tongs'") &&
      viewportSrc.includes('stepTongsGripAnimation(obj, inst, dt)'),
  );
  check(
    "H4. Chuẩn bị dây sắt xong → kẹp giữ dây (tongsHeldKind 'iron-wire'); đưa vào bình xong → kẹp trống",
    viewportSrc.includes("tongsHeldKind: 'iron-wire'") &&
      viewportSrc.includes("tongsHeldKind: 'none'"),
  );
  check(
    'H5. App xử lý múc/thả kẽm + nhúng/đặt mẩu giấy của kẹp',
    appSrc.includes('isTongsScoopDock') &&
      appSrc.includes('isTongsDropDock') &&
      appSrc.includes('isTongsStripDip') &&
      appSrc.includes('isTongsStripPutdown'),
  );
  check(
    'H6. Panel kẹp có nút "Gắp mẫu" / "Thả mẫu" (tiếng Việt)',
    panelSrc.includes('Gắp mẫu') && panelSrc.includes('Thả mẫu'),
  );
  check(
    'H7. Kéo kẹp bằng chuột thì khóa OrbitControls (orbit.enabled = false ở nhánh kéo thường)',
    viewportSrc.includes('orbit.enabled = false') &&
      viewportSrc.includes('pendingGrab = {'),
  );
  check(
    'H8. types.ts có field tongsHeldKind/tongsHeldSolidMassG/tongsHeldInstanceId',
    typesSrc.includes('tongsHeldKind') &&
      typesSrc.includes('tongsHeldSolidMassG') &&
      typesSrc.includes('tongsHeldInstanceId'),
  );
  const tongs = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-TON-0001',
  );
  check(
    'H9. Catalog kẹp ~15 cm (rộng 154 mm), ghi Inox 304',
    tongs !== undefined &&
      approx(tongs.geometry.dimensions?.widthOrDiameter?.value ?? 0, 154, 1) &&
      (tongs.summary ?? '').includes('15 cm') &&
      (tongs.summary ?? '').includes('Inox 304'),
    `w=${tongs?.geometry.dimensions?.widthOrDiameter?.value} summary=${(tongs?.summary ?? '').slice(0, 60)}`,
  );
  check(
    'H10. Catalog kẹp đo đúng model mới (1464 tam giác, 6 vật liệu)',
    tongs !== undefined &&
      tongs.geometry.triangleCount === 1464 &&
      tongs.geometry.materialCount === 6,
    `tri=${tongs?.geometry.triangleCount} mat=${tongs?.geometry.materialCount}`,

  );
}

// F (Tran). Gắp Na bằng kẹp + thả vào đĩa/bình — chạy trên model kẹp làm lại
// (2 nhánh tongs_branch_a/b, góc mở qua setTongsJawOpenness).
function testTongsSodiumPickAndDrop(): void {
  console.log('F. Khớp mở/kẹp 2 nhánh kẹp + gắn mẩu Na & thả vào bình/đĩa:');
  const tongs = buildMetalTongsModel();
  const branchA = tongs.getObjectByName('tongs_branch_a');
  const branchB = tongs.getObjectByName('tongs_branch_b');
  const heldNa = tongs.getObjectByName('tongs_sodium');
  check('F1. Có đủ 2 nhánh kẹp và mẩu Na gắn giữa mũi kẹp', Boolean(branchA && branchB && heldNa));

  setTongsJawOpenness(tongs, 1.0);
  const openRotA = branchA?.rotation.y ?? 0;
  const openRotB = branchB?.rotation.y ?? 0;
  setTongsJawOpenness(tongs, 0);
  const restRotA = branchA?.rotation.y ?? 0;
  setTongsJawOpenness(tongs, -1.0);
  const clampRotA = branchA?.rotation.y ?? 0;
  const clampRotB = branchB?.rotation.y ?? 0;
  check(
    'F2. Càng kẹp mở rộng và khép chặt đối xứng qua setTongsJawOpenness',
    Math.abs(openRotA) > Math.abs(restRotA) &&
      Math.abs(restRotA) > Math.abs(clampRotA) &&
      approx(openRotB, -openRotA, 1e-6) &&
      approx(clampRotB, -clampRotA, 1e-6),
    `open=${openRotA} rest=${restRotA} clamp=${clampRotA}`,
  );

  const holdingInst = mkInst('tongs-1', [0, 0, 0]);
  holdingInst.instanceState.naClTongsHolding = true;
  applyNaClToolState(tongs, holdingInst);
  check('F3. Khi naClTongsHolding=true → tongs_sodium hiện giữa 2 mũi kẹp', Boolean(heldNa?.visible));

  const dryDish = new THREE.Group();
  const dishInst = mkInst('dish-1', [0.2, 0, 0]);
  dishInst.instanceState.vesselDryNaPiece = true;
  syncVesselSolidAndReactionFx(dryDish, dishInst, 'watch-glass-dish');
  check(
    'F4. Thả Na lên đĩa khô → hiện vessel_na_dry_piece',
    Boolean(dryDish.getObjectByName('vessel_na_dry_piece')?.visible),
  );

  const waterBeaker = new THREE.Group();
  const beakerInst = mkInst('beaker-1', [-0.2, 0, 0]);
  beakerInst.instanceState.liquidLevelMl = 100;
  beakerInst.instanceState.liquidSubstance = 'water';
  beakerInst.instanceState.vesselNaH2OStartedAtSec = 10.0;
  const activeMid = stepVesselNaH2OAnimation(waterBeaker, beakerInst, 'beaker-250', 11.5);
  const activeAfter = stepVesselNaH2OAnimation(waterBeaker, beakerInst, 'beaker-250', 17.5);
  check(
    'F5. Thả Na vào cốc nước → chạy phản ứng Na+H2O trong 6,5s rồi tắt sạch',
    activeMid === true && activeAfter === false,
    `mid=${activeMid} after=${activeAfter}`,
  );
}

async function main(): Promise<void> {
  testTongsModel();
  testPickingFilter();
  testEngineGates();
  testStripDocking();
  testTongsSodiumPickAndDrop();
  testTongsRebuildDetails();
  testTongsCarryRouting();
  testTongsWiring();
  console.log(`\ntongs: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
