const assert=require('node:assert/strict'),fs=require('fs'),{chromium,devices}=require('playwright');
const base=process.argv[2]||'http://localhost:8000/';
(async()=>{const browser=await chromium.launch();try{
 const ctx=await browser.newContext({...devices['iPhone 13'],acceptDownloads:true,serviceWorkers:'block'}),p=await ctx.newPage(),external=[],errors=[];
 await ctx.route(u=>new URL(u).origin!==new URL(base).origin,r=>{external.push(r.request().url());return r.abort();});
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base);await p.getByText('Hier geht es zum Datenumzug.').click();await p.waitForURL(base+'app/');
 assert.equal(await p.locator('#main-app').getAttribute('href'),'https://mrtdog1919.github.io/Toms-DIGITAL-SYSTEMS/');
 await p.evaluate(()=>{localStorage.setItem('moneypilot.public-beta.v1',JSON.stringify({tx:[{id:'one',name:'TEST_ONLY'}],sync:{token:'FAKE_TOKEN'}}));localStorage.setItem('moneypilot.public-beta.v1.wissen','{"notes":["FICTION"]}');localStorage.setItem('moneypilot.v1','REAL_UNTOUCHED');});
 const before=await p.evaluate(()=>JSON.stringify(localStorage));
 p.once('dialog',d=>d.dismiss());await p.click('#migration');assert.equal(await p.locator('#status').textContent(),'');
 for(const [id,kind] of [['#migration','umzug'],['#backup','lokales-archiv']]){
  p.once('dialog',d=>d.accept());const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
  const raw=fs.readFileSync(await d.path(),'utf8');assert.equal(JSON.parse(raw).art,kind);assert.doesNotMatch(raw,/REAL_UNTOUCHED|FAKE_TOKEN/);assert.match(raw,/TEST_ONLY/);
 }
 assert.equal(await p.evaluate(()=>JSON.stringify(localStorage)),before);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 console.log('Beta migration UI: no external request, cancel, both local downloads, no local data changes.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
