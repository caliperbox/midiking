(function(){
'use strict';
var E=window.MonichordEngine,I=window.MonichordInput,V=window.MonichordVoicings,S=window.MonichordSongs;
var SKEY='midiking_settings_v1',LEGACY_SKEY='monichord_settings_v1';
var DEF={autoFullscreen:true,inputPriority:'auto',midiDeviceId:'all',midiChannel:0,velocityFloor:10,sustainPedal:true,midiReleaseMs:120,micDeviceId:'',micGain:1,noiseGateDb:-52,fftSize:8192,vocabulary:'advanced',enharmonic:'auto',melodyFilter:'balanced',smoothingMs:85,hysteresis:.12,bassWeight:1,refPitch:440,transpose:0,allowRootless:true,theme:'dark',diagramMode:'piano',diagramLabels:'notes',guitarOrientation:'auto',guitarTuning:'standard',leftHanded:false,matchChime:true,keyClickAudio:true,matchMode:'smart',holdMs:110,ignoreSlash:false,loopSong:false};
function loadSet(){try{var r=localStorage.getItem(SKEY)||localStorage.getItem(LEGACY_SKEY);var o=r?Object.assign({},DEF,JSON.parse(r)):Object.assign({},DEF);if(!o.diagramMode)o.diagramMode='piano';return o;}catch(e){return Object.assign({},DEF);}}
function saveSet(s){try{localStorage.setItem(SKEY,JSON.stringify(s));}catch(e){}}
function $(id){return document.getElementById(id);}
function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

var st={settings:loadSet(),mode:'monitor',cpMode:'practice',karStarted:false,karPressed:false,karHeldKey:false,songs:S.loadSongs(),activeSongId:null,parsed:null,songIdx:0,songTr:0,complete:false,startedAt:0,times:[],holdAt:0,liveChord:null,liveChroma:new Float32Array(12),liveBass:null,activeNotes:[],hist:[],lastKey:'',gvIdx:0,gvCount:0,lastDiagSig:'',lastPianoNotes:[],lastGuitarNotes:[]};
st.activeSongId=st.songs.length?st.songs[0].id:null;
if(st.activeSongId)st.parsed=S.parseSongText(st.songs[0].raw);

var ctx=$('chromaCanvas').getContext('2d');
var det=new E.ChordDetector();
var inp=new I.InputManager({onSourceChange:renderSignal,onDevicesChange:fillDevices});
var roll=new window.MIDIKingRoll.MidiRollController(inp);
var exCtrl=new window.MIDIKingExercise.ExerciseController(inp,function(){return st.settings;});
var kar=new window.MIDIKingKaraoke.KaraokeSynth(function(){return Number(st.settings.refPitch||440);});
if(kar.cfg.enabled)st.cpMode='karaoke';

for(var ch=1;ch<=16;ch++){var o=document.createElement('option');o.value=String(ch);o.textContent='Channel '+ch;$('setMidiChannel').appendChild(o);}

function applyTheme(){
  document.documentElement.setAttribute('data-theme',st.settings.theme);
  var mt=document.querySelector('meta[name="theme-color"]');
  if(mt)mt.setAttribute('content',st.settings.theme==='light'?'#ece7dc':'#141412');
}
function gOri(){var p=st.settings.guitarOrientation;return(p==='vertical'||p==='horizontal')?p:(window.innerWidth>=980?'horizontal':'vertical');}
function getSong(){for(var i=0;i<st.songs.length;i++)if(st.songs[i].id===st.activeSongId)return st.songs[i];return st.songs[0]||null;}
function curEv(){return(st.parsed&&st.parsed.events.length&&st.songIdx<st.parsed.events.length)?st.parsed.events[st.songIdx]:null;}
function curTarget(){var e=curEv();return e?E.transposeChord(e.chord,st.songTr):null;}
function dispChord(){return st.mode==='practice'?curTarget():st.liveChord;}
function isKaraoke(){return st.mode==='practice'&&st.cpMode==='karaoke';}

function syncUI(){
  var s=st.settings;applyTheme();
  $('complexityLabel').textContent=s.vocabulary==='base'?'BASE':'ADV';
  $('diagramLegendBtn').textContent=s.diagramLabels==='notes'?'NOTES':(s.diagramLabels==='intervals'?'INTV':(s.diagramLabels==='both'?'ALL':'CLEAN'));
  $('latencyReadout').textContent='A4 '+s.refPitch+'Hz'+(s.transpose?(' · '+(s.transpose>0?'+':'')+s.transpose+'st'):'');
  $('setInputPriority').value=s.inputPriority;$('setMidiDevice').value=s.midiDeviceId;$('setMidiChannel').value=String(s.midiChannel);
  $('setVelocityFloor').value=s.velocityFloor;$('valVelocityFloor').textContent=s.velocityFloor;
  $('setSustainPedal').checked=Boolean(s.sustainPedal);
  $('setMidiReleaseMs').value=s.midiReleaseMs;$('valMidiReleaseMs').textContent=s.midiReleaseMs+' ms';
  $('setMicDevice').value=s.micDeviceId;$('setMicGain').value=s.micGain;$('valMicGain').textContent=Number(s.micGain).toFixed(1)+'×';
  $('setNoiseGate').value=s.noiseGateDb;$('valNoiseGate').textContent=s.noiseGateDb+' dB';
  $('setFftSize').value=String(s.fftSize);$('setVocabulary').value=s.vocabulary;$('setEnharmonic').value=s.enharmonic;
  $('setMelodyFilter').value=s.melodyFilter;$('setSmoothing').value=s.smoothingMs;$('valSmoothing').textContent=s.smoothingMs+' ms';
  $('setHysteresis').value=s.hysteresis;$('valHysteresis').textContent=Number(s.hysteresis).toFixed(2);
  $('setBassWeight').value=s.bassWeight;$('valBassWeight').textContent=Number(s.bassWeight).toFixed(1)+'×';
  $('setRefPitch').value=s.refPitch;$('valRefPitch').textContent=s.refPitch+' Hz';
  $('setTranspose').value=s.transpose;$('valTranspose').textContent=(s.transpose>0?'+':'')+s.transpose+' st';
  $('setRootless').checked=Boolean(s.allowRootless);$('setTheme').value=s.theme;$('setDiagramLabels').value=s.diagramLabels;
  $('setGuitarOrientation').value=s.guitarOrientation;$('setGuitarTuning').value=s.guitarTuning;$('setLeftHanded').checked=Boolean(s.leftHanded);
  $('setMatchChime').checked=Boolean(s.matchChime);$('setKeyClickAudio').checked=Boolean(s.keyClickAudio);
  $('setMatchMode').value=s.matchMode;$('setHoldMs').value=s.holdMs;$('valHoldMs').textContent=s.holdMs+' ms';
  $('setIgnoreSlash').checked=Boolean(s.ignoreSlash);$('setLoopSong').checked=Boolean(s.loopSong);$('setAutoFullscreen').checked=Boolean(s.autoFullscreen);
  document.querySelectorAll('.seg-btn[data-diagram]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-diagram')===s.diagramMode);});
  $('pianoDiagramBox').classList.toggle('hidden',s.diagramMode!=='piano'&&s.diagramMode!=='both');
  $('guitarDiagramBox').classList.toggle('hidden',s.diagramMode!=='guitar'&&s.diagramMode!=='both');
  $('diagramOffPlaceholder').classList.toggle('hidden',s.diagramMode!=='off');
  $('voicingCycleBtn').classList.toggle('hidden',s.diagramMode!=='guitar'&&s.diagramMode!=='both');
  inp.updateConfig(s);st.lastDiagSig='';renderAll();
}

