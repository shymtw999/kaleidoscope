// Object chamber: loose geometric pieces rendered with a physically-motivated
// surface model on top of the backplate. Output is the "original" image that
// the mirror system folds. All maths happens in SOURCE space.
in vec2 v_uv;
out vec4 o;

#define MAX_SHAPES 64

uniform sampler2D u_bg;
uniform sampler2D u_flow;
uniform float u_encoded;
uniform float u_extent;
uniform float u_srcRes;
uniform float u_time;     // integrated flow time
uniform float u_rtime;    // real time

uniform vec4 u_sA[MAX_SHAPES]; // animated centre x, y, size, angle  (CPU-integrated)
uniform vec4 u_sB[MAX_SHAPES]; // type*16 + param, breathe, seed, colorT
// (two arrays = 128 vectors: fits WebGL2's guaranteed 224 fragment uniform vectors)
uniform int u_count;
uniform float u_softness;
uniform float u_fluidity;
uniform float u_wave;

// Mirror-aware culling: only the fundamental region is ever seen.
uniform int u_cullMode;        // 0 none, 1 radial wedge, 2 prism cell
uniform float u_cullSeg;
uniform float u_cullRot;
uniform vec2 u_cullPan;
uniform vec4 u_cullEdges[4];
uniform int u_cullEdgeCount;
uniform float u_cullMargin;

// material params
uniform float u_transparency;
uniform float u_opacity;
uniform float u_reflection;
uniform float u_refraction;
uniform float u_roughness;
uniform float u_metallic;
uniform float u_gloss;
uniform float u_emission;
uniform float u_glitterDensity;
uniform float u_glitterSize;
uniform float u_irid;
uniform float u_texScale;
// material traits
uniform int u_profile;
uniform int u_pattern;
uniform float u_bevel;
uniform float u_tint;
uniform float u_dispersion;
uniform float u_subsurface;
uniform float u_sheen;
uniform float u_facets;
uniform float u_matFlow;

uniform vec3 u_lightDir;
uniform vec3 u_keyColor;
uniform vec3 u_lightColor;
uniform float u_lightIntensity;
uniform float u_absorption;

// ───────────────────────── SDFs (unit-sized, negative inside) ─────────────
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdEqTri(vec2 p, float r) {
  const float k = 1.7320508;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
  p.x -= clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}
float ndot(vec2 a, vec2 b) { return a.x * b.x - a.y * b.y; }
float sdRhombus(vec2 p, vec2 b) {
  p = abs(p);
  float h = clamp(ndot(b - 2.0 * p, b) / dot(b, b), -1.0, 1.0);
  float d = length(p - 0.5 * b * vec2(1.0 - h, 1.0 + h));
  return d * sign(p.x * b.y + p.y * b.x - b.x * b.y);
}
float sdNgon(vec2 p, float r, float n) {
  float an = TAU / n;
  float he = r * tan(0.5 * an);
  p = -p.yx;
  float bn = an * floor((atan(p.y, p.x) + 0.5 * an) / an);
  vec2 cs = vec2(cos(bn), sin(bn));
  p = mat2(cs.x, -cs.y, cs.y, cs.x) * p;
  return length(p - vec2(r, clamp(p.y, -he, he))) * sign(p.x - r);
}
float sdStar(vec2 p, float r, float n, float m) {
  float an = PI / n;
  float en = PI / m;
  vec2 acs = vec2(cos(an), sin(an));
  vec2 ecs = vec2(cos(en), sin(en));
  float bn = mod(atan(p.x, p.y), 2.0 * an) - an;
  p = length(p) * vec2(cos(bn), abs(sin(bn)));
  p -= r * acs;
  p += ecs * clamp(-dot(p, ecs), 0.0, r * acs.y / ecs.y);
  return length(p) * sign(p.x);
}

