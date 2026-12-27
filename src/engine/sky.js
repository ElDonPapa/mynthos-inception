import * as THREE from 'three';
import { isTouch } from '../core/device.js';
import { clamp, damp } from '../core/math.js';
import { game, mynthos, player } from '../core/state.js';
import { FOG_COLOR, linearColor, renderer, scene, vec3 } from './renderer.js';
import { NOISE } from './shaders.js';

export const FOG_NORMAL = new THREE.Color(FOG_COLOR);
export const FOG_DARK = new THREE.Color('#33101f');
export const MOON_NORMAL = linearColor('#ffe6cf');
export const MOON_DARK = linearColor('#ff9fb8');
export const MOON_DIRECTION = vec3(-0.42, 0.5, -0.76).normalize();

export const skyMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: { uTime: { value: 0 }, uMoon: { value: MOON_DIRECTION }, uDarkness: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec3 vPosition;
    void main() {
      vPosition = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vPosition;
    uniform vec3 uMoon;
    uniform float uTime, uDarkness;
    ${NOISE}
    void main() {
      vec3 direction = normalize(vPosition);
      float height = max(direction.y, 0.);
      vec3 color = mix(vec3(.56, .133, .188), vec3(.22, .03, .075), smoothstep(0., .75, height));

      // nuages qui défilent lentement
      vec2 p = direction.xz / (height + .22) * 1.6 + uTime * .01;
      float clouds = noise(p) * .5 + noise(p * 2.1 + 3.) * .28 + noise(p * 4.3) * .16;
      color += vec3(.42, .12, .1) * smoothstep(.45, .85, clouds) * (1. - height * .5);

      // lune géante, avec son halo et ses taches
      float angle = acos(clamp(dot(direction, uMoon), -1., 1.));
      float disc = smoothstep(.172, .168, angle);
      vec2 surface = direction.xy * 14.;
      color += vec3(.75, .3, .22) * exp(-angle * 5.);
      color = mix(color, vec3(.98, .9, .8) - .14 * noise(surface) - .1 * noise(surface * 2.7), disc);

      // version sombre, pour le grand final et le SSJ Black
      vec3 dark = color * vec3(.34, .16, .36) + vec3(.05, 0., .03) * smoothstep(.5, .85, clouds);
      gl_FragColor = vec4(mix(color, dark, uDarkness), 1.);
    }
  `,
});

export const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), skyMaterial);
sky.frustumCulled = false;

function lightSceneFromSky() {
  // reflets : une version simple du ciel, en couleurs unies (le shader du ciel n'est pas lisible par PMREM)
  const envScene = new THREE.Scene();
  const geometry = new THREE.SphereGeometry(50, 24, 16);
  const positions = geometry.attributes.position;
  const colors = [];
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i) / 50;
    const color = linearColor(y < -0.02 ? '#2a1216' : '#c04a48').lerp(
      linearColor('#4a1422'),
      clamp(y, 0, 1),
    );
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  envScene.add(
    new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }),
    ),
  );
  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(9, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#fff0dc' }),
  );
  moonDisc.position.copy(MOON_DIRECTION).multiplyScalar(38);
  envScene.add(moonDisc);
  const generator = new THREE.PMREMGenerator(renderer);
  scene.environment = generator.fromScene(envScene, 0.02, 0.1, 100).texture;
}

lightSceneFromSky();

scene.add(sky);
scene.add(new THREE.HemisphereLight(linearColor('#ff9a86'), linearColor('#3a1420'), 0.55));
export const moonLight = new THREE.DirectionalLight(linearColor('#ffe6cf'), 2.1);
moonLight.castShadow = true;
moonLight.shadow.mapSize.setScalar(isTouch ? 1024 : 2048);

Object.assign(moonLight.shadow.camera, {
  left: -34,
  right: 34,
  top: 34,
  bottom: -34,
  near: 10,
  far: 170,
});

moonLight.shadow.bias = -0.0006;
moonLight.shadow.normalBias = 0.06;
scene.add(moonLight, moonLight.target);

/** Assombrit le ciel, le brouillard et la lune pendant le grand final et en SSJ Black. */
export function updateSky(dt) {
  const target = game.phase === 'menu' ? 0 : mynthos.form > 3 ? 1 : game.finale ? 0.55 : 0;
  game.darkness = damp(game.darkness, target, 1.4, dt);
  skyMaterial.uniforms.uTime.value = performance.now() / 1000;
  skyMaterial.uniforms.uDarkness.value = game.darkness;
  scene.fog.color.copy(FOG_NORMAL).lerp(FOG_DARK, game.darkness);
  moonLight.color.copy(MOON_NORMAL).lerp(MOON_DARK, game.darkness);
  moonLight.intensity = 2.1 - 1.05 * game.darkness;
  // l'ombre portée ne couvre qu'une zone : elle suit l'action
  const focus = game.phase === 'menu' ? { x: 0, z: -8 } : player;
  moonLight.target.position.set(focus.x, 0, focus.z);
  moonLight.position.set(focus.x, 0, focus.z).addScaledVector(MOON_DIRECTION, 90);
}