function fillDevices(devs){
  var ms=$('setMidiDevice');ms.innerHTML='<option value="all">All connected</option>';
  devs.midi.forEach(function(d){var o=document.createElement('option');o.value=d.id;o.textContent=d.name;ms.appendChild(o);});
  ms.value=st.settings.midiDeviceId;
  var mc=$('setMicDevice');mc.innerHTML='<option value="">System default</option>';
  devs.mic.forEach(function(d){var o=document.createElement('option');o.value=d.id;o.textContent=d.name;mc.appendChild(o);});
  mc.value=st.settings.micDeviceId;
}

function updateRollLock(){
  var hasM=inp.hasMIDI(),btn=$('modeRollBtn');
  if(!btn)return;
  var stay=(st.mode==='roll');
  btn.disabled=!hasM&&!stay;
  btn.setAttribute('aria-disabled',String(btn.disabled));
  btn.classList.toggle('mode-tab-locked',!hasM);
  btn.title=hasM?'MIDI Roll visualizer &amp; MP4 recorder':'Connect a MIDI device to unlock MIDI Roll';
  if(roll)roll.setMidiConnected(hasM);
}
function renderSignal(info){
  updateRollLock();
  info=info||inp.getStatus();
  $('signalLed').setAttribute('data-state',info.error?'error':(info.source==='midi'?'midi':(info.source==='mic'?'mic':'idle')));
  if(info.source==='midi'){$('signalSourceText').textContent='MIDI';$('inputActionBtn').textContent=info.micActive?'Stop Mic':'Use Mic';$('inputActionBtn').classList.remove('hw-btn-accent');}
  else if(info.source==='mic'){$('signalSourceText').textContent='MIC LIVE';$('inputActionBtn').textContent='Stop Mic';$('inputActionBtn').classList.remove('hw-btn-accent');}
  else{$('signalSourceText').textContent='STANDBY';$('inputActionBtn').textContent=info.micActive?'Stop Mic':'Enable Mic';$('inputActionBtn').classList.add('hw-btn-accent');}
  $('signalDetailText').textContent=info.detail;
}

function setMode(m){
  if(m==='roll'&&!inp.hasMIDI()&&!roll.getTake())return;
  st.mode=m;var pr=(m==='practice'),rl=(m==='roll'),mo=(m==='monitor'),ex=(m==='exercise');
  $('modeMonitorBtn').classList.toggle('active',mo);$('modeMonitorBtn').setAttribute('aria-selected',String(mo));
  $('modePracticeBtn').classList.toggle('active',pr);$('modePracticeBtn').setAttribute('aria-selected',String(pr));
  $('modeRollBtn').classList.toggle('active',rl);$('modeRollBtn').setAttribute('aria-selected',String(rl));
  $('modeExerciseBtn').classList.toggle('active',ex);$('modeExerciseBtn').setAttribute('aria-selected',String(ex));
  $('chordPanel').classList.toggle('hidden',rl||ex);$('diagramPanel').classList.toggle('hidden',rl||ex);
  $('rollStage').classList.toggle('hidden',!rl);$('exStage').classList.toggle('hidden',!ex);
  document.querySelector('.stage').classList.toggle('roll-active',rl);
  document.querySelector('.stage').classList.toggle('ex-active',ex);
  exCtrl.setActive(ex);
  $('practiceHeader').classList.toggle('hidden',!pr);$('practiceTape').classList.toggle('hidden',!pr);
  $('matchBarTrack').classList.toggle('hidden',!pr);$('lyricLineDisplay').classList.toggle('hidden',!pr);
  var karOn=(pr&&st.cpMode==='karaoke');
  $('practiceMatchRow').classList.toggle('hidden',!pr||karOn);$('monitorHistoryRow').classList.toggle('hidden',pr);
  $('karaokeBar').classList.toggle('hidden',!karOn);$('karaokeCueRow').classList.toggle('hidden',!karOn);
  document.querySelector('.chord-readout-wrap').classList.toggle('karaoke-tap-zone',karOn);
  if(!karOn)kar.releaseAll(0.14);
  st.holdAt=0;st.lastDiagSig='';$('matchBarFill').style.width='0%';
  roll.setActive(rl);updateRollLock();
  if(pr&&st.parsed&&st.songIdx===0)st.startedAt=performance.now();
  if(!rl&&!ex)renderAll();
}

function flash(cls){
  var p=$('chordPanel');p.classList.remove(cls);void p.offsetWidth;p.classList.add(cls);
}

