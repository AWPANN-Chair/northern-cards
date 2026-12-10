// Shared QR reader for the build checks.
import { PNG } from 'pngjs';
import jsQR from 'jsqr';

// jsQR is picky about dense codes at some sizes, so try a few scales (with a plain black/white threshold).
export function decode(buf) {
  const png = PNG.sync.read(buf);
  for (const s of [1, 1.5, 2, 2.5, 1.25, 3]) {
    const W = Math.floor(png.width / s), H = Math.floor(png.height / s), n = Math.max(1, Math.round(s));
    const c = new Uint8ClampedArray(W * H * 4);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let L = 0, k = 0;
      for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) {
        const y = Math.min(png.height - 1, Math.floor(j * s) + dy), x = Math.min(png.width - 1, Math.floor(i * s) + dx), q = (y * png.width + x) * 4;
        L += 0.299 * png.data[q] + 0.587 * png.data[q + 1] + 0.114 * png.data[q + 2]; k++;
      }
      const t = (j * W + i) * 4, v = L / k < 170 ? 0 : 255;
      c[t] = c[t + 1] = c[t + 2] = v; c[t + 3] = 255;
    }
    const r = jsQR(c, W, H);
    if (r) return r.data;
  }
  return null;
}
