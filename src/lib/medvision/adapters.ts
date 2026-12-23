// Contracts only. No medical data leaves the browser in this prototype.
export interface VolumeAdapter { load(file: File): Promise<void>; setSlice(axis: 'axial'|'coronal'|'sagittal', index:number): void; dispose(): void; }
export interface ResearchEngine { register(input:{fixed:File;moving:File;method:string}):Promise<{transform:Float32Array}>; segment(input:{volume:File;model:string}):Promise<{mask:ArrayBuffer}>; }
export const formatSupport = [{format:'PNG / JPEG',status:'Local image preview'},{format:'NIfTI (.nii, .nii.gz)',status:'Planned · NiiVue adapter'},{format:'DICOM (.dcm)',status:'Planned integration'},{format:'NRRD',status:'Planned integration'},{format:'STL / OBJ',status:'Planned integration'}];
