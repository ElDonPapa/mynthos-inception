/** Le corps de Mynthos, sculpté pièce par pièce, et ses effets de rage. */
import * as THREE from 'three';
import { addGlow, addGroup, addMesh, lathe } from '../engine/builders.js';
import {
  blackStone,
  bronze,
  clothMaterial,
  fleshMaterial,
  hideMaterial,
} from '../engine/materials.js';
import { linearColor, scene } from '../engine/renderer.js';
import { capsule, ellipsoid, sculpt } from '../engine/sculpt.js';
import { NOISE } from '../engine/shaders.js';

export const mynthosGroup = addGroup(scene);
export const mynthosRig = {};

function buildMynthos() {
  const hideColor = (x, y, z) =>
    z < -0.25 || y > 2.1 ? '#170f12' : z > 0.45 ? '#5a3a34' : '#33201f';
  const hips = (mynthosRig.hips = addGroup(mynthosGroup, 0, 2.35, 0));
  const torso = (mynthosRig.torso = addGroup(hips));
  addMesh(
    torso,
    sculpt(
      [
        ellipsoid(0.42, -0.05, 0, 0.52, 0.5, 0.52),
        capsule(0, 0.1, 0.02, 0, 1, 0.08, 0.66, 0.8),
        ellipsoid(0.42, 1.62, 0.2, 0.7, 0.58, 0.6),
        ellipsoid(0, 2, -0.38, 0.85, 0.7, 0.6),
        capsule(0.1, 2.25, -0.12, 1.1, 1.95, -0.08, 0.42, 0.42),
        ellipsoid(1.18, 1.85, 0, 0.5, 0.5, 0.5),
        ellipsoid(0.8, 1.25, -0.05, 0.4, 0.7, 0.4),
        ellipsoid(0.2, 0.55, 0.68, 0.2, 0.17, 0.14),
        ellipsoid(0.2, 0.92, 0.78, 0.21, 0.17, 0.14),
      ],
      { resolution: 0.085, blend: 0.2, mirror: true, roughness: 0.02, color: hideColor },
    ),
    hideMaterial,
  );
  // le pis
  const udder = (mynthosRig.udder = addGroup(torso, 0, 0.12, 0.72));
  const udderColor = (x, y) => (y < -0.28 ? '#d9727c' : '#f0a39c');
  addMesh(
    udder,
    sculpt(
      [
        ellipsoid(0.26, -0.12, 0.1, 0.42, 0.42, 0.42),
        ellipsoid(0, 0.12, -0.1, 0.55, 0.35, 0.35),
        ellipsoid(0.22, -0.2, -0.12, 0.35, 0.36, 0.34),
      ],
      { resolution: 0.065, blend: 0.14, mirror: true, color: udderColor },
    ),
    fleshMaterial,
  );
  const teatGeometry = sculpt(
    [capsule(0, 0.05, 0, 0, -0.34, 0, 0.14, 0.1), ellipsoid(0, -0.38, 0, 0.105, 0.09, 0.105)],
    { resolution: 0.035, blend: 0.06, color: (x, y) => (y < -0.3 ? '#b8434f' : '#e58a8a') },
  );
  mynthosRig.teats = [
    [0.27, 0.3],
    [-0.27, 0.3],
    [0.24, -0.08],
    [-0.24, -0.08],
  ].map(([x, z]) => {
    const group = addGroup(udder, x, -0.47, z);
    addMesh(group, teatGeometry, fleshMaterial);
    return group;
  });
  // tête
  const head = (mynthosRig.head = addGroup(torso, 0, 2.25, 0.35));
  const boneColor = '#e8d6bb';
  addMesh(
    head,
    sculpt(
      [
        capsule(0, -0.35, -0.35, 0, 0.2, 0.05, 0.62, 0.48),
        ellipsoid(0, 0.38, 0.18, 0.45, 0.42, 0.5),
        capsule(0, 0.32, 0.45, 0, 0.12, 1.08, 0.36, 0.29),
        ellipsoid(0.17, 0.1, 1.18, 0.16, 0.15, 0.14),
        capsule(0.12, 0.62, 0.62, 0.46, 0.74, 0.36, 0.13, 0.1),
        ellipsoid(0.32, 0.18, 0.4, 0.22, 0.25, 0.3),
        capsule(0.42, 0.5, 0.02, 1.02, 0.36, -0.08, 0.13, 0.05),
      ],
      {
        resolution: 0.06,
        blend: 0.13,
        mirror: true,
        roughness: 0.008,
        color: (x, y, z) =>
          z > 0.95
            ? '#2a1518'
            : z > 0.5 && Math.abs(x) < 0.2 + 0.1 * Math.sin(y * 9)
              ? boneColor
              : hideColor(x, 0, z > 0.3 ? 0.1 : -1),
      },
    ),
    hideMaterial,
  );
  for (const side of [-1, 1]) {
    addMesh(head, new THREE.SphereGeometry(0.07, 12, 10), blackStone, side * 0.17, 0.11, 1.29);
    const eye = addGroup(head, side * 0.29, 0.48, 0.62);
    const ball = addMesh(
      eye,
      new THREE.SphereGeometry(0.095, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#fff3c9', fog: false }),
    );
    ball.castShadow = false;
    const pupil = addMesh(
      eye,
      new THREE.SphereGeometry(0.03, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#140606' }),
      0,
      -0.01,
      0.15,
    );
    pupil.visible = false;
    (mynthosRig.eyes = mynthosRig.eyes || []).push({
      ball,
      pupil,
      glow: addGlow(eye, '#ff7a2e', 0.95, 0, 0, 0.12, 0.9),
    });
  }
  mynthosRig.jaw = addGroup(head, 0, 0.02, 0.3);
  addMesh(
    mynthosRig.jaw,
    sculpt([capsule(0.08, -0.12, 0, 0.05, -0.18, 0.72, 0.17, 0.14)], {
      resolution: 0.05,
      blend: 0.1,
      mirror: true,
      color: '#33201f',
    }),
    hideMaterial,
  );
  addMesh(
    mynthosRig.jaw,
    sculpt([capsule(0, 0, 0.15, 0, -0.02, 0.75, 0.13, 0.09)], {
      resolution: 0.05,
      blend: 0.05,
      color: '#c9414f',
    }),
    fleshMaterial,
  );
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const tooth = addMesh(
        mynthosRig.jaw,
        new THREE.ConeGeometry(0.045, 0.15, 6),
        clothMaterial.clone(),
        side * (0.14 - i * 0.012),
        0.02,
        0.4 + i * 0.13,
      );
      tooth.material.vertexColors = false;
      tooth.material.color = linearColor(boneColor);
    }
  }
  addMesh(
    head,
    sculpt(
      [
        capsule(0.32, 0.68, 0.08, 0.92, 0.86, 0, 0.18, 0.155),
        capsule(0.92, 0.86, 0, 1.32, 1.4, 0.12, 0.155, 0.11),
        capsule(1.32, 1.4, 0.12, 1.18, 2.15, 0.4, 0.11, 0.02),
      ],
      {
        resolution: 0.055,
        blend: 0.06,
        mirror: true,
        color: (x, y) => (y > 1.5 ? '#d8a14f' : y < 0.85 ? '#4a3a33' : boneColor),
      },
    ),
    fleshMaterial,
  );
  const noseRing = addMesh(
    head,
    new THREE.TorusGeometry(0.15, 0.03, 8, 24),
    bronze,
    0,
    -0.02,
    1.32,
  );
  noseRing.rotation.x = 0.3;
  // collier et cloche
  const collar = addMesh(torso, new THREE.TorusGeometry(0.72, 0.09, 10, 36), bronze, 0, 2.08, 0.2);
  collar.rotation.x = Math.PI / 2 - 0.5;
  mynthosRig.bell = addGroup(torso, 0, 1.72, 0.86);
  addMesh(
    mynthosRig.bell,
    lathe([
      [0, 0],
      [0.12, 0],
      [0.18, -0.1],
      [0.24, -0.4],
      [0.32, -0.5],
      [0.28, -0.5],
    ]),
    bronze,
  );
  // bras
  const upperArmGeometry = sculpt(
    [
      capsule(0, 0.05, 0, 0, -1.1, 0, 0.44, 0.3),
      ellipsoid(0, -0.5, 0.12, 0.32, 0.42, 0.28),
      ellipsoid(0, -0.55, -0.14, 0.3, 0.4, 0.24),
    ],
    { resolution: 0.075, blend: 0.12, roughness: 0.015, color: '#33201f' },
  );
  const forearmGeometry = sculpt(
    [
      capsule(0, 0, 0, 0, -0.95, 0.05, 0.33, 0.2),
      ellipsoid(0, -0.3, 0.05, 0.32, 0.36, 0.3),
      ellipsoid(0, -1.2, 0.08, 0.26, 0.26, 0.24),
      ...[-1, 0, 1].map((i) => capsule(i * 0.14, -1.32, 0.14, i * 0.16, -1.55, 0.02, 0.1, 0.07)),
      capsule(0.2, -1.1, 0.15, 0.26, -1.3, 0.26, 0.09, 0.06),
    ],
    {
      resolution: 0.065,
      blend: 0.1,
      roughness: 0.012,
      color: (x, y) => (y < -1.3 ? '#120b0d' : '#33201f'),
    },
  );
  mynthosRig.arms = [1, -1].map((side) => {
    const group = addGroup(torso, side * 1.35, 1.85, 0);
    addMesh(group, upperArmGeometry, hideMaterial);
    const lower = (group.lower = addGroup(group, 0, -1.1, 0));
    addMesh(lower, forearmGeometry, hideMaterial).scale.x = side;
    const bracelet = addMesh(
      lower,
      new THREE.CylinderGeometry(0.36, 0.28, 0.42, 20, 1, true),
      bronze,
      0,
      -0.55,
      0.03,
    );
    bracelet.material.side = THREE.DoubleSide;
    return group;
  });
  // jambes
  const thighGeometry = sculpt(
    [capsule(0, 0.05, 0, 0, -1.1, 0.18, 0.56, 0.34), ellipsoid(0, -0.45, 0.14, 0.44, 0.5, 0.4)],
    { resolution: 0.08, blend: 0.15, roughness: 0.018, color: '#2a1a1a' },
  );
  const shinGeometry = sculpt(
    [
      capsule(0, 0, 0, 0, -0.55, -0.28, 0.34, 0.22),
      capsule(0, -0.55, -0.28, 0, -1.05, -0.05, 0.22, 0.2),
    ],
    { resolution: 0.07, blend: 0.1, roughness: 0.025, color: '#1b1114' },
  );
  const hoofGeometry = lathe(
    [
      [0, 0.12],
      [0.24, 0.1],
      [0.36, -0.22],
      [0, -0.22],
    ],
    16,
  );
  mynthosRig.legs = [1, -1].map((side) => {
    const group = addGroup(hips, side * 0.48, -0.05, 0);
    addMesh(group, thighGeometry, hideMaterial);
    const lower = (group.lower = addGroup(group, 0, -1.1, 0.18));
    addMesh(lower, shinGeometry, hideMaterial);
    addMesh(lower, hoofGeometry, blackStone, 0, -1, 0);
    return group;
  });
  mynthosRig.tail = addGroup(hips, 0, 0.2, -0.5);
  addMesh(
    mynthosRig.tail,
    sculpt(
      [
        capsule(0, 0, 0, 0, -0.4, -0.6, 0.1, 0.06),
        capsule(0, -0.4, -0.6, 0, -1.3, -0.75, 0.06, 0.05),
        ellipsoid(0, -1.55, -0.75, 0.14, 0.32, 0.14),
      ],
      { resolution: 0.06, blend: 0.08, color: '#170f12' },
    ),
    hideMaterial,
  );
  mynthosRig.spring = { x: 0, y: 0, vx: 0, vy: 0, swingX: 0, swingZ: 0, swingVx: 0, swingVz: 0 };
}

