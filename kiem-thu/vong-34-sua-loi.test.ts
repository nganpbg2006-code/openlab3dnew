/**
 * Kiểm chứng đợt sửa 3.4 — LỖI 1 (chốt vị trí thả bằng tia pointerup),
 * LỖI 3 (ưu tiên vành xoay ở chế độ Xoay + chạm nhẹ), LỖI 5 (ổ điện âm sàn
 * nhìn thấy được từ camera mặc định).
 * Chạy bằng: npx tsx kiem-thu/vong-34-sua-loi.test.ts
 * (Không chạy `npm run build`; file này cũng phải sạch khi `npm run lint`.)
 *
 * Dùng đúng thông số camera mặc định của app (LabViewport3D.tsx):
 * PerspectiveCamera fov 42, vị trí (0, 0,82+0,80, 1,38), nhìn về
 * (0, 0,82-0,30, +0,10) — cập nhật đợt 3.5, LỖI 3 (trước đây
 * (0, 0,82+0,72, 1,08) nhìn về (0, 0,88, -0,08)). Kiểm tra đầy đủ "ổ
 * trong khung hình + không bị che" ở kiem-thu/vong-35-sua-loi.test.ts.
 * Mặt bàn 2,0 × 1,0 m, mặt trên y = 0,82 m.
 *
 * LỖI 1 — Kéo nhanh không bám 1:1: pointerup chốt vị trí bằng ds.lastX /
 * fObj.position từ lần di chuột cuối, trong khi ở khung hình thưa
 * (SwiftShader) lần di chuột cuối có thể cách điểm thả cả chục pixel.
 * Bản sửa: tính lại điểm thả từ tia chuột của chính sự kiện pointerup
 * (computePointerupDropXZ). Test dưới đây mô phỏng đúng tình huống đó:
 * lần di chuột cuối chỉ tới (-0,10, +0,03) nhưng chuột thả ở (-0,20, +0,05)
 * — điểm chốt phải là điểm thả, không phải lần di chuột cuối.
 *
 * LỖI 3 — Ưu tiên vành xoay ở chế độ Xoay: vật nhỏ (khối gỗ 0,10 m) luôn
 * bị thân vật thắng vành vì tia ngắm vành hay chạm mép thân trước; ở chế
 * độ Xoay thì bấm gần bán kính vòng phải xoay bằng vòng. Chạm nhẹ (< 6 px)
 * lên vành được tính là bấm bàn trống → bỏ chọn.
 *
 * LỖI 5 — Ổ điện âm sàn: vị trí cũ (0,30, 0, -0,28) bị mặt bàn che khuất
 * hoàn toàn từ camera mặc định (tia nhìn cắt mặt bàn ở z ≈ 0,44 m, vẫn
 * trong mặt bàn) nên thu nhỏ/nhìn từ trên xuống cũng không thấy. Vị trí
 * mới (0,30, 0, +0,28, mép trước gầm bàn) thì tia nhìn qua mép bàn ở
 * z = 0,5 m đã xuống y ≈ 0,42 m — dưới mặt bàn, gầm bàn trống không có
 * tấm chắn — nên nhìn thấy được.
 */

import * as THREE from 'three';
import {
  computePointerupDropXZ,
  isFloorPointVisibleFromCamera,
  isTapGesture,
  shouldGrabRotateRing,
} from '../src/phong-lab-3d/hoan-tat-keo';

