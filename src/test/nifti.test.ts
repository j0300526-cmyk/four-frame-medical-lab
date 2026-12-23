import { beforeEach, describe, it, expect } from "vitest";
import { File as NodeFile } from "node:buffer";
import { gzipSync } from "node:zlib";
import { fileLimit, readVolume, parseVolume, inspectHeader } from "@/lib/medvision/nifti";
import {
  grid,
  worldToVoxel,
  voxelToWorld,
  rasToLps,
  alignmentError,
  sliceAt,
  type Point,
} from "@/lib/medvision/spatial";
import { indexVessels } from "@/lib/medvision/vascular";
import { blocked, useViewer, type Volume } from "@/lib/medvision/store";
import { useStudio } from "@/lib/medvision/demo";

function fixture() {
  const buffer = new ArrayBuffer(352 + 60);
  const view = new DataView(buffer);
  view.setInt32(0, 348, true);
  [3, 5, 4, 3, 1, 1, 1, 1].forEach((n, i) => view.setInt16(40 + 2 * i, n, true));
  view.setInt16(70, 2, true);
  view.setInt16(72, 8, true);
  [1, 2, 3, 4].forEach((n, i) => view.setFloat32(76 + 4 * i, n, true));
  view.setFloat32(108, 352, true);
  view.setUint8(123, 2);
  view.setInt16(254, 1, true);
  [0, -3, 0, 20, 2, 0, 0, -5, 0, 0, 4, 2].forEach((n, i) => view.setFloat32(280 + 4 * i, n, true));
  view.setUint32(344, 0x6e2b3100);
  const pixels = new Uint8Array(buffer, 352);
  pixels[0] = pixels[59] = 5;
  pixels[14] = 15;
  return { buffer, view, pixels };
}
function stream(buffer: ArrayBuffer, available = fileLimit) {
  const file = new NodeFile([gzipSync(new Uint8Array(buffer))], "fake.bin", {
    type: "text/plain",
  }) as unknown as File;
  return readVolume({ file, mask: true, available });
}
describe("local NIfTI validation", () => {
  it("streams gzip by signature and preserves voxel data", async () => {
    const { buffer, pixels } = fixture();
    const v = await stream(buffer);
    expect(new Uint8Array(v.buffer, 352)).toEqual(pixels);
    expect(v.grid.orientation).toBe("ALS");
    expect(v.regions?.[15]?.count).toBe(1);
  });
  it("stops oversized gzip and enforces the remaining session budget", async () => {
    const { buffer } = fixture();
    await expect(stream(buffer, 411)).rejects.toThrow(/memory/);
    const extra = new Uint8Array(9000);
    extra.set(new Uint8Array(buffer));
    await expect(stream(extra.buffer)).rejects.toThrow(/declared/);
    await expect(stream(buffer.slice(0, -1))).rejects.toThrow(/Truncated/);
  });
  it.each([
    [344, 0],
    [40, 2],
    [42, -1],
    [48, 4],
    [70, 0],
    [72, 32],
    [254, 0],
    [123, 0],
  ])("rejects invalid field at byte %i", (offset, value) => {
    const { buffer, view } = fixture();
    view.setInt16(offset, value, true);
    expect(() => parseVolume(buffer, false)).toThrow();
  });
  it("validates geometry, offset and payload before rendering", () => {
    const { view, buffer } = fixture();
    expect(() => parseVolume(buffer.slice(0, -1), false)).toThrow(/payload/);
    view.setFloat32(108, NaN, true);
    expect(() => inspectHeader(buffer)).toThrow(/offset/);
    view.setFloat32(108, 352, true);
    view.setFloat32(284, 0, true);
    expect(() => inspectHeader(buffer)).toThrow(/Singular/);
    view.setFloat32(284, -3, true);
    view.setFloat32(80, 0, true);
    expect(() => inspectHeader(buffer)).toThrow(/spacing/);
  });
  it("accepts qform-only inverted z and respects translations", () => {
    const { buffer, view } = fixture();
    view.setInt16(254, 0, true);
    view.setInt16(252, 1, true);
    view.setFloat32(76, -1, true);
    view.setFloat32(268, 11, true);
    const { grid: g } = parseVolume(buffer, false);
    expect(voxelToWorld(g, [1, 2, 1])).toEqual([13, 6, -4]);
    expect(g.orientation).toEqual("RAI");
  });
  it("applies intensity scaling but refuses scaled labels", () => {
    const { buffer, view } = fixture();
    view.setFloat32(112, 2, true);
    view.setFloat32(116, -100, true);
    expect(() => parseVolume(buffer, true)).toThrow(/unscaled/);
    expect(parseVolume(buffer, false).range).toEqual([-100, -70]);
  });
});

