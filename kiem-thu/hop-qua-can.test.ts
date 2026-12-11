/**
 * Test Hộp quả nặng Roberval (OL3D-EQP-RWB-0001) — lấy quả nặng ra khỏi hộp.
 * Chạy bằng: npx tsx kiem-thu/hop-qua-can.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Tran báo 15:23 +07 ngày 2026-12-04 (kèm ảnh): KHÔNG lấy quả nặng khỏi
 * hộp được — bấm/kéo quả cân thì hộp di chuyển thay vì quả cân ra ngoài.
 *
 * Nguyên nhân tìm được: hit-mesh vô hình quanh mỗi quả cân (vùng bấm
 * thiết kế, rộng hơn thân thép 18%) bị bộ lọc `isPreciselyPickableHit`
 * trong LabViewport3D loại bỏ vì vật liệu có `visible: false` — vùng
 * bấm thực tế chỉ còn thân thép nhỏ xíu; bấm lệch một chút là tia trúng
 * lớp lót/vỏ hộp (`weight-box-body`) nên kéo cả hộp đi. Đợt này gắn cờ
 * `robervalWeightHitProxy` cho hit-mesh và cho bộ lọc cho qua (cùng mẫu
 * với dynamometerHitProxy / laserOpticsHitProxy đã có sẵn).
 *
 * Đợt này còn thêm: thả quả cân ra ngoài đĩa cân thì quả nằm lại trên
 * mặt bàn (thả gần hộp mới cất về hộp), thay vì lúc nào cũng tự nhảy
 * về hộp như trước.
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

import { BENCH_SURFACE_Y } from '../src/phong-lab-3d/dong-co-moi-truong-phong-lab';
import {
  buildRobervalBalanceModel,
  buildRobervalWeightBoxModel,
  getRobervalTelemetry,
  getRobervalWeightBoxRuntime,
  ROBERVAL_STANDARD_WEIGHTS,
  ROBERVAL_WEIGHT_BOX_RETURN_RADIUS_M,
  ROBERVAL_WEIGHT_BOX_SLOTS,
  RobervalWeightId,
  setWeightBoxItemOnBench,
  setWeightBoxItemPlacement,
  stepRobervalWorld,
} from '../src/phong-lab-3d/can-roberval-3d';

let passed = 0;
let failed = 0;
const failures: string[] = [];
function check(name: string, ok: boolean): void {
  if (ok) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`  ✗ ${name}`);
  }
}

const scene = new THREE.Scene();
const boxWrapper = buildRobervalWeightBoxModel();
scene.add(boxWrapper);
const balWrapper = buildRobervalBalanceModel();
scene.add(balWrapper);
scene.updateMatrixWorld(true);

const boxRt = getRobervalWeightBoxRuntime(boxWrapper);
if (!boxRt) throw new Error('Không tìm được RobervalWeightBoxRuntime');

// ---------- A. Mô hình hộp: đủ 6 quả, đúng khối lượng, hit-mesh có cờ proxy ----------
console.log('A. Mô hình hộp quả nặng');
check(
  'A1. Hộp có đủ 6 quả cân',
  Object.keys(boxRt.items).length === 6,
);
const totalMass = ROBERVAL_STANDARD_WEIGHTS.reduce((s, w) => s + w.massG, 0);
check('A2. Tổng khối lượng 6 quả = 205 g', totalMass === 205);
check(
  'A3. Đúng các mức 100/50/20/20/10/5 g',
  ROBERVAL_STANDARD_WEIGHTS.map((w) => w.massG).join(',') ===
    '100,50,20,20,10,5',
);
for (const def of ROBERVAL_STANDARD_WEIGHTS) {
  const item = boxRt.items[def.id];
  let hitMesh: THREE.Mesh | null = null;
  let bodyMesh: THREE.Mesh | null = null;
  item.group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      if (child.userData?.robervalWeightHitProxy === true) hitMesh = child;
      if (child.userData?.robervalSubPart === 'weight-item' && !bodyMesh) {
        bodyMesh = child;
      }
    }
  });
  check(
    `A4-${def.id}. Có hit-mesh vô hình gắn cờ robervalWeightHitProxy`,
    hitMesh !== null,
  );
  check(
    `A5-${def.id}. Hit-mesh rộng hơn thân thép (bán kính 1,18 lần)`,
    (() => {
      if (!hitMesh) return false;
      const geo = (hitMesh as THREE.Mesh).geometry as THREE.CylinderGeometry;
      const bodyR = def.radius * 0.9;
      return Math.abs(geo.parameters.radiusTop - bodyR * 1.18) < 1e-6;
    })(),
  );
  void bodyMesh;
}
// Hit-mesh các quả kề nhau không chồng lên nhau (bấm 1 quả không bắt nhầm quả bên cạnh)
{
  const ids = ROBERVAL_STANDARD_WEIGHTS.map((w) => w.id);
  let overlap = false;
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const [ax, az] = ROBERVAL_WEIGHT_BOX_SLOTS[ids[i]];
      const [bx, bz] = ROBERVAL_WEIGHT_BOX_SLOTS[ids[j]];
      const dist = Math.hypot(ax - bx, az - bz);
      const ra =
        ROBERVAL_STANDARD_WEIGHTS[i].radius * 0.9 * 1.18;
      const rb =
        ROBERVAL_STANDARD_WEIGHTS[j].radius * 0.9 * 1.18;
      if (dist <= ra + rb) overlap = true;
    }
  }
  check('A6. Hit-mesh các quả kề nhau không chồng lên nhau', !overlap);
}

// ---------- B. Mô phỏng bấm chọn (bản sao luật lọc của LabViewport3D) ----------
// Luật lọc isPreciselyPickableHit: hit-proxy được cho qua thẳng; còn lại
// chỉ giữ mesh có vật liệu đặc / kính nhìn thấy được.
function passesPrecisePick(hit: THREE.Intersection): boolean {
  const obj = hit.object;
  if (!(obj instanceof THREE.Mesh)) return false;
  let ancestor: THREE.Object3D | null = obj;
  while (ancestor) {
    if (!ancestor.visible) return false;
    if (
      ancestor.name === 'contact_shadow' ||
      ancestor.userData?.nonPickable === true ||
      ancestor.userData?.isVisualEffect === true
    ) {
      return false;
    }
    ancestor = ancestor.parent;
  }
  if (obj.userData?.robervalWeightHitProxy === true) return true;
  const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
  return mats.some((mat) => {
    if (!mat || mat.visible === false) return false;
    if (mat.blending === THREE.AdditiveBlending) return false;
    if (mat.transparent && mat.opacity <= 0.04) return false;
    return true;
  });
}

console.log('B. Bấm chọn quả cân (mô phỏng raycast + bộ lọc của viewport)');
{
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
  camera.position.set(0.28, 0.38, 0.5);
  camera.lookAt(0, 0.01, 0);
  camera.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster();
  const pick = (ndcX: number, ndcY: number): RobervalWeightId | null => {
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    const kept = raycaster
      .intersectObjects([boxWrapper], true)
      .filter(passesPrecisePick);
    if (kept.length === 0) return null;
    return (kept[0].object.userData?.robervalWeightId as RobervalWeightId) ?? null;
  };
  const ndcOf = (world: THREE.Vector3): [number, number] => {
    const v = world.clone().project(camera);
    return [v.x, v.y];
  };
  for (const def of ROBERVAL_STANDARD_WEIGHTS) {
    const [sx, sz] = ROBERVAL_WEIGHT_BOX_SLOTS[def.id];
    // B1: bấm đúng tâm quả cân
    const [cx, cy] = ndcOf(new THREE.Vector3(sx * 0.1, 0.02, sz * 0.1));
    check(`B1-${def.id}. Bấm tâm quả cân bắt được đúng quả`, pick(cx, cy) === def.id);
    // B2: bấm lệch vành ngoài (1,10 lần bán kính thân — trong hit-mesh,
    // ngoài thân thép): trước đợt sửa, tia này trúng lớp lót hộp và kéo
    // cả hộp đi thay vì lấy quả cân ra.
    const rWorld = def.radius * 0.9 * 0.1;
    const [rx, ry] = ndcOf(
      new THREE.Vector3(sx * 0.1 + rWorld * 1.1, 0.02, sz * 0.1),
    );
    check(
      `B2-${def.id}. Bấm lệch vành (1,10r) vẫn bắt được đúng quả`,
      pick(rx, ry) === def.id,
    );
  }
}

// ---------- C. Đặt quả cân lên đĩa cân Roberval: cân nhận đúng khối lượng ----------
console.log('C. Đặt quả cân lên đĩa cân Roberval');
{
  const balances = [{ instanceId: 'bal-1', group: balWrapper }];
  const weightBoxes = [{ instanceId: 'box-1', group: boxWrapper }];
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      stepRobervalWorld(balances, weightBoxes, [], 1 / 60);
    }
  };
  check(
    'C1. Đặt quả 100 g lên đĩa phải',
    setWeightBoxItemPlacement(scene, boxWrapper, 'w100', 'bal-1', balWrapper, 'right'),
  );
  step(90);
  const tel1 = getRobervalTelemetry('bal-1');
  check('C2. Cân nhận đúng 100 g ở đĩa phải', tel1?.rightWeightsG === 100);
  check('C3. Kim cân nghiêng về phía phải (đĩa trái trống)', tel1?.status === 'right-heavy');
  // Đặt nốt 5 quả còn lại lên đĩa phải -> đủ 205 g
  for (const id of ['w50', 'w20a', 'w20b', 'w10', 'w5'] as RobervalWeightId[]) {
    setWeightBoxItemPlacement(scene, boxWrapper, id, 'bal-1', balWrapper, 'right');
  }
  step(90);
  const tel2 = getRobervalTelemetry('bal-1');
  check('C4. Cả 6 quả trên đĩa phải = 205 g', tel2?.rightWeightsG === 205);
  check(
    'C5. Bảng chi tiết ghi đủ 6 nhãn quả cân',
    (tel2?.placedWeightLabels.length ?? 0) === 6,
  );
  // Thu tất cả về hộp -> cân về 0
  for (const def of ROBERVAL_STANDARD_WEIGHTS) {
    setWeightBoxItemPlacement(scene, boxWrapper, def.id, null, null, null);
  }
  step(120);
  const tel3 = getRobervalTelemetry('bal-1');
  check('C6. Thu hết về hộp: đĩa phải về 0 g', tel3?.rightWeightsG === 0);
  check('C7. Thu hết về hộp: cân thăng bằng', tel3?.status === 'balanced');
  // Quả cân sau khi thu về đã nằm lại đúng ngăn của nó trong hộp
  const w100 = boxRt.items.w100;
  const backDist = w100.group.position.distanceTo(w100.trayPosition);
  check('C8. Quả 100 g đã về đúng ngăn trong hộp', backDist < 0.01);
}

// ---------- D. Thả quả cân lên mặt bàn: nằm lại trên bàn, không tự về hộp ----------
console.log('D. Thả quả cân lên mặt bàn');
{
  const balances = [{ instanceId: 'bal-1', group: balWrapper }];
  const weightBoxes = [{ instanceId: 'box-1', group: boxWrapper }];
  const dropPos = new THREE.Vector3(0.35, BENCH_SURFACE_Y, 0.12);
  check(
    'D1. Đặt quả 50 g nằm trên mặt bàn',
    setWeightBoxItemOnBench(scene, boxWrapper, 'w50', dropPos),
  );
  const w50 = boxRt.items.w50;
  check('D2. Quả 50 g ghi trạng thái nằm trên bàn', w50.placedOnBench === true);
  check(
    'D3. Quả 50 g là con trực tiếp của scene (không còn trong hộp)',
    w50.group.parent === scene,
  );
  check(
    'D4. Quả 50 g nằm đúng điểm thả trên mặt bàn',
    w50.group.position.distanceTo(dropPos) < 1e-6,
  );
  for (let i = 0; i < 60; i++) {
    stepRobervalWorld(balances, weightBoxes, [], 1 / 60);
  }
  check(
    'D5. Sau 60 khung hình, quả 50 g vẫn nằm yên trên bàn (không trôi về hộp)',
    w50.group.position.distanceTo(dropPos) < 0.002,
  );
  const tel = getRobervalTelemetry('bal-1');
  check('D6. Quả trên bàn không tính khối lượng vào cân', tel?.rightWeightsG === 0);
  // Thu về hộp từ trên bàn (hàm setWeightBoxItemPlacement trả về false
  // cho đường về hộp theo ngữ nghĩa cũ — chỉ kiểm tra trạng thái đổi).
  setWeightBoxItemPlacement(scene, boxWrapper, 'w50', null, null, null);
  check(
    'D7. Thu quả 50 g từ bàn về hộp (không còn gắn cân, không còn nằm bàn)',
    boxRt.items.w50.placedOnBalanceId === null &&
      boxRt.items.w50.placedOnBench === false,
  );
  check('D8. Trạng thái nằm trên bàn đã tắt', w50.placedOnBench === false);
  check(
    'D9. Quả 50 g đã gắn lại vào hộp',
    w50.group.parent === boxRt.boxGroup,
  );
  for (let i = 0; i < 120; i++) {
    stepRobervalWorld(balances, weightBoxes, [], 1 / 60);
  }
  check(
    'D10. Quả 50 g đã về đúng ngăn trong hộp',
    w50.group.position.distanceTo(w50.trayPosition) < 0.01,
  );
}

// ---------- E. Cân bị dỡ khỏi bàn: quả cân trên đĩa tự về hộp ----------
console.log('E. Dỡ cân khỏi bàn');
{
  const balances = [{ instanceId: 'bal-1', group: balWrapper }];
  const weightBoxes = [{ instanceId: 'box-1', group: boxWrapper }];
  setWeightBoxItemPlacement(scene, boxWrapper, 'w20a', 'bal-1', balWrapper, 'right');
  check(
    'E1. Quả 20 g đang ở trên đĩa phải',
    boxRt.items.w20a.placedOnBalanceId === 'bal-1',
  );
  // Dỡ cân: gọi step với danh sách cân rỗng
  for (let i = 0; i < 5; i++) {
    stepRobervalWorld([], weightBoxes, [], 1 / 60);
  }
  check(
    'E2. Cân đã dỡ: quả 20 g tự về hộp (không còn gắn với cân)',
    boxRt.items.w20a.placedOnBalanceId === null &&
      boxRt.items.w20a.group.parent === boxRt.boxGroup,
  );
  void balances;
}

// ---------- F. Hằng số bán kính cất về hộp ----------
console.log('F. Bán kính cất về hộp');
check(
  'F1. Bán kính cất về hộp 0,18 m: bao quanh hộp (nửa đường chéo ~0,06 m) + vành đệm',
  ROBERVAL_WEIGHT_BOX_RETURN_RADIUS_M > 0.1 &&
    ROBERVAL_WEIGHT_BOX_RETURN_RADIUS_M < 0.3,
);

console.log(`\nweightBox: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  console.log('Failed checks:', failures.join(' | '));
  process.exit(1);
}
