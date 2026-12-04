/**
 * TextureManager — owns user-supplied image textures. Images are decoded off
 * the main thread (createImageBitmap), down-scaled to the GPU budget, uploaded
 * with a full mip chain (used for the image-blur control) and released as soon
 * as they are replaced or removed.
 */

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_SIDE = 2048;

export async function decodeImageFile(file: File): Promise<ImageBitmap> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Unsupported format — please use JPG, PNG or WebP.');
  }
  if (file.size > 40 * 1024 * 1024) throw new Error('Image is too large (max 40 MB).');
  const probe = await createImageBitmap(file);
  const { width, height } = probe;
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(width, height));
  if (scale >= 1) return probe;
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  try {
    const out = await createImageBitmap(probe, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
    probe.close();
    return out;
  } catch {
    // Older Safari: resize options unsupported → down-scale through a canvas.
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(probe, 0, 0, w, h);
    probe.close();
    return createImageBitmap(c);
  }
}

export class TextureManager {
  private image: WebGLTexture | null = null;
  private placeholder: WebGLTexture;
  aspect = 1;

  constructor(private gl: WebGL2RenderingContext) {
    this.placeholder = this.createSolid([0, 0, 0, 255]);
  }

  private createSolid(rgba: number[]): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }

  get hasImage(): boolean {
    return this.image !== null;
  }

  get imageTexture(): WebGLTexture {
    return this.image ?? this.placeholder;
  }

  setImage(bitmap: ImageBitmap | null): void {
    const gl = this.gl;
    this.releaseImage();
    if (!bitmap) return;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // Mirrored repeat: the image extends seamlessly beyond its borders.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this.image = t;
    this.aspect = bitmap.width / bitmap.height;
  }

  releaseImage(): void {
    if (this.image) {
      this.gl.deleteTexture(this.image);
      this.image = null;
    }
  }

  dispose(): void {
    this.releaseImage();
    this.gl.deleteTexture(this.placeholder);
  }
}
