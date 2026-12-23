import { NIFTI1 } from "nifti-reader-js";
import { grid, type Point, type Grid } from "./spatial";
import { indexVessels, type Regions } from "./vascular";

export const fileLimit = 256 * 1024 ** 2;
export const sessionLimit = 512 * 1024 ** 2;
const formats = new Map<
  number,
  | typeof Uint8Array
  | typeof Int16Array
  | typeof Uint16Array
  | typeof Int32Array
  | typeof Float32Array
>([
  [2, Uint8Array],
  [4, Int16Array],
  [8, Int32Array],
  [16, Float32Array],
  [512, Uint16Array],
]);
export type Parsed = {
  buffer: ArrayBuffer;
  grid: Grid;
  regions: Regions | null;
  range: [number, number];
};
export type Request = { file: File; mask: boolean; available: number };
export type Result = Parsed | { error: string };

export function inspectHeader(buffer: ArrayBuffer, available = fileLimit) {
  if (buffer.byteLength < 352) throw Error("Truncated NIfTI header.");
  const view = new DataView(buffer);
  if (view.getInt32(0, true) !== 348 || view.getUint32(344) !== 0x6e2b3100)
    throw Error("Expected little-endian single-file NIfTI-1.");
  const h = new NIFTI1();
  // Parse the fixed header only. No extensions or embedded content are needed.
  h.readHeader(buffer.slice(0, 348));
  if (h.dims[0]! < 3 || h.dims[0]! > 7 || h.dims.slice(4).some((n) => n > 1 || n < 0))
    throw Error("Choose one scalar 3D volume.");
  const format = formats.get(h.datatypeCode);
  if (!format || format.BYTES_PER_ELEMENT * 8 !== h.numBitsPerVoxel)
    throw Error("Unsupported NIfTI datatype or bit depth.");
  if ((h.xyzt_units & 7) !== 2) throw Error("Explicit millimetre spatial units required.");
  if (h.sform_code < 0 || h.qform_code < 0 || h.sform_code > 5 || h.qform_code > 5)
    throw Error("Invalid transform code.");
  if (h.sform_code <= 0 && h.qform_code <= 0) throw Error("Missing sform / qform orientation.");
  if (h.vox_offset < 352 || !Number.isInteger(h.vox_offset) || h.vox_offset % 16 !== 0)
    throw Error("Invalid voxel offset.");
  // Prefer an explicit sform even if the qform has a higher code.
  if (h.sform_code > 0)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++) h.affine[i]![j] = view.getFloat32(280 + 16 * i + j * 4, true);
  if (
    !h.sform_code &&
    (![0, 1, -1].includes(h.pixDims[0]!) ||
      Math.hypot(h.quatern_b, h.quatern_c, h.quatern_d) > 1.00001)
  )
    throw Error("Invalid qform.");
  const g = grid(h.dims.slice(1, 4) as Point, h.pixDims.slice(1, 4) as Point, h.affine);
  const count = g.dims[0] * g.dims[1] * g.dims[2];
  const bytes = h.vox_offset + count * format.BYTES_PER_ELEMENT;
  if (count > 96 * 1024 ** 2 || bytes > fileLimit || bytes > available)
    throw Error("Volume exceeds file or session memory limit.");
  const slope = h.scl_slope === 0 || Number.isNaN(h.scl_slope) ? 1 : h.scl_slope;
  const intercept = h.scl_slope === 0 || Number.isNaN(h.scl_inter) ? 0 : h.scl_inter;
  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) throw Error("Invalid NIfTI scaling.");
  return { h, g, format, bytes, slope, intercept };
}

export function parseVolume(buffer: ArrayBuffer, mask: boolean): Parsed {
  const { h, g, format, bytes, slope, intercept } = inspectHeader(buffer);
  if (buffer.byteLength !== bytes) throw Error("Voxel payload length mismatch.");
  const values = new format(buffer, h.vox_offset);
  if (mask && (slope !== 1 || intercept !== 0)) throw Error("Masks must use unscaled label IDs.");
  const regions = mask ? indexVessels(values, g) : null;
  let min = Infinity,
    max = -Infinity;
  if (!mask) {
    for (let i = 0; i < values.length; i++) {
      const v = values[i]! * slope + intercept;
      if (!Number.isFinite(v)) throw Error("Non-finite image intensity.");
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  // Normalize only the in-memory display header so the renderer uses the
  // validated spatial transform. Do not change any voxel or on-disk bytes.
  const view = new DataView(buffer);
  view.setUint32(348, 0);
  view.setInt16(252, 0, true);
  view.setInt16(254, h.sform_code || h.qform_code, true);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 4; j++) view.setFloat32(280 + 16 * i + j * 4, g.affine[i]![j]!, true);
  view.setFloat32(112, slope, true);
  view.setFloat32(116, intercept, true);
  return {
    buffer,
    grid: g,
    regions,
    range: mask
      ? [0, Math.max(1, ...Object.keys(regions!).map(Number))]
      : [min, max === min ? min + 1 : max],
  };
}

export async function readVolume({ file, mask, available }: Request): Promise<Parsed> {
  if (!file.size || file.size > fileLimit) throw Error("Choose a nonempty file up to 256 MiB.");
  const signature = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const gzip = signature[0] === 31 && signature[1] === 139;
  if (gzip && typeof DecompressionStream === "undefined")
    throw Error("Gzip unavailable. Open an uncompressed .nii file.");
  const stream = gzip ? file.stream().pipeThrough(new DecompressionStream("gzip")) : file.stream();
  const reader = stream.getReader();
  let out = new Uint8Array(352),
    used = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      let chunk = value;
      if (used < 352) {
        const n = Math.min(352 - used, chunk.length);
        out.set(chunk.subarray(0, n), used);
        used += n;
        if (used < 352) continue;
        const { bytes } = inspectHeader(out.buffer, available);
        const full = new Uint8Array(bytes);
        full.set(out);
        out = full;
        chunk = chunk.subarray(n);
      }
      if (used + chunk.length > out.length) throw Error("More decompressed data than declared.");
      out.set(chunk, used);
      used += chunk.length;
    }
    if (used !== out.length) throw Error("Truncated NIfTI file.");
    return parseVolume(out.buffer, mask);
  } finally {
    await reader.cancel().catch(() => {});
  }
}
