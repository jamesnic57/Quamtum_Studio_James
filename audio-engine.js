(()=>{
'use strict';
const $=id=>document.getElementById(id);
const SF2_URL='./assets/Guitar.sf2';
let synth=null,ctx=null,node=null,readyPromise=null,playing=false,timers=[],activeNotes=new Map();
const say=s=>{const e=$('audioStatus');if(e)e.textContent=s};
async function check(){
 try{
  const r=await fetch(SF2_URL,{method:'HEAD',cache:'no-store'});
  if(!r.ok)throw Error('HTTP '+r.status);
  say('Guitar.sf2 found. Initializing FluidSynth…');
  return true;
 }catch(e){say('SoundFont not found at '+SF2_URL+'. Check exact filename and assets folder.');return false}
}
async function init(){
 if(synth)return true;
 if(readyPromise)return readyPromise;
 readyPromise=(async()=>{
  try{
   if(!window.JSSynth)throw Error('js-synthesizer library did not load.');
   if(typeof JSSynth.waitForReady==='function')await JSSynth.waitForReady();
   ctx=new (window.AudioContext||window.webkitAudioContext)();
   await ctx.resume();
   synth=new JSSynth.Synthesizer();
   await synth.init(ctx.sampleRate);
   node=synth.createAudioNode(ctx,4096);
   node.connect(ctx.destination);
   const response=await fetch(SF2_URL,{cache:'no-store'});
   if(!response.ok)throw Error('Could not fetch Guitar.sf2 (HTTP '+response.status+').');
   const bytes=await response.arrayBuffer();
   if(!bytes.byteLength)throw Error('Guitar.sf2 is empty.');
   if(typeof synth.loadSFont!=='function')throw Error('This synthesizer build does not expose loadSFont().');
   await synth.loadSFont(bytes);
   say('Guitar SoundFont loaded successfully. Audio ready.');
   return true;
  }catch(e){
   try{if(synth&&typeof synth.close==='function')synth.close()}catch(_){}
   synth=null;node=null;ctx=null;readyPromise=null;
   say('Audio initialization failed: '+(e?.message||e));
   return false;
  }
 })();
 return readyPromise;
}
function stop(){
 timers.forEach(clearTimeout);timers=[];
 if(synth){
  for(const p of activeNotes.keys())try{synth.midiNoteOff(0,p)}catch(_){}
  activeNotes.clear();
  try{synth.midiAllSoundsOff(0)}catch(_){}
 }
 playing=false;
 say('Playback stopped.');
}
async function play(which='all'){
 stop();
 const ok=await init();if(!ok)return;
 const p=window.QGSProject;if(!p){say('No project data is loaded.');return}
 const tracks=which==='all'?['lead','rhythm']:[which],events=[];
 tracks.forEach(k=>{
  const tr=p.tracks?.[k];if(tr?.active&&Array.isArray(tr.notes))tr.notes.forEach(n=>events.push({...n}));
 });
 if(!events.length){say('No notes found in the selected active track.');return}
 const bpm=Math.max(30,Math.min(300,+$('tempo')?.value||120)),ms=60000/bpm;
 events.sort((a,b)=>a.t-b.t);
 playing=true;
 events.forEach(n=>{
  const on=Math.max(0,n.t)*ms,off=Math.max(0,n.t+n.d)*ms;
  timers.push(setTimeout(()=>{
   if(!playing)return;
   try{
    const count=activeNotes.get(n.p)||0;
    if(count>0)synth.midiNoteOff(0,n.p);
    synth.midiNoteOn(0,n.p,Math.max(1,Math.min(127,n.v||90)));
    activeNotes.set(n.p,count+1);
   }catch(e){say('MIDI note-on error: '+e.message)}
  },on));
  timers.push(setTimeout(()=>{
   try{
    const count=activeNotes.get(n.p)||0;
    if(count<=1){synth.midiNoteOff(0,n.p);activeNotes.delete(n.p)}
    else activeNotes.set(n.p,count-1);
   }catch(e){}
  },off));
 });
 const end=Math.max(...events.map(n=>(n.t+n.d)*ms));
 timers.push(setTimeout(()=>{playing=false;activeNotes.clear();say('Playback finished.')},end+300));
 say('Playing '+which+' guitar…');
}
window.QGSAudio={play,stop,check,init};
})();
