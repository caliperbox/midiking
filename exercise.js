(function(g){
'use strict';
var E=g.MonichordEngine,V=g.MonichordVoicings,m12=E.mod12;
var EKEY='midiking_exercise_v1';
var BLK={1:1,3:1,6:1,8:1,10:1};

// Cumulative difficulty tiers: each tier unlocks new qualities while keeping all previous tiers active
var TIERS=[
  {lvl:1,name:'Basic',       desc:'Major & Minor',                 boss:'METRONOME-01', hp:1450,  accent:'#58b878', quals:['maj','m'],                                        slashProb:0},
  {lvl:2,name:'Sus & Color', desc:'+ sus2, sus4, dim, aug, 5',     boss:'SUSPENDRA',    hp:2100,  accent:'#7bb4d8', quals:['sus2','sus4','dim','aug','5'],                    slashProb:0},
  {lvl:3,name:'Sevenths',    desc:'+ 7, maj7, m7, dim7, m7b5',     boss:'SEPTIMUS',     hp:2800, accent:'#d8a23c', quals:['7','maj7','m7','dim7','m7b5','7sus4'],            slashProb:0},
  {lvl:4,name:'Sixths & Add',desc:'+ 6, m6, add9, 6/9, m(maj7)',   boss:'HEXACORE',     hp:3600, accent:'#e8963c', quals:['6','m6','add9','madd9','6/9','mmaj7'],            slashProb:.08},
  {lvl:5,name:'Ninths & /',  desc:'+ 9, maj9, m9, b9, #9 & Slash', boss:'SLASH-V',      hp:4600, accent:'#e87a2b', quals:['9','maj9','m9','7b9','7#9','9sus4'],              slashProb:.34},
  {lvl:6,name:'Extended',    desc:'+ 11, m11, 13, maj13, #11',     boss:'OVERDRIVE XIII',hp:5800,accent:'#e05b45', quals:['11','m11','maj11','13','maj13','m13','7#11','maj7#11','7b13'],slashProb:.36},
  {lvl:7,name:'Altered',     desc:'+ 7alt, 13b9, 9#11, 13#11',     boss:'POLYPHON REX', hp:7400, accent:'#d15347', quals:['7alt','13b9','9#11','13#11','maj9#11','m6/9','13sus4'],slashProb:.42}
];

function findTmpl(id){
  var map={maj:'',m:'m','5':'5',sus2:'sus2',sus4:'sus4',dim:'dim',aug:'aug','7':'7',maj7:'maj7',m7:'m7',dim7:'dim7',m7b5:'m7b5','7sus4':'7sus4','6':'6',m6:'m6',add9:'add9',madd9:'m(add9)','6/9':'6/9',mmaj7:'m(maj7)','9':'9',maj9:'maj9',m9:'m9','7b9':'7b9','7#9':'7#9','9sus4':'9sus4','11':'11',m11:'m11',maj11:'maj11','13':'13',maj13:'maj13',m13:'m13','7#11':'7#11','maj7#11':'maj7#11','7b13':'7b13','7alt':'7alt','13b9':'13b9','9#11':'9#11','13#11':'13#11','maj9#11':'maj9#11','m6/9':'m6/9','13sus4':'13sus4'};
  return E.parseChordSymbol('C'+(map.hasOwnProperty(id)?map[id]:'')).template;
}

function loadCfg(){
  var def={mode:'game',difficulty:3,bossThreat:'static',progStyle:'circle',sfx:true,normalLen:12,diagram:'piano'};
  try{var r=localStorage.getItem(EKEY);return r?Object.assign({},def,JSON.parse(r)):def;}catch(e){return def;}
}
function saveCfg(c){try{localStorage.setItem(EKEY,JSON.stringify(c));}catch(e){}}

// Musical Circle-of-Fifths / Diatonic chord generator
function ProgressionGen(diffLvl,style){
  this.lvl=Math.max(1,Math.min(7,diffLvl||1));
  this.style=style||'circle';
  this.keyCenter=Math.floor(Math.random()*12);
  this.cursorRoot=this.keyCenter;
  this.stepIdx=0;
  this.lastSig='';
}
ProgressionGen.prototype.pickQuality=function(hint){
  var tier=TIERS[this.lvl-1],pool=[];
  // Weight: ~45% top unlocked tier, ~35% mid tiers, ~20% foundation
  if(this.lvl===1){
    pool=TIERS[0].quals;
  }else{
    var roll=Math.random();
    if(roll<.48)pool=tier.quals;
    else if(roll<.78){var mid=Math.max(0,Math.floor(Math.random()*(this.lvl-1)));pool=TIERS[mid].quals;}
    else pool=TIERS[0].quals.concat(TIERS[Math.min(2,this.lvl-1)].quals);
  }
  // Musical nudge: if hint suggests minor/dominant, bias toward fitting family
  if(hint==='min'){var ms=pool.filter(function(q){return /^m(?!aj)/.test(q)||q==='dim'||q==='dim7'||q==='m7b5';});if(ms.length&&Math.random()<.68)return ms[Math.floor(Math.random()*ms.length)];}
  if(hint==='dom'){var ds=pool.filter(function(q){return /^(7|9|11|13|sus)/.test(q)||q==='maj';});if(ds.length&&Math.random()<.68)return ds[Math.floor(Math.random()*ds.length)];}
  if(hint==='maj'){var mjs=pool.filter(function(q){return q==='maj'||q==='maj7'||q==='maj9'||q==='6'||q==='6/9'||q==='add9'||q==='maj7#11'||q==='maj13'||q==='sus2'||q==='maj9#11';});if(mjs.length&&Math.random()<.68)return mjs[Math.floor(Math.random()*mjs.length)];}
  return pool[Math.floor(Math.random()*pool.length)];
};
ProgressionGen.prototype.next=function(){
  var tier=TIERS[this.lvl-1],root,hint=null;
  var degs=[[0,'maj'],[5,'maj'],[2,'min'],[7,'dom'],[9,'min'],[4,'min'],[11,'min']];
  for(var tries=0;tries<8;tries++){
    if(this.style==='circle'){
      // Walk smoothly around Circle of Fifths (+5 fourths) with occasional musical jumps
      var mv=this.stepIdx===0?0:(Math.random()<.62?5:(Math.random()<.5?7:(Math.random()<.5?2:9)));
      root=m12(this.cursorRoot+mv);
      var rel=m12(root-this.keyCenter);
      hint=(rel===2||rel===4||rel===9)?'min':((rel===7||rel===11)?'dom':'maj');
    }else if(this.style==='diatonic'){
      var d=degs[(this.stepIdx===0)?0:Math.floor(Math.random()*degs.length)];
      root=m12(this.keyCenter+d[0]);hint=d[1];
    }else{
      var jump=[5,7,2,10,3,8,4,9,6,1][Math.floor(Math.random()*10)];
      root=m12(this.cursorRoot+jump);hint=null;
    }
    var qid=this.pickQuality(hint),tmpl=findTmpl(qid),bass=null;
    // Musical slash chord / inversion at Tier 4+
    if(Math.random()<tier.slashProb){
      var br=Math.random();
      if(br<.42&&tmpl.iv.length>=3)bass=m12(root+tmpl.iv[1]); // 1st inversion (3rd)
      else if(br<.72&&tmpl.iv.length>=3)bass=m12(root+tmpl.iv[2]); // 2nd inversion (5th)
      else bass=m12(root+10); // G/F style b7 pedal bass!
      if(bass===root)bass=null;
    }
    var sig=root+':'+qid+'/'+(bass===null?'-':bass);
    if(sig!==this.lastSig||tries===7){
      this.lastSig=sig;this.cursorRoot=root;this.stepIdx++;
      if(this.style==='circle'&&this.stepIdx%8===0)this.keyCenter=m12(this.keyCenter+5);
      return{root:root,bass:bass,template:tmpl,qualityId:tmpl.id,intervals:tmpl.iv.slice(),pitchClasses:tmpl.iv.map(function(x){return m12(root+x);})};
    }
  }
};

// Layered procedural Web Audio SFX engine (compressor + stereo feedback room + noise transients)
function Sfx(getRef){
  this.getRef=getRef;this.enabled=true;this.ctx=null;this.bus=null;this.noiseBuf=null;
}
Sfx.prototype.ensure=function(){
  if(!this.enabled)return null;
  if(!this.ctx){
    var Ctx=window.AudioContext||window.webkitAudioContext;
    var c=new Ctx({latencyHint:'interactive'});
    var comp=c.createDynamicsCompressor();
    comp.threshold.value=-12;comp.knee.value=14;comp.ratio.value=5;comp.attack.value=.003;comp.release.value=.12;
    var master=c.createGain();master.gain.value=.92;
    // Crisp short studio-plate feedback tail for punchy spacious impacts
    var d1=c.createDelay(.6),d2=c.createDelay(.6);d1.delayTime.value=.085;d2.delayTime.value=.135;
    var lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;
    var fb=c.createGain();fb.gain.value=.28;
    var wet=c.createGain();wet.gain.value=.22;
    comp.connect(master);master.connect(c.destination);
    comp.connect(d1);d1.connect(lp);lp.connect(fb);fb.connect(d2);d2.connect(wet);wet.connect(master);
    // Reusable white noise buffer for whooshes, snaps & explosions
    var len=Math.floor(c.sampleRate*1.2),nb=c.createBuffer(1,len,c.sampleRate),nd=nb.getChannelData(0);
    for(var i=0;i<len;i++)nd[i]=Math.random()*2-1;
    this.ctx=c;this.bus=comp;this.noiseBuf=nb;
  }
  if(this.ctx.state==='suspended')this.ctx.resume();
  return this.ctx;
};
Sfx.prototype.noiseBurst=function(when,dur,type,freqStart,freqEnd,gainAmt,q){
  var c=this.ctx;if(!c||!this.noiseBuf)return;
  var src=c.createBufferSource();src.buffer=this.noiseBuf;
  var fl=c.createBiquadFilter();fl.type=type;fl.Q.value=q||1.4;
  fl.frequency.setValueAtTime(Math.max(40,freqStart),when);
  if(freqEnd&&freqEnd!==freqStart)fl.frequency.exponentialRampToValueAtTime(Math.max(40,freqEnd),when+dur);
  var gn=c.createGain();
  gn.gain.setValueAtTime(.0001,when);
  gn.gain.linearRampToValueAtTime(gainAmt,when+Math.min(.012,dur*.25));
  gn.gain.exponentialRampToValueAtTime(.0001,when+dur);
  src.connect(fl);fl.connect(gn);gn.connect(this.bus);
  src.start(when);src.stop(when+dur+.02);
};
Sfx.prototype.chordLock=function(isRich,streak){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime,lift=Math.pow(2,Math.min(12,streak||0)/24);
  // Instant tactile mechanical snap
  this.noiseBurst(now,.055,'highpass',2600,6200,.14,.8);
  // Pitch-rising lock confirmation chime
  var o=c.createOscillator(),o2=c.createOscillator(),gn=c.createGain();
  o.type='triangle';o2.type='sine';
  o.frequency.setValueAtTime(310*lift,now);o.frequency.exponentialRampToValueAtTime((isRich?920:620)*lift,now+.11);
  o2.frequency.setValueAtTime(620*lift,now);o2.frequency.exponentialRampToValueAtTime((isRich?1380:930)*lift,now+.14);
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(isRich?.18:.12,now+.008);gn.gain.exponentialRampToValueAtTime(.0001,now+.19);
  o.connect(gn);o2.connect(gn);gn.connect(this.bus);o.start(now);o2.start(now);o.stop(now+.21);o2.stop(now+.21);
};
Sfx.prototype.launch=function(midi,idx,tot,isFinisher){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime+idx*.042,f=this.getRef()*Math.pow(2,(midi-69)/12);
  var v=Math.min(.16,.36/Math.max(2,tot))*(isFinisher?1.25:1);
  // Swept noise dart whoosh
  this.noiseBurst(now,isFinisher?.24:.15,'bandpass',Math.max(380,f*1.1),Math.min(5800,f*3.8),isFinisher?.16:.085,2.2);
  // Pitch-locked homing synth dart
  var o=c.createOscillator(),o2=c.createOscillator(),gn=c.createGain();
  o.type=isFinisher?'sawtooth':'triangle';o2.type='sine';
  o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(Math.min(2600,f*(isFinisher?2.0:1.58)),now+.15);
  o2.frequency.setValueAtTime(f*2,now);o2.frequency.exponentialRampToValueAtTime(Math.min(3600,f*2.5),now+.12);
  var fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.setValueAtTime(Math.min(4800,f*5.5),now);
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(v,now+.009);gn.gain.exponentialRampToValueAtTime(.0001,now+(isFinisher?.28:.2));
  o.connect(fl);o2.connect(fl);fl.connect(gn);gn.connect(this.bus);
  o.start(now);o2.start(now);o.stop(now+.3);o2.stop(now+.3);
};
Sfx.prototype.hit=function(heavy,combo,midi){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime,cb=Math.min(10,combo||0);
  // Layer 1: Sub-bass kick punch
  var sub=c.createOscillator(),sg=c.createGain();
  sub.type='sine';
  sub.frequency.setValueAtTime(heavy?185:155,now);
  sub.frequency.exponentialRampToValueAtTime(heavy?34:44,now+(heavy?.22:.12));
  sg.gain.setValueAtTime(.0001,now);sg.gain.linearRampToValueAtTime(heavy?.42:.24,now+.004);sg.gain.exponentialRampToValueAtTime(.0001,now+(heavy?.26:.15));
  sub.connect(sg);sg.connect(this.bus);sub.start(now);sub.stop(now+.28);
  // Layer 2: Grit saw body crunch
  var body=c.createOscillator(),bf=c.createBiquadFilter(),bg=c.createGain();
  body.type='sawtooth';body.frequency.setValueAtTime(heavy?130:170,now);body.frequency.exponentialRampToValueAtTime(48,now+.12);
  bf.type='lowpass';bf.frequency.setValueAtTime(heavy?1600:950,now);bf.frequency.exponentialRampToValueAtTime(180,now+.14);
  bg.gain.setValueAtTime(.0001,now);bg.gain.linearRampToValueAtTime(heavy?.2:.11,now+.004);bg.gain.exponentialRampToValueAtTime(.0001,now+.16);
  body.connect(bf);bf.connect(bg);bg.connect(this.bus);body.start(now);body.stop(now+.18);
  // Layer 3: Filtered metallic impact crack
  this.noiseBurst(now,heavy?.17:.09,'bandpass',heavy?2400:1800,heavy?420:600,heavy?.26:.14,1.1);
  // Layer 4: Harmonic ping ascending with combo streak so barrages feel musical!
  var pFreq=(midi?this.getRef()*Math.pow(2,(midi-69)/12):440)*Math.pow(2,cb/24);
  while(pFreq<520)pFreq*=2;while(pFreq>1760)pFreq/=2;
  var png=c.createOscillator(),pg=c.createGain();png.type='triangle';png.frequency.setValueAtTime(pFreq,now);
  pg.gain.setValueAtTime(.0001,now);pg.gain.linearRampToValueAtTime(heavy?.11:.065,now+.003);pg.gain.exponentialRampToValueAtTime(.0001,now+(heavy?.2:.11));
  png.connect(pg);pg.connect(this.bus);png.start(now);png.stop(now+.22);
};
Sfx.prototype.finisherSlam=function(){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime;
  // Massive concussive final-missile impact boom
  this.noiseBurst(now,.38,'lowpass',1900,110,.38,.9);
  var sub=c.createOscillator(),sg=c.createGain();sub.type='sine';
  sub.frequency.setValueAtTime(140,now);sub.frequency.exponentialRampToValueAtTime(28,now+.38);
  sg.gain.setValueAtTime(.0001,now);sg.gain.linearRampToValueAtTime(.52,now+.006);sg.gain.exponentialRampToValueAtTime(.0001,now+.44);
  sub.connect(sg);sg.connect(this.bus);sub.start(now);sub.stop(now+.46);
};
Sfx.prototype.crit=function(){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime;
  [523.25,659.25,783.99,987.77,1174.66].forEach(function(f,i){
    var o=c.createOscillator(),gn=c.createGain();o.type=i%2===0?'triangle':'sine';o.frequency.value=f;
    var st=now+i*.026;gn.gain.setValueAtTime(.0001,st);gn.gain.linearRampToValueAtTime(.095,st+.008);gn.gain.exponentialRampToValueAtTime(.0001,st+.38);
    o.connect(gn);gn.connect(this.bus);o.start(st);o.stop(st+.4);
  },this);
};
Sfx.prototype.boom=function(scale){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime,sc=scale||1;
  this.noiseBurst(now,.45*sc,'lowpass',1400,90,.36*Math.min(1.2,sc),1.0);
  var o=c.createOscillator(),gn=c.createGain();o.type='sine';
  o.frequency.setValueAtTime(110,now);o.frequency.exponentialRampToValueAtTime(24,.45*sc+now);
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(.42*Math.min(1.2,sc),now+.008);gn.gain.exponentialRampToValueAtTime(.0001,now+.5*sc);
  o.connect(gn);gn.connect(this.bus);o.start(now);o.stop(now+.55*sc);
};
Sfx.prototype.wrong=function(){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime,o=c.createOscillator(),gn=c.createGain();
  o.type='sawtooth';o.frequency.setValueAtTime(132,now);o.frequency.linearRampToValueAtTime(86,now+.2);
  var fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.value=320;
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(.13,now+.01);gn.gain.exponentialRampToValueAtTime(.0001,now+.24);
  o.connect(fl);fl.connect(gn);gn.connect(this.bus);o.start(now);o.stop(now+.26);
};
Sfx.prototype.victory=function(){
  var c=this.ensure();if(!c)return;
  this.boom(1.35);
  var now=c.currentTime+.12;
  [261.63,329.63,392.00,493.88,587.33,783.99,987.77].forEach(function(f,i){
    var o=c.createOscillator(),o2=c.createOscillator(),fl=c.createBiquadFilter(),gn=c.createGain();
    o.type='sawtooth';o2.type='triangle';o.frequency.value=f;o2.frequency.value=f*1.004;
    fl.type='lowpass';fl.frequency.setValueAtTime(2800,now+i*.08);fl.frequency.exponentialRampToValueAtTime(900,now+i*.08+1.1);
    var st=now+i*.082;gn.gain.setValueAtTime(.0001,st);gn.gain.linearRampToValueAtTime(.1,st+.02);gn.gain.exponentialRampToValueAtTime(.0001,st+1.15);
    o.connect(fl);o2.connect(fl);fl.connect(gn);gn.connect(this.bus);o.start(st);o2.start(st);o.stop(st+1.2);o2.stop(st+1.2);
  },this);
};
Sfx.prototype.bossWarn=function(){
  var c=this.ensure();if(!c)return;var now=c.currentTime;
  var o=c.createOscillator(),fl=c.createBiquadFilter(),gn=c.createGain();
  o.type='sawtooth';o.frequency.setValueAtTime(110,now);o.frequency.linearRampToValueAtTime(138,now+.22);
  fl.type='lowpass';fl.frequency.setValueAtTime(240,now);fl.frequency.exponentialRampToValueAtTime(680,now+.2);
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(.11,now+.04);gn.gain.exponentialRampToValueAtTime(.0001,now+.26);
  o.connect(fl);fl.connect(gn);gn.connect(this.bus);o.start(now);o.stop(now+.28);
};
Sfx.prototype.parryOpen=function(){
  var c=this.ensure();if(!c)return;var now=c.currentTime;
  [880,1320].forEach(function(f,i){
    var o=c.createOscillator(),gn=c.createGain();o.type='triangle';o.frequency.value=f;
    var st=now+i*.05;gn.gain.setValueAtTime(.0001,st);gn.gain.linearRampToValueAtTime(.15,st+.006);gn.gain.exponentialRampToValueAtTime(.0001,st+.22);
    o.connect(gn);gn.connect(this.bus);o.start(st);o.stop(st+.24);
  },this);
};
Sfx.prototype.parrySuccess=function(){
  var c=this.ensure();if(!c)return;var now=c.currentTime;
  this.noiseBurst(now,.16,'highpass',2200,7200,.28,1.2);
  [587.33,880,1174.66,1760].forEach(function(f,i){
    var o=c.createOscillator(),gn=c.createGain();o.type=i<2?'sawtooth':'sine';o.frequency.value=f;
    var fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.value=3200;
    var st=now+i*.018;gn.gain.setValueAtTime(.0001,st);gn.gain.linearRampToValueAtTime(.14,st+.006);gn.gain.exponentialRampToValueAtTime(.0001,st+.48);
    o.connect(fl);fl.connect(gn);gn.connect(this.bus);o.start(st);o.stop(st+.52);
  },this);
};
Sfx.prototype.bossAttack=function(){
  var c=this.ensure();if(!c)return;var now=c.currentTime;
  this.noiseBurst(now,.34,'lowpass',1800,120,.36,1.1);
  var o=c.createOscillator(),gn=c.createGain();o.type='sawtooth';
  o.frequency.setValueAtTime(160,now);o.frequency.exponentialRampToValueAtTime(36,now+.3);
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(.28,now+.008);gn.gain.exponentialRampToValueAtTime(.0001,now+.34);
  o.connect(gn);gn.connect(this.bus);o.start(now);o.stop(now+.36);
};
Sfx.prototype.evade=function(){
  var c=this.ensure();if(!c)return;var now=c.currentTime;
  this.noiseBurst(now,.18,'bandpass',600,3200,.18,2.5);
  var o=c.createOscillator(),gn=c.createGain();o.type='sine';
  o.frequency.setValueAtTime(420,now);o.frequency.exponentialRampToValueAtTime(840,now+.14);
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(.12,now+.01);gn.gain.exponentialRampToValueAtTime(.0001,now+.18);
  o.connect(gn);gn.connect(this.bus);o.start(now);o.stop(now+.2);
};
Sfx.prototype.defeat=function(){
  var c=this.ensure();if(!c)return;var now=c.currentTime;
  [261.63,233.08,196.00,146.83].forEach(function(f,i){
    var o=c.createOscillator(),fl=c.createBiquadFilter(),gn=c.createGain();o.type='sawtooth';
    o.frequency.setValueAtTime(f,now+i*.12);o.frequency.linearRampToValueAtTime(f*.9,now+i*.12+.55);
    fl.type='lowpass';fl.frequency.value=680;
    var st=now+i*.12;gn.gain.setValueAtTime(.0001,st);gn.gain.linearRampToValueAtTime(.14,st+.02);gn.gain.exponentialRampToValueAtTime(.0001,st+.6);
    o.connect(fl);fl.connect(gn);gn.connect(this.bus);o.start(st);o.stop(st+.62);
  },this);
};
Sfx.prototype.start=function(){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime;
  this.noiseBurst(now,.22,'bandpass',320,2600,.14,2.4);
  var o=c.createOscillator(),gn=c.createGain();o.type='triangle';
  o.frequency.setValueAtTime(180,now);o.frequency.exponentialRampToValueAtTime(720,now+.22);
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(.16,now+.018);gn.gain.exponentialRampToValueAtTime(.0001,now+.3);
  o.connect(gn);gn.connect(this.bus);o.start(now);o.stop(now+.32);
};

function ExerciseController(input,getSettings){
  this.inp=input;this.getSettings=getSettings;
  this.cfg=loadCfg();
  this.sfx=new Sfx(function(){return Number(getSettings().refPitch||440);});
  this.sfx.enabled=Boolean(this.cfg.sfx);
  this.active=false;
  this.phase='setup'; // setup | normal | game | win
  this.gen=null;
  this.queue=[];
  this.target=null;
  this.liveChord=null;
  this.activeNotes=[];
  this.manualHeld={}; // clickable piano notes on game canvas
  this.holdAt=0;
  this.cooldownUntil=0;
  this.chordShownAt=0;
  this.lastKey='';

  // Stats
  this.streak=0;this.maxStreak=0;this.cleared=0;this.totalDmg=0;this.bestVoicing=0;this.times=[];this.startedAt=0;
  // Boss state
  this.bossHp=100;this.bossGhostHp=100;this.bossMaxHp=100;this.bossFlash=0;this.bossRecoil=0;this.bossCharge=0;this.bossDead=false;
  this.playerHp=100;this.playerMaxHp=100;this.playerFlash=0;this.bossXRatio=.5;this.bossMovePhase=0;this.warnedCharge=false;
  this.attackTimer=0;this.attackInterval=9.5;this.qte=null;this.dodge=null;this.chordsSinceSpecial=0;this.dodgeCooldown=6;this.parryCooldown=9;this.bossAnim=null;this.parries=0;this.evades=0;
  // VFX state
  this.missiles=[];this.particles=[];this.popups=[];this.rings=[];this.shards=[];this.beams=[];this.smoke=[];this.bursts=[];this.victorySeq=[];
  this.shake=0;this.trauma=0;this.hitstop=0;this.reticle=0;this.edgeFlash=0;this.hpPop=0;this.chordBlast=0;this.chromaSplit=0;this.lastChordLabel='';this.keyPress={};this.keyGlow={};this.lastFrame=performance.now();
  this.det=new E.ChordDetector();

  this.cv=document.getElementById('exGameCanvas');
  this.ctx=this.cv?this.cv.getContext('2d'):null;
  this.bindDOM();
  this.renderTierCards();
  this.syncSetupUI();
}

ExerciseController.prototype.$=function(id){return document.getElementById(id);};

ExerciseController.prototype.bindDOM=function(){
  var s=this,$=this.$;
  $('exStyleNormalBtn').onclick=function(){s.cfg.mode='normal';saveCfg(s.cfg);s.syncSetupUI();};
  $('exStyleGameBtn').onclick=function(){s.cfg.mode='game';saveCfg(s.cfg);s.syncSetupUI();};
  $('exProgSel').onchange=function(){s.cfg.progStyle=this.value;saveCfg(s.cfg);};
  $('exSfxBtn').onclick=function(){s.cfg.sfx=!s.cfg.sfx;s.sfx.enabled=s.cfg.sfx;saveCfg(s.cfg);this.classList.toggle('hw-btn-active',s.cfg.sfx);this.textContent=s.cfg.sfx?'SFX ON':'SFX OFF';};
  $('exLaunchBtn').onclick=function(){s.startSession();};
  $('exBackSetupBtn').onclick=$('exWinSetupBtn').onclick=function(){s.showSetup();};
  $('exRestartBtn').onclick=$('exWinRetryBtn').onclick=function(){s.startSession();};
  $('exWinNextBtn').onclick=function(){s.cfg.difficulty=Math.min(7,s.cfg.difficulty+1);saveCfg(s.cfg);s.syncSetupUI();s.startSession();};
  $('exSkipBtn').onclick=function(){s.advanceTarget(false);};
  $('exHintBtn').onclick=function(){if(s.target)s.inp.playChord(V.buildPianoVoicing(s.target),.03);};
  $('exTierGrid').onclick=function(e){
    var c=e.target.closest('.ex-tier-card');if(!c)return;
    s.cfg.difficulty=Number(c.getAttribute('data-lvl'));saveCfg(s.cfg);s.syncSetupUI();
  };
  $('exThreatSeg').onclick=function(e){
    var b=e.target.closest('.ex-threat-btn');if(!b)return;
    s.cfg.bossThreat=b.getAttribute('data-threat');saveCfg(s.cfg);s.syncSetupUI();
  };
  window.addEventListener('keydown',function(e){
    if(!s.active||s.phase!=='game'||!s.dodge)return;
    var k=e.key.toLowerCase();
    if(k==='arrowleft'||k==='a')s.tryDodgeSide('left');
    else if(k==='arrowright'||k==='d')s.tryDodgeSide('right');
  });
  $('exNormDiagSeg').onclick=function(e){
    var b=e.target.closest('button[data-d]');if(!b)return;
    s.cfg.diagram=b.getAttribute('data-d');saveCfg(s.cfg);s.renderNormal();
  };

  // Interactive clickable keys directly on the Game Canvas!
  if(this.cv){
    this.cv.addEventListener('pointerdown',function(e){
      if(s.phase!=='game')return;
      var rect=s.cv.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
      if(s.dodge)s.tryDodgeSide(x<rect.width*.5?'left':'right');
      var lay=s.layoutKeys(rect.width,rect.height);
      if(y<lay.kbY)return;
      var hit=null,i;
      // Check black keys first
      for(i=lay.lo;i<=lay.hi;i++)if(BLK[m12(i)]&&lay.map[i]){var bk=lay.map[i];if(x>=bk.x&&x<=bk.x+bk.w&&y<=lay.kbY+bk.h){hit=i;break;}}
      if(hit===null)for(i=0;i<lay.whites.length;i++){var wm=lay.whites[i],wk=lay.map[wm];if(x>=wk.x&&x<=wk.x+wk.w){hit=wm;break;}}
      if(hit!==null){
        if(s.manualHeld[hit])delete s.manualHeld[hit];
        else{s.manualHeld[hit]=1;s.keyPress[hit]=1;s.keyGlow[hit]=.9;s.inp.playNote(hit,.16,.85,0);}
      }
    });
  }
  $('exClearKeysBtn').onclick=function(){s.manualHeld={};};
};

ExerciseController.prototype.renderTierCards=function(){
  this.$('exTierGrid').innerHTML=TIERS.map(function(t){
    return'<button type="button" class="ex-tier-card" data-lvl="'+t.lvl+'">'+
      '<div class="ex-tier-top"><span class="ex-tier-lvl mono">LVL '+t.lvl+'</span><span class="ex-tier-dot" style="background:'+t.accent+'"></span></div>'+
      '<div class="ex-tier-name">'+t.name+'</div>'+
      '<div class="ex-tier-desc mono">'+t.desc+'</div>'+
      '<div class="ex-tier-boss mono">BOSS · '+t.boss+'</div></button>';
  }).join('');
};

ExerciseController.prototype.syncSetupUI=function(){
  var $=this.$;
  $('exStyleNormalBtn').classList.toggle('active',this.cfg.mode==='normal');
  $('exStyleGameBtn').classList.toggle('active',this.cfg.mode==='game');
  $('exProgSel').value=this.cfg.progStyle;
  $('exSfxBtn').classList.toggle('hw-btn-active',Boolean(this.cfg.sfx));
  $('exSfxBtn').textContent=this.cfg.sfx?'SFX ON':'SFX OFF';
  $('exBossThreatWrap').classList.toggle('hidden',this.cfg.mode!=='game');
  var th=this.cfg.bossThreat||'static';
  var descMap={static:'No attacks — focus on chords & voicings',striker:'Boss attacks if you take too long to find a chord',parry:'Random easier-chord Parry QTEs (1–2 lvls lower) + timeout attack',frenzy:'Moving boss, Parry QTE, Dodge waves & Enrage phase'};
  $('exThreatDesc').textContent=descMap[th]||descMap.static;
  document.querySelectorAll('.ex-threat-btn').forEach(function(el){el.classList.toggle('active',el.getAttribute('data-threat')===th);});
  $('exLaunchBtn').textContent=this.cfg.mode==='game'?('Fight '+TIERS[this.cfg.difficulty-1].boss):'Start Exercise';
  document.querySelectorAll('.ex-tier-card').forEach(function(el){
    el.classList.toggle('active',Number(el.getAttribute('data-lvl'))===this.cfg.difficulty);
  },this);
};

ExerciseController.prototype.setActive=function(flag){
  this.active=Boolean(flag);
  if(flag){
    this.lastFrame=performance.now();
    if(this.phase==='setup')this.showSetup();
  }
};

ExerciseController.prototype.showSetup=function(){
  this.phase='setup';this.manualHeld={};this.holdAt=0;
  this.$('exSetupView').classList.remove('hidden');
  this.$('exPlayView').classList.add('hidden');
  this.$('exWinOverlay').classList.add('hidden');
  this.syncSetupUI();
};

ExerciseController.prototype.startSession=function(){
  var tier=TIERS[this.cfg.difficulty-1];
  this.gen=new ProgressionGen(this.cfg.difficulty,this.cfg.progStyle);
  this.queue=[this.gen.next(),this.gen.next(),this.gen.next(),this.gen.next()];
  this.target=this.queue.shift();
  this.queue.push(this.gen.next());
  this.streak=0;this.maxStreak=0;this.cleared=0;this.totalDmg=0;this.bestVoicing=0;this.times=[];
  this.startedAt=performance.now();this.chordShownAt=this.startedAt;
  this.holdAt=0;this.cooldownUntil=0;this.manualHeld={};this.det.reset();
  this.missiles=[];this.particles=[];this.popups=[];this.rings=[];this.shards=[];this.beams=[];this.smoke=[];this.bursts=[];this.victorySeq=[];
  this.bossMaxHp=tier.hp;this.bossHp=tier.hp;this.bossGhostHp=tier.hp;
  this.bossFlash=0;this.bossRecoil=0;this.bossCharge=0;this.bossDead=false;this.shake=0;this.trauma=0;this.hitstop=0;this.reticle=0;this.edgeFlash=0;this.hpPop=0;this.chordBlast=0;this.chromaSplit=0;
  this.playerHp=100;this.playerMaxHp=100;this.playerFlash=0;this.bossXRatio=.5;this.bossMovePhase=0;this.warnedCharge=false;
  this.attackTimer=0;this.attackInterval=Math.max(6.2,10.5-(this.cfg.bossThreat==='frenzy'?2.2:0)+Math.max(0,(this.cfg.difficulty-2)*.7));
  this.qte=null;this.dodge=null;this.chordsSinceSpecial=0;this.dodgeCooldown=6.5;this.parryCooldown=7.5+Math.random()*6.5;this.bossAnim=null;this.parries=0;this.evades=0;
  this.$('exEndKicker').textContent='VICTORY';this.$('exEndKicker').style.color='var(--ok)';this.$('exWinOverlay').querySelector('.ex-win-card').classList.remove('is-defeat');
  this.phase=this.cfg.mode==='game'?'game':'normal';

  this.$('exSetupView').classList.add('hidden');
  this.$('exPlayView').classList.remove('hidden');
  this.$('exWinOverlay').classList.add('hidden');
  this.$('exGameWrap').classList.toggle('hidden',this.phase!=='game');
  this.$('exNormalWrap').classList.toggle('hidden',this.phase!=='normal');
  this.$('exClearKeysBtn').classList.toggle('hidden',this.phase!=='game');
  this.$('exHudTier').textContent='LVL '+tier.lvl+' · '+tier.name.toUpperCase();
  this.sfx.start();
  if(this.phase==='normal')this.renderNormal();
};

ExerciseController.prototype.advanceTarget=function(wasHit){
  if(wasHit){
    var now=performance.now();
    this.times.push(now-this.chordShownAt);
    this.chordShownAt=now;
    this.cleared++;this.streak++;if(this.streak>this.maxStreak)this.maxStreak=this.streak;
  }else{this.streak=0;}
  this.target=this.queue.shift();
  this.queue.push(this.gen.next());
  this.holdAt=0;this.manualHeld={};
  if(this.phase==='normal')this.renderNormal();
};

ExerciseController.prototype.renderNormal=function(){
  var $=this.$,s=this.getSettings(),t=this.target;
  if(!t)return;
  var f=E.formatChord(t,{vocabulary:'advanced',enharmonic:s.enharmonic});
  $('exNormRoot').textContent=f.root;$('exNormQual').textContent=f.quality;$('exNormSlash').textContent=f.slash;
  $('exNormNext').innerHTML=this.queue.slice(0,3).map(function(q){return'<span>'+E.formatChord(q,{vocabulary:'advanced',enharmonic:s.enharmonic}).full+'</span>';}).join('<span class="hist-sep">→</span>');
  $('exNormStats').textContent='CLEARED '+this.cleared+' · STREAK '+this.streak;
  document.querySelectorAll('#exNormDiagSeg button[data-d]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-d')===this.cfg.diagram);},this);
  var box=$('exNormDiagBox');
  if(this.cfg.diagram==='off'){box.innerHTML='';return;}
  if(this.cfg.diagram==='guitar'){
    var go=V.renderGuitarSVG(t,{tuning:s.guitarTuning,orientation:'horizontal',leftHanded:s.leftHanded,labelMode:s.diagramLabels,enharmonic:s.enharmonic});
    box.innerHTML='<div class="svg-mount guitar-mount is-horizontal">'+go.svg+'</div>';
  }else{
    var po=V.renderPianoSVG(t,{labelMode:s.diagramLabels,enharmonic:s.enharmonic,liveNotes:this.activeNotes});
    box.innerHTML='<div class="svg-mount piano-mount">'+po.svg+'</div>';
  }
};