function renderTape(){
  var tape=$('practiceTape'),evs=st.parsed?st.parsed.events:[];
  if(!evs.length){tape.innerHTML='<span class="muted-readout mono">Import a song to begin</span>';return;}
  var h='';
  for(var i=0;i<evs.length;i++){
    var f=E.formatChord(E.transposeChord(evs[i].chord,st.songTr),{vocabulary:'advanced',enharmonic:st.settings.enharmonic});
    h+='<button type="button" class="tape-item'+(i<st.songIdx?' done':(i===st.songIdx?' current':''))+'" data-idx="'+i+'">'+esc(f.full)+'</button>';
  }
  tape.innerHTML=h;
  var cur=tape.querySelector('.current');
  if(cur)cur.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});
}

function syncKaraokeUI(){
  var c=kar.cfg;
  $('cpSubPracticeBtn').classList.toggle('active',st.cpMode==='practice');
  $('cpSubKaraokeBtn').classList.toggle('active',st.cpMode==='karaoke');
  $('karInstrument').value=c.instrument;$('karHitMode').value=c.hitMode;$('karStrum').value=c.strum;
  $('karDecay').value=c.decay;$('valKarDecay').textContent=Number(c.decay).toFixed(1)+'s';
  $('karRelease').value=c.release;$('valKarRelease').textContent=Number(c.release).toFixed(2)+'s';
  $('karAttack').value=c.attack;$('valKarAttack').textContent=Math.round(Number(c.attack)*1000)+'ms';
  $('karVolume').value=c.volume;$('valKarVolume').textContent=Math.round(Number(c.volume)*100)+'%';
  $('karReverb').value=c.reverb;$('valKarReverb').textContent=Math.round(Number(c.reverb)*100)+'%';
  $('karOctave').value=String(c.octave);$('karCutPrev').checked=Boolean(c.cutPrev);
}
function setCpMode(sub){
  st.cpMode=sub;kar.setConfig({enabled:sub==='karaoke'});
  st.karStarted=false;st.holdAt=0;st.lastDiagSig='';
  if(sub!=='karaoke')kar.releaseAll(0.12);
  syncKaraokeUI();
  setMode(st.mode);
}
function playChordKaraoke(chord){
  if(!chord)return;
  var notes=(st.settings.diagramMode==='guitar'&&st.lastGuitarNotes.length)?st.lastGuitarNotes:V.buildPianoVoicing(chord);
  kar.triggerChord(notes);
}
function spawnKaraokeRipple(ev){
  var zone=document.querySelector('.chord-readout-wrap');
  if(!zone)return;
  var rect=zone.getBoundingClientRect();
  var x=(ev&&ev.clientX!=null)?(ev.clientX-rect.left):(rect.width/2);
  var y=(ev&&ev.clientY!=null)?(ev.clientY-rect.top):(rect.height/2);
  var r=document.createElement('span');
  r.className='karaoke-ripple';
  var sz=Math.max(120,Math.min(rect.width,rect.height)*0.58);
  r.style.width=sz+'px';r.style.height=sz+'px';
  r.style.left=x+'px';r.style.top=y+'px';
  zone.appendChild(r);
  setTimeout(function(){if(r.parentNode)r.parentNode.removeChild(r);},560);
}
function triggerKaraokeTap(ev){
  if(!isKaraoke())return;
  var evs=st.parsed?st.parsed.events:[];
  if(!evs.length)return;
  if(st.complete){restartSong();st.karStarted=true;}
  else if(!st.karStarted){st.karStarted=true;st.startedAt=performance.now();}
  else{
    var now=performance.now();
    if(st.startedAt)st.times.push(now-st.startedAt);
    st.startedAt=now;
    if(st.songIdx+1<evs.length){st.songIdx++;st.gvIdx=0;}
    else if(st.settings.loopSong){st.songIdx=0;st.times=[];st.gvIdx=0;}
    else{st.complete=true;renderAll();return;}
  }
  st.lastDiagSig='';
  renderAll();
  playChordKaraoke(curTarget());
  flash('flash-change');
  spawnKaraokeRipple(ev);
}
function releaseKaraokeTap(){
  if(st.karPressed){st.karPressed=false;document.querySelector('.chord-readout-wrap').classList.remove('is-pressed');}
  if(isKaraoke()&&kar.cfg.hitMode==='hold')kar.releaseAll();
}
function renderAll(){
  var s=st.settings,pr=(st.mode==='practice'),ch=dispChord();
  var fmtOpts={vocabulary:pr?'advanced':s.vocabulary,enharmonic:s.enharmonic};
  var song=getSong();
  if(pr){
    var evs=st.parsed?st.parsed.events:[];
    $('activeSongTitle').textContent=song?song.title:'No Song';
    $('activeSongProgress').textContent=evs.length?(Math.min(st.songIdx+1,evs.length)+'/'+evs.length):'0/0';
    $('songKeyBadge').textContent=(st.songTr>0?'+':'')+st.songTr;
    $('songCompletePanel').classList.toggle('hidden',!st.complete);
    if(st.complete){
      var avg=st.times.length?(st.times.reduce(function(a,b){return a+b;},0)/st.times.length/1000).toFixed(2):'—';
      $('completeStats').textContent=evs.length+' chords · avg '+avg+'s / change';
    }
    var karOn=(st.cpMode==='karaoke');
    $('readoutKicker').textContent=st.complete?'DONE':(karOn?(st.karStarted?'SOUNDING':'TAP TO START'):'PLAY NEXT');
    if(karOn){
      var nxtEv=(!st.complete&&st.parsed&&st.songIdx+(st.karStarted?1:0)<st.parsed.events.length)?st.parsed.events[st.songIdx+(st.karStarted?1:0)]:null;
      var nxtStr=nxtEv?E.formatChord(E.transposeChord(nxtEv.chord,st.songTr),{vocabulary:'advanced',enharmonic:st.settings.enharmonic}).full:'';
      var modeLabel=kar.cfg.hitMode==='hold'?'HOLD':(kar.cfg.hitMode==='latch'?'LATCH':(kar.cfg.hitMode==='staccato'?'SHORT':'TAP'));
      $('karaokeHintText').textContent=st.complete?'TAP TO REPLAY':(st.karStarted?(modeLabel+' FOR NEXT'):(modeLabel+' TO START'));
      $('karaokeNextPill').innerHTML=nxtStr?('NEXT → <strong>'+esc(nxtStr)+'</strong>'):(st.complete?'':'END OF SONG');
    }
    $('confidenceReadout').textContent=st.songTr?('TRANSPOSED '+(st.songTr>0?'+':'')+st.songTr+'ST'):'';
    var ev=curEv();
    if(ev&&ev.lyric){
      var ly=ev.lyric,hs=Math.max(0,Math.min(ev.hlStart,ly.length)),he=Math.max(hs,Math.min(ev.hlEnd,ly.length));
      $('lyricLineDisplay').innerHTML=esc(ly.slice(0,hs))+'<span class="lyric-hit">'+esc(ly.slice(hs,he)||ly.slice(hs,hs+1))+'</span>'+esc(ly.slice(he));
    }else $('lyricLineDisplay').textContent='';
    renderTape();
  }else{
    $('songCompletePanel').classList.add('hidden');
    $('readoutKicker').textContent='DETECTED';
    $('confidenceReadout').textContent=ch&&ch.confidence?(ch.confidence+'% CONF'):'';
  }

  var f=E.formatChord(ch,fmtOpts);
  $('primaryChordDisplay').classList.toggle('empty',!ch);
  $('chordRootText').textContent=f.root;$('chordQualityText').textContent=f.quality;$('chordSlashText').textContent=f.slash;

  // Tone chips
  if(ch){
    var chips='';
    for(var i=0;i<ch.intervals.length;i++){
      var pc=E.mod12(ch.root+ch.intervals[i]),nn=E.prettyAccidental(E.spellNote(pc,s.enharmonic,ch.root)),iv=E.INTERVAL_NAMES[ch.intervals[i]]||'';
      chips+='<span class="tone-chip'+(i===0?' is-root':'')+'">'+nn+' <small>'+iv+'</small></span>';
    }
    if(ch.bass!==null&&ch.pitchClasses.indexOf(ch.bass)===-1){
      chips='<span class="tone-chip is-bass">'+E.prettyAccidental(E.spellNote(ch.bass,s.enharmonic,ch.root))+' <small>BASS</small></span>'+chips;
    }
    $('chordNotesList').innerHTML=chips;
    $('alternateChords').innerHTML=(!pr&&ch.alternates&&ch.alternates.length)?ch.alternates.map(function(a){return'<span>'+esc(a)+'</span>';}).join(''):'';
    var bPc=ch.bass!==null?ch.bass:ch.root;
    $('bassReadout').textContent='BASS '+E.prettyAccidental(E.spellNote(bPc,s.enharmonic,ch.root));
    $('voicingSummary').textContent=pr?'TAP DIAGRAM TO HEAR':(ch.intervals.length+' TONES · '+(s.vocabulary==='base'?'BASE':'ADV'));
  }else{
    $('chordNotesList').innerHTML='';$('alternateChords').innerHTML='';
    $('bassReadout').textContent=st.liveBass!==null?('BASS '+E.prettyAccidental(E.spellNote(st.liveBass,s.enharmonic))):'BASS —';
    $('voicingSummary').textContent=inp.activeSource==='none'?'ENABLE MIC OR PLUG MIDI':'LISTENING...';
  }

  // Monitor history
  if(!pr){
    $('monitorHistoryRow').innerHTML=st.hist.map(function(x,i){return(i?'<span class="hist-sep">→</span>':'')+'<span class="hist-chip">'+esc(x)+'</span>';}).join('');
  }

  // Live vs Target in Practice mode
  if(pr){
    var tgt=curTarget(),live=st.liveChord;
    var lf=live?E.formatChord(live,{vocabulary:s.vocabulary,enharmonic:s.enharmonic}):null;
    $('practiceLiveChord').textContent=lf?lf.full:'—';
    var pcs=st.activeNotes.map(function(n){return E.mod12(n+s.transpose);});
    if(!pcs.length)for(var ci=0;ci<12;ci++)if(st.liveChroma[ci]>.32)pcs.push(ci);
    var evM=tgt?E.evaluateMatch(tgt,live,pcs,{matchMode:s.matchMode,ignoreSlash:s.ignoreSlash}):{matched:false,hits:[]};
    $('practiceLiveChord').classList.toggle('matched',evM.matched);
    if(tgt){
      $('practiceToneCompare').innerHTML=tgt.pitchClasses.map(function(pc,idx){
        return'<span class="cmp-tone'+(evM.hits[idx]?' hit':'')+'">'+E.prettyAccidental(E.spellNote(pc,s.enharmonic,tgt.root))+'</span>';
      }).join('');
    }else $('practiceToneCompare').innerHTML='';
  }

  // Clear manual key button
  $('clearManualBtn').classList.toggle('hidden',inp.getManualNotes().length===0);

  // Diagrams (re-render only when chord/live/config signature changes for max FPS!)
  var ori=gOri(),sig=[f.full,s.diagramMode,s.diagramLabels,s.enharmonic,ori,s.guitarTuning,s.leftHanded?1:0,st.gvIdx,st.activeNotes.join(','),s.theme].join('|');
  if(sig!==st.lastDiagSig){
    st.lastDiagSig=sig;
    if(s.diagramMode==='piano'||s.diagramMode==='both'){
      var po=V.renderPianoSVG(ch,{labelMode:s.diagramLabels,enharmonic:s.enharmonic,liveNotes:st.activeNotes});
      $('pianoSvgMount').innerHTML=po.svg;$('pianoRangeLabel').textContent=po.rangeLabel;st.lastPianoNotes=po.notes;
    }
    if(s.diagramMode==='guitar'||s.diagramMode==='both'){
      var go=V.renderGuitarSVG(ch,{tuning:s.guitarTuning,orientation:ori,leftHanded:s.leftHanded,labelMode:s.diagramLabels,enharmonic:s.enharmonic,voicingIndex:st.gvIdx});
      var gm=$('guitarSvgMount');gm.innerHTML=go.svg;gm.classList.toggle('is-vertical',ori==='vertical');gm.classList.toggle('is-horizontal',ori==='horizontal');
      $('guitarTuningLabel').textContent='GUITAR · '+go.tuningLabel;$('guitarPosLabel').textContent=go.posLabel;
      st.gvCount=go.voicingCount;st.lastGuitarNotes=go.notes;
      $('voicingCycleBtn').textContent=go.voicingCount?('V'+((st.gvIdx%go.voicingCount)+1)+'/'+go.voicingCount):'V0';
    }
  }
}

