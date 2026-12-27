/** Le corps du voleur, sculpté pièce par pièce. */
import * as THREE from 'three';
import { addGlow, addGroup, addMesh } from '../engine/builders.js';
import { bronze, clothMaterial, standardMaterial } from '../engine/materials.js';
import { linearColor, scene, vec3 } from '../engine/renderer.js';
import { capsule, ellipsoid, sculpt } from '../engine/sculpt.js';

export const thiefGroup = addGroup(scene);
export const thiefRig = {};

function buildThief() {
  const SCARF_DARK = '#123f49';
  const TROUSERS = '#0c2a33';
  const LINEN = '#ead9bf';
  const SKIN = '#c98f68';
  const hips = (thiefRig.hips = addGroup(thiefGroup, 0, 0.95, 0));
  const torso = (thiefRig.torso = addGroup(hips));
  addMesh(
    torso,
    sculpt(
      [
        ellipsoid(0, 0, 0, 0.19, 0.16, 0.14),
        capsule(0, 0.05, 0, 0, 0.42, 0, 0.16, 0.2),
        capsule(0, 0.46, 0, 0.17, 0.46, 0, 0.13, 0.1),
        ellipsoid(0, 0.6, -0.02, 0.16, 0.1, 0.14),
      ],
      {
        resolution: 0.035,
        blend: 0.07,
        mirror: true,
        color: (x, y) => (y < 0.1 ? TROUSERS : y > 0.52 ? SCARF_DARK : LINEN),
      },
    ),
    clothMaterial,
  );
  const belt = addMesh(torso, new THREE.TorusGeometry(0.18, 0.028, 8, 28), bronze, 0, 0.07, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.y = 0.8;
  const head = (thiefRig.head = addGroup(torso, 0, 0.7, 0.01));
  addMesh(
    head,
    sculpt([ellipsoid(0, 0.12, 0.02, 0.105, 0.13, 0.12)], {
      resolution: 0.03,
      blend: 0.03,
      color: (x, y, z) => (y > 0.12 && y < 0.18 && z > 0.05 ? '#0a1b20' : SKIN),
    }),
    clothMaterial,
  );
  addMesh(
    head,
    sculpt(
      [
        ellipsoid(0, 0.15, -0.045, 0.155, 0.17, 0.15),
        capsule(0, 0.2, -0.1, 0, 0.12, -0.24, 0.1, 0.03),
        capsule(0.11, 0, -0.02, 0.1, 0.12, 0.02, 0.05, 0.045),
      ],
      { resolution: 0.03, blend: 0.06, mirror: true, color: SCARF_DARK },
    ),
    clothMaterial,
  );
  thiefRig.eyes = [1, -1].map((side) => {
    const group = addGroup(head, side * 0.043, 0.15, 0.118);
    group.white = addMesh(
      group,
      new THREE.SphereGeometry(0.025, 14, 10),
      new THREE.MeshStandardMaterial({
        color: '#fff',
        roughness: 0.25,
        emissive: linearColor('#8a8580'),
      }),
    );
    group.white.scale.set(1.1, 0.8, 0.5);
    group.pupil = addMesh(
      group,
      new THREE.SphereGeometry(0.0125, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#1a0c0a' }),
      0,
      0,
      0.009,
    );
    group.wink = addMesh(
      group,
      new THREE.TorusGeometry(0.024, 0.0055, 6, 14, Math.PI),
      new THREE.MeshBasicMaterial({ color: '#ffe9d2' }),
      0,
      -0.01,
      0.012,
    );
    group.wink.visible = false;
    return group;
  });
  thiefRig.smile = addMesh(
    head,
    new THREE.TorusGeometry(0.034, 0.0065, 6, 16, Math.PI * 0.85),
    new THREE.MeshBasicMaterial({ color: '#5a1a18' }),
    0.012,
    0.082,
    0.121,
  );
  thiefRig.smile.rotation.set(0.1, 0, Math.PI + 0.38);
  thiefRig.smile.visible = false;
  thiefRig.star = addGlow(head, '#eafffb', 0.01, -0.08, 0.18, 0.17, 0);
  const upperArmGeometry = sculpt([capsule(0, 0, 0, 0, -0.27, 0, 0.075, 0.055)], {
    resolution: 0.028,
    blend: 0.03,
    color: LINEN,
  });
  const forearmGeometry = sculpt(
    [capsule(0, 0, 0, 0, -0.24, 0, 0.056, 0.042), ellipsoid(0, -0.3, 0.01, 0.045, 0.06, 0.04)],
    { resolution: 0.026, blend: 0.03, color: (x, y) => (y < -0.24 ? SKIN : '#7a2430') },
  );
  thiefRig.arms = [1, -1].map((side) => {
    const group = addGroup(torso, side * 0.24, 0.46, 0);
    addMesh(group, upperArmGeometry, clothMaterial);
    group.lower = addGroup(group, 0, -0.27, 0);
    addMesh(group.lower, forearmGeometry, clothMaterial);
    return group;
  });
  const thighGeometry = sculpt([capsule(0, 0, 0, 0, -0.42, 0.01, 0.105, 0.075)], {
    resolution: 0.032,
    blend: 0.03,
    color: TROUSERS,
  });
  const shinGeometry = sculpt(
    [
      capsule(0, 0, 0, 0, -0.38, -0.01, 0.075, 0.05),
      capsule(0, -0.44, -0.02, 0, -0.46, 0.12, 0.052, 0.042),
    ],
    { resolution: 0.03, blend: 0.05, color: (x, y) => (y < -0.2 ? '#7a2430' : TROUSERS) },
  );
  thiefRig.legs = [1, -1].map((side) => {
    const group = addGroup(hips, side * 0.1, -0.04, 0);
    addMesh(group, thighGeometry, clothMaterial);
    group.lower = addGroup(group, 0, -0.42, 0.01);
    addMesh(group.lower, shinGeometry, clothMaterial);
    return group;
  });
  thiefRig.scarf = [];
  let parent = addGroup(torso, 0.06, 0.6, -0.14);
  const segmentGeometry = new THREE.BoxGeometry(0.13, 0.025, 0.24);
  segmentGeometry.translate(0, 0, -0.12);
  const scarfMaterial = standardMaterial({ color: linearColor('#c4202f'), roughness: 0.8 });
  for (let i = 0; i < 5; i++) {
    addMesh(parent, segmentGeometry, scarfMaterial);
    thiefRig.scarf.push(parent);
    parent = addGroup(parent, 0, 0, -0.23);
  }
}

buildThief();

const DOWN = vec3(0, -1, 0);

export const aimArm = (index, upperDirection, lowerDirection) => {
  const arm = thiefRig.arms[index];
  const rotation = new THREE.Quaternion().setFromUnitVectors(
    DOWN,
    vec3(...upperDirection).normalize(),
  );
  arm.quaternion.copy(rotation);
  arm.lower.quaternion.copy(
    rotation
      .clone()
      .invert()
      .multiply(
        new THREE.Quaternion().setFromUnitVectors(DOWN, vec3(...lowerDirection).normalize()),
      ),
  );
};
