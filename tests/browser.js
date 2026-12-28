// node tests/browser.js [site folder]  - drives the page as a visitor would
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');const dir=process.argv[2]||'docs';
(async()=>{const T={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json'};const s=http.createServer((q,r)=>{const f=path.join(dir,q.url==='/'?'index.html':q.url);if(!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('content-type',T[f.split('.').pop()]||'');r.end(fs.readFileSync(f))}).listen(8124);
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),errs=[];
for(const [w,h] of [[1360,900],[720,900],[360,740]]){const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>errs.push(w+': '+e.message));
 await p.addInitScript(()=>{window.played=[];const o=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){const d=this.buffer.getChannelData(0);played.push([this.buffer.duration,Math.max(...d.slice(0,20000).map(Math.abs))]);return o.apply(this,a)}});
 await p.goto('http://localhost:8124/');await p.waitForSelector('#svg .v');const lab=()=>p.$$eval('#svg .v',v=>v.map(x=>x.getAttribute('aria-label')).join('|')),name=()=>p.textContent('#card h3');
 assert.equal((await p.$$('#svg .v')).length,32);const a0=await lab();await p.selectOption('#s-who','3');assert.notEqual(await lab(),a0,'choosing another subject changes the words');
 const n0=await name();await p.$eval('#svg .v[data-v="4"] .hit',e=>e.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.notEqual(await name(),n0,'clicking a village opens it');
 await p.focus('#svg .v[data-v="7"]');await p.keyboard.press('Enter');assert.equal(await name(),(await p.getAttribute('#svg .v[data-v="7"]','aria-label')).split(':')[0],'Enter opens the focused village');
 await p.$eval('#gen',e=>{e.value=100;e.dispatchEvent(new Event('input'))});assert.equal((await p.$$('#svg .v')).length,2,'two villages in generation 100');assert.match(await p.textContent('#when'),/Generation 100\. 2 villages/);
 await p.click('#b-play');await p.waitForTimeout(1300);await p.click('#b-play');const g=+await p.$eval('#gen',e=>e.value);assert(g>=110&&g<=150,'history plays and pauses, at '+g);
 await p.click('#b-walk');await p.waitForTimeout(2600);await p.click('#b-walk');const k=await p.evaluate(()=>played);assert(k.length>=4&&k.every(([d,m])=>d>.25&&d<4&&m>.2&&m<=1),'phrases are audible');
 await p.click('#b-rec');await p.click('#b-tru');assert.equal((await p.evaluate(()=>played)).length,k.length+2);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll at '+w);assert(!/undefined|NaN|stub/.test(await p.innerText('body')),'no broken text');console.log('ok  ',w+'px:',k.length,'phrases played');await p.close();}
assert.deepEqual(errs,[]);await b.close();s.close();console.log('ok   no script errors')})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
