(()=>{
'use strict';
const $=id=>document.getElementById(id);
const SF2_URL='./assets/Guitar.sf2';
let synth=null,ctx=null,node=null,playing=false,timers=[];
const say=s=>{const e=$('audioStatus');if(e)e.textContent=s};
async function check(){try{const r=await fetch(SF2_URL,{method:'HEAD',cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);say('SoundFont found. Audio engine can load it.');return true}catch(e){say('SoundFont not found at '+SF2_URL+'. Add the guitar SF2 file to the assets folder.');return false}}
async function init(){
 if(synth)return true;
 if(!window.JSSynth){say('FluidSynth library is not available. Check internet access and the script CDN.');return false}
 try{
  ctx=new (window.AudioContext||window.webkitAudioContext)();await ctx.resume();
  const S=window.JSSynth.Synthesizer;synth=new S();await synth.init(ctx.sampleRate);
  const response=await fetch(SF2_URL);if(!response.ok)throw Error('SoundFont file unavailable');
  const bytes=await response.arrayBuffer();await synth.loadSoundFont(bytes);
  node=synth.createAudioNode(ctx,2048);node.connect(ctx.destination);
  say('Guitar SoundFont loaded and ready.');return true;
 }catch(e){synth=null;say('Audio initialization failed: '+e.message);return false}
}
function stop(){timers.forEach(clearTimeout);timers=[];if(synth){for(let p=24;p<=96;p++)try{synth.midiNoteOff(0,p)}catch(e){}}playing=false;say('Playback stopped.')}
async function play(which='all'){
 stop();if(!await init())return;
 const p=window.QGSProject;if(!p)return;
 const tracks=which==='all'?['lead','rhythm']:[which],events=[];
 tracks.forEach(k=>{if(!p.tracks[k].active)return;p.tracks[k].notes.forEach(n=>events.push({...n}))});
 if(!events.length){say('There are no active notes in this track.');return}
 const ms=60000/Math.max(30,Math.min(300,+$('tempo').value||120));playing=true;
 events.forEach(n=>{
  const on=Math.max(0,n.t)*ms,off=Math.max(0,n.t+n.d)*ms;
  timers.push(setTimeout(()=>{if(!playing)return;try{synth.midiNoteOn(0,n.p,Math.max(1,Math.min(127,n.v||90)))}catch(e){}},on));
  timers.push(setTimeout(()=>{try{synth.midiNoteOff(0,n.p)}catch(e){}},off));
 });
 const end=Math.max(...events.map(n=>(n.t+n.d)*ms));timers.push(setTimeout(()=>{playing=false;say('Playback finished.')},end+250));say('Playing '+which+' guitar track…');
}
window.QGSAudio={play,stop,check,init};
})();
