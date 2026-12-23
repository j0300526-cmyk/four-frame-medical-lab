import { clampSlice as bound } from "./spatial";
import { create } from "zustand";
import { vascularLabels, vesselAnchor } from "./vascular";
export type Label = { id: number; name: string; color: string; visible: boolean };
export const studies = [
  {
    id: "MV-2024-001",
    name: "Cerebral angiography",
    modality: "MR",
    date: "Oct 24, 2024",
    series: "TOF · 3D angiography",
    dimensions: [512, 512, 160] as const,
  },
  {
    id: "MV-2024-002",
    name: "Brain structural MRI",
    modality: "MR",
    date: "Oct 22, 2024",
    series: "T1 · Structural",
    dimensions: [256, 256, 192] as const,
  },
  {
    id: "MV-2024-003",
    name: "Intracranial vessels",
    modality: "CT",
    date: "Oct 18, 2024",
    series: "CTA · Arterial phase",
    dimensions: [512, 512, 240] as const,
  },
];
export const initialLabels: Label[] = vascularLabels;

export const clampSlice = (n: number, limit: number = studies[0]!.dimensions[2]) => bound(n, limit);
export function zoomAt(z: number, x: number, y: number, px: number, py: number, delta: number) {
  const next = Math.max(0.5, Math.min(5, z * Math.exp(-delta * 0.0015)));
  const k = next / z;
  return { z: next, x: px - (px - x) * k, y: py - (py - y) * k };
}
type State = {
  cross: { x: number; y: number };
  setCross: (p: { x: number; y: number }) => void;
  isolated: boolean;
  focused: boolean;
  mip: boolean;
  slab: number;
  layer: string;
  gt: boolean;
  prediction: boolean;
  fp: boolean;
  fn: boolean;
  setIsolated: () => void;
  setFocused: () => void;
  setMip: () => void;
  setSlab: (n: number) => void;
  setLayer: (s: string) => void;
  toggleLayer: (key: "gt" | "prediction" | "fp" | "fn") => void;
  window: number;
  level: number;
  comparison: string;
  split: number;
  setWindow: (n: number) => void;
  setLevel: (n: number) => void;
  setComparison: (s: string) => void;
  setSplit: (n: number) => void;
  labels: Label[];
  selected: number;
  tool: string;
  opacity: number;
  brush: number;
  slices: number[];
  sync: boolean;
  resetVersion: number;
  history: Label[][];
  future: Label[][];
  setTool: (tool: string) => void;
  setSelected: (id: number) => void;
  setOpacity: (n: number) => void;
  setBrush: (n: number) => void;
  setSync: () => void;
  setSlice: (i: number, n: number, limit?: number) => void;
  updateLabel: (id: number, patch: Partial<Label>) => void;
  addLabel: (name: string) => void;
  deleteLabel: (id: number) => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
};
export const useStudio = create<State>((set) => ({
  cross: { x: 50, y: 50 },
  setCross: (cross) => set({ cross }),
  isolated: false,
  focused: false,
  mip: false,
  slab: 12,
  layer: "Patient CTA",
  gt: true,
  prediction: true,
  fp: false,
  fn: false,
  setIsolated: () => set((s) => ({ isolated: !s.isolated })),
  setFocused: () => set((s) => ({ focused: !s.focused })),
  setMip: () => set((s) => ({ mip: !s.mip })),
  setSlab: (slab) => set({ slab }),
  setLayer: (layer) => set({ layer }),
  toggleLayer: (key) => set((s) => ({ [key]: !s[key] })),
  window: 400,
  level: 40,
  comparison: "Original image",
  split: 50,
  setWindow: (window) => set({ window }),
  setLevel: (level) => set({ level }),
  setComparison: (comparison) => set({ comparison }),
  setSplit: (split) => set({ split }),
  labels: initialLabels,
  selected: 5,
  tool: "Crosshair",
  opacity: 65,
  brush: 12,
  slices: [80, 96, 64],
  sync: true,
  resetVersion: 0,
  history: [],
  future: [],
  setTool: (tool) => set({ tool }),
  setSelected: (selected) => set({ selected, cross: vesselAnchor(selected) }),
  setOpacity: (opacity) => set({ opacity }),
  setBrush: (brush) => set({ brush }),
  setSync: () => set((s) => ({ sync: !s.sync })),
  setSlice: (i, n, limit) =>
    set((s) => ({
      slices: s.slices.map((v, j) => (s.sync || j === i ? clampSlice(n, limit) : v)),
    })),
  updateLabel: (id, patch) =>
    set((s) => ({
      history: [...s.history, s.labels],
      future: [],
      labels: s.labels.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    })),
  addLabel: (name) =>
    set((s) => ({
      history: [...s.history, s.labels],
      future: [],
      labels: [
        ...s.labels,
        {
          id: Math.max(-1, ...s.labels.map((l) => l.id)) + 1,
          name,
          color: "#68d7b1",
          visible: true,
        },
      ],
    })),
  deleteLabel: (id) =>
    set((s) => ({
      history: [...s.history, s.labels],
      future: [],
      labels: s.labels.filter((l) => l.id !== id),
    })),
  undo: () =>
    set((s) => {
      const previous = s.history.at(-1);
      return previous
        ? { labels: previous, history: s.history.slice(0, -1), future: [...s.future, s.labels] }
        : {};
    }),
  redo: () =>
    set((s) => {
      const next = s.future.at(-1);
      return next
        ? { labels: next, future: s.future.slice(0, -1), history: [...s.history, s.labels] }
        : {};
    }),
  reset: () =>
    set((s) => ({
      cross: { x: 50, y: 50 },
      focused: false,
      isolated: false,
      slices: [80, 96, 64],
      window: 400,
      level: 40,
      resetVersion: s.resetVersion + 1,
      tool: "Crosshair",
    })),
}));
