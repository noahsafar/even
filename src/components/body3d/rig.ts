/**
 * Drives a Mixamo-rigged humanoid (standard mixamorig* skeleton) into a correct
 * BENCH PRESS: supine on a bench, arms inverse-kinematically gripping the bar,
 * knees bent with feet planted. The press is animated by raising/lowering the
 * bar; the arms bend/straighten on their own (true to the lift). Faults are real
 * posture — the bar TILTS when one side leads, and the bar stops short when
 * depth is cut. Verified frame-by-frame in real WebGL before shipping.
 *
 * Bone names are the Mixamo standard; lookups are guarded so a different rig
 * degrades instead of crashing.
 */

import * as THREE from 'three';

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const V = () => new THREE.Vector3();

export interface Rig {
  root: THREE.Object3D;
  bones: Record<string, THREE.Bone>;
  origQ: Record<string, THREE.Quaternion>;
  bind: Record<string, { dir: THREE.Vector3; len: number }>;
  bench: THREE.Mesh;
  bar: THREE.Group;
  glowL: THREE.Mesh;
  glowR: THREE.Mesh;
}

export interface RigPose {
  t: number; // 0..1 animation phase (0/1 = lockout, 0.5 = bar at chest)
  depthFrac: number;
  barTiltDeg: number;
  activationL: number;
  activationR: number;
}

const CLAY = 0xb9c1cd;

function setBind(rig: Rig, b: string, c: string) {
  if (rig.bones[b] && rig.bones[c]) {
    rig.bind[b] = {
      dir: rig.bones[c].position.clone().normalize(),
      len: rig.bones[b].getWorldPosition(V()).distanceTo(rig.bones[c].getWorldPosition(V())),
    };
  }
}

export function setupRig(scene: THREE.Scene, gltfScene: THREE.Object3D, leftHex: number, rightHex: number): Rig {
  const root = gltfScene;
  scene.add(root);
  const bones: Record<string, THREE.Bone> = {};
  const origQ: Record<string, THREE.Quaternion> = {};
  root.traverse((o) => {
    const bone = o as THREE.Bone;
    if (bone.isBone) {
      bones[bone.name] = bone;
      origQ[bone.name] = bone.quaternion.clone();
    }
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) mesh.material = new THREE.MeshStandardMaterial({ color: CLAY, roughness: 0.55, metalness: 0.05 });
  });
  root.updateWorldMatrix(true, true);

  // props
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(2.4, 48),
    new THREE.MeshStandardMaterial({ color: 0x0c0f15, roughness: 1 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x1d2530, roughness: 0.85 });
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 1.3), benchMat);
  scene.add(bench);

  const barMat = new THREE.MeshStandardMaterial({ color: 0xcfd6e0, roughness: 0.3, metalness: 0.8 });
  const bar = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.5, 16), barMat);
  shaft.rotation.z = Math.PI / 2;
  bar.add(shaft);
  for (const sx of [-0.6, 0.6]) {
    const pl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20),
      new THREE.MeshStandardMaterial({ color: 0x20262f, roughness: 0.5, metalness: 0.3 })
    );
    pl.rotation.z = Math.PI / 2;
    pl.position.x = sx;
    bar.add(pl);
  }
  scene.add(bar);

  const glowMat = (hex: number) =>
    new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const glowGeo = new THREE.SphereGeometry(0.14, 16, 12);
  const glowL = new THREE.Mesh(glowGeo, glowMat(leftHex));
  const glowR = new THREE.Mesh(glowGeo, glowMat(rightHex));
  scene.add(glowL, glowR);

  const rig: Rig = { root, bones, origQ, bind: {}, bench, bar, glowL, glowR };
  setBind(rig, 'mixamorigLeftArm', 'mixamorigLeftForeArm');
  setBind(rig, 'mixamorigLeftForeArm', 'mixamorigLeftHand');
  setBind(rig, 'mixamorigRightArm', 'mixamorigRightForeArm');
  setBind(rig, 'mixamorigRightForeArm', 'mixamorigRightHand');
  setBind(rig, 'mixamorigLeftUpLeg', 'mixamorigLeftLeg');
  setBind(rig, 'mixamorigLeftLeg', 'mixamorigLeftFoot');
  setBind(rig, 'mixamorigRightUpLeg', 'mixamorigRightLeg');
  setBind(rig, 'mixamorigRightLeg', 'mixamorigRightFoot');
  return rig;
}

function ik2(H: THREE.Vector3, A: THREE.Vector3, a: number, b: number, fwd: THREE.Vector3): THREE.Vector3 {
  const ax = A.clone().sub(H);
  let d = ax.length();
  const dn = ax.clone().normalize();
  d = clamp(d, Math.abs(a - b) + 1e-4, a + b - 1e-4);
  const l = (d * d + a * a - b * b) / (2 * d);
  const h = Math.sqrt(Math.max(0, a * a - l * l));
  let perp = fwd.clone().sub(dn.clone().multiplyScalar(fwd.dot(dn)));
  if (perp.lengthSq() < 1e-6) perp.set(0, 1, 0);
  perp.normalize();
  return H.clone().add(dn.multiplyScalar(l)).add(perp.multiplyScalar(h));
}

