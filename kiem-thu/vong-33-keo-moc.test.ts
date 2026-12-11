/**
 * Kiểm chứng đợt sửa 3.3 — LỖI 1b (vành xoay cướp bấm thân vật) và LỖI 3
 * (dock móc lực kế đo sai thị sai).
 * Chạy bằng: npx tsx kiem-thu/vong-33-keo-moc.test.ts
 * (Không chạy `npm run build`; file này cũng phải sạch khi `npm run lint`.)
 *
 * Dùng đúng thông số camera mặc định của app (LabViewport3D.tsx):
 * PerspectiveCamera fov 42, vị trí (0, 0,82+0,72, 1,08), nhìn về (0, 0,88, -0,08).
 *
 * LỖI 1b — Vành bấm của vòng xoay là vành phẳng ở mặt bàn, rộng 0,62–1,38
 * lần bán kính vòng (khối gỗ: bán kính vòng 0,10 m → vành 0,062–0,138 m
 * quanh tâm). Tia chuột ngắm vào nửa xa của thân vật xuyên qua thân rồi
 * chạm vành ở mặt bàn, nên code cũ (`ringHits.length > 0` là đủ) nhận bấm
 * thân vật thành "kéo vòng xoay" — kéo chậm khối gỗ xoay 297° thay vì di
 * chuyển. Bản sửa chỉ coi là bấm vòng khi tia chạm vành TRƯỚC thân vật
 * (ringHits[0].distance < hits[0].distance).
 *
 * LỖI 3 — Dock móc lực kế STB cũ chỉ đo khoảng cách trên MẶT BÀN, nhưng
 * người dùng ngắm thẳng vào móc treo lơ lửng ~20 cm trên mặt bàn: tia chuột
 * chiếu xuống mặt bàn lệch ngang ~0,2–0,3 m (gấp đôi bán kính snap 0,105 m)
 * nên ngắm đúng móc vẫn không bao giờ dock. Bản sửa dùng
 * hookSnapDistanceM: min(khoảng cách mặt bàn, khoảng cách trên mặt phẳng
 * ngang qua móc).
 */

import * as THREE from 'three';
import {
  DYNAMOMETER_HOOK_SNAP_RADIUS_M,
  hookSnapDistanceM,
} from '../src/phong-lab-3d/luc-ke/moc';

const BENCH_Y = 0.82;
const W = 1280;
const H = 720;

let failures = 0;
let checks = 0;
function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) console.log(`  ✓ ${name}`);
  else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function makeCamera(): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.02, 40);
  cam.position.set(0, BENCH_Y + 0.72, 1.08);
  cam.lookAt(0, BENCH_Y + 0.06, -0.08);
  cam.updateMatrixWorld(true);
  return cam;
}

const raycaster = new THREE.Raycaster();

function project(cam: THREE.PerspectiveCamera, p: THREE.Vector3): [number, number] {
  const v = p.clone().project(cam);
  return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
}

function rayFromPx(cam: THREE.PerspectiveCamera, px: number, py: number): THREE.Ray {
  const ndc = new THREE.Vector2((px / W) * 2 - 1, -((py / H) * 2 - 1));
  raycaster.setFromCamera(ndc, cam);
  return raycaster.ray.clone();
}

function intersectObj(ray: THREE.Ray, obj: THREE.Object3D): THREE.Intersection[] {
  raycaster.ray.copy(ray);
  return raycaster.intersectObject(obj, false);
}

function intersectPlaneY(ray: THREE.Ray, planeY: number): THREE.Vector3 | null {
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
  const out = new THREE.Vector3();
  return ray.intersectPlane(plane, out) ? out : null;
}

// ===========================================================================
// PHẦN A — Vành xoay so với thân khối gỗ (LỖI 1b)
// ===========================================================================
console.log('\n== PHẦN A — Bấm thân khối gỗ: vòng xoay hay di chuyển? ==');

