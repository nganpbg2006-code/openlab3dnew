import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  drawReactivityBoardCanvas,
  hitTestBoardUV,
  type BoardHitRegion,
  type BoardRenderState,
} from './van-day-hoat-dong';

/**
 * Vị trí treo Bảng Dãy Hoạt Động Hóa Học 3D trên tường sau (room_wall_back, mặt trong Z = -3.75 m),
 * nằm bên TRÁI bảng đen tương tác (bảng đen chiếm X ∈ [-2.40, +2.40], tâm Y = 2.00 m).
 * Kích thước chuẩn tỉ lệ 2:1 (3.60 m × 1.80 m) -> chiếm X ∈ [-6.42, -2.82],
 * cách mép trái bảng đen 0.42 m và cách góc tường trái (-6.95) 0.53 m, ngang tầm với bảng đen.
 */
export const REACTIVITY_BOARD_W = 3.6;
export const REACTIVITY_BOARD_H = 1.8;
export const REACTIVITY_WALL_POS_X = -4.62;
export const REACTIVITY_WALL_POS_Y = 2.0;
export const REACTIVITY_WALL_POS_Z = -3.75 + 0.08; // -3.67 m trên tường sau, hướng mặt ra +Z

export interface ReactivityWallHandle {
  group: THREE.Group;
  boardFaceMesh: THREE.Mesh;
  boardInteractiveMeshes: THREE.Object3D[];
  getState: () => BoardRenderState;
  setState: (patch: Partial<BoardRenderState>) => boolean;
  hitTestUV: (uv: THREE.Vector2) => BoardHitRegion | null;
  getBoardWorldCenter: (out: THREE.Vector3) => void;
  dispose: () => void;
}