function drawChroma(){
  var cv=$('chromaCanvas'),dpr=Math.min(2,window.devicePixelRatio||1),w=cv.clientWidth||400,h=cv.clientHeight||64;
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  var cs=getComputedStyle(document.documentElement),colLine=cs.getPropertyValue('--line').trim(),colAcc=cs.getPropertyValue('--accent').trim(),colTxt=cs.getPropertyValue('--text-muted').trim(),colText=cs.getPropertyValue('--text-soft').trim();
  var barGap=5,barW=(w-barGap*11)/12,maxH=h-18,ch=dispChord(),rPc=ch?ch.root:null,bPc=ch&&ch.bass!==null?ch.bass:null;
  var tSet={};if(ch)ch.pitchClasses.forEach(function(p){tSet[p]=1;});
  ctx.font='500 10px "IBM Plex Mono",monospace';ctx.textAlign='center';
  for(var i=0;i<12;i++){
    var x=i*(barW+barGap),val=Math.max(0,Math.min(1,st.liveChroma[i]||0)),bh=Math.max(2,val*maxH);
    ctx.fillStyle=colLine;ctx.fillRect(x,0,barW,maxH);
    ctx.fillStyle=(i===rPc||i===bPc)?colAcc:(tSet[i]?colText:'rgba(160,152,138,.45)');
    ctx.fillRect(x,maxH-bh,barW,bh);
    ctx.fillStyle=(i===rPc||i===bPc)?colAcc:colTxt;
    ctx.fillText(E.prettyAccidental(E.spellNote(i,st.settings.enharmonic,rPc)),x+barW/2,h-4);
  }
}