const camA = makeCamera();
// Khối gỗ nằm phẳng 12 × 3 × 6 cm, tâm (0, 0,835, 0), mặt trên y = 0,85.
const block = new THREE.Mesh(
  new THREE.BoxGeometry(0.12, 0.03, 0.06),
  new THREE.MeshBasicMaterial(),
);
block.position.set(0, BENCH_Y + 0.015, 0);
block.updateMatrixWorld(true);
// Vành bấm vô hình của vòng xoay: RingGeometry(0,62, 1,38) xoay phẳng, scale
// bằng bán kính vòng 0,10 m, đặt ở mặt bàn + 0,004 (đúng code LabViewport3D).
const ringHit = new THREE.Mesh(
  new THREE.RingGeometry(0.62, 1.38, 48).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial(),
);
ringHit.position.set(0, BENCH_Y + 0.004, 0);
ringHit.scale.setScalar(0.1);
ringHit.updateMatrixWorld(true);

let ringIntercepts = 0;
let totalGrabs = 0;
let precedenceWrong = 0;
for (let xi = 0; xi <= 10; xi++) {
  for (let zi = 0; zi <= 4; zi++) {
    const gx = -0.055 + xi * 0.011;
    const gz = -0.025 + zi * 0.0125;
    const grabPoint = new THREE.Vector3(gx, 0.85, gz);
    const [px, py] = project(camA, grabPoint);
    const ray = rayFromPx(camA, px, py);
    const bodyHits = intersectObj(ray, block);
    const ringHits = intersectObj(ray, ringHit);
    totalGrabs += 1;
    if (ringHits.length > 0) ringIntercepts += 1;
    // Quy tắc bản sửa: chỉ xoay khi tia chạm vành TRƯỚC thân vật.
    const picksRing =
      ringHits.length > 0 &&
      (bodyHits.length === 0 || ringHits[0].distance < bodyHits[0].distance);
    if (bodyHits.length === 0 || picksRing) precedenceWrong += 1;
  }
}
console.log(
  `  Lưới ${totalGrabs} điểm bấm trên mặt trên khối gỗ: code CŨ nhận thành "kéo vòng xoay" ở ${ringIntercepts} điểm.`,
);
check(
  'tái hiện lỗi cũ: có điểm bấm thân vật bị vành xoay cướp (> 0 điểm)',
  ringIntercepts > 0,
  `${ringIntercepts}/${totalGrabs} điểm`,
);
check(
  'bản sửa: mọi điểm bấm trên thân vật đều được nhận thành kéo di chuyển',
  precedenceWrong === 0,
  `${precedenceWrong} điểm sai`,
);

// Bấm ĐÚNG vào vành (ngoài thân vật) thì vẫn phải xoay — vòng không bị hỏng.
const ringAimPoints = [
  new THREE.Vector3(0.1, BENCH_Y + 0.004, 0),
  new THREE.Vector3(0, BENCH_Y + 0.004, -0.1),
  new THREE.Vector3(-0.09, BENCH_Y + 0.004, 0.05),
];
for (const aim of ringAimPoints) {
  const [px, py] = project(camA, aim);
  const ray = rayFromPx(camA, px, py);
  const bodyHits = intersectObj(ray, block);
  const ringHits = intersectObj(ray, ringHit);
  const picksRing =
    ringHits.length > 0 &&
    (bodyHits.length === 0 || ringHits[0].distance < bodyHits[0].distance);
  check(
    `bấm vào vành tại (${aim.x.toFixed(2)}, ${aim.z.toFixed(2)}) vẫn xoay`,
    picksRing,
    `bodyHits=${bodyHits.length} ringHits=${ringHits.length}`,
  );
}

// ===========================================================================
// PHẦN B — Dock móc lực kế STB (LỖI 3)
// ===========================================================================
console.log('\n== PHẦN B — Móc quả cân vào lực kế STB 1 N ==');

const camB = makeCamera();
const meterX = 0.15;
const meterZ = -0.1;
const hookY = BENCH_Y + 0.2; // móc dưới của lực kế đang treo, cao ~20 cm trên mặt bàn
const hook = new THREE.Vector3(meterX, hookY, meterZ);