ExerciseController.prototype.layoutKeys=function(w,h){
  // Crisp 3.5-octave battle keyboard (C2=36..C6=84 = 49 keys, wide playable targets!)
  var lo=36,hi=84,whites=[],i;
  for(i=lo;i<=hi;i++)if(!BLK[m12(i)])whites.push(i);
  var kbH=Math.max(66,Math.min(118,Math.round(h*.21))),kbY=h-kbH,wW=w/whites.length,bW=wW*.62,bH=kbH*.6,map={};
  for(i=0;i<whites.length;i++)map[whites[i]]={x:i*wW,w:wW,h:kbH,black:false};
  for(i=lo;i<=hi;i++){if(!BLK[m12(i)])continue;var pv=map[i-1];if(pv)map[i]={x:pv.x+pv.w-bW*.5,w:bW,h:bH,black:true};}
  return{lo:lo,hi:hi,whites:whites,kbY:kbY,kbH:kbH,wW:wW,bW:bW,bH:bH,map:map};
};

// Launch high-impact homing missile barrage from EVERY pressed note!
ExerciseController.prototype.fireBarrage=function(notes,w,h){
  var lay=this.layoutKeys(w,h),bx=w*.5,by=Math.max(106,lay.kbY*.34);
  var launchNotes=(notes&&notes.length)?notes.slice():V.buildPianoVoicing(this.target);
  launchNotes.sort(function(a,b){return a-b;});
  if(launchNotes.length>this.bestVoicing)this.bestVoicing=launchNotes.length;

  var count=launchNotes.length,tier=TIERS[this.cfg.difficulty-1];
  var isRich=(count>=5||this.target.intervals.length>=5||this.target.bass!==null);
  var comboMul=1+Math.min(.45,this.streak*.045);
  var extraBonus=Math.round(Math.sqrt(Math.max(0,count-3))*34);
  var chordBase=Math.round((105+extraBonus)*(isRich?1.12:1)*comboMul);
  var perMissile=Math.max(12,Math.round(chordBase/(count+(count>=3?.3:0))));
  var totalPlanned=0;

  // Immediate tactile confirmation sound + target chord flash blast
  this.sfx.chordLock(isRich,this.streak);
  this.lastChordLabel=E.formatChord(this.target,{vocabulary:'advanced',enharmonic:this.getSettings().enharmonic}).full;
  this.chordBlast=1;this.reticle=1;
  if(isRich)this.edgeFlash=Math.min(.85,.35+count*.06);

  for(var i=0;i<count;i++){
    var mn=launchNotes[i],isFinisher=(i===count-1&&count>=3);
    var vis=mn;while(vis<lay.lo)vis+=12;while(vis>lay.hi)vis-=12;
    var k=lay.map[vis]||{x:w*(.2+.6*(i/Math.max(1,count))),w:20};
    var sx=k.x+k.w*.5,sy=lay.kbY-4;
    var side=(i%2===0?-1:1),fan=Math.min(260,95+Math.abs(sx-bx)*.62)+Math.random()*90;
    var dmg=isFinisher?Math.round(perMissile*1.3):perMissile;
    totalPlanned+=dmg;

    // Vertical muzzle launch pillar shooting off the pressed key!
    this.beams.push({x:sx,y:sy,w:Math.max(6,k.w*(isFinisher?.95:.65)),h:lay.kbY*(isFinisher?.62:.4),life:1,color:isFinisher?'#fff3dc':(isRich?'#ffd08a':tier.accent)});
    this.rings.push({x:sx,y:sy,r:6,vr:130,life:.75,color:isRich?'#ffd08a':tier.accent,half:true});
    for(var ms0=0;ms0<(isFinisher?10:5);ms0++){
      var ma=-Math.PI/2+(Math.random()-.5)*1.2,mv=80+Math.random()*190;
      this.particles.push({x:sx,y:sy,vx:Math.cos(ma)*mv,vy:Math.sin(ma)*mv,sz:1.8+Math.random()*2,life:.45+Math.random()*.25,color:Math.random()<.45?'#fff':tier.accent,streak:true});
    }

    this.missiles.push({
      x:sx,y:sy,sx:sx,sy:sy,
      cx:sx+side*fan,cy:sy-(85+Math.random()*135),
      tx:bx+(Math.random()-.5)*(isFinisher?18:54),ty:by+(Math.random()-.5)*(isFinisher?14:38),
      t:-(i*(count>6?.038:.052)),dur:isFinisher?.46:(.39+Math.random()*.08),
      dmg:dmg,color:isFinisher?'#ffffff':(isRich?'#ffd08a':tier.accent),
      glowColor:isRich?'#ffd08a':tier.accent,
      crit:isRich||isFinisher,finisher:isFinisher,trail:[],note:mn
    });
    this.keyGlow[vis]=1;this.keyPress[vis]=1;
    this.sfx.launch(mn,i,count,isFinisher);
  }
  if(isRich)this.sfx.crit();
  this.popups.push({x:w*.5,y:lay.kbY-42,text:count+'× VOICING'+(isRich?' · RICH!':''),vy:-64,life:1.2,scale:1.35,color:isRich?'#ffd08a':'#ece7dd',sz:isRich?17:14});
  this.totalDmg+=totalPlanned;
  this.cooldownUntil=performance.now()+400;
  this.attackTimer=Math.max(0,this.attackTimer-this.attackInterval*.65);
  this.warnedCharge=false;
  this.chordsSinceSpecial++;
};