buildMynthos();

// forme enragée : crinière d'or, flammes, éclairs, lumière
export const goldMaterial = new THREE.MeshStandardMaterial({
  color: linearColor('#ffc62e'),
  emissive: linearColor('#ff9d0a'),
  emissiveIntensity: 1.6,
  roughness: 0.35,
});

mynthosRig.mane = [];

function growMane() {
  const spike = new THREE.ConeGeometry(0.17, 1, 7);
  spike.translate(0, 0.5, 0);
  const addSpike = (parent, x, y, z, rx, rz, length) => {
    const mesh = addMesh(parent, spike, goldMaterial, x, y, z);
    mesh.rotation.set(rx, 0, rz);
    mesh.length = length;
    mesh.visible = false;
    mynthosRig.mane.push(mesh);
  };
  for (let i = 0; i < 9; i++) {
    const spread = (i - 4) / 4;
    addSpike(
      mynthosRig.head,
      spread * 0.36,
      0.72 - Math.abs(spread) * 0.12,
      0.08 - Math.abs(spread) * 0.1,
      -0.35,
      -spread * 0.75,
      1.25 - Math.abs(spread) * 0.3,
    );
    addSpike(
      mynthosRig.head,
      spread * 0.42,
      0.45,
      -0.25,
      -1,
      -spread * 0.7,
      1.35 - Math.abs(spread) * 0.2,
    );
  }
  for (let i = 0; i < 12; i++) {
    const spread = ((i % 4) - 1.5) / 1.5;
    addSpike(
      mynthosRig.torso,
      spread * 0.75,
      2.25 - (i >> 2) * 0.42,
      -0.65 - (i >> 2) * 0.12,
      -1.1 - (i >> 2) * 0.2,
      -spread * 0.55,
      0.95 - (i >> 2) * 0.12,
    );
  }
}

