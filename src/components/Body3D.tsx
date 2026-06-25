import React, { useEffect, useRef } from 'react';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { Renderer } from 'expo-three';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';

import type { Exercise, SetAnalysis } from '@/core/types';
import { colors } from '@/theme/colors';
import { BONES, computeSkeleton, type Skeleton } from './body3d/pose';
import { benchCamera, poseBench, setupRig, type Rig } from './body3d/rig';

/**
 * Real-time 3D-rendered body (GPU via expo-gl + three.js). Loads a rigged
 * humanoid mesh and drives its skeleton with two-link IK; falls back to a lit
 * capsule mannequin if the GLB can't load on this device. Animates the lift,
 * shows faults as real posture, and toggles between the user's rep and the
 * corrected form (`mode`).
 */

const SKIN = 0x9aa6b4;
const hexLeft = parseInt(colors.left.slice(1), 16);
const hexRight = parseInt(colors.right.slice(1), 16);

export type BodyMode = 'actual' | 'ideal';

function b64ToArrayBuffer(b64: string): ArrayBuffer {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;
  let len = b64.length * 0.75;
  if (b64[b64.length - 1] === '=') len--;
  if (b64[b64.length - 2] === '=') len--;
  const bytes = new Uint8Array(len);
  let pp = 0;
  for (let i = 0; i < b64.length; i += 4) {
    const e1 = lookup[b64.charCodeAt(i)];
    const e2 = lookup[b64.charCodeAt(i + 1)];
    const e3 = lookup[b64.charCodeAt(i + 2)];
    const e4 = lookup[b64.charCodeAt(i + 3)];
    bytes[pp++] = (e1 << 2) | (e2 >> 4);
    if (pp < len) bytes[pp++] = ((e2 & 15) << 4) | (e3 >> 2);
    if (pp < len) bytes[pp++] = ((e3 & 3) << 6) | (e4 & 63);
  }
  return bytes.buffer;
}

async function loadRigScene(scene: THREE.Scene): Promise<Rig | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro needs require() to resolve the bundled asset
    const asset = Asset.fromModule(require('../../assets/models/human.glb'));
    await asset.downloadAsync();
    if (!asset.localUri) return null;
    const b64 = await FileSystem.readAsStringAsync(asset.localUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const buf = b64ToArrayBuffer(b64);
    const gltf = await new Promise<any>((resolve, reject) =>
      new GLTFLoader().parse(buf, '', resolve, reject)
    );
    return setupRig(scene, gltf.scene, hexLeft, hexRight);
  } catch {
    return null;
  }
}

export function Body3D({
  set,
  exercise,
  mode = 'actual',
  height = 300,
}: {
  set: SetAnalysis;
  exercise: Exercise;
  mode?: BodyMode;
  height?: number;
}) {
  const propsRef = useRef({ set, exercise, mode });
  propsRef.current = { set, exercise, mode };
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const onContextCreate = async (gl: ExpoWebGLRenderingContext) => {
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    const renderer = new Renderer({ gl });
    renderer.setSize(w, h);
    renderer.setClearColor(0x12161d, 1);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.01, 100);

    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.35);
    key.position.set(2, 4, 3);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x9fd0ff, 0.45);
    fill.position.set(-3, 1, 2);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 0.55);
    rim.position.set(0, 2, -3);
    scene.add(rim);

    // Bench press uses the rigged human (verified IK); other lifts use the
    // procedural mannequin for now. Rig load failure falls back to capsules too.
    const isBench = propsRef.current.exercise.id === 'bench_press';
    const rig = isBench ? await loadRigScene(scene) : null;
    const capsule = rig ? null : buildCapsules(scene, propsRef.current);

    const clock = new THREE.Clock();
    let elapsed = 0;
    const PERIOD = Math.max(2.4, propsRef.current.exercise.technique.targetTempoMs / 1000);

    const render = () => {
      rafRef.current = requestAnimationFrame(render);
      elapsed += clock.getDelta();
      const phase = (elapsed % PERIOD) / PERIOD;
      const t = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
      const { set: s, exercise: ex, mode: md } = propsRef.current;
      const ideal = md === 'ideal';

      if (rig) {
        poseBench(rig, {
          t: phase,
          depthFrac: ideal ? 1 : s.visual.depthFrac || 1,
          barTiltDeg: ideal ? 0 : s.visual.barTiltDeg,
          activationL: ideal ? 0.85 : s.visual.activationL,
          activationR: ideal ? 0.85 : s.visual.activationR,
        });
        benchCamera(camera, elapsed);
      } else if (capsule) {
        capsule.update(s, ex, t, ideal);
        const az = 0.45 + 0.25 * Math.sin(elapsed * 0.35);
        camera.position.set(Math.sin(az) * 3.05, 1.25, Math.cos(az) * 3.05);
        camera.lookAt(0, 0.88, 0);
      }

      renderer.render(scene, camera);
      gl.endFrameEXP();
    };
    render();
  };

  return (
    <GLView
      key={`${set.id}-${exercise.id}`}
      style={{ width: '100%', height }}
      onContextCreate={onContextCreate}
    />
  );
}

