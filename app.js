(()=>{
'use strict';
const $=id=>document.getElementById(id);
const keys=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const pc={'C':0,'C#':1,'Db':1,'D':2,'D#':3,'Eb':3,'E':4,'F':5,'F#':6,'Gb':6,'G':7,'G#':8,'Ab':8,'A':9,'A#':10,'Bb':10,'B':11};
const chordIntervals={maj:[0,4,7],min:[0,3,7],'5':[0,7],maj7:[0,4,7,11],min7:[0,3,7,10],'7':[0,4,7,10],sus2:[0,2,7],sus4:[0,5,7],add9:[0,4,7,14],minadd9:[0,3,7,14]};
let project={app:'QUANTUM GUITAR STUDIO',version:'0.3.0',name:'New Guitar Project',tempo:120,key:'C',scale:'Natural minor',meter:'4/4',bars:16,sections:[],tracks:{lead:{active:true,voice:'lead',notes:[]},rhythm:{active:true,voice:'rhythm',notes:[]}}};
let selected=null,sectionSelected=0,seq=1;
keys.forEach(k=>$('key').add(new Option(k,k)));
const status=s=>$('status').textContent=s;
const beatPerBar=()=>{const [n,d]=$('meter').value.split('/').map(Number);return n*(4/d)};
const noteName=p=>`${keys[((p%12)+12)%12]}${Math.floor(p/12)-1}`;
const clone=o=>JSON.parse(JSON.stringify(o));
const allNotes=()=>[...project.tracks.lead.notes,...project.tracks.rhythm.notes];
const maxBars=()=>Math.max(1,+$('bars').value||1,...project.sections.map(s=>s.startBar+s.bars),Math.ceil(Math.max(0,...allNotes().map(n=>n.t+n.d))/beatPerBar()));
function render(){
 const total=maxBars(),beats=total*beatPerBar();
 ['Lead','Rhythm'].forEach(name=>{
  const key=name.toLowerCase(),r=$('ruler'+name),lane=$('lane'+name);r.innerHTML='';lane.innerHTML='';
  r.style.width=lane.style.width=Math.max(850,total*56)+'px';
  for(let b=0;b<total;b++){const x=document.createElement('span');x.textContent='Bar '+(b+1);x.style.flex='1';r.append(x)}
  project.tracks[key].notes.forEach(n=>{
   const el=document.createElement('div');el.className='note '+(key==='rhythm'?'rhythm ':'')+(selected?.id===n.id?'selected':'');
   el.style.left=(n.t/beats*100)+'%';el.style.width=Math.max(.7,n.d/beats*100)+'%';el.style.top=(17+(n.p%5)*12)+'px';
   const label=document.createElement('span');label.textContent=noteName(n.p);el.append(label);
   el.addEventListener('click',()=>selectNote(key,n.id));lane.append(el);
  });
 });
 $('leadToggle').textContent='Lead: '+(project.tracks.lead.active?'ON':'OFF');
 $('rhythmToggle').textContent='Rhythm: '+(project.tracks.rhythm.active?'ON':'OFF');
 $('sectionList').innerHTML='';
 project.sections.forEach((s,i)=>{const b=document.createElement('button');b.className='section-chip'+(i===sectionSelected?' active':'');b.textContent=`${s.name} · ${s.bars} bars`;b.onclick=()=>{sectionSelected=i;render();status('Selected '+s.name+'. Edit notes or regenerate this section.')};$('sectionList').append(b)});
 window.QGSProject=project;
}
function selectNote(track,id){const n=project.tracks[track].notes.find(x=>x.id===id);if(!n)return;selected={track,id};$('editTrack').value=track;$('editPitch').value=n.p;$('editPosition').value=n.t;$('editDuration').value=n.d;$('editVelocity').value=n.v;$('editArticulation').value=n.a||'normal';render()}
function readEditor(){return {p:Math.max(24,Math.min(96,+$('editPitch').value||60)),t:Math.max(0,+$('editPosition').value||0),d:Math.max(.125,+$('editDuration').value||1),v:Math.max(1,Math.min(127,+$('editVelocity').value||90)),a:$('editArticulation').value}}
function addNote(){const track=$('editTrack').value,n={id:'n'+seq++,...readEditor()};project.tracks[track].notes.push(n);selected={track,id:n.id};render();status('Note added.')}
function applyNote(){if(!selected){status('Select a note first.');return}const n=project.tracks[selected.track].notes.find(x=>x.id===selected.id);if(n)Object.assign(n,readEditor());render();status('Note updated.')}
function chordToPitches(token,oct=4){
 let m=token.trim().match(/^([A-G](?:#|b)?)(.*)$/i);if(!m||pc[m[1]]===undefined)return null;
 let suffix=m[2].toLowerCase().replace(/[()]/g,'');let quality='maj';
 if(suffix.includes('m')&&!suffix.includes('maj'))quality='min';
 if(suffix.includes('sus2'))quality='sus2';else if(suffix.includes('sus4'))quality='sus4';else if(suffix.includes('add9'))quality=quality==='min'?'minadd9':'add9';else if(suffix.includes('maj7'))quality='maj7';else if(suffix.includes('m7'))quality='min7';else if(suffix.includes('7'))quality='7';else if(suffix==='5')quality='5';
 return chordIntervals[quality].map(i=>48+pc[m[1]]+i);
}
function makeSection(){
 const chords=$('chords').value.trim().split(/[\s,|]+/).filter(Boolean);if(!chords.length){status('Enter at least one chord.');return}
 const bars=Math.max(1,Math.min(64,+$('sectionBars').value||4)),bpb=beatPerBar(),start=project.sections.reduce((a,s)=>Math.max(a,s.startBar+s.bars),0),name=$('sectionName').value;
 const section={id:'s'+seq++,name,startBar:start,bars,chords,prompt:$('prompt').value,editable:true};project.sections.push(section);
 const barCount=bars,slot=barCount/chords.length;
 chords.forEach((ch,i)=>{
  const tones=chordToPitches(ch);if(!tones)return;
  for(let bar=0;bar<slot;bar++){
   const t=(start+i*slot+bar)*bpb;
   tones.forEach((p,j)=>project.tracks.rhythm.notes.push({id:'n'+seq++,p:p-12,t,d:bpb,v:bar===0?100:88,a:'palm-mute'}));
   const leadTone=tones[(i+bar)%tones.length]+12;
   [0,.5,1,1.5,2,2.5,3,3.5].forEach((offset,j)=>project.tracks.lead.notes.push({id:'n'+seq++,p:leadTone+(j%3===2?2:0),t:t+offset,d:.42,v:78+(j%3)*8,a:j%4===3?'legato':'normal'}));
  }
 });
 $('bars').value=Math.max(+ $('bars').value||1,start+bars);sectionSelected=project.sections.length-1;render();status(`Generated ${name}: ${bars} bars using ${chords.join(' – ')}. Notes remain individually editable.`);
}
function save(){project.name=$('projectName').value;project.tempo=+$('tempo').value;project.key=$('key').value;project.scale=$('scale').value;project.meter=$('meter').value;project.bars=+$('bars').value;localStorage.setItem('qgs-project-v030',JSON.stringify(project));status('Project saved on this device.')}
function exportJSON(){save();const blob=new Blob([JSON.stringify(project,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(project.name||'qgs-project').replace(/[^a-z0-9-_]+/gi,'_')+'.json';a.click();URL.revokeObjectURL(a.href)}
function load(data){if(!data?.tracks?.lead?.notes||!data?.tracks?.rhythm?.notes)throw Error('This JSON does not contain the expected lead and rhythm tracks.');project={...project,...data,version:'0.3.0',tracks:{lead:{...data.tracks.lead,notes:data.tracks.lead.notes},rhythm:{...data.tracks.rhythm,notes:data.tracks.rhythm.notes}},sections:Array.isArray(data.sections)?data.sections:[]};$('projectName').value=project.name||data.projectName||'Imported Project';$('tempo').value=project.tempo||120;$('key').value=project.key||'C';$('scale').value=project.scale||'Natural minor';$('meter').value=project.meter||'4/4';$('bars').value=project.bars||16;selected=null;render();status('Project imported successfully.')}
$('saveProject').onclick=save;$('exportProject').onclick=exportJSON;$('importButton').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{load(JSON.parse(await f.text()))}catch(err){status('Import failed: '+err.message)}e.target.value=''};
$('generateSection').onclick=makeSection;$('appendSection').onclick=()=>{project.sections.push({id:'s'+seq++,name:$('sectionName').value,startBar:maxBars(),bars:+$('sectionBars').value||4,chords:[],editable:true});render();status('Empty section added.')};
$('addNote').onclick=addNote;$('applyNote').onclick=applyNote;
$('duplicateNote').onclick=()=>{if(!selected)return;const n=project.tracks[selected.track].notes.find(x=>x.id===selected.id);if(n){const c={...n,id:'n'+seq++,t:n.t+n.d};project.tracks[selected.track].notes.push(c);selected={track:selected.track,id:c.id};render()}};
$('deleteNote').onclick=()=>{if(!selected)return;project.tracks[selected.track].notes=project.tracks[selected.track].notes.filter(n=>n.id!==selected.id);selected=null;render();status('Note deleted.')};
$('leadToggle').onclick=()=>{project.tracks.lead.active=!project.tracks.lead.active;render()};$('rhythmToggle').onclick=()=>{project.tracks.rhythm.active=!project.tracks.rhythm.active;render()};
$('clearProject').onclick=()=>{if(!confirm('Clear all sections and notes?'))return;project.sections=[];project.tracks.lead.notes=[];project.tracks.rhythm.notes=[];selected=null;render();status('Project cleared.')};
$('audioPlayAll').onclick=()=>window.QGSAudio?.play('all');$('audioPlayLead').onclick=()=>window.QGSAudio?.play('lead');$('audioPlayRhythm').onclick=()=>window.QGSAudio?.play('rhythm');$('audioStop').onclick=()=>window.QGSAudio?.stop();$('checkSound').onclick=()=>window.QGSAudio?.check();
try{const saved=localStorage.getItem('qgs-project-v030');if(saved){const p=JSON.parse(saved);load(p)}}catch(e){status('Saved project could not be loaded: '+e.message)}
render();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js?v=030').catch(()=>{});
})();
