(() => {
 const $=id=>document.getElementById(id);
 const SF2_URL="./assets/Guitar.sf2";
 let ctx=null,synth=null,node=null,ready=false,sfontReady=false,timers=[];
 const status=t=>{if($("audioStatus"))$("audioStatus").textContent=t};
 const progress=n=>{if($("soundProgress"))$("soundProgress").style.width=n+"%"};
 function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open("qgs-audio-library-v3",1);r.onupgradeneeded=()=>r.result.createObjectStore("packs");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
 async function dbPut(buf){const db=await openDB();await new Promise((res,rej)=>{const tx=db.transaction("packs","readwrite");tx.objectStore("packs").put(buf,"clean-sf2");tx.oncomplete=res;tx.onerror=()=>rej(tx.error)});db.close()}
 async function dbGet(){const db=await openDB();const b=await new Promise((res,rej)=>{const tx=db.transaction("packs","readonly"),q=tx.objectStore("packs").get("clean-sf2");q.onsuccess=()=>res(q.result||null);q.onerror=()=>rej(q.error)});db.close();return b}
 async function init(){
  if(ready)return;
  if(!window.JSSynth)throw Error("FluidSynth WebAssembly failed to load. Check connection and refresh.");
  status("Starting FluidSynth…");await window.JSSynth.waitForReady();
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error("Web Audio is not supported in this browser.");
  ctx=new AC();await ctx.resume();synth=new window.JSSynth.Synthesizer();synth.init(ctx.sampleRate);
  node=synth.createAudioNode(ctx,8192);node.connect(ctx.destination);ready=true;
 }
 async function loadInstrument(buf){
  await init();status("Loading guitar samples into synthesizer…");
  if(!(buf instanceof ArrayBuffer)||buf.byteLength<1024)throw Error("The guitar sound file is empty or invalid.");
  await synth.loadSFont(buf.slice(0));sfontReady=true;await dbPut(buf);progress(100);
  status("Guitar library installed and saved on this device. Press Play indie lead.");
 }
 async function install(){
  $("autoInstallSound").disabled=true;progress(3);
  try{
   const saved=await dbGet();if(saved){await loadInstrument(saved);return}
   status("Downloading guitar library from this website…");
   const url=new URL(SF2_URL,location.href);
   const response=await fetch(url.href,{cache:"no-store"});
   if(!response.ok)throw Error("Same-site guitar asset is missing (HTTP "+response.status+"). Add the instrument at assets/guitar.sf2 in the GitHub repository.");
   const buf=await response.arrayBuffer();progress(65);
   await loadInstrument(buf);
  }catch(e){progress(0);status("INSTALL ERROR: "+(e?.message||String(e)))}
  finally{$("autoInstallSound").disabled=false}
 }
 async function ensure(){
  await init();if(!sfontReady){const saved=await dbGet();if(saved)await loadInstrument(saved);else throw Error("Guitar instrument is not installed. Tap Install guitar sounds automatically.")}}
 function stop(){timers.forEach(clearTimeout);timers=[];if(synth)for(let n=0;n<128;n++)try{synth.midiNoteOff(0,n)}catch(e){}status("Playback stopped.")}
 function play(which){
  stop();const bpm=Math.max(30,Math.min(300,+$("tempo").value||156)),ms=60000/bpm,events=[];
  if(which!=="rhythm"&&window.leadActive)window.lead.forEach(n=>events.push(n));
  if(which!=="lead"&&window.rhythmActive)window.rhythm.forEach(n=>events.push(n));
  if(!events.length)throw Error("No notes in selected active track.");
  events.forEach(n=>{timers.push(setTimeout(()=>synth.midiNoteOn(0,n.p,Math.max(1,Math.min(127,n.v||95))),Math.max(0,n.t)*ms));timers.push(setTimeout(()=>synth.midiNoteOff(0,n.p),Math.max(0,n.t+n.d)*ms))});
  status("Playing sampled guitar…");
 }
 $("autoInstallSound")?.addEventListener("click",install);
 $("checkSoundInstall")?.addEventListener("click",async()=>{try{status(await dbGet()?"Guitar library found in device storage.":"No guitar library installed. The repository needs assets/guitar.sf2.")}catch(e){status("Storage error: "+e.message)}});
 $("audioPlayLead")?.addEventListener("click",async()=>{try{await ensure();play("lead")}catch(e){status("PLAY ERROR: "+e.message)}});
 $("audioPlayAll")?.addEventListener("click",async()=>{try{await ensure();play("all")}catch(e){status("PLAY ERROR: "+e.message)}});
 $("audioStop")?.addEventListener("click",stop);
 window.addEventListener("beforeunload",stop);
 (async()=>{try{if(await dbGet())status("Previously installed guitar library found. Press Play.")}catch(e){status("Ready. Guitar library must first be placed at assets/guitar.sf2.")}})();
 window.QGSAudio={install,stop};
})();
