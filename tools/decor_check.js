#!/usr/bin/env node
/** Checks every decor record (data/city/decor.js) against its model: rays through the band, from 0.8 m in front of the face, hit it where the record says it is (so a text in a court or a room is checked too). Prints a line per face; "<<<" marks letters buried in, or floating off, the model. Usage: node tools/decor_check.js [root] [id,id]. Gables (dec-0007 to 0011) are triangles, so misses there are expected. */
const fs=require('fs');const root=process.argv[2]||require("path").resolve(__dirname,"..");global.window=global;
const store={};global.Rome={data:{define:(k,v)=>store[k]=v,get:k=>store[k]}};
for(const f of ['landmarks','gates','decor'])eval(fs.readFileSync(root+'/data/city/'+f+'.js','utf8'));
const lms=Object.fromEntries(store.landmarks.map(l=>[l.id,l]));
for(const g of store.gates)lms[g.id]={modelId:'K04_wall_gate',part:g.name==='Porta Esquilina'?'gate_arch_triple':'gate_arch_single'}; // GATE_ARCHES in plan/schema.js
const cache={};
function tris(id,name='L0'){if(cache[id+name])return cache[id+name];eval(fs.readFileSync(root+'/data/models/'+id+'.js','utf8'));const m=store['model/'+id];const T=[];
 for(const part of m.parts[name]){const bb=Buffer.from(part.positions,'base64');const p=new Int16Array(bb.buffer.slice(bb.byteOffset,bb.byteOffset+bb.length));const ib=Buffer.from(part.indices,'base64');const ix=new Uint16Array(ib.buffer.slice(ib.byteOffset,ib.byteOffset+ib.length));
  for(let k=0;k<ix.length;k+=3){T.push([0,1,2].map(j=>[p[ix[k+j]*3]/100,p[ix[k+j]*3+1]/100,p[ix[k+j]*3+2]/100]));}}
 return cache[id+name]=T;}
function hit(T,o,d){let best=null;for(const t of T){const[a,b,c]=t;const e1=b.map((v,i)=>v-a[i]),e2=c.map((v,i)=>v-a[i]);const h=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]];const det=e1[0]*h[0]+e1[1]*h[1]+e1[2]*h[2];if(Math.abs(det)<1e-9)continue;const f=1/det;const s=o.map((v,i)=>v-a[i]);const u=f*(s[0]*h[0]+s[1]*h[1]+s[2]*h[2]);if(u<0||u>1)continue;const q=[s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]];const v=f*(d[0]*q[0]+d[1]*q[1]+d[2]*q[2]);if(v<0||u+v>1)continue;const tt=f*(e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2]);if(tt>0&&(best===null||tt<best))best=tt;}return best;}
const only=process.argv[3];
for(const r of store.decor){if(only&&!only.split(',').includes(r.id))continue;const lm=lms[r.landmarkId];const T=tris(lm.modelId,lm.part);
 const ax=r.axis==='x',tan=Math.tan((r.tilt||0)*Math.PI/180);
 const faces=r.face==='both'?[-1,1]:r.face==='back'?[1]:[-1];
 for(const k of faces){const z=k<0?r.z:(r.zBack!==undefined?r.zBack:-r.z);
  const res=[];
  for(let i=0;i<=6;i++)for(let j=0;j<=2;j++){const a=r.x0+(r.x1-r.x0)*(0.05+0.9*i/6),y=r.y0+(r.y1-r.y0)*(0.15+0.7*j/2);
   // ray from outside towards the model along -k direction
   const n0=z-k*(y-r.y0)*tan+k*0.8;const D=ax?[-k,0,0]:[0,0,-k],O=ax?[n0,y,a]:[a,y,n0];
   const t=hit(T,O,D);const hz=t===null?null:(ax?O[0]+D[0]*t:O[2]+D[2]*t);
   const exp=z-k*(y-r.y0)*tan;res.push(hz===null?'miss':(hz-exp));}
  const nums=res.filter(v=>v!=='miss'),bad=nums.filter(v=>v<-0.045||v>0.25).length,miss=res.length-nums.length;
  const med=nums.sort((a,b)=>a-b)[Math.floor(nums.length/2)];
  if(process.env.DBG)console.log(res.map(v=>v==='miss'?v:v.toFixed(2)).join(' '));console.log(r.id,'k='+k,'planeZ',z,'bad',bad+'/'+res.length,'miss',miss,'median offset',med===undefined?'-':med.toFixed(2),(bad||miss)?'<<<':''); }}