// ---------------------------------------------------------------- capsule fallback

interface Capsules {
  update: (set: SetAnalysis, ex: Exercise, t: number, ideal: boolean) => void;
}

function buildCapsules(
  scene: THREE.Scene,
  init: { set: SetAnalysis; exercise: Exercise; mode: BodyMode }
): Capsules {
  const refSkel = computeSkeleton({
    t: 0.5,
    pattern: init.exercise.technique.pattern,
    depthFrac: 1,
    hipShiftDeg: 0,
    kneeValgusDeg: 0,
    spineFlexionDeg: 0,
    barTiltDeg: 0,
  });
  const up = new THREE.Vector3(0, 1, 0);
  const dirV = new THREE.Vector3();
  const mat = () => new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.72, metalness: 0.08 });

  const boneMeshes = BONES.map((bone) => {
    const A = refSkel[bone.a];
    const B = refSkel[bone.b];
    const D = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(bone.r, Math.max(0.02, D - bone.r), 6, 14), mat());
    scene.add(m);
    return { mesh: m, a: bone.a, b: bone.b, group: bone.group, material: m.material as THREE.MeshStandardMaterial };
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 16), mat());
  head.scale.set(0.85, 1.05, 0.9);
  scene.add(head);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 32),
    new THREE.MeshStandardMaterial({ color: 0x0c0f15, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.02;
  scene.add(ground);

  const place = (mesh: THREE.Mesh, A: { x: number; y: number; z: number }, B: { x: number; y: number; z: number }) => {
    dirV.set(B.x - A.x, B.y - A.y, B.z - A.z);
    dirV.normalize();
    mesh.position.set((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    mesh.quaternion.setFromUnitVectors(up, dirV);
  };

  return {
    update: (s, ex, t, ideal) => {
      const skel = computeSkeleton({
        t,
        pattern: ex.technique.pattern,
        depthFrac: ideal ? 1 : s.visual.depthFrac || 1,
        hipShiftDeg: ideal ? 0 : s.visual.hipShiftDeg,
        kneeValgusDeg: ideal ? 0 : s.visual.kneeValgusDeg,
        spineFlexionDeg: ideal ? 0 : s.visual.spineFlexionDeg,
        barTiltDeg: ideal ? 0 : s.visual.barTiltDeg,
      });
      for (const bm of boneMeshes) {
        place(bm.mesh, skel[bm.a as keyof Skeleton], skel[bm.b as keyof Skeleton]);
        let glow = 0;
        let act = 0;
        if (bm.group === 'thighL' || (bm.group === 'pec' && bm.a === 'shoulderL')) {
          glow = hexLeft;
          act = ideal ? 0.85 : s.visual.activationL;
        } else if (bm.group === 'thighR' || (bm.group === 'pec' && bm.a === 'shoulderR')) {
          glow = hexRight;
          act = ideal ? 0.85 : s.visual.activationR;
        }
        if (glow) {
          bm.material.emissive.setHex(glow);
          bm.material.emissiveIntensity = 0.15 + 0.7 * act;
        }
      }
      head.position.set(skel.head.x, skel.head.y, skel.head.z);
    },
  };
}