growMane();

/** Flammes de l'aura, partagées avec le voleur : un cône qui ondule. */
export const FLAME_VERTEX = /* glsl */ `
  varying vec3 vPosition, vNormal, vView;
  uniform float uTime;
  void main() {
    vPosition = position;
    vec3 p = position;
    p.xz *= 1. + .07 * sin(p.y * 4. - uTime * 14.) + .05 * sin(atan(p.z, p.x) * 5. + uTime * 9.);
    vec4 viewPosition = modelViewMatrix * vec4(p, 1.);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-viewPosition.xyz);
    gl_Position = projectionMatrix * viewPosition;
  }
`;

/** Calcule `heat` (température) et `flame` (présence) ; `output` décide de la couleur finale. */
export const flameFragment = (output) => /* glsl */ `
  varying vec3 vPosition, vNormal, vView;
  uniform float uTime, uOpacity;
  ${NOISE}
  void main() {
    vec2 around = normalize(vPosition.xz) * 2.6;
    float large = noise(vec2(around.x * 1.5 + around.y + 9., vPosition.y * .55 - uTime * 5.));
    float small = noise(vec2(around.y * 3. - around.x * 1.5, vPosition.y * 1.1 - uTime * 9.));
    float heat = large * .6 + small * .4;
    float core = pow(abs(dot(vNormal, vView)), 1.3);
    float flame = smoothstep(.34 + vPosition.y * .05, .85, heat) * core * 1.25;
    flame *= smoothstep(0., .8, vPosition.y);
    ${output}
  }
`;