export function buildReactivityWall3D(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  onTextureUpdated?: () => void,
): ReactivityWallHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  let disposed = false;
  let state: BoardRenderState = {
    hoveredElementId: null,
    selectedElementId: null,
    hoveredGroupId: null,
    activeGroupId: null,
  };

  const boardCanvas = document.createElement('canvas');
  drawReactivityBoardCanvas(boardCanvas, state);
  const boardTexture = track(new THREE.CanvasTexture(boardCanvas));
  boardTexture.colorSpace = THREE.SRGBColorSpace;
  boardTexture.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
  boardTexture.minFilter = THREE.LinearMipmapLinearFilter;
  boardTexture.magFilter = THREE.LinearFilter;

  const rootGroup = new THREE.Group();
  rootGroup.name = 'reactivity_series_back_wall_group';
  rootGroup.position.set(
    REACTIVITY_WALL_POS_X,
    REACTIVITY_WALL_POS_Y,
    REACTIVITY_WALL_POS_Z,
  );

  const W = REACTIVITY_BOARD_W;
  const H = REACTIVITY_BOARD_H;

  // 1. Dark glass backing panel (#111827) with subtle bevel
  const backingGeo = track(
    new RoundedBoxGeometry(W + 0.08, H + 0.08, 0.028, 4, 0.035),
  );
  const backingMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      roughness: 0.25,
      metalness: 0.15,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
    }),
  );
  const backingMesh = new THREE.Mesh(backingGeo, backingMat);
  backingMesh.name = 'reactivity_board_backing';
  backingMesh.castShadow = !isSoftwareGl;
  backingMesh.receiveShadow = true;
  backingMesh.userData = { isReactivityBoard: true };
  rootGroup.add(backingMesh);

  // 2. Thin brushed aluminum rounded outer frame
  const outerFrameShape = new THREE.Shape();
  const fw = W + 0.12;
  const fh = H + 0.12;
  const fr = 0.05;
  outerFrameShape.moveTo(-fw / 2 + fr, -fh / 2);
  outerFrameShape.lineTo(fw / 2 - fr, -fh / 2);
  outerFrameShape.quadraticCurveTo(fw / 2, -fh / 2, fw / 2, -fh / 2 + fr);
  outerFrameShape.lineTo(fw / 2, fh / 2 - fr);
  outerFrameShape.quadraticCurveTo(fw / 2, fh / 2, fw / 2 - fr, fh / 2);
  outerFrameShape.lineTo(-fw / 2 + fr, fh / 2);
  outerFrameShape.quadraticCurveTo(-fw / 2, fh / 2, -fw / 2, fh / 2 - fr);
  outerFrameShape.lineTo(-fw / 2, -fh / 2 + fr);
  outerFrameShape.quadraticCurveTo(-fw / 2, -fh / 2, -fw / 2 + fr, -fh / 2);

  const holePath = new THREE.Path();
  const hw = W + 0.02;
  const hh = H + 0.02;
  const hr = 0.025;
  holePath.moveTo(-hw / 2 + hr, -hh / 2);
  holePath.lineTo(hw / 2 - hr, -hh / 2);
  holePath.quadraticCurveTo(hw / 2, -hh / 2, hw / 2, -hh / 2 + hr);
  holePath.lineTo(hw / 2, hh / 2 - hr);
  holePath.quadraticCurveTo(hw / 2, hh / 2, hw / 2 - hr, hh / 2);
  holePath.lineTo(-hw / 2 + hr, hh / 2);
  holePath.quadraticCurveTo(-hw / 2, hh / 2, -hw / 2, hh / 2 - hr);
  holePath.lineTo(-hw / 2, -hh / 2 + hr);
  holePath.quadraticCurveTo(-hw / 2, -hh / 2, -hw / 2 + hr, -hh / 2);
  outerFrameShape.holes.push(holePath);

  const frameGeo = track(
    new THREE.ExtrudeGeometry(outerFrameShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  frameGeo.translate(0, 0, -0.015);
  const frameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.9,
      roughness: 0.22,
    }),
  );
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.name = 'reactivity_board_frame';
  frameMesh.castShadow = !isSoftwareGl;
  frameMesh.userData = { isReactivityBoard: true };
  rootGroup.add(frameMesh);

  // 3. 4 brushed stainless steel wall standoffs reaching flush to Z = -3.75
  const standoffGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 0.072, 18));
  standoffGeo.rotateX(Math.PI / 2);
  const standoffOffsets: Array<[number, number]> = [
    [-W * 0.44, H * 0.42],
    [W * 0.44, H * 0.42],
    [-W * 0.44, -H * 0.42],
    [W * 0.44, -H * 0.42],
  ];
  standoffOffsets.forEach(([sx, sy]) => {
    const standoff = new THREE.Mesh(standoffGeo, frameMat);
    standoff.position.set(sx, sy, -0.045);
    rootGroup.add(standoff);
  });

  // 4. Overhead gallery LED fixture bar above the board
  const fixtureBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.72,
      roughness: 0.34,
    }),
  );
  const fixtureBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(W - 0.32, 0.036, 0.08)),
    fixtureBodyMat,
  );
  fixtureBar.position.set(0, H / 2 + 0.13, 0.05);
  rootGroup.add(fixtureBar);

  const diffuserMat = track(new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
  const diffuserStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(W - 0.44, 0.012, 0.042)),
    diffuserMat,
  );
  diffuserStrip.position.set(0, H / 2 + 0.11, 0.055);
  rootGroup.add(diffuserStrip);

  if (!isSoftwareGl) {
    const galleryLight = new THREE.PointLight(0xf8fafc, 1.5, 4.8, 1.5);
    galleryLight.position.set(0, H / 2 + 0.05, 1.15);
    rootGroup.add(galleryLight);
  }

  // 5. Crisp CanvasTexture Face Plane
  const faceGeo = track(new THREE.PlaneGeometry(W, H));
  const faceMat = track(
    new THREE.MeshStandardMaterial({
      map: boardTexture,
      roughness: 0.34,
      metalness: 0.03,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: boardTexture,
      emissiveIntensity: isSoftwareGl ? 0.1 : 0.08,
    }),
  );
  const boardFaceMesh = new THREE.Mesh(faceGeo, faceMat);
  boardFaceMesh.name = 'reactivity_board_face';
  boardFaceMesh.position.z = 0.016;
  boardFaceMesh.userData = { isReactivityBoard: true };
  rootGroup.add(boardFaceMesh);

  // 6. Subtle glass protective sheen overlay (non-raycasted)
  const glassPaneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.12,
      roughness: 0.1,
      envMapIntensity: 0.45,
      transparent: true,
      opacity: isSoftwareGl ? 0.005 : 0.008,
      depthWrite: false,
    }),
  );
  const frontGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(W, H)), glassPaneMat);
  frontGlass.position.z = 0.022;
  frontGlass.renderOrder = 2;
  frontGlass.raycast = () => {};
  rootGroup.add(frontGlass);

  // Re-draw crisp typography once webfonts finish loading
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    Promise.all([
      document.fonts.ready,
      document.fonts.load('800 58px "Plus Jakarta Sans"').catch(() => []),
      document.fonts.load('700 24px "JetBrains Mono"').catch(() => []),
    ]).then(() => {
      if (disposed) return;
      drawReactivityBoardCanvas(boardCanvas, state);
      boardTexture.needsUpdate = true;
      onTextureUpdated?.();
    });
  }

  const boardInteractiveMeshes: THREE.Object3D[] = [
    boardFaceMesh,
    backingMesh,
    frameMesh,
  ];

  return {
    group: rootGroup,
    boardFaceMesh,
    boardInteractiveMeshes,
    getState(): BoardRenderState {
      return state;
    },
    setState(patch: Partial<BoardRenderState>): boolean {
      const next: BoardRenderState = { ...state, ...patch };
      if (
        next.hoveredElementId === state.hoveredElementId &&
        next.selectedElementId === state.selectedElementId &&
        next.hoveredGroupId === state.hoveredGroupId &&
        next.activeGroupId === state.activeGroupId
      ) {
        return false;
      }
      state = next;
      drawReactivityBoardCanvas(boardCanvas, state);
      boardTexture.needsUpdate = true;
      onTextureUpdated?.();
      return true;
    },
    hitTestUV(uv: THREE.Vector2): BoardHitRegion | null {
      return hitTestBoardUV(uv.x, uv.y);
    },
    getBoardWorldCenter(out: THREE.Vector3): void {
      out.set(REACTIVITY_WALL_POS_X, REACTIVITY_WALL_POS_Y, REACTIVITY_WALL_POS_Z);
    },
    dispose(): void {
      disposed = true;
      disposables.forEach((d) => d.dispose());
    },
  };
}
