'use strict';
(()=>{
let checking=null;
const state=s=>$('sessionstate').textContent=s;
window.photoAuthenticated=false;
window.showPhotoLogin=()=>{$('loginpanel').hidden=false;$('framehost').hidden=false;};
function hideLogin(){$('loginpanel').hidden=true;window.retryMapThumbnails?.();/* keep native frame mounted */}
window.checkPhotoSession=async(auto=true)=>{
 const g=generation,sp=space();if(checking?.g===g&&checking?.sp===sp)return;const w=win();if(!w){state('待登录');showPhotoLogin();return;}
 const attempt={g,sp};checking=attempt;let timeout;const valid=()=>checking===attempt&&g===generation&&sp===space();state('验证中');
 try{const d=await Promise.race([w.SYNO.API.RequestPromise({api:space()==='shared'?'SYNO.FotoTeam.Browse.Item':'SYNO.Foto.Browse.Item',version:7,method:'list',params:{offset:0,limit:1,additional:['gps']}}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('session check timeout')),15000);})]);if(!valid())return;if(!Array.isArray(d?.list))throw Error('response');window.photoAuthenticated=true;state('已连接');$('read').disabled=busy||!!window.isPhotoNasBusy?.();hideLogin();log('Photos 会话已认证。本地索引优先加载；NAS 快照校验与恢复改为按需执行，不阻塞启动和空间切换。');}
 catch(e){if(!valid())return;window.photoAuthenticated=false;$('read').disabled=true;const c=errorCode(e);state(['105','106','107','119'].includes(c)?'需登录':'连接待确认');log('会话检查失败：'+c+'。网络异常不等于登录失效。');if(['105','106','107','119'].includes(c))showPhotoLogin();}
 finally{clearTimeout(timeout);if(checking===attempt){checking=null;if(g===generation&&sp===space())window.refreshLocalIndexStatus?.();}}
};
window.startPhotoSession=()=>{window.photoAuthenticated=false;state('连接中');init();showPhotoLogin();};
$('init').onclick=startPhotoSession;$('toggle').onclick=showPhotoLogin;$('loginclose').onclick=hideLogin;$('logincheck').onclick=()=>checkPhotoSession();$('settingsopen').onclick=()=>{$('settings').hidden=false;};$('settingsclose').onclick=()=>{$('settings').hidden=true;};$('sessionstate').onclick=()=>{showPhotoLogin();checkPhotoSession();};$('clear').addEventListener('click',()=>{window.photoAuthenticated=false;state('已断开');hideLogin();});$('space').addEventListener('change',()=>{if(space()==='personal')restored=-1;checkPhotoSession();});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&frame)checkPhotoSession(false);});startPhotoSession();
})();