let failures = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    console.log(`  PASS ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}
function near(a: number, b: number, eps = 0.004): boolean {
  return Math.abs(a - b) <= eps;
}

// Camera mặc định của app (cập nhật đợt 3.5, LỖI 3).
function defaultCamera(): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
  cam.position.set(0, 0.82 + 0.8, 1.38);
  cam.lookAt(0, 0.82 - 0.3, 0.1);
  cam.updateMatrixWorld(true);
  return cam;
}

// Tia chuột qua một điểm thế giới (mô phỏng sự kiện pointerup tại điểm đó).
function rayThrough(camera: THREE.PerspectiveCamera, world: THREE.Vector3): THREE.Ray {
  const ndc = world.clone().project(camera);
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
  return raycaster.ray;
}

const BENCH_LIMIT_X = 0.94;
const BENCH_LIMIT_Z = 0.46;
const benchPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.82);

console.log('LỖI 1 — chốt vị trí thả bằng tia pointerup');
{
  const cam = defaultCamera();
  const out = new THREE.Vector3();
  // Khối gỗ bắt đầu ở (0, 0,82, 0), điểm bấm lệch tâm (grabOffset) nhỏ.
  const grabOffsetX = 0.01;
  const grabOffsetZ = -0.01;
  // Lần di chuột cuối chỉ tới (-0,10, +0,03) — vị trí cũ (stale).
  const stale = new THREE.Vector3(-0.1, 0.82, 0.03);
  // Chuột thả ở (-0,20, +0,05) — điểm thả thật.
  const release = new THREE.Vector3(-0.2, 0.82, 0.05);
  const ray = rayThrough(cam, release);
  const ok = computePointerupDropXZ(
    ray,
    benchPlane,
    null,
    grabOffsetX,
    grabOffsetZ,
    BENCH_LIMIT_X,
    BENCH_LIMIT_Z,
    out,
  );
  check('tia pointerup cắt được mặt phẳng kéo', ok);
  check(
    'điểm chốt ≈ điểm thả (không phải lần di chuột cuối)',
    near(out.x, release.x + grabOffsetX) && near(out.z, release.z + grabOffsetZ),
    `got (${out.x.toFixed(3)}, ${out.z.toFixed(3)}), want ≈ (${(release.x + grabOffsetX).toFixed(3)}, ${(release.z + grabOffsetZ).toFixed(3)}), stale=(${stale.x}, ${stale.z})`,
  );
  check(
    'điểm chốt khác hẳn vị trí stale',
    Math.hypot(out.x - stale.x, out.z - stale.z) > 0.05,
  );
  // Tia song song mặt phẳng (nhưng không nằm trên nó) → false, caller giữ nguyên vị trí cũ.
  const parallelRay = new THREE.Ray(
    new THREE.Vector3(0, 1.0, 0),
    new THREE.Vector3(1, 0, 0),
  );
  const out2 = new THREE.Vector3(9, 9, 9);
  check(
    'tia song song mặt phẳng → không chốt (giữ vị trí cũ)',
    computePointerupDropXZ(
      parallelRay,
      benchPlane,
      null,
      0,
      0,
      BENCH_LIMIT_X,
      BENCH_LIMIT_Z,
      out2,
    ) === false && out2.x === 9,
  );
  // Kẹp trong giới hạn bàn.
  const farRelease = new THREE.Vector3(3, 0.82, 2);
  const rayFar = rayThrough(cam, farRelease);
  const out3 = new THREE.Vector3();
  computePointerupDropXZ(
    rayFar,
    benchPlane,
    null,
    0,
    0,
    BENCH_LIMIT_X,
    BENCH_LIMIT_Z,
    out3,
  );
  check(
    'điểm thả ngoài bàn bị kẹp trong giới hạn',
    Math.abs(out3.x) <= BENCH_LIMIT_X + 1e-6 &&
      Math.abs(out3.z) <= BENCH_LIMIT_Z + 1e-6,
    `got (${out3.x.toFixed(3)}, ${out3.z.toFixed(3)})`,
  );
}

console.log('LỖI 3 — ưu tiên vành xoay + chạm nhẹ');
{
  // Chế độ chọn thường: vành xa hơn thân → thân thắng (di chuyển, không xoay).
  check(
    'chế độ chọn: vành xa hơn thân → không bắt vành',
    shouldGrabRotateRing(1.0, 0.5, 'translate') === false,
  );
  // Chế độ chọn thường: vành gần hơn thân → bắt vành.
  check(
    'chế độ chọn: vành gần hơn thân → bắt vành',
    shouldGrabRotateRing(0.4, 0.9, 'translate') === true,
  );
  // Chế độ Xoay: vành xa hơn thân vẫn bắt vành (vật nhỏ).
  check(
    'chế độ Xoay: vành xa hơn thân vẫn bắt vành',
    shouldGrabRotateRing(1.0, 0.5, 'rotate') === true,
  );
  // Không có tia chạm vành → không bắt.
  check(
    'không chạm vành → không bắt',
    shouldGrabRotateRing(null, 0.5, 'rotate') === false,
  );
  // Không có thân vật → bắt vành.
  check(
    'chỉ chạm vành (bàn trống) → bắt vành',
    shouldGrabRotateRing(1.2, null, 'translate') === true,
  );
  // Chạm nhẹ < 6 px → tap; di chuyển ≥ 6 px → kéo.
  check('di chuyển 3 px → chạm nhẹ', isTapGesture(100, 100, 102, 101) === true);
  check('di chuyển 10 px → kéo, không phải chạm', isTapGesture(100, 100, 110, 100) === false);
}

console.log('LỖI 5 — ổ điện âm sàn nhìn thấy được từ camera mặc định');
{
  const cam = defaultCamera();
  const bench = { widthM: 2.0, depthM: 1.0, topY: 0.82 };
  check(
    'ổ ở mép trước (0,30, 0, +0,28) nhìn thấy từ camera mặc định',
    isFloorPointVisibleFromCamera(
      cam.position,
      new THREE.Vector3(0.3, 0, 0.28),
      bench,
    ) === true,
  );
  // Vị trí cũ (0,30, 0, −0,28) bị mặt bàn che — nhưng CHỈ từ camera mặc
  // định CŨ của đợt 3.4 (0, +0,72, 1,08) ngắm (0, +0,06, −0,08); camera
  // mới đợt 3.5 lùi ra xa nên tia nhìn tới vị trí cũ qua mép trước bàn ở
  // z ≈ 0,56 (ngoài mặt bàn) — không còn bị che. Đây là khẳng định về lý
  // do dời ổ ở đợt 3.4 nên giữ nguyên camera cũ cho kiểm tra này.
  const oldCam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
  oldCam.position.set(0, 0.82 + 0.72, 1.08);
  oldCam.lookAt(0, 0.88, -0.08);
  oldCam.updateMatrixWorld(true);
  check(
    'ổ ở vị trí cũ (0,30, 0, -0,28) bị mặt bàn che từ camera mặc định cũ (đợt 3.4)',
    isFloorPointVisibleFromCamera(
      oldCam.position,
      new THREE.Vector3(0.3, 0, -0.28),
      bench,
    ) === false,
  );
  // Thu nhỏ tối đa nhìn từ trên xuống (như lần kiểm tra trước) vẫn che vị
  // trí cũ — khớp với báo cáo "toàn bộ sàn lộ ra đều xám-xanh, không thấy ổ".
  const topCam = new THREE.Vector3(0, 3, 2);
  check(
    'nhìn từ trên xuống vẫn che vị trí cũ',
    isFloorPointVisibleFromCamera(
      topCam,
      new THREE.Vector3(0.3, 0, -0.28),
      bench,
    ) === false,
  );
  check(
    'nhìn từ trên xuống vẫn thấy vị trí mới',
    isFloorPointVisibleFromCamera(
      topCam,
      new THREE.Vector3(0.3, 0, 0.28),
      bench,
    ) === true,
  );
}

if (failures > 0) {
  console.log(`\n${failures} kiểm chứng THẤT BẠI`);
  process.exit(1);
}
console.log('\nTất cả kiểm chứng đợt 3.4 đều PASS');
