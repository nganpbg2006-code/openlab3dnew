import * as THREE from 'three';
import { createWoodTextures } from './van';

export interface WoodBlockRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  contactShadow: THREE.Mesh;
  setTiltAngle: (angleRad: number) => void;
}

/**
 * Applies clean box-projected UVs so wood grain runs naturally along the 12 cm X-axis
 * and shows cross-section grain on the 6 × 3 cm end faces.
 */
function applyBoxPlanarUVs(geometry: THREE.BufferGeometry): void {
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const uv = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    let u = 0;
    let v = 0;
    if (nx >= ny && nx >= nz) {
      // End grain faces (6 × 3 cm)
      u = (z + 3) / 6;
      v = (y + 1.5) / 3;
    } else if (ny >= nx && ny >= nz) {
      // Top/bottom faces (12 × 6 cm)
      u = (x + 6) / 12;
      v = (z + 3) / 6;
    } else {
      // Side faces (12 × 3 cm)
      u = (x + 6) / 12;
      v = (y + 1.5) / 3;
    }
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function createWoodBlock(
  maxAnisotropy: number,
  shadowTexture: THREE.Texture
): WoodBlockRig {
  const root = new THREE.Group();
  root.name = 'WoodBlockRoot';

  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'WoodBlockPivot';
  root.add(bodyPivot);

  // Target exact outer dimensions: 12 cm (X) × 3 cm (Y) × 6 cm (Z)
  const LENGTH = 12.0;
  const HEIGHT = 3.0;
  const WIDTH = 6.0;
  const bevel = 0.11;

  // Extrude 6 × 3 cross-section along Z, then rotate Y +90° so length aligns along X
  const innerW = WIDTH - bevel * 2;
  const innerH = HEIGHT - bevel * 2;
  const innerD = LENGTH - bevel * 2;

  const shape = new THREE.Shape();
  shape.moveTo(-innerW / 2, -innerH / 2);
  shape.lineTo(innerW / 2, -innerH / 2);
  shape.lineTo(innerW / 2, innerH / 2);
  shape.lineTo(-innerW / 2, innerH / 2);
  shape.closePath();

  const blockGeo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 6,
  });

  // Rotate so length = X (12 cm), height = Y (3 cm), width = Z (6 cm)
  blockGeo.rotateY(Math.PI / 2);
  blockGeo.center();

  // Enforce exact bounding box = 12.0 × 3.0 × 6.0 cm
  blockGeo.computeBoundingBox();
  const size = new THREE.Vector3();
  blockGeo.boundingBox!.getSize(size);
  blockGeo.scale(LENGTH / size.x, HEIGHT / size.y, WIDTH / size.z);
  blockGeo.computeVertexNormals();
  applyBoxPlanarUVs(blockGeo);

  const { map, roughnessMap, normalMap } = createWoodTextures(maxAnisotropy);

  const woodMaterial = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.62,
    metalness: 0.02,
    envMapIntensity: 0.65,
  });

  const blockMesh = new THREE.Mesh(blockGeo, woodMaterial);
  blockMesh.castShadow = true;
  blockMesh.receiveShadow = true;
  bodyPivot.add(blockMesh);

  // --- Brass Eyelet Hook Assembly centered on front 6 × 3 cm face (x = +6.0) ---
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a838,
    metalness: 0.94,
    roughness: 0.18,
    envMapIntensity: 1.25,
  });

  const hookGroup = new THREE.Group();
  hookGroup.name = 'BrassEyeletHook';
  hookGroup.position.set(LENGTH / 2, 0, 0);

  const collarGeo = new THREE.CylinderGeometry(0.4, 0.44, 0.09, 28);
  collarGeo.rotateZ(-Math.PI / 2);
  const collarMesh = new THREE.Mesh(collarGeo, brassMat);
  collarMesh.position.x = 0.045;
  collarMesh.castShadow = true;
  hookGroup.add(collarMesh);

  const stemGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.36, 20);
  stemGeo.rotateZ(-Math.PI / 2);
  const stemMesh = new THREE.Mesh(stemGeo, brassMat);
  stemMesh.position.x = 0.24;
  stemMesh.castShadow = true;
  hookGroup.add(stemMesh);

  const ringGeo = new THREE.TorusGeometry(0.42, 0.095, 20, 40);
  const ringMesh = new THREE.Mesh(ringGeo, brassMat);
  ringMesh.position.x = 0.78;
  ringMesh.castShadow = true;
  hookGroup.add(ringMesh);

  bodyPivot.add(hookGroup);

  // Soft contact shadow directly underneath on y = 0.015
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 8.2),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  const setTiltAngle = (angleRad: number) => {
    bodyPivot.rotation.x = angleRad;
    const halfY =
      0.5 *
      (HEIGHT * Math.abs(Math.cos(angleRad)) +
        WIDTH * Math.abs(Math.sin(angleRad)));
    bodyPivot.position.y = halfY;

    const projWidth =
      WIDTH * Math.abs(Math.cos(angleRad)) +
      HEIGHT * Math.abs(Math.sin(angleRad));
    contactShadow.scale.set(1, projWidth / WIDTH, 1);
  };

  setTiltAngle(0);

  return {
    root,
    bodyPivot,
    contactShadow,
    setTiltAngle,
  };
}
