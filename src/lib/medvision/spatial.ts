export type Point = [number, number, number];
export type Grid = {
  dims: Point;
  spacing: Point;
  affine: number[][];
  orientation: string;
  // Signed, one-based native axes in RAS order, matching NiiVue permRAS.
  axes: Point;
};

const xyz = [0, 1, 2] as const;
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
function columns(m: number[][]) {
  return xyz.map((i) => xyz.map((j) => m[j]![i]!) as Point) as [Point, Point, Point];
}

export function grid(dims: Point, spacing: Point, affine: number[][]): Grid {
  if (!dims.every((d) => Number.isInteger(d) && d > 0 && d <= 2048))
    throw Error("Invalid or oversized dimensions.");
  if (!spacing.every((s) => Number.isFinite(s) && s > 0)) throw Error("Invalid voxel spacing.");
  if (!affine.flat().every(Number.isFinite)) throw Error("Non-finite affine.");
  const cols = columns(affine);
  if (Math.abs(dot(cols[0], cross(cols[1], cols[2]))) < 1e-6 * spacing[0] * spacing[1] * spacing[2])
    throw Error("Singular affine.");
  const axes: Point = [0, 0, 0];
  const orientation = cols
    .map((c, i) => {
      if (Math.abs(Math.hypot(...c) / spacing[i]! - 1) > 0.001)
        throw Error("Spacing disagrees with affine.");
      const axis = xyz.reduce<number>((a, j) => (Math.abs(c[j]) > Math.abs(c[a]!) ? j : a), 0);
      if (axes[axis]) throw Error("Ambiguous image orientation.");
      const sign = Math.sign(c[axis]!);
      axes[axis] = sign * (i + 1);
      return (sign > 0 ? "RAS" : "LPI")[axis];
    })
    .join("");
  return { dims, spacing, affine, orientation, axes };
}

export function voxelToWorld(g: Grid, p: Point): Point {
  return xyz.map((i) => {
    const row = g.affine[i]!;
    return dot(row as Point, p) + row[3]!;
  }) as Point;
}

export function worldToVoxel(g: Grid, p: Point): Point {
  const v = xyz.map((i) => p[i] - g.affine[i]![3]!) as Point;
  const [a, b, c] = columns(g.affine);
  const det = dot(a, cross(b, c));
  return [dot(v, cross(b, c)) / det, dot(v, cross(c, a)) / det, dot(v, cross(a, b)) / det];
}

// This operation is its own inverse. NIfTI world coordinates are already RAS.
export const rasToLps = ([r, a, s]: Point): Point => [-r, -a, s];
export const center = (g: Grid) => voxelToWorld(g, g.dims.map((d) => Math.floor(d / 2)) as Point);
export function clampSlice(n: number, limit: number) {
  return Math.max(1, Math.min(limit, Math.round(n)));
}

// UI order is axial, coronal, sagittal. Only the normal coordinate changes.
export function sliceAt(g: Grid, world: Point, plane: number) {
  const axis = g.axes[2 - plane]!;
  const i = Math.abs(axis) - 1;
  const max = g.dims[i]!;
  const voxel = worldToVoxel(g, world);
  const value = clampSlice(axis > 0 ? voxel[i]! + 1 : max - voxel[i]!, max);
  return {
    max,
    value,
    move: (n: number) => {
      voxel[i] = axis > 0 ? clampSlice(n, max) - 1 : max - clampSlice(n, max);
      return voxelToWorld(g, voxel);
    },
  };
}

export function alignmentError(a: Grid, b: Grid): string | null {
  if (xyz.some((i) => a.dims[i] !== b.dims[i])) return "Dimensions differ";
  if (a.orientation !== b.orientation) return "Orientation differs";
  if (xyz.some((i) => Math.abs(a.spacing[i] - b.spacing[i]) > 1e-5)) return "Voxel spacing differs";
  // Bound the maximum displacement across the entire volume, including far corners.
  for (let mask = 0; mask < 8; mask++) {
    const p = xyz.map((i) => (mask & (1 << i) ? a.dims[i] - 1 : 0)) as Point;
    const x = voxelToWorld(a, p),
      y = voxelToWorld(b, p);
    if (xyz.some((i) => Math.abs(x[i] - y[i]) > 0.001)) return "Affine differs";
  }
  return null;
}
