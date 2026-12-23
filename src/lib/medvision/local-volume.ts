import { sessionLimit, type Request, type Result } from "./nifti";
import { useViewer, isMask, type Role, type Volume } from "./store";

export async function loadLocal(file: File, role: Role, signal: AbortSignal): Promise<Volume> {
  if (import.meta.env.SSR) throw Error("Browser required");
  const files = useViewer.getState().files;
  const available =
    sessionLimit -
    Object.entries(files).reduce((n, [key, v]) => (key === role ? n : n + v.bytes), 0);
  const worker = new Worker(new URL("./nifti.worker.ts", import.meta.url), { type: "module" });
  const cancel = () => worker.terminate();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const result = await new Promise<Result>((resolve, reject) => {
      signal.addEventListener("abort", () => reject(Error("Cancelled")), { once: true });
      worker.onmessage = ({ data }: MessageEvent<Result>) => resolve(data);
      worker.onerror = (e) => {
        e.preventDefault();
        reject(Error("The NIfTI worker failed."));
      };
      worker.postMessage({ file, mask: isMask(role), available } satisfies Request);
    });
    if ("error" in result) throw Error(result.error);
    const { buffer, ...metadata } = result;
    const { NVImage } = await import("@niivue/niivue");
    signal.throwIfAborted();
    // The documented ArrayBuffer overload does not fetch a URL. Keep the
    // original filename out of NiiVue logs, error reporting and the DOM.
    const image = await NVImage.loadFromUrl({
      url: buffer,
      name: "local.nii",
      cal_min: metadata.range[0],
      cal_max: metadata.range[1],
    });
    if (!image.img || !image.hdr || metadata.grid.axes.some((a, i) => a !== image.permRAS?.[i]))
      throw Error("Renderer could not verify image orientation.");
    return { ...metadata, bytes: buffer.byteLength, image };
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
  }
}
