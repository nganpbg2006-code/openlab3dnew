/**
 * Test góc nhìn camera MẶC ĐỊNH khi mở app:
 * Chạy bằng: npx tsx kiem-thu/camera-mac-dinh.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Chiếu các điểm mốc qua camera phối cảnh THẬT (THREE.PerspectiveCamera,
 * FOV dọc 54° màn ngang / 50° màn dọc — đúng giá trị LabViewport3D dùng):
 *  A. Desktop: bàn thí nghiệm + toàn bộ bảng đen + ổ điện âm sàn đều trong khung, cả 16:9 lẫn 4:3.
 *  B. Mobile dọc (tỉ lệ 0,50 → 0,43): bàn thí nghiệm + ổ điện âm sàn trong khung.
 *  C. Khoảng cách camera–điểm ngắm < OrbitControls maxDistance 8,5 m
 *     (không bị bóp lại khi mở app) và camera nằm trong phòng.
 */

import * as THREE from 'three';
import { getDefaultCameraView } from '../src/phong-lab-3d/goc-nhin-mac-dinh';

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

/** Chiếu 1 điểm qua camera thật, trả về true nếu nằm trong khung (có biên 2%). */
function inFrame(
  cam: THREE.PerspectiveCamera,
  p: [number, number, number],
): boolean {
  const v = new THREE.Vector3(p[0], p[1], p[2]).project(cam);
  return Math.abs(v.x) <= 0.98 && Math.abs(v.y) <= 0.98 && v.z > -1 && v.z < 1;
}

function makeCam(
  view: { position: [number, number, number]; target: [number, number, number] },
  fovDeg: number,
  aspect: number,
): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(fovDeg, aspect, 0.02, 40);
  cam.position.set(view.position[0], view.position[1], view.position[2]);
  cam.lookAt(view.target[0], view.target[1], view.target[2]);
  cam.updateMatrixWorld(true);
  return cam;
}

function testDesktop(): void {
  console.log('A. Desktop — mở app thấy bàn + bảng đen + ổ điện:');
  const points: Array<{ name: string; p: [number, number, number] }> = [
    { name: 'tâm bàn', p: [0, 0.82, 0] },
    { name: 'mép trên bảng đen (giữa)', p: [0, 3.1, -3.73] },
    { name: 'mép trên bảng đen (trái)', p: [-2.4, 3.1, -3.73] },
    { name: 'mép trên bảng đen (phải)', p: [2.4, 3.1, -3.73] },
    { name: 'ổ điện âm sàn', p: [0.3, 0.02, 0.28] },
  ];
  const view = getDefaultCameraView(false);
  for (const aspect of [16 / 9, 4 / 3]) {
    const cam = makeCam(view, 54, aspect);
    const missing = points.filter((pt) => !inFrame(cam, pt.p)).map((pt) => pt.name);
    check(
      `A1. Màn ngang ${aspect.toFixed(2)}: đủ 5 điểm mốc trong khung`,
      missing.length === 0,
      missing.length > 0 ? `thiếu: ${missing.join(', ')}` : undefined,
    );
  }
}

function testPortrait(): void {
  console.log('B. Mobile dọc — mở app thấy bàn + ổ điện:');
  const points: Array<{ name: string; p: [number, number, number] }> = [
    { name: 'tâm bàn', p: [0, 0.82, 0] },
    { name: 'ổ điện âm sàn', p: [0.3, 0.02, 0.28] },
  ];
  const view = getDefaultCameraView(true);
  for (const aspect of [0.5, 9 / 19.5, 0.45, 0.43]) {
    const cam = makeCam(view, 50, aspect);
    const missing = points.filter((pt) => !inFrame(cam, pt.p)).map((pt) => pt.name);
    check(
      `B1. Màn dọc tỉ lệ ${aspect.toFixed(2)}: đủ 2 điểm mốc trong khung`,
      missing.length === 0,
      missing.length > 0 ? `thiếu: ${missing.join(', ')}` : undefined,
    );
  }
}

function testDistanceAndRoom(): void {
  console.log('C. Khoảng cách + camera trong phòng:');
  for (const portrait of [false, true]) {
    const view = getDefaultCameraView(portrait);
    const dx = view.position[0] - view.target[0];
    const dy = view.position[1] - view.target[1];
    const dz = view.position[2] - view.target[2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    check(
      `C1. ${portrait ? 'Dọc' : 'Ngang'}: khoảng cách camera–điểm ngắm ${dist.toFixed(2)} m < maxDistance 8,5 m`,
      dist < 8.5,
      `got ${dist.toFixed(2)}`,
    );
    check(
      `C2. ${portrait ? 'Dọc' : 'Ngang'}: camera trong phòng (x ±6,6; y 0,15–3,95; z −3,5–5,8)`,
      Math.abs(view.position[0]) <= 6.6 &&
        view.position[1] >= 0.15 &&
        view.position[1] <= 3.95 &&
        view.position[2] >= -3.5 &&
        view.position[2] <= 5.8,
      `got (${view.position.join(', ')})`,
    );
  }
}

async function main(): Promise<void> {
  testDesktop();
  testPortrait();
  testDistanceAndRoom();
  console.log(`\ndefaultCamera: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
