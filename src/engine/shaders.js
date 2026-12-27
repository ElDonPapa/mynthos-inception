/** Morceaux de GLSL partagés par les effets lumineux. */

/** Bruit fluide entre 0 et 1, pour les nuages et les flammes. */
export const NOISE = /* glsl */ `
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(
      mix(hash(i), hash(i + vec2(1, 0)), f.x),
      mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
      f.y
    );
  }
`;

/**
 * Sommet standard d'un effet : transmet la position dans la texture, l'orientation de la surface
 * et la direction de la caméra, pour faire briller le centre ou les bords.
 */
export const GLOW_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-viewPosition.xyz);
    gl_Position = projectionMatrix * viewPosition;
  }
`;

/** À mettre en tête d'un fragment shader utilisé avec GLOW_VERTEX. */
export const GLOW_VARYINGS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  float facing() {
    return dot(normalize(vNormal), normalize(vView));
  }
`;