ExerciseController.prototype.getBossXY=function(w,h){
  var lay=this.layoutKeys(w,h);
  return{x:w*this.bossXRatio,y:Math.max(106,lay.kbY*.34)};
};
ExerciseController.prototype.startBossAttackAnim=function(kind,amt,label,w,h,side){
  if(this.bossDead||this.phase!=='game')return;
  this.bossAnim={kind:kind||'beam',t:0,windup:.36,strike:.26,dur:.88,amt:amt,label:label||'',dealt:false,side:side||null};
  this.sfx.bossWarn();
  this.trauma=Math.min(1,this.trauma+.16);
};
ExerciseController.prototype.damagePlayer=function(amt,label,w,h){
  if(this.bossDead||this.phase!=='game')return;
  this.playerHp=Math.max(0,this.playerHp-amt);
  this.playerFlash=1;this.trauma=Math.min(1.2,this.trauma+.55);
  this.sfx.bossAttack();
  this.popups.push({x:w*.5,y:h*.55,text:(label?label+' ':'')+'-'+amt+' SHIELD',vy:-58,life:1.15,scale:1.35,color:'#ff7b72',sz:20});
  if(this.playerHp<=0){
    this.bossDead=true;this.phase='lose';this.sfx.defeat();
    var tier=TIERS[this.cfg.difficulty-1];
    this.$('exEndKicker').textContent='SHIELD BROKEN';this.$('exEndKicker').style.color='var(--err)';
    this.$('exWinTitle').textContent='DEFEATED BY '+tier.boss;
    this.$('exWinStats').textContent='Boss left: '+Math.ceil(this.bossHp)+' HP · '+this.cleared+' chords cleared · '+this.parries+' parries · '+this.evades+' dodges';
    this.$('exWinNextBtn').classList.add('hidden');
    this.$('exWinOverlay').querySelector('.ex-win-card').classList.add('is-defeat');
    this.$('exWinOverlay').classList.remove('hidden');
  }
};
ExerciseController.prototype.spawnParryQTE=function(){
  var qLvl=Math.max(1,this.cfg.difficulty-(Math.random()<.5?1:2));
  var qGen=new ProgressionGen(qLvl,'diatonic');
  var ch=qGen.next();
  var enraged=(this.bossHp/this.bossMaxHp)<.35;
  var dur=enraged?1.8:(this.cfg.bossThreat==='frenzy'?2.2:2.6);
  this.qte={chord:ch,lvl:qLvl,time:0,dur:dur};
  this.sfx.parryOpen();
};
ExerciseController.prototype.tryDodgeSide=function(side){
  if(!this.dodge||this.dodge.resolved)return;
  if(side===this.dodge.safe){
    this.dodge.resolved=true;this.dodge.evaded=true;this.evades++;
    this.playerHp=Math.min(this.playerMaxHp,this.playerHp+5);
    this.sfx.evade();
    this.popups.push({x:(this.cv.clientWidth||800)*(side==='left'?.26:.74),y:(this.cv.clientHeight||480)*.58,text:'EVADED! +5',vy:-65,life:1.0,scale:1.25,color:'#58b878',sz:18});
  }
};
ExerciseController.prototype.resolveParry=function(success,w,h,notes){
  var q=this.qte;this.qte=null;if(!q)return;
  var bPos=this.getBossXY(w,h);
  if(success){
    this.parries++;this.streak++;if(this.streak>this.maxStreak)this.maxStreak=this.streak;
    this.playerHp=Math.min(this.playerMaxHp,this.playerHp+15);
    this.sfx.parrySuccess();
    this.hitstop=.085;this.trauma=.7;this.edgeFlash=.85;this.bossFlash=1.5;this.bossRecoil=20;
    var pDmg=Math.round((210+this.cfg.difficulty*42)*(1+Math.min(.45,this.streak*.045)));
    this.totalDmg+=pDmg;
    this.popups.push({x:bPos.x,y:bPos.y-42,text:'PARRY COUNTER!',vy:-68,life:1.25,scale:1.55,color:'#ffd08a',sz:24});
    this.beams.push({x:bPos.x,y:h-80,w:32,h:h-80-bPos.y,life:1,color:'#ffd08a'});
    this.onMissileImpact({tx:bPos.x,ty:bPos.y,dmg:pDmg,crit:true,finisher:true,color:'#ffffff',glowColor:'#ffd08a',note:notes&&notes[0]?notes[0]:72},w,h);
    this.attackTimer=0;this.warnedCharge=false;
  }else{
    this.streak=0;this.startBossAttackAnim('slam',24,'PARRY MISS',w,h);
  }
};
ExerciseController.prototype.onMissileImpact=function(m,w,h){
  var fin=Boolean(m.finisher);
  this.bossHp=Math.max(0,this.bossHp-m.dmg);
  this.bossFlash=fin?1.35:1;
  this.bossRecoil=Math.min(26,this.bossRecoil+(fin?15:9));
  this.trauma=Math.min(1.15,this.trauma+(fin?.48:(m.crit?.24:.16)));
  this.chromaSplit=Math.min(12,this.chromaSplit+(fin?10:(m.crit?5:2.5)));
  this.hpPop=1;
  this.hitstop=Math.max(this.hitstop,fin?.055:(m.crit?.024:.012));
  if(fin)this.edgeFlash=Math.min(1,this.edgeFlash+.55);
  this.sfx.hit(m.crit||fin,this.streak,m.note);
  if(fin)this.sfx.finisherSlam();

  // Dual shockwave rings + radial starburst flash
  this.rings.push({x:m.tx,y:m.ty,r:8,vr:fin?360:240,life:1,color:'#ffffff',lw:fin?4:2.5});
  this.rings.push({x:m.tx,y:m.ty,r:14,vr:fin?240:160,life:.9,color:m.glowColor||m.color,lw:2.2});
  this.bursts.push({x:m.tx,y:m.ty,sz:fin?95:(m.crit?62:40),life:1,color:m.glowColor||m.color,rot:Math.random()*Math.PI});
  this.popups.push({x:m.tx+(Math.random()-.5)*64,y:m.ty-16+(Math.random()-.5)*22,text:(fin?'CRIT ':'')+'-'+m.dmg,vy:fin?-104:-84,life:fin?1.2:.95,scale:fin?1.6:(m.crit?1.35:1.15),color:fin?'#fff3dc':(m.crit?'#ffd08a':'#ffffff'),sz:fin?28:(m.crit?22:17)});

  // High-velocity incandescent spark streaks
  var sc=fin?28:(m.crit?18:11);
  for(var i=0;i<sc;i++){
    var ang=Math.random()*Math.PI*2,spd=(fin?140:95)+Math.random()*(fin?340:250);
    this.particles.push({x:m.tx,y:m.ty,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,sz:(fin?2.8:2)+Math.random()*2.4,life:.55+Math.random()*.45,color:Math.random()<.45?'#fff':(m.glowColor||m.color),streak:true});
  }
  // Rising dark-amber smoke embers
  for(var sm=0;sm<(fin?7:3);sm++){
    this.smoke.push({x:m.tx+(Math.random()-.5)*34,y:m.ty+(Math.random()-.5)*20,vx:(Math.random()-.5)*36,vy:-(28+Math.random()*46),r:10+Math.random()*14,life:.9+Math.random()*.5,color:m.glowColor||m.color});
  }
  if(this.bossHp<=0&&!this.bossDead){
    this.triggerVictory(w,h);
  }
};

