// GLSL for the three passes: the sky dome (a procedural gradient with a sun, a moon and stars), the
// voxel world (face-baked light plus distance fog, with an emissive channel for glowing blocks),
// and the additive glow pass that draws crystals, the gate, light shafts and the block cursor.

export const WORLD_VS = `
attribute vec3 aPos;
attribute vec3 aColor;
attribute float aGlow;
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform float uDrift;
uniform float uWrap;
varying vec3 vColor;
varying float vGlow;
varying float vFog;
void main() {
  vec3 p = aPos;
  // Only the cloud bank wraps around the sky; world geometry stays where it was built.
  p.x = mix(p.x, mod(p.x + uDrift, 150.0) - 30.0, uWrap);
  vec4 clip = uViewProj * vec4(p, 1.0);
  gl_Position = clip;
  vColor = aColor;
  vGlow = aGlow;
  vFog = length(p - uEye);
}
`;

export const WORLD_FS = `
precision mediump float;
uniform vec3 uLight;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uOpacity;
varying vec3 vColor;
varying float vGlow;
varying float vFog;
void main() {
  vec3 lit = mix(vColor * uLight, vColor * 1.22, vGlow);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * vFog * vFog);
  vec3 color = mix(lit, uFogColor, clamp(fog, 0.0, 0.92));
  gl_FragColor = vec4(color, uOpacity);
}
`;

export const SKY_VS = `
attribute vec2 aPos;
varying vec2 vNdc;
void main() {
  vNdc = aPos;
  gl_Position = vec4(aPos, 0.999, 1.0);
}
`;

export const SKY_FS = `
precision highp float;
varying vec2 vNdc;
uniform mat4 uInvViewProj;
uniform vec3 uEye;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uNight;

float hash(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

void main() {
  vec4 farPoint = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 dir = normalize(farPoint.xyz / farPoint.w - uEye);
  float h = dir.y;
  vec3 color = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.6));
  color = mix(color, uGround, clamp(-h * 4.0, 0.0, 1.0) * 0.85);

  float sunDot = max(dot(dir, uSunDir), 0.0);
  color += uSunColor * pow(sunDot, 320.0) * 2.4;
  color += uSunColor * pow(sunDot, 7.0) * 0.22;
  color += uSunColor * pow(sunDot, 1.6) * 0.05;

  float moonDot = max(dot(dir, -uSunDir), 0.0);
  color += vec3(0.85, 0.9, 1.0) * pow(moonDot, 900.0) * 1.6 * uNight;
  color += vec3(0.5, 0.62, 0.95) * pow(moonDot, 24.0) * 0.18 * uNight;

  if (h > 0.0) {
    vec3 cell = floor(dir * 260.0);
    float star = step(0.9975, hash(cell));
    float twinkle = 0.65 + 0.35 * hash(cell + 7.0);
    color += vec3(0.9, 0.94, 1.0) * star * twinkle * uNight * smoothstep(0.0, 0.25, h);
  }
  gl_FragColor = vec4(color, 1.0);
}
`;

export const GLOW_VS = `
attribute vec3 aPos;
attribute vec4 aColor;
uniform mat4 uViewProj;
varying vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

export const GLOW_FS = `
precision mediump float;
varying vec4 vColor;
void main() {
  gl_FragColor = vec4(vColor.rgb * vColor.a, vColor.a);
}
`;

export const PARTICLE_VS = `
attribute vec3 aPos;
attribute vec4 aColor;
attribute float aSize;
uniform mat4 uViewProj;
varying vec4 vColor;
void main() {
  vColor = aColor;
  vec4 clip = uViewProj * vec4(aPos, 1.0);
  gl_Position = clip;
  gl_PointSize = aSize * 320.0 / max(0.4, clip.w);
}
`;

export const PARTICLE_FS = `
precision mediump float;
varying vec4 vColor;
void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  if (dot(d, d) > 0.25) discard;
  float edge = smoothstep(0.25, 0.02, dot(d, d));
  gl_FragColor = vec4(vColor.rgb * vColor.a * edge, vColor.a * edge);
}
`;
