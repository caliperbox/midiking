(function(g){
'use strict';
var E=g.MonichordEngine,m12=E.mod12;
var TUNINGS={standard:{label:'EADGBE',notes:[40,45,50,55,59,64]},dropD:{label:'DADGBE',notes:[38,45,50,55,59,64]},eb:{label:'EbAbDbGbBbEb',notes:[39,44,49,54,58,63]}};
var BLK={1:1,3:1,6:1,8:1,10:1};
function buildPiano(ch){
  if(!ch)return[];
  var bPc=ch.bass!==null?ch.bass:ch.root,bn=48+bPc;if(bn>55)bn-=12;
  var ns=[bn];
  for(var i=0;i<ch.intervals.length;i++){
    var pc=m12(ch.root+ch.intervals[i]);if(pc===bPc&&i===0&&ch.bass===null)continue;
    var c=60+pc;if(c<=bn+2)c+=12;if(c>79)c-=12;if(ns.indexOf(c)===-1)ns.push(c);
  }
  return ns.sort(function(a,b){return a-b;});
}
function renderPianoSVG(ch,opts){
  opts=opts||{};var lm=opts.labelMode||'notes',en=opts.enharmonic||'auto',live=opts.liveNotes||[],tn=buildPiano(ch);
  var sM=48,eM=76;if(tn.length&&tn[tn.length-1]>76){sM=53;eM=81;}
  while(m12(sM)!==0&&m12(sM)!==5)sM--;
  var tm={},lmMap={},i;for(i=0;i<tn.length;i++)tm[tn[i]]=1;for(i=0;i<live.length;i++)lmMap[live[i]]=1;
  var rPc=ch?ch.root:null,bPc=ch?(ch.bass!==null?ch.bass:ch.root):null;
  var wk=[];for(i=sM;i<=eM;i++)if(!BLK[m12(i)])wk.push(i);
  var wW=34,wH=128,bW=21,bH=78,totW=wk.length*wW,wp={},wh='',bh='';
  function lbl(n){if(lm==='none')return'';var pc=m12(n),nn=E.prettyAccidental(E.spellNote(pc,en,rPc));if(!ch)return(lm==='notes'||lm==='both')?nn:'';var iv=E.INTERVAL_NAMES[m12(pc-ch.root)]||'';return lm==='intervals'?iv:(lm==='both'?nn+'\n'+iv:nn);}
  for(i=0;i<wk.length;i++){
    var wm=wk[i],wx=i*wW;wp[wm]=wx;var wpc=m12(wm),isT=Boolean(tm[wm]),isL=Boolean(lmMap[wm]),isR=ch&&isT&&wpc===rPc,isB=ch&&isT&&ch.bass!==null&&wpc===bPc&&wm===tn[0];
    var f=isR?'var(--accent)':(isT?'var(--key-tone)':(isL?'var(--key-live)':'var(--key-white)'));
    wh+='<rect class="piano-key" data-midi="'+wm+'" x="'+wx+'" y="0" width="'+(wW-1)+'" height="'+wH+'" rx="2.5" fill="'+f+'" stroke="var(--key-white-border)"/>';
    if(isT||isL){
      var tc=isR?'var(--accent-ink)':'#171511';
      if(isB&&!isR)wh+='<circle cx="'+(wx+16.5)+'" cy="'+(wH-22)+'" r="8.5" fill="none" stroke="var(--accent)" stroke-width="2"/>';
      var lb=lbl(wm);if(lb){var ps=lb.split('\n');wh+=ps.length===2?'<text x="'+(wx+16.5)+'" y="'+(wH-20)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="9.5" font-weight="600" fill="'+tc+'" pointer-events="none">'+ps[0]+'</text><text x="'+(wx+16.5)+'" y="'+(wH-8)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="8.5" fill="'+tc+'" opacity=".8" pointer-events="none">'+ps[1]+'</text>':'<text x="'+(wx+16.5)+'" y="'+(wH-11)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="10.5" font-weight="600" fill="'+tc+'" pointer-events="none">'+ps[0]+'</text>';}
      if(isL&&isT)wh+='<circle cx="'+(wx+16.5)+'" cy="12" r="3.5" fill="var(--ok)" pointer-events="none"/>';
    }else if(wpc===0)wh+='<text x="'+(wx+16.5)+'" y="'+(wH-8)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="9" fill="#8f887a" pointer-events="none">C'+(Math.floor(wm/12)-1)+'</text>';
  }
  for(var bm=sM;bm<=eM;bm++){
    if(!BLK[m12(bm)]||wp[bm-1]===undefined)continue;
    var bx=wp[bm-1]+wW-bW/2-.5,bpc=m12(bm),bt=Boolean(tm[bm]),bl=Boolean(lmMap[bm]),br=ch&&bt&&bpc===rPc,bb=ch&&bt&&ch.bass!==null&&bpc===bPc&&bm===tn[0];
    var bf=br?'var(--accent)':(bt?'#e2cfa9':(bl?'var(--key-live)':'var(--key-black)'));
    bh+='<rect class="piano-key" data-midi="'+bm+'" x="'+bx+'" y="0" width="'+bW+'" height="'+bH+'" rx="2" fill="'+bf+'" stroke="var(--key-black-edge)"/>';
    if(bt||bl){
      var btc=br?'var(--accent-ink)':'#181612';
      if(bb&&!br)bh+='<circle cx="'+(bx+bW/2)+'" cy="'+(bH-14)+'" r="7" fill="none" stroke="var(--accent)" stroke-width="1.8"/>';
      var blb=lbl(bm);if(blb)bh+='<text x="'+(bx+bW/2)+'" y="'+(bH-10)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="8.2" font-weight="600" fill="'+btc+'" pointer-events="none">'+blb.split('\n')[0]+'</text>';
      if(bl&&bt)bh+='<circle cx="'+(bx+bW/2)+'" cy="10" r="3" fill="var(--ok)" pointer-events="none"/>';
    }
  }
  return{svg:'<svg viewBox="0 0 '+totW+' '+wH+'" xmlns="http://www.w3.org/2000/svg">'+wh+bh+'</svg>',notes:tn,rangeLabel:E.spellNote(m12(sM),en)+(Math.floor(sM/12)-1)+' – '+E.spellNote(m12(eM),en)+(Math.floor(eM/12)-1)};
}
var CUR={'0:maj':[[-1,3,2,0,1,0],[-1,3,5,5,5,3]],'0:m':[[-1,3,5,5,4,3],[8,10,10,8,8,8]],'0:7':[[-1,3,2,3,1,0]],'0:maj7':[[-1,3,2,0,0,0],[-1,3,5,4,5,3]],'0:m7':[[-1,3,5,3,4,3]],'2:maj':[[-1,-1,0,2,3,2]],'2:m':[[-1,-1,0,2,3,1]],'2:7':[[-1,-1,0,2,1,2]],'2:maj7':[[-1,-1,0,2,2,2]],'2:m7':[[-1,-1,0,2,1,1]],'2:maj/6':[[2,-1,0,2,3,2]],'4:maj':[[0,2,2,1,0,0]],'4:m':[[0,2,2,0,0,0]],'4:7':[[0,2,0,1,0,0]],'4:maj7':[[0,2,1,1,0,0]],'4:m7':[[0,2,0,0,0,0]],'5:maj':[[1,3,3,2,1,1],[-1,-1,3,2,1,1]],'5:m':[[1,3,3,1,1,1]],'5:maj7':[[-1,-1,3,2,1,0]],'5:m7':[[1,3,1,1,1,1]],'7:maj':[[3,2,0,0,0,3],[3,2,0,0,3,3]],'7:m':[[3,5,5,3,3,3]],'7:7':[[3,2,0,0,0,1]],'7:maj/5':[[1,-1,0,0,0,3],[1,2,0,0,0,3]],'7:7/5':[[1,2,0,0,0,3]],'9:maj':[[-1,0,2,2,2,0]],'9:m':[[-1,0,2,2,1,0]],'9:7':[[-1,0,2,0,2,0]],'9:m7':[[-1,0,2,0,1,0]],'11:m':[[-1,2,4,4,3,2]],'11:m7b5':[[-1,2,3,2,3,-1]]};
function genGuitar(ch,tk){
  if(!ch)return[];var ti=TUNINGS[tk]||TUNINGS.standard,op=ti.notes,rPc=ch.root,bPc=ch.bass!==null?ch.bass:rPc;
  var tS={},rqS={},i;for(i=0;i<ch.pitchClasses.length;i++)tS[m12(ch.pitchClasses[i])]=1;tS[m12(bPc)]=1;
  for(i=0;i<ch.template.req.length;i++)rqS[m12(rPc+ch.template.req[i])]=1;
  var out=[],seen={};
  function add(fr){
    var sig=fr.join(',');if(seen[sig])return;
    var uf=[],ns=[],lo=null,hit={},cnt=0;
    for(var s=0;s<6;s++){var f=fr[s];if(f<0)continue;cnt++;var mn=op[s]+f,pc=m12(mn);if(lo===null)lo=pc;hit[pc]=1;ns.push(mn);if(f>0)uf.push(f);}
    if(cnt<3||lo!==m12(bPc))return;
    var mnF=uf.length?Math.min.apply(null,uf):0,mxF=uf.length?Math.max.apply(null,uf):0;if(mxF-mnF>4)return;
    var rk=Object.keys(rqS),rh=0;for(var q=0;q<rk.length;q++)if(hit[rk[q]])rh++;
    var sc=rh*4.5+cnt*.9-(mxF-mnF)*.8-mnF*.28;if(rh<Math.min(rk.length,3)&&ch.template.req.length>=3)sc-=5;
    for(var os=0;os<6;os++)if(fr[os]===0)sc+=.35;
    seen[sig]=1;out.push({frets:fr,notes:ns,minF:mnF,maxF:mxF,score:sc});
  }
  if(!tk||tk==='standard'){var ck=rPc+':'+ch.qualityId+(ch.bass!==null?'/'+ch.bass:'');if(CUR[ck])CUR[ck].forEach(add);}
  for(var w=0;w<=9;w++){
    var w0=w,w1=w+4;
    for(var bs=0;bs<=2;bs++){
      var bf=-1;for(var f=w0;f<=w1;f++)if(m12(op[bs]+f)===m12(bPc)){bf=f;break;}
      if(bf===-1&&w0<=2&&m12(op[bs])===m12(bPc))bf=0;
      if(bf===-1)continue;
      var sh=[-1,-1,-1,-1,-1,-1];sh[bs]=bf;var cov={};cov[m12(bPc)]=1;
      for(var st=bs+1;st<6;st++){
        var bestF=-1,bestV=-99,cf=w0===0?[0]:[];for(var x=Math.max(1,w0);x<=w1;x++)cf.push(x);
        for(var ci=0;ci<cf.length;ci++){
          var fv=cf[ci],fpc=m12(op[st]+fv);if(!tS[fpc])continue;
          var val=1+(!cov[fpc]?3.2:0)+(rqS[fpc]&&!cov[fpc]?4.5:0)+(fv===bf?1.2:0)+(fv===0?.9:0)-Math.abs(fv-(bf||w0))*.2;
          if(val>bestV){bestV=val;bestF=fv;}
        }
        if(bestF!==-1){sh[st]=bestF;cov[m12(op[st]+bestF)]=1;}
      }
      add(sh);
    }
  }
  return out.sort(function(a,b){return b.score-a.score;}).slice(0,4);
}
function renderGuitarSVG(ch,opts){
  opts=opts||{};var tk=opts.tuning||'standard',ti=TUNINGS[tk]||TUNINGS.standard,ori=opts.orientation||'vertical',lh=Boolean(opts.leftHanded),lm=opts.labelMode||'notes',en=opts.enharmonic||'auto';
  var vs=genGuitar(ch,tk),v=vs.length?vs[(opts.voicingIndex||0)%vs.length]:null;
  if(!v)return{svg:'<svg viewBox="0 0 220 110" xmlns="http://www.w3.org/2000/svg"><text x="110" y="58" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="11" fill="var(--text-muted)">No standard voicing</text></svg>',notes:[],voicingCount:0,posLabel:'',tuningLabel:ti.label};
  var fr=v.frets,sF=v.maxF<=4?1:v.minF,fc=Math.max(4,Math.min(5,v.maxF-sF+1)),fm={},s;
  for(s=0;s<6;s++)if(fr[s]>0)(fm[fr[s]]=fm[fr[s]]||[]).push(s);
  var barre=null;if(v.minF>0&&fm[v.minF]&&fm[v.minF].length>=3){var arr=fm[v.minF],ok=true;for(s=arr[0];s<=arr[arr.length-1];s++)if(fr[s]===0)ok=false;if(ok)barre={fret:v.minF,a:arr[0],b:arr[arr.length-1]};}
  function sv(i){return lh?5-i:i;}
  function dl(mn){if(lm==='none')return'';var pc=m12(mn);return lm==='intervals'?(E.INTERVAL_NAMES[m12(pc-ch.root)]||''):E.prettyAccidental(E.spellNote(pc,en,ch.root));}
  var h='',vw,vh,i;
  if(ori==='horizontal'){
    var pl=44,pt=26,sg=24,fg=54;vw=pl+fg*fc+24;vh=pt+sg*5+24;
    h+='<rect x="'+pl+'" y="'+pt+'" width="'+(fg*fc)+'" height="'+(sg*5)+'" fill="var(--fret-wood)" rx="2"/>';
    h+=sF===1?'<rect x="'+(pl-4)+'" y="'+pt+'" width="5" height="'+(sg*5)+'" fill="var(--text)"/>':'<text x="'+(pl+fg*.5)+'" y="'+(pt+sg*5+18)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="11" fill="var(--text-soft)">'+sF+'fr</text>';
    for(i=0;i<=fc;i++)h+='<line x1="'+(pl+i*fg)+'" y1="'+pt+'" x2="'+(pl+i*fg)+'" y2="'+(pt+sg*5)+'" stroke="var(--fret-wire)" stroke-width="'+(i===0?2:1.2)+'"/>';
    for(i=0;i<6;i++){var y=pt+(5-i)*sg;h+='<line x1="'+pl+'" y1="'+y+'" x2="'+(pl+fg*fc)+'" y2="'+y+'" stroke="var(--string-color)" stroke-width="'+(1+(5-i)*.24).toFixed(2)+'"/><text x="14" y="'+(y+3.5)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="9.5" fill="var(--text-muted)">'+E.spellNote(m12(ti.notes[i]),en)+'</text>';}
    if(barre){var bx=pl+(barre.fret-sF+.5)*fg,y1=pt+(5-barre.b)*sg,y2=pt+(5-barre.a)*sg;h+='<rect x="'+(bx-9)+'" y="'+(y1-9)+'" width="18" height="'+(y2-y1+18)+'" rx="9" fill="var(--accent)" opacity=".28"/>';}
    for(i=0;i<6;i++){var fv=fr[i],sy=pt+(5-i)*sg;if(fv<0)h+='<text x="'+(pl-16)+'" y="'+(sy+4)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="11.5" fill="var(--text-muted)">×</text>';else if(fv===0)h+='<circle cx="'+(pl-16)+'" cy="'+sy+'" r="5" fill="none" stroke="var(--text-soft)" stroke-width="1.5"/>';else{var fx=pl+(fv-sF+.5)*fg,mn=ti.notes[i]+fv,ir=m12(mn)===ch.root,ib=ch.bass!==null&&m12(mn)===ch.bass;h+='<circle cx="'+fx+'" cy="'+sy+'" r="10.5" fill="'+(ir?'var(--accent)':'var(--text)')+'"'+(ib&&!ir?' stroke="var(--accent)" stroke-width="2.2"':'')+'/>';var lb=dl(mn);if(lb)h+='<text x="'+fx+'" y="'+(sy+3.5)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="8.6" font-weight="600" fill="'+(ir?'var(--accent-ink)':'var(--bg-chassis)')+'">'+lb+'</text>';}}
  }else{
    var vl=36,vt=28,vsg=32,vfg=36;vw=vl+vsg*5+26;vh=vt+vfg*fc+24;
    h+='<rect x="'+vl+'" y="'+vt+'" width="'+(vsg*5)+'" height="'+(vfg*fc)+'" fill="var(--fret-wood)" rx="2"/>';
    h+=sF===1?'<rect x="'+vl+'" y="'+(vt-4)+'" width="'+(vsg*5)+'" height="5" fill="var(--text)"/>':'<text x="'+(vl-12)+'" y="'+(vt+vfg*.6)+'" text-anchor="end" font-family="IBM Plex Mono,monospace" font-size="11" font-weight="600" fill="var(--text-soft)">'+sF+'</text>';
    for(i=0;i<=fc;i++)h+='<line x1="'+vl+'" y1="'+(vt+i*vfg)+'" x2="'+(vl+vsg*5)+'" y2="'+(vt+i*vfg)+'" stroke="var(--fret-wire)" stroke-width="'+(i===0?1.8:1.2)+'"/>';
    for(i=0;i<6;i++){var vx=vl+sv(i)*vsg;h+='<line x1="'+vx+'" y1="'+vt+'" x2="'+vx+'" y2="'+(vt+vfg*fc)+'" stroke="var(--string-color)" stroke-width="'+(1+(5-i)*.24).toFixed(2)+'"/><text x="'+vx+'" y="'+(vt+vfg*fc+16)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="9.5" fill="var(--text-muted)">'+E.spellNote(m12(ti.notes[i]),en)+'</text>';}
    if(barre){var by=vt+(barre.fret-sF+.5)*vfg,x1=vl+Math.min(sv(barre.a),sv(barre.b))*vsg,x2=vl+Math.max(sv(barre.a),sv(barre.b))*vsg;h+='<rect x="'+(x1-10)+'" y="'+(by-10)+'" width="'+(x2-x1+20)+'" height="20" rx="10" fill="var(--accent)" opacity=".28"/>';}
    for(i=0;i<6;i++){var vfv=fr[i],vxx=vl+sv(i)*vsg;if(vfv<0)h+='<text x="'+vxx+'" y="'+(vt-11)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="12" fill="var(--text-muted)">×</text>';else if(vfv===0)h+='<circle cx="'+vxx+'" cy="'+(vt-14)+'" r="5" fill="none" stroke="var(--text-soft)" stroke-width="1.5"/>';else{var vyy=vt+(vfv-sF+.5)*vfg,vmn=ti.notes[i]+vfv,vir=m12(vmn)===ch.root,vib=ch.bass!==null&&m12(vmn)===ch.bass;h+='<circle cx="'+vxx+'" cy="'+vyy+'" r="11" fill="'+(vir?'var(--accent)':'var(--text)')+'"'+(vib&&!vir?' stroke="var(--accent)" stroke-width="2.2"':'')+'/>';var vlb=dl(vmn);if(vlb)h+='<text x="'+vxx+'" y="'+(vyy+3.5)+'" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="8.6" font-weight="600" fill="'+(vir?'var(--accent-ink)':'var(--bg-chassis)')+'">'+vlb+'</text>';}}
  }
  return{svg:'<svg viewBox="0 0 '+vw+' '+vh+'" xmlns="http://www.w3.org/2000/svg">'+h+'</svg>',notes:v.notes,voicingCount:vs.length,posLabel:sF===1?'OPEN POS':(sF+'FR'),tuningLabel:ti.label};
}
g.MonichordVoicings={buildPianoVoicing:buildPiano,renderPianoSVG:renderPianoSVG,renderGuitarSVG:renderGuitarSVG};
})(window);