/**
 * Kiểm thử hồi quy đợt sửa lỗi & tối ưu hiệu năng OpenLab 3D:
 *  1. Giải phóng GPU an toàn: tôn trọng cờ `__sharedCache: true` trong OpenLabAssetLoader.disposeObject3D
 *     và dọn sạch testGroup tạm trong `validateModule7Gates`.
 *  2. Tương thích module HTML v2.2 (`buildEquipmentGroup` / `applyEquipmentState`) & v2.3/v2.4
 *     (`buildEquipmentMesh` / `updateEquipmentState`), kẹp `dt <= 0.05s`, không tự nâng cấp
 *     `validation` khi thiếu dữ liệu hoặc có cảnh báo bảo mật.
 *  3. Tối ưu CanvasTexture: chỉ bật `needsUpdate = true` và vẽ lại khi giá trị hiển thị thực sự đổi.
 *  4. Tối ưu raycast & `collectInteractiveMeshesFromRoot`: bỏ qua hiệu ứng/tia sáng không cần bắt chuột.
 *  5. Phân biệt rõ lưu trữ trình duyệt (`indexeddb-only`) vs thư mục cục bộ (`local-folder-connected`)
 *     và kiểm tra guard `GEMINI_API_KEY` ở route `/api/equipment/ai-design`.
 *
 * Chạy bằng: npx tsx kiem-thu/toi-uu-hieu-nang-va-giai-phong-gpu.test.ts
 */