float shapeSDF(int type, vec2 p, float prm, float seed) {
  if (type == 0) return length(p) - 0.95;
  if (type == 1) return sdEqTri(p * vec2(1.0, prm), 0.95);
  if (type == 2) return sdBox(p, vec2(0.78)) - 0.04;
  if (type == 3) return sdBox(p, vec2(1.0, prm)) - 0.03;
  if (type == 4) return sdRhombus(p, vec2(0.62, 1.0));
  if (type == 5) return sdNgon(p, 0.85, 6.0);
  if (type == 6) return sdNgon(p, 0.82, 5.0);
  if (type == 7) return sdStar(p, 1.0, prm, mix(2.2, 3.4, seed));
  if (type == 8) return sdNgon(p, 0.88, prm);
  if (type == 9) {
    float l = length(p);
    float a = atan(p.y, p.x);
    float k = 1.0 / prm;
    float t = l / k - a / TAU + seed;
    float f = abs(fract(t) - 0.5) * k;
    float d = f - k * (0.12 + 0.16 * l);
    return max(d, l - 1.0);
  }
  if (type == 10) {
    float l = length(p);
    float a = atan(p.y, p.x);
    float w = u_time * 0.35 * u_matFlow;
    float r = 0.76 + 0.11 * sin(3.0 * a + seed * 31.0 + w) + 0.07 * sin(5.0 * a + seed * 17.0 - w * 1.3) + 0.04 * sin(2.0 * a + seed * 9.0 + w * 0.7);
    return (l - r) * 0.85;
  }
  // abstract fragment: random convex shard (intersection of half-planes)
  float d = -1e5;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float h = fract(sin(seed * 91.7 + fi * 13.13) * 43758.5453);
    float ang = (fi + h * 0.6) * TAU / 5.0 + seed * 6.0;
    float off = 0.45 + 0.5 * fract(h * 7.31);
    d = max(d, dot(p, vec2(cos(ang), sin(ang))) - off);
  }
  return d;
}

vec2 flowVel(vec2 uv) {
  vec4 c = texture(u_flow, uv);
  return u_encoded > 0.5 ? c.xy * 2.0 - 1.0 : c.xy;
}

vec3 envMap(vec3 R, float rough) {
  // Dark studio with coloured bounce cards and soft-boxes: gives glass and
  // metal crisp, high-contrast reflections instead of a milky veil.
  float y = R.y * 0.5 + 0.5;
  vec3 sky = mix(pal(0.02) * 0.12, pal(0.55) * 0.35 + 0.03, smoothstep(0.1, 1.0, y));
  float ang = atan(R.y, R.x);
  float card = smoothstep(0.55, 1.0, sin(ang * 3.0 + 0.7) * 0.5 + 0.5);
  sky += pal(ang / TAU + 0.3) * (0.12 + 0.5 * card) * (1.0 - abs(R.z));
  // Studio soft-box aligned with the key light + back-light glow.
  vec3 L = normalize(u_lightDir);
  float box = pow(max(dot(R, L), 0.0), mix(26.0, 3.0, rough));
  sky += u_keyColor * box * 1.8;
  // second, cooler fill box from the opposite side
  float box2 = pow(max(dot(R, normalize(vec3(-L.x, -L.y * 0.5, L.z))), 0.0), mix(40.0, 4.0, rough));
  sky += mix(u_keyColor, pal(0.6), 0.5) * box2 * 0.7;
  sky += u_lightColor * u_lightIntensity * 0.35 * smoothstep(0.2, 1.0, 1.0 - R.z);
  // Ring light reflection (gives metals and glass a crisp signature).
  float ring = smoothstep(0.08 + rough * 0.3, 0.0, abs(length(R.xy) - 0.62));
  sky += u_keyColor * ring * 0.5 * (1.0 - rough);
  return sky;
}

float cullDistance(vec2 p) {
  vec2 f = rot(u_cullRot) * (p - u_cullPan);
  if (u_cullMode == 1) {
    float r = length(f);
    float a = atan(f.y, f.x) - PI * 0.5;
    a = mod(a + PI, TAU) - PI;
    float out_ = max(abs(a) - u_cullSeg * 0.5, 0.0);
    return out_ >= PI * 0.5 ? r : r * sin(out_);
  }
  float d = -1e5;
  for (int e = 0; e < 4; e++) {
    if (e >= u_cullEdgeCount) break;
    d = max(d, dot(f, u_cullEdges[e].xy) - u_cullEdges[e].z);
  }
  return d;
}

