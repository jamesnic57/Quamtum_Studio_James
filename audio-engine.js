(() => {
  const $ = id => document.getElementById(id);
  let context=null, leadSynth=null, rhythmSynth=null, leadNode=null, rhythmNode=null;
  let leadGain=null, rhythmGain=null, drive=null, sfidLead=null, sfidRhythm=null;
  let timers=[], ready=false, soundfontBytes=null, savedSoundfontBytes=null;

  const status = s => { const e=$("audioStatus"); if(e)e.textContent=s; };
  const clearTimers=()=>{timers.forEach(clearTimeout);timers=[];};
  const makeChain=(node,kind)=>{
    const gain=context.createGain();
    const filter=context.createBiquadFilter();
    filter.type="lowpass"; filter.frequency.value=kind==="rhythm"?5200:9500;
    node.connect(filter);
    if(kind==="rhythm"){
      const shaper=context.createWaveShaper();
      const curve=new Float32Array(2048);
      const amount=+($("rhythmDrive")?.value||65);
      const k=1+amount*0.18;
      for(let i=0;i<curve.length;i++){const x=i*2/(curve.length-1)-1;curve[i]=Math.tanh(k*x)/Math.tanh(k);}
      shaper.curve=curve; shaper.oversample="4x";
      const cab=context.createBiquadFilter();cab.type="lowpass";cab.frequency.value=4800;
      filter.connect(shaper);shaper.connect(cab);cab.connect(gain);
    } else filter.connect(gain);
    gain.connect(context.destination);
    return gain;
  };
  async function init(){
    if(ready)return;
    if(!window.JSSynth)throw new Error("FluidSynth library did not load. Check your internet connection and refresh.");
    await JSSynth.waitForReady();
    context=new (window.AudioContext||window.webkitAudioContext)();
    await context.resume();
    leadSynth=new JSSynth.Synthesizer();leadSynth.init(context.sampleRate);
    rhythmSynth=new JSSynth.Synthesizer();rhythmSynth.init(context.sampleRate);
    leadNode=leadSynth.createAudioNode(context,4096);
    rhythmNode=rhythmSynth.createAudioNode(context,4096);
    leadGain=makeChain(leadNode,"lead");rhythmGain=makeChain(rhythmNode,"rhythm");
    ready=true;
  }
  function openDB(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open("qgs-audio-library",1);
      req.onupgradeneeded=()=>req.result.createObjectStore("instruments");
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
  async function installBuffer(buf){
    await init();
    const b1=buf.slice(0),b2=buf.slice(0);
    sfidLead=await leadSynth.loadSFont(b1);
    sfidRhythm=await rhythmSynth.loadSFont(b2);
    leadSynth.midiProgramSelect(0,sfidLead,0,0);
    rhythmSynth.midiProgramSelect(0,sfidRhythm,0,0);
    soundfontBytes=buf;
    savedSoundfontBytes=buf;
    try{await storeSoundfont(buf);status("Guitar sound installed and saved on this device. It will be available next time.");}
    catch(e){status("Guitar sound loaded for this session, but device storage failed: "+e.message);}
  }
  async function loadFile(file){
    if(!file)throw new Error("Choose the extracted .sf2 file first.");
    status("Loading guitar instrument…");
    const buf=await file.arrayBuffer();
    await installBuffer(buf);
  }
  function noteOn(synth,n){synth.midiNoteOn(0,n.p,Math.max(1,Math.min(127,n.v||95)));}
  function noteOff(synth,n){synth.midiNoteOff(0,n.p);}
  function playTracks(which){
    if(!ready||sfidLead===null)throw new Error("Install the guitar SoundFont first.");
    clearTimers();
    leadGain.gain.value=(+$("leadVolume").value||85)/100;
    rhythmGain.gain.value=.85;
    const bpm=Math.max(30,Math.min(300,+$("tempo").value||156));
    const ms=60000/bpm;
    const events=[];
    if(which!=="rhythm" && leadActive!==false) lead.forEach(n=>events.push({track:"lead",n}));
    if(which!=="lead" && rhythmActive===true) rhythm.forEach(n=>events.push({track:"rhythm",n}));
    if(which==="all" && rhythmActive===false) status("Rhythm track is OFF. Turn it ON to hear both guitars.");
    events.forEach(({track,n})=>{
      const synth=track==="lead"?leadSynth:rhythmSynth;
      const start=Math.max(0,n.t)*ms, end=Math.max(0,n.t+n.d)*ms;
      timers.push(setTimeout(()=>noteOn(synth,n),start));
      timers.push(setTimeout(()=>noteOff(synth,n),end));
    });
    const end=Math.max(0,...events.map(e=>(e.n.t+e.n.d)*ms))+250;
    timers.push(setTimeout(()=>status("Playback finished."),end));
    status("Playing sampled electric guitar…");
  }
  function stop(){clearTimers();if(leadSynth){for(let p=28;p<=96;p++){try{leadSynth.midiNoteOff(0,p);rhythmSynth.midiNoteOff(0,p)}catch(e){}}}status("Playback stopped.");}
  async function ensureSoundfont(){
    await init();
    if(sfidLead===null){
      const buf=savedSoundfontBytes || await readSoundfont();
      if(!buf)throw new Error("Install the guitar SoundFont once using the button above.");
      await installBuffer(buf);
    }
  }
  window.QGSAudio={
    loadFile,
    async restore(){
      try{
        savedSoundfontBytes=await readSoundfont();
        if(savedSoundfontBytes)status("Previously installed guitar library found. Tap Play to initialize the audio engine.");
      }catch(e){status("Audio library storage is not available in this browser yet.");}
    },
    async playLead(){await ensureSoundfont();playTracks("lead");},
    async playAll(){await ensureSoundfont();playTracks("all");},
    stop
  };
  $("loadSoundfont")?.addEventListener("click",async()=>{
    try{await loadFile($("sf2File").files[0]);}catch(e){status("Audio setup error: "+e.message);}
  });
  $("audioPlayLead")?.addEventListener("click",async()=>{try{await window.QGSAudio.playLead();}catch(e){status(e.message);}});
  $("audioPlayAll")?.addEventListener("click",async()=>{try{await window.QGSAudio.playAll();}catch(e){status(e.message);}});
  $("audioStop")?.addEventListener("click",stop);
  $("rhythmDrive")?.addEventListener("input",()=>{if(ready){status("Distortion amount will apply after reloading the sound engine.");}});
  window.addEventListener("beforeunload",stop);
  window.QGSAudio.restore();
})();