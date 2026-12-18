(() => {
  const $ = id => document.getElementById(id);
  let context=null, leadSynth=null, rhythmSynth=null;
  let leadNode=null, rhythmNode=null, leadGain=null, rhythmGain=null;
  let timers=[], ready=false, soundfontLoaded=false, savedSoundfontBytes=null;

  const status = s => { const e=$("audioStatus"); if(e)e.textContent=s; };
  const clearTimers=()=>{timers.forEach(clearTimeout);timers=[];};

  function openDB(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open("qgs-audio-library",1);
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains("instruments"))req.result.createObjectStore("instruments");};
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
  }
  async function storeSoundfont(buf){
    const db=await openDB();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction("instruments","readwrite");
      tx.objectStore("instruments").put(buf,"clean-guitar-sf2");
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    });
    db.close();
  }
  async function readSoundfont(){
    const db=await openDB();
    const value=await new Promise((resolve,reject)=>{
      const tx=db.transaction("instruments","readonly");
      const req=tx.objectStore("instruments").get("clean-guitar-sf2");
      req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);
    });
    db.close();return value;
  }
  function makeGain(node,kind){
    const gain=context.createGain();
    const filter=context.createBiquadFilter();
    filter.type="lowpass";filter.frequency.value=kind==="rhythm"?5200:10000;
    node.connect(filter);
    if(kind==="rhythm"){
      const shaper=context.createWaveShaper(),curve=new Float32Array(2048);
      const k=1+(+$("rhythmDrive")?.value||65)*0.18;
      for(let i=0;i<curve.length;i++){const x=i*2/(curve.length-1)-1;curve[i]=Math.tanh(k*x)/Math.tanh(k);}
      shaper.curve=curve;shaper.oversample="4x";
      const cab=context.createBiquadFilter();cab.type="lowpass";cab.frequency.value=4700;
      filter.connect(shaper);shaper.connect(cab);cab.connect(gain);
    }else filter.connect(gain);
    gain.connect(context.destination);return gain;
  }
  async function init(){
    if(ready)return;
    if(!window.JSSynth)throw new Error("FluidSynth script did not load. Check internet and reload the page.");
    status("Starting FluidSynth WebAssembly…");
    await window.JSSynth.waitForReady();
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)throw new Error("This browser does not support Web Audio.");
    context=new AC();
    await context.resume();
    leadSynth=new window.JSSynth.Synthesizer();leadSynth.init(context.sampleRate);
    rhythmSynth=new window.JSSynth.Synthesizer();rhythmSynth.init(context.sampleRate);
    leadNode=leadSynth.createAudioNode(context,8192);
    rhythmNode=rhythmSynth.createAudioNode(context,8192);
    leadGain=makeGain(leadNode,"lead");rhythmGain=makeGain(rhythmNode,"rhythm");
    ready=true;
  }
  async function installBuffer(buf){
    if(!(buf instanceof ArrayBuffer)||buf.byteLength<1024)throw new Error("The selected file is empty or is not an SF2 SoundFont.");
    await init();
    status("Loading SoundFont into lead synthesizer…");
    await leadSynth.loadSFont(buf.slice(0));
    status("Loading SoundFont into rhythm synthesizer…");
    await rhythmSynth.loadSFont(buf.slice(0));
    soundfontLoaded=true;savedSoundfontBytes=buf;
    try{await storeSoundfont(buf);status("Guitar SoundFont installed and saved on this device. Press Play indie lead.");}
    catch(e){status("SoundFont loaded for this session, but device saving failed: "+e.message);}
  }
  async function loadFile(file){
    if(!file)throw new Error("Choose the extracted .sf2 file first.");
    if(!/\.sf[23]$/i.test(file.name))throw new Error("Please select the extracted .sf2 file, not the .7z archive.");
    status("Reading "+file.name+"…");
    await installBuffer(await file.arrayBuffer());
  }
  function play(which){
    if(!soundfontLoaded)throw new Error("No guitar SoundFont is loaded. Use Install guitar sound first.");
    clearTimers();
    leadGain.gain.value=(+$("leadVolume")?.value||85)/100;
    rhythmGain.gain.value=.85;
    const bpm=Math.max(30,Math.min(300,+$("tempo").value||156)),ms=60000/bpm;
    const events=[];
    if(which!=="rhythm" && window.leadActive)window.lead.forEach(n=>events.push({s:leadSynth,n}));
    if(which!=="lead" && window.rhythmActive)window.rhythm.forEach(n=>events.push({s:rhythmSynth,n}));
    if(which==="all"&&!window.rhythmActive)status("Rhythm track is OFF. Turn it ON to hear both guitars.");
    if(!events.length)throw new Error("No active notes found in the selected track.");
    events.forEach(({s,n})=>{
      const start=Math.max(0,n.t)*ms,end=Math.max(0,n.t+n.d)*ms;
      timers.push(setTimeout(()=>{try{s.midiNoteOn(0,n.p,Math.max(1,Math.min(127,n.v||95)));}catch(e){status("MIDI note-on error: "+e.message);}},start));
      timers.push(setTimeout(()=>{try{s.midiNoteOff(0,n.p);}catch(e){}},end));
    });
    timers.push(setTimeout(()=>status("Playback finished."),Math.max(...events.map(e=>(e.n.t+e.n.d)*ms))+250));
    status("Playing sampled guitar…");
  }
  function stop(){
    clearTimers();
    [leadSynth,rhythmSynth].forEach(s=>{if(s)for(let p=0;p<=127;p++){try{s.midiNoteOff(0,p);}catch(e){}}});
    status("Playback stopped.");
  }
  async function ensureLoaded(){
    await init();
    if(!soundfontLoaded){
      const buf=savedSoundfontBytes||await readSoundfont();
      if(!buf)throw new Error("No saved guitar library found. Select the extracted .sf2 file and install it first.");
      await installBuffer(buf);
    }
  }
  window.QGSAudio={
    async loadFile(file){await loadFile(file);},
    async restore(){
      try{savedSoundfontBytes=await readSoundfont();if(savedSoundfontBytes)status("Saved guitar library found. Tap Play to load it.");}
      catch(e){status("Device sound-library storage could not be opened: "+e.message);}
    },
    async playLead(){await ensureLoaded();play("lead");},
    async playAll(){await ensureLoaded();play("all");},
    stop
  };
  $("loadSoundfont")?.addEventListener("click",async()=>{try{await loadFile($("sf2File").files[0]);}catch(e){status("INSTALL ERROR: "+e.message);}});
  $("audioPlayLead")?.addEventListener("click",async()=>{try{await ensureLoaded();play("lead");}catch(e){status("PLAY ERROR: "+e.message);}});
  $("audioPlayAll")?.addEventListener("click",async()=>{try{await ensureLoaded();play("all");}catch(e){status("PLAY ERROR: "+e.message);}});
  $("audioStop")?.addEventListener("click",stop);
  window.addEventListener("beforeunload",stop);
  window.QGSAudio.restore();
})();