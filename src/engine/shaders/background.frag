// Background / backplate of the object chamber, rendered in SOURCE space.
// Layers: built-in background → backlight (central light) → uploaded image.
// Everything here later passes through the mirror fold.
in vec2 v_uv;
out vec4 o;

uniform float u_extent;
uniform float u_time;      // integrated flow time
uniform float u_rtime;     // real time
uniform int u_bgType;
uniform float u_bgIntensity;
uniform vec2 u_gradDir;

uniform sampler2D u_flow;
uniform float u_encoded;
uniform float u_fluidity;
uniform float u_wave;
uniform float u_matFlow;

uniform sampler2D u_image;
uniform float u_hasImage;
uniform float u_imgAspect;
uniform vec4 u_imgXf;      // scale, rotation(rad), offX, offY
uniform float u_imgOpacity;
uniform float u_imgBlur;

uniform vec3 u_lightColor;
uniform float u_lightIntensity;
uniform float u_lightSpread;
uniform float u_lightSoftness;
uniform float u_centerBrightness;
uniform float u_absorption;

vec2 flowVel(vec2 uv) {
  vec4 c = texture(u_flow, uv);
  return u_encoded > 0.5 ? c.xy * 2.0 - 1.0 : c.xy;
}

vec3 starfield(vec2 p) {
  vec3 col = vec3(0.0);
  for (int layer = 0; layer < 3; layer++) {
    float sc = 14.0 + float(layer) * 13.0;
    vec2 g = p * sc + float(layer) * 17.3;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    vec3 h = hash32(id);
    vec2 off = (h.xy - 0.5) * 0.7;
    float d = length(f - off);
    float tw = 0.6 + 0.4 * sin(u_rtime * (1.0 + h.z * 3.0) + h.x * 20.0);
    float star = smoothstep(0.06 + 0.04 * h.z, 0.0, d) * step(0.72, h.z) * tw;
    col += mix(vec3(1.0), pal(h.x), 0.4) * star * (1.2 - float(layer) * 0.3);
  }
  float neb = fbm(p * 1.3 + vec2(u_time * 0.02, 0.0));
  col += pal(0.25 + neb * 0.4) * pow(neb, 3.0) * 0.55;
  return col;
}

vec3 liquid(vec2 p) {
  // iq-style domain warping
  float t = u_time * 0.12;
  vec2 q = vec2(fbm(p * 1.1 + vec2(0.0, t)), fbm(p * 1.1 + vec2(5.2, 1.3 - t)));
  vec2 r = vec2(fbm(p * 1.1 + 3.2 * q + vec2(1.7, 9.2) + t * 0.7), fbm(p * 1.1 + 3.2 * q + vec2(8.3, 2.8) - t * 0.5));
  float f = fbm(p * 1.1 + 3.0 * r);
  vec3 c = pal(f * 1.2 + q.x * 0.6 + 0.1);
  c *= 0.12 + 1.25 * f * f * f;
  c += pal(r.y + 0.4) * 0.18 * smoothstep(0.7, 1.0, length(r)) * f;
  return c;
}

vec3 bokeh(vec2 p) {
  vec3 col = pal(0.05) * 0.15;
  for (int layer = 0; layer < 3; layer++) {
    float sc = 2.2 + float(layer) * 1.6;
    vec2 g = p * sc + vec2(u_time * 0.05 * (1.0 + float(layer)), float(layer) * 7.1);
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    vec3 h = hash32(id + float(layer) * 31.0);
    vec2 off = (h.xy - 0.5) * 0.5;
    float rad = 0.18 + 0.22 * h.z;
    float d = length(f - off);
    float disk = smoothstep(rad, rad * 0.85, d) * (0.55 + 0.45 * smoothstep(rad * 0.7, rad, d));
    col += pal(h.x * 0.9 + float(layer) * 0.2) * disk * (0.55 - float(layer) * 0.12) * step(0.35, h.y);
  }
  return col;
}

