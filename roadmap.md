# Current work
- [x] Rebrand and specialize the existing workspace with Data and Vessel Explorers.
- [x] Add synchronized vessel focus, layers, MIP simulation, and comparison controls.
- [x] Add evaluation, mock metric CSV export, and verify existing/new interactions.

# Integration boundaries
- Patient images stay local. Real volume rendering and registration require future NiiVue/FastAPI adapters.
- Vessel geometry, MIP, error maps, and algorithm metrics are synthetic demonstrations, not patient-derived computations.
- Existing planned mask/screenshot exports and measurement tools remain labeled as planned.