ExerciseController.prototype.triggerVictory=function(w,h){
  var s=this,bp=this.getBossXY(w,h),bx=bp.x,by=bp.y,tier=TIERS[this.cfg.difficulty-1];
  this.bossDead=true;this.phase='win';this.bossAnim=null;this.qte=null;this.dodge=null;this.trauma=1.3;this.edgeFlash=1;this.hitstop=.09;
  this.sfx.victory();
  // Staggered multi-stage secondary boss explosions
  var offsets=[[-38,-24,0],[42,-16,130],[-20,30,260],[28,28,390],[0,0,520]];
  offsets.forEach(function(off,idx){
    setTimeout(function(){
      var ex=bx+off[0],ey=by+off[1],big=(idx===offsets.length-1);
      if(idx<offsets.length-1)s.sfx.boom(big?1.2:.65);
      s.trauma=Math.min(1.3,s.trauma+(big?.9:.38));
      s.edgeFlash=Math.min(1,s.edgeFlash+(big?.85:.32));
      s.rings.push({x:ex,y:ey,r:10,vr:big?520:260,life:1,color:big?'#fff':tier.accent,lw:big?5:3});
      s.bursts.push({x:ex,y:ey,sz:big?180:72,life:1,color:big?'#ffd08a':tier.accent,rot:Math.random()*Math.PI});
      for(var i=0;i<(big?46:16);i++){
        var ang=Math.random()*Math.PI*2,spd=90+Math.random()*(big?440:260);
        s.particles.push({x:ex,y:ey,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,sz:2.2+Math.random()*3,life:.9+Math.random()*.6,color:Math.random()<.45?'#fff':tier.accent,streak:true});
      }
      if(big){
        for(var k=0;k<84;k++){
          var a2=Math.random()*Math.PI*2,sp2=80+Math.random()*440;
          s.shards.push({x:bx,y:by,vx:Math.cos(a2)*sp2,vy:Math.sin(a2)*sp2-110,rot:Math.random()*6,vr:(Math.random()-.5)*12,sz:5+Math.random()*13,life:2.1,color:Math.random()<.35?'#ece7dd':tier.accent});
        }
      }
    },off[2]);
  });
  var avg=this.times.length?(this.times.reduce(function(a,b){return a+b;},0)/this.times.length/1000).toFixed(2):'—';
  var secs=((performance.now()-this.startedAt)/1000).toFixed(1);
  this.$('exEndKicker').textContent='VICTORY';this.$('exEndKicker').style.color='var(--ok)';this.$('exWinOverlay').querySelector('.ex-win-card').classList.remove('is-defeat');
  this.$('exWinTitle').textContent=tier.boss+' DEFEATED';
  this.$('exWinStats').textContent='LVL '+tier.lvl+' · '+this.cfg.bossThreat.toUpperCase()+' · '+this.cleared+' chords · '+this.totalDmg+' dmg · '+this.parries+' parries · '+this.evades+' dodges · Avg '+avg+'s · '+secs+'s';
  this.$('exWinNextBtn').classList.toggle('hidden',this.cfg.difficulty>=7);
  setTimeout(function(){document.getElementById('exWinOverlay').classList.remove('hidden');},1150);
};

