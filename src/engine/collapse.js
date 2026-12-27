/**
 * Effondrement du grand final : tout ce qui est à plus de `uRadius` mètres de la porte tombe dans le vide.
 * Les objets sont déplacés directement par la carte graphique (vertex shader), ce qui ne coûte presque rien.
 */
import * as THREE from 'three';
import { floorMaterial } from './materials.js';

/** Au-delà de cette valeur, rien ne s'effondre. */
const INACTIVE_RADIUS = 900;
/** Côté d'une dalle, en mètres. */
const TILE = 4;

export const collapseUniforms = {
  uRadius: { value: 999 },
  uGate: { value: new THREE.Vector2() },
};

export const isCollapsing = () => collapseUniforms.uRadius.value < INACTIVE_RADIUS;

const collapsingMaterials = new Map();

/**
 * Copie d'un matériau dont les objets tombent quand le front les dépasse.
 * @param {boolean} [perVertex] vrai pour les murs, qui se tordent au lieu de tomber d'un bloc
 */
export function collapsing(material, perVertex = false) {
  const key = `${material.uuid}${perVertex}`;
  if (collapsingMaterials.has(key)) return collapsingMaterials.get(key);
  const clone = material.clone();
  clone.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, collapseUniforms);
    shader.vertexShader = /* glsl */ `
      uniform float uRadius;
      uniform vec2 uGate;
      ${shader.vertexShader.replace(
        '#include <project_vertex>',
        /* glsl */ `
        vec4 world = vec4(transformed, 1.);
        vec4 origin = vec4(0., 0., 0., 1.);
        #ifdef USE_INSTANCING
          world = instanceMatrix * world;
          origin = instanceMatrix * origin;
        #endif
        world = modelMatrix * world;
        origin = ${perVertex ? 'world' : 'modelMatrix * origin'};
        float beyond = max(distance(origin.xz, uGate) - uRadius - 1., 0.);
        beyond += beyond * .35 * sin(origin.x * .9) * cos(origin.z * .8);
        world.y -= beyond * beyond * .22;
        world.x += beyond * beyond * .012 * sin(origin.z);
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        `,
      )}
    `;
  };
  clone.customProgramCacheKey = () => `collapsing-${perVertex}`;
  collapsingMaterials.set(key, clone);
  return clone;
}

/**
 * Vrai si une dalle est tombée. Le shader du sol, plus bas, fait exactement le même calcul :
 * on tombe donc là où le sol a disparu. Toujours modifier les deux ensemble.
 */
export const isTileGone = (i, j) => {
  const jitter = i * 0.3719 + j * 0.7193 + i * j * 0.1371;
  const { x, y } = collapseUniforms.uGate.value;
  const distance = Math.hypot((i + 0.5) * TILE - x, (j + 0.5) * TILE - y);
  return distance + (jitter - Math.floor(jitter)) * 5 > collapseUniforms.uRadius.value + 4;
};

export const isGroundGone = (x, z) =>
  isCollapsing() && isTileGone(Math.floor(x / TILE), Math.floor(z / TILE));

floorMaterial.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, collapseUniforms);
  shader.vertexShader = /* glsl */ `
    varying vec2 vWorld;
    ${shader.vertexShader.replace(
      '#include <project_vertex>',
      /* glsl */ `
      #include <project_vertex>
      vWorld = (modelMatrix * vec4(transformed, 1.)).xz;
      `,
    )}
  `;
  shader.fragmentShader = /* glsl */ `
    varying vec2 vWorld;
    uniform float uRadius;
    uniform vec2 uGate;
    ${shader.fragmentShader
      .replace(
        '#include <clipping_planes_fragment>',
        /* glsl */ `
        vec2 tile = floor(vWorld / 4.);
        float jitter = fract(tile.x * .3719 + tile.y * .7193 + tile.x * tile.y * .1371);
        float beyond = distance((tile + .5) * 4., uGate) + jitter * 5. - uRadius - 4.;
        if (uRadius < 900. && beyond > 0.) discard;
        `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        if (uRadius < 900.) {
          // les dalles rougeoient avant de tomber, surtout sur leurs bords
          vec2 toEdge = abs(fract(vWorld / 4.) - .5);
          float edge = smoothstep(.44, .5, max(toEdge.x, toEdge.y));
          vec3 ember = vec3(1., .22, .04) * smoothstep(-13., 0., beyond);
          totalEmissiveRadiance += ember * (.12 + edge * 1.6);
        }
        `,
      )}
  `;
};
