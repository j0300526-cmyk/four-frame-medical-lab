import { readVolume, type Request } from "./nifti";

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const result = await readVolume(data);
    self.postMessage(result, { transfer: [result.buffer] });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "Invalid NIfTI or gzip stream.",
    });
  }
};