const flameUniforms = { uTime: { value: 0 }, uOpacity: { value: 0 } };

export const rageAuraMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: flameUniforms,
  vertexShader: FLAME_VERTEX,
  fragmentShader: flameFragment(
    'gl_FragColor = vec4(mix(vec3(1., .42, .05), vec3(1., .9, .45), heat) * flame * uOpacity, 1.);',
  ),
});

/** Flammes noires : elles assombrissent ce qu'il y a derrière, avec un cœur rose braise. */
export const darkAuraMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: flameUniforms,
  vertexShader: FLAME_VERTEX,
  fragmentShader: flameFragment(`
    vec3 ember = mix(vec3(.03, 0., .02), vec3(1., .12, .38), smoothstep(.62, .9, heat) * .85);
    gl_FragColor = vec4(ember, clamp(flame * uOpacity * 1.5, 0., 1.) * .92);
  `),
});

export const rageAura = new THREE.Mesh(
  lathe(
    [
      [1.3, 0],
      [2, 1],
      [2.25, 2.6],
      [1.95, 4.4],
      [1.1, 6.2],
      [0.05, 7.6],
    ],
    40,
  ),
  rageAuraMaterial,
);
rageAura.visible = false;
mynthosGroup.add(rageAura);
export const boltGeometry = new THREE.BufferGeometry();
boltGeometry.setAttribute(
  'position',
  new THREE.BufferAttribute(new Float32Array(6 * 8 * 2 * 3), 3),
);

export const bolts = new THREE.LineSegments(
  boltGeometry,
  new THREE.LineBasicMaterial({
    color: '#d8fbff',
    transparent: true,
    blending: THREE.AdditiveBlending,
    fog: false,
  }),
);

bolts.frustumCulled = false;
bolts.visible = false;
mynthosGroup.add(bolts);
export const rageGlow = addGlow(mynthosGroup, '#ff9a1f', 11, 0, 3, -0.4, 0);
export const rageLight = new THREE.PointLight(linearColor('#ffb52e'), 0, 24, 1.6);
rageLight.position.set(0, 3.2, 0.6);
mynthosGroup.add(rageLight);