function advanceSong(now){
  var evs=st.parsed?st.parsed.events:[];if(!evs.length)return;
  if(st.startedAt)st.times.push(now-st.startedAt);
  st.startedAt=now;st.holdAt=0;$('matchBarFill').style.width='0%';
  inp.playMatchChime();flash('flash-match');
  if(st.songIdx+1<evs.length){st.songIdx++;st.gvIdx=0;}
  else if(st.settings.loopSong){st.songIdx=0;st.times=[];st.gvIdx=0;}
  else{st.songIdx=evs.length;st.complete=true;}
  st.lastDiagSig='';renderAll();
}

function restartSong(){
  st.songIdx=0;st.complete=false;st.karStarted=false;st.times=[];st.startedAt=performance.now();st.holdAt=0;st.gvIdx=0;st.lastDiagSig='';
  if(isKaraoke())kar.releaseAll(0.1);
  $('matchBarFill').style.width='0%';renderAll();
}

function loop(now){
  var fr=inp.sample(now);
  st.liveChroma=fr.chroma;st.activeNotes=fr.activeNotes;
  $('levelMeterFill').style.width=Math.round(Math.min(1,fr.level)*100)+'%';
  var detected=det.detect(fr.chroma,fr.bassInfo,{melodyFilter:st.settings.melodyFilter,allowRootless:st.settings.allowRootless,bassWeight:st.settings.bassWeight,hysteresis:st.settings.hysteresis,vocabulary:st.mode==='practice'?'advanced':st.settings.vocabulary,enharmonic:st.settings.enharmonic,transpose:st.settings.transpose},now);
  var newKey=detected?detected.key:'';
  var changed=(newKey!==st.lastKey);
  st.liveChord=detected;st.liveBass=(fr.bassInfo&&fr.bassInfo.exactPc!=null)?E.mod12(fr.bassInfo.exactPc+st.settings.transpose):null;
  if(changed){
    st.lastKey=newKey;
    if(st.mode==='monitor'&&detected){
      var f=E.formatChord(detected,{vocabulary:st.settings.vocabulary,enharmonic:st.settings.enharmonic}).full;
      if(st.hist[st.hist.length-1]!==f){st.hist.push(f);if(st.hist.length>7)st.hist.shift();}
      st.gvIdx=0;flash('flash-change');
    }
    renderAll();
  }
  if(isKaraoke()){
    var mf=$('matchBarFill');
    if(kar.sounding){
      if(kar.lastRingEnd===Infinity){mf.style.width='100%';mf.className='match-bar-fill is-latched';}
      else{var rem=Math.max(0,kar.lastRingEnd-now),tot=Math.max(200,kar.cfg.decay*1000);mf.style.width=Math.min(100,(rem/tot)*100)+'%';mf.className='match-bar-fill is-karaoke';}
    }else{mf.style.width='0%';mf.className='match-bar-fill';}
  }else if(st.mode==='practice'&&!st.complete){
    var tgt=curTarget();
    if(tgt){
      var pcs=st.activeNotes.map(function(n){return E.mod12(n+st.settings.transpose);});
      if(!pcs.length)for(var ci=0;ci<12;ci++)if(st.liveChroma[ci]>.32)pcs.push(ci);
      var m=E.evaluateMatch(tgt,detected,pcs,{matchMode:st.settings.matchMode,ignoreSlash:st.settings.ignoreSlash});
      if(m.matched){
        if(!st.holdAt)st.holdAt=now;
        var need=Number(st.settings.holdMs||0),pct=need<=0?100:Math.min(100,((now-st.holdAt)/need)*100);
        $('matchBarFill').style.width=pct+'%';
        if(now-st.holdAt>=need)advanceSong(now);
      }else{st.holdAt=0;$('matchBarFill').style.width='0%';}
      if(changed)renderAll();
    }
  }
  if(st.mode==='roll')roll.tick(now);
  else if(st.mode==='exercise')exCtrl.tick(now,detected,fr.activeNotes);
  else drawChroma();
  requestAnimationFrame(loop);
}

