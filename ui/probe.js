'use strict';
const $=id=>document.getElementById(id);
let offset=0, exhausted=false, stopped=false;
let frame=null,items=[],generation=0,epoch=0,timer=null,busy=false,updateCancel=null;
const log=s=>{$('log').textContent=s;};
const space=()=>$('space').value;
const ready=p=>p.additional?.thumbnail?.sm==='ready'&&typeof p.additional.thumbnail.cache_key==='string'&&Number.isSafeInteger(Number(p.additional.thumbnail.unit_id));
function resetData(){updateCancel?.abort();updateCancel=null;epoch++;offset=0;exhausted=false;stopped=true;$('more').disabled=true;$('increment').disabled=true;$('stop').disabled=true;items=[];window.refreshPhotoMap?.();$('rows').replaceChildren();$('count').textContent='尚未读取';$('thumb').disabled=true;$('gallery').replaceChildren();$('thumbstatus').textContent='';}
function lockPhotoIndex(){
 window.photoAuthenticated=false;
 PhotoIndexDB.setAccount(null);
 busy=false;resetData();
 delete window.lastIdReconciliationPreview;
 for(const id of ['read','reconcile','localrestore','timelineopen','datefilteropen','nasload','nassave'])$(id).disabled=true;
 $('space').disabled=false;
 $('localstatus').textContent='等待确认当前 DSM 账号，旧版未按账号区分的本地索引不会加载。';
 $('nasprogress').hidden=true;
 window.refreshNasSaveState?.();
}
function disconnect(){generation++;clearInterval(timer);timer=null;frame?.remove();frame=null;lockPhotoIndex();$('toggle').disabled=true;$('framehost').hidden=true;log('已断开，本页数据已清除。');}
function win(){try{const w=frame?.contentWindow;if(w?.location.origin===location.origin&&typeof w.SYNO?.API?.RequestPromise==='function')return w;}catch{}return null;}
function init(){
 disconnect();
 const current=document.createElement('iframe');
 frame=current;current.title='Synology Photos 原生页面';current.src='/photo/';
 function waitForPhotos(){
  if(frame!==current)return;
  window.invalidatePhotoSession?.();
  clearInterval(timer);
  const start=Date.now();
  timer=setInterval(()=>{
   const w=win();
   if(w){
    w.performance.setResourceTimingBufferSize(5000);
    clearInterval(timer);timer=null;window.checkPhotoSession?.('frame');
   }else if(Date.now()-start>30000){
    clearInterval(timer);timer=null;
    log('30 秒内未就绪，请检查登录状态并重连。');window.showPhotoLogin?.();
   }
  },500);
 }
 current.addEventListener('load',()=>{
  // A failed Photos API request can redirect the iframe. Do not start
  // another request from that redirect while the session is unverified.
  if(window.photoAuthenticated)waitForPhotos();
 });
 $('framehost').append(current);$('framehost').hidden=false;$('toggle').disabled=false;
 waitForPhotos();log('正在初始化 Photos…');
}
const photosRequest=w=>(api,method,version,params)=>w.SYNO.API.RequestPromise({api,method,version,params});
async function scanCursor(request,prefix){
 try{
  const value=await request(prefix+'.Browse.Diff','get_version',7,{});
  return PhotoDiffEngine.validCursor(value)?value:null;
 }catch{return null;}
}
function errorCode(e){const c=e?.code??e?.error?.code;return /^\d+$/.test(String(c))?String(c):'未知';}
// Reuse the authenticated session token, not the native UI's selected space.
function template(w){const prefix='/photo/synofoto/api/v2/'+(space()==='shared'?'t':'p')+'/Thumbnail/get';for(const r of w.performance.getEntriesByType('resource').slice().reverse()){try{const u=new URL(r.name);if(u.origin!==location.origin||!/^\/photo\/synofoto\/api\/v2\/[pt]\/Thumbnail\/get$/.test(u.pathname))continue;const token=u.searchParams.get('SynoToken');if(!token)continue;const result=new URL(prefix,location.origin);result.searchParams.set('SynoToken',token);return result;}catch{}}return null;}
$('init').onclick=init;$('clear').onclick=disconnect;$('toggle').onclick=()=>{$('framehost').hidden=!$('framehost').hidden;};
function validGPS(p){const v=p.additional?.gps;return v?.latitude!=null&&v?.longitude!=null&&v.latitude!==''&&v.longitude!==''&&Number.isFinite(Number(v.latitude))&&Number.isFinite(Number(v.longitude))&&Math.abs(Number(v.latitude))<=90&&Math.abs(Number(v.longitude))<=180;}
function renderRows(fit=false){ $('rows').replaceChildren();for(const p of items.filter(validGPS).slice(0,100)){const v=p.additional?.gps||{},tr=document.createElement('tr');for(const value of [p.id,p.filename,v.latitude,v.longitude]){const td=document.createElement('td');td.textContent=value??'—';tr.append(td);}$('rows').append(tr);} $('count').textContent=`已扫描 ${offset} 条，索引 ${items.length} 条，有效 GPS ${items.filter(validGPS).length} 张`;window.refreshPhotoMap?.(fit);$('thumb').disabled=!items.some(ready);}
async function scan(mode){
 if(busy||window.isPhotoNasBusy?.())return;
 const w=win();
 if(!w||!window.photoAuthenticated){log('请先确认当前 DSM 账号。');return;}
 const g=generation,e=epoch,sp=space(),valid=()=>g===generation&&e===epoch&&sp===space();
 const prefix=sp==='shared'?'SYNO.FotoTeam':'SYNO.Foto';
 const request=photosRequest(w);
 const requestPage=(off,limit)=>request(prefix+'.Browse.Item','list',7,{
  offset:off,limit,sort_by:'takentime',sort_direction:'desc',additional:['thumbnail','gps','exif','resolution']
 });
 const budget=Number($('budget').value),resuming=mode==='continue';
 let scanned=0,lastUpdate=0;
 stopped=false;busy=true;
 $('read').disabled=true;$('more').disabled=true;$('increment').disabled=true;
 $('stop').disabled=false;$('space').disabled=true;$('thumb').disabled=true;
 try{
  const meta=await PhotoIndexDB.getMeta(sp);
  if(!valid())return;
  const first=await requestPage(0,1);
  if(!valid())return;
  if(!Array.isArray(first?.list))throw Error('Photos 扫描响应异常');
  if(stopped){log('扫描已暂停。');return;}
  const startCursor=resuming?null:await scanCursor(request,prefix);
  if(!valid()||stopped)return;
  let progress=await PhotoIndexDB.beginScan(sp,PhotoIndexDB.revisionOf(meta),resuming,startCursor);
  if(!valid())return;
  const scannedRows=resuming?(await PhotoIndexDB.getAll(sp)).filter(row=>row.scanId===progress.scanId):[];
  if(!valid())return;
  const byId=new Map(scannedRows.map(row=>[row.id,row]));
  offset=progress.offset;exhausted=false;items=scannedRows;
  while(valid()&&!stopped&&!exhausted&&scanned<budget){
   const d=await requestPage(offset,Math.min(100,budget-scanned));
   if(!valid())return;
   if(!Array.isArray(d?.list))throw d?.error||Error('Photos 扫描响应异常');
   if(!d.list.length){exhausted=true;break;}
   const pageRecords=d.list.map(p=>PhotoIndexDB.normalize(p));
   if(pageRecords.some(p=>!Number.isSafeInteger(p.id)||p.id<=0))throw Error('Photos 扫描返回无效 ID');
   progress=await PhotoIndexDB.writeScanPage(sp,pageRecords,offset+d.list.length,progress);
   if(!valid())return;
   for(const record of pageRecords)byId.set(record.id,record);
   offset=progress.offset;scanned+=d.list.length;
   if(scanned-lastUpdate>=5000){
    items=Array.from(byId.values());renderRows(lastUpdate===0&&!resuming);lastUpdate=scanned;
   }
   $('count').textContent='本轮 '+scanned+' 条 · 全量游标 '+offset;
   log('扫描中…');
   await new Promise(r=>setTimeout(r,180));
  }
  if(!valid())return;
  const records=Array.from(byId.values());
  if(exhausted&&!stopped){
   const endCursor=progress.startCursor?await scanCursor(request,prefix):null;
   if(!valid())return;
   if(stopped)exhausted=false;
   else await PhotoIndexDB.completeScan(sp,records,progress,endCursor);
   if(!valid())return;
  }
  items=records;
  renderRows(lastUpdate===0&&!resuming);
  window.refreshLocalIndexStatus?.();
  log(stopped?'已暂停，可继续。':exhausted?'已到空间末尾。':'本轮完成。');
 }catch(err){
  if(valid()){
   if(err instanceof Error){$('localstatus').textContent=err.message;log('扫描未完成：'+err.message);}
   else{log('扫描未完成。错误码：'+errorCode(err));window.checkPhotoSession?.(false);}
  }
 }finally{
  if(valid()){
   const state=await window.PhotoIndexDB?.getMeta(sp).catch(()=>null);
   if(valid()){
    const canContinue=state?.complete===false&&Number.isSafeInteger(state.scanId);
    busy=false;$('read').disabled=false;$('space').disabled=false;$('stop').disabled=true;
    $('more').disabled=!canContinue;
    $('thumb').disabled=!items.some(ready);await window.refreshLocalIndexStatus?.();
   }
  }
 }
}
async function updateIndex(){
 if(busy||window.isPhotoNasBusy?.())return;
 const w=win();if(!w||window.photoAuthenticated!==true){log('Photos 框架未就绪，请重新连接。');return;}
 const g=generation,e=epoch,sp=space(),valid=()=>g===generation&&e===epoch&&sp===space();
 const controller=new AbortController();updateCancel=controller;stopped=false;busy=true;
 for(const id of ['read','more','increment','reconcile','space','thumb','localrestore'])$(id).disabled=true;
 $('stop').disabled=false;window.refreshNasSaveState?.();
 const engine=PhotoDiffEngine.createDiffEngine({request:photosRequest(w),indexDB:PhotoIndexDB});
 const options={signal:controller.signal,isActive:()=>valid()&&window.photoAuthenticated===true,onProgress:({stage,done,total,elapsedMs})=>{
  if(valid()&&!controller.signal.aborted)log(stage+'：'+done.toLocaleString()+(total==null?'':' / '+total.toLocaleString())+' 项 · '+Math.round(elapsedMs/1000)+' 秒');
 }};
 try{
  const meta=await PhotoIndexDB.getMeta(sp);
  if(!valid()||controller.signal.aborted)return;
  if(!meta)throw Error('当前空间没有本地索引，请先重新扫描或恢复。');
  log(meta.complete&&PhotoDiffEngine.validCursor(meta.browseDiffCursor)?'正在读取 Browse.Diff…':'首次建立增量基准：轻量读取现有照片 ID 和基础字段…');
  let result;
  try{result=await engine.syncOnce(sp,options);}
  catch(err){
   if(err?.code!=='REBUILD_REQUIRED'||!valid()||controller.signal.aborted)throw err;
   log('局部更新无法覆盖全部变更，现有索引保留。');
   if(!confirm('本次增量无法确认完整变更范围，将直接执行当前空间的完整元数据重建（不再先做全量 ID 对账）。\n\n旧索引在成功提交前保留，不改动 NAS 原始照片。继续？'))return;
   result=await engine.rebuild(sp,options);
  }
  if(!valid())return;
  const count=await PhotoIndexDB.count(sp);
  if(!valid())return;
  if(result.mode!=='diff'||result.modifyCount||result.deleteCount){
   // Map and timeline read directly from IndexedDB. Only reload the legacy
   // in-memory diagnostics if they are actually in use.
   if(items.length){const records=await PhotoIndexDB.getAll(sp);if(!valid())return;items=records;offset=count;renderRows(false);}
   else {$('count').textContent='本地索引 '+count.toLocaleString()+' 条';window.refreshPhotoMap?.(false);}
  }
  offset=count;exhausted=true;
  const method={diff:'增量更新',migration:'首次轻量迁移',full:'完整元数据重建'}[result.mode];
  log(method+'完成：'+(result.mode==='full'?'重建 '+result.modifyCount.toLocaleString()+' 项':'刷新 '+result.modifyCount.toLocaleString()+' 项，移除 '+result.deleteCount.toLocaleString()+' 项')+
   ' · '+count.toLocaleString()+' 条索引 · '+Math.round(result.elapsedMs/1000)+' 秒 / '+result.requests+' 次 API 请求。NAS 快照请按需手动保存。');
 }catch(err){
  if(valid()){
   if(err?.code==='SYNC_CANCELLED'||controller.signal.aborted)log('更新已停止；未提交的变更不会写入。');
   else if(err?.code==='BASELINE_CHANGED')log('Photos 正在变化，本次未提交。请稍后重试。');
   else if(err?.code==='COVERAGE_MISMATCH')log('列表覆盖范围异常，旧索引已保留；请手动重新扫描。');
   else{log('更新失败：'+(err instanceof Error?err.message:'Photos 错误码 '+errorCode(err))+'。可重试或手动重新扫描。');window.checkPhotoSession?.(false);}
  }
 }finally{
  if(updateCancel===controller)updateCancel=null;
  if(valid()){
   busy=false;$('read').disabled=false;$('space').disabled=false;$('stop').disabled=true;
   const state=await PhotoIndexDB.getMeta(sp).catch(()=>null);
   if(valid()){$('more').disabled=state?.complete!==false||!Number.isSafeInteger(state.scanId);await window.refreshLocalIndexStatus?.();$('thumb').disabled=!items.some(ready);}
  }
 }
}
async function previewIdReconciliation(){
 if(busy||window.isPhotoNasBusy?.())return;
 const w=win();if(!w||window.photoAuthenticated!==true){log('Photos 框架未就绪，请重新连接。');return;}
 const sp=space(),g=generation,e=epoch,prefix=sp==='shared'?'SYNO.FotoTeam':'SYNO.Foto';
 const valid=()=>g===generation&&e===epoch&&sp===space();
 if(!confirm('将只读枚举当前整个照片空间（不限定目录），并与本机 IndexedDB 比较 ID。\n\n不会写入 IndexedDB、不会删除或修改 NAS 数据，也不会推进 Diff 游标。\n\n共享空间可能需要较长时间。继续？'))return;
 const controller=new AbortController();updateCancel=controller;stopped=false;busy=true;
 $('read').disabled=true;$('more').disabled=true;$('increment').disabled=true;$('reconcile').disabled=true;$('stop').disabled=false;$('space').disabled=true;$('thumb').disabled=true;
 const request=photosRequest(w),limit=500,maxPages=4000,maxRecords=1000000;
 const read=async(...args)=>{if(controller.signal.aborted)throw Error('已停止');const pending=request(...args);let cancel;const aborted=new Promise((_,reject)=>{cancel=()=>reject(Error('已停止'));controller.signal.addEventListener('abort',cancel,{once:true});if(controller.signal.aborted)cancel();});try{return await Promise.race([pending,aborted]);}finally{controller.signal.removeEventListener('abort',cancel);}};
 try{
  const before=await read(prefix+'.Browse.Diff','get_version',7,{});if(!PhotoDiffEngine.validCursor(before))throw Error('无法取得有效的开始游标，已停止对账。');
  if(!valid())return;
  const local=await PhotoIndexDB.getAll(sp);if(!valid())return;
  const localIds=new Set(local.map(x=>Number(x.id)));if(localIds.size!==local.length)throw Error('本地索引存在重复 ID，拒绝比较。');
  const remoteIds=new Set();let offset=0,pages=0,total=0,lastProgress=0;
  while(true){
   if(!valid()||controller.signal.aborted)throw Error('已停止');
   if(++pages>maxPages)throw Error('超过安全页数上限，未形成完整结果。');
   const page=await read(prefix+'.Browse.Item','list',7,{offset,limit,sort_by:'takentime',sort_direction:'desc'});
   if(!valid())return;
   if(!Array.isArray(page?.list))throw Error(`列表响应异常（offset ${offset}），未形成完整结果。`);
   if(!page.list.length)break;
   for(const item of page.list){const id=Number(item?.id);if(!Number.isSafeInteger(id)||id<=0)throw Error('服务端返回无效照片 ID，未形成完整结果。');if(remoteIds.has(id))throw Error('分页发现重复 ID：'+id+'；未形成完整结果。');remoteIds.add(id);}
   total+=page.list.length;offset+=page.list.length;
   if(total>maxRecords)throw Error('超过 100 万条安全上限，未形成完整结果。');
   if(total-lastProgress>=5000||page.list.length<limit){log(`只读 ID 对账中：${total.toLocaleString()} 条 · ${pages} 页 · 当前偏移 ${offset.toLocaleString()}`);lastProgress=total;}
   await new Promise(r=>setTimeout(r,40));
  }
  const after=await read(prefix+'.Browse.Diff','get_version',7,{});if(!valid())return;
  if(!PhotoDiffEngine.validCursor(after)||before.diff_version!==after.diff_version||before.version_time!==after.version_time){
   log('对账未通过：扫描期间空间 Diff 游标发生变化或无法确认。结果已丢弃，不提供新增/缺失结论。');return;
  }
  const missing=[],added=[];for(const id of localIds)if(!remoteIds.has(id))missing.push(id);for(const id of remoteIds)if(!localIds.has(id))added.push(id);
  const report={schema:'chizmap-id-reconciliation-preview-v1',space:sp,createdAt:new Date().toISOString(),startCursor:{diff_version:before.diff_version,version_time:before.version_time},endCursor:{diff_version:after.diff_version,version_time:after.version_time},pages,remoteCount:remoteIds.size,localCount:localIds.size,addedCount:added.length,missingCount:missing.length,commonCount:remoteIds.size-added.length,addedSample:added.slice(0,100),missingSample:missing.slice(0,100),complete:true,readOnly:true};
  window.lastIdReconciliationPreview=report;
  const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`ChiZMAP-${sp}-ID-preview-${Date.now()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  log(`只读 ID 对账完成：NAS ${report.remoteCount.toLocaleString()} 条；本地 ${report.localCount.toLocaleString()} 条；共有 ${report.commonCount.toLocaleString()} 条；NAS 新增 ${report.addedCount.toLocaleString()} 条；本地缺失 ${report.missingCount.toLocaleString()} 条。已导出 JSON 报告。\n\n注意：本结果仅代表当前账号可见范围；不执行任何增删改，也不建立元数据完整性或 Diff 基准。`);
 }catch(err){if(valid())log('只读 ID 对账未完成：'+err.message+'。未写入或删除任何数据。');}
 finally{if(updateCancel===controller)updateCancel=null;if(valid()){busy=false;$('read').disabled=false;$('space').disabled=false;$('stop').disabled=true;$('reconcile').disabled=false;await window.refreshLocalIndexStatus?.();$('thumb').disabled=!items.some(ready);}}
}
$('read').onclick=()=>scan('fresh');$('more').onclick=()=>scan('continue');$('increment').onclick=updateIndex;$('reconcile').onclick=previewIdReconciliation;$('stop').onclick=()=>{stopped=true;updateCancel?.abort();log('正在停止…');};
window.refreshLocalIndexStatus=async()=>{
 if(!window.photoAuthenticated)return;
 const sp=space(),e=epoch;
 const valid=()=>window.photoAuthenticated&&sp===space()&&e===epoch;
 try{
  const [m,count,gpsCount]=await Promise.all([
   PhotoIndexDB.getMeta(sp),PhotoIndexDB.count(sp),PhotoIndexDB.countGps(sp)
  ]);
  if(!valid())return;
  $('localstatus').textContent=m
   ?'本地 IndexedDB：'+count.toLocaleString()+' 条元数据 · GPS '+gpsCount.toLocaleString()+' 条 · '+(m.complete?'完整索引':'未完成/部分索引')+' · '+(PhotoDiffEngine.validCursor(m.browseDiffCursor)?(m.baselineCoverage==='basic-fields'?'增量就绪（基础字段）':'增量就绪'):'待建立增量基准')+' · 更新 '+(m.updatedAt||'未知')
   :'本设备尚无本地索引';
  $('localrestore').disabled=busy||!!window.isPhotoNasBusy?.()||!m||!count;
  $('increment').disabled=window.photoAuthenticated!==true||(!count&&!(m?.complete&&m.browseDiffCursor))||busy||!!window.isPhotoNasBusy?.();
  if(!busy&&!window.isPhotoNasBusy?.())$('more').disabled=m?.complete!==false||!Number.isSafeInteger(m.scanId);
  if($('reconcile'))$('reconcile').disabled=window.photoAuthenticated!==true||!count||busy||!!window.isPhotoNasBusy?.();
 }catch(e){
  if(!valid())return;
  $('localstatus').textContent='IndexedDB 不可用：'+e.message;
  $('localrestore').disabled=true;
  $('increment').disabled=true;
  if($('reconcile'))$('reconcile').disabled=true;
 }
 window.refreshNasSaveState?.();
};
$('localrestore').onclick=async()=>{
 if(!window.photoAuthenticated||busy||window.isPhotoNasBusy?.())return;
 const sp=space(),e=epoch,valid=()=>e===epoch&&sp===space();
 try{
  const meta=await PhotoIndexDB.getMeta(sp);
  if(!valid())return;
  if(!meta)throw Error('本地没有可恢复的索引');
  if(!meta.complete&&!confirm('本地索引尚未完成全量扫描，可能不完整。仍要恢复吗？'))return;
  const records=await PhotoIndexDB.getAll(sp);
  if(!valid())return;
  items=records.map(({space:storedSpace,dateKey,hasGps,gpsKey,scanId,...p})=>p);
  offset=meta.offset??records.length;exhausted=!!meta.exhausted;renderRows(false);
  log(`已从本地 IndexedDB 恢复 ${items.length} 条元数据（GPS ${items.filter(validGPS).length} 条）。`);
  $('more').disabled=meta.complete!==false||!Number.isSafeInteger(meta.scanId);
  $('increment').disabled=!items.length;
 }catch(e){if(valid())log('本地恢复失败：'+e.message);}
};
window.refreshLocalIndexStatus?.();
$('thumb').onclick=async()=>{const w=win();if(!w||!items.length)return;const g=generation,e=++epoch;const valid=()=>g===generation&&e===epoch;const gallery=$('gallery');gallery.replaceChildren();$('thumb').disabled=true;let ok=0,fail=0;const selected=items.filter(ready).slice(0,5);try{if(!template(w)){ $('framehost').hidden=false;$('thumbstatus').textContent='尚未获取原生会话图片令牌。请展开 Photos 并加载任意空间的照片，再重试。';return;}for(const p of selected){if(!valid())return;const t=p.additional.thumbnail;const cell=document.createElement('div'),img=document.createElement('img'),label=document.createElement('small');img.alt='照片缩略图';img.referrerPolicy='no-referrer';label.textContent=String(p.id);cell.append(img,label);gallery.append(cell);let success=false;for(let attempt=0;attempt<2&&!success&&valid();attempt++){const u=template(w);if(!u)break;u.searchParams.set('id',String(t.unit_id));u.searchParams.set('cache_key',JSON.stringify(t.cache_key));u.searchParams.set('type','"unit"');u.searchParams.set('size','"sm"');success=await new Promise(resolve=>{const finish=v=>{clearTimeout(timeout);img.onload=null;img.onerror=null;resolve(v);};const timeout=setTimeout(()=>finish(false),12000);img.onload=()=>finish(true);img.onerror=()=>finish(false);img.src=u.href;});if(!success){img.removeAttribute('src');if(valid())await new Promise(r=>setTimeout(r,600));}}if(!valid())return;if(success)ok++;else{fail++;label.textContent+=' · 加载失败';} $('thumbstatus').textContent=`成功 ${ok} / 失败 ${fail} / 共 ${selected.length}`;}if(fail)$('thumbstatus').textContent+='；请检查会话及所选空间权限，必要时重连。';}finally{if(valid())$('thumb').disabled=false;}};
window.photoIndex=()=>items;window.photoDateKey=p=>{const n=Number(p.time??p.takentime);if(!Number.isFinite(n)||n<=0)return '';const d=new Date(n<1e12?n*1000:n);return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;};window.addEventListener('pagehide',disconnect);window.addEventListener('pageshow',e=>{if(e.persisted)window.startPhotoSession?.();});
