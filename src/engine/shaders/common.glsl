#define PI 3.14159265359
#define TAU 6.28318530718

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

vec3 hash32(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = m * p;
    a *= 0.5;
  }
  return s;
}

float fbm3(vec2 p) {
  float s = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 3; i++) {
    s += a * vnoise(p);
    p = m * p;
    a *= 0.5;
  }
  return s / 0.875;
}

/* Five-stop cyclic palette (stops supplied as u_pal). */
uniform vec3 u_pal[5];
vec3 pal(float t) {
  t = fract(t) * 5.0;
  float i = floor(t);
  float f = smoothstep(0.0, 1.0, fract(t));
  int a = int(i);
  int b = int(mod(i + 1.0, 5.0));
  vec3 ca = u_pal[0], cb = u_pal[0];
  for (int k = 0; k < 5; k++) {
    if (k == a) ca = u_pal[k];
    if (k == b) cb = u_pal[k];
  }
  return mix(ca, cb, f);
}

/* Non-cyclic palette ramp 0..1 across the five stops. */
vec3 ramp(float t) {
  return pal(clamp(t, 0.0, 0.9999) * 0.8);
}

/* Thin-film interference approximation (soap / oil / nacre). */
vec3 thinFilm(float cosTheta, float thickness) {
  float d = thickness * (1.7 - 0.7 * cosTheta);
  return 0.5 + 0.5 * cos(TAU * (d * 2.0 + vec3(0.0, 0.33, 0.67)));
}

vec3 hue2rgb(float h) {
  return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
}

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}
