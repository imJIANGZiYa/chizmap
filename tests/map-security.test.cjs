const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('ui/map.js','utf8'), html=fs.readFileSync('ui/index.html','utf8');
const c=vm.createContext({URL,keys:{a:"synthetic-test-key"}});vm.runInContext(s.slice(s.indexOf('const mapHosts='),s.indexOf('// Do not use the renderer'))+';globalThis.check=mapRequest;globalThis.style=safeMapStyle;globalThis.hosts=[...mapHosts]',c);
for(const host of c.hosts){assert.equal(c.check('https://'+host+'/tile').credentials,'omit');assert.ok(html.includes('https://'+host));}
for(const url of ['https://evil.example/x','http://tiles.openfreemap.org/x','https://tiles.openfreemap.org.evil.example/x','https://user@tiles.openfreemap.org/x','https://tiles.openfreemap.org:444/x','https://nas.example/webapi/entry.cgi','data:text/html,x'])assert.throws(()=>c.check(url));
assert.throws(()=>c.style(null,{sources:{x:{type:'geojson'}}}));assert.throws(()=>c.style(null,{sources:{'photos-local':{type:'vector'}}}));
assert.ok(s.includes('attributionControl:false'));assert.ok(s.includes('span.textContent=text'));assert.ok(!s.includes('innerHTML'));assert.ok(!/connect-src[^;]*\shttps:;/.test(html));
console.log('Map security: host policy, source restrictions, attribution sink and CSP checks passed');

const credits = vm.runInNewContext(s.slice(s.indexOf('const attributionLinks='), s.indexOf('let attributionBody')) + 'attributionLinks');
for (const layer of ['av', 'ar', 'ai']) {
  assert.ok(credits[layer].some(([label]) => label === 'Powered by Esri'));
}
for (const layer of ['ofm', 'av', 'ar']) {
  assert.ok(credits[layer].some(([, url]) => url === 'https://www.openstreetmap.org/copyright'));
}
