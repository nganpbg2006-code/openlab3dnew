/**
 * Test dọn bộ nhớ GPU khi dọn dụng cụ khỏi bàn / xuất HTML.
 * Đợt tối ưu hiệu năng 06/12/2026 (Tran: app "dần chậm và đôi khi lag").
 * Chạy bằng: npx tsx kiem-thu/don-dep-gpu.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Nguyên nhân gốc đã tìm được:
 *  A. `disposeObject3D` trước đây bỏ qua THREE.Points (tia lửa phản ứng)
 *     nên mỗi lần dọn món khỏi bàn là rò một BufferGeometry + PointsMaterial.
 *  B. `disposeObject3D` trước đây chỉ giải phóng `map`, lại còn chỉ khi
 *     vật liệu có cờ `userData.ownsTexture` (đa số vật liệu không đặt cờ
 *     này) — mọi CanvasTexture khác (nhãn, mặt đồng hồ, gỗ, màn LED,
 *     `emissiveMap`/`roughnessMap`/`normalMap`) không bao giờ được giải
 *     phóng khỏi GPU (JS GC không tự giải phóng bộ nhớ GPU — chỉ có
 *     texture.dispose() tường minh mới làm được).
 *  C. `buildOffscreenSceneMedia` (xuất HTML) dựng nguyên một cảnh mới
 *     rồi chỉ dispose renderer, không dọn cảnh — mỗi lần xuất là rò nguyên
 *     một cảnh GPU. (Phần này kiểm chứng bằng code: finally của hàm đó
 *     gọi OpenLabAssetLoader.disposeObject3D(scene); hàm dispose được
 *     test ở đây.)
 *
 * Quan sát dispose bằng cách bọc phương thức dispose() của từng đối tượng
 * (đếm số lần gọi) — chạy được trong Node, không cần WebGL.
 */

import * as THREE from 'three';
import { OpenLabAssetLoader } from '../src/phong-lab-3d/bo-nap-tai-san-3d';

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

/**
 * Đếm số lần dispose() được gọi trên một đối tượng Three.js.
 * (Bọc trực tiếp phương thức dispose thay vì nghe sự kiện 'dispose' —
 * kiểu generic EventDispatcher của three 0.186 không nhận chuỗi 'dispose'
 * ở vị trí tham số khi viết tường minh.)
 */
function trackDispose(obj: { dispose: () => void }): { count: number } {
  const state = { count: 0 };
  const origDispose = obj.dispose.bind(obj);
  obj.dispose = () => {
    state.count += 1;
    origDispose();
  };
  return state;
}

function fakeTexture(): THREE.Texture {
  // Texture rỗng (không cần image thật): dispose() vẫn phát sự kiện.
  return new THREE.Texture();
}

function testDisposePoints(): void {
  console.log('A. THREE.Points (tia lửa phản ứng) phải được dọn:');
  const group = new THREE.Group();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 1]), 3),
  );
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.005 });
  const points = new THREE.Points(geo, mat);
  group.add(points);
  const geoDisposed = trackDispose(geo);
  const matDisposed = trackDispose(mat);
  OpenLabAssetLoader.disposeObject3D(group);
  check(
    'A1. Points: geometry được dispose',
    geoDisposed.count === 1,
    `count=${geoDisposed.count}`,
  );
  check(
    'A2. Points: material được dispose',
    matDisposed.count === 1,
    `count=${matDisposed.count}`,
  );
}

function testDisposeAllTextureSlots(): void {
  console.log('B. Mọi khe texture trên vật liệu phải được dọn:');
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mapTex = fakeTexture();
  const roughTex = fakeTexture();
  const normalTex = fakeTexture();
  const mat = new THREE.MeshStandardMaterial({
    map: mapTex,
    emissiveMap: mapTex, // cùng một texture với map (mặt đồng hồ, bảng...)
    roughnessMap: roughTex,
    normalMap: normalTex,
  });
  // Cố tình KHÔNG đặt ownsTexture: trước đây texture sẽ không được dọn.
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);
  const geoDisposed = trackDispose(geo);
  const matDisposed = trackDispose(mat);
  const mapDisposed = trackDispose(mapTex);
  const roughDisposed = trackDispose(roughTex);
  const normalDisposed = trackDispose(normalTex);
  OpenLabAssetLoader.disposeObject3D(group);
  check(
    'B1. Mesh: geometry được dispose',
    geoDisposed.count === 1,
    `count=${geoDisposed.count}`,
  );
  check(
    'B2. Mesh: material được dispose',
    matDisposed.count === 1,
    `count=${matDisposed.count}`,
  );
  check(
    'B3. map được dispose dù không có cờ ownsTexture',
    mapDisposed.count >= 1,
    `count=${mapDisposed.count}`,
  );
  check(
    'B4. roughnessMap được dispose',
    roughDisposed.count === 1,
    `count=${roughDisposed.count}`,
  );
  check(
    'B5. normalMap được dispose',
    normalDisposed.count === 1,
    `count=${normalDisposed.count}`,
  );
}

function testDisposeMaterialArrayAndSprite(): void {
  console.log('C. Mảng vật liệu + Sprite:');
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const matA = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const matB = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
  const mesh = new THREE.Mesh(geo, [matA, matB]);
  group.add(mesh);
  const spriteMat = new THREE.SpriteMaterial({ map: fakeTexture() });
  const sprite = new THREE.Sprite(spriteMat);
  group.add(sprite);
  const aDisposed = trackDispose(matA);
  const bDisposed = trackDispose(matB);
  const spriteDisposed = trackDispose(spriteMat);
  const spriteMapDisposed = trackDispose(spriteMat.map as THREE.Texture);
  OpenLabAssetLoader.disposeObject3D(group);
  check(
    'C1. Mảng vật liệu: cả 2 material đều được dispose',
    aDisposed.count === 1 && bDisposed.count === 1,
    `a=${aDisposed.count} b=${bDisposed.count}`,
  );
  check(
    'C2. Sprite: material được dispose',
    spriteDisposed.count === 1,
    `count=${spriteDisposed.count}`,
  );
  check(
    'C3. Sprite: map được dispose',
    spriteMapDisposed.count === 1,
    `count=${spriteMapDisposed.count}`,
  );
}

function testDisposeRobustness(): void {
  console.log('D. Không crash với nhóm rỗng / lồng nhau / mesh không geometry:');
  let crashed = false;
  try {
    OpenLabAssetLoader.disposeObject3D(new THREE.Group());
    const nested = new THREE.Group();
    const inner = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial(),
    );
    inner.add(mesh);
    nested.add(inner);
    OpenLabAssetLoader.disposeObject3D(nested);
    const noGeo = new THREE.Mesh();
    const g2 = new THREE.Group();
    g2.add(noGeo);
    OpenLabAssetLoader.disposeObject3D(g2);
  } catch {
    crashed = true;
  }
  check('D1. Dọn nhóm rỗng / lồng nhau / mesh không geometry không crash', !crashed);
}

function main(): void {
  testDisposePoints();
  testDisposeAllTextureSlots();
  testDisposeMaterialArrayAndSprite();
  testDisposeRobustness();
  console.log(`\ndon-dep-gpu: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

main();
