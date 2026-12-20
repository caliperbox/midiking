(function(g){
'use strict';
var E=g.MonichordEngine,m12=E.mod12;
var VFX_KEY='midiking_vfx_v1';
var BLK={1:1,3:1,6:1,8:1,10:1};
var RANGES={88:[21,108],76:[28,103],61:[36,96],49:[36,84]};
var PALETTES={
  amber:    {a:'#e87a2b',b:'#ffd08a',core:'#fff3dc',glow:'#e87a2b',bg:'#0b0a08',bg2:'#15120d'},
  phosphor: {a:'#39b87d',b:'#a6f5c9',core:'#eafff3',glow:'#45c486',bg:'#070c0a',bg2:'#0e1914'},
  gold:     {a:'#c99c4e',b:'#f6dfa0',core:'#fffaf0',glow:'#dfb462',bg:'#0b0a08',bg2:'#17140d'},
  tungsten: {a:'#9c988f',b:'#ece8de',core:'#ffffff',glow:'#d9d4c8',bg:'#090909',bg2:'#161614'},
  ruby:     {a:'#cf483e',b:'#f39a54',core:'#fff0e2',glow:'#e05b45',bg:'#0c0808',bg2:'#190f0d'},
  velocity: {a:'#63879c',b:'#e88e35',core:'#fff4d4',glow:'#e8963c',bg:'#080a0c',bg2:'#131214'}
};
var DEF_VFX={palette:'amber',particles:'sparks',keyRange:'88',speed:230,glow:100,trail:35,padding:1.5,keyLight:true,grid:true,labels:true,sustainLine:true};

function loadVfx(){try{var r=localStorage.getItem(VFX_KEY);return r?Object.assign({},DEF_VFX,JSON.parse(r)):Object.assign({},DEF_VFX);}catch(e){return Object.assign({},DEF_VFX);}}
function saveVfx(v){try{localStorage.setItem(VFX_KEY,JSON.stringify(v));}catch(e){}}
function fmtTime(ms){
  var s=Math.max(0,ms/1000),mm=Math.floor(s/60),ss=Math.floor(s%60),t=Math.floor((s*10)%10);
  return(mm<10?'0':'')+mm+':'+(ss<10?'0':'')+ss+'.'+t;
}
function hex2rgb(hex){var n=parseInt(hex.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255];}
function lerpHex(a,b,t){var x=hex2rgb(a),y=hex2rgb(b);return'rgb('+Math.round(x[0]+(y[0]-x[0])*t)+','+Math.round(x[1]+(y[1]-x[1])*t)+','+Math.round(x[2]+(y[2]-x[2])*t)+')';}
function pickMime(){
  if(typeof MediaRecorder==='undefined')return{mime:'',ext:'webm',label:'Unsupported'};
  var cands=[
    {mime:'video/mp4;codecs=avc1.42E01E,mp4a.40.2',ext:'mp4',label:'MP4 · H.264 / AAC'},
    {mime:'video/mp4;codecs=avc1,mp4a',ext:'mp4',label:'MP4 · H.264'},
    {mime:'video/mp4',ext:'mp4',label:'MP4 (Native)'},
    {mime:'video/webm;codecs=vp9,opus',ext:'webm',label:'WEBM · VP9 (MP4 N/A)'},
    {mime:'video/webm;codecs=vp8,opus',ext:'webm',label:'WEBM · VP8 (MP4 N/A)'},
    {mime:'video/webm',ext:'webm',label:'WEBM (Fallback)'}
  ];
  for(var i=0;i<cands.length;i++)if(MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(cands[i].mime))return cands[i];
  return{mime:'',ext:'webm',label:'WEBM (Default)'};
}

// Minimal SMF Type-0 binary MIDI encoder for .mid export
function writeVar(n){var b=[n&127];while((n>>=7)>0)b.unshift((n&127)|128);return b;}
function encodeMidi(take){
  var tpq=480,usPerBeat=500000; // 120 BPM
  var evs=[];
  for(var i=0;i<take.notes.length;i++){
    var n=take.notes[i];
    evs.push({t:n.start,p:1,b:[0x90,n.note&127,Math.max(1,Math.min(127,Math.round(n.vel*127)))]});
    evs.push({t:n.end,p:0,b:[0x80,n.note&127,0]});
  }
  for(var c=0;c<take.pedals.length;c++){
    var pd=take.pedals[c];
    evs.push({t:pd.start,p:2,b:[0xB0,64,127]});
    evs.push({t:pd.end,p:0,b:[0xB0,64,0]});
  }
  evs.sort(function(a,b){return a.t-b.t||a.p-b.p;});
  var tr=[0,0xFF,0x51,3,(usPerBeat>>16)&255,(usPerBeat>>8)&255,usPerBeat&255],lastTick=0;
  for(var j=0;j<evs.length;j++){
    var tick=Math.max(lastTick,Math.round(evs[j].t*tpq/500));
    tr=tr.concat(writeVar(tick-lastTick),evs[j].b);lastTick=tick;
  }
  tr.push(0,0xFF,0x2F,0);
  var tl=tr.length;
  var hdr=[0x4D,0x54,0x68,0x64,0,0,0,6,0,0,0,1,(tpq>>8)&255,tpq&255,0x4D,0x54,0x72,0x6B,(tl>>24)&255,(tl>>16)&255,(tl>>8)&255,tl&255];
  return new Blob([new Uint8Array(hdr.concat(tr))],{type:'audio/midi'});
}

function MidiRollController(input){
  this.inp=input;
  this.vfx=loadVfx();
  this.active=false;
  this.mode='live'; // live | playback
  this.recording=false;
  this.playing=false;
  this.recStart=0;
  this.recOpen={};     // midiNote -> note obj
  this.recPedalStart=null;
  this.recDraft=null;
  this.takes=[];
  this.selTakeId=null;
  this.playTime=0;     // ms inside take
  this.playSpeed=1;
  this.playDir='floating'; // floating | falling (playback/export only; live is ALWAYS floating)
  this.audioOn=true;
  this.lastFrame=performance.now();
  this.lastTickFired=-1;

  // Live floating bars & particles
  this.liveHeld={};    // midiNote -> bar
  this.liveHist=[];    // finalized live bars {note,vel,startMs,endMs}
  this.livePedal=false;
  this.livePedals=[];  // {startMs,endMs}
  this.livePedalOpen=null;
  this.keyPress={};    // 0..1 visual press bounce
  this.keyGlow={};     // 0..1 colored bounce
  this.particles=[];
  this.chordDet=new E.ChordDetector();
  this.liveChroma=new Float32Array(12);
  this.exporting=false;
  this.exportCancel=false;
  this.lastExportBlob=null;
  this.lastExportName='';

  this.cv=document.getElementById('rollCanvas');
  this.ctx=this.cv?this.cv.getContext('2d'):null;
  this.bindDOM();
  this.inp.addMidiListener(this.onMidi.bind(this));
  this.syncVfxUI();
  this.updateButtons();
}

MidiRollController.prototype.$=function(id){return document.getElementById(id);};

MidiRollController.prototype.bindDOM=function(){
  var s=this,$=this.$;
  $('rollRecBtn').onclick=function(){if(s.recording)s.stopRec();else s.startRec();};
  $('rollPlayBtn').onclick=function(){s.togglePlay();};
  $('rollRestartBtn').onclick=function(){s.seek(0);s.startPlay();};
  $('rollLiveBtn').onclick=function(){s.enterLive();};
  $('rollViewFloatBtn').onclick=function(){s.setDir('floating');};
  $('rollViewFallBtn').onclick=function(){if(s.getTake()&&!s.recording)s.setDir('falling');};
  $('rollSpeedSel').onchange=function(){s.playSpeed=Number(this.value)||1;};
  $('rollAudioBtn').onclick=function(){s.audioOn=!s.audioOn;this.classList.toggle('hw-btn-active',s.audioOn);};
  $('rollVfxToggleBtn').onclick=function(){var p=$('rollVfxPanel');p.classList.toggle('hidden');this.classList.toggle('hw-btn-active',!p.classList.contains('hidden'));};
  $('rollScrub').oninput=function(){var t=s.getTake();if(!t)return;s.seek((Number(this.value)/1000)*t.duration);};
  $('rollMidBtn').onclick=function(){
    var t=s.getTake();if(!t)return;
    var url=URL.createObjectURL(encodeMidi(t)),a=document.createElement('a');
    a.href=url;a.download='midiking-'+t.id+'.mid';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);
  };
  $('rollExportBtn').onclick=function(){s.openExport();};
  $('closeExportBtn').onclick=$('cancelExportBtn').onclick=$('exportBackdrop').onclick=function(){if(s.exporting)s.exportCancel=true;s.closeExport();};
  $('startExportBtn').onclick=function(){s.runExport();};
  $('expDownloadAgainBtn').onclick=function(){if(s.lastExportBlob)s.triggerDownload(s.lastExportBlob,s.lastExportName);};

  $('rollTakesList').onclick=function(e){
    var chip=e.target.closest('.take-chip');if(!chip)return;
    var id=chip.getAttribute('data-id');
    if(e.target.classList.contains('take-del')){s.deleteTake(id);return;}
    s.selectTake(id);
  };

  function bv(id,key,isBool,isNum){
    $(id).addEventListener(isBool?'change':'input',function(){
      s.vfx[key]=isBool?this.checked:(isNum?Number(this.value):this.value);
      saveVfx(s.vfx);s.syncVfxUI();
    });
  }
  bv('vfxPalette','palette');bv('vfxParticles','particles');bv('vfxKeyRange','keyRange');
  bv('vfxSpeed','speed',false,true);bv('vfxGlow','glow',false,true);bv('vfxTrail','trail',false,true);
  bv('vfxPadding','padding',false,true);bv('vfxKeyLight','keyLight',true);bv('vfxGrid','grid',true);
  bv('vfxLabels','labels',true);bv('vfxSustainLine','sustainLine',true);
};

MidiRollController.prototype.syncVfxUI=function(){
  var v=this.vfx,$=this.$;
  $('vfxPalette').value=v.palette;$('vfxParticles').value=v.particles;$('vfxKeyRange').value=String(v.keyRange);
  $('vfxSpeed').value=v.speed;$('valVfxSpeed').textContent=v.speed;
  $('vfxGlow').value=v.glow;$('valVfxGlow').textContent=v.glow+'%';
  $('vfxTrail').value=v.trail;$('valVfxTrail').textContent=v.trail+'%';
  $('vfxPadding').value=v.padding;$('valVfxPadding').textContent=v.padding+'px';
  $('vfxKeyLight').checked=Boolean(v.keyLight);$('vfxGrid').checked=Boolean(v.grid);
  $('vfxLabels').checked=Boolean(v.labels);$('vfxSustainLine').checked=Boolean(v.sustainLine);
};

MidiRollController.prototype.setActive=function(flag){
  this.active=Boolean(flag);
  if(flag){this.lastFrame=performance.now();this.updateButtons();}
  else if(this.playing){this.playing=false;this.updateButtons();}
};

MidiRollController.prototype.setMidiConnected=function(ok){
  var n=this.$('rollEmptyNotice');
  if(n)n.classList.toggle('hidden',ok||this.mode==='playback');
};

MidiRollController.prototype.getTake=function(){
  for(var i=0;i<this.takes.length;i++)if(this.takes[i].id===this.selTakeId)return this.takes[i];
  return this.takes[0]||null;
};

MidiRollController.prototype.onMidi=function(ev){
  var now=ev.t||performance.now();
  if(ev.type==='on'){
    if(this.liveHeld[ev.note]){this.liveHeld[ev.note].endMs=now;this.liveHist.push(this.liveHeld[ev.note]);if(this.liveHist.length>400)this.liveHist.shift();}
    var bar={note:ev.note,vel:ev.vel,startMs:now,endMs:null};
    this.liveHeld[ev.note]=bar;
    this.keyPress[ev.note]=1;
    this.keyGlow[ev.note]=Math.min(1,.55+ev.vel*.55);
    if(this.active&&this.mode==='live')this.spawnBurst(ev.note,ev.vel,this.cv.clientWidth||800,this.cv.clientHeight||420,'floating');
    if(this.recording){
      this.recOpen[ev.note]={note:ev.note,vel:ev.vel,ch:ev.ch,start:now-this.recStart,end:null};
    }
  }else if(ev.type==='off'){
    var b=this.liveHeld[ev.note];
    if(b){b.endMs=now;this.liveHist.push(b);delete this.liveHeld[ev.note];if(this.liveHist.length>400)this.liveHist.shift();}
    if(this.recording&&this.recOpen[ev.note]){
      var rn=this.recOpen[ev.note];rn.end=Math.max(rn.start+25,now-this.recStart);
      this.recDraft.notes.push(rn);delete this.recOpen[ev.note];
    }
  }else if(ev.type==='cc64'){
    this.livePedal=Boolean(ev.down);
    if(ev.down){if(this.livePedalOpen===null)this.livePedalOpen=now;}
    else if(this.livePedalOpen!==null){this.livePedals.push({startMs:this.livePedalOpen,endMs:now});this.livePedalOpen=null;if(this.livePedals.length>80)this.livePedals.shift();}
    if(this.recording){
      if(ev.down&&this.recPedalStart===null)this.recPedalStart=now-this.recStart;
      else if(!ev.down&&this.recPedalStart!==null){this.recDraft.pedals.push({start:this.recPedalStart,end:now-this.recStart});this.recPedalStart=null;}
    }
  }
};

MidiRollController.prototype.startRec=function(){
  if(!this.inp.hasMIDI())return;
  this.playing=false;this.mode='live';this.recording=true;
  this.recStart=performance.now();this.recOpen={};this.recPedalStart=this.livePedal?0:null;
  this.recDraft={id:String(Date.now()).slice(-6),name:'Take '+(this.takes.length+1),notes:[],pedals:[],duration:0};
  this.updateButtons();
};

MidiRollController.prototype.stopRec=function(){
  if(!this.recording)return;
  var endMs=performance.now()-this.recStart;
  this.recording=false;
  var openK=Object.keys(this.recOpen);
  for(var i=0;i<openK.length;i++){var rn=this.recOpen[openK[i]];rn.end=Math.max(rn.start+40,endMs);this.recDraft.notes.push(rn);}
  this.recOpen={};
  if(this.recPedalStart!==null){this.recDraft.pedals.push({start:this.recPedalStart,end:endMs});this.recPedalStart=null;}
  this.recDraft.notes.sort(function(a,b){return a.start-b.start;});
  this.recDraft.duration=Math.max(600,endMs);
  if(this.recDraft.notes.length>0){
    this.takes.unshift(this.recDraft);
    if(this.takes.length>8)this.takes.pop();
    this.selTakeId=this.recDraft.id;
    this.mode='playback';this.playTime=0;this.lastTickFired=-1;this.renderTakes();
  }
  this.recDraft=null;this.updateButtons();
};

MidiRollController.prototype.enterLive=function(){
  this.playing=false;this.mode='live';this.setDir('floating');this.updateButtons();
};

MidiRollController.prototype.selectTake=function(id){
  this.selTakeId=id;this.playing=false;this.recording=false;this.mode='playback';
  this.playTime=0;this.lastTickFired=-1;this.renderTakes();this.updateButtons();
};

MidiRollController.prototype.deleteTake=function(id){
  this.takes=this.takes.filter(function(t){return t.id!==id;});
  if(this.selTakeId===id)this.selTakeId=this.takes.length?this.takes[0].id:null;
  if(!this.selTakeId){this.playing=false;this.mode='live';}
  this.renderTakes();this.updateButtons();
};

MidiRollController.prototype.setDir=function(dir){
  if(this.mode==='live')dir='floating';
  this.playDir=dir;
  this.$('rollViewFloatBtn').classList.toggle('active',dir==='floating');
  this.$('rollViewFallBtn').classList.toggle('active',dir==='falling');
};

MidiRollController.prototype.togglePlay=function(){
  var t=this.getTake();if(!t||this.recording)return;
  if(this.playing){this.playing=false;}
  else{if(this.mode!=='playback')this.mode='playback';if(this.playTime>=t.duration)this.seek(0);this.startPlay();}
  this.updateButtons();
};

MidiRollController.prototype.startPlay=function(){
  this.mode='playback';this.playing=true;this.lastFrame=performance.now();
  this.inp.ensureSynthBus();this.updateButtons();
};

MidiRollController.prototype.seek=function(ms){
  var t=this.getTake();if(!t)return;
  this.playTime=Math.max(0,Math.min(t.duration,ms));this.lastTickFired=this.playTime-1;
  this.$('rollScrub').value=t.duration?Math.round((this.playTime/t.duration)*1000):0;
  this.$('rollTimeCur').textContent=fmtTime(this.playTime);
};

MidiRollController.prototype.renderTakes=function(){
  var row=this.$('rollTakesRow'),list=this.$('rollTakesList');
  row.classList.toggle('hidden',!this.takes.length);
  list.innerHTML=this.takes.map(function(t){
    return'<span class="take-chip'+(t.id===this.selTakeId?' active':'')+'" data-id="'+t.id+'">'+t.name+' · '+fmtTime(t.duration)+' ('+t.notes.length+')<span class="take-del" title="Delete">×</span></span>';
  },this).join('');
};

MidiRollController.prototype.updateButtons=function(){
  var $=this.$,t=this.getTake(),hasT=Boolean(t),isPlay=(this.mode==='playback');
  $('rollRecBtn').classList.toggle('recording',this.recording);
  $('rollRecBtn').disabled=!this.inp.hasMIDI()&&!this.recording;
  $('rollRecBtn').querySelector('span:last-child').textContent=this.recording?'Stop':'Rec';
  $('rollPlayBtn').disabled=!hasT||this.recording;
  $('rollPlayBtn').textContent=this.playing?'❚❚ Pause':'▶ Play';
  $('rollRestartBtn').disabled=!hasT||this.recording;
  $('rollScrub').disabled=!hasT||this.recording;
  $('rollMidBtn').disabled=!hasT||this.recording;
  $('rollExportBtn').disabled=!hasT||this.recording;
  $('rollLiveBtn').classList.toggle('hidden',!isPlay);
  $('rollViewFallBtn').disabled=!isPlay||this.recording;
  if(!isPlay){this.playDir='floating';$('rollViewFloatBtn').classList.add('active');$('rollViewFallBtn').classList.remove('active');}
  $('rollRecTimer').classList.toggle('hidden',!this.recording);
  $('rollTimeTot').textContent=hasT?fmtTime(t.duration):'00:00.0';
  var badge=$('rollStateBadge');
  if(this.recording){badge.textContent='● REC · FLOATING';badge.setAttribute('data-state','rec');}
  else if(isPlay){badge.textContent=(this.playing?'PLAY · ':'PAUSE · ')+(this.playDir==='falling'?'FALLING':'FLOATING');badge.setAttribute('data-state','play');}
  else{badge.textContent='LIVE · FLOATING';badge.setAttribute('data-state','live');}
  this.setMidiConnected(this.inp.hasMIDI());
};

MidiRollController.prototype.layoutKeys=function(w,h){
  var rng=RANGES[this.vfx.keyRange]||RANGES['88'],lo=rng[0],hi=rng[1],whites=[],i;
  for(i=lo;i<=hi;i++)if(!BLK[m12(i)])whites.push(i);
  var kbH=Math.max(72,Math.min(Math.round(h*.21),h>w?Math.round(h*.14):180));
  var kbY=h-kbH,wW=w/whites.length,bW=wW*.64,bH=kbH*.62,map={};
  for(i=0;i<whites.length;i++)map[whites[i]]={x:i*wW,w:wW,h:kbH,black:false};
  for(i=lo;i<=hi;i++){
    if(!BLK[m12(i)])continue;
    var pv=map[i-1];if(pv)map[i]={x:pv.x+pv.w-bW*.5,w:bW,h:bH,black:true};
  }
  return{lo:lo,hi:hi,whites:whites,kbY:kbY,kbH:kbH,wW:wW,bW:bW,bH:bH,map:map};
};

MidiRollController.prototype.noteColor=function(vel){
  var p=PALETTES[this.vfx.palette]||PALETTES.amber;
  if(this.vfx.palette==='velocity')return{base:lerpHex(p.a,p.b,vel),top:p.core,glow:lerpHex(p.a,p.glow,vel)};
  return{base:p.a,top:p.b,core:p.core,glow:p.glow};
};

MidiRollController.prototype.spawnBurst=function(note,vel,w,h,dir,pool){
  var pType=this.vfx.particles,gm=this.vfx.glow/100;
  if(pType==='clean'||gm<=.05)return;
  var list=pool||this.particles,lay=this.layoutKeys(w,h),k=lay.map[note];if(!k)return;
  var cx=k.x+k.w*.5,cy=lay.kbY,col=this.noteColor(vel),cnt=Math.round((pType==='rings'?2:(pType==='dust'?9:12))*(.6+vel*.8)*gm);
  if(pType==='rings'){
    list.push({type:'ring',x:cx,y:cy,r:k.w*.3,vr:95+vel*90,life:1,decay:1.9,color:col.top});
    return;
  }
  for(var i=0;i<cnt;i++){
    if(list.length>420)break;
    var ang=-Math.PI/2+(Math.random()-.5)*(pType==='comet'?.75:1.55);
    var spd=(pType==='dust'?(25+Math.random()*70):(85+Math.random()*240))*(.65+vel*.7);
    list.push({
      type:pType,x:cx+(Math.random()-.5)*k.w*.85,y:cy-2,
      vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd*(dir==='falling'?.85:1.05),
      sz:(pType==='dust'?1.8+Math.random()*2.8:(pType==='comet'?2+Math.random()*2.2:1.5+Math.random()*2.2)),
      life:1,decay:pType==='dust'?(.55+Math.random()*.5):(1.2+Math.random()*1.1),
      color:Math.random()<.35?'#ffffff':col.top
    });
  }
};

MidiRollController.prototype.updateParticles=function(list,dt){
  for(var i=list.length-1;i>=0;i--){
    var p=list[i];p.life-=p.decay*dt;
    if(p.life<=0){list.splice(i,1);continue;}
    if(p.type==='ring'){p.r+=p.vr*dt;continue;}
    p.x+=p.vx*dt;p.y+=p.vy*dt;
    if(p.type==='sparks')p.vy+=210*dt;
    else if(p.type==='dust')p.vx+=(Math.random()-.5)*18*dt;
    else{p.vx*=.97;p.vy*=.985;}
  }
};

MidiRollController.prototype.renderFrame=function(c,w,h,opts){
  var v=this.vfx,pal=PALETTES[v.palette]||PALETTES.amber,gm=v.glow/100,lay=this.layoutKeys(w,h),pad=v.padding;
  var dir=opts.dir||'floating',pxPerMs=(v.speed*(h/620))/1000,kbY=lay.kbY,i;
  // Background (with subtle trail smear)
  if(opts.clearAlpha<1){c.fillStyle='rgba('+hex2rgb(pal.bg).join(',')+','+opts.clearAlpha+')';c.fillRect(0,0,w,h);}
  else{
    var bg=c.createLinearGradient(0,0,0,kbY);bg.addColorStop(0,pal.bg);bg.addColorStop(1,pal.bg2);
    c.fillStyle=bg;c.fillRect(0,0,w,h);
  }
  // Ambient key-range hairline grid & C-octave guides
  if(v.grid){
    c.save();c.strokeStyle='rgba(255,255,255,0.045)';c.lineWidth=1;
    var step=Math.max(48,Math.round(v.speed*.35)),off=(opts.gridTime*pxPerMs)%step;
    var gy;
    if(dir==='falling')for(gy=(kbY-off)%step;gy<kbY;gy+=step){c.beginPath();c.moveTo(0,gy);c.lineTo(w,gy);c.stroke();}
    else for(gy=kbY-off;gy>0;gy-=step){c.beginPath();c.moveTo(0,gy);c.lineTo(w,gy);c.stroke();}
    c.strokeStyle='rgba(255,255,255,0.055)';
    for(var gn=lay.lo;gn<=lay.hi;gn++){if(m12(gn)===0&&lay.map[gn]){c.beginPath();c.moveTo(lay.map[gn].x,0);c.lineTo(lay.map[gn].x,kbY);c.stroke();}}
    c.restore();
  }
  // Sustain pedal ribbon
  if(v.sustainLine){
    c.save();c.fillStyle=pal.glow;
    for(i=0;i<opts.pedals.length;i++){
      var pd=opts.pedals[i],py1,py2;
      if(dir==='falling'){py2=kbY-(pd.start-opts.time)*pxPerMs;py1=kbY-(pd.end-opts.time)*pxPerMs;}
      else{py1=kbY-(opts.time-pd.start)*pxPerMs;py2=kbY-(opts.time-pd.end)*pxPerMs;}
      if(py2<0||py1>kbY)continue;
      c.globalAlpha=.06;c.fillRect(0,Math.max(0,py1),w,Math.min(kbY,py2)-Math.max(0,py1));
    }
    c.restore();
  }
  // Note bars
  c.save();c.beginPath();c.rect(0,0,w,kbY);c.clip();
  for(i=0;i<opts.bars.length;i++){
    var b=opts.bars[i],k=lay.map[b.note];if(!k)continue;
    var yTop,yBot;
    if(dir==='falling'){yBot=kbY-(b.start-opts.time)*pxPerMs;yTop=kbY-(b.end-opts.time)*pxPerMs;}
    else{yTop=kbY-(opts.time-b.start)*pxPerMs;yBot=kbY-(opts.time-b.end)*pxPerMs;}
    if(yTop>yBot){var tmpY=yTop;yTop=yBot;yBot=tmpY;}
    if(yBot<0||yTop>kbY)continue;
    var drawTop=Math.max(-20,yTop),drawBot=Math.min(kbY+2,yBot),bh=Math.max(4,drawBot-drawTop);
    var bx=k.x+pad,bw=Math.max(3,k.w-pad*2),rad=Math.min(6,bw*.35,bh*.45);
    var col=this.noteColor(b.vel),active=(opts.time>=b.start&&opts.time<=b.end);
    if(gm>.08&&(active||v.glow>=50)){c.shadowColor=col.glow;c.shadowBlur=(active?18:9)*gm*(.5+b.vel*.6);}
    else c.shadowBlur=0;
    var grad=c.createLinearGradient(0,drawBot,0,drawTop);
    if(dir==='falling'){grad.addColorStop(0,active?'#ffffff':col.top);grad.addColorStop(.35,col.base);grad.addColorStop(1,col.base);}
    else{grad.addColorStop(0,col.top);grad.addColorStop(.45,col.base);grad.addColorStop(1,col.base);}
    c.fillStyle=grad;
    c.globalAlpha=active?1:(.78+b.vel*.2);
    c.beginPath();if(c.roundRect)c.roundRect(bx,drawTop,bw,bh,rad);else c.rect(bx,drawTop,bw,bh);c.fill();
    // Crisp specular edge highlight
    c.shadowBlur=0;c.globalAlpha=.32;c.fillStyle='#ffffff';
    c.fillRect(bx+1.5,drawTop+1,Math.max(1,bw-3),Math.min(2,bh*.25));
    // Subtle note label on wider bars
    if(v.labels&&bw>=15&&bh>=18){
      c.globalAlpha=.9;c.fillStyle='#14110e';c.font='600 '+Math.min(10.5,Math.round(bw*.5))+'px "IBM Plex Mono",monospace';
      c.textAlign='center';c.fillText(E.prettyAccidental(E.spellNote(m12(b.note),'auto')),bx+bw*.5,Math.min(drawBot-5,drawTop+bh*.5+3.5));
    }
  }
  c.restore();

  // Strike line glow
  if(gm>.05){
    var sl=c.createLinearGradient(0,kbY-8,0,kbY+2);sl.addColorStop(0,'rgba(0,0,0,0)');sl.addColorStop(1,'rgba('+hex2rgb(pal.glow).join(',')+','+Math.min(.45,.26*gm)+')');
    c.fillStyle=sl;c.fillRect(0,kbY-8,w,10);
  }

  // Particles
  var ps=opts.particles||[];
  c.save();c.globalCompositeOperation='lighter';
  for(i=0;i<ps.length;i++){
    var p=ps[i];c.globalAlpha=Math.max(0,p.life);
    if(p.type==='ring'){c.strokeStyle=p.color;c.lineWidth=1.8;c.beginPath();c.arc(p.x,p.y,p.r,Math.PI,0);c.stroke();}
    else if(p.type==='comet'||p.type==='sparks'){c.strokeStyle=p.color;c.lineWidth=p.sz*.75;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*.032,p.y-p.vy*.032);c.stroke();}
    else{c.fillStyle=p.color;c.beginPath();c.arc(p.x,p.y,p.sz,0,Math.PI*2);c.fill();}
  }
  c.restore();

  // Piano keyboard (white keys, then black keys)
  c.fillStyle='#0c0c0a';c.fillRect(0,kbY,w,lay.kbH);
  var keyPress=opts.keyPress||{},keyGlow=opts.keyGlow||{};
  for(i=0;i<lay.whites.length;i++){
    var wm=lay.whites[i],wk=lay.map[wm],pr=keyPress[wm]||0,gl=keyGlow[wm]||0,colW=this.noteColor(gl||.6);
    var wg=c.createLinearGradient(0,kbY,0,h);
    if(pr>.08){wg.addColorStop(0,colW.top);wg.addColorStop(.55,colW.base);wg.addColorStop(1,'#c8c0b0');}
    else{wg.addColorStop(0,'#ded8cc');wg.addColorStop(.08,'#f3efe6');wg.addColorStop(1,'#cfc8ba');}
    c.fillStyle=wg;c.fillRect(wk.x+.5,kbY+pr*2.5,wk.w-1,wk.h-pr*2.5-1);
    if(v.keyLight&&gl>.04&&gm>.05){
      c.save();c.fillStyle=colW.glow;c.globalAlpha=gl*.42*gm;c.fillRect(wk.x+.5,kbY,wk.w-1,wk.h*.6);c.restore();
    }
    if(v.labels&&m12(wm)===0&&wk.w>=10){
      c.fillStyle='#6f6a5f';c.font='500 '+Math.min(9.5,Math.max(7,wk.w*.45))+'px "IBM Plex Mono",monospace';
      c.textAlign='center';c.fillText('C'+(Math.floor(wm/12)-1),wk.x+wk.w*.5,h-7);
    }
  }
  for(var bm=lay.lo;bm<=lay.hi;bm++){
    if(!BLK[m12(bm)]||!lay.map[bm])continue;
    var bk=lay.map[bm],bp=keyPress[bm]||0,bg2=keyGlow[bm]||0,colB=this.noteColor(bg2||.6);
    c.fillStyle=bp>.08?colB.base:'#1f1e1a';
    c.fillRect(bk.x,kbY,bk.w,bk.h-2+bp*1.5);
    c.fillStyle='rgba(255,255,255,0.08)';c.fillRect(bk.x+1.5,kbY+1.5,Math.max(1,bk.w-3),bk.h-9);
    if(v.keyLight&&bg2>.04&&gm>.05){
      c.save();c.fillStyle=colB.glow;c.globalAlpha=bg2*.5*gm;c.fillRect(bk.x,kbY+bk.h*.4,bk.w,bk.h*.6);c.restore();
    }
  }
  // Hairline strike divider
  c.fillStyle=opts.pedalDown?pal.glow:'rgba(255,255,255,0.22)';
  c.fillRect(0,kbY-1,w,opts.pedalDown?2:1);
  // Subtle watermark / chord HUD on export canvas
  if(opts.chordText){
    c.save();c.font='700 '+Math.round(Math.min(w,h)*.065)+'px "Space Grotesk",sans-serif';
    c.textAlign='center';c.fillStyle='rgba(236,231,221,0.9)';c.shadowColor='rgba(0,0,0,0.65)';c.shadowBlur=14;
    c.fillText(opts.chordText,w*.5,Math.max(46,h*.09));c.restore();
  }
  if(opts.watermark){
    c.save();c.font='500 '+Math.max(11,Math.round(w*.011))+'px "IBM Plex Mono",monospace';
    c.textAlign='right';c.fillStyle='rgba(236,231,221,0.42)';
    c.fillText('midiking.pages.dev',w-18,h-Math.round(lay.kbH)-12);c.restore();
  }
};

