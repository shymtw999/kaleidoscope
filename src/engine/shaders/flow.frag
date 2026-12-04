// Source-space fluid velocity field (semi-Lagrangian advection, viscous
// diffusion, dissipation, curl-noise ambient forcing and pointer splats).
// The field lives in the object chamber, so every disturbance is mirrored
// by the kaleidoscope exactly like a real liquid-filled chamber.
precision highp float;
in vec2 v_uv;
out vec4 o;

uniform sampler2D u_prev;
uniform vec2 u_texel;
uniform float u_dt;
uniform float u_time;
uniform float u_viscosity;
uniform float u_ambient;
uniform float u_encoded;
uniform vec2 u_mouse;
uniform vec2 u_force;
uniform float u_radius;

vec2 dec(vec4 c) { return u_encoded > 0.5 ? (c.xy * 2.0 - 1.0) : c.xy; }
vec4 enc(vec2 v) { return u_encoded > 0.5 ? vec4(v * 0.5 + 0.5, 0.0, 1.0) : vec4(v, 0.0, 1.0); }

void main() {
  vec2 v = dec(texture(u_prev, v_uv));
  vec2 back = v_uv - v * u_dt * 0.35;
  vec2 va = dec(texture(u_prev, back));
  vec2 nb = dec(texture(u_prev, back + vec2(u_texel.x, 0.0))) +
            dec(texture(u_prev, back - vec2(u_texel.x, 0.0))) +
            dec(texture(u_prev, back + vec2(0.0, u_texel.y))) +
            dec(texture(u_prev, back - vec2(0.0, u_texel.y)));
  // Viscous diffusion — thick liquids spread momentum and smooth out.
  va = mix(va, nb * 0.25, clamp(0.15 + u_viscosity * 0.75, 0.0, 0.92));
  // Dissipation — viscous fluids lose energy faster.
  va *= exp(-u_dt * (0.35 + u_viscosity * 2.6));

  // Ambient curl-noise forcing keeps the chamber gently alive.
  vec2 cp = v_uv * 3.2 + vec2(u_time * 0.07, -u_time * 0.05);
  float e = 0.02;
  float n0 = fbm3(cp);
  float nx = fbm3(cp + vec2(e, 0.0));
  float ny = fbm3(cp + vec2(0.0, e));
  vec2 curl = vec2(ny - n0, -(nx - n0)) / e;
  va += curl * u_ambient * u_dt * 0.25;

  // Pointer splat (gaussian impulse).
  vec2 dm = v_uv - u_mouse;
  float g = exp(-dot(dm, dm) / (u_radius * u_radius));
  va += u_force * g;

  if (u_encoded > 0.5 && length(va) < 0.012) va = vec2(0.0);
  o = enc(clamp(va, vec2(-1.0), vec2(1.0)));
}