void main() {
  vec2 p = (v_uv * 2.0 - 1.0) * u_extent;
  float px = 2.0 * u_extent / u_srcRes;
  float T = u_time;

  if (u_cullMode != 0 && cullDistance(p) > u_cullMargin) {
    o = vec4(texture(u_bg, v_uv).rgb, 1.0);
    return;
  }

  // ── Liquid deformation of the chamber contents ──
  vec2 fv = flowVel(v_uv);
  vec2 warp = vec2(fbm3(p * 1.6 + vec2(0.0, T * 0.31)), fbm3(p * 1.6 + vec2(5.2, -T * 0.27))) - 0.5;
  vec2 pw = p + warp * u_fluidity * 0.16 * u_matFlow + fv * 0.34;
  float rw = length(pw);
  pw += (rw > 1e-4 ? pw / rw : vec2(0.0)) * sin(rw * 11.0 - T * 2.2) * u_wave * 0.03 * u_matFlow;

  vec3 bgc = texture(u_bg, v_uv).rgb;
  vec3 acc = bgc;
  vec3 halo = vec3(0.0);

  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 L = normalize(u_lightDir);
  vec3 H = normalize(L + V);

  for (int i = 0; i < MAX_SHAPES; i++) {
    if (i >= u_count) break;
    vec4 A = u_sA[i];
    vec4 B = u_sB[i];
    float typeF = floor(B.x / 16.0);
    float prm = B.x - typeF * 16.0;
    float s = A.z;
    vec2 d0 = pw - A.xy;
    float reach = s * 1.45 + (u_emission > 0.05 ? s * 0.9 * u_emission : 0.0) + 0.02;
    if (dot(d0, d0) > reach * reach) continue;

    float ang = A.w;
    // Jelly/liquid pieces breathe (non-uniform scale) instead of staying rigid.
    float breathe = B.y;
    vec2 lp = rot(-ang) * d0 / s;
    lp *= vec2(breathe, 1.0 / breathe);

    int type = int(typeF + 0.5);
    float d = shapeSDF(type, lp, prm, B.z);

    // Emission halo outside the body (neon glow, emissive glass).
    if (d > 0.0) {
      if (u_emission > 0.01) {
        float hk = u_pattern == 14 ? 9.0 : 16.0;
        halo += pal(B.w) * u_emission * u_emission * exp(-d * hk) * 0.55 * u_opacity;
      }
      float aa0 = px / s * 1.5 + u_softness * 0.4;
      if (d > aa0) continue;
    }

    float aa = px / s * 1.2 + u_softness * 0.4;
    float cov = 1.0 - smoothstep(-aa, aa, d);
    if (cov <= 0.002) continue;

    // SDF gradient → surface slope direction (world space)
    const float e = 0.015;
    float dx = shapeSDF(type, lp + vec2(e, 0.0), prm, B.z) - d;
    float dy = shapeSDF(type, lp + vec2(0.0, e), prm, B.z) - d;
    vec2 g = vec2(dx, dy);
    g = length(g) > 1e-6 ? normalize(g) : vec2(0.0);
    vec2 gW = rot(ang) * g;

    float t = max(-d, 0.0);
    float tb = clamp(t / max(u_bevel, 1e-3), 0.0, 1.0);
    float thick = 0.5;
    float facetId = B.z;

    // ── Surface profile → normal ──
    vec3 N = vec3(0.0, 0.0, 1.0);
    // Spherical-cap slope: steep at the rim, flat at the crown.
    float u1 = 1.0 - tb;
    float capSlope = min(4.0, u1 / sqrt(max(1.0 - u1 * u1, 0.004)));
    if (u_profile == 0) {            // dome (glass, stone)
      N.xy = gW * capSlope * 0.85;
      thick = 0.25 + 0.75 * sqrt(tb);
    } else if (u_profile == 1) {     // faceted cut (crystal, gemstone)
      float F = u_facets;
      float a = atan(lp.y, lp.x);
      float ring = tb < 0.45 ? 0.0 : 1.0;
      float sec = (floor(a / (TAU / F) + ring * 0.5) + 0.5 - ring * 0.5) * (TAU / F);
      vec2 fd = rot(ang) * vec2(cos(sec), sin(sec));
      facetId = fract(sin(sec * 12.9898 + ring * 78.233 + B.z * 43.0) * 43758.5453);
      float tilt = tb < 0.45 ? 1.05 : (tb < 1.0 ? 0.42 : 0.0);
      N.xy = fd * tilt;
      thick = 0.4 + 0.6 * tb;
    } else if (u_profile == 2) {     // cloth drape
      vec2 tp = lp * u_texScale;
      float fold = sin(tp.x * 3.0 + sin(tp.y * 2.0 + T * 0.5 * u_matFlow) * 1.5 + B.z * 6.0);
      N.xy = gW * pow(1.0 - tb, 2.0) * 0.8 + rot(ang) * vec2(fold * 0.45, 0.0);
      thick = 0.3;
    } else if (u_profile == 3) {     // pillow (jelly, resin, pearl, liquid metal)
      N.xy = gW * (capSlope * 0.6 + pow(u1, 0.75) * 0.6);
      thick = 0.3 + 0.7 * pow(tb, 0.5);
    } else if (u_profile == 4) {     // bevelled slab (acrylic, marble, metal)
      N.xy = gW * (1.0 - smoothstep(0.7, 1.0, tb)) * 1.1;
      thick = 0.6;
    } else if (u_profile == 5) {     // flat film
      N.xy = gW * (1.0 - smoothstep(0.0, 0.35, tb)) * 0.55;
      thick = 0.15;
    } else {                         // neon tube along the outline
      float tw = 0.16;
      float across = (t - tw) / tw;
      N.xy = gW * clamp(-across, -1.0, 1.0) * 1.2 * step(abs(across), 1.2);
      thick = 0.2;
    }

    // ── Base colour & micro-pattern ──
    vec3 alb = pal(B.w);
    float rough = u_roughness;
    float metal = u_metallic;
    float film = B.z * 0.6 + t * 0.4;
    vec3 emis = vec3(0.0);
    float aniso = 0.0;
    vec2 tang = rot(ang) * vec2(1.0, 0.0);
    float alphaMul = 1.0;
    float frost = 0.0;
    vec2 tp = lp * u_texScale;

    if (u_pattern == 1) {            // frost
      vec2 nn = vec2(vnoise(tp * 38.0 + B.z * 10.0), vnoise(tp * 38.0 + 7.7)) - 0.5;
      N.xy += nn * (0.25 + rough * 0.6);
      frost = 1.0;
    } else if (u_pattern == 2) {     // silk
      float w = sin(tp.x * 2.4 + sin(tp.y * 2.8 + T * 0.6 * u_matFlow) * 1.4 + B.z * 6.0);
      tang = rot(ang) * normalize(vec2(1.0, cos(tp.y * 2.8 + T * 0.6) * 0.7));
      aniso = 1.0;
      alb = mix(alb, pal(B.w + 0.12), 0.4 * (w * 0.5 + 0.5));
      alb *= 0.93 + 0.07 * sin(tp.x * 260.0) * sin(tp.y * 260.0);
    } else if (u_pattern == 3) {     // satin
      float band = sin(tp.y * 5.0 + vnoise(tp * 1.8 + T * 0.1) * 3.5 + T * 0.35 * u_matFlow);
      N.xy += rot(ang) * vec2(0.0, band * 0.38);
      tang = rot(ang) * vec2(1.0, 0.0);
      aniso = 0.8;
      alb *= 0.9 + 0.1 * band;
    } else if (u_pattern == 4) {     // thread
      float wob = vnoise(tp * vec2(1.0, 7.0) + B.z * 4.0) * 0.35;
      float f = sin((tp.x + wob) * 95.0);
      float stripe = smoothstep(-0.2, 1.0, f);
      float lane = floor((tp.x + wob) * 7.0);
      alb = mix(alb, pal(B.w + hash12(vec2(lane, B.z * 99.0)) * 0.35), 0.5);
      alb *= 0.45 + 0.55 * stripe;
      N.xy += rot(ang) * vec2(cos((tp.x + wob) * 95.0) * 0.55, 0.0);
      tang = rot(ang) * vec2(0.0, 1.0);
      aniso = 1.0;
      alphaMul = 0.55 + 0.45 * stripe;
    } else if (u_pattern == 5) {     // feather
      float rachis = exp(-abs(lp.x) * 30.0);
      float barb = fract((abs(lp.x) * 1.3 - lp.y) * 16.0 * u_texScale + vnoise(lp * 5.0) * 0.6);
      float line = smoothstep(0.0, 0.2, barb) * smoothstep(0.75, 0.35, barb);
      float edgeFray = smoothstep(0.0, 0.45, t);
      alphaMul = mix(line, 1.0, edgeFray * 0.6 + rachis);
      alb = mix(alb, pal(B.w + 0.22 + lp.y * 0.15), 0.35 + 0.3 * lp.y) + rachis * 0.3;
      film += lp.y * 0.6 + barb * 0.2;
      tang = rot(ang) * normalize(vec2(sign(lp.x) * 1.3, -1.0));
      aniso = 0.6;
    } else if (u_pattern == 6) {     // marble
      float n = fbm(tp * 2.0 + B.z * 10.0);
      float v = abs(sin((tp.x + tp.y) * 2.2 + n * 7.5));
      float vein = 1.0 - pow(v, 0.12);
      float fine = 1.0 - pow(abs(sin(tp.x * 6.0 - tp.y * 4.0 + n * 12.0)), 0.06);
      vec3 stoneW = mix(vec3(0.94, 0.93, 0.9), alb, 0.22);
      alb = mix(stoneW, alb * 0.3, clamp(vein * 1.4 + fine * 0.35, 0.0, 1.0));
    } else if (u_pattern == 7) {     // stone
      float n = fbm(tp * 4.5 + B.z * 20.0);
      float speck = step(0.9, hash12(floor(tp * 55.0)));
      alb = mix(alb * 0.25 + 0.12, alb * 0.6 + 0.18, n) * (1.0 - speck * 0.45) + speck * 0.12 * step(0.5, hash12(floor(tp * 55.0) + 3.0));
      N.xy += (vec2(vnoise(tp * 22.0), vnoise(tp * 22.0 + 5.0)) - 0.5) * 0.7;
    } else if (u_pattern == 8) {     // liquid metal ripples
      vec2 q = tp * 1.8 + vec2(T * 0.25, -T * 0.2) * u_matFlow;
      N.xy += (vec2(fbm3(q), fbm3(q + 5.2)) - 0.5) * 1.6;
      alb = mix(vec3(0.86, 0.88, 0.92), alb, 0.3);
    } else if (u_pattern == 9) {     // oil slick
      film = fbm(tp * 1.4 + vec2(T * 0.18, -T * 0.13) * u_matFlow + B.z * 7.0) * 2.2 + t * 0.6;
      alb = alb * 0.12 + 0.02;
    } else if (u_pattern == 10) {    // holographic diffraction grating
      float gr = dot(pw, vec2(0.8, 0.6)) * 9.0 * u_texScale + dot(N.xy, vec2(1.0)) * 1.5 + u_lightDir.x * 1.5 - u_lightDir.y;
      vec3 spec = hue2rgb(fract(gr));
      float lines = 0.85 + 0.15 * sin(dot(tp, vec2(1.0, 1.0)) * 140.0);
      alb = mix(alb, spec, 0.7) * lines;
      film = gr * 0.5;
      emis += spec * 0.1;
    } else if (u_pattern == 12) {    // pearl nacre
      film = 0.35 + 0.2 * fbm(tp * 3.5 + B.z * 4.0) + tb * 0.25;
      alb = mix(vec3(0.95, 0.92, 0.9), alb, 0.25);
    } else if (u_pattern == 13) {    // brushed metal
      float st = vnoise(vec2(length(lp) * 160.0 * u_texScale, B.z * 50.0));
      alb *= 0.82 + 0.25 * st;
      tang = rot(ang) * vec2(-lp.y, lp.x) / max(length(lp), 1e-3);
      aniso = 0.9;
    } else if (u_pattern == 14) {    // neon tube core
      float core = exp(-abs(t - 0.16) * 22.0);
      emis += mix(alb, vec3(1.0), 0.6 * core) * core * 2.2 * u_emission;
      alphaMul = 0.35 + 0.65 * smoothstep(0.0, 0.6, core);
    } else if (u_pattern == 15) {    // crystal inclusions
      float w = fbm(tp * 2.6 + B.z * 7.0);
      emis += vec3(1.0) * smoothstep(0.6, 0.82, w) * 0.08;
      float spk = step(0.985, hash12(floor(tp * 40.0)));
      emis += vec3(1.0) * spk * 0.25;
    } else if (u_pattern == 16) {    // resin bubbles
      vec2 g2 = tp * 5.0 + B.z * 13.0;
      vec2 id = floor(g2);
      vec2 f = fract(g2) - 0.5;
      vec3 h = hash32(id);
      float rr = 0.08 + 0.15 * h.z;
      float bd = length(f - (h.xy - 0.5) * 0.5);
      float bub = smoothstep(rr, rr - 0.04, bd) * step(0.55, h.x);
      float rim = bub * smoothstep(rr * 0.5, rr, bd);
      emis += vec3(1.0) * rim * 0.25;
      N.xy += (f - (h.xy - 0.5) * 0.5) * bub * 4.0;
    }

    N = normalize(N);
    float NdV = clamp(N.z, 0.0, 1.0);
    float NdL = max(dot(N, L), 0.0);

    // ── Transmission: refraction (+ dispersion) through the body ──
    vec2 off = N.xy * u_refraction * 0.2 * (0.35 + thick);
    float lod = rough * 3.5 + frost * (1.5 + rough * 2.5);
    vec2 uvo = v_uv + off / (2.0 * u_extent);
    vec3 refr;
    if (u_dispersion > 0.01) {
      vec2 dsp = off / (2.0 * u_extent) * u_dispersion * 0.35;
      refr = vec3(textureLod(u_bg, uvo - dsp, lod).r, textureLod(u_bg, uvo, lod).g, textureLod(u_bg, uvo + dsp, lod).b);
    } else {
      refr = textureLod(u_bg, uvo, lod).rgb;
    }
    // Keep the pieces lying underneath (unrefracted) while bending the backplate.
    vec3 behind = max(refr + (acc - bgc) * 0.9, 0.0);
    // Beer–Lambert absorption: thicker & more absorbent → deeper colour.
    vec3 absorbCol = exp(-(1.0 - clamp(alb, 0.0, 1.0)) * u_tint * (1.2 + 3.0 * u_absorption) * (0.4 + thick));
    vec3 trans = behind * absorbCol;
    // Lens focusing: domed/clear bodies concentrate the back-light (caustic brightening).
    vec3 backL = u_lightColor * u_lightIntensity;
    trans += backL * absorbCol * (0.12 + u_refraction * 0.35) * (0.5 + 0.5 * (1.0 - tb));
    // Sub-surface: back-light diffusing inside the body.
    vec3 sss = alb * u_subsurface * (u_lightColor * u_lightIntensity * 0.55 + 0.08) * (0.6 + 0.4 * thick);
    trans += sss * 0.6;

    vec3 diffuse = alb * (0.12 + 0.88 * NdL) * u_keyColor + alb * 0.06 + sss;
    diffuse *= 1.0 - metal * 0.92;
    vec3 body = mix(diffuse, trans, u_transparency);

    // ── Reflection: Fresnel environment + specular highlight ──
    float fres = pow(1.0 - NdV, 5.0);
    vec3 F0 = mix(vec3(0.04), alb, metal);
    vec3 F = F0 + (1.0 - F0) * fres;
    vec3 R = reflect(-V, N);
    vec3 env = envMap(R, rough);
    float ex = exp2(9.0 * (1.0 - rough) + 1.5);
    float NdH = max(dot(N, H), 0.0);
    float spec = pow(NdH, ex) * (ex + 8.0) / 60.0 + pow(NdH, 18.0) * 0.18 * (1.0 - rough);
    if (aniso > 0.0) {
      vec3 T3 = normalize(vec3(tang, 0.0));
      float TdH = dot(T3, H);
      float kk = pow(sqrt(max(1.0 - TdH * TdH, 0.0)), ex * 0.25 + 4.0) * 0.9;
      spec = mix(spec, kk, aniso);
    }
    spec = min(spec, 6.0);
    vec3 refl = env * F * u_reflection * (0.4 + 0.6 * (1.0 - rough * 0.6));
    // Energy conservation: light that reflects does not transmit/diffuse.
    body *= 1.0 - clamp(luma(F) * u_reflection, 0.0, 0.95);
    vec3 hl = spec * u_gloss * u_keyColor * mix(vec3(1.0), alb, metal) * 0.55;

    // Gem "fire": dispersion splits the reflected/refracted key light into spectral flashes.
    if (u_dispersion > 0.2) {
      float fl = pow(max(dot(R, L), 0.0), 4.0) + pow(1.0 - NdV, 2.0) * 0.5;
      vec3 fire = hue2rgb(fract(facetId * 3.0 + dot(N.xy, L.xy) * 1.5 + u_rtime * 0.03));
      refl += fire * fl * u_dispersion * u_refraction * 0.9 * u_keyColor;
    }

    // Thin-film iridescence on the reflected light.
    float filmT = film + 0.25 + 0.15 * sin(T * 0.4 + B.z * 9.0);
    vec3 ir = thinFilm(NdV, filmT);
    float irAmt = u_irid;
    refl = mix(refl, (refl + 0.12) * ir * 1.9, irAmt);
    body = mix(body, body * mix(vec3(1.0), ir * 1.6, 0.45), irAmt * (u_pattern == 9 ? 1.0 : 0.35));

    // Cloth sheen
    vec3 sh = u_sheen * pow(1.0 - NdV, 2.5) * mix(alb, vec3(1.0), 0.4) * 0.6 * u_keyColor;

    // Glitter flakes — independent micro-facets catching the key light.
    vec3 glit = vec3(0.0);
    if (u_glitterDensity > 0.01) {
      float gsz = mix(150.0, 30.0, u_glitterSize) / max(u_texScale, 0.2);
      vec2 g2 = pw * gsz;
      vec2 id = floor(g2);
      vec2 f = fract(g2) - 0.5;
      vec3 h = hash32(id);
      if (h.z < u_glitterDensity) {
        vec3 fn = normalize(vec3((h.xy - 0.5) * 1.6, 1.0));
        float sparkle = pow(max(dot(fn, H), 0.0), 140.0);
        float tw = 0.55 + 0.45 * sin(u_rtime * (2.0 + h.x * 4.0) + h.y * 40.0);
        float flake = smoothstep(0.42, 0.2, length(f));
        vec3 gc = mix(mix(alb, vec3(1.0), 0.55), hue2rgb(h.x), u_irid * 0.6);
        glit = gc * flake * (sparkle * 9.0 * tw + 0.12) * u_glitterDensity;
      }
    }

    vec3 em = alb * u_emission * 1.3 + emis;

    vec3 col = body + refl + hl + sh + glit + em;
    float a = cov * u_opacity * clamp(alphaMul, 0.0, 1.0);
    acc = mix(acc, col, a);
  }

  acc += halo;
  o = vec4(max(acc, 0.0), 1.0);
}