MidiRollController.prototype.tick=function(now){
  if(!this.active||!this.ctx)return;
  var dt=Math.min(.05,Math.max(.004,(now-this.lastFrame)/1000));this.lastFrame=now;
  var dpr=Math.min(2,window.devicePixelRatio||1),w=this.cv.clientWidth||800,h=this.cv.clientHeight||420;
  if(this.cv.width!==Math.round(w*dpr)||this.cv.height!==Math.round(h*dpr)){this.cv.width=Math.round(w*dpr);this.cv.height=Math.round(h*dpr);}
  this.ctx.setTransform(dpr,0,0,dpr,0,0);

  var bars=[],pedals=[],tNow=now,pedalDown=false,activeNotes=[];
  if(this.mode==='live'){
    var hk=Object.keys(this.liveHeld),i;
    for(i=0;i<this.liveHist.length;i++)bars.push({note:this.liveHist[i].note,vel:this.liveHist[i].vel,start:this.liveHist[i].startMs,end:this.liveHist[i].endMs});
    for(i=0;i<hk.length;i++){var hb=this.liveHeld[hk[i]];bars.push({note:hb.note,vel:hb.vel,start:hb.startMs,end:now});activeNotes.push(hb.note);}
    for(i=0;i<this.livePedals.length;i++)pedals.push({start:this.livePedals[i].startMs,end:this.livePedals[i].endMs});
    if(this.livePedalOpen!==null)pedals.push({start:this.livePedalOpen,end:now});
    pedalDown=this.livePedal;
    if(this.recording)this.$('rollRecTimer').textContent=fmtTime(now-this.recStart);
  }else{
    var take=this.getTake();
    if(take){
      if(this.playing){
        var prevT=this.playTime;this.playTime+=dt*1000*this.playSpeed;
        for(var ni=0;ni<take.notes.length;ni++){
          var nt=take.notes[ni];
          if(nt.start>prevT&&nt.start<=this.playTime){
            this.keyPress[nt.note]=1;this.keyGlow[nt.note]=Math.min(1,.55+nt.vel*.55);
            this.spawnBurst(nt.note,nt.vel,w,h,this.playDir);
            if(this.audioOn)this.inp.playNote(nt.note,Math.min(.22,.08+nt.vel*.14),Math.max(.18,(nt.end-nt.start)/1000+.22),0);
          }
        }
        if(this.playTime>=take.duration){this.playTime=take.duration;this.playing=false;this.updateButtons();}
        this.$('rollScrub').value=take.duration?Math.round((this.playTime/take.duration)*1000):0;
        this.$('rollTimeCur').textContent=fmtTime(this.playTime);
      }
      tNow=this.playTime;bars=take.notes;pedals=take.pedals;
      for(var ai=0;ai<take.notes.length;ai++)if(take.notes[ai].start<=tNow&&take.notes[ai].end>=tNow)activeNotes.push(take.notes[ai].note);
      for(var pi=0;pi<take.pedals.length;pi++)if(take.pedals[pi].start<=tNow&&take.pedals[pi].end>=tNow)pedalDown=true;
    }
  }

  // Decay visual key bounces smoothly
  for(var km=21;km<=108;km++){
    var held=activeNotes.indexOf(km)!==-1;
    this.keyPress[km]=held?Math.max(.85,this.keyPress[km]||0):Math.max(0,(this.keyPress[km]||0)-dt*6.5);
    this.keyGlow[km]=held?Math.max(.75,this.keyGlow[km]||0):Math.max(0,(this.keyGlow[km]||0)-dt*2.4);
    if(held&&this.vfx.particles!=='clean'&&this.vfx.particles!=='rings'&&this.vfx.glow>15&&this.particles.length<400&&Math.random()<.22){
      var hLay=this.layoutKeys(w,h),hKey=hLay.map[km];
      if(hKey){var hCol=this.noteColor(this.keyGlow[km]||.6);this.particles.push({type:this.vfx.particles==='dust'?'dust':'sparks',x:hKey.x+Math.random()*hKey.w,y:hLay.kbY-2,vx:(Math.random()-.5)*42,vy:-(55+Math.random()*95),sz:1.3+Math.random()*1.6,life:.75,decay:1.4,color:Math.random()<.3?'#ffffff':hCol.top});}
    }
  }
  this.updateParticles(this.particles,dt);

  // Live chord label HUD
  var rc=new Float32Array(12),loN=128;
  for(var a=0;a<activeNotes.length;a++){rc[m12(activeNotes[a])]=1;if(activeNotes[a]<loN)loN=activeNotes[a];}
  var ch=activeNotes.length>=2?this.chordDet.detect(rc,{exactPc:loN<128?m12(loN):null},{melodyFilter:'balanced',allowRootless:true,vocabulary:'advanced'},now):null;
  this.$('rollChordReadout').textContent=ch?E.formatChord(ch,{vocabulary:'advanced'}).full:'—';
  this.$('rollActiveCount').textContent=activeNotes.length+(activeNotes.length===1?' NOTE':' NOTES');
  this.$('rollPedalBadge').classList.toggle('hidden',!pedalDown);

  var clearA=Math.max(.18,1-(this.vfx.trail/100)*.78);
  this.renderFrame(this.ctx,w,h,{dir:this.mode==='live'?'floating':this.playDir,bars:bars,pedals:pedals,time:tNow,gridTime:tNow,pedalDown:pedalDown,keyPress:this.keyPress,keyGlow:this.keyGlow,particles:this.particles,clearAlpha:clearA});
};

