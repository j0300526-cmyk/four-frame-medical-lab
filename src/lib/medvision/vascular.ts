import type { Label } from './store';
// TopCoW 2024 label IDs: https://topcow24.grand-challenge.org/data/
export const vesselDefinitions = [
 {id:1,name:'BA',full:'Basilar artery',color:'#f2bc64'},
 {id:2,name:'R-PCA',full:'Right posterior cerebral artery',color:'#9a91ed'},
 {id:3,name:'L-PCA',full:'Left posterior cerebral artery',color:'#c39cf0'},
 {id:4,name:'R-ICA',full:'Right internal carotid artery',color:'#64b5f6'},
 {id:5,name:'R-MCA',full:'Right middle cerebral artery',color:'#5fd5b1'},
 {id:6,name:'L-ICA',full:'Left internal carotid artery',color:'#86c9ff'},
 {id:7,name:'L-MCA',full:'Left middle cerebral artery',color:'#92e2c3'},
 {id:8,name:'R-Pcom',full:'Right posterior communicating artery',color:'#f18cab'},
 {id:9,name:'L-Pcom',full:'Left posterior communicating artery',color:'#fab9cf'},
 {id:10,name:'Acom',full:'Anterior communicating artery',color:'#efda75'},
 {id:11,name:'R-ACA',full:'Right anterior cerebral artery',color:'#ed976c'},
 {id:12,name:'L-ACA',full:'Left anterior cerebral artery',color:'#ffc39b'},
 {id:15,name:'3rd-A2',full:'Third A2 variant',color:'#6ad4df'},
];
export const vascularLabels:Label[]=vesselDefinitions.map(v=>({...v,visible:true}));
export const algorithms=['SyN','VoxelMorph','NiftyReg'];
export const dataLayers=['Patient CTA','Reference Atlas','Ground Truth','SyN Result','VoxelMorph Result','NiftyReg Result'];
export type Metric={vessel:string;algorithm:string;dice:number;clDice:number;hd95:number;components:number};
export const mockMetrics:Metric[]=vesselDefinitions.flatMap((v,i)=>algorithms.map((algorithm,a)=>({vessel:v.name,algorithm,dice:Number((.93-a*.018-(i%5)*.011).toFixed(3)),clDice:Number((.955-a*.012-(i%4)*.013).toFixed(3)),hd95:Number((1.15+a*.38+(i%5)*.16).toFixed(2)),components:1+((i+a)%6===0?1:0)})));
export function metricsCsv(rows=mockMetrics){return ['data_type,vessel,algorithm,Dice,clDice,HD95_mm,Connected_Components',...rows.map(r=>`SYNTHETIC_MOCK,${r.vessel},${r.algorithm},${r.dice},${r.clDice},${r.hd95},${r.components}`)].join('\r\n')+'\r\n'}
export function exportMetrics(){const url=URL.createObjectURL(new Blob([metricsCsv()],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='vascular-studio-demo-metrics.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
export function vesselAnchor(id:number){const v=vesselDefinitions.find(v=>v.id===id);return {x:v?.name.startsWith('R-')?38:v?.name.startsWith('L-')?62:50,y:id===1?67:id>=10?36:49}}
