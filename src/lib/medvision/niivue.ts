// Imported only from the mounted canvas effect.
import { Niivue, SLICE_TYPE, DRAG_MODE } from "@niivue/niivue";
import { baseOf, overlayOf, useViewer, labelFor, type ViewerState } from "./store";

function applyLabels(s: ViewerState) {
  const mask = overlayOf(s);
  if (!mask) return;
  const ids = Object.keys(mask.regions!).map(Number);
  const lut = { I: [0], R: [0], G: [0], B: [0], A: [0] };
  for (const id of ids) {
    const rgb = parseInt(labelFor(s, id).color.slice(1), 16);
    const hidden = s.hidden.includes(id) || (s.isolated && id !== s.selected);
    lut.I.push(id);
    lut.R.push(rgb >> 16);
    lut.G.push((rgb >> 8) & 255);
    lut.B.push(rgb & 255);
    lut.A.push(hidden ? 0 : s.selected === null || s.selected === id ? 255 : 65);
  }
  mask.image.setColormapLabel(lut);
  mask.image.opacity = ids.length ? s.opacity / 100 : 0;
}

export function mountViewer(
  host: HTMLDivElement,
  ready: () => void,
  fail: (reason: string) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "Local NIfTI multiplanar viewer");
  host.append(canvas);
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) {
    canvas.remove();
    fail("WebGL2 is unavailable. Enable hardware acceleration or return to the synthetic demo.");
    return () => {};
  }
  const nv = new Niivue({
    dragAndDropEnabled: false,
    show3Dcrosshair: true,
    isOrientCube: true,
    isNearestInterpolation: true,
    backColor: [0.025, 0.045, 0.07, 1],
    crosshairColor: [0.24, 0.86, 0.83, 0.9],
    crosshairWidth: 0.38,
    crosshairWidthUnit: "percent",
    crosshairGap: 3,
    isCornerOrientationText: true,
    loadingText: "",
    clipPlaneHotKey: "",
    viewModeHotKey: "",
    cycleClipPlaneHotKey: "",
  });
  const limit = gl.getParameter(gl.MAX_3D_TEXTURE_SIZE);
  let alive = true,
    frame = 0,
    previous: ViewerState | undefined;
  let unsubscribe: () => void = () => {};
  const observer = new ResizeObserver(layout);
  function layout() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const tiles = Array.from(host.parentElement!.querySelectorAll<HTMLElement>("[data-plane]"));
    const types = [SLICE_TYPE.AXIAL, SLICE_TYPE.CORONAL, SLICE_TYPE.SAGITTAL, SLICE_TYPE.RENDER];
    nv.setCustomLayout(
      tiles.map((tile) => {
        const r = tile.getBoundingClientRect();
        return {
          sliceType: types[Number(tile.dataset["plane"])]!,
          position: [
            (r.x - bounds.x) / bounds.width,
            (r.y - bounds.y) / bounds.height,
            r.width / bounds.width,
            r.height / bounds.height,
          ],
        };
      }),
    );
  }
  const mutation = new MutationObserver(observeTiles);
  function observeTiles() {
    observer.disconnect();
    observer.observe(host);
    host.parentElement!.querySelectorAll("[data-plane]").forEach((el) => observer.observe(el));
    layout();
  }
  function update() {
    frame = 0;
    if (!alive) return;
    const s = useViewer.getState(),
      base = baseOf(s),
      mask = overlayOf(s);
    if (!base) return;
    if (base.grid.dims.some((n) => n > limit)) throw Error("GPU texture limit");
    const back = base.image;
    const changed = nv.volumes[0] !== back;
    const layers = changed || nv.volumes[1] !== mask?.image;
    const labels =
      layers ||
      s.selected !== previous?.selected ||
      s.isolated !== previous?.isolated ||
      s.hidden !== previous?.hidden ||
      s.colors !== previous?.colors ||
      s.opacity !== previous?.opacity ||
      s.topcow !== previous?.topcow;
    const lo = s.level - s.width / 2,
      hi = s.level + s.width / 2;
    const contrast = back.cal_min !== lo || back.cal_max !== hi;
    back.cal_min = lo;
    back.cal_max = hi;
    if (labels) applyLabels(s);
    if (layers) {
      if (nv.volumes[1]) nv.removeVolumeByIndex(1);
      if (changed) {
        if (nv.volumes.length) nv.removeVolumeByIndex(0);
        nv.addVolume(back);
      }
      if (mask) nv.addVolume(mask.image);
    } else if (contrast || (labels && mask)) nv.updateGLVolume();
    if (s.tool !== previous?.tool) {
      const mode =
        s.tool === "Pan" || s.tool === "Zoom"
          ? DRAG_MODE.pan
          : s.tool === "Window / level"
            ? DRAG_MODE.windowing
            : DRAG_MODE.crosshair;
      nv.setMouseEventConfig({
        leftButton: { primary: mode },
        rightButton: DRAG_MODE.windowing,
        centerButton: DRAG_MODE.pan,
      });
    }
    nv.scene.crosshairPos = nv.mm2frac(s.world, 0, true);
    if (changed || s.focusVersion !== previous?.focusVersion) {
      const region = s.selected ? mask?.regions?.[s.selected] : null;
      const pos = nv.frac2mm(nv.scene.crosshairPos),
        center = nv.frac2mm([0.5, 0.5, 0.5]);
      const { dims, spacing } = base.grid;
      const fov = Math.max(...dims.map((n, i) => n * spacing[i]!));
      const size = region
        ? Math.max(...region.max.map((n, i) => (n - region.min[i]! + 1) * spacing[i]!))
        : fov;
      const zoom = region ? Math.min(6, Math.max(1.25, fov / (size * 1.6))) : 1;
      nv.setPan2Dxyzmm(
        region
          ? [center[0] - pos[0] * zoom, center[1] - pos[1] * zoom, center[2] - pos[2] * zoom, zoom]
          : [0, 0, 0, 1],
      );
      if (!region) {
        nv.setScale(1);
        nv.setRenderAzimuthElevation(110, 15);
      }
    }
    previous = s;
    nv.drawScene();
  }
  function paint() {
    try {
      update();
      if (gl && gl.getError() === gl.OUT_OF_MEMORY) throw Error("GPU memory");
    } catch {
      fail("Unable to render this volume. Check WebGL2 memory or use a smaller image.");
    }
  }
  function lost() {
    if (alive) fail("WebGL2 context lost. Reload the viewer or use a smaller volume.");
  }
  canvas.addEventListener("webglcontextlost", lost);
  // Native navigation handles pan, crosshair, scrolling, W/L and 3D rotation.
  // Zoom around the current crosshair while keeping its screen position fixed.
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!previous || useViewer.getState().tool !== "Zoom") return;
      e.stopImmediatePropagation();
      e.preventDefault();
      const [x = 0, y = 0, z = 0, old = 1] = nv.scene.pan2Dxyzmm;
      const zoom = Math.max(0.25, Math.min(12, old * Math.exp(-e.deltaY * 0.002)));
      const p = nv.frac2mm(nv.scene.crosshairPos);
      nv.setPan2Dxyzmm([
        x + (old - zoom) * p[0],
        y + (old - zoom) * p[1],
        z + (old - zoom) * p[2],
        zoom,
      ]);
      nv.setScale(zoom);
    },
    { capture: true, passive: false },
  );
  void nv
    .attachToCanvas(canvas, false)
    .then(() => {
      if (!alive) {
        nv.cleanup();
        return;
      }
      nv.onLocationChange = () => {
        if (!previous || !nv.volumes.length) return;
        const p = nv.frac2mm(nv.scene.crosshairPos, 0, true);
        const s = useViewer.getState();
        if (s.world.some((v, i) => Math.abs(p[i]! - v) > 1e-4)) s.goTo([p[0], p[1], p[2]]);
      };
      nv.onIntensityChange = (v) => {
        if (
          v === nv.volumes[0] &&
          v === baseOf(useViewer.getState())?.image &&
          v.cal_max !== undefined &&
          v.cal_min !== undefined &&
          v.cal_max > v.cal_min
        )
          useViewer.setState({ level: (v.cal_max + v.cal_min) / 2, width: v.cal_max - v.cal_min });
      };
      // NiiVue 0.69 updates the image while dragging without emitting
      // intensityChange. Read the resulting range after its mouse handler.
      canvas.addEventListener("mousemove", (e) => {
        const v = nv.volumes[0];
        if (e.buttons && v && (e.buttons === 2 || previous?.tool === "Window / level"))
          nv.onIntensityChange(v);
      });
      update();
      observeTiles();
      mutation.observe(host.parentElement!, { childList: true });
      unsubscribe = useViewer.subscribe(() => {
        if (!frame) frame = requestAnimationFrame(paint);
      });
      ready();
    })
    .catch(() => {
      if (alive) fail("NiiVue could not initialize. Try a smaller volume or check WebGL2 support.");
    });
  return () => {
    alive = false;
    unsubscribe();
    cancelAnimationFrame(frame);
    observer.disconnect();
    mutation.disconnect();
    canvas.removeEventListener("webglcontextlost", lost);
    nv.cleanup();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
  };
}
