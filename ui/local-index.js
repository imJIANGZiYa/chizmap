'use strict';
(()=>{
const DB_VERSION=2,PHOTO_STORE='photos',META_STORE='meta';
let account=null;
const accountKey=()=>account?.key??null;
function setAccount(key){
 if(key!==null&&(typeof key!=='string'||!/^\d+-\d+$/.test(key)))throw Error('无效账号标识');
 if(key===accountKey())return;
 const previous=account;
 account=key===null?null:{key,db:null,opening:null,transactions:new Set()};
 if(!previous)return;
 for(const tx of previous.transactions){try{tx.abort();}catch{}}
 previous.db?.close();
}
function open(scope){
 if(scope.opening)return scope.opening;
 scope.opening=new Promise((resolve,reject)=>{
  const req=indexedDB.open('whatsomap-index-account-'+scope.key,DB_VERSION);
  req.onupgradeneeded=event=>{
   if(scope!==account){req.transaction.abort();return;}
   const db=req.result;
   let photos;
   if(!db.objectStoreNames.contains(PHOTO_STORE))photos=db.createObjectStore(PHOTO_STORE,{keyPath:['space','id']});
   else photos=req.transaction.objectStore(PHOTO_STORE);
   if(!photos.indexNames.contains('bySpace'))photos.createIndex('bySpace','space',{unique:false});
   if(!photos.indexNames.contains('bySpaceDate'))photos.createIndex('bySpaceDate',['space','dateKey'],{unique:false});
   // IndexedDB keys cannot contain booleans. The former [space, hasGps]
   // compound index silently omitted those records and IDBKeyRange.only()
   // threw DataError on Safari. Use a numeric 1/0 key instead.
   if(photos.indexNames.contains('bySpaceGps'))photos.deleteIndex('bySpaceGps');
   if(!photos.indexNames.contains('bySpaceGpsKey'))photos.createIndex('bySpaceGpsKey',['space','gpsKey'],{unique:false});
   if(!db.objectStoreNames.contains(META_STORE))db.createObjectStore(META_STORE,{keyPath:'space'});
   if(event.oldVersion<2){
    const cursorReq=photos.openCursor();
    cursorReq.onsuccess=()=>{
     const cursor=cursorReq.result;
     if(!cursor)return;
     const value=cursor.value;
     value.gpsKey=value.hasGps===true?1:0;
     cursor.update(value);
     cursor.continue();
    };
   }
  };
  req.onsuccess=()=>{
   const db=req.result;
   if(scope!==account){db.close();reject(Error('DSM 会话已变化'));return;}
   scope.db=db;
   db.onversionchange=()=>{db.close();scope.db=null;scope.opening=null;};
   resolve(db);
  };
  req.onerror=()=>{scope.opening=null;reject(req.error||Error('IndexedDB 打开失败'));};
 });
 return scope.opening;
}
async function connection(){
 const scope=account;
 if(!scope)throw Error('等待确认当前 DSM 账号');
 const db=await open(scope);
 if(scope!==account)throw Error('DSM 会话已变化');
 return {
  transaction(stores,mode){
   if(scope!==account)throw Error('DSM 会话已变化');
   const tx=db.transaction(stores,mode);
   scope.transactions.add(tx);
   const forget=()=>scope.transactions.delete(tx);
   tx.addEventListener('complete',forget,{once:true});
   tx.addEventListener('abort',forget,{once:true});
   return tx;
  }
 };
}
function dateKey(p){
 const n=Number(p?.time??p?.takentime);
 if(!Number.isFinite(n)||n<=0)return '';
 const d=new Date(n<1e12?n*1000:n);
 return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
}
function normalizeGps(gps){
 if(!gps||typeof gps!=='object'||Array.isArray(gps))return null;
 const {latitude,longitude}=gps;
 const numeric=value=>typeof value==='number'||(typeof value==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim()));
 if(!numeric(latitude)||!numeric(longitude))return null;
 const lat=Number(latitude),lon=Number(longitude);
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
 return {latitude:lat,longitude:lon};
}
function normalize(p){
 const gps=normalizeGps(p?.additional?.gps);
 const hasGps=gps!==null;
 return {
  id:Number(p.id),filename:String(p.filename||''),filesize:Number(p.filesize)||0,folder_id:p.folder_id??null,
  time:p.time??p.takentime??null,indexed_time:p.indexed_time??null,type:p.type??null,live_type:p.live_type??null,
  dateKey:dateKey(p),hasGps,gpsKey:hasGps?1:0,
  additional:{
   gps,
   exif:p.additional?.exif??null,
   resolution:p.additional?.resolution??null,
   thumbnail:p.additional?.thumbnail??null
  }
 };
}
function revisionOf(meta){return meta?.indexRevision??0;}
async function writeSpace(space,expectedRevision,write,signal){
 if(space!=='personal'&&space!=='shared')throw Error('索引空间无效');
 if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision===Number.MAX_SAFE_INTEGER){
  throw Error('索引写入需要有效的空间修订号');
 }
 if(signal?.aborted)throw Object.assign(Error('更新已取消'),{code:'SYNC_CANCELLED'});
 const db=await connection();const tx=db.transaction([PHOTO_STORE,META_STORE],'readwrite');
 return new Promise((resolve,reject)=>{
  const store=tx.objectStore(PHOTO_STORE),metaStore=tx.objectStore(META_STORE);
  const revision=expectedRevision+1;
  let result,failure;
  const abort=error=>{failure=error;tx.abort();};
  const save=meta=>metaStore.put({...meta,space,indexRevision:revision,updatedAt:new Date().toISOString()});
  const cancel=()=>{try{abort(Object.assign(Error('更新已取消'),{code:'SYNC_CANCELLED'}));}catch{}};
  signal?.addEventListener('abort',cancel,{once:true});
  const cleanup=()=>signal?.removeEventListener('abort',cancel);
  tx.oncomplete=()=>{cleanup();resolve(result);};
  tx.onabort=()=>{cleanup();reject(failure||tx.error||Error('索引写入事务中止'));};
  if(signal?.aborted){cancel();return;}
  const req=metaStore.get(space);
  req.onsuccess=()=>{
   const previous=req.result;
   if(revisionOf(previous)!==expectedRevision){abort(Error('空间索引已变更；请重新读取后重试'));return;}
   try{result=write({previous,store,save,abort,revision});}
   catch(error){abort(error);}
  };
 });
}
async function beginScan(space,expectedRevision,resume=false,startCursor=null){
 const initialCursor=resume||startCursor===null?null:diffCursor(startCursor);
 return writeSpace(space,expectedRevision,({previous,save,revision})=>{
  if(resume&&(previous?.complete!==false||!Number.isSafeInteger(previous.scanId))){
   throw Error('没有可核对的扫描进度；请重新扫描');
  }
  const scanId=resume?previous.scanId:revision;
  const offset=resume?previous.offset:0;
  save({complete:false,offset,exhausted:false,source:'photos-api',scanId});
  return {revision,scanId,offset,startCursor:initialCursor};
 });
}
async function writeScanPage(space,records,offset,scan){
 return writeSpace(space,scan.revision,({previous,store,save,revision})=>{
  if(previous?.complete!==false||previous.scanId!==scan.scanId)throw Error('扫描状态已变更；请重新读取后重试');
  for(const p of records){
   const row=normalize(p);
   if(Number.isSafeInteger(row.id))store.put({...row,space,scanId:scan.scanId});
  }
  save({...previous,offset});
  return {...scan,revision,offset};
 });
}
async function applyIncremental(space,records,meta,expectedRevision){
 return writeSpace(space,expectedRevision,({previous,store,save,abort})=>{
  const result={written:0,gpsAdded:0};
  for(const p of records){
   const row=normalize(p);
   if(!Number.isSafeInteger(row.id))continue;
   const get=store.get([space,row.id]);
   get.onsuccess=()=>{
    if(get.result)return;
    try{
     store.add({...row,space});
     result.written++;
     if(row.hasGps)result.gpsAdded++;
    }catch(error){abort(error);}
   };
  }
  save({...previous,...meta,lastIncrementalAt:new Date().toISOString()});
  return result;
 });
}
function diffCursor(value){
 if(!value||Array.isArray(value)||!Number.isSafeInteger(value.diff_version)||value.diff_version<0||
  !Number.isSafeInteger(value.version_time)||value.version_time<0){
  throw Error('Diff 游标必须包含有效的 diff_version / version_time');
 }
 return {diff_version:value.diff_version,version_time:value.version_time};
}
function sameDiffCursor(a,b){
 return a?.diff_version===b.diff_version&&a?.version_time===b.version_time;
}
function isRecord(value){return value!==null&&typeof value==='object'&&!Array.isArray(value);}
function mergeDiffRecord(previous,patch){
 const row={...previous,id:patch.id,additional:{...previous?.additional}};
 for(const key of ['filename','type']){
  if(typeof patch[key]==='string'&&patch[key].trim())row[key]=patch[key];
 }
 for(const key of ['filesize','folder_id','indexed_time','live_type']){
  if(Number.isSafeInteger(patch[key])&&patch[key]>=0)row[key]=patch[key];
 }
 const time=patch.time??patch.takentime;
 if(Number.isSafeInteger(time)&&time>0){
  const date=new Date(time<1e12?time*1000:time);
  if(Number.isFinite(date.valueOf()))row.time=time;
 }
 const additional=isRecord(patch.additional)?patch.additional:{};
 for(const key of ['exif','resolution','thumbnail']){
  const incoming=additional[key];
  if(!isRecord(incoming))continue;
  const fields=Object.entries(incoming).filter(([field,value])=>{
   if(value===null||value===undefined)return false;
   if(key==='thumbnail'&&field==='cache_key')return typeof value==='string'&&value.trim()!=='';
   if(key==='resolution'&&(field==='width'||field==='height'))return Number.isSafeInteger(value)&&value>0;
   return true;
  });
  if(fields.length)row.additional[key]={...row.additional[key],...Object.fromEntries(fields)};
 }
 const gps=normalizeGps(additional.gps);
 const savedGps=normalizeGps(row.additional.gps);
 if(gps)row.additional.gps=gps;
 if(!previous&&(!row.filename||!row.type))throw Error('新增照片缺少有效文件名或类型');
 return {row:normalize(row),reviewGps:!!savedGps&&Object.hasOwn(additional,'gps')&&!gps};
}
function applyChanges(space,records,deletes,expectedRevision,validate,metadata,signal){
 const upserts=new Map(),removeIds=new Set();
 for(const patch of records){
  const id=patch?.id;
  if(!Number.isSafeInteger(id)||id<=0||upserts.has(id))throw Error('更新包含无效或重复 ID');
  upserts.set(id,patch);
 }
 for(const id of deletes){
  if(!Number.isSafeInteger(id)||id<=0||upserts.has(id))throw Error('更新包含无效或冲突删除 ID');
  removeIds.add(id);
 }
 return writeSpace(space,expectedRevision,({previous,store,save,abort})=>{
  const shouldWrite=validate(previous);
  const result={written:upserts.size,deleted:removeIds.size,gpsWritten:0,gpsReviewIds:[]};
  if(!shouldWrite)return result;
  for(const id of removeIds)store.delete([space,id]);
  let remaining=upserts.size;
  function finish(){
   const count=store.index('bySpace').count(IDBKeyRange.only(space));
   const gps=store.index('bySpaceGpsKey').count(IDBKeyRange.only([space,1]));
   gps.onsuccess=()=>{try{
    if(metadata.remoteCount!=null&&count.result!==metadata.remoteCount)throw Error('提交后的索引数量与 NAS 不一致');
    const {remoteCount,...fields}=metadata;
    save({...previous,...fields,count:count.result,gpsCount:gps.result,offset:count.result,complete:true,exhausted:true,
     scanId:undefined,lastIncrementalAt:new Date().toISOString()});
    result.count=count.result;
   }catch(e){abort(e);}};
  }
  for(const [id,patch] of upserts){
   const get=store.get([space,id]);
   get.onsuccess=()=>{try{
    const {row,reviewGps}=mergeDiffRecord(get.result,patch);
    store.put({...row,space});
    if(row.hasGps)result.gpsWritten++;
    if(reviewGps)result.gpsReviewIds.push(id);
    if(--remaining===0)finish();
   }catch(e){abort(e);}};
  }
  if(!remaining&&upserts.size===0)finish();
  return result;
 },signal);
}
async function applyDiffBatch(space,records,deletes,expectedCursor,nextCursor,expectedRevision,signal){
 const expected=diffCursor(expectedCursor),next=diffCursor(nextCursor);
 if(next.diff_version<expected.diff_version)throw Error('Diff 新版本回退');
 const advances=!sameDiffCursor(expected,next);
 if(!advances&&(records.length||deletes.length))throw Error('Diff 有事件但游标未推进');
 return applyChanges(space,records,deletes,expectedRevision,previous=>{
  if(previous?.complete!==true||!sameDiffCursor(previous.browseDiffCursor,expected))throw Error('Diff 本地索引或游标已变更');
  return advances;
 },{incrementalSource:'browse-diff',browseDiffCursor:next,browseDiffOldCursor:expected,
  browseDiffLastBatch:{modify:records.length,delete:deletes.length},browseDiffLastSyncAt:new Date().toISOString(),browseDiffStatus:'ready'},signal);
}
function applyReconciliation(space,records,deletes,cursor,revision,remoteCount,signal){
 return applyChanges(space,records,deletes,revision,()=>true,{remoteCount,incrementalSource:'basic-reconciliation',
  browseDiffCursor:diffCursor(cursor),browseDiffStatus:'ready',baselineCoverage:'basic-fields'},signal);
}
function replaceSyncBaseline(space,records,cursor,revision,signal){
 return replaceRecords(space,records,{complete:true,offset:records.length,exhausted:true,source:'photos-api',
  incrementalSource:'full-rebuild',browseDiffCursor:diffCursor(cursor),browseDiffStatus:'ready',baselineCoverage:'full-metadata'},revision,null,signal);
}
function replaceAll(space,records,meta,expectedRevision){
 const {complete,offset,exhausted,source,snapshot,createdAt,syncBaseline}=meta;
 const bound=complete===true&&exhausted===true&&offset===records.length&&
  ['basic-fields','full-metadata'].includes(syncBaseline?.coverage);
 const fields=bound?{browseDiffCursor:diffCursor(syncBaseline.cursor),baselineCoverage:syncBaseline.coverage,browseDiffStatus:'ready'}:{};
 return replaceRecords(space,records,{complete,offset,exhausted,source,snapshot,createdAt,...fields},expectedRevision);
}
function completeScan(space,records,scan,endCursor=null){
 const finalCursor=endCursor===null?null:diffCursor(endCursor);
 const meta={complete:true,offset:scan.offset,exhausted:true,source:'photos-api'};
 // Only a fresh traversal with an unchanged server pair may seed Diff.
 // A resumed traversal never carries its predecessor's in-memory start pair.
 if(finalCursor&&scan.startCursor&&sameDiffCursor(scan.startCursor,finalCursor)&&records.length===scan.offset){
  meta.browseDiffCursor=finalCursor;
  meta.baselineCoverage='full-metadata';
 }
 return replaceRecords(space,records,meta,scan.revision,scan);
}
async function replaceRecords(space,records,meta,expectedRevision,scan=null,signal){
 return writeSpace(space,expectedRevision,({previous,store,save,abort})=>{
  if(scan&&(previous?.complete!==false||previous.scanId!==scan.scanId||previous.offset!==scan.offset)){
   throw Error('扫描状态已变更；请重新读取后重试');
  }
  const result={written:0,deleted:0};
  const req=store.index('bySpace').openKeyCursor(IDBKeyRange.only(space));
  req.onsuccess=()=>{
   try{
    const cursor=req.result;
    if(cursor){store.delete(cursor.primaryKey);result.deleted++;cursor.continue();return;}
    let gpsCount=0;
    for(const p of records){
     const row=normalize(p);
     if(Number.isSafeInteger(row.id)){
      store.put({...row,space});
      result.written++;
      if(row.hasGps)gpsCount++;
     }
    }
    save({count:result.written,gpsCount,...meta});
   }catch(error){abort(error);}
  };
  return result;
 },signal);
}
async function getSpaceSnapshot(space){
 const db=await connection();const tx=db.transaction([PHOTO_STORE,META_STORE],'readonly');
 return new Promise((resolve,reject)=>{
  const records=tx.objectStore(PHOTO_STORE).index('bySpace').getAll(IDBKeyRange.only(space));
  const meta=tx.objectStore(META_STORE).get(space);
  tx.oncomplete=()=>resolve([records.result||[],meta.result||null]);
  tx.onabort=()=>reject(tx.error||Error('读取快照事务失败'));
 });
}
async function getAll(space){
 const db=await connection();const tx=db.transaction(PHOTO_STORE,'readonly');
 const req=tx.objectStore(PHOTO_STORE).index('bySpace').getAll(IDBKeyRange.only(space));
 return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);});
}
async function count(space){
 const db=await connection();const tx=db.transaction(PHOTO_STORE,'readonly');
 const req=tx.objectStore(PHOTO_STORE).index('bySpace').count(IDBKeyRange.only(space));
 return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result||0);req.onerror=()=>reject(req.error);});
}
function clean(records){return records.map(({space,dateKey,hasGps,gpsKey,scanId,...p})=>p);}

