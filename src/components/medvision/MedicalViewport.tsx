import { useEffect, useRef, useState } from 'react';
import { Box, Layers, Maximize2, RotateCcw } from 'lucide-react';
import { useStudio, zoomAt } from '@/lib/medvision/store';

function drawBrain(canvas:HTMLCanvasElement,axis:number,slice:number,contrast:number,level:number) {
 const ctx=canvas.getContext('2d');if(!ctx)return;const n=420;canvas.width=n;canvas.height=n;const image=ctx.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++) {const nx=(x-n/2)/(axis===2?132:147),ny=(y-n/2)/(axis===0?173:163);const r=Math.sqrt(nx*nx+ny*ny);let v=0;
 const noise=((Math.sin(x*127.1+y*311.7+slice)*43758.5453)%1+1)%1;
 if(r<1){const folds=Math.sin(nx*25+Math.sin(ny*16)*2.8)+Math.sin(ny*31+Math.cos(nx*19)*2)+Math.cos((nx*nx+ny*ny)*65+slice*.06);v=90+folds*16+noise*24; if(r>.83)v=70+folds*25+noise*22; if(r>.94)v=158+noise*30;if(r>.985)v=44;
 const vent=axis===0?Math.exp(-((Math.abs(nx)-.15)**2/.005+(ny+.04)**2/.06)):Math.exp(-(nx**2/.018+(ny+.12)**2/.05));v-=vent*100;
 if(Math.abs(nx)<.009&&axis!==2)v=25;if(axis!==0&&ny>.52)v+=Math.sin(nx*65+ny*32)*22;}
 if(r>1&&r<1.06)v=28+noise*20;if(r>=1.06&&r<1.083)v=70+noise*25;
 v=Math.max(0,Math.min(255,v*contrast+(40-level)*1.5));const i=(y*n+x)*4;image.data[i]=v;image.data[i+1]=v;image.data[i+2]=v;image.data[i+3]=255;}
 ctx.putImageData(image,0,0);
}
export function VesselModel({volume=false}:{volume?:boolean}) {
 const {labels,opacity}=useStudio();
 return <svg className={volume?'vessel-model':'vessel-overlay'} viewBox="0 0 420 420" aria-label="Synthetic cerebral vascular model">
 <defs><filter id={volume?'vessel-glow':'overlay-glow'}><feGaussianBlur stdDeviation="2.2"/></filter></defs>
 {labels.filter(l=>l.visible).map(l=><g key={l.id} fill="none" stroke={l.color} strokeLinecap="round" strokeLinejoin="round" opacity={volume?.95:opacity/100}>
 {[0,1,2,3].map(b=>{const side=b%2===0?-1:1;const x=210+side*(l.id*5+12);const end=210+side*(56+b*18+l.id*7);const y=128+l.id*17;const path=`M 210 330 C ${x} 290, ${x-side*18} 220, ${x} ${y+52} C ${x+side*24} ${y+20}, ${end} ${y+36}, ${end} ${y-28} M ${x} ${y+52} Q ${end} ${y+70} ${end+side*22} ${y+22} M ${end} ${y} q ${side*24} -12 ${side*31} -42`;return <g key={b}>{volume&&<path d={path} strokeWidth={6-b*.65} filter="url(#vessel-glow)" opacity=".4"/>}<path d={path} strokeWidth={volume?4-b*.6:2.1-b*.3}/>{volume&&<path d={path} stroke="var(--canvas-text)" strokeWidth=".7" opacity=".3"/>}</g>;})}
 </g>)}
 {volume&&<g stroke="var(--canvas-muted)" opacity=".12" fill="none"><ellipse cx="210" cy="212" rx="152" ry="173"/><ellipse cx="210" cy="212" rx="100" ry="173"/><path d="M58 212H362M210 40V385"/></g>}
 </svg>;
}
export function MedicalViewport({axis,index,maximized,onMaximize,localImage,studyIndex=0}:{axis:string;index:number;maximized:boolean;onMaximize:()=>void;localImage:string|null;studyIndex?:number}) {
 const canvas=useRef<HTMLCanvasElement>(null),surface=useRef<HTMLDivElement>(null);const {slices,setSlice,tool,resetVersion,window:windowWidth,level,setWindow,setLevel,comparison,split}=useStudio();const slice=slices[index]??80;
 const [transform,setTransform]=useState({z:1,x:0,y:0});const [cross,setCross]=useState({x:50,y:50});const [contrast,setContrast]=useState(1);const [marks,setMarks]=useState<{x:number;y:number}[]>([]);const [rotation,setRotation]=useState(0);
 const volume=index===3;const drag=useRef<{x:number;y:number}|null>(null);
 useEffect(()=>{if(canvas.current)drawBrain(canvas.current,index,slice+studyIndex*23,400/windowWidth,level)},[index,slice,windowWidth,level,studyIndex]);
 useEffect(()=>{setTransform({z:1,x:0,y:0});setContrast(1);setCross({x:50,y:50});setMarks([]);setRotation(0)},[resetVersion]);
 useEffect(()=>{const el=surface.current;if(!el)return;const wheel=(e:WheelEvent)=>{e.preventDefault();const r=el.getBoundingClientRect();setTransform(t=>zoomAt(t.z,t.x,t.y,e.clientX-r.left,e.clientY-r.top,e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1)))};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel)},[]);
 return <section className={`medical-viewport ${maximized?'is-maximized':''}`} aria-label={`${axis} viewport`}>
 <div className="viewport-title"><span className={`axis-dot axis-${index}`}/>{volume?<Box size={13}/>:<Layers size={13}/>}<b>{axis}</b><span className="viewport-sim">{volume?'DEMO MODEL':'SYNTHETIC'}</span><button aria-label={`Maximize ${axis}`} title={`Maximize ${axis}`} onClick={onMaximize}><Maximize2 size={13}/></button></div>
 <div ref={surface} className={`imaging-surface tool-${tool.toLowerCase()} comparison-${comparison.toLowerCase().replaceAll(' ','-')}`} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY};const r=e.currentTarget.getBoundingClientRect();const point={x:(e.clientX-r.left)/r.width*100,y:(e.clientY-r.top)/r.height*100};if(tool==='Crosshair'||tool==='Select')setCross(point);if(tool==='Brush')setMarks(m=>[...m,point]);if(tool==='Eraser')setMarks([]);}} onPointerMove={e=>{if(!drag.current)return;const dx=e.clientX-drag.current.x,dy=e.clientY-drag.current.y;if(volume)setRotation(r=>r+dx*.5);else if(tool==='Pan')setTransform(t=>({...t,x:t.x+dx,y:t.y+dy}));else if(tool==='Zoom')setTransform(t=>({...t,z:Math.max(.5,Math.min(5,t.z*Math.exp(-dy*.01)))}));else if(tool==='Window / level'){setWindow(Math.max(100,Math.min(900,windowWidth+dx*2)));setLevel(Math.max(0,Math.min(100,level+dy*.4)))}else if(tool==='Brush'){const r=e.currentTarget.getBoundingClientRect();setMarks(m=>[...m,{x:(e.clientX-r.left)/r.width*100,y:(e.clientY-r.top)/r.height*100}])}drag.current={x:e.clientX,y:e.clientY};}} onPointerUp={()=>{drag.current=null;}}>
 {comparison==='Before/after slider'&&!volume&&<><div className="comparison-after" style={{left:`${split}%`}}/><div className="comparison-divider" style={{left:`${split}%`}}><span>Before / After · Synthetic</span></div></>}<span className="orientation top">{index===0?'A':'S'}</span><span className="orientation left">{index===2?'A':'R'}</span><span className="orientation right">{index===2?'P':'L'}</span><span className="orientation bottom">{index===0?'P':'I'}</span>
 <div className="image-transform" style={{transform:`translate(${transform.x}px,${transform.y}px) scale(${transform.z})`,transformOrigin:'0 0'}}>
 {volume?<div className="volume-rotation" style={{transform:`rotate(${rotation}deg)`}}><VesselModel volume/></div>:<>{localImage?<img src={localImage} alt="Locally opened research image"/>:<canvas ref={canvas} aria-label={`Synthetic ${axis.toLowerCase()} brain image`}/>}<VesselModel/></>}
 </div>
 {!volume&&<><div className="crosshair-h" style={{top:`${cross.y}%`}}/><div className="crosshair-v" style={{left:`${cross.x}%`}}/><div className="crosshair-center" style={{left:`${cross.x}%`,top:`${cross.y}%`}}/>{marks.map((m,i)=><i key={i} className="brush-mark" style={{left:`${m.x}%`,top:`${m.y}%`,width:useStudio.getState().brush,height:useStudio.getState().brush,background:useStudio.getState().labels.find(l=>l.id===useStudio.getState().selected)?.color??'var(--primary)'}}/>)}</>}
 <div className="image-info"><span>{volume?'Cerebral vascular network':'TOF_3D_ANGIO'}</span><span>{volume?'Simulated surface preview':`W: ${windowWidth}  L: ${level}`}</span></div><span className="zoom-info">{Math.round(transform.z*100)}%<br/><span className="scale-rule"/>50 mm</span>
 {volume&&<div className="orientation-cube">S<br/>R &nbsp; A</div>}
 </div>
 <div className="slice-control">{volume?<><span>Drag to rotate · Scroll to zoom</span><button aria-label="Reset 3D camera" onClick={()=>{setRotation(0);setTransform({z:1,x:0,y:0})}}><RotateCcw size={13}/></button></>:<><span>Slice</span><input aria-label={`${axis} slice`} type="range" min="1" max="160" value={slice} onChange={e=>setSlice(index,Number(e.target.value))}/><span className="slice-value">{slice} <em>/ 160</em></span></>}</div>
 </section>;
}
