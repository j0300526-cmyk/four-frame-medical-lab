# Vascular Studio roadmap

**Research Prototype — Not for Clinical Use.**

## Phase 1 · Local medical imaging

- [x] Preserve the Lovable shell, themes, resizable explorers, navigation and explicitly labeled demonstration studies.
- [x] Load independent patient CTA/MRA, atlas, registered volume, Ground Truth, prediction and registered mask slots. Accept validated little-endian, single-file 3D NIfTI-1 in `.nii` or `.nii.gz` with millimetre units and sform or qform. PNG/JPEG previews remain part of the demo.
- [x] Bound gzip expansion, validate metadata and index labels in a worker. Keep local medical data in memory and cancel outstanding loads on cleanup.
- [x] Share one browser-only NiiVue canvas across axial, coronal, sagittal and 3D views. Link navigation by RAS millimetres. Support orientation markers, slice controls, zoom, pan, window/level and maximization.
- [x] Gate overlays on grid compatibility. Support nearest-neighbor label display, per-class color and visibility, opacity, isolation and switching masks.
- [x] Derive bounds and focus points from occupied voxels. List only observed labels. Offer the [TopCoW 2024 mapping](https://topcow24.grand-challenge.org/data/) as an explicit choice.
- [x] Separate demo state and local state. Hide simulated metrics, simulated algorithm output and mock export actions in local mode.

### Reproduce the checks

Install with `bun install --frozen-lockfile`, generate samples with `bun scripts/phantoms.ts`, then start `bun run dev`. Follow the [sample walkthrough](README.md#try-the-generated-sample). Load the patient and two masks, then confirm that the shifted mask is blocked. The [architecture and privacy notes](README.md#architecture-and-privacy) describe the worker, spatial transforms, Zustand session and renderer.

The Phase 1 run passed 39 tests, TypeScript and the production build. Lint passed with six existing Fast Refresh warnings. Chrome rendered all four views with software WebGL2 and generated phantoms. The unavailable-WebGL path was also exercised. The build warns about lazy chunk sizes.

### Remaining validation and limits

- Test native desktop GPUs, more browsers, memory pressure and large appropriately licensed research datasets. The current browser checks use software rendering and small generated files.
- Support one background and one compatible mask at a time. The current loader limits files to 256 MiB each and a session to 512 MiB of decoded files. See the [full input contract](README.md#input-contract-and-limits).
- Extend import support only with matching format, geometry and memory tests. NIfTI-2, time series, DICOM, NRRD and mesh import are outside this phase.
- Keep manual segmentation edits, mask and screenshot export, quantitative measurements, real MIP, error maps, connectivity analysis, evaluation and reports marked as future work.

## Future phases

Registration execution, explicit resampling, automatic segmentation and AI inference require separate design and validation. The current workstation only opens externally prepared results. No FastAPI service or remote engine is part of Phase 1. Keep medical files local and preserve the connected Lovable branch history.
