/** Le moteur de rendu, la scène et la caméra three.js. */
import * as THREE from 'three';
import { byId } from '../core/dom.js';

export let renderer;

try {
  renderer = new THREE.WebGLRenderer({ canvas: byId('scene'), antialias: true });
} catch (error) {
  byId('intro-text').textContent =
    "La 3D n'a pas pu démarrer. Active WebGL ou essaie un autre navigateur.";
  byId('start-button').hidden = true;
  throw error;
}

renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 700);
export const FOG_COLOR = '#8f2230';
scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0125);

export const linearColor = (hex) => new THREE.Color(hex).convertSRGBToLinear();

export const vec3 = (x, y, z) => new THREE.Vector3(x, y, z);