// Drawers & Modals
function toggleDrawer(id,bd,open){$(id).classList.toggle('hidden',!open);$(bd).classList.toggle('hidden',!open);}
function renderSongs(){
  var list=$('songsList');
  list.innerHTML=st.songs.map(function(sg){
    var pr=S.parseSongText(sg.raw),seq=pr.events.slice(0,10).map(function(e){return e.symbol;}).join(' → ')+(pr.events.length>10?' …':'');
    return'<div class="song-card'+(sg.id===st.activeSongId?' active':'')+'" data-id="'+esc(sg.id)+'">'+
      '<div class="song-card-top"><span class="song-card-title">'+esc(sg.title)+'</span><span class="song-card-meta mono">'+pr.events.length+' chords</span></div>'+
      '<div class="song-card-seq mono">'+esc(seq||'Empty')+'</div>'+
      '<div class="song-card-actions"><button type="button" class="hw-btn hw-btn-xs" data-act="play">Practice</button><button type="button" class="hw-btn hw-btn-xs" data-act="edit">Edit</button>'+(st.songs.length>1?'<button type="button" class="hw-btn hw-btn-xs" data-act="del">Delete</button>':'')+'</div></div>';
  }).join('');
}
function selectSong(id){
  var sg=st.songs.find(function(x){return x.id===id;});if(!sg)return;
  st.activeSongId=sg.id;st.parsed=S.parseSongText(sg.raw);st.songTr=0;restartSong();toggleDrawer('songsDrawer','songsBackdrop',false);setMode('practice');
}
var editingId=null;
function openImport(sg){
  editingId=sg?sg.id:null;
  $('importSongTitle').value=sg?sg.title:'';$('importSongArtist').value=sg?sg.artist:'';$('importSongBody').value=sg?sg.raw:'';
  updateImportPreview();toggleDrawer('importModal','importBackdrop',true);
}
function updateImportPreview(){
  var p=S.parseSongText($('importSongBody').value);
  $('importPreviewTokens').textContent=p.events.length?p.events.map(function(e){return e.symbol;}).join(' → '):'No valid chords detected yet';
}

// Events
$('modeMonitorBtn').onclick=function(){setMode('monitor');};
$('modePracticeBtn').onclick=function(){setMode('practice');};
$('modeRollBtn').onclick=function(){if(inp.hasMIDI()||roll.getTake())setMode('roll');};
$('modeExerciseBtn').onclick=function(){setMode('exercise');};
$('complexityToggleBtn').onclick=function(){st.settings.vocabulary=st.settings.vocabulary==='base'?'advanced':'base';saveSet(st.settings);syncUI();};
$('audioPreviewBtn').onclick=function(){var ch=dispChord();if(!ch)return;if(isKaraoke())playChordKaraoke(ch);else inp.playChord(st.settings.diagramMode==='guitar'&&st.lastGuitarNotes.length?st.lastGuitarNotes:V.buildPianoVoicing(ch),.03);};
$('inputActionBtn').onclick=function(){if(inp.micActive){inp.stopMic();}else{st.settings.inputPriority=inp.hasMIDI()?'mic':'auto';saveSet(st.settings);syncUI();inp.startMic();}};
$('settingsBtn').onclick=function(){toggleDrawer('settingsDrawer','settingsBackdrop',true);};
$('closeSettingsBtn').onclick=$('settingsBackdrop').onclick=function(){toggleDrawer('settingsDrawer','settingsBackdrop',false);};
$('resetSettingsBtn').onclick=function(){st.settings=Object.assign({},DEF);saveSet(st.settings);syncUI();};
$('openSongsBtn').onclick=function(){renderSongs();toggleDrawer('songsDrawer','songsBackdrop',true);};
$('closeSongsBtn').onclick=$('songsBackdrop').onclick=function(){toggleDrawer('songsDrawer','songsBackdrop',false);};
$('songsNewBtn').onclick=function(){toggleDrawer('songsDrawer','songsBackdrop',false);openImport(null);};
$('openImportBtn').onclick=function(){openImport(null);};
$('closeImportBtn').onclick=$('cancelImportBtn').onclick=$('importBackdrop').onclick=function(){toggleDrawer('importModal','importBackdrop',false);};
$('importSongBody').oninput=updateImportPreview;
$('importFileInput').onchange=function(e){var f=e.target.files[0];if(!f)return;var r=new FileReader();r.onload=function(){$('importSongBody').value=String(r.result||'');if(!$('importSongTitle').value)$('importSongTitle').value=f.name.replace(/\.[^.]+$/,'');updateImportPreview();};r.readAsText(f);};
$('saveImportBtn').onclick=function(){
  var raw=$('importSongBody').value.trim(),p=S.parseSongText(raw);
  if(!p.events.length){$('importPreviewTokens').textContent='Paste at least one valid chord (e.g. C F G/F Em).';return;}
  var title=$('importSongTitle').value.trim()||p.meta.title||('Song '+(st.songs.length+1)),artist=$('importSongArtist').value.trim()||p.meta.artist||'';
  if(editingId){var ex=st.songs.find(function(x){return x.id===editingId;});if(ex){ex.title=title;ex.artist=artist;ex.raw=raw;}}
  else{var ns={id:'song-'+Date.now(),title:title,artist:artist,raw:raw,createdAt:Date.now()};st.songs.unshift(ns);st.activeSongId=ns.id;}
  S.saveSongs(st.songs);st.parsed=S.parseSongText(getSong().raw);st.songTr=0;toggleDrawer('importModal','importBackdrop',false);restartSong();setMode('practice');
};
$('songsList').onclick=function(e){
  var card=e.target.closest('.song-card');if(!card)return;var id=card.getAttribute('data-id'),act=e.target.getAttribute('data-act')||'play';
  if(act==='del'){st.songs=st.songs.filter(function(x){return x.id!==id;});S.saveSongs(st.songs);if(st.activeSongId===id)st.activeSongId=st.songs[0].id;renderSongs();return;}
  if(act==='edit'){toggleDrawer('songsDrawer','songsBackdrop',false);openImport(st.songs.find(function(x){return x.id===id;}));return;}
  selectSong(id);
};
$('practiceTape').onclick=function(e){var b=e.target.closest('.tape-item');if(!b)return;st.songIdx=Number(b.getAttribute('data-idx'));st.complete=false;st.gvIdx=0;st.lastDiagSig='';renderAll();if(isKaraoke()){st.karStarted=true;playChordKaraoke(curTarget());flash('flash-change');}};
$('transposeDownBtn').onclick=function(){st.songTr--;st.lastDiagSig='';renderAll();};
$('transposeUpBtn').onclick=function(){st.songTr++;st.lastDiagSig='';renderAll();};
$('prevChordBtn').onclick=function(){if(st.songIdx>0){st.songIdx--;st.complete=false;st.gvIdx=0;st.lastDiagSig='';renderAll();if(isKaraoke()){st.karStarted=true;playChordKaraoke(curTarget());}}};
$('nextChordBtn').onclick=function(){if(isKaraoke()){triggerKaraokeTap(null);return;}var evs=st.parsed?st.parsed.events:[];if(st.songIdx+1<evs.length){st.songIdx++;st.gvIdx=0;st.lastDiagSig='';renderAll();}else if(evs.length){st.songIdx=evs.length;st.complete=true;renderAll();}};
$('restartSongBtn').onclick=$('completeReplayBtn').onclick=restartSong;
$('completeUpKeyBtn').onclick=function(){st.songTr++;restartSong();};
document.querySelectorAll('.seg-btn[data-diagram]').forEach(function(b){b.onclick=function(){st.settings.diagramMode=b.getAttribute('data-diagram');saveSet(st.settings);syncUI();};});
$('voicingCycleBtn').onclick=function(){if(st.gvCount>1){st.gvIdx=(st.gvIdx+1)%st.gvCount;st.lastDiagSig='';renderAll();}};
$('clearManualBtn').onclick=function(){inp.clearManualNotes();det.reset();st.liveChord=null;st.lastDiagSig='';renderAll();};
$('diagramLegendBtn').onclick=function(){var ord=['notes','intervals','both','none'];st.settings.diagramLabels=ord[(ord.indexOf(st.settings.diagramLabels)+1)%ord.length];saveSet(st.settings);syncUI();};
$('pianoSvgMount').onclick=function(e){var k=e.target.closest('.piano-key');if(!k)return;inp.toggleManualNote(Number(k.getAttribute('data-midi')));st.lastDiagSig='';renderAll();};
$('guitarSvgMount').onclick=function(){if(st.lastGuitarNotes.length)inp.playChord(st.lastGuitarNotes,.032);};

