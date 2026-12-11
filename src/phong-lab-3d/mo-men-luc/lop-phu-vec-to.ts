import * as THREE from 'three';
import {
  ASSUMED_DEFAULTS,
  BEAM_HOLES,
  MODEL_DIMENSIONS,
  MomentWeightPlacement,
  SystemPhysicsSummary,
  VisualLayers,
} from './dac-ta';

const HOLE_LOOKUP = new Map(BEAM_HOLES.map((h) => [h.id, h]));

export interface VectorOverlayPool {
  root: THREE.Group;
  update: (
    weights: MomentWeightPlacement[],
    summary: SystemPhysicsSummary,
    layers: VisualLayers,
    beamAngleRad: number,
    gravityMps2?: number,
  ) => void;
}

/**
 * Pre-allocated pool of 3D Force Arrows, Lever Arm segments, Lines of Action,
 * Right-Angle symbols, and Curved Torque Arrows around O in stand-local model space.
 * Zero geometry/material allocation and zero redundant GPU uploads during per-frame updates.
 */
export function createVectorOverlayPool(): VectorOverlayPool {
  const root = new THREE.Group();
  root.name = 'PhysicsVectorOverlays3D';

  const forceMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    depthTest: false,
    transparent: true,
    opacity: 0.92,
  });
  const leverArmMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    depthTest: false,
    transparent: true,
    opacity: 0.95,
  });
  const actionLineMat = new THREE.LineDashedMaterial({
    color: 0x94a3b8,
    dashSize: 0.015,
    gapSize: 0.01,
    depthTest: false,
    transparent: true,
    opacity: 0.75,
  });
  const ccwTorqueMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    depthTest: false,
    transparent: true,
    opacity: 0.92,
  });
  const cwTorqueMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    depthTest: false,
    transparent: true,
    opacity: 0.92,
  });

  const shaftGeo = new THREE.CylinderGeometry(0.0032, 0.0032, 1, 16);
  shaftGeo.translate(0, -0.5, 0);

  const headGeo = new THREE.ConeGeometry(0.0095, 0.024, 18);
  headGeo.rotateX(Math.PI);
  headGeo.translate(0, -0.012, 0);

  const forceArrows: Array<{
    group: THREE.Group;
    shaft: THREE.Mesh;
    head: THREE.Mesh;
  }> = [];

  for (let i = 0; i < 6; i++) {
    const group = new THREE.Group();
    group.renderOrder = 30;
    const shaft = new THREE.Mesh(shaftGeo, forceMat);
    const head = new THREE.Mesh(headGeo, forceMat);
    group.add(shaft, head);
    group.visible = false;
    root.add(group);
    forceArrows.push({ group, shaft, head });
  }

  const leverItems: Array<{
    group: THREE.Group;
    horizBar: THREE.Mesh;
    leftTick: THREE.Mesh;
    rightTick: THREE.Mesh;
    rightAngleSquare: THREE.Line;
    actionLine: THREE.Line;
    actionPositions: Float32Array;
    lastX: number;
    lastTopY: number;
    lastBotY: number;
    lastZ: number;
  }> = [];

  const horizBarGeo = new THREE.BoxGeometry(1, 0.0045, 0.0045);
  const endTickGeo = new THREE.BoxGeometry(0.004, 0.018, 0.004);
  const sqSize = 0.014;
  const sqPoints = [
    new THREE.Vector3(-sqSize, 0, 0),
    new THREE.Vector3(-sqSize, sqSize, 0),
    new THREE.Vector3(0, sqSize, 0),
  ];
  const sqGeo = new THREE.BufferGeometry().setFromPoints(sqPoints);
  const sqLineMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    depthTest: false,
  });

  for (let i = 0; i < 6; i++) {
    const group = new THREE.Group();
    group.renderOrder = 28;

    const horizBar = new THREE.Mesh(horizBarGeo, leverArmMat);
    const leftTick = new THREE.Mesh(endTickGeo, leverArmMat);
    const rightTick = new THREE.Mesh(endTickGeo, leverArmMat);
    const rightAngleSquare = new THREE.Line(sqGeo, sqLineMat);

    const actionPositions = new Float32Array(6);
    const actionGeo = new THREE.BufferGeometry();
    actionGeo.setAttribute('position', new THREE.BufferAttribute(actionPositions, 3));
    const actionLine = new THREE.Line(actionGeo, actionLineMat);

    group.add(horizBar, leftTick, rightTick, rightAngleSquare, actionLine);
    group.visible = false;
    root.add(group);

    leverItems.push({
      group,
      horizBar,
      leftTick,
      rightTick,
      rightAngleSquare,
      actionLine,
      actionPositions,
      lastX: NaN,
      lastTopY: NaN,
      lastBotY: NaN,
      lastZ: NaN,
    });
  }

  const arcRadius = 0.088;
  const arcSpan = Math.PI * 1.15;

  const ccwGroup = new THREE.Group();
  ccwGroup.position.set(0, MODEL_DIMENSIONS.pivotHeightY, 0.035);
  ccwGroup.renderOrder = 32;
  const ccwTorusGeo = new THREE.TorusGeometry(arcRadius, 0.0036, 14, 42, arcSpan);
  const ccwTorus = new THREE.Mesh(ccwTorusGeo, ccwTorqueMat);
  ccwTorus.rotation.z = -Math.PI * 0.08;
  const ccwConeGeo = new THREE.ConeGeometry(0.011, 0.025, 18);
  const ccwCone = new THREE.Mesh(ccwConeGeo, ccwTorqueMat);
  const endAngleCCW = -Math.PI * 0.08 + arcSpan;
  ccwCone.position.set(
    Math.cos(endAngleCCW) * arcRadius,
    Math.sin(endAngleCCW) * arcRadius,
    0,
  );
  ccwCone.rotation.z = endAngleCCW;
  ccwGroup.add(ccwTorus, ccwCone);
  ccwGroup.visible = false;
  root.add(ccwGroup);

  const cwGroup = new THREE.Group();
  cwGroup.position.set(0, MODEL_DIMENSIONS.pivotHeightY, 0.035);
  cwGroup.renderOrder = 32;
  const cwTorus = new THREE.Mesh(ccwTorusGeo, cwTorqueMat);
  cwTorus.scale.x = -1;
  cwTorus.rotation.z = Math.PI * 0.08;
  const cwCone = new THREE.Mesh(ccwConeGeo, cwTorqueMat);
  const endAngleCW = Math.PI - (-Math.PI * 0.08 + arcSpan);
  cwCone.position.set(
    Math.cos(endAngleCW) * arcRadius,
    Math.sin(endAngleCW) * arcRadius,
    0,
  );
  cwCone.rotation.z = endAngleCW - Math.PI;
  cwGroup.add(cwTorus, cwCone);
  cwGroup.visible = false;
  root.add(cwGroup);

  const pivotY = MODEL_DIMENSIONS.pivotHeightY;

  function update(
    weights: MomentWeightPlacement[],
    summary: SystemPhysicsSummary,
    layers: VisualLayers,
    beamAngleRad: number,
    gravityMps2: number = ASSUMED_DEFAULTS.gravityMps2,
  ) {
    const cosA = Math.cos(beamAngleRad);
    const sinA = Math.sin(beamAngleRad);
    const overlayZ = 0.032;

    for (let i = 0; i < 6; i++) {
      const w = weights[i];
      const fArrow = forceArrows[i];
      const lItem = leverItems[i];

      if (!w || !w.isAttached || !w.holeId) {
        fArrow.group.visible = false;
        lItem.group.visible = false;
        continue;
      }

      const hole = HOLE_LOOKUP.get(w.holeId);
      if (!hole) {
        fArrow.group.visible = false;
        lItem.group.visible = false;
        continue;
      }

      const localX = hole.xModel;
      const localY = hole.index === 0 ? 0 : -0.004;
      const holeRelX = localX * cosA - localY * sinA;
      const holeWorldY = pivotY + localX * sinA + localY * cosA;
      const weightCenterY = holeWorldY - 0.052 - w.stackIndex * 0.078;

      if (layers.showForceVectors) {
        fArrow.group.visible = true;
        fArrow.group.position.set(holeRelX, weightCenterY, overlayZ);
        const forceN = w.massKg * gravityMps2;
        const arrowLen = THREE.MathUtils.clamp(0.06 + forceN * 0.055, 0.07, 0.22);
        fArrow.shaft.scale.set(1, arrowLen, 1);
        fArrow.head.position.set(0, -arrowLen, 0);
      } else {
        fArrow.group.visible = false;
      }

      if (layers.showLeverArms && w.stackIndex === 0) {
        lItem.group.visible = true;
        const absD = Math.abs(holeRelX);

        if (absD > 0.002) {
          lItem.horizBar.visible = true;
          lItem.horizBar.position.set(holeRelX / 2, pivotY, overlayZ);
          lItem.horizBar.scale.set(absD, 1, 1);

          lItem.leftTick.visible = true;
          lItem.leftTick.position.set(0, pivotY, overlayZ);

          lItem.rightTick.visible = true;
          lItem.rightTick.position.set(holeRelX, pivotY, overlayZ);

          lItem.rightAngleSquare.visible = true;
          lItem.rightAngleSquare.position.set(holeRelX, pivotY, overlayZ);
          lItem.rightAngleSquare.scale.set(
            holeRelX > 0 ? -1 : 1,
            holeWorldY <= pivotY ? -1 : 1,
            1,
          );
        } else {
          lItem.horizBar.visible = false;
          lItem.leftTick.visible = false;
          lItem.rightTick.visible = false;
          lItem.rightAngleSquare.visible = false;
        }

        const topY = Math.max(pivotY + 0.04, holeWorldY + 0.03);
        const botY = weightCenterY - 0.06;
        if (
          Math.abs(lItem.lastX - holeRelX) > 1e-4 ||
          Math.abs(lItem.lastTopY - topY) > 1e-4 ||
          Math.abs(lItem.lastBotY - botY) > 1e-4 ||
          Math.abs(lItem.lastZ - overlayZ) > 1e-4
        ) {
          lItem.lastX = holeRelX;
          lItem.lastTopY = topY;
          lItem.lastBotY = botY;
          lItem.lastZ = overlayZ;

          lItem.actionPositions[0] = holeRelX;
          lItem.actionPositions[1] = topY;
          lItem.actionPositions[2] = overlayZ;
          lItem.actionPositions[3] = holeRelX;
          lItem.actionPositions[4] = botY;
          lItem.actionPositions[5] = overlayZ;
          lItem.actionLine.geometry.attributes.position.needsUpdate = true;
          lItem.actionLine.computeLineDistances();
        }
      } else {
        lItem.group.visible = false;
      }
    }

    if (layers.showTorqueArcs && !summary.isBalanced) {
      const scale = THREE.MathUtils.clamp(
        0.82 + Math.abs(summary.netTorqueNm) * 0.45,
        0.85,
        1.25,
      );
      if (summary.overallDirection === 'CCW') {
        ccwGroup.visible = true;
        ccwGroup.position.set(0, pivotY, 0.035);
        ccwGroup.scale.setScalar(scale);
        cwGroup.visible = false;
      } else if (summary.overallDirection === 'CW') {
        cwGroup.visible = true;
        cwGroup.position.set(0, pivotY, 0.035);
        cwGroup.scale.setScalar(scale);
        ccwGroup.visible = false;
      } else {
        ccwGroup.visible = false;
        cwGroup.visible = false;
      }
    } else {
      ccwGroup.visible = false;
      cwGroup.visible = false;
    }
  }

  return { root, update };
}
