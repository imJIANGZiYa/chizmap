'use strict';
(()=>{
let checking=null,manualRetryRequired=false;
const state=s=>$('sessionstate').textContent=s;
window.photoAuthenticated=false;
window.showPhotoLogin=()=>{$('loginpanel').hidden=false;$('framehost').hidden=false;};
function hideLogin(){$('loginpanel').hidden=true;window.retryMapThumbnails?.();}
function requireAccount(){
 checking=null;
 if(PhotoIndexDB.accountKey()){
  lockPhotoIndex();
  state('待确认账号');
 }
}
window.invalidatePhotoSession=requireAccount;
window.checkPhotoSession=async(mode='manual')=>{
 if(document.hidden)return;
 if(mode==='manual')manualRetryRequired=false;
 else if(manualRetryRequired)return;
 const g=generation,sp=space(),w=win();
 if(checking?.g===g&&checking.sp===sp)return;
 if(!w){
  requireAccount();
  if(mode!=='poll'){state('待登录');if(mode==='manual')showPhotoLogin();}
  return;
 }
 const nativeDocument=w.document;
 const attempt={g,sp};
 checking=attempt;
 const valid=()=>checking===attempt&&g===generation&&sp===space()&&!document.hidden;
 const sameDocument=()=>{try{return w===win()&&w.document===nativeDocument;}catch{return false;}};
 let timeout,stage='识别账号';
 if(!window.photoAuthenticated)state('验证中');
 try{
  await Promise.race([(async()=>{
   const request=photosRequest(w);
   const identity=await request('SYNO.Foto.UserInfo','me',1,{});
   if(!valid())return;
   if(!sameDocument())throw Error('Photos 页面已变化');
   if(![identity?.uid,identity?.id].every(id=>Number.isSafeInteger(id)&&id>0))throw Error('无法确认 DSM 账号');
   const key=identity.uid+'-'+identity.id;
   if(window.photoAuthenticated&&PhotoIndexDB.accountKey()===key){
    if(mode==='manual')hideLogin();
    return;
   }
   lockPhotoIndex();
   stage='确认空间权限';
   const data=await request(sp==='shared'?'SYNO.FotoTeam.Browse.Item':'SYNO.Foto.Browse.Item','list',7,
    {offset:0,limit:1,additional:['gps']});
   if(!valid())return;
   if(!sameDocument())throw Error('Photos 页面已变化');
   if(!Array.isArray(data?.list))throw Error('当前账号的空间权限未确认');
   stage='复核账号';
   const confirmed=await request('SYNO.Foto.UserInfo','me',1,{});
   if(!valid())return;
   if(!sameDocument())throw Error('Photos 页面已变化');
   if(confirmed?.uid!==identity.uid||confirmed?.id!==identity.id)throw Error('DSM 会话已变化');
   PhotoIndexDB.setAccount(key);
   window.photoAuthenticated=true;
   state('已连接');$('read').disabled=!!window.isPhotoNasBusy?.();
   $('timelineopen').disabled=false;$('datefilteropen').disabled=false;
   hideLogin();window.refreshPhotoMap?.();window.refreshLocalIndexStatus?.();
   log('已确认当前 DSM 账号，仅加载此账号在当前访问地址的本地索引。');
  })(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('会话检查超时')),15000);})]);
 }catch(e){
  if(!valid())return;
  manualRetryRequired=true;
  lockPhotoIndex();
  const c=errorCode(e),loginRequired=['105','106','107','119','120'].includes(c);
  state(loginRequired?'需登录':'连接待确认');
  log(stage+'失败（Photos 错误码 '+c+'）。请在 Photos 中完成登录，再点击「检查登录」。');
  if(loginRequired||mode==='manual')showPhotoLogin();
 }finally{
  clearTimeout(timeout);
  if(checking===attempt)checking=null;
 }
};
window.startPhotoSession=()=>{checking=null;manualRetryRequired=false;init();state('连接中');showPhotoLogin();};
$('init').onclick=startPhotoSession;
$('toggle').onclick=showPhotoLogin;
$('loginclose').onclick=hideLogin;
$('logincheck').onclick=()=>checkPhotoSession();
$('settingsopen').onclick=()=>{$('settings').hidden=false;};
$('settingsclose').onclick=()=>{$('settings').hidden=true;};
$('sessionstate').onclick=()=>{showPhotoLogin();checkPhotoSession();};
$('clear').addEventListener('click',()=>{checking=null;state('已断开');hideLogin();});
$('space').addEventListener('change',()=>{requireAccount();checkPhotoSession();});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)requireAccount();
 else if(frame)checkPhotoSession('resume');
});
window.addEventListener('focus',()=>{if(frame&&window.photoAuthenticated)checkPhotoSession('poll');});
setInterval(()=>{if(frame&&window.photoAuthenticated&&!document.hidden)checkPhotoSession('poll');},15000);
startPhotoSession();
})();
