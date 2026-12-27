/**
 * Objets 3D des attaques de Mynthos : kikohas, rayon, météorites, éclat du poing, couloir de charge.
 */
import * as THREE from 'three';
import { goldMaterial, mynthosRig } from '../characters/mynthos-model.js';
import { clamp } from '../core/math.js';
import { mynthos } from '../core/state.js';
import { addGlow, addGroup, addMesh } from '../engine/builders.js';
import { fleshMaterial, standardMaterial } from '../engine/materials.js';
import { linearColor, scene } from '../engine/renderer.js';
import { capsule, ellipsoid, sculpt } from '../engine/sculpt.js';
import { GLOW_VARYINGS, GLOW_VERTEX, NOISE } from '../engine/shaders.js';
import { glintTexture, glowTexture } from '../engine/textures.js';

export const groundRing = new THREE.Mesh(
  new THREE.RingGeometry(0.86, 1, 64),
  new THREE.MeshBasicMaterial({
    color: '#ffd873',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
);

groundRing.rotation.x = -Math.PI / 2;
groundRing.position.y = 0.12;
scene.add(groundRing);
groundRing.radius = 99;
mynthosRig.longMane = [];

function growLongMane() {
  const spike = new THREE.ConeGeometry(0.24, 1, 7);
  spike.translate(0, 0.5, 0);
  for (let i = 0; i < 20; i++) {
    const spread = ((i % 5) - 2) / 2;
    const row = (i / 5) | 0;
    const mesh = addMesh(
      mynthosRig.torso,
      spike,
      goldMaterial,
      spread * (0.55 + row * 0.12),
      2.35 - row * 0.42,
      -0.6 - row * 0.1,
    );
    mesh.rotation.set(-2.05 - row * 0.13 + Math.abs(spread) * 0.12, 0, -spread * 0.32);
    mesh.length = 2.3 - row * 0.22 - Math.abs(spread) * 0.3;
    mesh.visible = false;
    mynthosRig.longMane.push(mesh);
  }
}

growLongMane();

export const orbMaterial = new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(1, 0.5, 0.06) } },
  vertexShader: GLOW_VERTEX,
  fragmentShader: /* glsl */ `
    ${GLOW_VARYINGS}
    uniform vec3 uColor;
    void main() {
      vec3 white = vec3(1., .96, .86);
      gl_FragColor = vec4(mix(uColor, white, smoothstep(.25, .85, max(0., facing()))), 1.);
    }
  `,
});

export const orbs = [...Array(9)].map(() => {
  const orb = addGroup(scene);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), orbMaterial);
  orb.add(ball);
  addGlow(orb, '#ffa41c', 2.9, 0, 0, 0, 0.95);
  orb.visible = false;
  orb.life = 0;
  return orb;
});

let nextOrb = 0;

/** Les boules de feu sont réutilisées à tour de rôle. */
export const takeOrb = () => orbs[nextOrb++ % orbs.length];

const rayMaterial = (color, falloff) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uLength: { value: 20 },
    },
    vertexShader: GLOW_VERTEX,
    fragmentShader: /* glsl */ `
      ${GLOW_VARYINGS}
      ${NOISE}
      uniform vec3 uColor;
      uniform float uTime, uLength;
      void main() {
        // deux couches de volutes qui filent vers la cible
        float around = vUv.x * 6.283;
        float along = vUv.y * uLength;
        float slow = noise(vec2(sin(around) * 2. + 4., along * .45 - uTime * 16.));
        float fast = noise(vec2(cos(around) * 4. + 9., along * 1.1 - uTime * 30.));
        float swirl = slow * .6 + fast * .4;
        float core = pow(abs(facing()), ${falloff});
        gl_FragColor = vec4(uColor * core * (.55 + swirl * .9) * .62, 1.);
      }
    `,
  });

export const ray = addGroup(scene);

ray.shells = [
  [0.42, '#ffffff', '.5'],
  [0.95, '#ffd45a', '1.1'],
  [1.6, '#ff6a12', '1.8'],
].map(([radius, color, falloff]) => {
  const geometry = new THREE.CylinderGeometry(radius, radius, 1, 28, 1, true);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, 0, 0.5);
  const mesh = new THREE.Mesh(geometry, rayMaterial(color, falloff));
  mesh.frustumCulled = false;
  ray.add(mesh);
  return mesh;
});

ray.muzzleGlow = addGlow(ray, '#ffd37a', 5);
ray.tipGlow = addGlow(ray, '#ffb03a', 9);
ray.visible = false;
export const chargeOrb = addGroup(scene);
chargeOrb.add(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), orbMaterial));
chargeOrb.glow = addGlow(chargeOrb, '#ffa41c', 8);
chargeOrb.visible = false;

