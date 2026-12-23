import type { Point, Grid } from "./spatial";
import type { Label } from "./demo";
// TopCoW 2024 label IDs: https://topcow24.grand-challenge.org/data/
export const vesselDefinitions = [
  { id: 1, name: "BA", full: "Basilar artery", color: "#f2bc64" },
  { id: 2, name: "R-PCA", full: "Right posterior cerebral artery", color: "#9a91ed" },
  { id: 3, name: "L-PCA", full: "Left posterior cerebral artery", color: "#c39cf0" },
  { id: 4, name: "R-ICA", full: "Right internal carotid artery", color: "#64b5f6" },
  { id: 5, name: "R-MCA", full: "Right middle cerebral artery", color: "#5fd5b1" },
  { id: 6, name: "L-ICA", full: "Left internal carotid artery", color: "#86c9ff" },
  { id: 7, name: "L-MCA", full: "Left middle cerebral artery", color: "#92e2c3" },
  { id: 8, name: "R-Pcom", full: "Right posterior communicating artery", color: "#f18cab" },
  { id: 9, name: "L-Pcom", full: "Left posterior communicating artery", color: "#fab9cf" },
  { id: 10, name: "Acom", full: "Anterior communicating artery", color: "#efda75" },
  { id: 11, name: "R-ACA", full: "Right anterior cerebral artery", color: "#ed976c" },
  { id: 12, name: "L-ACA", full: "Left anterior cerebral artery", color: "#ffc39b" },
  { id: 15, name: "3rd-A2", full: "Third A2 variant", color: "#6ad4df" },
];
export const vascularLabels: Label[] = vesselDefinitions.map((v) => ({ ...v, visible: true }));
export const algorithms = ["SyN", "VoxelMorph", "NiftyReg"];
export const dataLayers = [
  "Patient CTA",
  "Reference Atlas",
  "Ground Truth",
  "SyN Result",
  "VoxelMorph Result",
  "NiftyReg Result",
];
export type Metric = {
  vessel: string;
  algorithm: string;
  dice: number;
  clDice: number;
  hd95: number;
  components: number;
};
export const mockMetrics: Metric[] = vesselDefinitions.flatMap((v, i) =>
  algorithms.map((algorithm, a) => ({
    vessel: v.name,
    algorithm,
    dice: Number((0.93 - a * 0.018 - (i % 5) * 0.011).toFixed(3)),
    clDice: Number((0.955 - a * 0.012 - (i % 4) * 0.013).toFixed(3)),
    hd95: Number((1.15 + a * 0.38 + (i % 5) * 0.16).toFixed(2)),
    components: 1 + ((i + a) % 6 === 0 ? 1 : 0),
  })),
);
export function metricsCsv(rows = mockMetrics) {
  return (
    [
      "data_type,vessel,algorithm,Dice,clDice,HD95_mm,Connected_Components",
      ...rows.map(
        (r) =>
          `SYNTHETIC_MOCK,${r.vessel},${r.algorithm},${r.dice},${r.clDice},${r.hd95},${r.components}`,
      ),
    ].join("\r\n") + "\r\n"
  );
}
export function exportMetrics() {
  const url = URL.createObjectURL(new Blob([metricsCsv()], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "vascular-studio-demo-metrics.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function vesselAnchor(id: number) {
  const v = vesselDefinitions.find((v) => v.id === id);
  return {
    x: v?.name.startsWith("R-") ? 38 : v?.name.startsWith("L-") ? 62 : 50,
    y: id === 1 ? 67 : id >= 10 ? 36 : 49,
  };
}

export type Region = { min: Point; max: Point; target: Point; count: number };
export type Regions = Partial<Record<number, Region>>;

// Two passes keep memory proportional to the number of classes, even for
// fragmented masks. The centroid itself may lie in background.
export function indexVessels(data: ArrayLike<number>, g: Grid): Regions {
  const regions: Regions = {};
  const [nx, ny, nz] = g.dims;
  if (data.length !== nx * ny * nz) throw Error("Mask length mismatch.");
  const best = new Map<number, number>();
  const centroids = new Map<number, Point>();
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < data.length; i++) {
      const id = data[i]!;
      if (id === 0) continue;
      if (!Number.isInteger(id) || id < 1 || id > 4095)
        throw Error("Mask labels must be integers in 0–4095.");
      const x = i % nx,
        y = Math.floor(i / nx) % ny,
        z = Math.floor(i / (nx * ny));
      if (!pass) {
        let region = regions[id];
        if (!region) {
          if (centroids.size >= 256) throw Error("More than 256 distinct foreground labels.");
          region = regions[id] = { min: [x, y, z], max: [x, y, z], target: [x, y, z], count: 0 };
          centroids.set(id, [0, 0, 0]);
        }
        region.count++;
        const sum = centroids.get(id)!;
        for (let j = 0; j < 3; j++) {
          const value = j === 0 ? x : j === 1 ? y : z;
          sum[j] = sum[j]! + value;
          region.min[j] = Math.min(region.min[j]!, value);
          region.max[j] = Math.max(region.max[j]!, value);
        }
      } else {
        const [cx, cy, cz] = centroids.get(id)!;
        const d =
          ((x - cx) * g.spacing[0]) ** 2 +
          ((y - cy) * g.spacing[1]) ** 2 +
          ((z - cz) * g.spacing[2]) ** 2;
        if (d < (best.get(id) ?? Infinity)) {
          regions[id]!.target = [x, y, z];
          best.set(id, d);
        }
      }
    }
    if (!pass)
      for (const [id, sum] of centroids)
        centroids.set(id, sum.map((n) => n / regions[id]!.count) as Point);
  }
  return regions;
}
