import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ProceduralTexturePack } from './van';

export interface SceneEnvironmentHandles {
  envTexture: THREE.Texture;
  groundGroup: THREE.Group;
  dispose: () => void;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function setupStudioEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
  yardWidth: number,
  yardDepth: number
): SceneEnvironmentHandles {
  const studioBgColor = new THREE.Color('#0B1120');
  scene.background = studioBgColor;
  scene.fog = new THREE.Fog(studioBgColor, 46, 128);

  // Procedural Studio Environment Map for authentic PBR metallic reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  pmremGenerator.dispose();

  // Balanced 3-point warm/cool dark-studio lighting rig so dark clinker, steel, and fire all read crisply
  const hemiLight = new THREE.HemisphereLight('#CBD5E1', '#1E293B', 0.95);
  hemiLight.position.set(0, 36, 0);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFF1D6', 1.85);
  keyLight.position.set(22, 34, 24);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 96;
    const d = Math.max(yardWidth, yardDepth) * 0.65;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.03;
  }
  scene.add(keyLight);

  // Crisp cool rim backlight to outline industrial steel silhouettes clearly against dark background
  const rimLight = new THREE.DirectionalLight('#7DD3FC', 0.95);
  rimLight.position.set(-24, 20, -24);
  scene.add(rimLight);

  // Soft front fill light so dark coal & clinker details remain easy to see
  const frontFill = new THREE.DirectionalLight('#E2E8F0', 0.5);
  frontFill.position.set(0, 12, 28);
  scene.add(frontFill);

  const groundGroup = new THREE.Group();

  // Seamless dark horizon floor plane blending into studio fog
  const outerGroundGeo = new THREE.CircleGeometry(145, 48);
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: '#0D1424',
    roughness: 0.94,
    metalness: 0.04,
  });
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.position.y = -0.05;
  outerGround.receiveShadow = !isSoftwareGl;
  groundGroup.add(outerGround);

  // Main dark concrete industrial stage pad
  const padGeo = new THREE.BoxGeometry(yardWidth, 0.14, yardDepth);
  const padMat = new THREE.MeshStandardMaterial({
    map: textures.concreteFloor,
    roughness: 0.84,
    metalness: 0.08,
  });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = -0.07;
  pad.receiveShadow = !isSoftwareGl;
  groundGroup.add(pad);

  // Subtle dark slate stage perimeter trim
  const curbMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.72,
    metalness: 0.25,
  });
  const halfW = yardWidth / 2;
  const halfD = yardDepth / 2;
  const curbConfigs: Array<[number, number, number, number, number]> = [
    [yardWidth + 0.3, 0.2, 0.26, 0, halfD + 0.13],
    [yardWidth + 0.3, 0.2, 0.26, 0, -halfD - 0.13],
    [0.26, 0.2, yardDepth, halfW + 0.13, 0],
    [0.26, 0.2, yardDepth, -halfW - 0.13, 0],
  ];
  curbConfigs.forEach(([w, h, d, x, z]) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), curbMat);
    curb.position.set(x, 0.04, z);
    curb.receiveShadow = !isSoftwareGl;
    groundGroup.add(curb);
  });

  // Subtle amber safety line along front edge of factory stage
  const stripeGeo = new THREE.PlaneGeometry(yardWidth - 2.4, 0.14);
  stripeGeo.rotateX(-Math.PI / 2);
  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#D97706',
    roughness: 0.55,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const frontStripe = new THREE.Mesh(stripeGeo, stripeMat);
  frontStripe.position.set(0, 0.015, halfD - 1.1);
  groundGroup.add(frontStripe);

  scene.add(groundGroup);

  return {
    envTexture,
    groundGroup,
    dispose: () => {
      envTexture.dispose();
      groundGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
    },
  };
}