// Export modal + true MP4/WebM MediaRecorder pipeline
MidiRollController.prototype.openExport=function(){
  if(!this.getTake())return;
  var fmt=pickMime();this.$('expFormatInfo').textContent=fmt.label;
  this.$('expMode').value=this.playDir;
  this.$('expProgressWrap').classList.add('hidden');this.$('expDownloadAgainBtn').classList.add('hidden');
  this.$('startExportBtn').disabled=false;
  this.$('exportModal').classList.remove('hidden');this.$('exportBackdrop').classList.remove('hidden');
};
MidiRollController.prototype.closeExport=function(){
  this.$('exportModal').classList.add('hidden');this.$('exportBackdrop').classList.add('hidden');
};
MidiRollController.prototype.triggerDownload=function(blob,name){
  var url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(function(){URL.revokeObjectURL(url);},2500);
};
MidiRollController.prototype.runExport=function(){
  var s=this,take=this.getTake();if(!take||this.exporting)return;
  var res=this.$('expRes').value.split('x'),ew=Number(res[0]),eh=Number(res[1]);
  var fps=Number(this.$('expFps').value)||60,dir=this.$('expMode').value;
  var withAudio=this.$('expAudio').checked,watermark=this.$('expWatermark').checked,showChord=this.$('expChordHud').checked;
  var fmt=pickMime(),oc=document.createElement('canvas');oc.width=ew;oc.height=eh;var octx=oc.getContext('2d');
  var leadIn=dir==='falling'?1600:350,tail=1400,totalMs=take.duration+leadIn+tail;

  var stream=oc.captureStream(fps);
  if(withAudio){
    this.inp.ensureSynthBus();
    if(this.inp.audioDest&&this.inp.audioDest.stream){
      var atr=this.inp.audioDest.stream.getAudioTracks();
      if(atr.length)stream.addTrack(atr[0]);
    }
  }
  var mOpts=fmt.mime?{mimeType:fmt.mime,videoBitsPerSecond:ew>=1920?6500000:4000000}:{videoBitsPerSecond:4000000};
  var rec;
  try{rec=new MediaRecorder(stream,mOpts);}catch(e){rec=new MediaRecorder(stream);}
  var chunks=[];
  rec.ondataavailable=function(ev){if(ev.data&&ev.data.size>0)chunks.push(ev.data);};

  this.exporting=true;this.exportCancel=false;this.playing=false;
  this.$('startExportBtn').disabled=true;this.$('expProgressWrap').classList.remove('hidden');
  this.$('expStatusText').textContent='Recording '+fmt.ext.toUpperCase()+' ('+ew+'×'+eh+' @ '+fps+'fps)...';

  var ePress={},eGlow={},eParts=[],eChord=new E.ChordDetector(),lastT=-9999,startedWall=performance.now();
  rec.onstop=function(){
    s.exporting=false;s.$('startExportBtn').disabled=false;
    if(s.exportCancel){s.$('expStatusText').textContent='Cancelled';return;}
    var blob=new Blob(chunks,{type:fmt.mime||'video/'+fmt.ext});
    var fname='midiking-'+take.id+'-'+dir+'.'+fmt.ext;
    s.lastExportBlob=blob;s.lastExportName=fname;
    s.$('expStatusText').textContent='Done · '+(blob.size/1048576).toFixed(2)+' MB';
    s.$('expPctText').textContent='100%';s.$('expProgFill').style.width='100%';
    s.$('expDownloadAgainBtn').classList.remove('hidden');
    s.triggerDownload(blob,fname);
  };
  rec.start(100);

  function step(){
    if(s.exportCancel){try{rec.stop();}catch(e){}return;}
    var elapsed=performance.now()-startedWall,t=elapsed-leadIn;
    var pct=Math.min(100,Math.round((elapsed/totalMs)*100));
    s.$('expPctText').textContent=pct+'%';s.$('expProgFill').style.width=pct+'%';
    var dt=.016,active=[],pd=false;
    for(var i=0;i<take.notes.length;i++){
      var nt=take.notes[i];
      if(nt.start>lastT&&nt.start<=t){
        ePress[nt.note]=1;eGlow[nt.note]=Math.min(1,.55+nt.vel*.55);
        s.spawnBurst(nt.note,nt.vel,ew,eh,dir,eParts);
        if(withAudio)s.inp.playNote(nt.note,Math.min(.22,.08+nt.vel*.14),Math.max(.18,(nt.end-nt.start)/1000+.22),0);
      }
      if(nt.start<=t&&nt.end>=t)active.push(nt.note);
    }
    for(var p=0;p<take.pedals.length;p++)if(take.pedals[p].start<=t&&take.pedals[p].end>=t)pd=true;
    for(var km=21;km<=108;km++){
      var held=active.indexOf(km)!==-1;
      ePress[km]=held?Math.max(.85,ePress[km]||0):Math.max(0,(ePress[km]||0)-dt*6.5);
      eGlow[km]=held?Math.max(.75,eGlow[km]||0):Math.max(0,(eGlow[km]||0)-dt*2.4);
    }
    s.updateParticles(eParts,dt);
    var cText='';
    if(showChord&&active.length>=2){
      var rc=new Float32Array(12),lo=128;for(var a=0;a<active.length;a++){rc[m12(active[a])]=1;if(active[a]<lo)lo=active[a];}
      var cd=eChord.detect(rc,{exactPc:lo<128?m12(lo):null},{melodyFilter:'balanced',allowRootless:true,vocabulary:'advanced'},elapsed);
      if(cd)cText=E.formatChord(cd,{vocabulary:'advanced'}).full;
    }
    s.renderFrame(octx,ew,eh,{dir:dir,bars:take.notes,pedals:take.pedals,time:t,gridTime:elapsed,pedalDown:pd,keyPress:ePress,keyGlow:eGlow,particles:eParts,clearAlpha:1,watermark:watermark,chordText:cText});
    lastT=t;
    if(elapsed<totalMs)requestAnimationFrame(step);
    else setTimeout(function(){try{rec.stop();}catch(e){}},120);
  }
  requestAnimationFrame(step);
};

g.MIDIKingRoll={MidiRollController:MidiRollController};
})(window);