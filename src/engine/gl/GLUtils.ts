/** Minimal, typed WebGL2 helpers — no hidden state, explicit disposal. */

export class GLError extends Error {}

export function compileShader(gl: WebGL2RenderingContext, type: number, source: string, name: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new GLError('Unable to create shader');
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    const log = gl.getShaderInfoLog(sh) ?? '';
    const lines = source.split('\n');
    const m = /ERROR: \d+:(\d+)/.exec(log);
    let ctx = '';
    if (m) {
      const ln = parseInt(m[1], 10);
      ctx = lines
        .slice(Math.max(0, ln - 4), ln + 2)
        .map((l, i) => `${Math.max(1, ln - 3) + i}: ${l}`)
        .join('\n');
    }
    gl.deleteShader(sh);
    throw new GLError(`Shader "${name}" failed to compile:\n${log}\n${ctx}`);
  }
  return sh;
}

export class Program {
  readonly program: WebGLProgram;
  private locs = new Map<string, WebGLUniformLocation | null>();

  constructor(private gl: WebGL2RenderingContext, vs: string, fs: string, readonly name: string) {
    const v = compileShader(gl, gl.VERTEX_SHADER, vs, `${name}.vert`);
    const f = compileShader(gl, gl.FRAGMENT_SHADER, fs, `${name}.frag`);
    const p = gl.createProgram();
    if (!p) throw new GLError('Unable to create program');
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new GLError(`Program "${name}" failed to link: ${gl.getProgramInfoLog(p)}`);
    }
    this.program = p;
  }

  use(): this {
    this.gl.useProgram(this.program);
    return this;
  }

  loc(name: string): WebGLUniformLocation | null {
    let l = this.locs.get(name);
    if (l === undefined) {
      l = this.gl.getUniformLocation(this.program, name);
      this.locs.set(name, l);
    }
    return l;
  }

  f(name: string, v: number): this {
    this.gl.uniform1f(this.loc(name), v);
    return this;
  }
  i(name: string, v: number): this {
    this.gl.uniform1i(this.loc(name), v);
    return this;
  }
  v2(name: string, x: number, y: number): this {
    this.gl.uniform2f(this.loc(name), x, y);
    return this;
  }
  v3(name: string, v: ArrayLike<number>): this {
    this.gl.uniform3f(this.loc(name), v[0], v[1], v[2]);
    return this;
  }
  v3a(name: string, v: Float32Array): this {
    this.gl.uniform3fv(this.loc(name), v);
    return this;
  }
  v4a(name: string, v: Float32Array, count?: number): this {
    this.gl.uniform4fv(this.loc(name), v, 0, count ? count * 4 : v.length);
    return this;
  }
  tex(name: string, unit: number, tex: WebGLTexture | null): this {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
    this.gl.uniform1i(this.loc(name), unit);
    return this;
  }

  dispose(): void {
    this.gl.deleteProgram(this.program);
  }
}

export interface TargetFormat {
  internal: number;
  format: number;
  type: number;
  /** Whether the texture can be mip-mapped and linearly filtered. */
  filterable: boolean;
}

export function detectFormats(gl: WebGL2RenderingContext): { hdr: TargetFormat; ldr: TargetFormat; hasFloat: boolean } {
  const ext = gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('OES_texture_float_linear');
  const ldr: TargetFormat = { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, filterable: true };
  if (ext) {
    return {
      hdr: { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filterable: true },
      ldr,
      hasFloat: true,
    };
  }
  return { hdr: ldr, ldr, hasFloat: false };
}

export class RenderTarget {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  width = 0;
  height = 0;
  private levels = 1;

  constructor(
    private gl: WebGL2RenderingContext,
    width: number,
    height: number,
    readonly fmt: TargetFormat,
    readonly opts: { mipmaps?: boolean; wrap?: number; filter?: number } = {},
  ) {
    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!tex || !fbo) throw new GLError('Unable to allocate render target');
    this.tex = tex;
    this.fbo = fbo;
    this.resize(width, height);
  }

  resize(width: number, height: number): void {
    width = Math.max(1, Math.floor(width));
    height = Math.max(1, Math.floor(height));
    if (width === this.width && height === this.height) return;
    const gl = this.gl;
    this.width = width;
    this.height = height;
    // Immutable storage must be recreated on resize.
    gl.deleteTexture(this.tex);
    this.tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    this.levels = this.opts.mipmaps ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1;
    gl.texStorage2D(gl.TEXTURE_2D, this.levels, this.fmt.internal, width, height);
    const wrap = this.opts.wrap ?? gl.CLAMP_TO_EDGE;
    const filter = this.opts.filter ?? gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      this.opts.mipmaps ? gl.LINEAR_MIPMAP_LINEAR : filter,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
      throw new GLError(`Framebuffer incomplete (0x${status.toString(16)})`);
    }
  }

  bind(): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.width, this.height);
  }

  generateMipmaps(): void {
    if (!this.opts.mipmaps) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  dispose(): void {
    this.gl.deleteTexture(this.tex);
    this.gl.deleteFramebuffer(this.fbo);
  }
}

/** Ping-pong pair for feedback simulations. */
export class PingPong {
  read: RenderTarget;
  write: RenderTarget;
  constructor(gl: WebGL2RenderingContext, w: number, h: number, fmt: TargetFormat) {
    this.read = new RenderTarget(gl, w, h, fmt);
    this.write = new RenderTarget(gl, w, h, fmt);
  }
  swap(): void {
    const t = this.read;
    this.read = this.write;
    this.write = t;
  }
  dispose(): void {
    this.read.dispose();
    this.write.dispose();
  }
}

/** Fullscreen triangle generated from gl_VertexID — no vertex buffers. */
export const FULLSCREEN_VS = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;