function aim(rig: Rig, name: string, target: THREE.Vector3) {
  const b = rig.bones[name];
  if (!b || !rig.bind[name] || !b.parent) return;
  b.parent.updateWorldMatrix(true, false);
  const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
  const bw = b.getWorldPosition(V());
  const dw = target.clone().sub(bw).normalize();
  const dp = dw.applyQuaternion(pq.clone().invert());
  b.quaternion.setFromUnitVectors(rig.bind[name].dir, dp);
  b.updateWorldMatrix(false, true);
}

const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);

export function poseBench(rig: Rig, p: RigPose): void {
  const { bones, origQ } = rig;
  for (const k in origQ) bones[k].quaternion.copy(origQ[k]);
  rig.root.rotation.set(-Math.PI / 2, 0, 0);
  rig.root.position.set(0, 0.6, 0.32);
  rig.root.updateWorldMatrix(true, true);

  // press phase: bar at lockout when t→0/1, at chest at t=0.5
  const press = 0.5 + 0.5 * Math.cos(2 * Math.PI * p.t); // 1=lockout, 0=chest
  const tilt = (p.barTiltDeg / 100) * 0.6;

  const chest = bones['mixamorigSpine2']?.getWorldPosition(V()) ?? V().set(0, 0.62, 0);
  const shL = bones['mixamorigLeftArm']?.getWorldPosition(V()) ?? V();
  const shR = bones['mixamorigRightArm']?.getWorldPosition(V()) ?? V();

  const lockY = chest.y + 0.6;
  // Cut depth → the bar never gets near the chest at the bottom.
  const botY = chest.y + 0.16 + (1 - clamp(p.depthFrac, 0.2, 1)) * 0.22;
  const gy = THREE.MathUtils.lerp(botY, lockY, press);
  const gripL = new THREE.Vector3(shL.x, gy - tilt, chest.z + 0.04);
  const gripR = new THREE.Vector3(shR.x, gy + tilt, chest.z + 0.04);

  for (const arm of [
    ['mixamorigLeftArm', 'mixamorigLeftForeArm', gripL] as const,
    ['mixamorigRightArm', 'mixamorigRightForeArm', gripR] as const,
  ]) {
    const [armN, foreN, grip] = arm;
    if (!rig.bind[armN] || !rig.bind[foreN]) continue;
    const H = bones[armN].getWorldPosition(V());
    const elbow = ik2(H, grip, rig.bind[armN].len, rig.bind[foreN].len, DOWN);
    aim(rig, armN, elbow);
    aim(rig, foreN, grip);
  }

  // legs: feet planted, knees bent up
  rig.root.updateWorldMatrix(true, true);
  for (const side of ['Left', 'Right'] as const) {
    const up = `mixamorig${side}UpLeg`;
    const lo = `mixamorig${side}Leg`;
    if (!rig.bind[up] || !rig.bind[lo]) continue;
    const H = bones[up].getWorldPosition(V());
    const sgn = side === 'Left' ? 1 : -1;
    const foot = new THREE.Vector3(chest.x + sgn * 0.17, 0.02, chest.z + 0.7);
    const knee = ik2(H, foot, rig.bind[up].len, rig.bind[lo].len, UP);
    aim(rig, up, knee);
    aim(rig, lo, foot);
  }

  // bar through the hands
  const hL = bones['mixamorigLeftHand']?.getWorldPosition(V()) ?? gripL;
  const hR = bones['mixamorigRightHand']?.getWorldPosition(V()) ?? gripR;
  const mid = hL.clone().add(hR).multiplyScalar(0.5);
  rig.bar.position.copy(mid);
  rig.bar.rotation.set(0, 0, Math.atan2(hR.y - hL.y, hR.x - hL.x));
  rig.bench.position.set(chest.x, chest.y - 0.17, chest.z + 0.05);

  // activation glow on each shoulder/pec
  const glow = (mesh: THREE.Mesh, sh: THREE.Vector3, act: number) => {
    mesh.position.set(sh.x, sh.y, sh.z + 0.05);
    (mesh.material as THREE.MeshBasicMaterial).opacity = 0.1 + 0.45 * act;
    mesh.scale.setScalar(0.7 + 0.6 * act);
  };
  glow(rig.glowL, shL, p.activationL);
  glow(rig.glowR, shR, p.activationR);
}

/** Camera framing for the bench scene (slight orbit around the lifter). */
export function benchCamera(camera: THREE.PerspectiveCamera, elapsed: number): void {
  const az = 0.85 + 0.18 * Math.sin(elapsed * 0.3);
  const r = 2.7;
  camera.position.set(Math.sin(az) * r, 1.45, Math.cos(az) * r);
  camera.lookAt(0, 0.62, 0);
}

export { CLAY };
