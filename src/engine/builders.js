/** Raccourcis pour créer et placer des objets 3D. */
import * as THREE from 'three';
import { scene } from './renderer.js';
import { GLOW_VARYINGS, GLOW_VERTEX } from './shaders.js';
import { glowTexture } from './textures.js';

/** Ajoute un objet à la scène, avec ses ombres. */
export const addToScene = (mesh, castShadow = true) => {
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
};

export const emptyGeometry = () => new THREE.BufferGeometry();

export const addGroup = (parent, x = 0, y = 0, z = 0) => {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  if (parent) {
    parent.add(group);
  }
  return group;
};

export const addMesh = (parent, geometry, material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
};

/** Forme tournée au tour : `profile` est une liste de [rayon, hauteur]. */
export const lathe = (profile, segments = 20) =>
  new THREE.LatheGeometry(
    profile.map((point) => new THREE.Vector2(point[0], point[1])),
    segments,
  );

/** Objet temporaire, pour calculer la position des objets dessinés en série (InstancedMesh). */
export const dummy = new THREE.Object3D();

/** Halo lumineux toujours face à la caméra. */
export const addGlow = (parent, color, size, x = 0, y = 0, z = 0, opacity = 1) => {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity,
      fog: false,
    }),
  );
  sprite.scale.setScalar(size);
  sprite.position.set(x, y, z);
  parent.add(sprite);
  return sprite;
};

const beaconMaterial = (color) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 } },
    vertexShader: GLOW_VERTEX,
    fragmentShader: /* glsl */ `
      ${GLOW_VARYINGS}
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        float core = pow(abs(facing()), 1.6);
        gl_FragColor = vec4(uColor * core * (1. - vUv.y) * uOpacity, 1.);
      }
    `,
  });

/** Colonne de lumière verticale, visible de loin. */
export const addBeacon = (x, z, color, radius = 0.9, height = 80) => {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 20, 1, true),
    beaconMaterial(color),
  );
  mesh.position.set(x, height / 2, z);
  scene.add(mesh);
  return mesh;
};
