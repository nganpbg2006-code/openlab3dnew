/**
 * Kiểm chứng hình học thị sai (parallax) khi kéo khối gỗ trong góc nhìn
 * phối cảnh — nguyên nhân gốc LỖI 1 (đợt sửa 3.2).
 * Chạy bằng: npx tsx kiem-thu/keo-mat-phang-thi-sai.test.ts
 *
 * Dùng đúng thông số camera mặc định của app (LabViewport3D.tsx:8057-8067):
 * PerspectiveCamera fov 42, vị trí (0, 0,82+0,72, 1,08), nhìn về (0, 0,88, -0,08).
 * Khối gỗ nằm phẳng, cao 3 cm (mặt trên y = 0,85).
 *
 * Mô phỏng: người dùng bấm vào mặt trên khối gỗ (điểm S0), rồi rê chuột
 * đi ~280 px. Vị trí "đúng" của khối là điểm đã bấm (S0) vẫn nằm dưới con
 * trỏ — tức tâm khối mới = giao tia chuột với mặt phẳng NGANG QUA ĐIỂM BẤM
 * + độ lệch cục bộ (tâm − S0).
 *
 * - Cách CŨ (app hiện tại): giao tia với mặt phẳng MẶT BÀN (y = 0,82) +
 *   độ lệch cố định tính lúc bấm → sai số thay đổi theo góc tia, lớn ở góc
 *   nhìn phối cảnh nông, ~0 ở góc nhìn từ trên xuống.
 * - Cách MỚI (đợt 3.2): giao tia với mặt phẳng ngang qua ĐIỂM BẤM
 *   (y = 0,85) → sai số ~0 ở mọi góc nhìn.
 */

import * as THREE from 'three';

const BENCH_Y = 0.82;
const BLOCK_TOP_Y = 0.85; // khối nằm phẳng, cao 3 cm
const W = 1280;
const H = 720;

function makeCamera(elevated: boolean): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.02, 40);
  if (elevated) {
    // Góc nhìn từ trên xuống (gần thẳng đứng): tia gần như vuông góc mặt bàn.
    cam.position.set(0, 2.6, 0.05);
  } else {
    cam.position.set(0, BENCH_Y + 0.72, 1.08);
  }
  cam.lookAt(0, BENCH_Y + 0.06, -0.08);
  cam.updateMatrixWorld(true);
  return cam;
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function ndcFromPx(px: number, py: number): THREE.Vector2 {
  return new THREE.Vector2((px / W) * 2 - 1, -((py / H) * 2 - 1));
}

function intersectPlaneY(
  cam: THREE.PerspectiveCamera,
  px: number,
  py: number,
  planeY: number,
): THREE.Vector3 | null {
  raycaster.setFromCamera(ndcFromPx(px, py), cam);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
  const out = new THREE.Vector3();
  return raycaster.ray.intersectPlane(plane, out) ? out : null;
}

function project(cam: THREE.PerspectiveCamera, p: THREE.Vector3): [number, number] {
  const v = p.clone().project(cam);
  return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
}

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

for (const elevated of [false, true]) {
  const cam = makeCamera(elevated);
  const label = elevated ? 'Góc nhìn TỪ TRÊN XUỐNG' : 'Góc nhìn PHỐI CẢNH mặc định';
  console.log(`\n== ${label} ==`);

  // Tâm khối lúc đầu tại gốc bàn; điểm bấm S0 lệch +2 cm theo +X trên mặt trên.
  const center0 = new THREE.Vector3(0, BENCH_Y, 0);
  const s0 = new THREE.Vector3(0.02, BLOCK_TOP_Y, 0);
  const localOff = new THREE.Vector3().subVectors(center0, s0); // (-0,02, 0, 0)
  const [grabPx, grabPy] = project(cam, s0);

  // Kéo chuột đi ~280 px theo +X màn hình và ~120 px xuống dưới.
  const moves: Array<[number, number, string]> = [
    [grabPx + 280, grabPy, 'sang phải 280 px'],
    [grabPx + 200, grabPy + 120, 'chéo 200×120 px'],
    [grabPx - 240, grabPy + 90, 'sang trái 240 px'],
  ];

  for (const [mx, my, desc] of moves) {
    const benchGrab = intersectPlaneY(cam, grabPx, grabPy, BENCH_Y)!;
    const elevGrab = intersectPlaneY(cam, grabPx, grabPy, BLOCK_TOP_Y)!;
    const benchMove = intersectPlaneY(cam, mx, my, BENCH_Y)!;
    const elevMove = intersectPlaneY(cam, mx, my, BLOCK_TOP_Y)!;

    // Vị trí đúng: điểm bấm S0 vẫn dưới con trỏ.
    const trueCenter = new THREE.Vector3(
      elevMove.x + localOff.x,
      BENCH_Y,
      elevMove.z + localOff.z,
    );
    // Cách cũ: mặt bàn + độ lệch cố định lúc bấm.
    const grabOffOld = new THREE.Vector3().subVectors(center0, benchGrab);
    const oldCenter = new THREE.Vector3(
      benchMove.x + grabOffOld.x,
      BENCH_Y,
      benchMove.z + grabOffOld.z,
    );
    // Cách mới: mặt phẳng qua điểm bấm + độ lệch cố định lúc bấm.
    const grabOffNew = new THREE.Vector3().subVectors(center0, elevGrab);
    const newCenter = new THREE.Vector3(
      elevMove.x + grabOffNew.x,
      BENCH_Y,
      elevMove.z + grabOffNew.z,
    );

    const errOldCm = oldCenter.distanceTo(trueCenter) * 100;
    const errNewCm = newCenter.distanceTo(trueCenter) * 100;
    console.log(
      `  kéo ${desc}: sai số cách CŨ = ${errOldCm.toFixed(1)} cm, cách MỚI = ${errNewCm.toFixed(3)} cm`,
    );
    if (!elevated) {
      check(
        `phối cảnh, kéo ${desc}: cách cũ lệch > 1 cm (đúng lỗi đã báo)`,
        errOldCm > 1,
        `chỉ ${errOldCm.toFixed(1)} cm`,
      );
      check(
        `phối cảnh, kéo ${desc}: cách mới bám < 0,1 cm`,
        errNewCm < 0.1,
        `${errNewCm.toFixed(3)} cm`,
      );
    } else {
      check(
        `từ trên xuống, kéo ${desc}: cách cũ gần như đúng (< 1 cm)`,
        errOldCm < 1,
        `${errOldCm.toFixed(1)} cm`,
      );
      check(
        `từ trên xuống, kéo ${desc}: cách mới bám < 0,1 cm`,
        errNewCm < 0.1,
        `${errNewCm.toFixed(3)} cm`,
      );
    }
  }
}

console.log(`\n${checks - failures}/${checks} đạt.`);
if (failures > 0) {
  console.log('THẤT BẠI: có kiểm tra không đạt.');
  process.exit(1);
} else {
  console.log(
    'KẾT LUẬN: mặt phẳng mặt bàn gây lệch tới vài cm ở góc phối cảnh; mặt phẳng qua điểm bấm bám sát ở mọi góc.',
  );
  process.exit(0);
}
