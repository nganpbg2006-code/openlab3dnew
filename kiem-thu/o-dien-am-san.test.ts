/**
 * Test ổ điện âm sàn SINOAMIGO + chuôi đồng hồ ghim được vào ổ.
 * Chạy bằng: npx tsx kiem-thu/o-dien-am-san.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Quyết của Tran 13:00 +07 ngày 2026-12-04: ổ âm sàn làm lại theo ảnh —
 * nắp inox 120×120 khắc chìm "SINOAMIGO", mở ra khối ổ bật lên với
 * 2 ổ 3 chấu (hàng trên) + 2 ổ 2 chấu (hàng dưới); chuôi điện đen 2 chấu
 * của đồng hồ đo thời gian kéo tới gần thì bắt dính + ghim được vào ổ
 * 2 chấu, đồng hồ có điện chạy được.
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

import {
  buildFloorOutletGroup,
  FLOOR_OUTLET_BLOCK_RAISED_Y_M,
  FLOOR_OUTLET_BLOCK_SUNK_Y_M,
  FLOOR_OUTLET_SIZE_M,
  FLOOR_OUTLET_SOCKET_TOP_Y_M,
  FLOOR_OUTLET_SOCKETS,
} from '../src/phong-lab-3d/phong-lab-am-thanh-3d';
import {
  findNearestOutletSocketAtWorldPoint,
  FLOOR_OUTLET_ID,
  FLOOR_OUTLET_MAX_CORD_REACH_M,
  FLOOR_OUTLET_SCENE_INSTANCE,
} from '../src/phong-lab-3d/dong-ho-bam-gio-so-3d';
import {
  SCOPE_POWER_SOCKET_LOCAL,
  scopePowerSocketWorld,
} from '../src/phong-lab-3d/pham-vi-nguon';

let checks = 0;
let failures = 0;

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

function testLayoutConstants(): void {
  check('F1. Nắp ổ âm sàn 120×120 mm', approx(FLOOR_OUTLET_SIZE_M, 0.12), `got ${FLOOR_OUTLET_SIZE_M}`);
  check('F2. Khối ổ mở thì bật lên mặt sàn (y = 0)', approx(FLOOR_OUTLET_BLOCK_RAISED_Y_M, 0));
  check('F3. Khối ổ đóng nắp thì chìm dưới sàn', FLOOR_OUTLET_BLOCK_SUNK_Y_M < 0, `got ${FLOOR_OUTLET_BLOCK_SUNK_Y_M}`);
  check('F4. Mặt trên mô-đun ổ cắm khi mở là y = 0.034', approx(FLOOR_OUTLET_SOCKET_TOP_Y_M, 0.034));
  check(
    'F5. 2 ổ 3 chấu ở hàng trên (z = -0.022), 2 ổ 2 chấu ở hàng dưới (z = +0.022)',
    approx(FLOOR_OUTLET_SOCKETS.threePinLeft.z, -0.022) &&
      approx(FLOOR_OUTLET_SOCKETS.threePinRight.z, -0.022) &&
      approx(FLOOR_OUTLET_SOCKETS.twoPinLeft.z, 0.022) &&
      approx(FLOOR_OUTLET_SOCKETS.twoPinRight.z, 0.022),
  );
  check(
    'F6. 4 cụm ổ xếp đối xứng 2 bên (x = ±0.02)',
    approx(FLOOR_OUTLET_SOCKETS.threePinLeft.x, -0.02) &&
      approx(FLOOR_OUTLET_SOCKETS.threePinRight.x, 0.02) &&
      approx(FLOOR_OUTLET_SOCKETS.twoPinLeft.x, -0.02) &&
      approx(FLOOR_OUTLET_SOCKETS.twoPinRight.x, 0.02),
  );
  check(
    'F7. Điểm ghim phích dao động kí trùng ổ 3 chấu phải (x = 0.02, y = 0.034, z = -0.022)',
    approx(SCOPE_POWER_SOCKET_LOCAL.x, FLOOR_OUTLET_SOCKETS.threePinRight.x) &&
      approx(SCOPE_POWER_SOCKET_LOCAL.y, FLOOR_OUTLET_SOCKET_TOP_Y_M) &&
      approx(SCOPE_POWER_SOCKET_LOCAL.z, FLOOR_OUTLET_SOCKETS.threePinRight.z),
  );
  check('F8. Tầm với dây đồng hồ tới ổ âm sàn là 0.86 m (0.78 + 0.08 dung sai)', approx(FLOOR_OUTLET_MAX_CORD_REACH_M, 0.86));
  check('F9. Id ổ âm sàn là "floor-outlet"', FLOOR_OUTLET_ID === 'floor-outlet');
  check(
    'F10. Instance giả của ổ âm sàn đặt tại (0.3, 0, 0.28), khóa vị trí, có điện',
    FLOOR_OUTLET_SCENE_INSTANCE.assetId === 'floor-outlet' &&
      FLOOR_OUTLET_SCENE_INSTANCE.transform.positionM[0] === 0.3 &&
      FLOOR_OUTLET_SCENE_INSTANCE.transform.positionM[2] === 0.28 &&
      FLOOR_OUTLET_SCENE_INSTANCE.locked === true,
  );
}

function testBuiltGroup(): void {
  const build = buildFloorOutletGroup();
  check('F11. buildFloorOutletGroup: có khối ổ cắm + nắp bản lề', !!build.socketBlock && !!build.lidPivot);
  check(
    'F12. buildFloorOutletGroup: có đúng 2 neo ổ cắm (2 ổ 2 chấu cho chuôi đồng hồ)',
    build.socketAnchors.length === 2,
    `got ${build.socketAnchors.length}`,
  );
  // Neo ổ cắm phải nằm đúng vị trí 2 cụm ổ 2 chấu (x = ±0.02, z = +0.022).
  const anchorLocal = build.socketAnchors.map((a) => ({ x: a.position.x, z: a.position.z }));
  check(
    'F13. 2 neo ổ cắm trùng vị trí 2 ổ 2 chấu trên mô-đun',
    approx(anchorLocal[0].x, FLOOR_OUTLET_SOCKETS.twoPinLeft.x) &&
      approx(anchorLocal[0].z, FLOOR_OUTLET_SOCKETS.twoPinLeft.z) &&
      approx(anchorLocal[1].x, FLOOR_OUTLET_SOCKETS.twoPinRight.x) &&
      approx(anchorLocal[1].z, FLOOR_OUTLET_SOCKETS.twoPinRight.z),
    `got ${JSON.stringify(anchorLocal)}`,
  );
  const runtime = (build.socketBlock.userData as Record<string, unknown>).powerOutletRuntime as
    | { outlet?: { socketAnchors?: unknown[]; getSocketWorldTransform?: unknown } }
    | undefined;
  check(
    'F14. Khối ổ mang sẵn runtime ổ cắm (socketAnchors + getSocketWorldTransform) để hệ bắt dính nhận ra',
    !!runtime && Array.isArray(runtime.outlet?.socketAnchors) && typeof runtime.outlet?.getSocketWorldTransform === 'function',
  );
  check('F15. buildFloorOutletGroup: có phích tĩnh dao động kí + phích ổ nối dài', !!build.plugGroup && !!build.stripPlugGroup);
}

function testPlugSnapping(): void {
  const build = buildFloorOutletGroup();
  build.group.position.set(0.3, 0, 0.28);
  build.group.updateMatrixWorld(true);
  const floorEntry = {
    instanceId: FLOOR_OUTLET_ID,
    group: build.socketBlock,
    instance: FLOOR_OUTLET_SCENE_INSTANCE,
  };
  const emptyOccupied = new Map<string, string>();

  // Điểm kéo chuôi tới ngay trên ổ 2 chấu phải → bắt dính đúng ổ đó.
  const rightSocket = new THREE.Vector3();
  const rightQuat = new THREE.Quaternion();
  const runtime = (build.socketBlock.userData as Record<string, unknown>).powerOutletRuntime as {
    outlet: { getSocketWorldTransform: (i: number, p: THREE.Vector3, q: THREE.Quaternion) => void };
  };
  runtime.outlet.getSocketWorldTransform(1, rightSocket, rightQuat);
  const nearPoint = rightSocket.clone();
  nearPoint.x += 0.02;
  nearPoint.z -= 0.01;
  const snapped = findNearestOutletSocketAtWorldPoint(nearPoint, [floorEntry], emptyOccupied, 'timer-1');
  check(
    'F16. Kéo chuôi tới gần ổ 2 chấu phải: bắt dính vào ổ âm sàn, đúng ổ số 1',
    !!snapped && snapped.outletId === FLOOR_OUTLET_ID && snapped.socketIndex === 1,
    snapped ? `got ${snapped.outletId}:${snapped.socketIndex}` : 'got null',
  );

  // Điểm kéo tới ngay trên ổ 2 chấu trái → bắt dính ổ số 0.
  const leftSocket = new THREE.Vector3();
  runtime.outlet.getSocketWorldTransform(0, leftSocket, rightQuat);
  const snappedLeft = findNearestOutletSocketAtWorldPoint(leftSocket.clone(), [floorEntry], emptyOccupied, 'timer-1');
  check(
    'F17. Kéo chuôi tới gần ổ 2 chấu trái: bắt dính đúng ổ số 0',
    !!snappedLeft && snappedLeft.outletId === FLOOR_OUTLET_ID && snappedLeft.socketIndex === 0,
    snappedLeft ? `got ${snappedLeft.outletId}:${snappedLeft.socketIndex}` : 'got null',
  );

  // Điểm kéo cách xa ổ 0.2 m → không bắt dính.
  const farPoint = rightSocket.clone();
  farPoint.x += 0.2;
  const notSnapped = findNearestOutletSocketAtWorldPoint(farPoint, [floorEntry], emptyOccupied, 'timer-1');
  check('F18. Kéo chuôi cách ổ 0.2 m: không bắt dính', notSnapped === null);

  // Ổ 2 chấu phải đã có đồng hồ khác cắm → bắt dính sang ổ trái còn trống.
  const occupied = new Map<string, string>([[`${FLOOR_OUTLET_ID}:1`, 'timer-khac']]);
  const snappedOther = findNearestOutletSocketAtWorldPoint(nearPoint, [floorEntry], occupied, 'timer-1');
  check(
    'F19. Ổ phải đã có người cắm: bắt dính sang ổ trái còn trống',
    !!snappedOther && snappedOther.socketIndex === 0,
    snappedOther ? `got socket ${snappedOther.socketIndex}` : 'got null',
  );

  // Điểm ghim phích dao động kí (ổ 3 chấu phải) tính theo tọa độ thế giới.
  const scopeWorld = scopePowerSocketWorld(build.group);
  check(
    'F20. Điểm ghim dao động kí trên ổ âm sàn: (0.32, 0.034, 0.258)',
    approx(scopeWorld.x, 0.32) && approx(scopeWorld.y, 0.034) && approx(scopeWorld.z, 0.258),
    `got (${scopeWorld.x.toFixed(3)}, ${scopeWorld.y.toFixed(3)}, ${scopeWorld.z.toFixed(3)})`,
  );
}

testLayoutConstants();
testBuiltGroup();
testPlugSnapping();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