const meteorGeometry = sculpt(
  [
    ellipsoid(0, 0, 0, 1, 0.92, 0.95),
    ellipsoid(0.35, 0.3, 0.3, 0.6, 0.5, 0.5),
    ellipsoid(-0.4, -0.2, 0.2, 0.55, 0.6, 0.5),
    capsule(0, -0.15, 0.6, 0, -0.3, 1.15, 0.42, 0.34),
  ],
  {
    resolution: 0.13,
    blend: 0.25,
    roughness: 0.07,
    color: (x, y, z) => (z > 0.95 ? '#5a1f2c' : y > 0.4 ? '#2a1218' : '#170a10'),
  },
);

const meteorHornGeometry = sculpt(
  [
    capsule(0.6, 0.45, 0.1, 1.35, 0.75, 0.1, 0.24, 0.18),
    capsule(1.35, 0.75, 0.1, 1.45, 1.6, 0.25, 0.18, 0.04),
  ],
  { resolution: 0.1, blend: 0.08, mirror: true, color: '#e8c9a0' },
);

const meteorMaterial = standardMaterial({
  vertexColors: true,
  roughness: 0.8,
  emissive: linearColor('#5a0a1e'),
  emissiveIntensity: 0.7,
});

export const meteors = [...Array(10)].map(() => {
  const meteor = addGroup(scene);
  const body = (meteor.body = addGroup(meteor));
  addMesh(body, meteorGeometry, meteorMaterial);
  addMesh(body, meteorHornGeometry, fleshMaterial);
  for (const side of [-1, 1]) {
    addGlow(body, '#ff3a78', 0.9, side * 0.36, 0.22, 0.98, 1);
  }
  meteor.flame = addGlow(meteor, '#ff2f5e', 8, 0, 0.6, 0, 0.8);
  meteor.ember = addGlow(meteor, '#ffb06a', 4, 0, -0.3, 0, 0.8);
  const ring = (meteor.ring = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1, 60),
    new THREE.MeshBasicMaterial({
      color: '#fff3b0',
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  ));
  const disc = (meteor.disc = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48),
    new THREE.MeshBasicMaterial({
      color: '#ffb800',
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  ));
  const shade = (meteor.shade = new THREE.Mesh(
    disc.geometry,
    new THREE.MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      fog: false,
    }),
  ));
  shade.renderOrder = 1;
  disc.renderOrder = 2;
  ring.renderOrder = 3;
  for (const marker of [ring, disc, shade]) {
    marker.rotation.x = -Math.PI / 2;
    marker.position.y = 0.055;
    marker.visible = false;
    scene.add(marker);
  }
  const scorch = (meteor.scorch = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: '#0a0206',
      transparent: true,
      depthWrite: false,
    }),
  ));
  scorch.rotation.x = -Math.PI / 2;
  scorch.position.y = 0.045;
  scorch.visible = false;
  scorch.life = 0;
  scene.add(scorch);
  meteor.visible = false;
  meteor.active = false;
  return meteor;
});

let nextMeteor = 0;

/** Les météorites aussi. */
export const takeMeteor = () => meteors[nextMeteor++ % meteors.length];

export const punchGlint = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glintTexture,
    color: '#fff6dc',
    transparent: true,
    depthWrite: false,
    depthTest: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
  }),
);

punchGlint.renderOrder = 5;
scene.add(punchGlint);

// tache rouge de charge au sol
export const chargeLane = new THREE.Mesh(
  new THREE.PlaneGeometry(2.8, 24),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uOpacity: { value: 0 }, uLocked: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    // une bande rouge aux bords vifs, qui blanchit quand la visée se verrouille
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uOpacity, uLocked;
      void main() {
        float fromCenter = abs(vUv.x - .5);
        float border = step(.44, fromCenter) * step(fromCenter, .49);
        float inside = step(fromCenter, .49);
        float alpha = ((.35 + .3 * uLocked) * inside + .65 * border) * vUv.y;
        gl_FragColor = vec4(1., .1 + .8 * uLocked, .12 + .6 * uLocked, uOpacity * alpha);
      }
    `,
  }),
);

chargeLane.geometry.rotateX(-Math.PI / 2);
chargeLane.geometry.translate(0, 0.05, 12);
chargeLane.visible = false;
scene.add(chargeLane);

export const startGroundRing = () => {
  groundRing.radius = 0;
  groundRing.position.x = mynthos.x;
  groundRing.position.z = mynthos.z;
};

export function updateGroundRing(dt) {
  groundRing.radius += dt * 26;
  groundRing.scale.setScalar(Math.max(0.01, groundRing.radius));
  groundRing.material.opacity = clamp(1 - groundRing.radius / 26, 0, 1);
  groundRing.visible = groundRing.radius < 26;
}

/** Les traces de brûlure s'effacent. */
export function updateScorches(dt) {
  for (const { scorch } of meteors) {
    if (scorch.life <= 0) continue;
    scorch.life -= dt;
    scorch.material.opacity = clamp(scorch.life / 3, 0, 0.85);
    scorch.visible = scorch.life > 0;
  }
}
