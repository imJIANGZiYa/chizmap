'use strict';
(()=>{
const el=id=>document.getElementById(id),keys={a:'',t:''};let markers=new Map(), markerRun=0;try{keys.a=localStorage.getItem("whatsomap-key-a")||"";keys.t=localStorage.getItem("whatsomap-key-t")||""}catch{};let groups=[],points=[],mapItems=[],mapIndex=new Map(),serial=0,map,selected=null,errors=0,dirty=true,dateStart='',dateEnd='',localLoadRun=0;
const blank=()=>({version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#e8edf0'}}]});
function raster(tiles,attribution,size=256,maxzoom=18){return {type:'raster',tiles,tileSize:size,maxzoom,attribution}}function style(sources){return {version:8,sources,layers:Object.keys(sources).map(id=>({id,type:'raster',source:id}))}}function getStyle(){let a=encodeURIComponent(keys.a),t=encodeURIComponent(keys.t),b=el('basemap').value;if(['av','ar'].includes(b)&&!a)throw Error('请输入 ArcGIS Key');if(['tv','ti'].includes(b)&&!t)throw Error('请输入天地图 Key');if(b==='grid')return blank();if(b==='ofm')return 'https://tiles.openfreemap.org/styles/liberty';if(b==='av')return 'https://basemapstyles-api.arcgis.com/arcgis/rest/services/styles/v2/styles/open/osm-style?echoToken=true';if(b==='ar')return style({base:raster([`https://static-map-tiles-api.arcgis.com/arcgis/rest/services/static-basemap-tiles-service/v1/open/osm-style/static/tile/{z}/{y}/{x}?token=${a}`],'© Esri, © OpenStreetMap contributors',512,19)});if(b==='ai')return style({base:raster(['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],'Esri, Maxar, Earthstar Geographics and GIS User Community')});let types=b==='tv'?['vec','cva']:['img','cia'];return style(Object.fromEntries(types.map(k=>[k,raster([`https://t0.tianditu.gov.cn/${k}_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${k}&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${t}`],'© 天地图')])))}
// Remote styles are data, never trusted HTML. Keep provider attribution as fixed links.
const mapHosts=new Set(['tiles.openfreemap.org','basemapstyles-api.arcgis.com','static-map-tiles-api.arcgis.com','server.arcgisonline.com','basemaps.arcgis.com','basemaps-api.arcgis.com','cdn.arcgis.com','www.arcgis.com','t0.tianditu.gov.cn']);
const arcgisKeyHosts=new Set(['basemapstyles-api.arcgis.com']);
function mapRequest(url){const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.port||!mapHosts.has(u.hostname))throw Error('底图资源域名不在允许列表');const request={url:u.href,credentials:'omit'};if(arcgisKeyHosts.has(u.hostname)){if(!keys.a)throw Error('请输入 ArcGIS Key');request.headers={'Authorization':'Bearer '+keys.a};}return request;}
function safeMapStyle(previous,next){
 for(const [id,source] of Object.entries(next.sources||{})){if(!['vector','raster','raster-dem'].includes(source.type)||id==='photos-local')throw Error('不支持的远程底图数据源');}
 return next;
}
// Do not use the renderer's HTML attribution sink, including TileJSON attribution.
const attributionLinks={ofm:[['OpenFreeMap','https://openfreemap.org/'],['© OpenMapTiles','https://openmaptiles.org/'],['Data from OpenStreetMap','https://www.openstreetmap.org/copyright']],av:[['Powered by Esri','https://www.esri.com/'],['© OpenStreetMap contributors','https://www.openstreetmap.org/copyright']],ar:[['Powered by Esri','https://www.esri.com/'],['© OpenStreetMap contributors','https://www.openstreetmap.org/copyright']],ai:[['Powered by Esri','https://www.esri.com/'],['Esri, Maxar, Earthstar Geographics and GIS User Community','https://www.esri.com/']],tv:[['© 天地图','https://www.tianditu.gov.cn/']],ti:[['© 天地图','https://www.tianditu.gov.cn/']]};
let attributionBody, attributionRoot, activeBasemap='grid';
function refreshAttribution(){if(!attributionBody)return;const links=attributionLinks[activeBasemap]||[];const nodes=[];for(const [label,href] of links){const a=document.createElement('a');a.textContent=label;a.href=href;a.target='_blank';a.rel='noopener noreferrer';nodes.push(a,document.createTextNode(' '));}const texts=new Set();for(const id of Object.keys(map?.getStyle()?.sources||{})){const raw=map.getSource(id)?.attribution;if(typeof raw==='string'){const text=raw.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();if(text)texts.add(text);}}for(const text of texts){const span=document.createElement('span');span.textContent=text;nodes.push(span,document.createTextNode(' '));}attributionBody.replaceChildren(...nodes);attributionRoot.hidden=!nodes.length;}
function safeAttributionControl(){return {onAdd(){attributionRoot=document.createElement('details');attributionRoot.className='maplibregl-ctrl chiz-attribution';attributionRoot.open=window.innerWidth>=768;const summary=document.createElement('summary');summary.textContent='ⓘ';summary.setAttribute('aria-label','地图版权署名');attributionBody=document.createElement('div');attributionRoot.append(summary,attributionBody);return attributionRoot;},onRemove(){attributionRoot?.remove();attributionRoot=null;attributionBody=null;}};}
function show(p){openPhotoDetail(p.item)}
function clearMarkers(){markerRun++;for(const m of markers.values())m.remove();markers.clear();}
function members(f){return groups[f.properties.idx]?.members||[];}
async function openFeature(f){if(!window.photoAuthenticated)return;const src=map.getSource('photos-local'),c=f.properties.cluster_id,n=f.properties.photo_count||1;if(c==null){const ps=members(f);if(ps.length===1)openPhotoDetail(ps[0]);else if(ps.length)openPlacePhotos(ps);return;}try{if(n<=2000||map.getZoom()>=15){const leaves=await src.getClusterLeaves(c,f.properties.point_count,0);if(src!==map.getSource('photos-local'))return;openPlacePhotos(leaves.flatMap(members));}else {const zoom=await src.getClusterExpansionZoom(c);if(src===map.getSource('photos-local'))map.easeTo({center:f.geometry.coordinates,zoom});}}catch(e){el('tilestatus').textContent='聚合读取失败';}}
function drawMarkers(){if(!map?.getSource('photos-local')||!map.getLayer('clusters'))return;const features=map.queryRenderedFeatures({layers:['clusters','photos-local-points']});const next=new Set();for(const f of features){const c=f.properties.cluster_id,n=f.properties.photo_count||1,k=c!=null?'c'+c:'p'+f.properties.idx;next.add(k);if(markers.has(k)){const m=markers.get(k);if(m.getElement().dataset.cover===String(f.properties.cover??f.properties.idx)&&m.getElement().dataset.count===String(n))continue;m.remove();markers.delete(k);}const p=groups[c!=null?f.properties.cover:f.properties.idx]?.members[0];const b=document.createElement('button');b.className='mapthumb';b.dataset.cover=String(f.properties.cover??f.properties.idx);b.dataset.count=String(n);if(p)b.append(photoImage(p,'sm',true));const label=document.createElement('span');label.textContent=n;b.append(label);b.onclick=e=>{e.stopPropagation();openFeature(f);};markers.set(k,new maplibregl.Marker({element:b}).setLngLat(f.geometry.coordinates).addTo(map));}for(const [k,m] of markers)if(!next.has(k)){m.remove();markers.delete(k);}}
function sync(force=false){if(!window.photoAuthenticated||!map||(!force&&!map.isStyleLoaded()))return;if(!dirty&&map.getSource('photos-local')&&map.getLayer('photos-local-points'))return;const data={type:'FeatureCollection',features:groups.map((p,i)=>({type:'Feature',geometry:{type:'Point',coordinates:[p.lon,p.lat]},properties:{idx:i,cover:i,photo_count:p.members.length}}))};if(map.getSource('photos-local'))map.getSource('photos-local').setData(data);else map.addSource('photos-local',{type:'geojson',data,cluster:true,clusterRadius:48,clusterMaxZoom:19,clusterProperties:{cover:['min',['get','cover']],photo_count:['+',['get','photo_count']]}});if(!map.getLayer('photos-local-points'))map.addLayer({id:'photos-local-points',type:'circle',source:'photos-local',filter:['!', ['has','point_count']],paint:{'circle-radius':7,'circle-color':'#176b78','circle-stroke-color':'#fff','circle-stroke-width':2}});if(!map.getLayer('clusters'))map.addLayer({id:'clusters',type:'circle',source:'photos-local',filter:['has','point_count'],paint:{'circle-radius':15,'circle-color':'#176b78','circle-stroke-color':'#fff','circle-stroke-width':2}});dirty=false;}
function fit(){if(!map||!points.length)return;const b=new maplibregl.LngLatBounds();for(const p of points)if(Math.abs(p.lat)<=85.0511)b.extend([p.lon,p.lat]);if(!b.isEmpty())map.fitBounds(b,{padding:45,maxZoom:16,duration:0});}
window.retryMapThumbnails=()=>{clearMarkers();drawMarkers();};
function rebuildMapIndex(){mapIndex=new Map();for(const item of mapItems){const d=window.photoDateKey?.(item)||'';if(!d)continue;const g=item.additional?.gps;if(g?.latitude==null||g?.longitude==null||g.latitude===''||g.longitude==='')continue;const lat=Number(g.latitude),lon=Number(g.longitude);if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||Math.abs(lat)>85.0511)continue;if(!mapIndex.has(d))mapIndex.set(d,[]);mapIndex.get(d).push({item,lat,lon});}}
function rebuildPhotoPoints(start='',end=''){points=[];if(start&&end&&start===end){points=(mapIndex.get(start)||[]).slice();}else{for(const [d,list] of mapIndex){if(start&&d<start)continue;if(end&&d>end)continue;points.push(...list);}}const thumbReady=p=>p?.additional?.thumbnail?.sm==='ready'&&typeof p.additional.thumbnail.cache_key==='string'&&Number.isSafeInteger(Number(p.additional.thumbnail.unit_id));
const stamp=p=>{const n=Number(p?.time??p?.takentime);return Number.isFinite(n)?(n<1e12?n*1000:n):0;};
points.sort((a,b)=>Number(thumbReady(b.item))-Number(thumbReady(a.item))||stamp(b.item)-stamp(a.item));const grouped=new Map();for(const p of points){const k=p.lat+','+p.lon;if(!grouped.has(k))grouped.set(k,{lat:p.lat,lon:p.lon,members:[]});grouped.get(k).members.push(p.item);}groups=[...grouped.values()];dirty=true;sync();drawMarkers();el('mapcount').textContent=`${points.length} 张照片${start||end?' · '+(start||'不限')+' — '+(end||'不限'):''}`;}

// Date rail intentionally uses explicit seek + loading state. Never replace the map dataset with a one-day preview.
window.previewPhotoDate=()=>{};
async function loadLocalMap(forceFull=false){
 const run=++localLoadRun,sp=el('space').value;
 let stage='打开本地数据库';
 // Clear the previous space immediately so its points are never shown while
 // the newly selected space is loading. This does not delete IndexedDB data.
 clearMarkers();points=[];groups=[];mapItems=[];mapIndex=new Map();dirty=true;
 if(!window.photoAuthenticated){
  for(const layer of ['clusters','photos-local-points'])if(map?.getLayer(layer))map.removeLayer(layer);
  if(map?.getSource('photos-local'))map.removeSource('photos-local');
  map?.stop();
  el('mobileload').hidden=true;el('mobileloadtext').textContent='';
  el('datefilter').hidden=true;dateStart=dateEnd='';
  for(const id of ['datefrom','dateto'])el(id).value='';
  el('dateyear').replaceChildren(new Option('自定义日期',''));
  el('datehint').textContent='';
  el('mapcount').textContent='等待确认当前 DSM 账号';
  return;
 }
 if(map?.getSource('photos-local'))map.getSource('photos-local').setData({type:'FeatureCollection',features:[]});
 el('mapcount').textContent=`正在读取${sp==='shared'?'共享':'个人'}空间本地 GPS 索引…`;
 try{
  stage='统计 GPS 索引';
  const gpsCount=await PhotoIndexDB.countGps(sp);
  if(run!==localLoadRun||sp!==el('space').value)return;
  const mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||((navigator.maxTouchPoints||0)>1&&Math.min(screen.width,screen.height)<900);
  if(mobile&&gpsCount>50000&&!forceFull){
   el('mobileloadtext').textContent=`当前空间有 ${gpsCount.toLocaleString()} 条 GPS 记录，超过移动端暂定安全阈值 50,000。区域分块加载尚未启用；为避免页面崩溃，已暂停全量地图加载。`;
   el('mobileload').hidden=false;el('mapcount').textContent=`大型图库 · ${gpsCount.toLocaleString()} 条 GPS · 等待选择加载方式`;return;
  }
  el('mobileload').hidden=true;
  stage='读取 GPS 索引';
  const records=await PhotoIndexDB.getGps(sp);
  if(run!==localLoadRun||sp!==el('space').value)return;
  mapItems=records;
  stage='校验 GPS 元数据';
  const validGps=records.filter(p=>Number.isFinite(Number(p.additional?.gps?.latitude))&&Number.isFinite(Number(p.additional?.gps?.longitude)));
  if(records.length&&!validGps.length)throw Error(`GPS 索引返回 ${records.length} 条，但没有可用坐标`);
  stage='构建地图日期索引';
  rebuildMapIndex();
  const ys=[...new Set(mapItems.map(p=>window.photoDateKey?.(p)||'').filter(Boolean).map(d=>d.slice(0,4)))].sort();
  const sel=el('dateyear');if(sel){const current=sel.value;sel.replaceChildren(new Option('自定义日期',''));for(const y of ys)sel.add(new Option(y+'年',y));if(ys.includes(current))sel.value=current;}
  stage='生成地图点位与 GeoJSON';
  rebuildPhotoPoints(dateStart,dateEnd);
  el('mapcount').textContent=`本地索引 · ${points.length.toLocaleString()} 张 GPS 照片`;
 }catch(e){if(run!==localLoadRun||sp!==el('space').value)return;el('mapcount').textContent=`本地地图索引失败（${stage}）：${e.message||'读取失败'}`;console.error('[PhotoMap local map]',stage,e);}
}
window.refreshPhotoMap=(autoFit=false)=>{
 closePhotoPanel();serial++;selected=null;el('detail').replaceChildren();
 loadLocalMap(false).then(()=>{if(autoFit)fit();});
};
el('mobileloadconfirm').onclick=()=>loadLocalMap(true);
function changeMap(){if(!map)return;try{const s=getStyle();activeBasemap=el('basemap').value;refreshAttribution();errors=0;dirty=true;clearMarkers();map.setStyle(s,{diff:false,transformStyle:safeMapStyle});el('tilestatus').textContent='正在加载底图…';try{localStorage.setItem('photomap-basemap',el('basemap').value)}catch{} }catch(e){el('tilestatus').textContent=e.message;}}
try{maplibregl.setWorkerUrl(new URL('maplibre-gl-csp-worker.js',location.href).href);map=new maplibregl.Map({container:'map',style:blank(),center:[121.48,31.23],zoom:11,maxZoom:20,attributionControl:false,transformRequest:mapRequest});map.addControl(safeAttributionControl(),'bottom-right');map.on('style.load',()=>{sync(true);refreshAttribution();});map.on('sourcedata',e=>{if(e.sourceDataType==='metadata')refreshAttribution();});map.on('idle',()=>{sync(true);drawMarkers();if(!errors)el('tilestatus').textContent='地图已就绪';});map.on('error',()=>{errors++;el('tilestatus').textContent=`地图资源错误 ${errors} 次，请检查网络或 Key`;});map.on('zoom',()=>el('zoomlevel').textContent='Z'+map.getZoom().toFixed(1));map.on('click',e=>{if(!map.getLayer('clusters'))return;const fs=map.queryRenderedFeatures([[e.point.x-12,e.point.y-12],[e.point.x+12,e.point.y+12]],{layers:['clusters','photos-local-points']});const c=fs.find(f=>f.properties.cluster_id!=null);if(c){openFeature(c);return;}const ps=[...new Map(fs.flatMap(members).map(p=>[p.id,p])).values()];if(ps.length>1)openPlacePhotos(ps);else if(ps.length)openPhotoDetail(ps[0]);else closePhotoPanel();});let redrawTimer;map.on('sourcedata',e=>{if(e.sourceId==='photos-local'&&e.isSourceLoaded){clearTimeout(redrawTimer);redrawTimer=setTimeout(drawMarkers,80);}});map.on('moveend',drawMarkers);map.on('load',()=>{sync();});}catch(e){el('tilestatus').textContent='地图引擎初始化失败，请检查 WebGL。';}
function available(v){return !(['av','ar'].includes(v)&&!keys.a||['tv','ti'].includes(v)&&!keys.t)}
function refreshBasemapOptions(){const select=el('basemap');for(const option of select.options){const enabled=available(option.value);option.hidden=!enabled;option.disabled=!enabled;}if(!available(select.value))select.value='ofm';}
function refreshLayerMenu(){const box=el('layerpanel');if(box&&!box.hidden)layers();}
function layers(){const box=el('layerpanel');refreshBasemapOptions();box.replaceChildren();for(const o of el('basemap').options){if(!available(o.value))continue;const b=document.createElement('button');b.textContent=(o.value===el('basemap').value?'✓ ':'')+o.textContent;b.onclick=()=>{el('basemap').value=o.value;changeMap();box.hidden=true;};box.append(b);}const b=document.createElement('button');b.textContent='配置地图 Key';b.onclick=()=>{box.hidden=true;el('settings').hidden=false;el('ak').scrollIntoView();};box.append(b);}
el('dateyear').onchange=()=>{const y=el('dateyear').value;if(y){el('datefrom').value=y+'-01-01';el('dateto').value=y+'-12-31';}};el('datefilteropen').onclick=()=>{el('datefilter').hidden=!el('datefilter').hidden;};el('dateapply').onclick=()=>{dateStart=el('datefrom').value;dateEnd=el('dateto').value;if(dateStart&&dateEnd&&dateStart>dateEnd){el('datehint').textContent='开始日期不能晚于结束日期';return;}el('datehint').textContent='';window.refreshPhotoMap?.();el('datefilter').hidden=true;};el('datereset').onclick=()=>{dateStart=dateEnd='';el('dateyear').value='';el('datefrom').value='';el('dateto').value='';el('datehint').textContent='';window.refreshPhotoMap?.();};el('layersopen').onclick=()=>{layers();el('layerpanel').hidden=!el('layerpanel').hidden;};el('basemap').onchange=changeMap;el('applykey').onclick=()=>{if(el('ak').value.trim())keys.a=el('ak').value.trim();if(el('tdtkey').value.trim())keys.t=el('tdtkey').value.trim();try{localStorage.setItem('whatsomap-key-a',keys.a);localStorage.setItem('whatsomap-key-t',keys.t)}catch{}el('ak').value='';el('tdtkey').value='';refreshBasemapOptions();refreshLayerMenu();changeMap();};el('clearkeys').onclick=()=>{keys.a=keys.t='';try{localStorage.removeItem('whatsomap-key-a');localStorage.removeItem('whatsomap-key-t')}catch{}refreshBasemapOptions();el('basemap').value='ofm';refreshLayerMenu();changeMap();};el('fit').onclick=fit;el('plus').onclick=()=>map?.zoomIn();el('minus').onclick=()=>map?.zoomOut();el('attribution').textContent='WGS84 · 地图版权见底图署名';refreshBasemapOptions();try{const v=localStorage.getItem('photomap-basemap');if(v&&[...el('basemap').options].some(o=>o.value===v)&&available(v))el('basemap').value=v;}catch{}if(!available(el('basemap').value))el('basemap').value='ofm';refreshBasemapOptions();changeMap();loadLocalMap();
})();