import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { OpenLabAssetLoader } from '../src/phong-lab-3d/bo-nap-tai-san-3d';
import {
  collectInteractiveMeshesFromRoot,
  isNonPickableObjectOrSubtree,
  isPreciselyPickableHit,
} from '../src/phong-lab-3d/chon-thiet-bi';
import {
  htmlEquipmentModuleRegistry,
  SAMPLE_PH_METER_HTML_MODULE,
} from '../src/phong-lab-3d/so-dang-ky-mo-dun-dung-cu';
import { localDiskLibraryEngine } from '../src/phong-lab-3d/dong-co-thu-vien-dia';
import { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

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

function trackDispose(obj: { dispose: () => void }): { count: number } {
  const state = { count: 0 };
  const origDispose = obj.dispose.bind(obj);
  obj.dispose = () => {
    state.count += 1;
    origDispose();
  };
  return state;
}

/**
 * Polyfill tối giản DOMParser + document.createElement('canvas') cho môi trường Node test.
 */
function installNodeHtmlTestShims(): { restore: () => void; canvasDrawCount: () => number } {
  const g = globalThis as unknown as {
    DOMParser?: unknown;
    document?: unknown;
  };
  const prevDOMParser = g.DOMParser;
  const prevDocument = g.document;
  let drawCount = 0;

  class MiniElement {
    tagName: string;
    innerHTML: string;
    textContent: string;
    attrs: Record<string, string>;
    constructor(tagName: string, innerHTML: string, attrs: Record<string, string> = {}) {
      this.tagName = tagName.toUpperCase();
      this.innerHTML = innerHTML;
      this.textContent = innerHTML.replace(/<[^>]*>/g, '').trim();
      this.attrs = attrs;
    }
    get outerHTML(): string {
      return `<${this.tagName.toLowerCase()}>${this.innerHTML}</${this.tagName.toLowerCase()}>`;
    }
    getAttribute(k: string): string | null {
      return this.attrs[k] ?? null;
    }
  }

  class MiniDOMParser {
    parseFromString(html: string): {
      getElementById: (id: string) => MiniElement | null;
      querySelector: (sel: string) => MiniElement | null;
      querySelectorAll: (sel: string) => MiniElement[];
    } {
      const elements: { id?: string; tag: string; inner: string; attrs: Record<string, string> }[] = [];
      const tagRegex = /<(script|template|title|svg|h1|h2|strong)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
      let m: RegExpExecArray | null;
      while ((m = tagRegex.exec(html)) !== null) {
        const tag = m[1].toLowerCase();
        const attrStr = m[2] || '';
        const inner = m[3] || '';
        const attrs: Record<string, string> = {};
        const attrRegex = /([a-zA-Z0-9_-]+)\s*=\s*["']([^"']*)["']/g;
        let am: RegExpExecArray | null;
        while ((am = attrRegex.exec(attrStr)) !== null) {
          attrs[am[1]] = am[2];
        }
        elements.push({ id: attrs.id, tag, inner, attrs });
      }

      const toMini = (e: (typeof elements)[number]) => new MiniElement(e.tag, e.inner, e.attrs);

      return {
        getElementById: (id: string) => {
          const found = elements.find((e) => e.id === id);
          return found ? toMini(found) : null;
        },
        querySelector: (sel: string) => {
          if (sel === 'script[type="application/json"]') {
            const found = elements.find(
              (e) => e.tag === 'script' && e.attrs.type === 'application/json',
            );
            return found ? toMini(found) : null;
          }
          const tags = sel.split(',').map((s) => s.trim().toLowerCase());
          const found = elements.find((e) => tags.includes(e.tag));
          return found ? toMini(found) : null;
        },
        querySelectorAll: (sel: string) => {
          if (sel === 'script[src]') {
            return elements
              .filter((e) => e.tag === 'script' && typeof e.attrs.src === 'string')
              .map(toMini);
          }
          return elements.filter((e) => e.tag === sel.toLowerCase()).map(toMini);
        },
      };
    }
  }

  const fakeCanvasCtx = {
    fillStyle: '',
    strokeStyle: '',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    lineWidth: 1,
    fillRect: () => {
      drawCount += 1;
    },
    strokeRect: () => {},
    clearRect: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {},
    fill: () => {},
    arc: () => {},
    roundRect: () => {},
    fillText: () => {
      drawCount += 1;
    },
    measureText: (txt: string) => ({ width: String(txt).length * 8 }),
  };

  g.DOMParser = MiniDOMParser;
  g.document = {
    createElement: (tag: string) => {
      if (tag.toLowerCase() === 'canvas') {
        return {
          width: 512,
          height: 256,
          getContext: () => fakeCanvasCtx,
        };
      }
      return {};
    },
  };

  return {
    canvasDrawCount: () => drawCount,
    restore: () => {
      g.DOMParser = prevDOMParser;
      g.document = prevDocument;
    },
  };
}

function testSharedCacheProtection(): void {
  console.log('1. Bảo vệ tài nguyên __sharedCache khi dispose instance:');
  const group = new THREE.Group();
  const sharedTex = new THREE.Texture();
  sharedTex.userData.__sharedCache = true;
  const sharedMat = new THREE.MeshStandardMaterial({ map: sharedTex });
  sharedMat.userData.__sharedCache = true;

  const instanceTex = new THREE.Texture();
  const instanceMat = new THREE.MeshStandardMaterial({ map: instanceTex });

  const sharedGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const instGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);

  group.add(new THREE.Mesh(sharedGeo, sharedMat));
  group.add(new THREE.Mesh(instGeo, instanceMat));

  const sharedTexTrack = trackDispose(sharedTex);
  const sharedMatTrack = trackDispose(sharedMat);
  const instTexTrack = trackDispose(instanceTex);
  const instMatTrack = trackDispose(instanceMat);
  const sharedGeoTrack = trackDispose(sharedGeo);
  const instGeoTrack = trackDispose(instGeo);

  OpenLabAssetLoader.disposeObject3D(group);

  check('1a. Material __sharedCache không bị dispose', sharedMatTrack.count === 0);
  check('1b. Texture __sharedCache không bị dispose', sharedTexTrack.count === 0);
  check('1c. Material riêng của instance vẫn bị dispose', instMatTrack.count === 1);
  check('1d. Texture riêng của instance vẫn bị dispose', instTexTrack.count === 1);
  check('1e. Geometry của instance đều bị dispose', sharedGeoTrack.count === 1 && instGeoTrack.count === 1);
}

