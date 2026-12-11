import * as THREE from 'three';
import {
  BOARD_CANVAS_HEIGHT,
  BOARD_CANVAS_WIDTH,
  FIVE_KINGDOM_NODES,
  KINGDOM_PALETTES,
  type OrganismNode,
} from './du-lieu-nam-gioi';
import {
  createFiveKingdomsBoardTexture,
  drawFiveKingdomsBoardCanvas,
} from './van-nam-gioi';

/**
 * Left-wall mounting constants for OpenLab 3D room (14m x 10m x 4.2m):
 * Inner face of room_wall_left is at X = -6.95 m.
 * Board size matches right-wall PeriodicTableWall3D / CodonWall3D height (~2.70 m)
 * with exact 16:10 proportions (4.32 m x 2.70 m).
 * Rear standoff caps sit at local z = -0.09 -> mounted flush at X = -6.95 + 0.09 = -6.86.
 */
export const FIVE_KINGDOMS_BOARD_W = 5.7;
export const FIVE_KINGDOMS_BOARD_H = 3.5625;
export const FIVE_KINGDOMS_WALL_POS_X = -6.95 + 0.09; // -6.86 m flush on left wall
export const FIVE_KINGDOMS_WALL_POS_Y = 2.16;
export const FIVE_KINGDOMS_WALL_POS_Z = 0.65;

export interface FiveKingdomsNodeUserData {
  isFiveKingdomsNode: true;
  nodeId: string;
}

export interface FiveKingdomsWallHandle {
  group: THREE.Group;
  nodeMeshes: THREE.Mesh[];
  boardInteractiveMeshes: THREE.Object3D[];
  setHoveredMesh: (mesh: THREE.Mesh | null) => string | null;
  getHoveredNodeId: () => string | null;
  setSelectedNodeId: (nodeId: string | null) => void;
  stepAnimation: (dt: number) => boolean;
  getNodeWorldCenter: (nodeId: string, out: THREE.Vector3) => boolean;
  getBoardWorldCenter: (out: THREE.Vector3) => void;
  dispose: () => void;
}

interface NodeVisualRig {
  node: OrganismNode;
  hitboxMesh: THREE.Mesh;
  outlineGroup: THREE.Group;
  outlineMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
  currentVis: number;
  targetVis: number;
}

function createRoundedOutlineGeometry(
  w: number,
  h: number,
  r: number,
  thickness: number,
): THREE.ShapeGeometry {
  const outer = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  outer.moveTo(-hw + rad, -hh);
  outer.lineTo(hw - rad, -hh);
  outer.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  outer.lineTo(hw, hh - rad);
  outer.quadraticCurveTo(hw, hh, hw - rad, hh);
  outer.lineTo(-hw + rad, hh);
  outer.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  outer.lineTo(-hw, -hh + rad);
  outer.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);

  const hole = new THREE.Path();
  const ihw = Math.max(0.01, hw - thickness);
  const ihh = Math.max(0.01, hh - thickness);
  const irad = Math.max(0.005, rad - thickness * 0.6);
  hole.moveTo(-ihw + irad, -ihh);
  hole.lineTo(ihw - irad, -ihh);
  hole.quadraticCurveTo(ihw, -ihh, ihw, -ihh + irad);
  hole.lineTo(ihw, ihh - irad);
  hole.quadraticCurveTo(ihw, ihh, ihw - irad, ihh);
  hole.lineTo(-ihw + irad, ihh);
  hole.quadraticCurveTo(-ihw, ihh, -ihw, ihh - irad);
  hole.lineTo(-ihw, -ihh + irad);
  hole.quadraticCurveTo(-ihw, -ihh, -ihw + irad, -ihh);
  outer.holes.push(hole);

  return new THREE.ShapeGeometry(outer);
}