// Bind all settings controls
function bindSet(id,key,isBool,isNum){
  $(id).addEventListener(isBool?'change':'input',function(){
    st.settings[key]=isBool?this.checked:(isNum?Number(this.value):this.value);
    saveSet(st.settings);syncUI();
  });
}
bindSet('setInputPriority','inputPriority');bindSet('setMidiDevice','midiDeviceId');bindSet('setMidiChannel','midiChannel',false,true);
bindSet('setVelocityFloor','velocityFloor',false,true);bindSet('setSustainPedal','sustainPedal',true);bindSet('setMidiReleaseMs','midiReleaseMs',false,true);
bindSet('setMicDevice','micDeviceId');bindSet('setMicGain','micGain',false,true);bindSet('setNoiseGate','noiseGateDb',false,true);
bindSet('setFftSize','fftSize',false,true);bindSet('setVocabulary','vocabulary');bindSet('setEnharmonic','enharmonic');
bindSet('setMelodyFilter','melodyFilter');bindSet('setSmoothing','smoothingMs',false,true);bindSet('setHysteresis','hysteresis',false,true);
bindSet('setBassWeight','bassWeight',false,true);bindSet('setRefPitch','refPitch',false,true);bindSet('setTranspose','transpose',false,true);
bindSet('setRootless','allowRootless',true);bindSet('setTheme','theme');bindSet('setDiagramLabels','diagramLabels');
bindSet('setGuitarOrientation','guitarOrientation');bindSet('setGuitarTuning','guitarTuning');bindSet('setLeftHanded','leftHanded',true);
bindSet('setMatchChime','matchChime',true);bindSet('setKeyClickAudio','keyClickAudio',true);bindSet('setMatchMode','matchMode');
bindSet('setHoldMs','holdMs',false,true);bindSet('setIgnoreSlash','ignoreSlash',true);bindSet('setLoopSong','loopSong',true);bindSet('setAutoFullscreen','autoFullscreen',true);

window.addEventListener('resize',function(){st.lastDiagSig='';renderAll();});
window.addEventListener('keydown',function(e){
  if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
  var k=e.key.toLowerCase();
  if(k==='1')setMode('monitor');
  else if(k==='2')setMode('practice');
  else if(k==='3'&&inp.hasMIDI())setMode('roll');
  else if(k==='4')setMode('exercise');
  else if(k===' '&&st.mode==='roll'){e.preventDefault();if(roll.recording)roll.stopRec();else if(roll.mode==='playback')roll.togglePlay();else roll.startRec();}
  else if((k===' '||k==='enter'||k==='arrowdown')&&isKaraoke()){e.preventDefault();if(e.repeat)return;st.karHeldKey=true;document.querySelector('.chord-readout-wrap').classList.add('is-pressed');triggerKaraokeTap(null);}
  else if((k==='s'||k==='escape')&&isKaraoke()){kar.releaseAll(0.12);}
  else if(k==='v')$('complexityToggleBtn').click();
  else if(k==='p')$('audioPreviewBtn').click();
  else if(k==='r'&&st.mode==='practice')restartSong();
  else if(k==='arrowright'&&st.mode==='practice')$('nextChordBtn').click();
  else if(k==='arrowleft'&&st.mode==='practice')$('prevChordBtn').click();
});

// Karaoke control bindings
$('cpSubPracticeBtn').onclick=function(){setCpMode('practice');};
$('cpSubKaraokeBtn').onclick=function(){setCpMode('karaoke');};
$('karMoreBtn').onclick=function(){var p=$('karTonePanel');p.classList.toggle('hidden');this.classList.toggle('hw-btn-active',!p.classList.contains('hidden'));};
$('karStopBtn').onclick=function(){kar.releaseAll(0.1);};
function bindKar(id,key,isBool,isNum){
  $(id).addEventListener(isBool?'change':'input',function(){
    var upd={};upd[key]=isBool?this.checked:(isNum?Number(this.value):this.value);
    kar.setConfig(upd);syncKaraokeUI();renderAll();
  });
}
bindKar('karInstrument','instrument');bindKar('karHitMode','hitMode');bindKar('karStrum','strum');
bindKar('karDecay','decay',false,true);bindKar('karRelease','release',false,true);bindKar('karAttack','attack',false,true);
bindKar('karVolume','volume',false,true);bindKar('karReverb','reverb',false,true);bindKar('karOctave','octave',false,true);
bindKar('karCutPrev','cutPrev',true);

