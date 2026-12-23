import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

// Geometric test data only. Native i points left and voxel sizes differ.
const dims = [96, 80, 64] as const;
const [nx, ny, nz] = dims;
function phantom(mask = false, shift = 0, origin = 48) {
  const data = new ArrayBuffer(352 + nx * ny * nz);
  const h = new DataView(data);
  const pixels = new Uint8Array(data, 352);
  h.setInt32(0, 348, true);
  [3, ...dims, 1, 1, 1, 1].forEach((n, i) => h.setInt16(40 + i * 2, n, true));
  h.setInt16(70, 2, true);
  h.setInt16(72, 8, true);
  [1, 1, 1.2, 1.5].forEach((n, i) => h.setFloat32(76 + i * 4, n, true));
  h.setFloat32(108, 352, true);
  h.setFloat32(112, 1, true);
  h.setUint8(123, 2);
  h.setInt16(254, 1, true);
  [-1, 0, 0, origin, 0, 1.2, 0, -48, 0, 0, 1.5, -48].forEach((n, i) =>
    h.setFloat32(280 + i * 4, n, true),
  );
  h.setUint32(344, 0x6e2b3100);
  for (let i = 0; i < pixels.length; i++) {
    const x = (i % nx) - 48,
      y = (Math.floor(i / nx) % ny) - 40,
      z = Math.floor(i / (nx * ny)) - 32;
    const radius = Math.hypot(x / 41, y / 36, z / 26);
    const trunk = Math.hypot(x - shift, y) < 4 && z < 2 && z > -23;
    const branch =
      Math.hypot(z - Math.abs(x) * 0.4, y - 4 * Math.sin(x * 0.15) - shift) < 3 && Math.abs(x) < 33;
    const label = trunk ? 1 : branch ? (x < 0 ? 5 : 7) : 0;
    pixels[i] = mask ? label : label ? 245 : radius < 1 ? Math.round(33 + 70 * (1 - radius)) : 0;
  }
  return new Uint8Array(data);
}
mkdirSync("phantoms", { recursive: true });
writeFileSync("phantoms/patient.nii.gz", gzipSync(phantom()));
writeFileSync("phantoms/ground-truth.nii", phantom(true));
writeFileSync("phantoms/prediction.nii.gz", gzipSync(phantom(true, 2)));
writeFileSync("phantoms/misaligned.nii", phantom(true, 0, 55));