// Procedural industrial-hardware boss renderer (unique geometry per tier!)
ExerciseController.prototype.drawBoss=function(c,cx,cy,lvl,hpRatio,t){
  var tier=TIERS[lvl-1],bob=Math.sin(t*2.1)*7-this.bossRecoil,flash=this.bossFlash>.12;
  var col=flash?'#ffffff':tier.accent,shell=flash?'#ece7dd':'#1f1e1b',edge=flash?'#fff':'#4a463d';
  var sz=48+lvl*4;
  c.save();c.translate(cx,cy+bob);

  // Subtle ambient energy halo behind boss
  var gr=c.createRadialGradient(0,0,sz*.3,0,0,sz*1.9);
  gr.addColorStop(0,'rgba(232,122,43,'+(hpRatio*.18+.06)+')');gr.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=gr;c.beginPath();c.arc(0,0,sz*1.9,0,Math.PI*2);c.fill();

  // Rotating outer armor rings (scales with difficulty!)
  c.save();c.rotate(t*(.35+lvl*.08));
  c.strokeStyle=col;c.lineWidth=1.5;c.globalAlpha=.45;
  var segs=lvl+2;
  for(var i=0;i<segs;i++){var a=(i/segs)*Math.PI*2;c.beginPath();c.arc(0,0,sz*1.18,a,a+Math.PI/segs*.9);c.stroke();}
  c.restore();

  if(lvl>=5){
    c.save();c.rotate(-t*.55);c.strokeStyle=edge;c.lineWidth=2;
    c.strokeRect(-sz*.92,-sz*.92,sz*1.84,sz*1.84);c.restore();
  }

  // Boss core chassis
  c.fillStyle=shell;c.strokeStyle=edge;c.lineWidth=2;
  var sides=(lvl===1?4:(lvl===2?3:(lvl===3?8:(lvl===4?6:(lvl===5?5:8)))));
  c.beginPath();
  for(var s=0;s<sides;s++){
    var ang=(s/sides)*Math.PI*2-Math.PI/2+Math.sin(t*.7)*.05;
    var r=sz*(s%2===0?1:.88);
    if(s===0)c.moveTo(Math.cos(ang)*r,Math.sin(ang)*r);
    else c.lineTo(Math.cos(ang)*r,Math.sin(ang)*r);
  }
  c.closePath();c.fill();c.stroke();

  // Crown spikes for Master boss
  if(lvl===7){
    c.fillStyle=col;
    c.beginPath();c.moveTo(-28,-sz*.78);c.lineTo(-22,-sz*1.28);c.lineTo(-8,-sz*.96);c.lineTo(0,-sz*1.42);c.lineTo(8,-sz*.96);c.lineTo(22,-sz*1.28);c.lineTo(28,-sz*.78);c.closePath();c.fill();
  }

  // Core glowing eye / harmonic VU ring
  c.strokeStyle=col;c.lineWidth=3;
  c.beginPath();c.arc(0,0,sz*.42,0,Math.PI*2);c.stroke();
  c.fillStyle=col;
  var pulse=1+Math.sin(t*5)*.08;
  c.beginPath();c.arc(0,0,sz*.18*pulse,0,Math.PI*2);c.fill();
  c.fillStyle='#fff';c.globalAlpha=.8;
  c.beginPath();c.arc(-sz*.04,-sz*.04,sz*.06,0,Math.PI*2);c.fill();

  // Damage cracks as HP drops below 60%
  if(hpRatio<.6&&!flash){
    c.strokeStyle=tier.accent;c.lineWidth=1.5;c.globalAlpha=.85;
    c.beginPath();c.moveTo(-sz*.5,-sz*.3);c.lineTo(-sz*.1,-sz*.05);c.lineTo(sz*.35,sz*.35);c.stroke();
    if(hpRatio<.3){c.beginPath();c.moveTo(sz*.48,-sz*.28);c.lineTo(0,sz*.1);c.lineTo(-sz*.32,sz*.46);c.stroke();}
  }
  c.restore();
};

