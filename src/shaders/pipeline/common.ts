export const pipelineVertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** Preamble shared by every stage fragment shader. */
export const stagePreamble = `
precision highp float;
uniform sampler2D tInput;
uniform vec2 uResolution;
uniform float uTime;
varying vec2 vUv;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float rand(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
vec2 rand2(vec2 c) { return vec2(rand(c + vec2(13.1, 91.7)), rand(c + vec2(71.7, 29.3))); }
`;

export const presentFragmentShader = `
precision highp float;
uniform sampler2D tInput;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(tInput, vUv); }
`;

/**
 * Per-pixel "where in the source image is this pixel" map, carried alongside the colour
 * so stages like Dither can lay their pattern in image space (following zoom and waves,
 * as the legacy shader did). Packed as 16-bit u/v in RGBA8; sample with nearest filtering.
 */
export const uvMapHelpers = `
uniform sampler2D tUv;
vec4 encodeUv(vec2 uv) {
  uv = floor(clamp(uv, 0.0, 1.0) * 65535.0 + 0.5);
  vec2 hi = floor(uv / 256.0);
  return vec4(hi.x, uv.x - hi.x * 256.0, hi.y, uv.y - hi.y * 256.0) / 255.0;
}
vec2 decodeUv(vec4 c) {
  c = floor(c * 255.0 + 0.5);
  return vec2(c.r * 256.0 + c.g, c.b * 256.0 + c.a) / 65535.0;
}
// Smooth lookup between map texels (decoded first, then blended), so sub-pixel moves such as a
// small wave are kept exactly instead of snapping to whole pixels.
vec2 sampleUvMap(vec2 uv) {
  vec2 px = uv * uResolution - 0.5;
  vec2 f = fract(px);
  vec2 t = 1.0 / uResolution;
  vec2 base = (floor(px) + 0.5) * t;
  vec2 a = decodeUv(texture2D(tUv, base));
  vec2 b = decodeUv(texture2D(tUv, base + vec2(t.x, 0.0)));
  vec2 c = decodeUv(texture2D(tUv, base + vec2(0.0, t.y)));
  vec2 d = decodeUv(texture2D(tUv, base + t));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

export const identityUvFragmentShader = `${stagePreamble}${uvMapHelpers}
void main() { gl_FragColor = encodeUv(vUv); }
`;
