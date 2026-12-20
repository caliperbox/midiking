(function(g){
'use strict';
var NS=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
var NF=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
var N2P={C:0,'B#':0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,Fb:4,F:5,'E#':5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:11,Cb:11};
var IVN={0:'R',1:'b2',2:'9',3:'b3',4:'3',5:'11',6:'b5',7:'5',8:'#5',9:'6',10:'b7',11:'7'};
function m12(n){return((n%12)+12)%12;}
function spell(pc,mode,rootHint){
  var p=m12(pc);
  if(mode==='sharps')return NS[p];
  if(mode==='flats')return NF[p];
  var fr={5:1,10:1,3:1,8:1,1:1};
  if(rootHint!=null&&fr[m12(rootHint)])return NF[p];
  return (p===10?'Bb':p===3?'Eb':NS[p]);
}
function pretty(s){return String(s||'').replace(/b/g,'♭').replace(/#/g,'♯');}
function parseNote(s){
  if(!s)return null;
  var m=s.replace(/♭/g,'b').replace(/♯/g,'#').trim().match(/^([A-Ga-g])([#b]?)$/);
  if(!m)return null;
  var k=m[1].toUpperCase()+m[2];
  return N2P.hasOwnProperty(k)?N2P[k]:null;
}
var TMPL=[
  {id:'maj',sym:'',base:'',fam:'maj',iv:[0,4,7],req:[0,4],opt:[7],pri:1},
  {id:'m',sym:'m',base:'m',fam:'min',iv:[0,3,7],req:[0,3],opt:[7],pri:1},
  {id:'5',sym:'5',base:'5',fam:'5',iv:[0,7],req:[0,7],opt:[],pri:.72},
  {id:'sus4',sym:'sus4',base:'sus4',fam:'sus4',iv:[0,5,7],req:[0,5,7],opt:[],pri:.9},
  {id:'sus2',sym:'sus2',base:'sus2',fam:'sus2',iv:[0,2,7],req:[0,2,7],opt:[],pri:.89},
  {id:'dim',sym:'dim',base:'dim',fam:'dim',iv:[0,3,6],req:[0,3,6],opt:[],pri:.91},
  {id:'aug',sym:'aug',base:'aug',fam:'aug',iv:[0,4,8],req:[0,4,8],opt:[],pri:.86},
  {id:'6',sym:'6',base:'',fam:'maj',iv:[0,4,7,9],req:[0,4,9],opt:[7],pri:.88},
  {id:'m6',sym:'m6',base:'m',fam:'min',iv:[0,3,7,9],req:[0,3,9],opt:[7],pri:.88},
  {id:'6/9',sym:'6/9',base:'',fam:'maj',iv:[0,4,7,9,2],req:[0,4,9,2],opt:[7],pri:.9},
  {id:'m6/9',sym:'m6/9',base:'m',fam:'min',iv:[0,3,7,9,2],req:[0,3,9,2],opt:[7],pri:.87},
  {id:'add9',sym:'add9',base:'',fam:'maj',iv:[0,4,7,2],req:[0,4,2],opt:[7],pri:.91},
  {id:'madd9',sym:'m(add9)',base:'m',fam:'min',iv:[0,3,7,2],req:[0,3,2],opt:[7],pri:.9},
  {id:'add11',sym:'add11',base:'',fam:'maj',iv:[0,4,5,7],req:[0,4,5],opt:[7],pri:.84},
  {id:'madd11',sym:'m(add11)',base:'m',fam:'min',iv:[0,3,5,7],req:[0,3,5],opt:[7],pri:.84},
  {id:'7',sym:'7',base:'7',fam:'dom7',iv:[0,4,7,10],req:[0,4,10],opt:[7],pri:.99},
  {id:'maj7',sym:'maj7',base:'maj7',fam:'maj7',iv:[0,4,7,11],req:[0,4,11],opt:[7],pri:.99},
  {id:'m7',sym:'m7',base:'m7',fam:'min7',iv:[0,3,7,10],req:[0,3,10],opt:[7],pri:.99},
  {id:'mmaj7',sym:'m(maj7)',base:'m',fam:'min',iv:[0,3,7,11],req:[0,3,11],opt:[7],pri:.9},
  {id:'dim7',sym:'dim7',base:'dim7',fam:'dim',iv:[0,3,6,9],req:[0,3,6,9],opt:[],pri:.93},
  {id:'m7b5',sym:'m7b5',base:'m7b5',fam:'hdim',iv:[0,3,6,10],req:[0,3,6,10],opt:[],pri:.95},
  {id:'7sus4',sym:'7sus4',base:'7sus4',fam:'sus4',iv:[0,5,7,10],req:[0,5,10],opt:[7],pri:.92},
  {id:'7sus2',sym:'7sus2',base:'sus2',fam:'sus2',iv:[0,2,7,10],req:[0,2,10],opt:[7],pri:.85},
  {id:'aug7',sym:'aug7',base:'7',fam:'dom7',iv:[0,4,8,10],req:[0,4,8,10],opt:[],pri:.88},
  {id:'maj7#5',sym:'maj7#5',base:'maj7',fam:'maj7',iv:[0,4,8,11],req:[0,4,8,11],opt:[],pri:.86},
  {id:'7b5',sym:'7b5',base:'7',fam:'dom7',iv:[0,4,6,10],req:[0,4,6,10],opt:[],pri:.86},
  {id:'maj7b5',sym:'maj7b5',base:'maj7',fam:'maj7',iv:[0,4,6,11],req:[0,4,6,11],opt:[],pri:.82},
  {id:'9',sym:'9',base:'7',fam:'dom7',iv:[0,4,7,10,2],req:[0,4,10,2],opt:[7],pri:.97},
  {id:'maj9',sym:'maj9',base:'maj7',fam:'maj7',iv:[0,4,7,11,2],req:[0,4,11,2],opt:[7],pri:.97},
  {id:'m9',sym:'m9',base:'m7',fam:'min7',iv:[0,3,7,10,2],req:[0,3,10,2],opt:[7],pri:.97},
  {id:'mmaj9',sym:'m(maj9)',base:'m',fam:'min',iv:[0,3,7,11,2],req:[0,3,11,2],opt:[7],pri:.88},
  {id:'7b9',sym:'7b9',base:'7',fam:'dom7',iv:[0,4,7,10,1],req:[0,4,10,1],opt:[7],pri:.9},
  {id:'7#9',sym:'7#9',base:'7',fam:'dom7',iv:[0,4,7,10,3],req:[0,4,10,3],opt:[7],pri:.9},
  {id:'9sus4',sym:'9sus4',base:'7sus4',fam:'sus4',iv:[0,5,7,10,2],req:[0,5,10,2],opt:[7],pri:.91},
  {id:'7#11',sym:'7#11',base:'7',fam:'dom7',iv:[0,4,7,10,6],req:[0,4,10,6],opt:[7],pri:.89},
  {id:'maj7#11',sym:'maj7#11',base:'maj7',fam:'maj7',iv:[0,4,7,11,6],req:[0,4,11,6],opt:[7],pri:.9},
  {id:'9#11',sym:'9#11',base:'7',fam:'dom7',iv:[0,4,7,10,2,6],req:[0,4,10,2,6],opt:[7],pri:.88},
  {id:'maj9#11',sym:'maj9#11',base:'maj7',fam:'maj7',iv:[0,4,7,11,2,6],req:[0,4,11,2,6],opt:[7],pri:.88},
  {id:'11',sym:'11',base:'7sus4',fam:'dom7',iv:[0,7,10,2,5],req:[0,10,5],opt:[7,2,4],pri:.89},
  {id:'m11',sym:'m11',base:'m7',fam:'min7',iv:[0,3,7,10,2,5],req:[0,3,10,5],opt:[7,2],pri:.93},
  {id:'maj11',sym:'maj11',base:'maj7',fam:'maj7',iv:[0,4,7,11,2,5],req:[0,11,5],opt:[4,7,2],pri:.85},
  {id:'13',sym:'13',base:'7',fam:'dom7',iv:[0,4,7,10,2,9],req:[0,4,10,9],opt:[7,2],pri:.96},
  {id:'maj13',sym:'maj13',base:'maj7',fam:'maj7',iv:[0,4,7,11,2,9],req:[0,4,11,9],opt:[7,2],pri:.95},
  {id:'m13',sym:'m13',base:'m7',fam:'min7',iv:[0,3,7,10,2,9],req:[0,3,10,9],opt:[7,2],pri:.93},
  {id:'7b13',sym:'7b13',base:'7',fam:'dom7',iv:[0,4,7,10,8],req:[0,4,10,8],opt:[7],pri:.89},
  {id:'13sus4',sym:'13sus4',base:'7sus4',fam:'sus4',iv:[0,5,7,10,2,9],req:[0,5,10,9],opt:[7,2],pri:.9},
  {id:'13b9',sym:'13b9',base:'7',fam:'dom7',iv:[0,4,7,10,1,9],req:[0,4,10,1,9],opt:[7],pri:.87},
  {id:'13#11',sym:'13#11',base:'7',fam:'dom7',iv:[0,4,7,10,2,6,9],req:[0,4,10,6,9],opt:[7,2],pri:.87},
  {id:'7alt',sym:'7alt',base:'7',fam:'dom7',iv:[0,4,10,1,3,6,8],req:[0,4,10],opt:[1,3,6,8],pri:.85,minAlt:2}
];
var ALIAS={'':'maj',maj:'maj',M:'maj','Δ':'maj7',m:'m',min:'m','-':'m','5':'5',sus:'sus4',sus4:'sus4','4':'sus4',sus2:'sus2','2':'sus2',dim:'dim',o:'dim','°':'dim',aug:'aug','+':'aug','6':'6',M6:'6',maj6:'6',m6:'m6',min6:'m6','-6':'m6','6/9':'6/9','69':'6/9','m6/9':'m6/9','min6/9':'m6/9',add9:'add9',add2:'add9','(add9)':'add9',madd9:'madd9','m(add9)':'madd9',minadd9:'madd9',add11:'add11',add4:'add11','(add4)':'add11',madd11:'madd11','m(add11)':'madd11','madd4':'madd11','7':'7',maj7:'maj7',M7:'maj7',Maj7:'maj7','Δ7':'maj7',m7:'m7',min7:'m7','-7':'m7',mmaj7:'mmaj7','m(maj7)':'mmaj7',mM7:'mmaj7','mΔ7':'mmaj7',dim7:'dim7',o7:'dim7','°7':'dim7',m7b5:'m7b5',min7b5:'m7b5','-7b5':'m7b5','ø':'m7b5','ø7':'m7b5','m7(b5)':'m7b5','7sus4':'7sus4','7sus':'7sus4','7sus2':'7sus2',aug7:'aug7','+7':'aug7','7#5':'aug7','maj7#5':'maj7#5','M7#5':'maj7#5','7b5':'7b5',maj7b5:'maj7b5','9':'9',maj9:'maj9',M9:'maj9','Δ9':'maj9',m9:'m9',min9:'m9','-9':'m9',mmaj9:'mmaj9','m(maj9)':'mmaj9','7b9':'7b9','7(b9)':'7b9','7#9':'7#9','7(#9)':'7#9','9sus4':'9sus4','9sus':'9sus4','7#11':'7#11','7(#11)':'7#11','maj7#11':'maj7#11','M7#11':'maj7#11','9#11':'9#11','maj9#11':'maj9#11','11':'11',m11:'m11',min11:'m11','-11':'m11',maj11:'maj11','13':'13',maj13:'maj13',M13:'maj13',m13:'m13',min13:'m13','7b13':'7b13','13sus4':'13sus4','13sus':'13sus4','13b9':'13b9','13#11':'13#11','7alt':'7alt',alt:'7alt','7#5b9':'7alt','7b5b9':'7alt','7b5#9':'7alt','7#5#9':'7alt'};
function getTmpl(id){for(var i=0;i<TMPL.length;i++)if(TMPL[i].id===id)return TMPL[i];return TMPL[0];}
function parseChord(raw){
  if(!raw||typeof raw!=='string')return null;
  var c=raw.trim().replace(/^[([|.,:;]+/,'').replace(/[)\]|.,:;!?]+$/,'').replace(/♭/g,'b').replace(/♯/g,'#');
  if(!c)return null;
  var sp=c.split('/');
  if(sp.length>2)return null;
  var main=sp[0],bassStr=sp.length===2?sp[1]:null;
  if(bassStr==='9'&&/6$/.test(main)){main=c;bassStr=null;}
  var m=main.match(/^([A-G])([#b]?)(.*)$/);
  if(!m)return null;
  var root=parseNote(m[1]+m[2]);if(root===null)return null;
  var q=(m[3]||'').replace(/\s+/g,'');
  var id=ALIAS.hasOwnProperty(q)?ALIAS[q]:(ALIAS.hasOwnProperty(q.toLowerCase())?ALIAS[q.toLowerCase()]:null);
  if(!id)return null;
  var bass=bassStr?parseNote(bassStr):null;
  if(bassStr&&bass===null)return null;
  var t=getTmpl(id);
  return{raw:raw.trim(),root:root,bass:(bass!==null&&bass!==root)?bass:null,template:t,qualityId:t.id,intervals:t.iv.slice(),pitchClasses:t.iv.map(function(x){return m12(root+x);})};
}
function transpose(ch,st){
  if(!ch)return null;
  var r=m12(ch.root+Math.round(st||0)),b=ch.bass!==null?m12(ch.bass+Math.round(st||0)):null;
  return{raw:ch.raw,root:r,bass:b,template:ch.template,qualityId:ch.qualityId,intervals:ch.intervals.slice(),pitchClasses:ch.intervals.map(function(x){return m12(r+x);})};
}
function fmt(ch,opts){
  opts=opts||{};if(!ch)return{root:'—',quality:'',slash:'',full:'—'};
  var v=opts.vocabulary||'advanced',en=opts.enharmonic||'auto';
  var r=pretty(spell(ch.root,en,ch.root)),q=pretty(v==='base'?ch.template.base:ch.template.sym);
  var s=(ch.bass!==null&&ch.bass!==ch.root&&v!=='base')?('/'+pretty(spell(ch.bass,en,ch.root))):'';
  return{root:r,quality:q,slash:s,full:r+q+s};
}
function ChordDetector(){this.current=null;this.pendingKey=null;this.pendingSince=0;this.hist=[];}
ChordDetector.prototype.reset=function(){this.current=null;this.pendingKey=null;this.pendingSince=0;};
ChordDetector.prototype.detect=function(chroma,bassInfo,cfg,nowMs){
  cfg=cfg||{};var now=nowMs||performance.now();
  var mf=cfg.melodyFilter||'balanced',allowRL=cfg.allowRootless!==false;
  var bw=Number(cfg.bassWeight||1),hyst=Number(cfg.hysteresis!=null?cfg.hysteresis:.12);
  var voc=cfg.vocabulary||'advanced',tr=Math.round(cfg.transpose||0);
  var floor=mf==='strict'?.34:(mf==='low'?.14:.23);
  var mx=0,sm=0,i;for(i=0;i<12;i++){if(chroma[i]>mx)mx=chroma[i];sm+=chroma[i];}
  if(mx<.12||sm<.18){this.current=null;return null;}
  var nc=new Array(12),ac=0;
  for(i=0;i<12;i++){nc[i]=chroma[i]/mx;if(nc[i]>=floor)ac++;}
  if(ac<2)return null;
  var bPc=null,bStr=0;
  if(bassInfo&&bassInfo.exactPc!=null){bPc=m12(bassInfo.exactPc);bStr=1;}
  else if(bassInfo&&bassInfo.chroma){
    var bm=0,bi=-1;for(i=0;i<12;i++)if(bassInfo.chroma[i]>bm){bm=bassInfo.chroma[i];bi=i;}
    if(bi>=0&&bm>.22&&nc[bi]>.2){bPc=bi;bStr=Math.min(1,bm);}
  }
  var iso=Boolean(bPc!==null&&bassInfo&&bassInfo.upperChroma&&(bassInfo.upperChroma[bPc]||0)<.18);
  var cands=[];
  for(var root=0;root<12;root++){
    for(var ti=0;ti<TMPL.length;ti++){
      var tm=TMPL[ti];
      if(tm.minAlt){var ah=0;for(var a=0;a<tm.opt.length;a++)if(nc[m12(root+tm.opt[a])]>=floor)ah++;if(ah<tm.minAlt)continue;}
      if(nc[root]<floor*.65&&(!allowRL||tm.iv.length<4))continue;
      var inT={},k;for(k=0;k<tm.iv.length;k++)inT[tm.iv[k]]=1;
      var rqM=0,rqE=0,miss=0;
      for(k=0;k<tm.req.length;k++){
        var re=nc[m12(root+tm.req[k])];
        if(re>=floor){rqM++;rqE+=re;}else{miss++;if(tm.req[k]===0&&allowRL&&tm.iv.length>=4)miss-=.42;}
      }
      if(miss>.72)continue;
      var opE=0;for(k=0;k<tm.opt.length;k++){var oe=nc[m12(root+tm.opt[k])];if(oe>=floor)opE+=oe;}
      var isSl=(bPc!==null&&bPc!==root),bInT=isSl&&Boolean(inT[m12(bPc-root)]),ex=0;
      for(var pc=0;pc<12;pc++){
        if(inT[m12(pc-root)])continue;
        var ev=nc[pc];if(ev<floor*.75)continue;
        if(isSl&&pc===bPc&&!bInT)ex+=(iso?.08:.24)*(1/bw);
        else ex+=Math.pow(ev,1.35)*(mf==='strict'?.42:(mf==='low'?.85:.62));
      }
      var cov=(rqE+opE*.38)/(tm.req.length+tm.opt.length*.28);
      var sc=cov*.92+tm.pri*.36-ex-miss*.32;
      if(tm.iv.length===4&&miss===0)sc+=.05;
      if(tm.iv.length>=5&&rqM===tm.req.length)sc+=.14;
      if(tm.iv.length>=6&&rqM===tm.req.length)sc+=.19;
      if(bPc!==null){
        if(bPc===root)sc+=.26*bw*bStr;
        else if(bInT){var br=m12(bPc-root);sc+=(br===4||br===3||br===7?.07:(br===10||br===11?.05:.02))*bw*bStr;}
        else sc+=iso?(.04*bw):-.1;
      }else if(nc[root]>.72)sc+=.06;
      if(this.hist.length){var df=m12(root-this.hist[this.hist.length-1]);if(df===5||df===7||df===2||df===10||df===0)sc+=.025;}
      var effB=(bPc!==null&&bPc!==root&&bStr>.35)?bPc:null;
      if(tm.id==='7'&&effB!==null&&m12(effB-root)===10&&iso){
        cands.push({root:root,bass:effB,template:getTmpl('maj'),score:sc+.025,key:root+':maj/'+effB});
      }
      cands.push({root:root,bass:effB,template:tm,score:sc,key:root+':'+tm.id+'/'+(effB===null?'-':effB)});
    }
  }
  if(!cands.length)return null;
  cands.sort(function(a,b){return b.score-a.score;});
  var best=cands[0];if(best.score<.34)return null;
  var holdMs=mf==='strict'?110:(mf==='low'?20:50);
  if(this.current&&this.current.key!==best.key){
    var cm=null;for(i=0;i<Math.min(cands.length,16);i++)if(cands[i].key===this.current.key){cm=cands[i];break;}
    var mg=cm?(best.score-cm.score):99;
    if(mg<hyst){best=cm;this.pendingKey=null;}
    else if(mg<hyst*2.1){
      if(this.pendingKey!==best.key){this.pendingKey=best.key;this.pendingSince=now;if(cm)best=cm;}
      else if(now-this.pendingSince<holdMs&&cm)best=cm;
    }else this.pendingKey=null;
  }else this.pendingKey=null;
  if(!this.current||this.current.key!==best.key){this.hist.push(best.root);if(this.hist.length>6)this.hist.shift();}
  this.current=best;
  var gap=cands.length>1?Math.max(0,best.score-cands[1].score):.35;
  var conf=Math.max(25,Math.min(99,Math.round(52+best.score*26+gap*42)));
  var out={root:m12(best.root+tr),bass:best.bass!==null?m12(best.bass+tr):null,template:best.template,qualityId:best.template.id,intervals:best.template.iv.slice(),pitchClasses:best.template.iv.map(function(x){return m12(best.root+tr+x);}),confidence:conf,key:best.key,alternates:[]};
  var seen={};seen[fmt(out,{vocabulary:voc,enharmonic:cfg.enharmonic||'auto'}).full]=1;
  for(i=0;i<cands.length&&out.alternates.length<3;i++){
    var cd=cands[i];if(cd.score<best.score-.24)break;
    var ao={root:m12(cd.root+tr),bass:cd.bass!==null?m12(cd.bass+tr):null,template:cd.template,qualityId:cd.template.id,intervals:cd.template.iv.slice(),pitchClasses:cd.template.iv.map(function(x){return m12(cd.root+tr+x);})};
    var af=fmt(ao,{vocabulary:voc,enharmonic:cfg.enharmonic||'auto'}).full;
    if(!seen[af]){seen[af]=1;out.alternates.push(af);}
  }
  return out;
};
function famOK(tf,pf){
  if(tf===pf)return true;
  var map={maj:['maj','maj7','dom7','sus2','sus4','5'],min:['min','min7','hdim'],dom7:['dom7','sus4'],maj7:['maj7','maj'],min7:['min7','min'],sus4:['sus4','dom7'],sus2:['sus2','maj'],dim:['dim','hdim'],hdim:['hdim','dim'],aug:['aug','dom7'],'5':['5','maj','min','dom7','maj7','min7']};
  return Boolean(map[tf]&&map[tf].indexOf(pf)!==-1);
}
function evaluateMatch(target,played,pcs,opts){
  opts=opts||{};if(!target)return{matched:false,hits:[]};
  var mode=opts.matchMode||'smart',ign=Boolean(opts.ignoreSlash),as={};
  if(pcs&&pcs.length)for(var i=0;i<pcs.length;i++)as[m12(pcs[i])]=1;
  else if(played){for(var j=0;j<played.pitchClasses.length;j++)as[m12(played.pitchClasses[j])]=1;if(played.bass!==null)as[m12(played.bass)]=1;}
  var hits=target.pitchClasses.map(function(p){return Boolean(as[m12(p)]);});
  if(!played)return{matched:false,hits:hits};
  var bOK=true;
  if(!ign&&target.bass!==null){
    bOK=(played.bass===target.bass)||Boolean(as[target.bass]);
    if(!bOK&&mode==='smart'&&played.root===target.root&&played.pitchClasses.indexOf(target.bass)!==-1)bOK=true;
  }
  if(mode==='exact')return{matched:played.root===target.root&&played.qualityId===target.qualityId&&(ign||played.bass===target.bass),hits:hits};
  if(mode==='root')return{matched:played.root===target.root&&famOK(target.template.fam,played.template.fam)&&bOK,hits:hits};
  if(played.root===target.root&&bOK&&famOK(target.template.fam,played.template.fam))return{matched:true,hits:hits};
  if(hits.every(Boolean)&&bOK&&(played.root===target.root||(target.bass!==null&&played.root===target.bass)))return{matched:true,hits:hits};
  return{matched:false,hits:hits};
}
g.MonichordEngine={INTERVAL_NAMES:IVN,mod12:m12,spellNote:spell,prettyAccidental:pretty,parseChordSymbol:parseChord,transposeChord:transpose,formatChord:fmt,ChordDetector:ChordDetector,evaluateMatch:evaluateMatch};
})(window);