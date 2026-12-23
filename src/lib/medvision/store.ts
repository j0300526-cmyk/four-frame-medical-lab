import { create } from "zustand";
import type { NVImage } from "@niivue/niivue";
import type { Parsed } from "./nifti";
import { alignmentError, center, sliceAt, voxelToWorld, worldToVoxel, type Point } from "./spatial";
import { vesselDefinitions } from "./vascular";

export const roles = {
  patient: "Patient CTA / MRA",
  gt: "Ground Truth",
  prediction: "Prediction",
  atlas: "Reference Atlas",
  registered: "Registered volume",
  registeredMask: "Registered mask",
};
export type Role = keyof typeof roles;
export const roleKeys = Object.keys(roles) as Role[];
export const isMask = (r: Role) => r === "gt" || r === "prediction" || r === "registeredMask";
export type Volume = Omit<Parsed, "buffer"> & { image: NVImage; bytes: number };
type Files = Partial<Record<Role, Volume>>;
type Display = {
  files: Files;
  base: Role | null;
  overlay: Role | null;
  world: Point;
  width: number;
  level: number;
  selected: number | null;
  isolated: boolean;
  opacity: number;
  colors: Record<number, string>;
  hidden: number[];
  topcow: boolean;
  focusVersion: number;
  tool: string;
};
type Viewer = Display & {
  put: (role: Role, v: Volume | null) => void;
  show: (role: Role) => void;
  clear: () => void;
  goTo: (point: Point) => void;
  slice: (plane: number, n: number) => void;
  focus: (id: number | null) => void;
  reset: () => void;
};
function empty(): Display {
  return {
    files: {},
    base: null,
    overlay: null,
    world: [0, 0, 0],
    width: 1,
    level: 0,
    selected: null,
    isolated: false,
    opacity: 70,
    colors: {},
    hidden: [],
    topcow: false,
    focusVersion: 0,
    tool: "Crosshair",
  };
}
export function baseOf(s: Display) {
  return s.base ? s.files[s.base] : undefined;
}
export function overlayOf(s: Display) {
  return s.overlay ? s.files[s.overlay] : undefined;
}
export function blocked(s: Display, role: Role) {
  const base = baseOf(s),
    mask = s.files[role];
  if (!mask || !isMask(role)) return null;
  return base ? alignmentError(base.grid, mask.grid) : "Load a background first";
}
export function windowFor(v: Volume) {
  const [min, max] = v.range;
  return { width: max - min, level: (min + max) / 2 };
}
function switchBase(s: Display, base: Role | null) {
  const v = base ? s.files[base] : undefined;
  const inside =
    v &&
    s.base &&
    worldToVoxel(v.grid, s.world).every((n, i) => n >= 0 && n <= v.grid.dims[i]! - 1);
  const overlay = s.overlay && !blocked({ ...s, base }, s.overlay) ? s.overlay : null;
  return {
    base,
    overlay,
    world: v && !inside ? center(v.grid) : s.world,
    ...(v ? windowFor(v) : {}),
    selected: null,
    isolated: false,
    focusVersion: s.focusVersion + 1,
  };
}
export function labelFor(s: Display, id: number) {
  const def = s.topcow ? vesselDefinitions.find((v) => v.id === id) : undefined;
  return {
    id,
    name: def?.name ?? "Label " + id,
    full: def?.full ?? "Mask class " + id,
    color:
      s.colors[id] ??
      def?.color ??
      "#" + (((id * 0x9e3779) & 0xffffff) | 0x505050).toString(16).padStart(6, "0"),
  };
}

// Keeping demo state in a different store prevents synthetic edits, metrics
// or screen percentages from being carried into the local image session.
export const useViewer = create<Viewer>((set, get) => ({
  ...empty(),
  clear: () => set(empty()),
  put: (role, v) =>
    set((s) => {
      const files = { ...s.files };
      if (v) files[role] = v;
      else delete files[role];
      if (!Object.keys(files).length) return empty();
      const next = { ...s, files };
      if (isMask(role)) {
        if (v && !blocked(next, role))
          return {
            files,
            overlay: role,
            selected: null,
            isolated: false,
            hidden: [],
            focusVersion: s.focusVersion + 1,
          };
        if (role === s.overlay)
          return {
            files,
            overlay: null,
            selected: null,
            isolated: false,
            focusVersion: s.focusVersion + 1,
          };
      } else if (v || role === s.base) {
        const base = v ? role : (roleKeys.find((k) => !isMask(k) && files[k]) ?? null);
        const change = switchBase(next, base);
        if (!s.base && base)
          change.overlay =
            roleKeys.find((k) => isMask(k) && files[k] && !blocked({ ...next, base }, k)) ?? null;
        return { files, ...change };
      }
      return { files };
    }),
  show: (role) =>
    set((s) => {
      if (!s.files[role] || blocked(s, role)) return {};
      if (!isMask(role)) return switchBase(s, role);
      return {
        overlay: role === s.overlay ? null : role,
        selected: null,
        isolated: false,
        hidden: [],
        focusVersion: s.focusVersion + 1,
      };
    }),
  goTo: (world) => {
    const v = baseOf(get());
    if (!v || !world.every(Number.isFinite)) return;
    const p = worldToVoxel(v.grid, world).map((n, i) =>
      Math.max(0, Math.min(v.grid.dims[i]! - 1, n)),
    ) as Point;
    set({ world: voxelToWorld(v.grid, p) });
  },
  slice: (plane, n) => {
    const s = get(),
      v = baseOf(s);
    if (v && plane >= 0 && plane <= 2) set({ world: sliceAt(v.grid, s.world, plane).move(n) });
  },
  focus: (id) =>
    set((s) => {
      if (id === null) return { selected: null, isolated: false, focusVersion: s.focusVersion + 1 };
      const mask = overlayOf(s),
        region = mask?.regions?.[id];
      if (!mask || !region) return {};
      return {
        selected: id,
        world: voxelToWorld(mask.grid, region.target),
        focusVersion: s.focusVersion + 1,
        hidden: s.hidden.filter((i) => i !== id),
      };
    }),
  reset: () =>
    set((s) => {
      const v = baseOf(s);
      return v
        ? {
            ...windowFor(v),
            world: center(v.grid),
            selected: null,
            isolated: false,
            tool: "Crosshair",
            focusVersion: s.focusVersion + 1,
          }
        : {};
    }),
}));
export type ViewerState = ReturnType<typeof useViewer.getState>;
