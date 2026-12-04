// Mirror system. For every screen pixel we trace the light path back through
// the mirror assembly: the point is repeatedly reflected across the mirror
// planes until it lands in the fundamental chamber (the region actually seen
// through the object cell). The number of reflections drives physically-
// motivated attenuation and per-bounce blur. Folding is a true reflection
// group action (dihedral D_n for two mirrors, wallpaper groups p3m1 / p4m /
// p6m for three/four-mirror prisms), so boundaries are seamless by design.
in vec2 v_uv;
out vec4 o;

uniform sampler2D u_src;
uniform vec2 u_res;
uniform float u_extent;
uniform float u_zoom;
uniform float u_tube;          // mirror assembly rotation
uniform float u_content;       // object chamber rotation (tumble)
uniform vec2 u_contentOffset;

uniform int u_structure;       // 0 radial, 1 prism
uniform float u_mirrors;
uniform vec4 u_edges[4];       // prism edge planes: normal.xy, offset
uniform int u_edgeCount;
uniform float u_bounceLen;

uniform float u_reflStrength;
uniform float u_reflBlur;
uniform float u_reflDecay;
uniform int u_layers;
uniform float u_layerSpread;

uniform float u_falloffRadius;
uniform float u_falloffCurve;
uniform float u_falloffStrength;
uniform float u_edgeAbs;

uniform float u_ca;
uniform float u_glow;
uniform float u_distortion;
uniform float u_time;
uniform float u_baseLod;
uniform float u_exposure;
uniform float u_sat;
uniform float u_bright;
uniform float u_contrast;

vec2 foldRadial(vec2 p) {
  float seg = PI / u_mirrors;
  float a = atan(p.y, p.x) - PI * 0.5 + seg * 0.5;
  a = mod(a, 2.0 * seg);
  if (a > seg) a = 2.0 * seg - a;          // reflect across the mirror plane
  a += PI * 0.5 - seg * 0.5;
  return length(p) * vec2(cos(a), sin(a));
}

vec2 foldPrism(vec2 p) {
  for (int it = 0; it < 72; it++) {
    bool moved = false;
    for (int e = 0; e < 4; e++) {
      if (e >= u_edgeCount) break;
      vec3 E = u_edges[e].xyz;
      float s = dot(p, E.xy) - E.z;
      if (s > 0.0) {
        p -= 2.0 * s * E.xy;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return p;
}

vec2 fold(vec2 p) {
  if (u_structure != 0) return foldPrism(p);
  vec2 f = foldRadial(p);
  // Beyond the chamber wall the light path reflects off the tube's inner
  // surface: a radial mirror keeps the sample inside the object cell.
  const float E = 1.32;
  float r = length(f);
  if (r > E) {
    float r2 = E - abs(mod(r, 2.0 * E) - E);
    f *= r2 / r;
  }
  return f;
}

vec2 toUV(vec2 q) {
  return q / (2.0 * u_extent) + 0.5;
}

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  float minRes = min(u_res.x, u_res.y);
  vec2 sp = (gl_FragCoord.xy - 0.5 * u_res) / (0.5 * minRes);   // screen units
  float rS = length(sp);

  vec2 p = sp / u_zoom;
  // Liquid lens: radially-symmetric breathing + gentle radius-dependent twist.
  // Both commute with rotations, so the n-fold symmetry is preserved.
  float rr = length(p);
  p *= 1.0 + u_distortion * 0.09 * sin(rr * 5.5 - u_time * 0.9);
  p = rot(u_distortion * 0.45 * sin(rr * 1.7 - u_time * 0.35)) * p;

  // Into the mirror-assembly frame.
  p = rot(-u_tube) * p;
  float rp = length(p);

  vec2 q = fold(p);
  q = rot(-u_content) * q + u_contentOffset;

  // Reflection depth (continuous so that attenuation has no seams).
  float bounces = rp / u_bounceLen;
  float att = pow(u_reflStrength, min(bounces, 1.0)) *
              pow(1.0 - 0.55 * u_reflDecay, max(bounces - 1.0, 0.0));
  float lod = u_baseLod + u_reflBlur * bounces * 1.15;

  // Chromatic aberration along the source radial direction (also symmetric).
  vec2 cdir = q * u_ca * 0.022;
  vec2 uv = toUV(q);
  vec3 col;
  col.r = textureLod(u_src, toUV(q + cdir), lod).r;
  col.g = textureLod(u_src, uv, lod).g;
  col.b = textureLod(u_src, toUV(q - cdir), lod).b;
  col *= att;

  // Ghost layers: secondary images from the back surface of glass mirrors.
  for (int i = 1; i < 4; i++) {
    if (i >= u_layers) break;
    float k = float(i);
    vec2 pl = rot(u_layerSpread * 0.3 * k) * p * (1.0 + u_layerSpread * 0.2 * k);
    vec2 ql = rot(-u_content) * fold(pl) + u_contentOffset;
    vec3 gcol = textureLod(u_src, toUV(ql), lod + 0.5 + k * 0.45).rgb;
    float w = 0.24 * pow(u_reflStrength, k + 1.0) * pow(0.7, k) * (0.5 + 0.5 * u_layerSpread);
    col += gcol * w * att;
  }

  // Bloom-like glow from the mip chain of the source.
  vec3 g1 = textureLod(u_src, uv, 4.0).rgb;
  vec3 g2 = textureLod(u_src, uv, 6.0).rgb;
  col += (max(g1 - 0.55, 0.0) * 1.3 + max(g2 - 0.4, 0.0) * 0.7 + g2 * 0.06) * u_glow * att;

  // Radial reflection falloff (adjustable curve) & tube-wall absorption.
  float fr = clamp(rS / u_falloffRadius, 0.0, 1.0);
  float fall = 1.0 - u_falloffStrength * pow(fr, u_falloffCurve);
  fall *= 1.0 - u_edgeAbs * smoothstep(0.55, 1.45, rS) * 0.85;
  col *= fall;

  // Tone mapping & grading.
  col = aces(col * u_exposure);
  col = (col - 0.5) * u_contrast + 0.5;
  float l = luma(col);
  col = mix(vec3(l), col, u_sat);
  col *= u_bright;

  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
