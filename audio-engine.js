(() => {
 const $=id=>document.getElementById(id);
 const ARCHIVE_URL="https://github.com/freepats/electric-guitar-FSBS-clean/releases/download/2026-08-07/EGuitarFSBS-clean-bridge-small-SF2-20260807.7z";
 let ctx=null,synth=null,node=null,ready=false,sfontReady=false,sf2Bytes=null,timers=[];
 const status=t=>{if($("audioStatus"))$("audioStatus").textContent=t};
 const progress=n=>{if($("soundProgress"))$("soundProgress").style.width=Math.max(0,Math.min(100,n))+"%"};
 function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open("qgs-audio-library-v2",1);r.onupgradeneeded=()=>r.result.createObjectStore("packs");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
 async function dbPut(data){const db=await openDB();await new Promise((res,rej)=>{const tx=db.transaction("packs","readwrite");tx.objectStore("packs").put(data,"clean-sf2");tx.oncomplete=res;tx.onerror=()=>rej(tx.error)});db.close()}
 async function dbGet(){const db=await openDB();const v=await new Promise((res,rej)=>{const tx=db.transaction("packs","readonly"),r=tx.objectStore("packs").get("clean-sf2");r.onsuccess=()=>res(r.result||null);r.onerror=()=>rej(r.error)});db.close();return v}
 async function init(){
  if(ready)return;
  if(!window.JSSynth)throw Error("FluidSynth scripts did not load. Check internet and refresh.");
  status("Starting FluidSynth WebAssembly…");
  await window.JSSynth.waitForReady();
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error("Web Audio is not supported by this browser.");
  ctx=new AC();await ctx.resume();
  synth=new window.JSSynth.Synthesizer();synth.init(ctx.sampleRate);
  node=synth.createAudioNode(ctx,8192);node.connect(ctx.destination);ready=true;
 }
 async function loadSf2(buf){
  await init();status("Installing guitar instrument into synthesizer…");
  await synth.loadSFont(buf.slice(0));
  sf2Bytes=buf;sfontReady=true;
  try{await dbPut(buf);status("Guitar library installed and saved on this device. Press Play indie lead.");}
  catch(e){status("Guitar loaded for this session, but local saving failed: "+e.message)}
 }
 async function downloadArchive(){
  status("Downloading Fender guitar library…");progress(2);
  const response=await fetch(ARCHIVE_URL,{cache:"no-store"});
  if(!response.ok)throw Error("Library download failed (HTTP "+response.status+").");
  const total=Number(response.headers.get("content-length"))||0;
  let data;
  if(response.body&&response.body.getReader){
   const reader=response.body.getReader(),chunks=[];let got=0;
   while(true){const x=await reader.read();if(x.done)break;chunks.push(x.value);got+=x.value.length;progress(total?Math.min(70,5+got/total*65):Math.min(65,5+got/100000));}
   data=new Uint8Array(got);let off=0;for(const c of chunks){data.set(c,off);off+=c.length}
  }else{data=new Uint8Array(await response.arrayBuffer());progress(70)}
  if(data.length<100000)throw Error("The download is unexpectedly small; the server may have returned an error page.");
  return data;
 }
 async function extractSf2(archive){
  status("Preparing built-in 7-Zip extractor…");progress(73);
  const mod=await import("https://esm.sh/7z-wasm@1.2.0");
  const SevenZip=mod.default||mod;
  const seven=await SevenZip();
  const inName="/qgs-guitar.7z",outDir="/qgs-out";
  try{seven.FS.mkdir(outDir)}catch(e){}
  const stream=seven.FS.open(inName,"w+");
  seven.FS.write(stream,archive,0,archive.length);seven.FS.close(stream);
  status("Extracting guitar SoundFont inside the app…");progress(80);
  const code=seven.callMain(["x",inName,"-o"+outDir,"-y"]);
  if(code!==0)throw Error("7-Zip could not extract the downloaded library (code "+code+").");
  function walk(path){
   let entries=[];for(const name of seven.FS.readdir(path)){if(name==="."||name==="..")continue;const full=path+"/"+name;const st=seven.FS.stat(full);if(seven.FS.isDir(st.mode))entries=entries.concat(walk(full));else if(/\.sf2$/i.test(name))entries.push(full)}return entries;
  }
  const found=walk(outDir);if(!found.length)throw Error("Archive extracted, but no .sf2 SoundFont was found.");
  const bytes=seven.FS.readFile(found[0]);progress(92);return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
 }
 async function install(){
  $("autoInstallSound").disabled=true;
  try{
   const archive=await downloadArchive();
   const sf2=await extractSf2(archive);
   await loadSf2(sf2);progress(100);
  }catch(e){status("INSTALL ERROR: "+(e?.message||String(e)));progress(0)}
  finally{$("autoInstallSound").disabled=false}
 }
 async function ensure(){
  await init();
  if(!sfontReady){const saved=sf2Bytes||await dbGet();if(saved)await loadSf2(saved);else throw Error("Guitar library is not installed. Tap Install guitar sounds automatically.");}
 }
 function stop(){timers.forEach(clearTimeout);timers=[];if(synth){for(let n=0;n<128;n++)try{synth.midiNoteOff(0,n)}catch(e){}}status("Playback stopped.")}
 function play(which){
  stop();const bpm=Math.max(30,Math.min(300,+$("tempo").value||156)),ms=60000/bpm,events=[];
  if(which!=="rhythm"&&window.leadActive)window.lead.forEach(n=>events.push(n));
  if(which!=="lead"&&window.rhythmActive)window.rhythm.forEach(n=>events.push(n));
  if(!events.length)throw Error("No notes in the selected active track.");
  events.forEach(n=>{timers.push(setTimeout(()=>synth.midiNoteOn(0,n.p,Math.max(1,Math.min(127,n.v||95))),Math.max(0,n.t)*ms));timers.push(setTimeout(()=>synth.midiNoteOff(0,n.p),(Math.max(0,n.t+n.d))*ms))});
  status("Playing sampled Fender guitar…");
 }
 $("autoInstallSound")?.addEventListener("click",install);
 $("checkSoundInstall")?.addEventListener("click",async()=>{try{const b=await dbGet();status(b?"Guitar library is saved on this device. Press Play.":"No guitar library installed yet.")}catch(e){status("Storage check failed: "+e.message)}});
 $("audioPlayLead")?.addEventListener("click",async()=>{try{await ensure();play("lead")}catch(e){status("PLAY ERROR: "+e.message)}});
 $("audioPlayAll")?.addEventListener("click",async()=>{try{await ensure();play("all")}catch(e){status("PLAY ERROR: "+e.message)}});
 $("audioStop")?.addEventListener("click",stop);
 window.addEventListener("beforeunload",stop);
 (async()=>{try{const b=await dbGet();if(b){sf2Bytes=b;status("Previously installed guitar library found. Press Play to load it.")}}catch(e){status("Ready to install guitar library.")}})();
 window.QGSAudio={install,stop};
})();