const g = inspectHeader(fixture().buffer).g;
describe("spatial navigation", () => {
  it("converts native permutations and flips to physical RAS and LPS", () => {
    const p: Point = [3, 2, 1];
    expect(voxelToWorld(g, p)).toEqual([14, 1, 6]);
    expect(rasToLps([14, 1, 6])).toEqual([-14, -1, 6]);
    expect(worldToVoxel(g, [14, 1, 6])).toEqual(p);
  });
  it("round trips fractional coordinates under oblique rotation", () => {
    const rotated = grid(
      [3, 3, 3],
      [1, 1, 2],
      [
        [0.8, -0.6, 0, 14],
        [0.6, 0.8, 0, -9],
        [0, 0, 2, 0],
        [0, 0, 0, 1],
      ],
    );
    const p: Point = [1, 1.2, 2];
    worldToVoxel(rotated, voxelToWorld(rotated, p)).forEach((n, i) => expect(n).toBeCloseTo(p[i]!));
  });
  it("clamps each view on its own native axis including depths above 160", () => {
    const big = { ...g, dims: [5, 4, 301] as Point };
    const p: Point = [14, 1, 6];
    expect([0, 1, 2].map((i) => sliceAt(big, p, i).max)).toEqual([301, 5, 4]);
    expect(sliceAt(big, p, 0).move(999)).toEqual([14, 1, 1202]);
    expect(sliceAt(big, p, 2).move(-2)).toEqual([11, 1, 6]);
  });
  it("rejects incompatible grids including subvoxel offsets", () => {
    expect(alignmentError(g, g)).toBeNull();
    expect(alignmentError(g, { ...g, dims: [5, 6, 3] })).toMatch(/Dimensions/);
    expect(alignmentError(g, { ...g, spacing: [1, 3, 4] })).toMatch(/spacing/);
    expect(alignmentError(g, { ...g, orientation: "RAS" })).toMatch(/Orientation/);
    const other = structuredClone(g);
    other.affine[1]![3] = -4.98;
    expect(alignmentError(g, other)).toMatch(/Affine/);
  });
});
describe("mask labels", () => {
  it("keeps the target inside disconnected and single-voxel labels, without edits", () => {
    const { pixels } = fixture(),
      original = pixels.slice();
    const regions = indexVessels(pixels, g);
    expect(regions[5]).toMatchObject({ min: [0, 0, 0], max: [4, 3, 2], count: 2 });
    expect([
      [0, 0, 0],
      [4, 3, 2],
    ]).toContainEqual(regions[5]!.target);
    expect(regions[15]?.target).toEqual([4, 2, 0]);
    expect(regions[7]).toBeUndefined();
    expect(pixels).toEqual(original);
  });
  it("rejects fractional labels and allows all-background cases", () => {
    const data = new Float32Array(60);
    expect(indexVessels(data, g)).toEqual({});
    data[3] = 0.5;
    expect(() => indexVessels(data, g)).toThrow(/integers/);
  });
});

const state = useViewer.getState;
function volume(mask = false): Volume {
  const { buffer, ...v } = parseVolume(fixture().buffer, mask);
  return { ...v, bytes: buffer.byteLength, image: {} as Volume["image"] };
}
describe("NIfTI viewer state", () => {
  beforeEach(() => state().clear());
  it("supports masks first and rechecks overlays after base changes", () => {
    state().put("gt", volume(true));
    expect(state().overlay).toBeNull();
    state().put("patient", volume());
    expect(state().overlay).toBe("gt");
    const atlas = volume();
    atlas.grid.affine[0]![3] = 23;
    state().put("atlas", atlas);
    expect(state().overlay).toBeNull();
    state().show("gt");
    expect(state().overlay).toBeNull();
    expect(blocked(state(), "gt")).toMatch(/Affine/);
    state().show("patient");
    state().show("gt");
    expect(state().overlay).toBe("gt");
  });
  it("uses one world position across slices, label focus and GT/prediction switches", () => {
    state().put("patient", volume());
    state().put("gt", volume(true));
    state().focus(15);
    expect(state().world).toEqual([14, 3, 2]);
    state().slice(0, 3);
    expect(state().world).toEqual([14, 3, 10]);
    state().put("prediction", volume(true));
    expect(state().overlay).toBe("prediction");
    state().focus(99);
    expect(state().selected).toBeNull();
    expect(state().world).toEqual([14, 3, 10]);
    expect([0, 1, 2].map((i) => sliceAt(g, state().world, i).value)).toEqual([3, 5, 2]);
  });
  it("does not expose synthetic data or change demo state", () => {
    const demo = useStudio.getState();
    state().put("patient", volume());
    state().slice(0, 3);
    expect(state()).not.toHaveProperty("comparison");
    expect(state()).not.toHaveProperty("mip");
    expect(useStudio.getState()).toBe(demo);
    state().clear();
    expect(state().files).toEqual({});
    expect(state().base).toBeNull();
  });
});
