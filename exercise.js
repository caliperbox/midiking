(function(g){
'use strict';
var E=g.MonichordEngine,V=g.MonichordVoicings,m12=E.mod12;
var EKEY='midiking_exercise_v1';
var BLK={1:1,3:1,6:1,8:1,10:1};

// Cumulative difficulty tiers: each tier unlocks new qualities while keeping all previous tiers active
var TIERS=[
  {lvl:1,name:'Basic',       desc:'Major & Minor',                 boss:'METRONOME-01', hp:650,  accent:'#58b878', quals:['maj','m'],                                        slashProb:0},
  {lvl:2,name:'Sus & Color', desc:'+ sus2, sus4, dim, aug, 5',     boss:'SUSPENDRA',    hp:900,  accent:'#7bb4d8', quals:['sus2','sus4','dim','aug','5'],                    slashProb:0},
  {lvl:3,name:'Sevenths',    desc:'+ 7, maj7, m7, dim7, m7b5',     boss:'SEPTIMUS',     hp:1200, accent:'#d8a23c', quals:['7','maj7','m7','dim7','m7b5','7sus4'],            slashProb:0},
  {lvl:4,name:'Sixths & Add',desc:'+ 6, m6, add9, 6/9, m(maj7)',   boss:'HEXACORE',     hp:1550, accent:'#e8963c', quals:['6','m6','add9','madd9','6/9','mmaj7'],            slashProb:.08},
  {lvl:5,name:'Ninths & /',  desc:'+ 9, maj9, m9, b9, #9 & Slash', boss:'SLASH-V',      hp:1950, accent:'#e87a2b', quals:['9','maj9','m9','7b9','7#9','9sus4'],              slashProb:.34},
  {lvl:6,name:'Extended',    desc:'+ 11, m11, 13, maj13, #11',     boss:'OVERDRIVE XIII',hp:2450,accent:'#e05b45', quals:['11','m11','maj11','13','maj13','m13','7#11','maj7#11','7b13'],slashProb:.36},
  {lvl:7,name:'Altered',     desc:'+ 7alt, 13b9, 9#11, 13#11',     boss:'POLYPHON REX', hp:3100, accent:'#d15347', quals:['7alt','13b9','9#11','13#11','maj9#11','m6/9','13sus4'],slashProb:.42}
];

function findTmpl(id){
  var map={maj:'',m:'m','5':'5',sus2:'sus2',sus4:'sus4',dim:'dim',aug:'aug','7':'7',maj7:'maj7',m7:'m7',dim7:'dim7',m7b5:'m7b5','7sus4':'7sus4','6':'6',m6:'m6',add9:'add9',madd9:'m(add9)','6/9':'6/9',mmaj7:'m(maj7)','9':'9',maj9:'maj9',m9:'m9','7b9':'7b9','7#9':'7#9','9sus4':'9sus4','11':'11',m11:'m11',maj11:'maj11','13':'13',maj13:'maj13',m13:'m13','7#11':'7#11','maj7#11':'maj7#11','7b13':'7b13','7alt':'7alt','13b9':'13b9','9#11':'9#11','13#11':'13#11','maj9#11':'maj9#11','m6/9':'m6/9','13sus4':'13sus4'};
  return E.parseChordSymbol('C'+(map.hasOwnProperty(id)?map[id]:'')).template;
}

function loadCfg(){
  var def={mode:'game',difficulty:3,progStyle:'circle',sfx:true,normalLen:12,diagram:'piano'};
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

// Procedural Web Audio arcade-studio SFX engine
function Sfx(getRef){
  this.getRef=getRef;this.enabled=true;this.ctx=null;
}
Sfx.prototype.ensure=function(){
  if(!this.enabled)return null;
  if(!this.ctx){var Ctx=window.AudioContext||window.webkitAudioContext;this.ctx=new Ctx({latencyHint:'interactive'});}
  if(this.ctx.state==='suspended')this.ctx.resume();
  return this.ctx;
};
Sfx.prototype.launch=function(midi,idx,tot){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime+idx*.032,f=this.getRef()*Math.pow(2,(midi-69)/12);
  var o=c.createOscillator(),gn=c.createGain();
  o.type='triangle';o.frequency.setValueAtTime(f*1.02,now);o.frequency.exponentialRampToValueAtTime(Math.min(2400,f*1.65),now+.14);
  var v=Math.min(.14,.34/Math.max(2,tot));
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(v,now+.01);gn.gain.exponentialRampToValueAtTime(.0001,now+.22);
  o.connect(gn);gn.connect(c.destination);o.start(now);o.stop(now+.24);
};
Sfx.prototype.hit=function(heavy){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime,o=c.createOscillator(),gn=c.createGain();
  o.type=heavy?'sawtooth':'triangle';
  o.frequency.setValueAtTime(heavy?155:195,now);o.frequency.exponentialRampToValueAtTime(42,now+(heavy?.16:.09));
  var fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.value=heavy?780:540;
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(heavy?.24:.12,now+.005);gn.gain.exponentialRampToValueAtTime(.0001,now+(heavy?.2:.11));
  o.connect(fl);fl.connect(gn);gn.connect(c.destination);o.start(now);o.stop(now+.22);
};
Sfx.prototype.crit=function(){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime,[523.25,659.25,783.99,1046.5].forEach(function(f,i){
    var o=c.createOscillator(),gn=c.createGain();o.type='sine';o.frequency.value=f;
    gn.gain.setValueAtTime(.0001,now+i*.028);gn.gain.linearRampToValueAtTime(.09,now+i*.028+.01);gn.gain.exponentialRampToValueAtTime(.0001,now+i*.028+.32);
    o.connect(gn);gn.connect(c.destination);o.start(now+i*.028);o.stop(now+i*.028+.35);
  });
};
Sfx.prototype.wrong=function(){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime,o=c.createOscillator(),gn=c.createGain();
  o.type='sawtooth';o.frequency.setValueAtTime(125,now);o.frequency.linearRampToValueAtTime(92,now+.18);
  var fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.value=320;
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(.11,now+.01);gn.gain.exponentialRampToValueAtTime(.0001,now+.22);
  o.connect(fl);fl.connect(gn);gn.connect(c.destination);o.start(now);o.stop(now+.24);
};
Sfx.prototype.victory=function(){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime,[261.63,329.63,392.00,493.88,587.33,783.99].forEach(function(f,i){
    var o=c.createOscillator(),gn=c.createGain();o.type=i>2?'triangle':'sawtooth';o.frequency.value=f;
    var fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.value=2200;
    var st=now+i*.085;gn.gain.setValueAtTime(.0001,st);gn.gain.linearRampToValueAtTime(.11,st+.02);gn.gain.exponentialRampToValueAtTime(.0001,st+.85);
    o.connect(fl);fl.connect(gn);gn.connect(c.destination);o.start(st);o.stop(st+.9);
  });
};
Sfx.prototype.start=function(){
  var c=this.ensure();if(!c)return;
  var now=c.currentTime,o=c.createOscillator(),gn=c.createGain();
  o.type='triangle';o.frequency.setValueAtTime(220,now);o.frequency.exponentialRampToValueAtTime(660,now+.2);
  gn.gain.setValueAtTime(.0001,now);gn.gain.linearRampToValueAtTime(.14,now+.02);gn.gain.exponentialRampToValueAtTime(.0001,now+.26);
  o.connect(gn);gn.connect(c.destination);o.start(now);o.stop(now+.28);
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
  // VFX state
  this.missiles=[];this.particles=[];this.popups=[];this.rings=[];this.shards=[];
  this.shake=0;this.hitstop=0;this.keyPress={};this.keyGlow={};this.lastFrame=performance.now();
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
  $('exNormDiagSeg').onclick=function(e){
    var b=e.target.closest('button[data-d]');if(!b)return;
    s.cfg.diagram=b.getAttribute('data-d');saveCfg(s.cfg);s.renderNormal();
  };

  // Interactive clickable keys directly on the Game Canvas!
  if(this.cv){
    this.cv.addEventListener('pointerdown',function(e){
      if(s.phase!=='game')return;
      var rect=s.cv.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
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
  this.missiles=[];this.particles=[];this.popups=[];this.rings=[];this.shards=[];
  this.bossMaxHp=tier.hp;this.bossHp=tier.hp;this.bossGhostHp=tier.hp;
  this.bossFlash=0;this.bossRecoil=0;this.bossCharge=0;this.bossDead=false;this.shake=0;this.hitstop=0;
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

// Launch homing missile barrage from EVERY pressed note when chord matches!
ExerciseController.prototype.fireBarrage=function(notes,w,h){
  var lay=this.layoutKeys(w,h),bx=w*.5,by=Math.max(100,lay.kbY*.34);
  var launchNotes=(notes&&notes.length)?notes.slice():V.buildPianoVoicing(this.target);
  // Deduplicate & sort
  launchNotes.sort(function(a,b){return a-b;});
  if(launchNotes.length>this.bestVoicing)this.bestVoicing=launchNotes.length;

  var count=launchNotes.length;
  var extraNotes=Math.max(0,count-3);
  var tier=TIERS[this.cfg.difficulty-1];
  var isRich=(count>=5||this.target.intervals.length>=5||this.target.bass!==null);
  var comboMul=1+Math.min(.8,this.streak*.08);
  var perMissile=Math.round((26+extraNotes*6)*(isRich?1.18:1)*comboMul);
  var totalPlanned=perMissile*count;

  for(var i=0;i<count;i++){
    var mn=launchNotes[i];
    // Fold extreme notes into visible battle keyboard range so every missile visibly spawns off a key
    var vis=mn;while(vis<lay.lo)vis+=12;while(vis>lay.hi)vis-=12;
    var k=lay.map[vis]||{x:w*(.2+.6*(i/Math.max(1,count))),w:20};
    var sx=k.x+k.w*.5,sy=lay.kbY-4;
    var side=(i%2===0?-1:1),spread=90+Math.abs(sx-bx)*.55+Math.random()*95;
    this.missiles.push({
      x:sx,y:sy,sx:sx,sy:sy,
      cx:sx+side*spread,cy:sy-(75+Math.random()*115),
      tx:bx+(Math.random()-.5)*46,ty:by+(Math.random()-.5)*34,
      t:-(i*.048),dur:.44+Math.random()*.1,
      dmg:perMissile,color:isRich?'#ffd08a':tier.accent,
      crit:isRich,trail:[],note:mn
    });
    this.keyGlow[vis]=1;this.keyPress[vis]=1;
    this.sfx.launch(mn,i,count);
  }
  if(isRich)this.sfx.crit();
  this.popups.push({x:w*.5,y:lay.kbY-34,text:count+'× VOICING'+(isRich?' · RICH!':''),vy:-58,life:1.15,color:isRich?'#ffd08a':'#ece7dd',sz:14});
  this.totalDmg+=totalPlanned;
  this.cooldownUntil=performance.now()+420;
};

ExerciseController.prototype.onMissileImpact=function(m,w,h){
  this.bossHp=Math.max(0,this.bossHp-m.dmg);
  this.bossFlash=1;this.bossRecoil=Math.min(18,this.bossRecoil+8);
  this.shake=Math.min(14,this.shake+(m.crit?5.5:3.5));
  this.hitstop=m.crit?.024:.012;
  this.sfx.hit(m.crit);
  this.rings.push({x:m.tx,y:m.ty,r:10,vr:220,life:1,color:m.color});
  this.popups.push({x:m.tx+(Math.random()-.5)*56,y:m.ty-12+(Math.random()-.5)*18,text:'-'+m.dmg,vy:-82,life:.95,color:m.crit?'#ffd08a':'#ffffff',sz:m.crit?22:16});
  for(var i=0;i<(m.crit?16:10);i++){
    var ang=Math.random()*Math.PI*2,spd=90+Math.random()*250;
    this.particles.push({x:m.tx,y:m.ty,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,sz:2+Math.random()*2.5,life:.7+Math.random()*.45,color:Math.random()<.4?'#fff':m.color});
  }
  if(this.bossHp<=0&&!this.bossDead){
    this.triggerVictory(w,h);
  }
};

ExerciseController.prototype.triggerVictory=function(w,h){
  this.bossDead=true;this.phase='win';this.sfx.victory();this.shake=18;
  var bx=w*.5,by=Math.max(100,this.layoutKeys(w,h).kbY*.34),tier=TIERS[this.cfg.difficulty-1];
  for(var i=0;i<68;i++){
    var ang=Math.random()*Math.PI*2,spd=60+Math.random()*380;
    this.shards.push({x:bx,y:by,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd-80,rot:Math.random()*6,vr:(Math.random()-.5)*10,sz:5+Math.random()*11,life:1.8,color:Math.random()<.35?'#ece7dd':tier.accent});
  }
  var avg=this.times.length?(this.times.reduce(function(a,b){return a+b;},0)/this.times.length/1000).toFixed(2):'—';
  var secs=((performance.now()-this.startedAt)/1000).toFixed(1);
  this.$('exWinTitle').textContent=tier.boss+' DEFEATED';
  this.$('exWinStats').textContent='LVL '+tier.lvl+' · '+this.cleared+' chords · '+this.totalDmg+' dmg · Best '+this.bestVoicing+'-note voicing · Max streak '+this.maxStreak+' · Avg '+avg+'s · '+secs+'s';
  this.$('exWinNextBtn').classList.toggle('hidden',this.cfg.difficulty>=7);
  setTimeout(function(){document.getElementById('exWinOverlay').classList.remove('hidden');},650);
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

  // Check chord match (works for both Normal and Game modes!)
  if((this.phase==='normal'||this.phase==='game')&&this.target&&now>=this.cooldownUntil&&!this.bossDead){
    var pcs=combined.map(function(n){return m12(n+s.transpose);});
    var evalRes=E.evaluateMatch(this.target,live,pcs,{matchMode:s.matchMode,ignoreSlash:s.ignoreSlash});
    if(evalRes.matched){
      if(!this.holdAt)this.holdAt=now;
      var need=Math.min(180,Number(s.holdMs||90));
      if(now-this.holdAt>=need){
        if(this.phase==='game'){
          var gw=this.cv.clientWidth||800,gh=this.cv.clientHeight||480;
          this.fireBarrage(combined,gw,gh);
          this.advanceTarget(true);
        }else{
          this.sfx.crit();
          this.advanceTarget(true);
        }
      }
    }else this.holdAt=0;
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

  if(this.hitstop>0){this.hitstop-=dt;dt*=.15;}
  this.bossFlash=Math.max(0,this.bossFlash-dt*5.5);
  this.bossRecoil=Math.max(0,this.bossRecoil-dt*48);
  this.shake=Math.max(0,this.shake-dt*34);
  this.bossGhostHp+=(this.bossHp-this.bossGhostHp)*Math.min(1,dt*3.2);

  var sx=this.shake?(Math.random()-.5)*this.shake*2:0,sy=this.shake?(Math.random()-.5)*this.shake*2:0;
  c.save();c.translate(sx,sy);

  // Arena backdrop
  var tier=TIERS[this.cfg.difficulty-1],lay=this.layoutKeys(w,h);
  var bg=c.createLinearGradient(0,0,0,lay.kbY);bg.addColorStop(0,'#0c0c0a');bg.addColorStop(1,'#181612');
  c.fillStyle=bg;c.fillRect(-20,-20,w+40,h+40);
  // Subtle perspective studio grid
  c.strokeStyle='rgba(255,255,255,0.035)';c.lineWidth=1;
  for(var gx=0;gx<w;gx+=48){c.beginPath();c.moveTo(gx,0);c.lineTo(gx,lay.kbY);c.stroke();}
  for(var gy=0;gy<lay.kbY;gy+=48){c.beginPath();c.moveTo(0,gy);c.lineTo(w,gy);c.stroke();}

  // Boss HP Bar at top of arena
  var bw=Math.min(540,w-48),bx=(w-bw)*.5,by=22,hpR=this.bossHp/this.bossMaxHp,ghR=this.bossGhostHp/this.bossMaxHp;
  c.fillStyle='#ece7dd';c.font='600 11px "IBM Plex Mono",monospace';c.textAlign='left';c.fillText(tier.boss+'  ·  LVL '+tier.lvl,bx,by-6);
  c.textAlign='right';c.fillStyle=tier.accent;c.fillText(Math.ceil(this.bossHp)+' / '+this.bossMaxHp+' HP',bx+bw,by-6);
  c.fillStyle='#100f0d';c.fillRect(bx,by,bw,12);
  c.fillStyle='rgba(236,231,221,0.45)';c.fillRect(bx,by,bw*ghR,12);
  c.fillStyle=tier.accent;c.fillRect(bx,by,bw*hpR,12);
  c.strokeStyle='#3a3730';c.lineWidth=1;c.strokeRect(bx,by,bw,12);

  // Draw boss
  if(!this.bossDead)this.drawBoss(c,w*.5,Math.max(106,lay.kbY*.34),this.cfg.difficulty,hpR,now/1000);

  // Target Chord Display inside arena (between boss and keyboard!)
  if(this.target&&!this.bossDead){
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

  // Update & draw homing missiles (curved quadratic Bezier paths!)
  for(var mi=this.missiles.length-1;mi>=0;mi--){
    var ms=this.missiles[mi];ms.t+=dt/ms.dur;
    if(ms.t<0)continue;
    if(ms.t>=1){this.onMissileImpact(ms,w,h);this.missiles.splice(mi,1);continue;}
    var u=1-ms.t,tt=ms.t*ms.t;
    ms.x=u*u*ms.sx+2*u*ms.t*ms.cx+tt*ms.tx;
    ms.y=u*u*ms.sy+2*u*ms.t*ms.cy+tt*ms.ty;
    ms.trail.push({x:ms.x,y:ms.y});if(ms.trail.length>12)ms.trail.shift();
    c.save();c.globalCompositeOperation='lighter';
    if(ms.trail.length>1){
      c.strokeStyle=ms.color;c.lineWidth=ms.crit?4.5:3;c.lineCap='round';
      c.beginPath();c.moveTo(ms.trail[0].x,ms.trail[0].y);
      for(var tr=1;tr<ms.trail.length;tr++)c.lineTo(ms.trail[tr].x,ms.trail[tr].y);
      c.stroke();
    }
    c.fillStyle='#ffffff';c.beginPath();c.arc(ms.x,ms.y,ms.crit?5:3.8,0,Math.PI*2);c.fill();
    c.restore();
  }

  // Impact rings, particles, victory shards, floating damage numbers
  for(var ri=this.rings.length-1;ri>=0;ri--){
    var rg=this.rings[ri];rg.r+=rg.vr*dt;rg.life-=dt*2.4;
    if(rg.life<=0){this.rings.splice(ri,1);continue;}
    c.save();c.globalAlpha=rg.life;c.strokeStyle=rg.color;c.lineWidth=2.5;c.beginPath();c.arc(rg.x,rg.y,rg.r,0,Math.PI*2);c.stroke();c.restore();
  }
  c.save();c.globalCompositeOperation='lighter';
  for(var pi=this.particles.length-1;pi>=0;pi--){
    var pt=this.particles[pi];pt.life-=dt*1.8;pt.x+=pt.vx*dt;pt.y+=pt.vy*dt;pt.vy+=160*dt;
    if(pt.life<=0){this.particles.splice(pi,1);continue;}
    c.globalAlpha=Math.max(0,pt.life);c.fillStyle=pt.color;c.beginPath();c.arc(pt.x,pt.y,pt.sz,0,Math.PI*2);c.fill();
  }
  c.restore();
  for(var si=this.shards.length-1;si>=0;si--){
    var sh=this.shards[si];sh.life-=dt;sh.x+=sh.vx*dt;sh.y+=sh.vy*dt;sh.vy+=240*dt;sh.rot+=sh.vr*dt;
    if(sh.life<=0){this.shards.splice(si,1);continue;}
    c.save();c.translate(sh.x,sh.y);c.rotate(sh.rot);c.globalAlpha=Math.min(1,sh.life);c.fillStyle=sh.color;
    c.fillRect(-sh.sz*.5,-sh.sz*.5,sh.sz,sh.sz*.65);c.restore();
  }
  for(var di=this.popups.length-1;di>=0;di--){
    var dp=this.popups[di];dp.life-=dt;dp.y+=dp.vy*dt;dp.vy*=.94;
    if(dp.life<=0){this.popups.splice(di,1);continue;}
    c.save();c.globalAlpha=Math.min(1,dp.life*1.4);c.font='700 '+dp.sz+'px "Space Grotesk",sans-serif';c.textAlign='center';c.fillStyle=dp.color;c.fillText(dp.text,dp.x,dp.y);c.restore();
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