// Ngắm THẲNG vào móc (đúng thao tác người dùng làm).
{
  const [px, py] = project(camB, hook);
  const ray = rayFromPx(camB, px, py);
  const ground = intersectPlaneY(ray, BENCH_Y)!;
  const elevated = intersectPlaneY(ray, hookY)!;
  const oldDist = Math.hypot(ground.x - meterX, ground.z - meterZ);
  const newDist = hookSnapDistanceM(
    ground.x,
    ground.z,
    meterX,
    meterZ,
    elevated.x,
    elevated.z,
  );
  console.log(
    `  Ngắm thẳng vào móc: đo mặt bàn CŨ = ${(oldDist * 100).toFixed(1)} cm, ` +
      `đo đúng thị sai MỚI = ${(newDist * 100).toFixed(1)} cm (bán kính snap ${(DYNAMOMETER_HOOK_SNAP_RADIUS_M * 100).toFixed(1)} cm).`,
  );
  check(
    'tái hiện lỗi cũ: ngắm đúng móc mà đo mặt bàn vượt bán kính snap (không dock được)',
    oldDist > DYNAMOMETER_HOOK_SNAP_RADIUS_M,
    `${(oldDist * 100).toFixed(1)} cm`,
  );
  check(
    'bản sửa: ngắm đúng móc thì dock được (trong bán kính snap)',
    newDist < DYNAMOMETER_HOOK_SNAP_RADIUS_M,
    `${(newDist * 100).toFixed(1)} cm`,
  );
}

// Ngắm xa khỏi lực kế thì vẫn KHÔNG dock (không bắt dính nhầm).
{
  const farAim = new THREE.Vector3(0.6, BENCH_Y + 0.03, 0.3);
  const [px, py] = project(camB, farAim);
  const ray = rayFromPx(camB, px, py);
  const ground = intersectPlaneY(ray, BENCH_Y)!;
  const elevated = intersectPlaneY(ray, hookY)!;
  const newDist = hookSnapDistanceM(
    ground.x,
    ground.z,
    meterX,
    meterZ,
    elevated.x,
    elevated.z,
  );
  check(
    'ngắm xa lực kế thì không dock (không bắt dính nhầm)',
    newDist > DYNAMOMETER_HOOK_SNAP_RADIUS_M,
    `${(newDist * 100).toFixed(1)} cm`,
  );
}

// Ngắm vào mặt bàn ngay cạnh chân lực kế: cách cũ đã đúng, bản sửa giữ nguyên.
{
  const nearBase = new THREE.Vector3(meterX + 0.05, BENCH_Y, meterZ);
  const [px, py] = project(camB, nearBase);
  const ray = rayFromPx(camB, px, py);
  const ground = intersectPlaneY(ray, BENCH_Y)!;
  const elevated = intersectPlaneY(ray, hookY)!;
  const oldDist = Math.hypot(ground.x - meterX, ground.z - meterZ);
  const newDist = hookSnapDistanceM(
    ground.x,
    ground.z,
    meterX,
    meterZ,
    elevated.x,
    elevated.z,
  );
  check(
    'ngắm mặt bàn cạnh chân lực kế: cách cũ đã dock được',
    oldDist < DYNAMOMETER_HOOK_SNAP_RADIUS_M,
    `${(oldDist * 100).toFixed(1)} cm`,
  );
  check(
    'ngắm mặt bàn cạnh chân lực kế: bản sửa vẫn dock được',
    newDist < DYNAMOMETER_HOOK_SNAP_RADIUS_M,
    `${(newDist * 100).toFixed(1)} cm`,
  );
}

// Tia song song mặt phẳng (không có giao điểm trên cao): chỉ dùng đo mặt bàn.
check(
  'tia song song: hookSnapDistanceM trả về đúng khoảng cách mặt bàn',
  hookSnapDistanceM(0.3, 0.4, 0, 0, null, null) === 0.5,
);

console.log(`\n${checks - failures}/${checks} đạt.`);
if (failures > 0) {
  console.log('THẤT BẠI: có kiểm tra không đạt.');
  process.exit(1);
} else {
  console.log(
    'KẾT LUẬN: vành xoay cướp bấm thân vật ở nhiều điểm (lỗi 1b đã tái hiện); ' +
      'đo mặt bàn làm ngắm đúng móc vẫn trượt snap (lỗi 3 đã tái hiện); bản sửa xử lý cả hai mà không làm hỏng bấm vành hay dock mặt bàn.',
  );
  process.exit(0);
}
