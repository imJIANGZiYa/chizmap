'use strict';
(()=>{
const el=id=>document.getElementById(id);
const dir='/home/PhotoMap',legacyPattern=/^(personal|shared)-index-v2-\d{13}-[a-f0-9]{16}\.json$/,manifestPattern=/^(personal|shared)-manifest-v1-\d{13}-[a-f0-9]{16}\.json$/;
const chunkPattern=/^(personal|shared)-chunk-v1-[a-f0-9]{16}-\d{2}\.json$/;
const SHARDS=64;
function progress(stage,done=0,total=SHARDS,detail=''){
 const bar=el('nasprogress'),fill=el('nasprogressfill'),label=el('nasprogresslabel');
 if(!bar||!fill||!label)return;
 bar.hidden=false;const pct=total?Math.max(0,Math.min(100,done/total*100)):0;
 fill.style.width=pct+'%';label.textContent=detail?`${stage} · ${done}/${total} · ${detail}`:`${stage} · ${done}/${total}`;
}
function progressDone(message){progress(message,1,1);setTimeout(()=>{const b=el('nasprogress');if(b)b.hidden=true;},3500);}
let working=false,run=0,localCount=0,localMeta=null,refreshingState=false;
function photos(){const w=win();if(!w)throw Error('Photos 会话未就绪');return w;}
function update(){
 const hasSession=!!win()&&window.photoAuthenticated===true;
 const idle=!working&&!busy;
 const canLoad=idle&&hasSession;
 // Older builds may have photo records without a META_STORE row.
 const canSave=canLoad&&localCount>0;
 el('nasload').disabled=!canLoad;
 el('nassave').disabled=!canSave;
 el('nassave').title=!hasSession?'等待 Photos 授权':!idle?'有任务正在运行':localCount<=0?'当前空间 IndexedDB 没有照片记录':'保存当前 IndexedDB 索引';
}
async function refreshLocalState(){
 if(refreshingState||!window.PhotoIndexDB)return;
 refreshingState=true;
 try{const sp=space();const [count,meta]=await Promise.all([PhotoIndexDB.count(sp),PhotoIndexDB.getMeta(sp)]);if(sp===space()){localCount=count;localMeta=meta;}}
 catch(e){localCount=0;localMeta=null;}
 finally{refreshingState=false;update();}
}
window.refreshNasSaveState=refreshLocalState;
window.isPhotoNasBusy=()=>working;
window.whatsomapNasDebug=()=>({
 space:space(),photoAuthenticated:window.photoAuthenticated===true,
 hasPhotosFrame:!!win(),busy,working,localCount,hasMeta:!!localMeta,
 meta:localMeta?{complete:!!localMeta.complete,offset:localMeta.offset??null,updatedAt:localMeta.updatedAt??null}:null,
 saveDisabled:el('nassave').disabled,loadDisabled:el('nasload').disabled
});
// The probe script's first IndexedDB status refresh runs before this file is
// loaded (script order: probe.js, then nas-probe.js). Re-read the current
// space immediately so a page opened with an existing IndexedDB can enable
// NAS save without requiring a new scan.
queueMicrotask(()=>refreshLocalState());
window.addEventListener('pageshow',()=>refreshLocalState());
el('space').addEventListener('change',()=>refreshLocalState());
function token(w){for(const r of w.performance.getEntriesByType('resource').slice().reverse()){try{const u=new URL(r.name);if(u.origin===location.origin&&u.searchParams.get('SynoToken'))return u.searchParams.get('SynoToken');}catch{}}throw Error('未取得 Photos 会话令牌，请展开 Photos 并加载照片后重试');}
async function call(api,method,params){const w=photos();return w.SYNO.API.RequestPromise({api:'SYNO.FileStation.'+api,version:2,method,params});}
async function list(path){const d=await call('List','list',{folder_path:path,offset:0,limit:1000});if(!Array.isArray(d?.files))throw Error('目录读取失败');return d.files;}
async function ensure(create){const root=await list('/home');if(root.some(x=>x.isdir&&x.path===dir))return true;if(!create)return false;const d=await call('CreateFolder','create',{folder_path:'/home',name:'PhotoMap',force_parent:false});if(!d?.folders?.some(x=>x.path===dir))throw Error('目录创建失败');return true;}
async function auth(){const sp=space(),api=sp==='shared'?'SYNO.FotoTeam.Browse.Item':'SYNO.Foto.Browse.Item';const d=await photos().SYNO.API.RequestPromise({api,version:7,method:'list',params:{offset:0,limit:1,additional:['gps']}});if(!Array.isArray(d?.list))throw Error('Photos 未授权');await list('/home');}
function url(api,method){const u=new URL('/webapi/entry.cgi',location.origin);u.searchParams.set('api','SYNO.FileStation.'+api);u.searchParams.set('version','2');u.searchParams.set('method',method);u.searchParams.set('SynoToken',token(photos()));return u;}
async function download(name){if(!legacyPattern.test(name)&&!manifestPattern.test(name)&&!chunkPattern.test(name))throw Error('无效文件名');const u=url('Download','download');u.searchParams.set('path',JSON.stringify([dir+'/'+name]));u.searchParams.set('mode','download');const r=await photos().fetch(u.href,{credentials:'same-origin',cache:'no-store',redirect:'error'});if(!r.ok)throw Error('下载 HTTP '+r.status);const blob=await r.blob();if(blob.size>100*1024*1024)throw Error('索引超过100MB');return await blob.text();}
async function upload(name,text){const form=new FormData();form.append('overwrite','false');form.append('path',dir);form.append('mtime',String(Date.now()));form.append('size','undefined');form.append('file',new Blob([text],{type:'application/json'}),name);const r=await photos().fetch(url('Upload','upload').href,{method:'POST',credentials:'same-origin',body:form,redirect:'error'});let j;try{j=await r.json();}catch{throw Error('上传响应无法解析：'+name);}if(!r.ok||!j.success)throw Error('上传失败 '+name+'（'+errorCode(j)+'）');}
function validRecord(p){return p&&Number.isSafeInteger(Number(p.id))&&typeof p.filename==='string'&&p.additional&&typeof p.additional==='object';}
function validate(d,expectedSpace){if(d?.schema!==2||d.space!==expectedSpace||!Number.isSafeInteger(d.offset)||d.offset<0||d.offset>1000000||typeof d.exhausted!=='boolean'||!Array.isArray(d.records)||d.records.length>1000000||d.records.some(p=>!validRecord(p)))throw Error('索引格式无效或空间不匹配');const seen=new Set();for(const p of d.records){const id=Number(p.id);if(seen.has(id))throw Error('索引存在重复照片 ID');seen.add(id);}return d;}
function canonicalRecord(p){return {id:Number(p.id),filename:p.filename||'',filesize:p.filesize??0,folder_id:p.folder_id??null,time:p.time??p.takentime??null,indexed_time:p.indexed_time??null,type:p.type??null,live_type:p.live_type??null,additional:{gps:p.additional?.gps??null,exif:p.additional?.exif??null,resolution:p.additional?.resolution??null,thumbnail:p.additional?.thumbnail??null}};}
async function snapshotHashes(records){
 const buckets=Array.from({length:SHARDS},()=>[]);
 for(const raw of records){const p=canonicalRecord(raw);if(!Number.isSafeInteger(p.id))throw Error('本地索引包含无效照片 ID，已阻止恢复覆盖');buckets[shardFor(p.id)].push(p);}
 const hashes=[];
 for(let i=0;i<SHARDS;i++){buckets[i].sort((a,b)=>a.id-b.id);hashes.push(await digest(JSON.stringify({schema:1,space:space(),shard:i,records:buckets[i]})));}
 return hashes;
}
async function protectLocalBeforeRestore(sp,incoming,sourceLabel){
 const meta=await PhotoIndexDB.getMeta(sp);
 const local=await PhotoIndexDB.getAll(sp);
 const revision=PhotoIndexDB.revisionOf(meta);
 if(!local.length)return revision;
 const [localHashes,incomingHashes]=await Promise.all([snapshotHashes(local),snapshotHashes(incoming)]);
 const same=local.length===incoming.length&&localHashes.every((h,i)=>h===incomingHashes[i]);
 if(same){log(`本地与${sourceLabel}内容一致（${local.length.toLocaleString()} 条）；允许恢复，不会丢失本地独有数据。`);return revision;}
 const gps=local.reduce((n,p)=>n+(p.hasGps?1:0),0);
 const state=meta?.complete?'完整索引':'部分/未完成索引';
 const message=`检测到本地索引与${sourceLabel}内容不同！\n\n本地：${local.length.toLocaleString()} 条（GPS ${gps.toLocaleString()}，${state}）\n${sourceLabel}：${incoming.length.toLocaleString()} 条\n\n继续恢复将整体替换当前空间的本地索引，可能丢失尚未保存到 NAS 的新增、修改或删除。\n\n建议先取消并保存本地索引。确定要用 NAS 快照覆盖吗？`;
 if(!confirm(message))throw Error('已取消恢复：本地索引与 NAS 快照不同，原数据保持不变。建议先保存本地索引。');
 return revision;
}

const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
// Pure-JS SHA-256 fallback: SubtleCrypto.digest is unavailable on some DSM
// HTTP / embedded origins. Keep snapshot hashes deterministic across clients.
function sha256Fallback(text){
 const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
 const bytes=Array.from(new TextEncoder().encode(text)),bitLen=bytes.length*8;
 bytes.push(0x80);while(bytes.length%64!==56)bytes.push(0);
 const hi=Math.floor(bitLen/0x100000000),lo=bitLen>>>0;
 for(let i=3;i>=0;i--)bytes.push((hi>>>(i*8))&255);
 for(let i=3;i>=0;i--)bytes.push((lo>>>(i*8))&255);
 const rotr=(x,n)=>(x>>>n)|(x<<(32-n)),w=new Uint32Array(64);
 for(let off=0;off<bytes.length;off+=64){
  for(let i=0;i<16;i++){const j=off+i*4;w[i]=((bytes[j]<<24)|(bytes[j+1]<<16)|(bytes[j+2]<<8)|bytes[j+3])>>>0;}
  for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2],s0=rotr(x,7)^rotr(x,18)^(x>>>3),s1=rotr(y,17)^rotr(y,19)^(y>>>10);w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;}
  let [a,b,c,d,e,f,g,h]=H;
  for(let i=0;i<64;i++){const S1=rotr(e,6)^rotr(e,11)^rotr(e,25),ch=(e&f)^(~e&g),t1=(h+S1+ch+K[i]+w[i])>>>0,S0=rotr(a,2)^rotr(a,13)^rotr(a,22),maj=(a&b)^(a&c)^(b&c),t2=(S0+maj)>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}
  H[0]=(H[0]+a)>>>0;H[1]=(H[1]+b)>>>0;H[2]=(H[2]+c)>>>0;H[3]=(H[3]+d)>>>0;H[4]=(H[4]+e)>>>0;H[5]=(H[5]+f)>>>0;H[6]=(H[6]+g)>>>0;H[7]=(H[7]+h)>>>0;
 }
 return H.map(x=>x.toString(16).padStart(8,'0')).join('');
}
async function digest(text){
 const bytes=new TextEncoder().encode(text);
 if(globalThis.crypto?.subtle?.digest)return hex(await globalThis.crypto.subtle.digest('SHA-256',bytes));
 return sha256Fallback(text);
}
function nonce(){const a=new Uint8Array(8);if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(a);else for(let i=0;i<a.length;i++)a[i]=Math.floor(Math.random()*256);return Array.from(a,v=>v.toString(16).padStart(2,'0')).join('');}
function shardFor(id){return Number(id)%SHARDS;}
async function task(fn){if(working||busy)return;working=true;const g=generation,e=epoch,n=run,sp=space();const guard=()=>{if(g!==generation||e!==epoch||n!==run||sp!==space())throw Error('会话或空间已变化');};el('init').disabled=true;el('space').disabled=true;el('read').disabled=true;el('more').disabled=true;el('increment').disabled=true;el('thumb').disabled=true;update();try{await auth();guard();await fn(guard,sp);}catch(err){const msg=err instanceof Error?err.message:'原生 API 错误 '+errorCode(err);if(el('nasprogresslabel'))el('nasprogresslabel').textContent='恢复中断：'+msg;log('操作失败：'+msg);}finally{working=false;el('init').disabled=false;if(g===generation&&e===epoch){el('space').disabled=false;el('read').disabled=!win();el('more').disabled=exhausted||offset===0;el('increment').disabled=!items.length;el('thumb').disabled=!items.some(ready);}update();await window.refreshLocalIndexStatus?.();}}
el('nassave').onclick=()=>task(async(guard,sp)=>{
 // IndexedDB is the source of truth. The in-memory items/offset belong to the
 // current page scan session and may be empty after reload or incremental sync.
 const [stored,meta]=await PhotoIndexDB.getSpaceSnapshot(sp);
 guard();
 if(!stored.length)throw Error('当前空间没有可保存的 IndexedDB 索引；请先扫描、增量同步或从本地/NAS 恢复。');
 const effectiveMeta=meta||{space:sp,complete:false,exhausted:false,offset:stored.length,source:'legacy-indexeddb-without-meta'};
 const records=stored.map(canonicalRecord);
 const saveOffset=Number.isSafeInteger(Number(effectiveMeta.offset))?Number(effectiveMeta.offset):records.length;
 const saveExhausted=!!effectiveMeta.exhausted;
 const saveComplete=!!effectiveMeta.complete;
 const data={schema:2,space:sp,offset:saveOffset,exhausted:saveExhausted,complete:saveComplete,createdAt:new Date().toISOString(),photoCount:records.length,gpsCount:records.filter(validGPS).length,records};
 validate(data,sp);if(records.length>1000000)throw Error('记录数超过安全上限');
 const buckets=Array.from({length:SHARDS},()=>[]);
 for(const r of records)buckets[shardFor(r.id)].push(r);
 const id=nonce(),manifestName=`${sp}-manifest-v1-${Date.now()}-${id}.json`;
 await ensure(true);guard();
 let previous=null;
 const files=await list(dir);
 const old=files.filter(x=>!x.isdir&&x.name.startsWith(sp+'-manifest-v1-')&&manifestPattern.test(x.name)).sort((a,b)=>b.name.localeCompare(a.name));
 if(old.length){try{previous=JSON.parse(await download(old[0].name));if(previous?.schema!==1||previous?.space!==sp||!Array.isArray(previous?.chunks))previous=null;}catch{previous=null;}}
 if(previous?.complete===true&&!data.complete)throw Error(`为保护 NAS 上较完整的快照，拒绝用当前 ${data.complete?'完整':'部分'}索引（${data.photoCount} 条）覆盖已有完整快照（${previous.photoCount} 条）。请先恢复/补全本地索引后再保存。`);
 // A complete, current index may legitimately be smaller after Photos deletes.
 if(previous?.complete===true&&data.complete&&data.photoCount<Number(previous.photoCount||0)){
  if(!PhotoDiffEngine.validCursor(effectiveMeta.browseDiffCursor))throw Error('当前记录少于旧完整快照且尚无可信增量基准；请先更新索引。');
  if(!confirm('当前完整索引比上次快照少 '+(Number(previous.photoCount)-data.photoCount)+' 条，可能是 Photos 中的正常删除。继续保存新快照？旧 Manifest 和分块不会删除。'))return;
 }
 const chunks=[],uploaded=[];let uploadedBytes=0,unchanged=0;
 for(let i=0;i<SHARDS;i++){
  guard();
  const text=JSON.stringify({schema:1,space:sp,shard:i,records:buckets[i]});
  const hash=await digest(text),prior=previous?.chunks?.find(x=>x.shard===i);
  let name=prior?.name;
  if(!prior||prior.sha256!==hash||!name||!chunkPattern.test(name)){
   name=`${sp}-chunk-v1-${id}-${String(i).padStart(2,'0')}.json`;
   log(`正在保存分块 ${i+1}/${SHARDS}…`);
   await upload(name,text);uploaded.push(name);uploadedBytes+=new Blob([text]).size;
  }else unchanged++;
  chunks.push({shard:i,name,sha256:hash,bytes:new Blob([text]).size,count:buckets[i].length});
 }
 guard();
 const manifest={schema:1,space:sp,createdAt:data.createdAt,photoCount:records.length,gpsCount:data.gpsCount,offset:saveOffset,exhausted:saveExhausted,complete:saveComplete,shardCount:SHARDS,chunks};
 // Optional additive metadata; v1 Manifest and all 64 chunk formats stay unchanged.
 if(saveComplete&&saveExhausted&&saveOffset===records.length&&PhotoDiffEngine.validCursor(effectiveMeta.browseDiffCursor)){
  manifest.syncBaseline={schema:1,space:sp,sourceRevision:PhotoIndexDB.revisionOf(effectiveMeta),
   coverage:effectiveMeta.baselineCoverage==='basic-fields'?'basic-fields':'full-metadata',
   cursor:{diff_version:effectiveMeta.browseDiffCursor.diff_version,version_time:effectiveMeta.browseDiffCursor.version_time}};
 }
 const manifestText=JSON.stringify(manifest);
 log('数据块已上传；正在提交 Manifest…');
 await upload(manifestName,manifestText);
 guard();
 log(`NAS 分块索引保存成功：${records.length.toLocaleString()} 条（${saveComplete?'完整索引':'部分索引'}）；本次上传 ${uploaded.length} 个数据块（${(uploadedBytes/1048576).toFixed(2)} MB），复用 ${unchanged} 个未变化数据块；Manifest 最后提交。未执行全量回读。`);
 await refreshLocalState();
});
el('nasload').onclick=()=>task(async(guard,sp)=>{
 progress('正在准备恢复',0,SHARDS,'读取快照目录');
 if(offset&&!confirm('恢复 NAS 索引将替换当前页面扫描结果，继续？'))return;
 if(!await ensure(false))throw Error('尚无索引目录');
 const files=await list(dir);
 const manifests=files.filter(x=>!x.isdir&&x.name.startsWith(sp+'-manifest-v1-')&&manifestPattern.test(x.name)).sort((a,b)=>b.name.localeCompare(a.name));
 let data=null,manifestName='';
 for(const f of manifests.slice(0,5)){try{const m=JSON.parse(await download(f.name));if(m?.schema===1&&m.space===sp&&Array.isArray(m.chunks)&&m.chunks.length===SHARDS){data={manifest:m,records:[]};manifestName=f.name;break;}}catch{guard();}}
 if(data){
  const seen=new Set();
  const ordered=data.manifest.chunks.slice().sort((a,b)=>a.shard-b.shard);let downloadedBytes=0,totalBytes=ordered.reduce((n,c)=>n+(Number(c.bytes)||0),0);
  progress('正在读取 NAS Manifest',0,SHARDS,'准备下载分片');
  for(let ci=0;ci<ordered.length;ci++){
   const c=ordered[ci];
   guard();if(!chunkPattern.test(c.name)||!Number.isInteger(c.shard)||c.shard<0||c.shard>=SHARDS)throw Error('Manifest 包含无效数据块引用');
   progress('下载并校验数据块',ci,SHARDS,`${(downloadedBytes/1048576).toFixed(1)} / ${(totalBytes/1048576).toFixed(1)} MB`);
   const text=await download(c.name);downloadedBytes+=new Blob([text]).size;
   if(await digest(text)!==c.sha256)throw Error('数据块 SHA-256 校验失败：'+c.name);
   const block=JSON.parse(text);if(block?.schema!==1||block.space!==sp||block.shard!==c.shard||!Array.isArray(block.records))throw Error('数据块结构或空间不匹配：'+c.name);
   if(block.records.length!==c.count)throw Error('数据块记录数不匹配：'+c.name);
   for(const r of block.records){if(!validRecord(r)||shardFor(r.id)!==c.shard||seen.has(Number(r.id)))throw Error('数据块包含无效或重复照片 ID');seen.add(Number(r.id));data.records.push(r);}
   progress('下载并校验数据块',ci+1,SHARDS,`${(downloadedBytes/1048576).toFixed(1)} / ${(totalBytes/1048576).toFixed(1)} MB`);
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  const m=data.manifest;if(data.records.length!==m.photoCount)throw Error('Manifest 总记录数与数据块不一致');
  progress('正在检查本地索引一致性',SHARDS,SHARDS,'尚未写入 IndexedDB');
  guard();const revision=await protectLocalBeforeRestore(sp,data.records,'NAS 快照');guard();
  progress('正在写入本地 IndexedDB',SHARDS,SHARDS,`${data.records.length.toLocaleString()} 条记录`);
  // The authorized account's /home is the normal snapshot boundary. A copied
  // manifest or changed account permissions cannot be proven equivalent.
  const sb=m.syncBaseline;
  const eligible=m.complete===true&&m.exhausted===true&&m.offset===data.records.length&&
   sb?.schema===1&&sb.space===sp&&Number.isSafeInteger(sb.sourceRevision)&&sb.sourceRevision>=0&&
   ['basic-fields','full-metadata'].includes(sb.coverage)&&PhotoDiffEngine.validCursor(sb.cursor);
  const syncBaseline=eligible&&confirm('该快照包含增量游标。确认它来自当前 NAS、当前账号及相同可见范围？\n确定：恢复后继续增量更新。取消：照常恢复照片索引，下次更新时重新建立基准。')?sb:null;
  guard();
  await PhotoIndexDB.replaceAll(sp,data.records,{complete:m.complete,offset:m.offset,exhausted:m.exhausted,source:'nas-chunked-snapshot',snapshot:manifestName,createdAt:m.createdAt,syncBaseline},revision);guard();items=data.records;offset=m.offset;exhausted=m.exhausted;renderRows(false);window.refreshLocalIndexStatus?.();progressDone('恢复完成');log(`已恢复分块 NAS 索引：${items.length.toLocaleString()} 条元数据，GPS ${items.filter(validGPS).length.toLocaleString()} 条；${SHARDS} 个数据块均通过 SHA-256 校验。`);
  return;
 }
 const legacy=files.filter(x=>!x.isdir&&x.name.startsWith(sp+'-index-v2-')&&legacyPattern.test(x.name)).sort((a,b)=>b.name.localeCompare(a.name));
 if(!legacy.length)throw Error('没有找到分块 Manifest 或旧版 v2 全量快照');
 let oldData;for(const f of legacy.slice(0,5)){try{oldData=validate(JSON.parse(await download(f.name)),sp);break;}catch{guard();}}
 if(!oldData)throw Error('最近五份旧版 v2 快照均无法读取');
 guard();const revision=await protectLocalBeforeRestore(sp,oldData.records,'旧版 NAS 快照');guard();await PhotoIndexDB.replaceAll(sp,oldData.records,{complete:oldData.complete,offset:oldData.offset,exhausted:oldData.exhausted,source:'nas-legacy-v2',snapshot:legacy[0].name,createdAt:oldData.createdAt},revision);guard();items=oldData.records;offset=oldData.offset;exhausted=oldData.exhausted;renderRows(false);window.refreshLocalIndexStatus?.();log(`已恢复旧版 v2 快照：${items.length.toLocaleString()} 条。建议随后保存一次，迁移为分块格式。`);
});
el('clear').addEventListener('click',()=>{++run;log('已断开');update();});window.addEventListener('pagehide',()=>{++run;});setInterval(()=>{update();refreshLocalState();},1500);refreshLocalState();
})();