function testHtmlModuleCompatibilityAndValidationHonesty(): void {
  console.log('2. Tương thích HTML module v2.2/v2.3/v2.4, kẹp dt <= 0.05s & không tự nâng validation:');
  const shims = installNodeHtmlTestShims();
  try {
    // 2a. Module v2.2 (buildEquipmentGroup + applyEquipmentState) thiếu metadata kiểm định -> không được tự nâng lên validated/verified
    let receivedDt = -1;
    const v22Html = `<!DOCTYPE html><html><head><title>Cảm biến v2.2</title></head><body>
      <script id="ol3d-module-manifest" type="application/json">
        {
          "moduleSpecVersion": "OL3D-HTML-MODULE-v2.2",
          "asset": {
            "assetId": "OL3D-TEST-V22-01",
            "name": { "vi": "Cảm biến thử nghiệm v2.2", "en": "Test Sensor v2.2" },
            "validation": {
              "geometryStatus": "verified",
              "metrologyStatus": "verified",
              "behaviorStatus": "validated",
              "safetyStatus": "reviewed"
            }
          }
        }
      </script>
      <script id="ol3d-module-3d-script">
        window.OL3D_EQUIPMENT_MODULE = {
          buildEquipmentGroup: function(THREE) {
            var g = new THREE.Group();
            var m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial());
            m.position.y = 0.05;
            g.add(m);
            return g;
          },
          applyEquipmentState: function(THREE, root, instance, asset, dt) {
            root.userData.__lastDt = dt;
          }
        };
      </script>
    </body></html>`;

    const pkg22 = htmlEquipmentModuleRegistry.parseHtmlModule(v22Html);
    check(
      '2a. Phát hiện đúng hợp đồng v2.2',
      pkg22.detectedContractVersion === 'v2.2',
      `got=${pkg22.detectedContractVersion}`,
    );
    check(
      '2b. Thiếu boundingBoxM/moduleControls/measurementMetadata không tự nâng validation',
      pkg22.asset.validation.geometryStatus === 'not-verified' &&
        pkg22.asset.validation.metrologyStatus === 'not-verified' &&
        pkg22.asset.validation.behaviorStatus === 'ui-demo',
      JSON.stringify(pkg22.asset.validation),
    );

    const dummyGroup = pkg22.buildEquipmentGroup!(THREE, pkg22.asset);
    const dummyInst: SceneInstance = {
      instanceId: 'test-inst',
      assetId: pkg22.asset.assetId,
      assetVersion: pkg22.asset.assetVersion,
      customLabel: 'Test',
      parentZone: 'bench-main',
      transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: { multimeterValue: 4.2 },
    };
    pkg22.applyEquipmentState!(THREE, dummyGroup, dummyInst, pkg22.asset, 1.25);
    receivedDt = Number(dummyGroup.userData.__lastDt);
    check('2c. Adapter kẹp dt = 1.25s xuống <= 0.05s', receivedDt > 0 && receivedDt <= 0.05, `dt=${receivedDt}`);
    OpenLabAssetLoader.disposeObject3D(dummyGroup);

    // 2d. Kiểm tra SAMPLE_PH_METER_HTML_MODULE (v2.2), module v2.3 và module v2.4, kèm kiểm tra CanvasTexture không vẽ lại khi số đo không đổi
    const pkg24 = htmlEquipmentModuleRegistry.parseHtmlModule(SAMPLE_PH_METER_HTML_MODULE);
    check(
      '2d. SAMPLE_PH_METER_HTML_MODULE tương thích đúng hợp đồng v2.2',
      pkg24.detectedContractVersion === 'v2.2',
      `got=${pkg24.detectedContractVersion}`,
    );

    const v23Html = v22Html
      .replace('OL3D-HTML-MODULE-v2.2', 'OL3D-HTML-MODULE-v2.3')
      .replace('buildEquipmentGroup', 'buildEquipmentMesh')
      .replace('applyEquipmentState: function(THREE, root, instance, asset, dt)', 'updateEquipmentState: function(root, state, dt)');
    const pkg23 = htmlEquipmentModuleRegistry.parseHtmlModule(v23Html);
    const pkg24Native = htmlEquipmentModuleRegistry.parseHtmlModule(
      v23Html.replace('OL3D-HTML-MODULE-v2.3', 'OL3D-HTML-MODULE-v2.4'),
    );
    check(
      '2d2. Phát hiện đúng hợp đồng v2.3 và v2.4 với buildEquipmentMesh / updateEquipmentState',
      pkg23.detectedContractVersion === 'v2.3' &&
        pkg24Native.detectedContractVersion === 'v2.4',
      `v23=${pkg23.detectedContractVersion}, v24=${pkg24Native.detectedContractVersion}`,
    );
    const phRoot = pkg24.buildEquipmentGroup!(THREE, pkg24.asset);
    const phInst: SceneInstance = {
      instanceId: 'ph-inst',
      assetId: pkg24.asset.assetId,
      assetVersion: pkg24.asset.assetVersion,
      customLabel: 'pH Meter',
      parentZone: 'bench-main',
      transform: { positionM: [0, 0, 0], rotationRad: [0, 0, 0], displayScale: [1, 1, 1] },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: { multimeterValue: 7.0 },
    };
    pkg24.applyEquipmentState!(THREE, phRoot, phInst, pkg24.asset, 0.016);
    const drawsAfterFirstUpdate = shims.canvasDrawCount();
    pkg24.applyEquipmentState!(THREE, phRoot, phInst, pkg24.asset, 0.016);
    pkg24.applyEquipmentState!(THREE, phRoot, phInst, pkg24.asset, 0.016);
    const drawsAfterSameValue = shims.canvasDrawCount();
    check(
      '2e. Không vẽ lại CanvasTexture khi giá trị hiển thị không đổi',
      drawsAfterSameValue === drawsAfterFirstUpdate,
      `first=${drawsAfterFirstUpdate}, same=${drawsAfterSameValue}`,
    );

    phInst.instanceState.multimeterValue = 4.5;
    pkg24.applyEquipmentState!(THREE, phRoot, phInst, pkg24.asset, 0.016);
    check(
      '2f. Có vẽ lại CanvasTexture khi giá trị hiển thị thay đổi',
      shims.canvasDrawCount() > drawsAfterSameValue,
    );
    OpenLabAssetLoader.disposeObject3D(phRoot);

    // 2g. Cảnh báo bảo mật trong script -> safetyStatus phải giữ not-reviewed
    const unsafeHtml = v22Html.replace(
      'return g;',
      'void document.cookie; return g;',
    );
    const pkgUnsafe = htmlEquipmentModuleRegistry.parseHtmlModule(unsafeHtml);
    check(
      '2g. Script có API nhạy cảm giữ safetyStatus = not-reviewed',
      pkgUnsafe.asset.validation.safetyStatus === 'not-reviewed',
      pkgUnsafe.asset.validation.safetyStatus,
    );
  } finally {
    shims.restore();
  }
}

