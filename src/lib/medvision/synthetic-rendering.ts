export function drawBrain(
  canvas: HTMLCanvasElement,
  axis: number,
  slice: number,
  contrast: number,
  level: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const n = 420;
  canvas.width = n;
  canvas.height = n;
  const image = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const nx = (x - n / 2) / (axis === 2 ? 132 : 147),
        ny = (y - n / 2) / (axis === 0 ? 173 : 163);
      const r = Math.sqrt(nx * nx + ny * ny);
      let v = 0;
      const noise = (((Math.sin(x * 127.1 + y * 311.7 + slice) * 43758.5453) % 1) + 1) % 1;
      if (r < 1) {
        const folds =
          Math.sin(nx * 25 + Math.sin(ny * 16) * 2.8) +
          Math.sin(ny * 31 + Math.cos(nx * 19) * 2) +
          Math.cos((nx * nx + ny * ny) * 65 + slice * 0.06);
        v = 90 + folds * 16 + noise * 24;
        if (r > 0.83) v = 70 + folds * 25 + noise * 22;
        if (r > 0.94) v = 158 + noise * 30;
        if (r > 0.985) v = 44;
        const vent =
          axis === 0
            ? Math.exp(-((Math.abs(nx) - 0.15) ** 2 / 0.005 + (ny + 0.04) ** 2 / 0.06))
            : Math.exp(-(nx ** 2 / 0.018 + (ny + 0.12) ** 2 / 0.05));
        v -= vent * 100;
        if (Math.abs(nx) < 0.009 && axis !== 2) v = 25;
        if (axis !== 0 && ny > 0.52) v += Math.sin(nx * 65 + ny * 32) * 22;
      }
      if (r > 1 && r < 1.06) v = 28 + noise * 20;
      if (r >= 1.06 && r < 1.083) v = 70 + noise * 25;
      v = Math.max(0, Math.min(255, v * contrast + (40 - level) * 1.5));
      const i = (y * n + x) * 4;
      image.data[i] = v;
      image.data[i + 1] = v;
      image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
}