export function buildFiveKingdomsWall3D(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  onTextureUpdated?: () => void,
): FiveKingdomsWallHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  let disposed = false;
  const {
    texture: boardTex,
    canvas: boardCanvas,
    scale: canvasScale,
  } = createFiveKingdomsBoardTexture(maxAnisotropy, isSoftwareGl);
  track(boardTex);

  const rootGroup = new THREE.Group();
  rootGroup.name = 'five_kingdoms_left_wall_group';
  rootGroup.position.set(
    FIVE_KINGDOMS_WALL_POS_X,
    FIVE_KINGDOMS_WALL_POS_Y,
    FIVE_KINGDOMS_WALL_POS_Z,
  );
  // Left wall inward normal is +X, local +X maps cleanly to world -Z (left-to-right when viewed from lab center)
  rootGroup.rotation.y = Math.PI / 2;

  const width = FIVE_KINGDOMS_BOARD_W;
  const height = FIVE_KINGDOMS_BOARD_H;

  // Materials matching bangsinhvat wall-mounted aluminum & optical glass craft
  const brushedAluminumMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd4dde8,
      metalness: 0.9,
      roughness: 0.24,
      clearcoat: 0.25,
    }),
  );
  const darkAnodizedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.72,
      roughness: 0.34,
    }),
  );
  const glassPaneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.12,
      roughness: 0.1,
      envMapIntensity: 0.45,
      transparent: true,
      opacity: isSoftwareGl ? 0.006 : 0.01,
      depthWrite: false,
    }),
  );

  // 1. Six Cylindrical Aluminum Standoffs anchoring board cleanly to left wall
  const standoffGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 16));
  const standoffOffsets: Array<[number, number]> = [
    [-width * 0.44, height * 0.43],
    [0, height * 0.43],
    [width * 0.44, height * 0.43],
    [-width * 0.44, -height * 0.43],
    [0, -height * 0.43],
    [width * 0.44, -height * 0.43],
  ];
  for (const [sx, sy] of standoffOffsets) {
    const standoff = new THREE.Mesh(standoffGeo, brushedAluminumMat);
    standoff.rotation.x = Math.PI / 2;
    standoff.position.set(sx, sy, -0.05);
    rootGroup.add(standoff);
  }

  // 2. Dark Composite Backing Plate
  const backing = new THREE.Mesh(
    track(new THREE.BoxGeometry(width + 0.015, height + 0.015, 0.022)),
    darkAnodizedMat,
  );
  backing.position.z = -0.015;
  backing.castShadow = !isSoftwareGl;
  backing.receiveShadow = true;
  backing.userData = { isFiveKingdomsBoard: true };
  rootGroup.add(backing);

  // 3. Brushed Aluminum Perimeter Frame Rails
  const frameThickness = 0.036;
  const frameDepth = 0.044;
  const topBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(width + frameThickness * 2, frameThickness, frameDepth)),
    brushedAluminumMat,
  );
  topBar.position.set(0, height / 2 + frameThickness / 2, 0.004);
  topBar.castShadow = !isSoftwareGl;
  const bottomBar = topBar.clone();
  bottomBar.position.set(0, -height / 2 - frameThickness / 2, 0.004);

  const leftBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(frameThickness, height, frameDepth)),
    brushedAluminumMat,
  );
  leftBar.position.set(-width / 2 - frameThickness / 2, 0, 0.004);
  leftBar.castShadow = !isSoftwareGl;
  const rightBar = leftBar.clone();
  rightBar.position.set(width / 2 + frameThickness / 2, 0, 0.004);
  rootGroup.add(topBar, bottomBar, leftBar, rightBar);

  // 4. Overhead Gallery LED Light Bar above the Left-Wall Board
  const lightBarBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(width - 0.16, 0.04, 0.09)),
    darkAnodizedMat,
  );
  lightBarBody.position.set(0, height / 2 + 0.14, 0.08);
  rootGroup.add(lightBarBody);

  const lightDiffuserMat = track(new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
  const lightDiffuser = new THREE.Mesh(
    track(new THREE.BoxGeometry(width - 0.28, 0.012, 0.045)),
    lightDiffuserMat,
  );
  lightDiffuser.position.set(0, height / 2 + 0.118, 0.085);
  rootGroup.add(lightDiffuser);

  if (!isSoftwareGl) {
    const galleryLight = new THREE.PointLight(0xf8fafc, 1.85, 5.2, 1.5);
    galleryLight.position.set(0, height / 2 + 0.04, 1.25);
    rootGroup.add(galleryLight);
  }

  // 5. Crisp Printed Diagram Graphic Plane
  const graphicMat = track(
    new THREE.MeshStandardMaterial({
      map: boardTex,
      roughness: 0.54,
      metalness: 0.0,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: boardTex,
      emissiveIntensity: isSoftwareGl ? 0.12 : 0.09,
    }),
  );
  const graphicPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(width, height)),
    graphicMat,
  );
  graphicPlane.position.z = 0.002;
  rootGroup.add(graphicPlane);

  // 6. Front Optical Glass Protective Sheet
  const frontGlass = new THREE.Mesh(
    track(new THREE.PlaneGeometry(width, height)),
    glassPaneMat,
  );
  frontGlass.position.z = 0.014;
  frontGlass.renderOrder = 2;
  rootGroup.add(frontGlass);

  // 7. Interactive Board Background Raycast Plane (uses opacity: 0 instead of visible: false for OpenLab raycaster)
  const invisibleHitMat = track(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const boardBgHitMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(width, height)),
    invisibleHitMat,
  );
  boardBgHitMesh.position.z = 0.016;
  boardBgHitMesh.userData = { isFiveKingdomsBoard: true };
  rootGroup.add(boardBgHitMesh);

  const boardInteractiveMeshes: THREE.Object3D[] = [boardBgHitMesh, backing];
  const nodeMeshes: THREE.Mesh[] = [];
  const nodeRigs = new Map<string, NodeVisualRig>();

  // 8. 33 Interactive Node Hitboxes & Glowing Rounded Outlines
  for (const node of FIVE_KINGDOM_NODES) {
    const palette = KINGDOM_PALETTES[node.kingdom];
    const nw = (node.rect.w / BOARD_CANVAS_WIDTH) * width;
    const nh = (node.rect.h / BOARD_CANVAS_HEIGHT) * height;
    const nx = (node.rect.cx / BOARD_CANVAS_WIDTH - 0.5) * width;
    const ny = (0.5 - node.rect.cy / BOARD_CANVAS_HEIGHT) * height;

    const hitboxMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(nw, nh)),
      invisibleHitMat,
    );
    hitboxMesh.position.set(nx, ny, 0.022);
    hitboxMesh.userData = {
      isFiveKingdomsNode: true,
      nodeId: node.id,
    } satisfies FiveKingdomsNodeUserData;
    rootGroup.add(hitboxMesh);
    nodeMeshes.push(hitboxMesh);

    const outlineGroup = new THREE.Group();
    outlineGroup.position.set(nx, ny, 0.024);
    outlineGroup.visible = false;

    const outlineGeo = track(
      createRoundedOutlineGeometry(nw + 0.026, nh + 0.026, 0.024, 0.012),
    );
    const outlineMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(palette.glow),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
    outlineMesh.renderOrder = 4;
    outlineGroup.add(outlineMesh);

    const fillMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(palette.light),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const fillMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(nw, nh)),
      fillMat,
    );
    fillMesh.renderOrder = 3;
    outlineGroup.add(fillMesh);

    rootGroup.add(outlineGroup);

    nodeRigs.set(node.id, {
      node,
      hitboxMesh,
      outlineGroup,
      outlineMat,
      fillMat,
      currentVis: 0,
      targetVis: 0,
    });
  }

  // Re-draw crisp typography once webfonts finish loading
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    Promise.all([
      document.fonts.ready,
      document.fonts.load('800 32px Inter').catch(() => []),
      document.fonts.load('700 24px "JetBrains Mono"').catch(() => []),
    ]).then(() => {
      if (disposed) return;
      drawFiveKingdomsBoardCanvas(boardCanvas, canvasScale);
      boardTex.needsUpdate = true;
      onTextureUpdated?.();
    });
  }

  let hoveredNodeId: string | null = null;
  let selectedNodeId: string | null = null;

  const recomputeTargets = () => {
    for (const rig of nodeRigs.values()) {
      const isSelected = rig.node.id === selectedNodeId;
      const isHovered = rig.node.id === hoveredNodeId;
      rig.targetVis = isSelected ? 1.0 : isHovered ? 0.85 : 0;
      if (rig.targetVis > 0) {
        rig.outlineGroup.visible = true;
      }
    }
  };

  return {
    group: rootGroup,
    nodeMeshes,
    boardInteractiveMeshes,
    setHoveredMesh(mesh: THREE.Mesh | null): string | null {
      const nextId =
        (mesh?.userData as FiveKingdomsNodeUserData | undefined)?.nodeId ?? null;
      if (nextId === hoveredNodeId) return hoveredNodeId;
      hoveredNodeId = nextId;
      recomputeTargets();
      return hoveredNodeId;
    },
    getHoveredNodeId(): string | null {
      return hoveredNodeId;
    },
    setSelectedNodeId(nodeId: string | null): void {
      if (nodeId && !nodeRigs.has(nodeId)) return;
      if (selectedNodeId === nodeId) return;
      selectedNodeId = nodeId;
      recomputeTargets();
    },
    stepAnimation(dt: number): boolean {
      let moving = false;
      const clampedDt = Math.min(dt, 0.05);
      for (const rig of nodeRigs.values()) {
        const diff = rig.targetVis - rig.currentVis;
        if (Math.abs(diff) > 0.004) {
          rig.currentVis = THREE.MathUtils.damp(
            rig.currentVis,
            rig.targetVis,
            16,
            clampedDt,
          );
          moving = true;
        } else if (rig.currentVis !== rig.targetVis) {
          rig.currentVis = rig.targetVis;
        }

        if (rig.currentVis > 0.004) {
          rig.outlineGroup.visible = true;
          rig.outlineMat.opacity = rig.currentVis;
          rig.fillMat.opacity = rig.currentVis * 0.21;
          rig.outlineGroup.position.z = 0.024 + rig.currentVis * 0.004;
        } else {
          rig.outlineGroup.visible = false;
          rig.outlineMat.opacity = 0;
          rig.fillMat.opacity = 0;
        }
      }
      return moving;
    },
    getNodeWorldCenter(nodeId: string, out: THREE.Vector3): boolean {
      const rig = nodeRigs.get(nodeId);
      if (!rig) return false;
      rootGroup.updateMatrixWorld(true);
      rig.hitboxMesh.getWorldPosition(out);
      return true;
    },
    getBoardWorldCenter(out: THREE.Vector3): void {
      out.set(
        FIVE_KINGDOMS_WALL_POS_X,
        FIVE_KINGDOMS_WALL_POS_Y,
        FIVE_KINGDOMS_WALL_POS_Z,
      );
    },
    dispose(): void {
      disposed = true;
      disposables.forEach((d) => d.dispose());
    },
  };
}