function testInteractiveMeshCollectionAndPicking(): void {
  console.log('3. Bộ lọc raycast phẳng & loại trừ hiệu ứng tia sáng/bóng đổ:');
  const root = new THREE.Group();
  const bodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x334455 }),
  );
  bodyMesh.name = 'body';
  root.add(bodyMesh);

  const effectGroup = new THREE.Group();
  effectGroup.name = 'incident_ray';
  const rayMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.4),
    new THREE.MeshBasicMaterial({ color: 0xff0000 }),
  );
  effectGroup.add(rayMesh);
  root.add(effectGroup);

  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x000000 }),
  );
  shadowMesh.name = 'contact_shadow';
  root.add(shadowMesh);

  const spoutMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  spoutMesh.name = 'spout_stream';
  root.add(spoutMesh);

  const collected: THREE.Mesh[] = [];
  collectInteractiveMeshesFromRoot(root, collected);

  check(
    '3a. collectInteractiveMeshesFromRoot chỉ giữ body, bỏ qua incident_ray / contact_shadow / spout_stream',
    collected.length === 1 && collected[0] === bodyMesh,
    `collected=${collected.map((m) => m.name || 'unnamed').join(',')}`,
  );
  check(
    '3b. isNonPickableObjectOrSubtree nhận diện đúng spout_stream & reflected_ray',
    isNonPickableObjectOrSubtree(spoutMesh) &&
      isNonPickableObjectOrSubtree(Object.assign(new THREE.Object3D(), { name: 'reflected_ray' })),
  );
  check(
    '3c. isPreciselyPickableHit chấp nhận bodyMesh và từ chối rayMesh/shadowMesh',
    isPreciselyPickableHit({ distance: 1, point: new THREE.Vector3(), object: bodyMesh } as THREE.Intersection) &&
      !isPreciselyPickableHit({ distance: 1, point: new THREE.Vector3(), object: rayMesh } as THREE.Intersection) &&
      !isPreciselyPickableHit({ distance: 1, point: new THREE.Vector3(), object: shadowMesh } as THREE.Intersection),
  );

  OpenLabAssetLoader.disposeObject3D(root);
}

function testStorageAndServerGuard(): void {
  console.log('4. Phân biệt IndexedDB vs ổ cứng cục bộ & kiểm tra guard /api/equipment/ai-design:');
  const status = localDiskLibraryEngine.getStatus();
  check(
    '4a. Trạng thái mặc định phân biệt rõ storageMode = indexeddb-only',
    status.storageMode === 'indexeddb-only' &&
      status.isPhysicalFolderConnected === false &&
      status.isLocalDirectoryWritePermitted === false,
    JSON.stringify(status),
  );

  const serverSource = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf-8');
  check(
    '4b. server.ts có route /api/equipment/ai-design kiểm tra GEMINI_API_KEY và trả MISSING_GEMINI_API_KEY khi thiếu key',
    serverSource.includes("'/api/equipment/ai-design'") &&
      serverSource.includes('MISSING_GEMINI_API_KEY') &&
      serverSource.includes('process.env.GEMINI_API_KEY'),
  );
}

function main(): void {
  testSharedCacheProtection();
  testHtmlModuleCompatibilityAndValidationHonesty();
  testInteractiveMeshCollectionAndPicking();
  testStorageAndServerGuard();

  console.log(`\ntoi-uu-hieu-nang-va-giai-phong-gpu: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    process.exitCode = 1;
  }
}

main();
