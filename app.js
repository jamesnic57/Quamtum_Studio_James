const $=id=>document.getElementById(id);
const PITCHES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const pitchName=m=>PITCHES[((m%12)+12)%12]+(Math.floor(m/12)-1);
const keys=[...PITCHES];
keys.forEach(k=>{let o=document.createElement('option');o.textContent=k;$('key').appendChild(o)});
$('key').value='C#';

let lead=[],rhythm=[],sections=[],activeTrack='lead',selectedId=null,picked=73;
let leadActive=true,rhythmActive=true,activeSection=-1;

function arr(){return activeTrack==='lead'?lead:rhythm}
function maxBeat(){
 const last=Math.max(16,...lead.map(n=>n.t+n.d),...rhythm.map(n=>n.t+n.d));
 return Math.ceil(last/4)*4;
}
function sectionEnd(s){return (s.startBar+s.bars)*4}
function buildRuler(id){
 const el=$(id);el.innerHTML='';
 const beats=maxBeat(),bars=Math.ceil(beats/4);
 el.style.display='grid';el.style.gridTemplateColumns=`repeat(${bars}, minmax(38px,1fr))`;
 el.style.width=`${Math.max(850,bars*42)}px`;
 for(let i=0;i<bars;i++){const x=document.createElement('span');x.textContent=`${i+1}`;el.appendChild(x)}
}
function setupTimeline(which){
 const timeline=$(which==='lead'?'laneLead':'laneRhythm').parentElement;
 const ruler=$(which==='lead'?'rulerLead':'rulerRhythm');
 const lane=$(which==='lead'?'laneLead':'laneRhythm');
 const bars=Math.ceil(maxBeat()/4),w=Math.max(850,bars*42);
 timeline.style.width=w+'px';timeline.style.minWidth=w+'px';
 ruler.style.width=w+'px';lane.style.width=w+'px';
 lane.style.backgroundSize=`${100/bars}% 100%`;
}
function renderSections(){
 document.querySelectorAll('.sectionStrip').forEach(x=>x.remove());
 ['lead','rhythm'].forEach(which=>{
  const lane=$(which==='lead'?'laneLead':'laneRhythm');
  const strip=document.createElement('div');strip.className='sectionStrip';
  strip.style.cssText='height:25px;display:flex;position:relative;gap:2px;margin-bottom:3px;width:'+Math.max(850,Math.ceil(maxBeat()/4)*42)+'px';
  sections.forEach((s,i)=>{
   const b=document.createElement('button');b.textContent=s.name;
   b.style.cssText=`flex:${s.bars};min-width:0;padding:3px 4px;font-size:10px;overflow:hidden;white-space:nowrap;background:${i===activeSection?'#155468':'#26364b'};border-color:#3a506b`;
   b.title=`${s.name}: bars ${s.startBar+1}-${s.startBar+s.bars}`;
   b.onclick=()=>{activeSection=i;renderSections();$('editStatus').textContent=`Selected section: ${s.name} · bars ${s.startBar+1}–${s.startBar+s.bars}`};
   strip.appendChild(b);
  });
  lane.parentElement.insertBefore(strip,lane);
 });
}
function renderLane(which){
 const notes=which==='lead'?lead:rhythm,el=$(which==='lead'?'laneLead':'laneRhythm');
 el.innerHTML='';
 const beats=maxBeat();
 notes.forEach(n=>{
  const b=document.createElement('div');
  b.className='note '+(which==='rhythm'?'rh ':'')+(activeTrack===which&&selectedId===n.id?'sel':'');
  b.style.left=(n.t/beats*100)+'%';b.style.width=Math.max(.35,n.d/beats*100)+'%';
  b.textContent=pitchName(n.p);b.onclick=()=>selectNote(which,n.id);
  b.addEventListener('pointerdown',e=>dragNote(e,which,n));
  el.appendChild(b);
 });
}
function render(){buildRuler('rulerLead');buildRuler('rulerRhythm');setupTimeline('lead');setupTimeline('rhythm');renderLane('lead');renderLane('rhythm');renderSections()}
function renderPicker(){
 const el=$('picker');el.innerHTML='';
 for(let m=28;m<=96;m++){
  const b=document.createElement('button');b.className='pitch';
  b.style.background=[1,3,6,8,10].includes(m%12)?'#101722':'#26364b';
  if(m===picked)b.style.outline='2px solid #65d8e8';
  b.innerHTML=pitchName(m)+`<small>${m}</small>`;
  b.onclick=()=>{picked=m;$('pitchName').value=pitchName(m);renderPicker()};
  el.appendChild(b);
 }
}
function selectNote(which,id){
 activeTrack=which;selectedId=id;$('track').value=which;
 const n=arr().find(x=>x.id===id);if(!n)return;
 picked=n.p;$('pitchName').value=pitchName(n.p);$('position').value=n.t;
 $('duration').value=n.d;$('velocity').value=n.v;$('velocityText').textContent=n.v;
 $('articulation').value=n.a;$('editStatus').textContent=`Selected ${pitchName(n.p)} · ${n.a}`;
 renderPicker();render();
}
function dragNote(e,which,n){
 if(e.button!==0)return;
 const startX=e.clientX,startT=n.t,el=e.currentTarget;
 const scale=el.parentElement.clientWidth/maxBeat();
 el.setPointerCapture(e.pointerId);
 const move=ev=>{n.t=Math.max(0,Math.round((startT+(ev.clientX-startX)/scale)*8)/8);el.style.left=(n.t/maxBeat()*100)+'%'};
 const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);selectNote(which,n.id)};
 window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true});
}
$('velocity').oninput=()=>$('velocityText').textContent=$('velocity').value;
$('track').onchange=()=>{activeTrack=$('track').value;selectedId=null;render()};
$('add').onclick=()=>{
 activeTrack=$('track').value;const a=arr(),n={id:Math.max(0,...a.map(x=>x.id))+1,p:picked,
 t:Math.max(0,+$('position').value||0),d:Math.max(.125,+$('duration').value||.5),
 v:+$('velocity').value,a:$('articulation').value};
 a.push(n);selectNote(activeTrack,n.id);
};
$('apply').onclick=()=>{
 if(selectedId===null)return;const n=arr().find(x=>x.id===selectedId);if(!n)return;
 Object.assign(n,{p:picked,t:Math.max(0,+$('position').value||0),d:Math.max(.125,+$('duration').value||.5),v:+$('velocity').value,a:$('articulation').value});
 selectNote(activeTrack,n.id);
};
$('duplicate').onclick=()=>{
 if(selectedId===null)return;const n=arr().find(x=>x.id===selectedId);if(!n)return;
 const c={...n,id:Math.max(0,...arr().map(x=>x.id))+1,t:n.t+n.d};arr().push(c);selectNote(activeTrack,c.id);
};
$('delete').onclick=()=>{
 if(selectedId===null)return;const a=arr(),i=a.findIndex(x=>x.id===selectedId);
 if(i>=0)a.splice(i,1);selectedId=null;render();$('editStatus').textContent='Note deleted.';
};
$('leadToggle').onclick=()=>{leadActive=!leadActive;$('leadToggle').textContent=leadActive?'Lead ON':'Lead OFF';$('leadToggle').classList.toggle('selected',leadActive)};
$('rhythmToggle').onclick=()=>{rhythmActive=!rhythmActive;$('rhythmToggle').textContent=rhythmActive?'Rhythm ON':'Rhythm OFF';$('rhythmToggle').classList.toggle('selected',rhythmActive)};
function project(){
 return {app:'QUANTUM GUITAR STUDIO',version:'0.2.0',projectName:'FRACTURED DIMENSIONS',
 tempo:+$('tempo').value,key:$('key').value,scale:$('scale').value,meter:$('meter').value,
 composition:{sections,activeSection,mode:'full-composition'},
 tracks:{lead:{active:leadActive,voice:'crystalline-electric-guitar',notes:lead},
 rhythm:{active:rhythmActive,voice:'distorted-electric-guitar',notes:rhythm}}};
}
$('save').onclick=()=>{localStorage.setItem('qgs-project',JSON.stringify(project()));$('projectStatus').textContent='Project saved on this device.'};
$('export').onclick=()=>{
 const blob=new Blob([JSON.stringify(project(),null,2)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='quantum-guitar-project.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  const d=JSON.parse(await f.text());
  if(!d.tracks?.lead?.notes||!d.tracks?.rhythm?.notes)throw Error('Missing lead or rhythm track data');
  $('tempo').value=d.tempo||156;$('key').value=d.key||'C#';
  $('scale').value=d.scale||'Natural minor';$('meter').value=d.meter||'4/4';
  lead=d.tracks.lead.notes.map(n=>({...n}));rhythm=d.tracks.rhythm.notes.map(n=>({...n}));
  leadActive=d.tracks.lead.active!==false;rhythmActive=d.tracks.rhythm.active!==false;
  sections=d.composition?.sections||[];
  $('leadToggle').textContent=leadActive?'Lead ON':'Lead OFF';$('rhythmToggle').textContent=rhythmActive?'Rhythm ON':'Rhythm OFF';
  selectedId=null;activeSection=-1;render();
  $('projectStatus').textContent=`Imported ${f.name}: ${sections.length} sections, ${lead.length+rhythm.length} notes.`;
 }catch(err){$('projectStatus').textContent='Import failed: '+err.message}
 e.target.value='';
};
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
renderPicker();render();
Object.defineProperty(window,'leadActive',{get:()=>leadActive});
Object.defineProperty(window,'rhythmActive',{get:()=>rhythmActive});
Object.defineProperty(window,'lead',{get:()=>lead});
Object.defineProperty(window,'rhythm',{get:()=>rhythm});
