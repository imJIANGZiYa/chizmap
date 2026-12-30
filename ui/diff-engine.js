'use strict';
/* Manual, per-space incremental synchronization. Only local cache is writable. */
(function(){
 const VERSION=7, PAGE_SIZE=500, MAX_RECORDS=1000000, MAX_PAGES=4000;
 const ADDITIONAL=['thumbnail','gps','exif','resolution'];
 const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const validCursor=c=>record(c)&&Number.isSafeInteger(c.diff_version)&&c.diff_version>=0&&Number.isSafeInteger(c.version_time)&&c.version_time>=0;
 const cursorOf=c=>({diff_version:c.diff_version,version_time:c.version_time});
 const same=(a,b)=>validCursor(a)&&validCursor(b)&&a.diff_version===b.diff_version&&a.version_time===b.version_time;
 const error=(code,message)=>Object.assign(Error(message),{code});
 const rebuild=message=>error('REBUILD_REQUIRED',message);
 const changed=()=>error('BASELINE_CHANGED','扫描期间 Photos 索引变化，请稍后重试；未提交');
 function photoId(v){
  if(typeof v==='string'&&/^[1-9][0-9]*$/.test(v))v=Number(v);
  if(!Number.isSafeInteger(v)||v<=0)throw rebuild('照片事件或列表包含无效 ID');
  return v;
 }
 const bound=(v,d,max)=>Number.isSafeInteger(v)?Math.min(max,Math.max(1,v)):d;
 const basicKeys=['filename','filesize','folder_id','time','indexed_time','type','live_type'];
 function basic(p){
  if(!record(p)||typeof p.filename!=='string'||!p.filename.trim()||typeof p.type!=='string'||!p.type.trim()||
   !Number.isFinite(Number(p.filesize))||p.filesize==null||!Object.hasOwn(p,'folder_id')||!Object.hasOwn(p,'time')||!Object.hasOwn(p,'indexed_time')){
   throw rebuild('轻量照片列表缺少必要字段');
  }
  return {id:photoId(p.id),filename:p.filename,filesize:Number(p.filesize),folder_id:p.folder_id==null?null:Number(p.folder_id),
   time:p.time==null?null:Number(p.time),indexed_time:p.indexed_time==null?null:Number(p.indexed_time),type:p.type,live_type:p.live_type??null};
 }
 function differs(a,b){
  if(!a)return true;
  return basicKeys.some(k=>{
   const v=k==='time'?a.time??a.takentime:a[k];
   return (typeof b[k]==='number'&&v!=null?Number(v):v??null)!==b[k];
  });
 }
 function eventId(e){return photoId(record(e)?e.id:e);}
 function moveIds(e){
  // An item-level numeric ID or explicit item_id(s) is actionable. Never
  // interpret folder/album IDs as photo IDs or guess a merge mapping.
  if(!record(e))return [photoId(e)];
  if(Object.hasOwn(e,'item_id')){
   const ids=Array.isArray(e.item_id)?e.item_id:[e.item_id];
   if(!ids.length)throw rebuild('移动事件没有照片 ID');
   return ids.map(photoId);
  }
  if(Object.hasOwn(e,'id')&&Object.keys(e).every(k=>['id','folder_id','from_folder_id','to_folder_id','src_folder_id','dst_folder_id'].includes(k)))return [photoId(e.id)];
  throw rebuild('移动范围无法定位');
 }
 function similarKnown(g){
  return record(g)&&Object.keys(g).length===4&&Number.isSafeInteger(g.id)&&g.id>0&&Number.isSafeInteger(g.count)&&g.count>0&&
   Array.isArray(g.item_id)&&g.item_id.length===g.count&&g.item_id.every(id=>Number.isSafeInteger(id)&&id>0)&&new Set(g.item_id).size===g.count&&g.item_id.includes(g.top_pick);
 }
 function knownFields(o,keys){
  if(Object.keys(o).some(k=>!keys.includes(k)&&!(Array.isArray(o[k])&&o[k].length===0)))throw rebuild('Diff 出现未知事件，无法定位全部照片');
 }
 function parse(diff,previous){
  if(!validCursor(diff)||typeof diff.has_next!=='boolean'||!record(diff.item))throw rebuild('Diff 响应或游标异常');
  knownFields(diff,['diff_version','version_time','has_next','item','similar']);
  const item=diff.item;
  knownFields(item,['modify','delete','merge','move']);
  if(![item.modify,item.delete,item.merge,item.move,diff.similar].every(Array.isArray))throw rebuild('Diff 事件列表异常');
  if(item.merge.length)throw rebuild('合并事件范围尚未确认');
  if(!diff.similar.every(similarKnown))throw rebuild('相似关系事件范围异常');
  const modified=[...item.modify.map(eventId),...item.move.flatMap(moveIds)],deleted=item.delete.map(eventId);
  const n=modified.length+deleted.length+diff.similar.length, next=cursorOf(diff);
  if(next.diff_version<previous.diff_version||((n||diff.has_next)&&same(next,previous)))throw rebuild('Diff 游标没有有效推进');
  return {modified,deleted,n,next,more:diff.has_next};
 }
 function createDiffEngine({request,indexDB}){
  async function run(space,options={},mode='auto'){
   if(!['personal','shared'].includes(space))throw Error('无效空间');
   const prefix=space==='shared'?'SYNO.FotoTeam':'SYNO.Foto', signal=options.signal;
   const limit=bound(options.limit,100,500), batch=bound(options.hydrateBatch,20,100), maxEvents=bound(options.maxEvents,20000,100000);
   const start=Date.now(), progress=(stage,done,total)=>options.onProgress?.({stage,done,total,elapsedMs:Date.now()-start});
   let requests=0;
   function active(){if(signal?.aborted||options.isActive?.()===false)throw error('SYNC_CANCELLED','更新已取消');}
   async function read(api,method,params){
    active();requests++;
    const pending=request(prefix+'.Browse.'+api,method,VERSION,params);
    if(!signal){const result=await pending;active();return result;}
    let cancel;
    const stopped=new Promise((_,reject)=>{cancel=()=>reject(error('SYNC_CANCELLED','更新已取消'));signal.addEventListener('abort',cancel,{once:true});if(signal.aborted)cancel();});
    try{const result=await Promise.race([pending,stopped]);active();return result;}
    finally{signal.removeEventListener('abort',cancel);}
   }
   async function head(){
    const c=await read('Diff','get_version',{});
    if(!validCursor(c))throw rebuild('无法获取有效的 Diff 游标');
    return cursorOf(c);
   }
   async function details(ids,allowMissing=false,stage='读取变更详情'){
    const rows=[],missing=[];
    for(let i=0;i<ids.length;i+=batch){
     const part=ids.slice(i,i+batch), wanted=new Set(part);
     const d=await read('Item','get',{id:part,additional:ADDITIONAL});
     if(!Array.isArray(d?.list))throw Error('Item.get 返回异常');
     const found=new Set();
     for(const p of d.list){
      const id=photoId(p?.id);
      if(!wanted.has(id)||found.has(id)||typeof p.filename!=='string'||!p.filename.trim()||typeof p.type!=='string'||!p.type.trim()||(p.additional!=null&&!record(p.additional)))throw Error('Item.get 详情异常或包含未请求 / 重复 ID');
      const normalized={...p,id};
     for(const k of ['filesize','folder_id','indexed_time','time','live_type'])if(p[k]!=null&&Number.isSafeInteger(Number(p[k])))normalized[k]=Number(p[k]);
     found.add(id);rows.push(normalized);
     }
     for(const id of part)if(!found.has(id))missing.push(id);
     progress(stage,Math.min(i+batch,ids.length),ids.length);
    }
    if(missing.length&&!allowMissing)throw rebuild('应存在的照片未能取得详情');
    return {rows,missing};
   }
   async function enumerate(full,consume,onPage){
    const pageSize=full?100:PAGE_SIZE;
    let offset=0,pages=0;const seen=new Set();
    while(true){
     if(++pages>(full?12000:MAX_PAGES))throw Error('超过分页上限');
     const d=await read('Item','list',{offset,limit:pageSize,sort_by:'takentime',sort_direction:'desc',...(full?{additional:ADDITIONAL}:{})});
     if(!Array.isArray(d?.list)||d.list.length>pageSize)throw Error('列表响应异常');
     if(!d.list.length)break;
     for(const p of d.list){
      const row=full?{id:photoId(p?.id)}:basic(p);
     if(full&&(typeof p.filename!=='string'||!p.filename.trim()||typeof p.type!=='string'||!p.type.trim()||!record(p.additional)))throw Error('完整照片列表缺少必要元数据');
      if(seen.has(row.id))throw Error('分页存在重复 ID，本轮未提交');
      seen.add(row.id);consume(p,row);
     }
     onPage?.(d.list,offset);
     offset+=d.list.length;
     if(offset>MAX_RECORDS)throw Error('超过索引容量上限');
     if(pages%5===0||d.list.length<pageSize)progress(full?'完整元数据重建':'轻量扫描基础字段',offset,null);
     // Yield to the browser, no fixed artificial 40/180 ms delay.
     if(pages%5===0)await new Promise(r=>setTimeout(r,0));
    }
    return seen;
   }
   active();
   const meta=await indexDB.getMeta(space),rev=meta?.indexRevision??0;
   active();
   async function full(){
    progress('完整元数据重建',0,null);
    const before=await head(),rows=[];
    const seen=await enumerate(true,(p,b)=>rows.push({...p,id:b.id}));
    if(!same(before,await head()))throw changed();
    active();progress('提交完整索引',rows.length,rows.length);
    const commit=await indexDB.replaceSyncBaseline(space,rows,before,rev,signal);
    return {mode:'full',modifyCount:rows.length,deleteCount:commit.deleted??0,remoteCount:seen.size,newCursor:before,commit};
   }
   async function migrate(){
    const before=await head();
    // Retain only compact metadata while traversing the remote library.
    let local=await indexDB.getAll(space);
    const old=new Map();
    for(const p of local)old.set(photoId(p.id),Object.fromEntries(basicKeys.map(k=>[k,p[k]])));
    if(old.size!==local.length)throw Error('本地索引 ID 异常');
    local=null;
    const sparse=[],dense=[],pageChanged=new Set();
    let added=0,candidateCount=0;
    const seen=await enumerate(false,(_p,b)=>{
     if(!old.has(b.id))added++;
     if(differs(old.get(b.id),b)){pageChanged.add(b.id);candidateCount++;}
    },(page,offset)=>{
     // Sparse changes cost at most a few batched Item.get calls. If at least
     // 40 out of a 100-row range need detail, read that verified range once.
     for(let i=0;i<page.length;i+=100){
      const ids=page.slice(i,i+100).map(p=>photoId(p.id)),dirty=ids.filter(id=>pageChanged.has(id));
      if(dirty.length>=40)dense.push({offset:offset+i,ids,dirty});
      else sparse.push(...dirty);
     }
     pageChanged.clear();
    });
    if(!same(before,await head()))throw changed();
    const remove=[...old.keys()].filter(id=>!seen.has(id));
    // The full enumeration is a candidate removal list. Verify that missing
    // IDs really are no longer visible in this exact Photos session.
    const absent=await details(remove,true,'核对缺失照片');
    if(absent.rows.length)throw error('COVERAGE_MISMATCH','列表缺失的照片仍可读取，未移除任何索引');
    const {rows}=await details(sparse,false,'补齐新增 / 修改 / 移动');
    for(let i=0;i<dense.length;i++){
     const range=dense[i],d=await read('Item','list',{offset:range.offset,limit:range.ids.length,sort_by:'takentime',sort_direction:'desc',additional:ADDITIONAL});
     if(!Array.isArray(d?.list)||d.list.length!==range.ids.length||d.list.some((p,j)=>photoId(p.id)!==range.ids[j]))throw changed();
     const dirty=new Set(range.dirty);
     for(const p of d.list)if(dirty.has(photoId(p.id))){
      if(typeof p.filename!=='string'||!p.filename.trim()||typeof p.type!=='string'||!p.type.trim()||!record(p.additional))throw Error('局部列表详情不完整');
      rows.push({...p,id:photoId(p.id)});
     }
     progress('批量刷新变更密集区段',i+1,dense.length);
    }
    if(!same(before,await head()))throw changed();
    active();progress('提交迁移基准',seen.size,seen.size);
    const commit=await indexDB.applyReconciliation(space,rows,remove,before,rev,seen.size,signal);
    return {mode:'migration',modifyCount:candidateCount,addedCount:added,deleteCount:remove.length,remoteCount:seen.size,newCursor:before,commit};
   }
   async function diffSync(){
    const old=cursorOf(meta.browseDiffCursor);let current=old,more=true,pages=0,events=0;
    const modified=new Set(),deleted=new Set(),visited=new Set([JSON.stringify(old)]);
    while(more){
     if(++pages>500)throw rebuild('Diff 页数过多');
     let d;
     try{d=await read('Diff','list',{...current,limit});}catch(e){
      const code=Number(e?.code??e?.error?.code);
      if(Number.isInteger(code)&&code>0&&![105,106,107,119,120,401,403,408,429,500,502,503,504].includes(code))throw rebuild('Photos 拒绝旧 Diff 游标或请求（错误码 '+code+'）');
      throw e;
     }
     const p=parse(d,current);
     // A continuation claiming more data must yield a different cursor, and
     // the next response must not just echo the previous pair.
     if(pages>1&&same(p.next,current))throw rebuild('Diff 后续页没有推进，不能确认覆盖范围');
     const key=JSON.stringify(p.next);
     if(!same(p.next,current)&&visited.has(key))throw rebuild('Diff 游标循环');
     visited.add(key);current=p.next;more=p.more;events+=p.n;
     if(events>maxEvents)throw rebuild('变更过多，直接完整重建更合适');
     for(const id of p.modified)modified.add(id);
     for(const id of p.deleted)deleted.add(id);
     progress('读取增量事件',events,null);
    }
    if(pages>1){const latest=await head();if(latest.diff_version<current.diff_version)throw rebuild('Diff 分页终点超出当前游标');}
    // Any ID also mentioned as modify/move is resolved against current state,
    // not guessed from ordering within a response.
    const {rows,missing}=await details([...modified],true);
    if(missing.length){
     // A successful empty get is only accepted after a second point lookup
     // and a stable final cursor. Transport/auth errors never imply deletion.
     const checked=await details(missing,true,'复核变更中缺失的照片');
     if(!same(current,await head()))throw changed();
     rows.push(...checked.rows);
     for(const id of checked.missing)deleted.add(id);
    }
    for(const p of rows)deleted.delete(p.id);
    active();progress('提交增量',rows.length+deleted.size,rows.length+deleted.size);
    const commit=await indexDB.applyDiffBatch(space,rows,[...deleted],old,current,rev,signal);
    return {mode:'diff',oldCursor:old,newCursor:current,modifyCount:rows.length,deleteCount:deleted.size,pages,commit};
   }
   let result;
   if(mode==='full')result=await full();
   else if(meta?.complete===true&&validCursor(meta.browseDiffCursor))result=await diffSync();
   else result=await migrate();
   return {...result,requests,elapsedMs:Date.now()-start};
  }
  return {syncOnce:(space,options)=>run(space,options),rebuild:(space,options)=>run(space,options,'full')};
 }
 window.PhotoDiffEngine={createDiffEngine,validCursor};
})();
