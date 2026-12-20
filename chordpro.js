(function(g){
'use strict';
var E=g.MonichordEngine,KEY='midiking_songs_v1',LEGACY_KEY='monichord_songs_v1';
var DEF=[
  {id:'sample-kuberjuang',title:'Kuberjuang (Sample)',artist:'Practice Sheet',raw:'C    F     G/F     Em\nKuberjuang Sampai Akhirnya\nA       Dm     G       C\nKau Dapati Aku Tetap Setia',createdAt:1700000001000},
  {id:'sample-jazz',title:'Midnight Turnaround',artist:'Extended & Slash Study',raw:'{title: Midnight Turnaround}\n[Dm9]Soft lights [G13]falling on the [Cmaj9]floor\n[Fmaj7]Stay a [Bm7b5]moment [E7b9]by the [Am9]door\n[G/F]Quiet [Em7]echoes [A7#9]lingering [Dm7]low\n[G13sus4]Take it [G7]home and [Cmaj13]let it go',createdAt:1700000002000}
];
function parseSongText(raw){
  var lines=String(raw||'').replace(/\r\n/g,'\n').replace(/\r/g,'\n').split('\n'),meta={title:'',artist:'',key:''},events=[];
  function isChordLine(ln){
    var tr=ln.trim();if(!tr||/^\{.*\}$/.test(tr)||tr[0]==='#')return false;
    var tk=tr.split(/[\s|,]+/).filter(Boolean),hits=0,tot=0;
    for(var i=0;i<tk.length;i++){if(tk[i]==='-'||tk[i]==='/'||tk[i]==='NC'||tk[i]==='N.C.')continue;tot++;if(E.parseChordSymbol(tk[i]))hits++;}
    return tot>0&&(hits/tot)>=.6;
  }
  for(var i=0;i<lines.length;i++){
    var ln=lines[i],tr=ln.trim();if(!tr)continue;
    var dm=tr.match(/^\{([a-zA-Z_]+)\s*:\s*(.+?)\}$/);
    if(dm){var dk=dm[1].toLowerCase(),dv=dm[2].trim();if(dk==='title'||dk==='t')meta.title=dv;else if(dk==='artist'||dk==='subtitle'||dk==='st')meta.artist=dv;else if(dk==='key')meta.key=dv;continue;}
    if(/^\{[a-zA-Z_]+\}$/.test(tr))continue;
    if(/\[[^\]]+\]/.test(ln)){
      var cl='',ms=[],re=/\[([^\]]+)\]/g,last=0,m;
      while((m=re.exec(ln))!==null){cl+=ln.slice(last,m.index);var p=E.parseChordSymbol(m[1]);if(p)ms.push({symbol:m[1].trim(),chord:p,pos:cl.length});last=re.lastIndex;}
      cl+=ln.slice(last);var lead=cl.length-cl.trimStart().length,ct=cl.trim();
      for(var k=0;k<ms.length;k++){var nx=k+1<ms.length?ms[k+1].pos:cl.length;events.push({symbol:ms[k].symbol,chord:ms[k].chord,lyric:ct,hlStart:Math.max(0,ms[k].pos-lead),hlEnd:Math.max(0,nx-lead)});}
      continue;
    }
    if(isChordLine(ln)){
      var cts=[],tre=/[^\s|,]+/g,tm;
      while((tm=tre.exec(ln))!==null){var pc=E.parseChordSymbol(tm[0]);if(pc)cts.push({symbol:tm[0],chord:pc,col:tm.index});}
      var lyr='';if(i+1<lines.length&&lines[i+1].trim()&&!isChordLine(lines[i+1])&&!/^\{/.test(lines[i+1].trim())&&!/\[[^\]]+\]/.test(lines[i+1])){lyr=lines[i+1];i++;}
      for(var c=0;c<cts.length;c++){
        var st=Math.min(cts[c].col,lyr.length),en=Math.min(c+1<cts.length?cts[c+1].col:lyr.length,lyr.length);
        if(lyr&&st>0&&lyr[st-1]!==' '&&lyr[st]!==' ')while(st>0&&lyr[st-1]!==' ')st--;
        events.push({symbol:cts[c].symbol,chord:cts[c].chord,lyric:lyr.trim(),hlStart:Math.max(0,st),hlEnd:Math.max(st,en)});
      }
    }
  }
  return{meta:meta,events:events};
}
function loadSongs(){try{var r=localStorage.getItem(KEY)||localStorage.getItem(LEGACY_KEY);if(!r){saveSongs(DEF);return DEF.slice();}var p=JSON.parse(r);return Array.isArray(p)&&p.length?p:(saveSongs(DEF),DEF.slice());}catch(e){return DEF.slice();}}
function saveSongs(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
g.MonichordSongs={DEFAULT_SONGS:DEF,parseSongText:parseSongText,loadSongs:loadSongs,saveSongs:saveSongs};
})(window);