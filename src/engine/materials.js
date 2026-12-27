/** Matériaux partagés par tout le jeu. */
import * as THREE from 'three';
import { linearColor } from './renderer.js';
import { doorTexture, floorTexture, friezeTexture, wallTexture } from './textures.js';

export const standardMaterial = (options) =>
  new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0,
    envMapIntensity: 0.7,
    ...options,
  });

export const wallMaterial = standardMaterial({ ...wallTexture, bumpScale: 0.05 });

export const floorMaterial = standardMaterial({
  ...floorTexture,
  bumpScale: 0.03,
  roughness: 0.6,
  color: linearColor('#a58a86'),
});

export const doorMaterial = standardMaterial({ ...doorTexture, bumpScale: 0.05, roughness: 0.6 });

export const bronze = standardMaterial({
  color: linearColor('#b9803f'),
  metalness: 0.95,
  roughness: 0.34,
  envMapIntensity: 2.2,
});

export const blackStone = standardMaterial({ color: linearColor('#1d1517'), roughness: 0.4 });

export const redPaint = standardMaterial({ color: linearColor('#a3182a'), roughness: 0.55 });

export const friezeMaterial = standardMaterial({ map: friezeTexture, roughness: 0.7 });

export const hideMaterial = standardMaterial({
  vertexColors: true,
  roughness: 0.62,
  envMapIntensity: 1.1,
});

export const fleshMaterial = standardMaterial({
  vertexColors: true,
  roughness: 0.38,
  envMapIntensity: 1.2,
});

export const clothMaterial = standardMaterial({ vertexColors: true, roughness: 0.9 });