ExerciseController.prototype.tick=function(now,detectedChord,rawNotes){
  if(!this.active||this.phase==='setup')return;
  var dt=Math.min(.05,Math.max(.004,(now-this.lastFrame)/1000));this.lastFrame=now;
  var s=this.getSettings();

  // Merge physical MIDI notes + clickable canvas keys
  var combined=rawNotes.slice(),mk=Object.keys(this.manualHeld);
  for(var i=0;i<mk.length;i++)if(combined.indexOf(Number(mk[i]))===-1)combined.push(Number(mk[i]));
  this.activeNotes=combined;

  // Detect chord cleanly from combined notes if manual keys clicked
  var live=detectedChord;
  if(mk.length>0){
    var rc=new Float32Array(12),lo=128;
    for(var a=0;a<combined.length;a++){rc[m12(combined[a])]=1;if(combined[a]<lo)lo=combined[a];}
    live=this.det.detect(rc,{exactPc:lo<128?m12(lo):null},{melodyFilter:s.melodyFilter,allowRootless:s.allowRootless,vocabulary:'advanced',transpose:s.transpose},now);
  }
  this.liveChord=live;

  // Check chord match (Parry QTE intercepts first when active!)
  if((this.phase==='normal'||this.phase==='game')&&now>=this.cooldownUntil&&!this.bossDead){
    var pcs=combined.map(function(n){return m12(n+s.transpose);});
    var checkTgt=(this.phase==='game'&&this.qte)?this.qte.chord:this.target;
    if(checkTgt){
      var evalRes=E.evaluateMatch(checkTgt,live,pcs,{matchMode:s.matchMode,ignoreSlash:s.ignoreSlash});
      if(evalRes.matched){
        if(!this.holdAt)this.holdAt=now;
        var need=this.qte?55:Math.min(180,Number(s.holdMs||90));
        if(now-this.holdAt>=need){
          if(this.phase==='game'){
            var gw=this.cv.clientWidth||800,gh=this.cv.clientHeight||480;
            if(this.qte){this.resolveParry(true,gw,gh,combined);this.holdAt=0;this.manualHeld={};}
            else{this.fireBarrage(combined,gw,gh);this.advanceTarget(true);}
          }else{
            this.sfx.crit();
            this.advanceTarget(true);
          }
        }
      }else this.holdAt=0;
    }
  }

  if(this.phase==='normal'){
    var nKey=live?live.key:'';
    if(nKey!==this.lastKey){this.lastKey=nKey;this.$('exNormLive').textContent=live?E.formatChord(live,{vocabulary:'advanced',enharmonic:s.enharmonic}).full:'—';this.renderNormal();}
    var pct=this.holdAt?Math.min(100,((now-this.holdAt)/Math.min(180,Number(s.holdMs||90)))*100):0;
    this.$('exNormHoldFill').style.width=pct+'%';
    return;
  }

  // --- Game Mode Canvas Rendering ---
  if(!this.ctx)return;
  var dpr=Math.min(2,window.devicePixelRatio||1),w=this.cv.clientWidth||800,h=this.cv.clientHeight||480;
  if(this.cv.width!==Math.round(w*dpr)||this.cv.height!==Math.round(h*dpr)){this.cv.width=Math.round(w*dpr);this.cv.height=Math.round(h*dpr);}
  var c=this.ctx;c.setTransform(dpr,0,0,dpr,0,0);

  if(this.hitstop>0){this.hitstop-=dt;dt*=.14;}
  this.bossFlash=Math.max(0,this.bossFlash-dt*5.8);
  this.bossRecoil=Math.max(0,this.bossRecoil-dt*52);
  this.trauma=Math.max(0,this.trauma-dt*2.4);
  this.chromaSplit=Math.max(0,this.chromaSplit-dt*36);
  this.edgeFlash=Math.max(0,this.edgeFlash-dt*2.6);
  this.hpPop=Math.max(0,this.hpPop-dt*5.2);
  this.chordBlast=Math.max(0,this.chordBlast-dt*3.4);
  this.reticle=this.missiles.length?Math.min(1,this.reticle+dt*7):Math.max(0,this.reticle-dt*3.2);
  this.bossGhostHp+=(this.bossHp-this.bossGhostHp)*Math.min(1,dt*3.2);

  // Trauma-squared screen shake feels snappy and physically weighty
  var mag=this.trauma*this.trauma*22;
  var sx=mag?(Math.random()-.5)*mag*2:0,sy=mag?(Math.random()-.5)*mag*2:0;
  c.save();c.translate(sx,sy);

  // Arena backdrop
  var tier=TIERS[this.cfg.difficulty-1],lay=this.layoutKeys(w,h),threat=this.cfg.bossThreat||'static';
  var enraged=(this.bossHp/this.bossMaxHp)<.35;
  this.playerFlash=Math.max(0,this.playerFlash-dt*3.8);
  if(!this.bossDead&&this.phase==='game'&&threat!=='static'){
    var spdMul=enraged?1.42:1;
    if(threat==='frenzy'){
      this.bossMovePhase+=dt*(enraged?1.75:1.05);
      this.bossXRatio=.5+Math.sin(this.bossMovePhase)*.28;
    }else this.bossXRatio+=(.5-this.bossXRatio)*Math.min(1,dt*4);
    if(this.bossAnim){
      this.bossAnim.t+=dt;
      if(!this.bossAnim.dealt&&this.bossAnim.t>=this.bossAnim.windup){
        this.bossAnim.dealt=true;
        var aPos=this.getBossXY(w,h),hitX=this.bossAnim.kind==='wave'?w*(this.bossAnim.side==='left'?.25:.75):aPos.x;
        this.damagePlayer(this.bossAnim.amt,this.bossAnim.label,w,h);
        this.rings.push({x:hitX,y:lay.kbY,r:16,vr:380,life:.95,color:'#ff7b72',lw:4,half:true});
        for(var aw=0;aw<22;aw++){
          var awa=-Math.PI/2+(Math.random()-.5)*1.8,awv=110+Math.random()*300;
          this.particles.push({x:hitX+(Math.random()-.5)*60,y:lay.kbY-4,vx:Math.cos(awa)*awv,vy:Math.sin(awa)*awv,sz:2.4+Math.random()*2.6,life:.6+Math.random()*.4,color:Math.random()<.35?'#fff':'#d15347',streak:true});
        }
      }
      if(this.bossAnim.t>=this.bossAnim.dur)this.bossAnim=null;
    }else if(this.qte){
      this.qte.time+=dt;
      if(this.qte.time>=this.qte.dur)this.resolveParry(false,w,h,[]);
    }else{
      // 1. Slow-chord timeout attack ALWAYS exists (with full boss attack animation!)
      this.attackTimer+=dt*spdMul;
      var ratio=this.attackTimer/this.attackInterval;
      if(ratio>.72&&!this.warnedCharge){this.warnedCharge=true;this.sfx.bossWarn();}
      if(this.attackTimer>=this.attackInterval){
        this.attackTimer=0;this.warnedCharge=false;
        this.startBossAttackAnim('beam',threat==='frenzy'?18:14,'SLOW',w,h);
      }
      // 2. Random Parry QTE (unpredictable, infrequent, but guaranteed to happen!)
      if((threat==='parry'||threat==='frenzy')&&!this.dodge&&!this.bossAnim){
        this.parryCooldown-=dt*spdMul;
        if(this.parryCooldown<=0&&Math.random()<dt*(enraged?.32:.2)){
          this.spawnParryQTE();
          this.parryCooldown=(enraged?7:10)+Math.random()*(enraged?6:10);
          // Pause timeout pressure slightly while Parry QTE is active
          this.attackTimer=Math.max(0,this.attackTimer-this.attackInterval*.35);
          this.warnedCharge=false;
        }
      }
      // 3. Dodge hazard wave (Frenzy mode!)
      if(threat==='frenzy'&&!this.qte&&!this.bossAnim){
        if(this.dodge){
          this.dodge.t+=dt;
          if(!this.dodge.resolved&&combined.length){
            var lastN=combined[combined.length-1],midN=(lay.lo+lay.hi)*.5;
            this.tryDodgeSide(lastN<midN?'left':'right');
          }
          if(this.dodge.t>=this.dodge.dur){
            if(!this.dodge.evaded)this.startBossAttackAnim('wave',18,'HIT BY WAVE',w,h,this.dodge.safe==='right'?'left':'right');
            this.dodge=null;this.dodgeCooldown=enraged?6:8.8;
          }
        }else{
          this.dodgeCooldown-=dt;
          if(this.dodgeCooldown<=0){
            var safe=(Math.random()<.5?'left':'right');
            this.dodge={safe:safe,t:0,dur:enraged?1.55:1.95,resolved:false,evaded:false};
            this.sfx.bossWarn();
          }
        }
      }
    }
  }else this.bossXRatio=.5;
  var bossX=w*this.bossXRatio,bossY=Math.max(106,lay.kbY*.34);
  var animOffY=0,animScale=1;
  if(this.bossAnim){
    var bt=this.bossAnim.t,bwu=this.bossAnim.windup,bst=this.bossAnim.strike;
    if(bt<bwu){var wp=bt/bwu;animOffY=-Math.sin(wp*Math.PI*.5)*26;animScale=1+wp*.14;}
    else if(bt<bwu+bst){var sp=(bt-bwu)/bst;animOffY=-26+Math.sin(sp*Math.PI)*78;animScale=1.14-sp*.12;}
    else{var rp=(bt-bwu-bst)/Math.max(.05,this.bossAnim.dur-bwu-bst);animOffY=(1-rp)*8;animScale=1;}
  }
  bossY+=animOffY;
  var bg=c.createLinearGradient(0,0,0,lay.kbY);bg.addColorStop(0,'#0b0a08');bg.addColorStop(1,'#181511');
  c.fillStyle=bg;c.fillRect(-30,-30,w+60,h+60);
  // Subtle perspective studio grid
  c.strokeStyle='rgba(255,255,255,0.036)';c.lineWidth=1;
  for(var gx=0;gx<w;gx+=48){c.beginPath();c.moveTo(gx,0);c.lineTo(gx,lay.kbY);c.stroke();}
  for(var gy=0;gy<lay.kbY;gy+=48){c.beginPath();c.moveTo(0,gy);c.lineTo(w,gy);c.stroke();}

  // Boss HP Bar with punch pop & flash
  var bw=Math.min(540,w-48),bx=(w-bw)*.5,by=22-this.hpPop*2.5,hpR=this.bossHp/this.bossMaxHp,ghR=this.bossGhostHp/this.bossMaxHp;
  c.fillStyle='#ece7dd';c.font='600 11px "IBM Plex Mono",monospace';c.textAlign='left';c.fillText(tier.boss+'  ·  LVL '+tier.lvl,bx,by-6);
  c.textAlign='right';c.fillStyle=this.hpPop>.25?'#ffffff':tier.accent;c.fillText(Math.ceil(this.bossHp)+' / '+this.bossMaxHp+' HP',bx+bw,by-6);
  c.fillStyle='#100f0d';c.fillRect(bx,by,bw,13);
  c.fillStyle='rgba(255,235,205,0.58)';c.fillRect(bx,by,bw*ghR,13);
  c.fillStyle=this.hpPop>.45?'#fff3dc':tier.accent;c.fillRect(bx,by,bw*hpR,13);
  c.strokeStyle=this.hpPop>.25?'#ffffff':'#3a3730';c.lineWidth=1;c.strokeRect(bx,by,bw,13);

  // Rising smoke embers behind boss
  for(var smi=this.smoke.length-1;smi>=0;smi--){
    var smk=this.smoke[smi];smk.life-=dt;smk.x+=smk.vx*dt;smk.y+=smk.vy*dt;smk.r+=dt*12;
    if(smk.life<=0){this.smoke.splice(smi,1);continue;}
    c.save();c.globalAlpha=Math.min(.24,smk.life*.22);c.fillStyle=smk.color;c.beginPath();c.arc(smk.x,smk.y,smk.r,0,Math.PI*2);c.fill();c.restore();
  }

  // Vertical key muzzle launch beams
  c.save();c.globalCompositeOperation='lighter';
  for(var bi=this.beams.length-1;bi>=0;bi--){
    var bm0=this.beams[bi];bm0.life-=dt*4.5;
    if(bm0.life<=0){this.beams.splice(bi,1);continue;}
    var bgr=c.createLinearGradient(0,bm0.y,0,bm0.y-bm0.h);
    bgr.addColorStop(0,bm0.color);bgr.addColorStop(1,'rgba(0,0,0,0)');
    c.globalAlpha=bm0.life*.75;c.fillStyle=bgr;
    var curW=bm0.w*(.4+bm0.life*.6);
    c.fillRect(bm0.x-curW*.5,bm0.y-bm0.h,curW,bm0.h);
  }
  c.restore();

  if(threat!=='static'&&!this.bossDead){
    var pRatio=this.playerHp/this.playerMaxHp,pCol=pRatio>.5?'#58b878':(pRatio>.25?'#d8a23c':'#d15347');
    c.fillStyle='#100f0d';c.fillRect(bx,by+18,bw*.48,6);
    c.fillStyle=this.playerFlash>.2?'#ff8a80':pCol;c.fillRect(bx,by+18,(bw*.48)*pRatio,6);
    c.font='600 9.5px "IBM Plex Mono",monospace';c.textAlign='left';c.fillStyle=pCol;
    c.fillText('SHIELD '+Math.ceil(this.playerHp)+'/'+this.playerMaxHp+(enraged?' · BOSS ENRAGED':''),bx,by+34);
  }
  if(this.dodge&&!this.bossDead){
    var dPct=Math.min(1,this.dodge.t/this.dodge.dur),dangerLeft=(this.dodge.safe==='right');
    var dx=dangerLeft?0:w*.5;
    c.save();c.fillStyle=this.dodge.evaded?'rgba(88,184,120,.14)':('rgba(209,83,71,'+(.12+dPct*.24)+')');
    c.fillRect(dx,0,w*.5,lay.kbY);
    c.strokeStyle=this.dodge.evaded?'#58b878':'#d15347';c.lineWidth=3;
    c.strokeRect(dx+2,2,w*.5-4,lay.kbY-4);
    c.textAlign='center';c.font='700 18px "Space Grotesk",sans-serif';
    c.fillStyle=this.dodge.evaded?'#58b878':'#ff9b92';
    c.fillText(this.dodge.evaded?'SAFE ZONE!':(dangerLeft?'DODGE RIGHT →':'← DODGE LEFT'),w*(dangerLeft?.75:.25),lay.kbY*.58);
    c.restore();
  }
  if(!this.bossDead){
    if(threat!=='static'&&!this.qte&&this.attackTimer>0){
      var cr=64+this.cfg.difficulty*4,cPct=Math.min(1,this.attackTimer/this.attackInterval);
      c.save();c.strokeStyle=cPct>.72?'#d15347':'rgba(232,122,43,.6)';c.lineWidth=cPct>.72?4:2.5;
      c.beginPath();c.arc(bossX,bossY,cr,-Math.PI/2,-Math.PI/2+cPct*Math.PI*2);c.stroke();c.restore();
    }
    if(this.chromaSplit>.4){
      c.save();c.globalAlpha=.28;c.translate(-this.chromaSplit,0);this.drawBoss(c,bossX,bossY,this.cfg.difficulty,hpR,now/1000);c.restore();
      c.save();c.globalAlpha=.22;c.translate(this.chromaSplit,0);this.drawBoss(c,bossX,bossY,this.cfg.difficulty,hpR,now/1000);c.restore();
    }
    c.save();c.translate(bossX,bossY);c.scale(animScale,animScale);this.drawBoss(c,0,0,this.cfg.difficulty,hpR,now/1000);c.restore();
    if(this.bossAnim){
      var ab=this.bossAnim,abT=ab.t,abW=ab.windup,abS=ab.strike;
      if(abT<abW){
        var wPct=abT/abW,orbR=14+wPct*34;
        c.save();c.globalCompositeOperation='lighter';
        var ogr=c.createRadialGradient(bossX,bossY+18,2,bossX,bossY+18,orbR*2);
        ogr.addColorStop(0,'#ffffff');ogr.addColorStop(.38,'#ff7b72');ogr.addColorStop(1,'rgba(209,83,71,0)');
        c.fillStyle=ogr;c.beginPath();c.arc(bossX,bossY+18,orbR*2,0,Math.PI*2);c.fill();
        c.strokeStyle='#ff9b92';c.lineWidth=2.2;c.beginPath();c.arc(bossX,bossY+18,orbR+(1-wPct)*26,0,Math.PI*2);c.stroke();
        c.restore();
      }else if(abT<abW+abS+.16){
        var fade=abT<abW+abS?1:Math.max(0,1-(abT-abW-abS)/.16);
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=fade;
        if(ab.kind==='wave'){
          var wx=ab.side==='left'?0:w*.5;
          var wg=c.createLinearGradient(0,0,0,lay.kbY);wg.addColorStop(0,'rgba(255,110,96,.85)');wg.addColorStop(1,'rgba(255,255,255,.95)');
          c.fillStyle=wg;c.fillRect(wx,0,w*.5,lay.kbY);
        }else{
          var beamW=(ab.kind==='slam'?96:64)*fade+16;
          var bmg=c.createLinearGradient(bossX-beamW,0,bossX+beamW,0);
          bmg.addColorStop(0,'rgba(209,83,71,0)');bmg.addColorStop(.28,'rgba(209,83,71,.9)');bmg.addColorStop(.5,'rgba(255,244,230,1)');bmg.addColorStop(.72,'rgba(209,83,71,.9)');bmg.addColorStop(1,'rgba(209,83,71,0)');
          c.fillStyle=bmg;c.fillRect(bossX-beamW,bossY,beamW*2,lay.kbY-bossY);
          // Horizontal splash flare along the keyboard strike line
          var flg=c.createLinearGradient(0,lay.kbY-16,0,lay.kbY+6);flg.addColorStop(0,'rgba(209,83,71,0)');flg.addColorStop(1,'rgba(255,120,104,.85)');
          c.fillStyle=flg;c.fillRect(0,lay.kbY-16,w,22);
        }
        c.restore();
      }
    }
    if(this.reticle>.04){
      var rr=58+this.cfg.difficulty*4+(1-this.reticle)*28;
      c.save();c.translate(bossX,bossY);c.rotate(now*.004);c.globalAlpha=this.reticle*.78;c.strokeStyle='#ffd08a';c.lineWidth=1.8;
      for(var q=0;q<4;q++){var qa=q*Math.PI*.5;c.beginPath();c.arc(0,0,rr,qa-.28,qa+.28);c.stroke();}
      c.restore();
    }
    if(this.qte){
      var qp=Math.max(0,1-this.qte.time/this.qte.dur);
      c.save();c.strokeStyle='#ffd08a';c.lineWidth=4;c.beginPath();c.arc(bossX,bossY,52+qp*88,0,Math.PI*2);c.stroke();
      c.strokeStyle='#d15347';c.lineWidth=2;c.setLineDash([6,5]);c.beginPath();c.arc(bossX,bossY,54,0,Math.PI*2);c.stroke();c.restore();
    }
  }

  // Target Chord Display + Chord Blast flare ghost
  if(this.chordBlast>.04&&this.lastChordLabel){
    c.save();c.textAlign='center';var cty=Math.min(lay.kbY-42,Math.max(200,lay.kbY*.72));
    c.globalAlpha=this.chordBlast*.75;c.translate(w*.5,cty-(1-this.chordBlast)*34);c.scale(1+(1-this.chordBlast)*.32,1+(1-this.chordBlast)*.32);
    c.font='700 '+Math.round(Math.min(72,Math.max(42,w*.09)))+'px "Space Grotesk",sans-serif';
    c.fillStyle='#ffd08a';c.fillText(this.lastChordLabel,0,0);c.restore();
  }
  if(this.qte&&!this.bossDead){
    var qf=E.formatChord(this.qte.chord,{vocabulary:'advanced',enharmonic:s.enharmonic});
    var qty=Math.min(lay.kbY-42,Math.max(200,lay.kbY*.72));
    c.textAlign='center';c.font='600 12px "IBM Plex Mono",monospace';c.fillStyle='#ffd08a';c.fillText('PARRY QTE · LVL '+this.qte.lvl+' CHORD · '+Math.max(0,this.qte.dur-this.qte.time).toFixed(1)+'S',w*.5,qty-54);
    c.font='700 '+Math.round(Math.min(76,Math.max(44,w*.095)))+'px "Space Grotesk",sans-serif';
    c.fillStyle='#ffd08a';c.shadowColor='rgba(232,122,43,0.9)';c.shadowBlur=24;c.fillText(qf.full,w*.5,qty);c.shadowBlur=0;
    c.font='500 11.5px "IBM Plex Mono",monospace';c.fillStyle='#ece7dd';c.fillText('PLAY TO PARRY & COUNTER 2.5×!',w*.5,qty+22);
  }else if(this.target&&!this.bossDead){
    var tf=E.formatChord(this.target,{vocabulary:'advanced',enharmonic:s.enharmonic});
    var ty=Math.min(lay.kbY-42,Math.max(200,lay.kbY*.72));
    c.textAlign='center';c.font='700 '+Math.round(Math.min(72,Math.max(42,w*.09)))+'px "Space Grotesk",sans-serif';
    c.fillStyle='#ece7dd';c.shadowColor='rgba(0,0,0,0.8)';c.shadowBlur=18;
    c.fillText(tf.full,w*.5,ty);c.shadowBlur=0;
    c.font='500 11.5px "IBM Plex Mono",monospace';c.fillStyle='#9e988c';
    var nextStr=this.queue[0]?('NEXT → '+E.formatChord(this.queue[0],{vocabulary:'advanced',enharmonic:s.enharmonic}).full):'';
    var liveStr=live?('PLAYING: '+E.formatChord(live,{vocabulary:'advanced',enharmonic:s.enharmonic}).full):'PLAY CHORD TO FIRE';
    c.fillText(liveStr+(nextStr?('   ·   '+nextStr):''),w*.5,ty+22);
    if(this.streak>=2){c.fillStyle=tier.accent;c.font='600 12px "IBM Plex Mono",monospace';c.fillText('COMBO ×'+this.streak,w*.5,by+30);}
  }

  // Update & draw tapered incandescent Bezier homing missiles (accelerated whip easing!)
  for(var mi=this.missiles.length-1;mi>=0;mi--){
    var ms=this.missiles[mi];ms.t+=dt/ms.dur;
    if(ms.t<0)continue;
    if(ms.t>=1){this.onMissileImpact(ms,w,h);this.missiles.splice(mi,1);continue;}
    var et=ms.t*ms.t*(3-2*ms.t)*.35+(ms.t*ms.t*ms.t)*.65; // snaps hard into boss!
    var u=1-et,tt=et*et;
    ms.tx+=(bossX-ms.tx)*Math.min(1,dt*8);ms.ty=bossY;
    ms.x=u*u*ms.sx+2*u*et*ms.cx+tt*ms.tx;
    ms.y=u*u*ms.sy+2*u*et*ms.cy+tt*ms.ty;
    ms.trail.push({x:ms.x,y:ms.y});if(ms.trail.length>(ms.finisher?20:15))ms.trail.shift();
    if(this.particles.length<380&&Math.random()<(ms.finisher?.85:.45)){
      this.particles.push({x:ms.x,y:ms.y,vx:(Math.random()-.5)*45,vy:(Math.random()-.5)*45,sz:ms.finisher?2.2:1.4,life:.32,color:ms.glowColor||ms.color,streak:false});
    }
    c.save();c.globalCompositeOperation='lighter';
    if(ms.trail.length>1){
      for(var tr=1;tr<ms.trail.length;tr++){
        var ftr=tr/ms.trail.length;
        c.strokeStyle=tr===ms.trail.length-1?'#fff':(ms.glowColor||ms.color);
        c.globalAlpha=ftr*(ms.finisher?.95:.85);
        c.lineWidth=(ms.finisher?8.5:(ms.crit?5.8:4.2))*ftr;
        c.lineCap='round';
        c.beginPath();c.moveTo(ms.trail[tr-1].x,ms.trail[tr-1].y);c.lineTo(ms.trail[tr].x,ms.trail[tr].y);c.stroke();
      }
    }
    c.globalAlpha=1;c.fillStyle=ms.glowColor||ms.color;
    c.beginPath();c.arc(ms.x,ms.y,ms.finisher?12:(ms.crit?8.5:6),0,Math.PI*2);c.fill();
    c.fillStyle='#ffffff';c.beginPath();c.arc(ms.x,ms.y,ms.finisher?6.2:(ms.crit?4.8:3.6),0,Math.PI*2);c.fill();
    c.restore();
  }

  // Radial impact starburst rays
  c.save();c.globalCompositeOperation='lighter';
  for(var bui=this.bursts.length-1;bui>=0;bui--){
    var bu=this.bursts[bui];bu.life-=dt*5.5;
    if(bu.life<=0){this.bursts.splice(bui,1);continue;}
    c.save();c.translate(bu.x,bu.y);c.rotate(bu.rot);c.globalAlpha=bu.life*.85;c.strokeStyle='#ffffff';c.lineWidth=2.5;
    var rays=8,rsz=bu.sz*(1.15-bu.life*.35);
    for(var rk=0;rk<rays;rk++){
      var ra=(rk/rays)*Math.PI*2,rl=rk%2===0?rsz:rsz*.58;
      c.beginPath();c.moveTo(Math.cos(ra)*8,Math.sin(ra)*8);c.lineTo(Math.cos(ra)*rl,Math.sin(ra)*rl);c.stroke();
    }
    c.fillStyle=bu.color;c.globalAlpha=bu.life*.55;c.beginPath();c.arc(0,0,bu.sz*.38,0,Math.PI*2);c.fill();
    c.restore();
  }
  c.restore();

  // Impact rings, velocity-oriented spark streaks, shards & elastic damage popups
  for(var ri=this.rings.length-1;ri>=0;ri--){
    var rg=this.rings[ri];rg.r+=rg.vr*dt;rg.life-=dt*2.4;
    if(rg.life<=0){this.rings.splice(ri,1);continue;}
    c.save();c.globalAlpha=rg.life;c.strokeStyle=rg.color;c.lineWidth=rg.lw||2.5;c.beginPath();
    if(rg.half)c.arc(rg.x,rg.y,rg.r,Math.PI,0);else c.arc(rg.x,rg.y,rg.r,0,Math.PI*2);
    c.stroke();c.restore();
  }
  c.save();c.globalCompositeOperation='lighter';
  for(var pi=this.particles.length-1;pi>=0;pi--){
    var pt=this.particles[pi];pt.life-=dt*1.8;pt.x+=pt.vx*dt;pt.y+=pt.vy*dt;pt.vy+=185*dt;
    if(pt.life<=0){this.particles.splice(pi,1);continue;}
    c.globalAlpha=Math.max(0,pt.life);
    if(pt.streak){
      c.strokeStyle=pt.color;c.lineWidth=pt.sz*.85;c.lineCap='round';
      c.beginPath();c.moveTo(pt.x,pt.y);c.lineTo(pt.x-pt.vx*.036,pt.y-pt.vy*.036);c.stroke();
    }else{
      c.fillStyle=pt.color;c.beginPath();c.arc(pt.x,pt.y,pt.sz,0,Math.PI*2);c.fill();
    }
  }
  c.restore();
  for(var si=this.shards.length-1;si>=0;si--){
    var sh=this.shards[si];sh.life-=dt;sh.x+=sh.vx*dt;sh.y+=sh.vy*dt;sh.vy+=240*dt;sh.rot+=sh.vr*dt;
    if(sh.life<=0){this.shards.splice(si,1);continue;}
    c.save();c.translate(sh.x,sh.y);c.rotate(sh.rot);c.globalAlpha=Math.min(1,sh.life);c.fillStyle=sh.color;
    c.fillRect(-sh.sz*.5,-sh.sz*.5,sh.sz,sh.sz*.65);c.restore();
  }
  for(var di=this.popups.length-1;di>=0;di--){
    var dp=this.popups[di];dp.life-=dt;dp.y+=dp.vy*dt;dp.vy*=.93;dp.scale=dp.scale?(1+(dp.scale-1)*.82):1;
    if(dp.life<=0){this.popups.splice(di,1);continue;}
    c.save();c.translate(dp.x,dp.y);c.scale(dp.scale,dp.scale);c.globalAlpha=Math.min(1,dp.life*1.4);
    c.font='700 '+dp.sz+'px "Space Grotesk",sans-serif';c.textAlign='center';c.shadowColor='rgba(0,0,0,0.75)';c.shadowBlur=10;
    c.fillStyle=dp.color;c.fillText(dp.text,0,0);c.restore();
  }

  // Subtle warm-amber screen-edge glow flash on crits & finishers
  if(this.playerFlash>.04){
    var pgr=c.createRadialGradient(w*.5,h*.5,Math.min(w,h)*.2,w*.5,h*.5,Math.max(w,h)*.75);
    pgr.addColorStop(0,'rgba(0,0,0,0)');pgr.addColorStop(1,'rgba(209,83,71,'+(this.playerFlash*.42)+')');
    c.fillStyle=pgr;c.fillRect(-30,-30,w+60,h+60);
  }
  if(this.edgeFlash>.02){
    var egr=c.createRadialGradient(w*.5,h*.4,Math.min(w,h)*.25,w*.5,h*.4,Math.max(w,h)*.75);
    egr.addColorStop(0,'rgba(0,0,0,0)');egr.addColorStop(1,'rgba(232,122,43,'+(this.edgeFlash*.26)+')');
    c.fillStyle=egr;c.fillRect(-30,-30,w+60,h+60);
  }

  // Draw bottom battle piano keyboard (live pressed notes light up!)
  c.fillStyle='#0c0c0a';c.fillRect(0,lay.kbY,w,lay.kbH);
  var heldMap={};for(var hn=0;hn<combined.length;hn++){var v=combined[hn];while(v<lay.lo)v+=12;while(v>lay.hi)v-=12;heldMap[v]=1;}
  for(var ki=0;ki<lay.whites.length;ki++){
    var wm=lay.whites[ki],wk=lay.map[wm],hld=Boolean(heldMap[wm]);
    this.keyPress[wm]=hld?1:Math.max(0,(this.keyPress[wm]||0)-dt*7);
    this.keyGlow[wm]=hld?1:Math.max(0,(this.keyGlow[wm]||0)-dt*3);
    c.fillStyle=this.keyPress[wm]>.2?tier.accent:'#efeae0';
    c.fillRect(wk.x+.5,lay.kbY+this.keyPress[wm]*2,wk.w-1,wk.h-1-this.keyPress[wm]*2);
  }
  for(var bm=lay.lo;bm<=lay.hi;bm++){
    if(!BLK[m12(bm)]||!lay.map[bm])continue;
    var bk=lay.map[bm],bhld=Boolean(heldMap[bm]);
    this.keyPress[bm]=bhld?1:Math.max(0,(this.keyPress[bm]||0)-dt*7);
    c.fillStyle=this.keyPress[bm]>.2?'#ffd08a':'#22211d';
    c.fillRect(bk.x,lay.kbY,bk.w,bk.h-1+this.keyPress[bm]*1.5);
  }
  c.fillStyle=tier.accent;c.fillRect(0,lay.kbY-1,w,2);
  c.restore();
};

g.MIDIKingExercise={TIERS:TIERS,ExerciseController:ExerciseController};
})(window);