// Tap anywhere on the chord readout zone in Karaoke mode (supports Hold press & release!)
var tapZone=document.querySelector('.chord-readout-wrap');
tapZone.addEventListener('pointerdown',function(e){
  if(!isKaraoke())return;
  if(e.target.closest('button,select,input,a'))return;
  st.karPressed=true;tapZone.classList.add('is-pressed');
  triggerKaraokeTap(e);
});
window.addEventListener('pointerup',releaseKaraokeTap);
window.addEventListener('pointercancel',releaseKaraokeTap);
window.addEventListener('keyup',function(e){
  var k=e.key.toLowerCase();
  if(st.karHeldKey&&(k===' '||k==='enter'||k==='arrowdown')){
    st.karHeldKey=false;document.querySelector('.chord-readout-wrap').classList.remove('is-pressed');
    if(isKaraoke()&&kar.cfg.hitMode==='hold')kar.releaseAll();
  }
});

// --- PWA Install, Auto-Update & Smart Auto-Fullscreen ---
var deferredInstallPrompt=null,swReg=null,swRefreshing=false,pendingUpdateReload=false;
var fsEnteredOnce=false,fsUserExited=false;

function isStandaloneApp(){
  return (window.matchMedia&&window.matchMedia('(display-mode: fullscreen)').matches)
    ||(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)
    ||Boolean(window.navigator.standalone);
}
function isFullscreenNow(){
  return Boolean(document.fullscreenElement||document.webkitFullscreenElement);
}
function tryAutoFullscreen(){
  if(!st.settings.autoFullscreen||isStandaloneApp()||isFullscreenNow()||fsUserExited)return;
  var el=document.documentElement;
  var fn=el.requestFullscreen||el.webkitRequestFullscreen;
  if(!fn)return;
  try{
    var res=fn.call(el,{navigationUI:'hide'});
    if(res&&res.then)res.then(function(){fsEnteredOnce=true;}).catch(function(){});
    else fsEnteredOnce=true;
  }catch(e){}
}
document.addEventListener('fullscreenchange',function(){
  if(isFullscreenNow())fsEnteredOnce=true;
  else if(fsEnteredOnce)fsUserExited=true;
});
document.addEventListener('webkitfullscreenchange',function(){
  if(isFullscreenNow())fsEnteredOnce=true;
  else if(fsEnteredOnce)fsUserExited=true;
});
window.addEventListener('pointerdown',tryAutoFullscreen,{passive:true});
window.addEventListener('keydown',function(e){if(e.key!=='Escape')tryAutoFullscreen();},{passive:true});

function updateInstallUI(){
  var show=Boolean(deferredInstallPrompt)&&!isStandaloneApp();
  $('installAppBtn').classList.toggle('hidden',!show);
  $('settingsInstallBtn').classList.toggle('hidden',!show);
  $('appPwaStatus').textContent=isStandaloneApp()?'Installed (App)':(show?'Ready to install':(navigator.serviceWorker?'Web / Offline ready':'Browser mode'));
}
window.addEventListener('beforeinstallprompt',function(e){
  e.preventDefault();deferredInstallPrompt=e;updateInstallUI();
});
window.addEventListener('appinstalled',function(){
  deferredInstallPrompt=null;updateInstallUI();
});
function triggerInstall(){
  if(!deferredInstallPrompt)return;
  deferredInstallPrompt.prompt();
  deferredInstallPrompt.userChoice.finally(function(){deferredInstallPrompt=null;updateInstallUI();});
}
$('installAppBtn').onclick=triggerInstall;
$('settingsInstallBtn').onclick=triggerInstall;

function isBusyRecordingOrExporting(){
  return Boolean(roll&&(roll.recording||roll.exporting));
}
function showUpdateToast(text,showBtn){
  $('appUpdateText').textContent=text;
  $('appUpdateReloadBtn').classList.toggle('hidden',!showBtn);
  $('appUpdateToast').classList.remove('hidden');
}
function safeAutoReload(){
  if(swRefreshing)return;
  if(isBusyRecordingOrExporting()){
    pendingUpdateReload=true;
    showUpdateToast('Update ready — finishes after export/rec',true);
    return;
  }
  swRefreshing=true;
  showUpdateToast('Updating MIDI King...',false);
  setTimeout(function(){window.location.reload();},320);
}
$('appUpdateReloadBtn').onclick=function(){
  if(swReg&&swReg.waiting)swReg.waiting.postMessage({type:'SKIP_WAITING'});
  else window.location.reload();
};
function initServiceWorker(){
  if(!('serviceWorker' in navigator)||!/^https?:/.test(location.protocol)){updateInstallUI();return;}
  var hadController=Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(function(reg){
    swReg=reg;updateInstallUI();
    function watchWorker(w){
      if(!w)return;
      w.addEventListener('statechange',function(){
        if(w.state==='installed'&&navigator.serviceWorker.controller){
          // Auto-activate new version seamlessly
          w.postMessage({type:'SKIP_WAITING'});
        }
      });
    }
    if(reg.waiting)reg.waiting.postMessage({type:'SKIP_WAITING'});
    watchWorker(reg.installing);
    reg.addEventListener('updatefound',function(){watchWorker(reg.installing);});
    // Periodic & focus auto-update checks
    setInterval(function(){reg.update().catch(function(){});},10*60*1000);
    document.addEventListener('visibilitychange',function(){if(!document.hidden)reg.update().catch(function(){});});
    window.addEventListener('online',function(){reg.update().catch(function(){});});
  }).catch(function(){updateInstallUI();});
  navigator.serviceWorker.addEventListener('controllerchange',function(){if(!hadController){hadController=true;return;}safeAutoReload();});
}
$('checkUpdateBtn').onclick=function(){
  var btn=this;btn.textContent='Checking...';
  if(!swReg){btn.textContent='Offline/Local';setTimeout(function(){btn.textContent='Check Update';},1500);return;}
  swReg.update().then(function(){
    btn.textContent=swReg.installing||swReg.waiting?'Updating...':'Up to date';
    setTimeout(function(){btn.textContent='Check Update';},2000);
  }).catch(function(){btn.textContent='Check Update';});
};

syncKaraokeUI();
syncUI();
updateInstallUI();
initServiceWorker();
inp.initMIDI();
inp.listMics();
requestAnimationFrame(loop);
})();