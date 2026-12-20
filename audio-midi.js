(function(g){
'use strict';
var m12=g.MonichordEngine.mod12;
function InputManager(cb){
  this.cb=cb||{};
  this.cfg={inputPriority:'auto',midiDeviceId:'all',midiChannel:0,velocityFloor:10,sustainPedal:true,midiReleaseMs:120,micDeviceId:'',micGain:1,noiseGateDb:-52,fftSize:8192,smoothingMs:85,refPitch:440,keyClickAudio:true,matchChime:true};
  this.midiSupported=Boolean(navigator.requestMIDIAccess);this.midiAccess=null;this.midiListeners=[];this.audioDest=null;this.masterGain=null;this.midiDevices=[];this.midiNotes={};this.pedal=false;this.manualNotes={};
  this.audioCtx=null;this.synthCtx=null;this.micStream=null;this.micSource=null;this.analyser=null;this.freqBuf=null;this.micActive=false;this.micDevices=[];this.micError='';
  this.sc=new Float32Array(12);this.sb=new Float32Array(12);this.su=new Float32Array(12);this.prevSpec=null;this.level=0;this.lastTs=performance.now();this.activeSource='none';
}
InputManager.prototype.updateConfig=function(p){
  var pf=this.cfg.fftSize,pm=this.cfg.micDeviceId;
  Object.assign(this.cfg,p||{});
  if(this.analyser&&pf!==Number(this.cfg.fftSize)){this.analyser.fftSize=Number(this.cfg.fftSize)||8192;this.freqBuf=new Float32Array(this.analyser.frequencyBinCount);this.prevSpec=null;}
  if(this.micActive&&p&&p.hasOwnProperty('micDeviceId')&&pm!==this.cfg.micDeviceId)this.startMic();
  if(p&&p.hasOwnProperty('inputPriority'))this.resolveSource();
};
InputManager.prototype.initMIDI=function(){
  var s=this;if(!this.midiSupported){this.resolveSource();return Promise.resolve(false);}
  return navigator.requestMIDIAccess({sysex:false}).then(function(a){
    s.midiAccess=a;s.bindMIDI();a.onstatechange=function(){s.bindMIDI();};s.resolveSource();return true;
  }).catch(function(){s.midiSupported=false;s.resolveSource();return false;});
};
InputManager.prototype.bindMIDI=function(){
  var s=this;this.midiDevices=[];if(!this.midiAccess)return;
  var it=this.midiAccess.inputs.values(),st=it.next();
  while(!st.done){
    var inp=st.value;this.midiDevices.push({id:inp.id,name:inp.name||'MIDI Input',state:inp.state});
    inp.onmidimessage=function(ev){s.onMIDI(ev,this);};
    st=it.next();
  }
  if(this.cb.onDevicesChange)this.cb.onDevicesChange({midi:this.midiDevices.slice(),mic:this.micDevices.slice()});
  this.resolveSource();
};
InputManager.prototype.onMIDI=function(ev,dev){
  if(this.cfg.inputPriority==='mic')return;
  if(this.cfg.midiDeviceId!=='all'&&dev&&dev.id!==this.cfg.midiDeviceId)return;
  var d=ev.data;if(!d||d.length<2)return;
  var cmd=d[0]&0xF0,ch=(d[0]&0x0F)+1;if(this.cfg.midiChannel>0&&ch!==Number(this.cfg.midiChannel))return;
  var n=d[1],v=d.length>2?d[2]:0,now=performance.now();
  if(cmd===0x90&&v>0){if(v<Number(this.cfg.velocityFloor))return;this.midiNotes[n]={vel:v/127,sus:false,rel:0};this.emitMidi({type:'on',note:n,vel:v/127,rawVel:v,ch:ch,t:now});}
  else if(cmd===0x80||(cmd===0x90&&v===0)){var r=this.midiNotes[n];if(r){if(this.pedal&&this.cfg.sustainPedal)r.sus=true;else r.rel=now;}this.emitMidi({type:'off',note:n,vel:0,rawVel:0,ch:ch,t:now});}
  else if(cmd===0xB0&&n===64){this.pedal=v>=64;this.emitMidi({type:'cc64',value:v,down:this.pedal,ch:ch,t:now});if(!this.pedal){var ks=Object.keys(this.midiNotes);for(var i=0;i<ks.length;i++){var q=this.midiNotes[ks[i]];if(q&&q.sus){q.sus=false;q.rel=now;}}}}
};
InputManager.prototype.hasMIDI=function(){for(var i=0;i<this.midiDevices.length;i++)if(this.midiDevices[i].state==='connected')return true;return false;};
InputManager.prototype.toggleManualNote=function(n){if(this.manualNotes[n])delete this.manualNotes[n];else{this.manualNotes[n]=1;if(this.cfg.keyClickAudio)this.playNote(n,.3,.75,0);}};
InputManager.prototype.clearManualNotes=function(){this.manualNotes={};};
InputManager.prototype.getManualNotes=function(){return Object.keys(this.manualNotes).map(Number);};
InputManager.prototype.listMics=function(){
  var s=this;if(!navigator.mediaDevices||!navigator.mediaDevices.enumerateDevices)return Promise.resolve([]);
  return navigator.mediaDevices.enumerateDevices().then(function(l){
    s.micDevices=l.filter(function(d){return d.kind==='audioinput';}).map(function(d,i){return{id:d.deviceId,name:d.label||('Microphone '+(i+1))};});
    if(s.cb.onDevicesChange)s.cb.onDevicesChange({midi:s.midiDevices.slice(),mic:s.micDevices.slice()});
    return s.micDevices;
  }).catch(function(){return[];});
};
InputManager.prototype.startMic=function(){
  var s=this;this.micError='';
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){this.micError='Mic unavailable (use localhost/HTTPS)';this.resolveSource();return Promise.resolve(false);}
  this.stopMic(true);
  var ac={echoCancellation:false,noiseSuppression:false,autoGainControl:false};
  if(this.cfg.micDeviceId)ac.deviceId={exact:this.cfg.micDeviceId};
  return navigator.mediaDevices.getUserMedia({audio:ac,video:false}).then(function(stream){
    s.micStream=stream;var Ctx=window.AudioContext||window.webkitAudioContext;
    if(!s.audioCtx)s.audioCtx=new Ctx({latencyHint:'interactive'});
    if(s.audioCtx.state==='suspended')s.audioCtx.resume();
    s.micSource=s.audioCtx.createMediaStreamSource(stream);
    s.analyser=s.audioCtx.createAnalyser();
    s.analyser.fftSize=Number(s.cfg.fftSize)||8192;
    s.analyser.smoothingTimeConstant=0;s.analyser.minDecibels=-95;s.analyser.maxDecibels=-10;
    s.micSource.connect(s.analyser);s.freqBuf=new Float32Array(s.analyser.frequencyBinCount);
    s.prevSpec=null;s.micActive=true;s.listMics();s.resolveSource();return true;
  }).catch(function(e){s.micActive=false;s.micError=(e&&e.name==='NotAllowedError')?'Microphone permission denied':'Could not open microphone';s.resolveSource();return false;});
};
InputManager.prototype.stopMic=function(silent){
  if(this.micStream){this.micStream.getTracks().forEach(function(t){t.stop();});this.micStream=null;}
  if(this.micSource){try{this.micSource.disconnect();}catch(e){}this.micSource=null;}
  this.micActive=false;if(!silent)this.resolveSource();
};
InputManager.prototype.resolveSource=function(){
  var p=this.cfg.inputPriority,hm=this.hasMIDI(),nx='none';
  if(p==='midi')nx=hm?'midi':'none';
  else if(p==='mic')nx=this.micActive?'mic':'none';
  else nx=hm?'midi':(this.micActive?'mic':'none');
  this.activeSource=nx;
  if(this.cb.onSourceChange)this.cb.onSourceChange(this.getStatus());
};
InputManager.prototype.getStatus=function(){
  var hm=this.hasMIDI(),det='';
  if(this.activeSource==='midi'){
    var d=this.midiDevices[0];
    if(this.cfg.midiDeviceId!=='all')for(var i=0;i<this.midiDevices.length;i++)if(this.midiDevices[i].id===this.cfg.midiDeviceId)d=this.midiDevices[i];
    det=(d?d.name:'MIDI Ready')+(this.midiDevices.length>1&&this.cfg.midiDeviceId==='all'?' (+'+(this.midiDevices.length-1)+')':'');
  }else if(this.activeSource==='mic'){
    det='FFT '+this.cfg.fftSize+' · '+(this.audioCtx?Math.round(this.audioCtx.sampleRate/1000):48)+'kHz';
  }else if(this.micError)det=this.micError;
  else if(this.cfg.inputPriority==='midi'&&!hm)det='Connect MIDI or switch to Auto';
  else det=this.midiSupported?'No MIDI — mic available':'Web MIDI unsupported — use mic';
  return{source:this.activeSource,hasMidi:hm,micActive:this.micActive,detail:det,error:this.micError};
};
InputManager.prototype.sample=function(nowMs){
  var now=nowMs||performance.now(),dt=Math.max(4,Math.min(80,now-this.lastTs));this.lastTs=now;
  var rw=Number(this.cfg.midiReleaseMs||0),ml=[],ks=Object.keys(this.midiNotes),i;
  for(i=0;i<ks.length;i++){
    var mn=Number(ks[i]),rec=this.midiNotes[mn];
    if(rec.rel>0&&(now-rec.rel)>rw){delete this.midiNotes[mn];continue;}
    ml.push({n:mn,vel:rec.vel,held:rec.rel===0});
  }
  var man=this.getManualNotes(),useM=(this.activeSource==='midi'&&ml.length>0),useK=(!useM&&man.length>0);
  if(useM||useK){
    var rc=new Float32Array(12),rb=new Float32Array(12),ru=new Float32Array(12),ex=[],lo=128,mv=0;
    if(useM){
      ml.sort(function(a,b){return a.n-b.n;});
      for(i=0;i<ml.length;i++){
        var it=ml[i],pc=m12(it.n),w=(it.held?.72+it.vel*.45:.65)*(it.n<55?1.25:(it.n>76?.72:1));
        rc[pc]=Math.min(1.5,rc[pc]+w);if(it.n<58)rb[pc]=Math.max(rb[pc],w);else ru[pc]=Math.max(ru[pc],w);
        if(it.n<lo)lo=it.n;if(it.vel>mv)mv=it.vel;ex.push(it.n);
      }
    }else{
      man.sort(function(a,b){return a-b;});
      for(i=0;i<man.length;i++){var kn=man[i],kpc=m12(kn);rc[kpc]=1;if(kn<58)rb[kpc]=1;else ru[kpc]=1;if(kn<lo)lo=kn;ex.push(kn);}
      mv=.75;
    }
    var mx=0;for(i=0;i<12;i++)if(rc[i]>mx)mx=rc[i];
    if(mx>0)for(i=0;i<12;i++){this.sc[i]+=(rc[i]/mx-this.sc[i])*.72;this.sb[i]+=(rb[i]-this.sb[i])*.78;this.su[i]+=(ru[i]-this.su[i])*.78;}
    this.level=Math.min(1,mv);
    return{source:useM?'midi':'manual',chroma:this.sc,bassInfo:{exactPc:lo<128?m12(lo):null,chroma:this.sb,upperChroma:this.su},activeNotes:ex,level:this.level,pedal:this.pedal};
  }
  if(this.activeSource==='mic'&&this.analyser&&this.freqBuf&&this.audioCtx)return this.sampleMic(dt);
  var dec=Math.exp(-dt/(this.activeSource==='midi'?42:65));
  for(i=0;i<12;i++){this.sc[i]*=dec;this.sb[i]*=dec;this.su[i]*=dec;}
  this.level*=dec;
  return{source:this.activeSource,chroma:this.sc,bassInfo:{exactPc:null,chroma:this.sb,upperChroma:this.su},activeNotes:[],level:this.level,pedal:this.pedal};
};
InputManager.prototype.sampleMic=function(dt){
  this.analyser.getFloatFrequencyData(this.freqBuf);
  var b=this.freqBuf,sr=this.audioCtx.sampleRate,bhz=sr/this.analyser.fftSize;
  var gate=Number(this.cfg.noiseGateDb||-52),gain=Number(this.cfg.micGain||1),a4=Number(this.cfg.refPitch||440);
  var loB=Math.max(1,Math.floor(62/bhz)),hiB=Math.min(b.length-2,Math.ceil(2200/bhz)),pk=-120,flux=0,i;
  if(!this.prevSpec||this.prevSpec.length!==b.length){this.prevSpec=new Float32Array(b.length);this.prevSpec.fill(-100);}
  for(i=loB;i<=hiB;i++){var db=b[i];if(db>pk)pk=db;var df=db-this.prevSpec[i];if(df>3.5&&db>gate)flux+=df;this.prevSpec[i]=db;}
  this.level+=(Math.max(0,Math.min(1,((pk-gate)/42)*gain))-this.level)*.45;
  if(pk<gate){var sd=Math.exp(-dt/90);for(i=0;i<12;i++){this.sc[i]*=sd;this.sb[i]*=sd;this.su[i]*=sd;}return{source:'mic',chroma:this.sc,bassInfo:{exactPc:null,chroma:this.sb,upperChroma:this.su},activeNotes:[],level:this.level,pedal:false};}
  var np=new Float32Array(96),cp=new Float32Array(96),rc=new Float32Array(12),rb=new Float32Array(12),ru=new Float32Array(12),gateLin=Math.pow(10,gate/20);
  for(var m=33;m<=91;m++){
    var f=a4*Math.pow(2,(m-69)/12),idx=Math.round(f/bhz);if(idx<1||idx>=b.length-1)continue;
    var pDb=Math.max(b[idx-1],b[idx],b[idx+1]);
    if(Math.pow(10,Math.max(-100,pDb)/20)*gain<=gateLin*1.15)continue;
    np[m]=Math.pow(Math.max(0,(pDb-gate)/48),1.35)*(m<52?.92:(m<72?1.12:.85));
  }
  for(var n=33;n<=91;n++){
    var e=np[n];if(e<=0)continue;
    if(n-19>=33&&np[n-19]>.1)e-=np[n-19]*.34;
    if(n-28>=33&&np[n-28]>.12)e-=np[n-28]*.22;
    if(n-12>=33&&np[n-12]>e*.85)e-=np[n-12]*.18;
    if(e>.04){cp[n]=e;var pc=m12(n);rc[pc]+=e;if(n<=58)rb[pc]+=e*(n<=48?1.35:1);else ru[pc]+=e;}
  }
  var cm=0,bm=0,um=0;for(i=0;i<12;i++){if(rc[i]>cm)cm=rc[i];if(rb[i]>bm)bm=rb[i];if(ru[i]>um)um=ru[i];}
  if(cm>0)for(i=0;i<12;i++){rc[i]=Math.pow(rc[i]/cm,1.18);rb[i]=bm>0?Math.min(1,rb[i]/bm):0;ru[i]=um>0?Math.min(1,ru[i]/um):0;}
  var onset=flux>48,sm=Number(this.cfg.smoothingMs||85);
  var atk=onset?.62:(1-Math.exp(-dt/Math.max(18,sm*.55))),rel=onset?.48:(1-Math.exp(-dt/Math.max(30,sm*1.15)));
  for(i=0;i<12;i++){this.sc[i]+=(rc[i]-this.sc[i])*(rc[i]>this.sc[i]?atk:rel);this.sb[i]+=(rb[i]-this.sb[i])*(rb[i]>this.sb[i]?atk:rel);this.su[i]+=(ru[i]-this.su[i])*(ru[i]>this.su[i]?atk:rel);}
  return{source:'mic',chroma:this.sc,bassInfo:{exactPc:null,chroma:this.sb,upperChroma:this.su},activeNotes:[],level:this.level,pedal:false};
};
InputManager.prototype.addMidiListener=function(fn){if(typeof fn==='function')this.midiListeners.push(fn);};
InputManager.prototype.emitMidi=function(ev){for(var i=0;i<this.midiListeners.length;i++)try{this.midiListeners[i](ev);}catch(e){}};
InputManager.prototype.ensureSynthBus=function(){
  if(!this.synthCtx){var Ctx=window.AudioContext||window.webkitAudioContext;this.synthCtx=this.audioCtx||new Ctx();}
  if(this.synthCtx.state==='suspended')this.synthCtx.resume();
  if(!this.masterGain){this.masterGain=this.synthCtx.createGain();this.masterGain.gain.value=1;this.masterGain.connect(this.synthCtx.destination);}
  if(!this.audioDest&&this.synthCtx.createMediaStreamDestination){this.audioDest=this.synthCtx.createMediaStreamDestination();this.masterGain.connect(this.audioDest);}
  return this.synthCtx;
};
InputManager.prototype.playNote=function(n,gn,dur,del){
  try{
    var c=this.ensureSynthBus(),now=c.currentTime+(del||0),f=Number(this.cfg.refPitch||440)*Math.pow(2,(n-69)/12);
    var o1=c.createOscillator(),o2=c.createOscillator(),fl=c.createBiquadFilter(),g1=c.createGain(),g2=c.createGain();
    o1.type='triangle';o2.type='sine';o1.frequency.setValueAtTime(f,now);o2.frequency.setValueAtTime(f*2,now);
    fl.type='lowpass';fl.frequency.setValueAtTime(Math.min(4200,f*4.5),now);fl.frequency.exponentialRampToValueAtTime(Math.max(420,f*1.6),now+(dur||1.2));
    g2.gain.setValueAtTime(.18,now);
    g1.gain.setValueAtTime(.0001,now);g1.gain.linearRampToValueAtTime(Math.min(.28,gn||.16),now+.014);g1.gain.exponentialRampToValueAtTime(.0001,now+(dur||1.2));
    o1.connect(fl);o2.connect(g2);g2.connect(fl);fl.connect(g1);this.ensureSynthBus();g1.connect(this.masterGain||c.destination);
    o1.start(now);o2.start(now);o1.stop(now+(dur||1.2)+.04);o2.stop(now+(dur||1.2)+.04);
  }catch(e){}
};
InputManager.prototype.playChord=function(ns,st){if(!ns||!ns.length)return;var s=ns.slice().sort(function(a,b){return a-b;}),gn=Math.min(.16,.42/Math.max(2,s.length));for(var i=0;i<s.length;i++)this.playNote(s[i],gn,1.45,i*(st||.028));};
InputManager.prototype.playMatchChime=function(){if(!this.cfg.matchChime)return;this.playNote(76,.075,.24,0);this.playNote(83,.065,.34,.055);};
g.MonichordInput={InputManager:InputManager};
})(window);