async function getTimelinePage(space,offset=0,limit=100){
 const db=await connection();const tx=db.transaction(PHOTO_STORE,'readonly'),idx=tx.objectStore(PHOTO_STORE).index('bySpaceDate');
 const range=IDBKeyRange.bound([space,'0000-01-01'],[space,'9999-12-31']);
 return new Promise((resolve,reject)=>{
  const out=[];let skipped=0;
  const req=idx.openCursor(range,'prev');
  req.onerror=()=>reject(req.error||Error('时间线查询失败'));
  req.onsuccess=()=>{
   const c=req.result;if(!c){resolve(clean(out));return;}
   if(skipped<Math.max(0,offset)){skipped++;c.continue();return;}
   out.push(c.value);
   if(out.length>=Math.max(1,limit)){resolve(clean(out));return;}
   c.continue();
  };
 });
}
async function offsetForDate(space,date){
 const db=await connection();const tx=db.transaction(PHOTO_STORE,'readonly'),idx=tx.objectStore(PHOTO_STORE).index('bySpaceDate');
 const range=IDBKeyRange.bound([space,date],[space,'9999-12-31'],true,true);
 const req=idx.count(range);
 return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result||0);req.onerror=()=>reject(req.error||Error('日期定位失败'));});
}
async function getDateBounds(space){
 const db=await connection();const tx=db.transaction(PHOTO_STORE,'readonly'),idx=tx.objectStore(PHOTO_STORE).index('bySpaceDate');
 const range=IDBKeyRange.bound([space,'0000-01-01'],[space,'9999-12-31']);
 return new Promise((resolve,reject)=>{
  let first='',last='',pending=2;
  const done=()=>{if(--pending===0)resolve({first,last});};
  const a=idx.openCursor(range,'next');a.onerror=()=>reject(a.error);a.onsuccess=()=>{if(a.result)first=a.result.value.dateKey;done();};
  const b=idx.openCursor(range,'prev');b.onerror=()=>reject(b.error);b.onsuccess=()=>{if(b.result)last=b.result.value.dateKey;done();};
 });
}
async function getByDate(space,key){
 const db=await connection();const tx=db.transaction(PHOTO_STORE,'readonly');
 const req=tx.objectStore(PHOTO_STORE).index('bySpaceDate').getAll(IDBKeyRange.only([space,key]));
 return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(clean(req.result||[]));req.onerror=()=>reject(req.error);});
}
async function getByDateRange(space,start='',end=''){
 const db=await connection();const tx=db.transaction(PHOTO_STORE,'readonly');
 const low=start||'0000-01-01',high=end||'9999-12-31';
 const req=tx.objectStore(PHOTO_STORE).index('bySpaceDate').getAll(IDBKeyRange.bound([space,low],[space,high]));
 return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(clean(req.result||[]));req.onerror=()=>reject(req.error);});
}
async function countGps(space){
 const db=await connection();const tx=db.transaction(PHOTO_STORE,'readonly');
 const req=tx.objectStore(PHOTO_STORE).index('bySpaceGpsKey').count(IDBKeyRange.only([space,1]));
 return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result||0);req.onerror=()=>reject(req.error);});
}
async function getGps(space){
 const db=await connection();const tx=db.transaction(PHOTO_STORE,'readonly');
 const req=tx.objectStore(PHOTO_STORE).index('bySpaceGpsKey').getAll(IDBKeyRange.only([space,1]));
 return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(clean(req.result||[]));req.onerror=()=>reject(req.error);});
}
async function getMeta(space){
 const db=await connection();const tx=db.transaction(META_STORE,'readonly');const req=tx.objectStore(META_STORE).get(space);
 return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
}
async function stats(space){
 const [meta,records]=await Promise.all([getMeta(space),getAll(space)]);
 return {meta,count:records.length,gpsCount:records.reduce((n,p)=>n+(p.hasGps?1:0),0)};
}
window.PhotoIndexDB={setAccount,accountKey,normalize,beginScan,writeScanPage,completeScan,applyIncremental,applyDiffBatch,applyReconciliation,replaceSyncBaseline,replaceAll,getSpaceSnapshot,getAll,count,getByDate,getByDateRange,getGps,countGps,getTimelinePage,offsetForDate,getDateBounds,getMeta,revisionOf,stats};
})();
