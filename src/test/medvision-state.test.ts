import { beforeEach, describe, expect, it } from "vitest";
import { clampSlice, initialLabels, useStudio, zoomAt } from "@/lib/medvision/demo";
describe("research workspace rules", () => {
  beforeEach(() =>
    useStudio.setState({
      labels: initialLabels,
      history: [],
      future: [],
      slices: [80, 96, 64],
      sync: true,
    }),
  );
  it("synchronizes slices when synchronization is on", () => {
    useStudio.getState().setSlice(0, 101);
    expect(useStudio.getState().slices).toEqual([101, 101, 101]);
  });
  it("changes only selected view when synchronization is off", () => {
    useStudio.getState().setSync();
    useStudio.getState().setSlice(1, 33);
    expect(useStudio.getState().slices).toEqual([80, 33, 64]);
  });
  it("keeps simulated slices inside bounds", () => {
    expect(clampSlice(999)).toBe(160);
    expect(clampSlice(-1)).toBe(1);
  });
  it("toggles a label without changing other layers", () => {
    useStudio.getState().updateLabel(1, { visible: false });
    expect(useStudio.getState().labels[0]?.visible).toBe(false);
    expect(useStudio.getState().labels[1]?.visible).toBe(true);
  });
  it("supports label edits and undo/redo", () => {
    useStudio.getState().updateLabel(1, { name: "Research ACA", color: "#ffffff" });
    useStudio.getState().undo();
    expect(useStudio.getState().labels[0]?.name).toBe("BA");
    useStudio.getState().redo();
    expect(useStudio.getState().labels[0]?.name).toBe("Research ACA");
  });
  it("adds and deletes labels", () => {
    useStudio.getState().addLabel("Test vessel");
    const id = useStudio.getState().labels.at(-1)?.id ?? -1;
    expect(useStudio.getState().labels).toHaveLength(14);
    useStudio.getState().deleteLabel(id);
    expect(useStudio.getState().labels).toHaveLength(13);
  });
  it("anchors continuous wheel zoom to cursor", () => {
    const t = zoomAt(1, 0, 0, 120, 140, -100);
    expect((120 - t.x) / t.z).toBeCloseTo(120);
    expect(t.z).toBeGreaterThan(1);
    expect(t.z).toBeLessThan(1.2);
  });
});
describe("display controls", () => {
  it("stores window and level adjustments and resets them", () => {
    useStudio.getState().setWindow(700);
    useStudio.getState().setLevel(65);
    expect(useStudio.getState().window).toBe(700);
    expect(useStudio.getState().level).toBe(65);
    useStudio.getState().reset();
    expect(useStudio.getState().window).toBe(400);
    expect(useStudio.getState().level).toBe(40);
  });
  it("uses comparison split selected by the researcher", () => {
    useStudio.getState().setComparison("Before/after slider");
    useStudio.getState().setSplit(72);
    expect(useStudio.getState().comparison).toBe("Before/after slider");
    expect(useStudio.getState().split).toBe(72);
  });
});

import { vascularLabels, vesselAnchor, metricsCsv, mockMetrics } from "@/lib/medvision/vascular";
describe("vascular research controls", () => {
  it("uses TopCoW IDs for bilateral vessels and the third A2 variant", () => {
    expect(vascularLabels.find((v) => v.id === 5)?.name).toBe("R-MCA");
    expect(vascularLabels.find((v) => v.id === 7)?.name).toBe("L-MCA");
    expect(vascularLabels.find((v) => v.id === 15)?.name).toBe("3rd-A2");
    expect(vascularLabels).toHaveLength(13);
  });
  it("moves shared crosshair to selected vessel", () => {
    useStudio.getState().setSelected(7);
    expect(useStudio.getState().cross).toEqual(vesselAnchor(7));
    expect(useStudio.getState().selected).toBe(7);
  });
  it("shares crosshair changes across viewports", () => {
    useStudio.getState().setCross({ x: 42, y: 63 });
    expect(useStudio.getState().cross).toEqual({ x: 42, y: 63 });
  });
  it("toggles isolation and ROI focus independently", () => {
    useStudio.setState({ isolated: false, focused: false });
    useStudio.getState().setIsolated();
    expect(useStudio.getState().isolated).toBe(true);
    expect(useStudio.getState().focused).toBe(false);
    useStudio.getState().setFocused();
    expect(useStudio.getState().focused).toBe(true);
  });
  it("toggles false positive without changing ground truth", () => {
    useStudio.setState({ fp: false, gt: true });
    useStudio.getState().toggleLayer("fp");
    expect(useStudio.getState().fp).toBe(true);
    expect(useStudio.getState().gt).toBe(true);
  });
  it("exports all demonstration values with explicit mock markings", () => {
    const csv = metricsCsv();
    expect(csv.split("\r\n").filter(Boolean)).toHaveLength(40);
    expect(csv).toContain("SYNTHETIC_MOCK,R-MCA,SyN");
    expect(csv).toContain("Connected_Components");
    expect(mockMetrics).toHaveLength(39);
  });
});
