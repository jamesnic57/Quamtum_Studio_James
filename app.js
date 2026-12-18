const $=id=>document.getElementById(id);
const PITCHES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const pitchName=m=>PITCHES[m%12]+(Math.floor(m/12)-1);
const keys=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
keys.forEach(k=>{let o=document.createElement('option');o.textContent=k;$('key').appendChild(o)});
$('key').value='C#';
let lead=[{id:1,p:73,t:0,d:1.5,v:92,a:'Sustain'},{id:2,p:76,t:1.5,d:.5,v:96,a:'Normal'},{id:3,p:80,t:2,d:1.5,v:100,a:'Sustain'},{id:4,p:83,t:4,d:1.5,v:102,a:'Sustain'},{id:5,p:85,t:5.5,d:1,v:105,a:'Bend'},{id:6,p:80,t:7,d:.75,v:94,a:'Normal'}];
let rhythm=[{id:1,p:37,t:0,d:.5,v:120,a:'Palm mute'},{id:9,p:37,t:0,d:.5,v:120,a:'Palm mute'},{id:2,p:44,t:.5,d:.25,v:105,a:'Palm mute'},{id:3,p:49,t:.75,d:.25,v:108,a:'Palm mute'},{id:5,p:35,t:2,d:.5,v:118,a:'Palm mute'},{id:6,p:44,t:2.5,d:2.25,v:105,a:'Palm mute'},{id:12,p:44,t:2.5,d:2.25,v:105,a:'Palm mute'},{id:7,p:49,t:2.75,d:.25,v:108,a:'Palm mute'},{id:8,p:37,t:3,d:1,v:122,a:'Open'},{id:4,p:52,t:6.25,d:1,v:100,a:'Open'},{id:10,p:52,t:6.25,d:1,v:100,a:'Open'},{id:11,p:52,t:6.25,d:1,v:100,a:'Open'}];
let activeTrack='lead',selectedId=null,picked=73,leadActive=true,rhythmActive=false;
function arr(){return activeTrack==='lead'?lead:rhythm}
function buildRuler(id){$(id).innerHTML=Array.from({length:16},(_,i)=>`<span>${i}</span>`).join('')}
buildRuler('rulerLead');buildRuler('rulerRhythm');
function renderLane(which){let notes=which==='lead'?lead:rhythm,el=$(which==='lead'?'laneLead':'laneRhythm');el.innerHTML='';notes.forEach(n=>{let b=document.createElement('div');b.className='note '+(which==='rhythm'?'rh ':'')+(activeTrack===which&&selectedId===n.id?'sel':'');b.style.left=(n.t/16*100)+'%';b.style.width=Math.max(2,n.d/16*100)+'%';b.textContent=pitchName(n.p);b.onclick=()=>selectNote(which,n.id);b.addEventListener('pointerdown',e=>dragNote(e,which,n));el.appendChild(b)})}
function render(){renderLane('lead');renderLane('rhythm')}
function renderPicker(){let el=$('picker');el.innerHTML='';for(let m=28;m<=96;m++){let b=document.createElement('button');b.className='pitch';b.style.background=[1,3,6,8,10].includes(m%12)?'#101722':'#26364b';if(m===picked)b.style.outline='2px solid #65d8e8';b.innerHTML=pitchName(m)+`<small>${m}</small>`;b.onclick=()=>{picked=m;$('pitchName').value=pitchName(m);renderPicker()};el.appendChild(b)}}
function selectNote(which,id){activeTrack=which;selectedId=id;$('track').value=which;let n=arr().find(x=>x.id===id);picked=n.p;$('pitchName').value=pitchName(n.p);$('position').value=n.t;$('duration').value=n.d;$('velocity').value=n.v;$('velocityText').textContent=n.v;$('articulation').value=n.a;$('editStatus').textContent=`Selected ${pitchName(n.p)} · ${n.a}`;renderPicker();render()}
function dragNote(e,which,n){if(e.button!==0)return;let startX=e.clientX,startT=n.t,el=e.currentTarget,scale=el.parentElement.clientWidth/16;el.setPointerCapture(e.pointerId);const move=ev=>{n.t=Math.max(0,Math.round((startT+(ev.clientX-startX)/scale)*8)/8);el.style.left=(n.t/16*100)+'%'};const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);selectNote(which,n.id)};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true})}
$('velocity').oninput=()=>$('velocityText').textContent=$('velocity').value;
$('track').onchange=()=>{activeTrack=$('track').value;selectedId=null;render()};
$('add').onclick=()=>{activeTrack=$('track').value;let a=arr(),n={id:Math.max(0,...a.map(x=>x.id))+1,p:picked,t:Math.max(0,+$('position').value||0),d:Math.max(.125,+$('duration').value||.5),v:+$('velocity').value,a:$('articulation').value};a.push(n);selectNote(activeTrack,n.id)};
$('apply').onclick=()=>{if(selectedId===null)return;let n=arr().find(x=>x.id===selectedId);Object.assign(n,{p:picked,t:Math.max(0,+$('position').value||0),d:Math.max(.125,+$('duration').value||.5),v:+$('velocity').value,a:$('articulation').value});selectNote(activeTrack,n.id)};
$('duplicate').onclick=()=>{if(selectedId===null)return;let n=arr().find(x=>x.id===selectedId),c={...n,id:Math.max(0,...arr().map(x=>x.id))+1,t:n.t+n.d};arr().push(c);selectNote(activeTrack,c.id)};
$('delete').onclick=()=>{if(selectedId===null)return;let a=arr(),i=a.findIndex(x=>x.id===selectedId);if(i>=0)a.splice(i,1);selectedId=null;render();$('editStatus').textContent='Note deleted.'};
$('leadToggle').onclick=()=>{leadActive=!leadActive;$('leadToggle').textContent=leadActive?'Lead ON':'Lead OFF';$('leadToggle').classList.toggle('selected',leadActive)};
$('rhythmToggle').onclick=()=>{rhythmActive=!rhythmActive;$('rhythmToggle').textContent=rhythmActive?'Rhythm ON':'Rhythm OFF';$('rhythmToggle').classList.toggle('selected',rhythmActive)};
function project(){return{app:'QUANTUM GUITAR STUDIO',version:'0.1.0',tempo:+$('tempo').value,key:$('key').value,scale:$('scale').value,meter:$('meter').value,tracks:{lead:{active:leadActive,voice:'crystalline-electric-guitar',notes:lead},rhythm:{active:rhythmActive,voice:'distorted-electric-guitar',notes:rhythm}}}}
$('save').onclick=()=>{localStorage.setItem('qgs-project',JSON.stringify(project()));$('projectStatus').textContent='Project saved on this device.'};
$('export').onclick=()=>{let blob=new Blob([JSON.stringify(project(),null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='quantum-guitar-project.json';a.click();URL.revokeObjectURL(a.href)};
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{let d=JSON.parse(await f.text());$('tempo').value=d.tempo||156;$('key').value=d.key||'C#';$('scale').value=d.scale||'Natural minor';$('meter').value=d.meter||'4/4';lead=d.tracks.lead.notes||[];rhythm=d.tracks.rhythm.notes||[];leadActive=!!d.tracks.lead.active;rhythmActive=!!d.tracks.rhythm.active;$('leadToggle').textContent=leadActive?'Lead ON':'Lead OFF';$('rhythmToggle').textContent=rhythmActive?'Rhythm ON':'Rhythm OFF';render();$('projectStatus').textContent='Project imported.'}catch(err){$('projectStatus').textContent='Import failed: invalid project file.'}};
if('serviceWorker' in navigator && location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
renderPicker();render();

Object.defineProperty(window,"leadActive",{get:()=>leadActive});
Object.defineProperty(window,"rhythmActive",{get:()=>rhythmActive});
Object.defineProperty(window,"lead",{get:()=>lead});
Object.defineProperty(window,"rhythm",{get:()=>rhythm});
