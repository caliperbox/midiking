(function(g){
'use strict';
var KKEY='midiking_karaoke_v1';
var INSTRUMENTS=[
  {id:'epiano',  label:'Electric Piano'},
  {id:'piano',   label:'Acoustic Piano'},
  {id:'guitar',  label:'Acoustic Guitar'},
  {id:'pad',     label:'Warm Pad'},
  {id:'organ',   label:'Organ'},
  {id:'pluck',   label:'Nylon Pluck'}
];
var DEF={
  enabled:false,
  instrument:'epiano',
  hitMode:'sustain',   // sustain | hold | latch | staccato
  strum:'soft',        // block | soft | guitar | arp
  attack:0.015,        // sec (base offset)
  decay:2.2,           // sec (sustain ring length)
  release:0.32,        // sec (fade on lift/stop)
  volume:0.78,         // 0.1..1
  reverb:0.28,         // 0..0.85 room shimmer
  octave:0,            // -1 | 0 | 1
  cutPrev:true         // damp previous chord on change
};

function loadCfg(){
  try{var r=localStorage.getItem(KKEY);return r?Object.assign({},DEF,JSON.parse(r)):Object.assign({},DEF);}catch(e){return Object.assign({},DEF);}
}
function saveCfg(c){try{localStorage.setItem(KKEY,JSON.stringify(c));}catch(e){}}

function KaraokeSynth(getRefPitch){
  this.getRefPitch=typeof getRefPitch==='function'?getRefPitch:function(){return 440;};
  this.cfg=loadCfg();
  this.ctx=null;
  this.master=null;
  this.comp=null;
  this.wetGain=null;
  this.activeVoices=[];
  this.sounding=false;
  this.lastRingEnd=0;
  this.onState=null;
}

KaraokeSynth.prototype.ensure=function(){
  if(!this.ctx){
    var Ctx=window.AudioContext||window.webkitAudioContext;
    this.ctx=new Ctx({latencyHint:'interactive'});
    this.comp=this.ctx.createDynamicsCompressor();
    this.comp.threshold.value=-14;
    this.comp.knee.value=18;
    this.comp.ratio.value=4;
    this.comp.attack.value=0.006;
    this.comp.release.value=0.14;
    this.master=this.ctx.createGain();
    this.master.gain.value=this.cfg.volume*0.85;
    // Lush stereo-feeling feedback delay shimmer (no external IR files needed)
    var d1=this.ctx.createDelay(1.0),d2=this.ctx.createDelay(1.0);
    d1.delayTime.value=0.16;d2.delayTime.value=0.255;
    var lp1=this.ctx.createBiquadFilter(),lp2=this.ctx.createBiquadFilter();
    lp1.type='lowpass';lp1.frequency.value=2100;
    lp2.type='lowpass';lp2.frequency.value=1550;
    var fb1=this.ctx.createGain(),fb2=this.ctx.createGain();
    fb1.gain.value=0.36;fb2.gain.value=0.32;
    this.wetGain=this.ctx.createGain();
    this.wetGain.gain.value=this.cfg.reverb*0.58;

    this.comp.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.comp.connect(d1);this.comp.connect(d2);
    d1.connect(lp1);lp1.connect(fb1);fb1.connect(d2);
    d2.connect(lp2);lp2.connect(fb2);fb2.connect(d1);
    lp1.connect(this.wetGain);lp2.connect(this.wetGain);
    this.wetGain.connect(this.master);
  }
  if(this.ctx.state==='suspended')this.ctx.resume();
  this.master.gain.setTargetAtTime(Math.max(0.05,this.cfg.volume)*0.85,this.ctx.currentTime,0.02);
  this.wetGain.gain.setTargetAtTime(this.cfg.reverb*0.58,this.ctx.currentTime,0.03);
  return this.ctx;
};

KaraokeSynth.prototype.setConfig=function(partial){
  Object.assign(this.cfg,partial||{});
  saveCfg(this.cfg);
  if(this.ctx&&this.master&&this.wetGain){
    this.master.gain.setTargetAtTime(Math.max(0.05,this.cfg.volume)*0.85,this.ctx.currentTime,0.02);
    this.wetGain.gain.setTargetAtTime(this.cfg.reverb*0.58,this.ctx.currentTime,0.03);
  }
};

KaraokeSynth.prototype.freq=function(midi){
  return this.getRefPitch()*Math.pow(2,(midi-69)/12);
};

KaraokeSynth.prototype.spawnVoice=function(midi,gainEach,delaySec,mode){
  var c=this.ensure(),now=c.currentTime+Math.max(0,delaySec||0);
  var inst=this.cfg.instrument,f=this.freq(midi),cfg=this.cfg;
  var out=c.createGain(),flt=c.createBiquadFilter(),oscs=[];
  flt.type='lowpass';
  out.gain.setValueAtTime(0.0001,now);

  // Build instrument tone
  var atk=Math.max(0.005,Number(cfg.attack)||0.015);
  var dec=Math.max(0.25,Number(cfg.decay)||2.2);
  if(mode==='staccato'){dec=Math.min(0.45,Math.max(0.18,dec*0.24));atk=Math.min(0.02,atk);}

  function addOsc(type,mult,detune,amp){
    var o=c.createOscillator(),og=c.createGain();
    o.type=type;o.frequency.setValueAtTime(f*mult,now);
    if(detune)o.detune.setValueAtTime(detune,now);
    og.gain.setValueAtTime(amp,now);
    o.connect(og);og.connect(flt);
    oscs.push(o);
    return og;
  }

  var peak=gainEach;
  if(inst==='epiano'){
    addOsc('sine',1,0,0.88);
    var tine=addOsc('sine',2,0,0.34);
    tine.gain.exponentialRampToValueAtTime(0.05,now+0.38);
    addOsc('triangle',1,3,0.18);
    flt.frequency.setValueAtTime(Math.min(4800,f*6),now);
    flt.frequency.exponentialRampToValueAtTime(Math.max(500,f*1.8),now+dec*0.7);
  }else if(inst==='piano'){
    addOsc('triangle',1,-2,0.68);
    addOsc('sawtooth',1,2,0.22);
    addOsc('sine',2,0,0.28);
    var hmr=addOsc('triangle',3,0,0.14);
    hmr.gain.exponentialRampToValueAtTime(0.008,now+0.18);
    flt.frequency.setValueAtTime(Math.min(6400,f*7.5),now);
    flt.frequency.exponentialRampToValueAtTime(Math.max(460,f*1.5),now+dec*0.85);
    peak*=1.05;
  }else if(inst==='guitar'){
    addOsc('sawtooth',1,0,0.42);
    addOsc('triangle',1,-1.5,0.48);
    var plk=addOsc('square',2,0,0.12);
    plk.gain.exponentialRampToValueAtTime(0.006,now+0.14);
    flt.Q.value=2.0;
    flt.frequency.setValueAtTime(Math.min(5200,f*6.5),now);
    flt.frequency.exponentialRampToValueAtTime(Math.max(380,f*1.35),now+Math.min(dec,1.4));
    atk=Math.max(0.004,atk*0.6);
  }else if(inst==='pad'){
    addOsc('sawtooth',1,-7,0.26);
    addOsc('sawtooth',1,7,0.26);
    addOsc('triangle',0.5,0,0.34);
    flt.frequency.setValueAtTime(Math.max(420,f*1.6),now);
    flt.frequency.linearRampToValueAtTime(Math.min(2400,f*3.4),now+Math.max(0.18,atk*1.8));
    atk=Math.max(0.12,atk*2.6);
    peak*=0.82;
  }else if(inst==='organ'){
    addOsc('sine',0.5,0,0.32);
    addOsc('sine',1,0,0.46);
    addOsc('sine',2,0,0.28);
    addOsc('sine',3,0,0.14);
    flt.frequency.setValueAtTime(Math.min(4400,f*5.5),now);
    atk=Math.max(0.008,Math.min(0.04,atk));
    peak*=0.9;
  }else{ // nylon pluck
    addOsc('triangle',1,0,0.78);
    addOsc('sine',2,0,0.22);
    flt.Q.value=1.2;
    flt.frequency.setValueAtTime(Math.min(3400,f*4.2),now);
    flt.frequency.exponentialRampToValueAtTime(Math.max(300,f*1.25),now+Math.min(dec,1.1));
    atk=Math.max(0.004,atk*0.65);
  }

  flt.connect(out);
  out.connect(this.comp);

  var isSustainedHold=(mode==='hold'||mode==='latch'||(inst==='organ'&&mode==='hold'));
  var holdLevel=(inst==='pad'||inst==='organ')?peak*0.86:peak*0.64;

  out.gain.linearRampToValueAtTime(peak,now+atk);
  if(isSustainedHold){
    // Hold indefinitely until released (with gentle natural piano/guitar droop)
    if(inst==='pad'||inst==='organ'){
      out.gain.setTargetAtTime(holdLevel,now+atk,0.18);
    }else{
      out.gain.exponentialRampToValueAtTime(Math.max(0.0005,peak*0.36),now+atk+Math.max(1.8,dec));
    }
  }else{
    out.gain.exponentialRampToValueAtTime(0.0001,now+atk+dec);
  }

  for(var i=0;i<oscs.length;i++){
    oscs[i].start(now);
    if(!isSustainedHold){
      oscs[i].stop(now+atk+dec+0.06);
    }
  }

  var voice={out:out,oscs:oscs,stopped:false,endAt:isSustainedHold?Infinity:(now+atk+dec+0.06)};
  this.activeVoices.push(voice);
  return voice;
};

KaraokeSynth.prototype.triggerChord=function(midiNotes){
  if(!midiNotes||!midiNotes.length)return;
  var c=this.ensure();
  var cfg=this.cfg;
  var oct=(Number(cfg.octave)||0)*12;
  var shifted=midiNotes.slice().sort(function(a,b){return a-b;}).map(function(n){return Math.max(28,Math.min(96,n+oct));});

  if(cfg.cutPrev||cfg.hitMode==='latch'){
    this.releaseAll(Math.min(0.14,Math.max(0.04,Number(cfg.release)||0.18)));
  }

  var spread=cfg.strum==='block'?0:(cfg.strum==='soft'?0.022:(cfg.strum==='guitar'?0.042:0.085));
  var gainEach=Math.min(0.28,0.68/Math.max(2,shifted.length));
  var maxDelay=0;
  for(var i=0;i<shifted.length;i++){
    var d=i*spread;if(d>maxDelay)maxDelay=d;
    // Slight bass foundation boost on lowest note
    var gMul=(i===0?1.18:1.0);
    this.spawnVoice(shifted[i],gainEach*gMul,d,cfg.hitMode);
  }
  this.sounding=true;
  var isIndef=(cfg.hitMode==='hold'||cfg.hitMode==='latch');
  var ringMs=isIndef?0:((maxDelay+(cfg.hitMode==='staccato'?Math.min(450,cfg.decay*240):cfg.decay*1000))*1);
  this.lastRingEnd=isIndef?Infinity:(performance.now()+ringMs);
  if(this.onState)this.onState(this.getStatus());
  this.pruneLater();
};

KaraokeSynth.prototype.releaseAll=function(customRelSec){
  if(!this.ctx)return;
  var now=this.ctx.currentTime;
  var rel=customRelSec!==undefined?customRelSec:Math.max(0.04,Number(this.cfg.release)||0.3);
  var kept=[];
  for(var i=0;i<this.activeVoices.length;i++){
    var v=this.activeVoices[i];
    if(v.stopped)continue;
    if(v.endAt!==Infinity&&v.endAt<=now){v.stopped=true;continue;}
    try{
      v.out.gain.cancelScheduledValues(now);
      v.out.gain.setValueAtTime(Math.max(0.0001,v.out.gain.value),now);
      v.out.gain.exponentialRampToValueAtTime(0.0001,now+rel);
      for(var o=0;o<v.oscs.length;o++){try{v.oscs[o].stop(now+rel+0.03);}catch(e){}}
    }catch(e){}
    v.stopped=true;
  }
  this.activeVoices=kept;
  this.sounding=false;
  this.lastRingEnd=0;
  if(this.onState)this.onState(this.getStatus());
};

KaraokeSynth.prototype.pruneLater=function(){
  var s=this;
  setTimeout(function(){
    if(!s.ctx)return;
    var now=s.ctx.currentTime;
    s.activeVoices=s.activeVoices.filter(function(v){return !v.stopped&&(v.endAt===Infinity||v.endAt>now);});
    if(!s.activeVoices.length&&s.sounding){s.sounding=false;if(s.onState)s.onState(s.getStatus());}
  },Math.max(200,Number(this.cfg.decay)*1000+150));
};

KaraokeSynth.prototype.getStatus=function(){
  return{sounding:this.sounding,ringEnd:this.lastRingEnd,mode:this.cfg.hitMode,instrument:this.cfg.instrument};
};

g.MIDIKingKaraoke={
  INSTRUMENTS:INSTRUMENTS,
  DEFAULT_CFG:DEF,
  KaraokeSynth:KaraokeSynth
};
})(window);