vec3 abstractTex(vec2 p) {
  float n = fbm(p * 2.2 + vec2(u_time * 0.03));
  float ridge = 1.0 - abs(fbm(p * 3.5 - n) * 2.0 - 1.0);
  ridge = pow(ridge, 3.0);
  vec3 c = mix(pal(0.0) * 0.6, pal(n + 0.2), 0.55);
  c += pal(n * 2.0 + 0.5) * ridge * 0.6;
  c *= 0.5 + 0.6 * vnoise(p * 18.0) * 0.4 + 0.3;
  return c;
}

vec3 background(vec2 p) {
  float r = length(p);
  if (u_bgType == 0) {
    return vec3(0.004) + vnoise(p * 40.0) * 0.006;
  } else if (u_bgType == 1) {
    vec3 c = mix(vec3(0.03, 0.09, 0.22), vec3(0.004, 0.01, 0.04), smoothstep(0.0, 1.6, r));
    c += vec3(0.02, 0.07, 0.16) * fbm(p * 1.4 + u_time * 0.03);
    return c;
  } else if (u_bgType == 2) {
    vec3 c = mix(vec3(0.17, 0.05, 0.28), vec3(0.02, 0.005, 0.05), smoothstep(0.0, 1.6, r));
    c += vec3(0.12, 0.03, 0.18) * fbm(p * 1.4 - u_time * 0.03);
    return c;
  } else if (u_bgType == 3) {
    return vec3(0.004, 0.006, 0.02) + starfield(p);
  } else if (u_bgType == 4) {
    float t = dot(p, u_gradDir) / (2.0 * u_extent) + 0.5;
    return ramp(t + 0.04 * sin(u_time * 0.2 + r * 3.0));
  } else if (u_bgType == 5) {
    return abstractTex(p);
  } else if (u_bgType == 6) {
    return liquid(p);
  }
  return bokeh(p);
}

void main() {
  vec2 p = (v_uv * 2.0 - 1.0) * u_extent;

  // Liquid motion of the backplate: flow-field + slow domain warp + waves.
  vec2 fv = flowVel(v_uv);
  float T = u_time;
  vec2 warp = vec2(vnoise(p * 1.3 + vec2(0.0, T * 0.21)), vnoise(p * 1.3 + vec2(4.7, -T * 0.17))) - 0.5;
  vec2 pw = p + warp * u_fluidity * 0.22 * u_matFlow + fv * 0.12;
  float r0 = length(pw);
  pw += (r0 > 1e-4 ? pw / r0 : vec2(0.0)) * sin(r0 * 9.0 - T * 1.6) * u_wave * 0.025;

  vec3 col = background(pw) * u_bgIntensity;

  // Central light: a diffuse back-light behind the chamber. Its spatial profile
  // is broad (spread) with a soft shoulder (softness) — never a hard spot.
  float r = length(p);
  float spreadR = mix(0.35, 2.4, u_lightSpread);
  float soft = mix(0.05, 1.0, u_lightSoftness);
  float prof = 1.0 - smoothstep(spreadR * (1.0 - soft * 0.85), spreadR * (1.0 + soft * 0.5), r);
  float center = exp(-r * r / (spreadR * spreadR * 0.18)) * u_centerBrightness;
  vec3 back = u_lightColor * u_lightIntensity * (prof * 0.75 + center * 0.9) * (1.0 - u_absorption * 0.6);
  // The backplate is a tinted diffuser: the back-light is filtered by it
  // (multiplicative) plus a faint direct leak — colours glow instead of greying out.
  col = col * (0.45 + back * 1.5) + back * 0.035;

  if (u_hasImage > 0.5) {
    vec2 ip = rot(-u_imgXf.y) * (pw - u_imgXf.zw) / u_imgXf.x;
    vec2 iuv = ip / 1.3;            // image short side spans the chamber
    if (u_imgAspect > 1.0) iuv.x /= u_imgAspect; else iuv.y *= u_imgAspect;
    iuv = iuv * 0.5 + 0.5;
    vec3 img = textureLod(u_image, iuv, u_imgBlur * 7.0).rgb;
    img = pow(img, vec3(1.1));
    vec3 lit = img * (0.85 + 0.35 * luma(back));
    col = mix(col, lit, u_imgOpacity);
  }

  o = vec4(max(col, 0.0), 1.0);
}
