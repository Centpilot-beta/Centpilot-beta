'use strict';
const KEY='moneypilot.public-beta.v1';
const lists=['tx','recurring','incomes','debts','wishlist','goals'];
function packageData(storage){
 const state=JSON.parse(storage.getItem(KEY)||'{}');
 if(!state||typeof state!=='object'||Array.isArray(state))throw new Error('Datenformat');
 const k={},g={};
 for(const n of ['.wissen','.geraet','.home']){const raw=storage.getItem(KEY+n);if(raw!==null)k[n]=raw;}
 for(const n of lists)g[n]=(Array.isArray(state[n])?state[n]:[]).filter(x=>x&&typeof x==='object'&&x.id&&!x.bankId);
 return {app:'centpilot',art:'umzug',v:1,at:new Date().toISOString(),k,l:{},g};
}
function backupData(storage){
 const keys=[KEY,...['.wissen','.geraet','.home','.erkennung','.gesehen','.hinweise','.pilot','.logos'].map(x=>KEY+x)];
 const records={};for(const key of keys){const raw=storage.getItem(key);if(raw===null)continue;if(key===KEY){const state=JSON.parse(raw);delete state.sync;delete state.syncStatus;records[key]=JSON.stringify(state);}else records[key]=raw;}
 return {app:'centpilot-beta',art:'lokales-archiv',v:1,at:new Date().toISOString(),records};
}
function saveLocal(data,name){
 const b=new Blob([JSON.stringify(data)],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');
 a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
}
function download(archive){
 if(!confirm('Diese Datei enthält möglicherweise private Finanzdaten und ist unverschlüsselt. Nur lokal speichern?'))return;
 const status=document.getElementById('status');
 try{saveLocal(archive?backupData(localStorage):packageData(localStorage),archive?'CentPilot-Beta-Archiv.json':'CentPilot-Umzug.json');status.textContent='Datei gespeichert. Deine bisherigen Daten wurden nicht verändert.';}
 catch(e){status.textContent='Sicherung nicht erstellt. Deine bisherigen Daten bleiben unverändert.';}
}
if(typeof module!=='undefined')module.exports={packageData,backupData};
if(typeof document!=='undefined'){
 document.getElementById('migration').addEventListener('click',()=>download(false));
 document.getElementById('backup').addEventListener('click',()=>download(true));
 if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
