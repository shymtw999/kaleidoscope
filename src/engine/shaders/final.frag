// Composite to screen: transition cross-fade, vignette, film grain / dither.
in vec2 v_uv;
out vec4 o;

uniform sampler2D u_frame;
uniform sampler2D u_snap;
uniform float u_fade;        // 0 → only snapshot, 1 → only live frame
uniform vec2 u_res;
uniform float u_vignette;
uniform float u_grain;
uniform float u_rtime;

void main() {
  vec3 c = texture(u_frame, v_uv).rgb;
  if (u_fade < 1.0) {
    vec3 s = texture(u_snap, v_uv).rgb;
    float f = smoothstep(0.0, 1.0, u_fade);
    c = mix(s, c, f);
  }
  vec2 d = (v_uv - 0.5) * vec2(u_res.x / min(u_res.x, u_res.y), u_res.y / min(u_res.x, u_res.y));
  float v = smoothstep(0.35, 1.25, length(d));
  c *= 1.0 - u_vignette * v * 0.92;

  float n = hash12(gl_FragCoord.xy + fract(u_rtime * 7.13) * 413.0) - 0.5;
  c += n * (0.004 + u_grain * 0.05);
  o = vec4(c, 1.0);
}
