# Vascular Studio

**Research Prototype — Not for Clinical Use.**

Vascular Studio is a browser-based cerebral vascular imaging workspace built with React 19, TanStack Start, TypeScript, Vite, Tailwind CSS and Zustand. The existing [Lovable project](https://lovable.dev/projects/b4f20904-c07a-4fa6-a344-3e2aefaec2ef) opens in a labeled synthetic demo. Importing a NIfTI volume switches to local viewing. The demo's mock metrics, algorithm previews, drawing tools and CSV export disappear during a local session.

## Run locally

Use Bun and a current Node.js installation. Phase 1 was checked on Windows with Bun 1.5 and Node 24. Use a desktop browser with WebGL2, Web Workers and native gzip decompression.

```sh
git clone -b feat/niivue-integration https://github.com/j0300526-cmyk/four-frame-medical-lab.git
cd four-frame-medical-lab
bun install --frozen-lockfile
bun scripts/phantoms.ts
bun run dev
```

Open the local URL printed by Vite. Keep the existing Bun lockfile and Lovable configuration. Work on feature branches and merge normally to preserve the connected branch's history. See [AGENTS.md](AGENTS.md).

## Try the generated sample

The script writes small geometric phantoms into the ignored `phantoms/` folder. No download, patient files or research license is needed.

1. Choose **Import files → Patient CTA / MRA** and open `patient.nii.gz`. Expect a 96 × 80 × 64 LAS grid, three sections and a 3D volume.
2. Import `ground-truth.nii` as **Ground Truth**. Enable **Use TopCoW 2024 names** for this sample and select R-MCA. The crosshair lands on a foreground voxel, the slices zoom to the region, and the panel shows its native voxel bounds.
3. Import `prediction.nii.gz` as **Prediction**. Toggle between Ground Truth and Prediction in the right panel to compare the two masks at one physical position. Use the color swatches, eye controls, opacity and **Isolate vessel** to adjust the display.
4. Import `misaligned.nii` as **Registered mask**. Its origin is shifted by 7 mm. The explorer must report an affine mismatch and keep it off the image.
5. To exercise the other slots, load the sample image as **Reference Atlas** or **Registered volume**. These are independent backgrounds. Selecting a background retains the physical point when it lies inside the new grid. The viewer checks mask alignment again.
6. Choose **Clear files & return to demo** to release local volumes. Reloading also clears the session.

**Controls** — Click to position the crosshair, scroll over a section to step through slices, or use the per-plane sliders. Select H to pan by dragging, Z to zoom with the wheel, W to adjust window and level by dragging, and C to return to crosshair mode. Drag the 3D view to rotate it. Use a tile's expand button and Escape to maximize and restore. The real views always share one position. The orientation letters appear in the corner of each slice.

## Input contract and limits

- Single-file, little-endian NIfTI-1 `.nii` and `.nii.gz` with one scalar 3D image, explicit millimetre units and a usable sform or qform. Supported voxel storage is uint8, int16, int32, uint16 or float32. The loader checks the signature, header, dimensions, spacing, scaling, transform and exact payload length. It rejects missing spatial metadata and ambiguous axis assignments. An explicit sform takes precedence.
- Masks contain unscaled integer IDs from 0 through 4095, with 0 as background and up to 256 distinct foreground labels. Integer-valued float32 masks are accepted. Generic names are the default. Only enable TopCoW names when the mask follows the [official 2024 definitions](https://topcow24.grand-challenge.org/data/), IDs 1–12 and 15. A binary foreground class does not identify an artery.
- One active background and one mask at a time. Dimensions and orientation must agree, spacing differences must be at most 0.00001 mm per axis and corner displacement at most 0.001 mm per RAS component. Incompatible masks remain listed with a reason. No automatic registration or resampling is performed. Matching grids cannot establish subject identity or anatomical accuracy.
- The input and decoded file limits are each 256 MiB. The grid is limited to 2048 per axis and 96 × 1024² voxels. The session budget is 512 MiB of decoded file sizes. Working buffers and GPU textures require additional memory. Some devices may fail below these limits. Use smaller volumes if needed. Without WebGL2, the viewer offers retry and the labeled demo remains available.
- PNG/JPEG previews belong to demo mode. DICOM, NRRD, meshes, automatic segmentation, registration execution, evaluation on local images, measurement, mask editing and exports remain planned. See [roadmap.md](roadmap.md).

## Architecture and privacy

- `AppShell.tsx` preserves module navigation, the resizable explorers and the toolbar. `LocalPanels.tsx` and `NiftiViewport.tsx` handle local data. `MedicalViewport.tsx` and `demo.ts` retain the synthetic path with separate state.
- `local-volume.ts` starts a cancelable worker. `nifti.worker.ts` and `nifti.ts` stream decompression into a header-sized allocation followed by the exact allowed volume allocation. The worker indexes labels, checks intensities and transfers the buffer to the browser thread. The renderer receives a normalized display header and the original voxel values.
- `store.ts` keeps local volume handles in memory. `spatial.ts` maps native zero-based voxel centers to a shared RAS point in millimetres. LPS conversion negates the first two coordinates. One-based section controls follow the signed permutation of the acquisition grid. Oblique scans retain their native slice planes.
- `vascular.ts` computes inclusive bounds and the foreground voxel nearest the class centroid using voxel spacing. Disconnected islands contribute to the same class. No smoothing, gap filling, component deletion or synthetic anchors are applied to the mask.
- `niivue.ts` uses the [NiiVue API](https://niivue.com/docs/api/niivue/) and [custom layouts](https://niivue.com/docs/layouts/) with one WebGL2 canvas. Browser-only imports keep WebGL out of SSR. NiiVue uses nearest-neighbor interpolation and label lookup tables. Cleanup stops observers, listeners, workers and the WebGL context. The demo revokes its object URLs.
- Local files stay in session memory. The viewer does not upload them, place filenames in links, or write files to browser storage. Module links carry only the selected workspace. No inference service or registration backend is connected. Keep datasets outside version control.

## Verification

```sh
bun run test
bun run lint
bun x tsc --noEmit
bun run build
```

Phase 1 passed all 39 Vitest tests across four files, TypeScript and the production build. ESLint reported zero errors and six existing React Fast Refresh warnings in shared UI components. Vite reported large lazy chunks for NiiVue and compression codecs.

Chrome with SwiftShader WebGL2 rendered the generated phantoms in the development app and production assets. Checks covered all six import slots, linked position and scrolling, pan, zoom, window/level, maximization, label focus, hiding, isolation, incompatible masks, switching modules, clearing local data and unavailable WebGL2. The built SSR handler returned HTTP 200 without loading NiiVue. These checks used generated data and software rendering. Hardware-specific GPU behavior and large research datasets remain unverified.
