'use strict';
const stations=[-10,0,10];
let elapsed=0, confirmed=false, dispatchedAt=0, lastTick=0, lastFrame=0, planFrame=0;
let yaw=-.32, pitch=.59, zoom=1;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const gap=()=>4-Math.max(0,elapsed-8)*.25;
const kidX=()=>-10+elapsed*1.25;
const adultX=()=>kidX()-gap();
const patrolX=()=>confirmed ? Math.min(10,-14+(performance.now()-dispatchedAt)*.002) : -14;
const pending=()=>source==='demo' && state===2 && !confirmed;
const school=[41.319,69.26];
let photoEnabled=false, evidence=null;
const photoPanelReady=['cam-photo','parent-photo','photo-options','photo-auto',
  'photo-label','photo-status','photo-send'].every(id=>!!$(id));

function captureDemo(){
  const frame=document.createElement('canvas');
  frame.width=960;
  frame.height=540;
  const pen=frame.getContext('2d');
  // A fixed side view keeps both walkers visible regardless of the operator's orbit.
  if(!paintTwin(pen,true))renderStreet(pen,0,.33,2.6);
  pen.fillStyle='#06172be6';
  pen.fillRect(0,490,960,50);
  pen.fillStyle='#fff';
  pen.font='bold 20px monospace';
  pen.fillText('DEMO  /  CAM-06     #402  ·  ID 2     2 m     '+new Date().toLocaleString(),20,522);
  return {url:frame.toDataURL('image/jpeg',.92),id:crypto.randomUUID(),status:'ready',captured_at:Math.floor(Date.now()/1000)};
}
function displayEvidence(){
  if(!photoPanelReady) return;
  const visible=!!evidence && source==='demo' && state===2;
  for(const id of ['cam-photo','parent-photo']){
    const img=$(id);
    img.hidden=!visible;
    if(!visible) img.removeAttribute('src');
    else if(img.getAttribute('src')!==evidence.url) img.src=evidence.url;
  }
  $('photo-options').hidden=!photoEnabled;
  put('photo-label',words('CAM-06 suratini ota-onaga Telegram orqali avtomatik yuborish','Автоотправка кадра CAM-06 родителю в Telegram','Auto-send CAM-06 photo to parent via Telegram'));
  $('photo-send').hidden=!(visible && pending() && photoEnabled && evidence.status==='ready');
  put('photo-send',words('Suratni Telegramga yuborish','Отправить фото в Telegram','Send photo to Telegram'));
  let message='';
  if(visible){
    if(!photoEnabled) message=role==='admin' ?
      words('Telegram uchun bot tokeni va ota-ona chat ID sini sozlang.','Настройте токен и ID чата родителя.','Configure bot token and parent chat ID.') :
      words('Surat faqat panelda. Telegram uchun admin sifatida kiring.','Кадр в панели. Для Telegram войдите как администратор.','Local preview. Sign in as admin for Telegram.');
    else message=evidence.error || ({
      ready:words('Hali yuborilmadi. Pastdagi tugmani bosing.','Нажмите кнопку отправки ниже.','Not sent yet. Use the button below.'),
      sending:words('Telegramga yuborilmoqda…','Отправка…','Sending…'),
      sent:words('Telegram suratni qabul qildi ✓','Telegram принял фото ✓','Telegram accepted the photo ✓')
    })[evidence.status];
  }
  put('photo-status',visible?words('Sinov kadri · haqiqiy xabar yuborilmaydi','Демо · без отправки','Demo · no messages sent'):'');
}
async function sendEvidence(){
  const item=evidence;
  if(!pending() || !photoEnabled || item?.status!=='ready') return;
  item.status='sending';
  item.error='';
  displayEvidence();
  try {
    await api('telegram/parent-photo',{jpeg:item.url.split(',')[1],event_id:item.id,captured_at:item.captured_at});
    item.status='sent';
    if(item!==evidence || !pending()) closeTelegram(item);
    else if(role==='admin') watchTelegram(item);
  } catch(err){
    item.status='ready';
    item.error=err.message;
  }
  if(item===evidence) displayEvidence();
}
function closeTelegram(item){
  if(role==='admin' && item?.status==='sent' && !item.answered)
    api('telegram/events/'+item.id+'/close',{}).catch(e=>notify(e.message));
}
async function watchTelegram(item){
  if(item!==evidence || !pending()) return;
  try {
    const reply=await api('telegram/events/'+item.id);
    if(item!==evidence || !pending()) return;
    if(reply.decision==='safe' || reply.decision==='risk'){
      item.answered=true;
      if(reply.decision==='safe'){
        elapsed=0;
        scenario(0,true);
        notify('Telegram · Ota-ona xavfsiz deb belgiladi');
      } else {
        confirmed=true;
        dispatchedAt=performance.now();
        item.staff=reply.staff;
        item.delivery=reply;
        render();
        beep();
        if(reply.staff_total) setTimeout(()=>watchStaff(item),2000);
      }
      refresh().catch(e=>notify(e.message));
      return;
    }
    if(reply.decision!=='waiting'){
      item.error='Telegram · Javob muddati tugagan yoki hodisa yopilgan';
      displayEvidence();
      return;
    }
  } catch(err){ notify(err.message); }
  setTimeout(()=>watchTelegram(item),2000);
}
async function watchStaff(item){
  if(item!==evidence || !confirmed) return;
  try{
    const reply=await api('telegram/events/'+item.id);
    if(item!==evidence || !confirmed) return;
    if(reply.decision==='expired'){
      item.error='Telegram · Xodimning javob muddati tugadi';
      displayEvidence();
      return;
    }
    if(reply.response!==item.delivery.response) refresh().catch(e=>notify(e.message));
    item.staff=reply.staff;
    item.delivery=reply;
    render();
    if(reply.response!=='resolved' && reply.staff!=='failed') setTimeout(()=>watchStaff(item),3000);
  }catch(err){ notify(err.message); setTimeout(()=>watchStaff(item),6000); }
}
if(photoPanelReady) $('photo-auto').onchange=()=>{
  if($('photo-auto').checked && !confirm(words(
    'Shu sahifa ochiq turganda har yangi CAM-06 demo hodisasida ota-onaning Telegram chatiga surat yuborilsinmi?',
    'Отправлять фото каждого нового события CAM-06 в чат родителя до перезагрузки?',
    'Send a photo for every new CAM-06 demo event to the parent chat until reload?'))) $('photo-auto').checked=false;
};
if(photoPanelReady) click('photo-send',()=>{
  if(confirm(words('Surat ota-onaning Telegram chatiga yuborilsinmi?','Отправить фото родителю?','Send this photo to the parent?'))) return sendEvidence();
});
function stageCity(n,automatic) {
  closeTelegram(evidence);
  confirmed=false;
  dispatchedAt=0;
  if(!automatic) elapsed=Math.min(n,2)*8;
  if(n>=2) auto=false;
  evidence=null;
  if(pending() && photoPanelReady){
    try{
      evidence=captureDemo();
      if($('photo-auto').checked) sendEvidence();
    }catch(err){ notify('CAM-06 · '+err.message); }
  }
  if(twin && n===3)twinView("group");
  else if(twin && viewMode==="group" && !automatic)twinView("wide");
  lastTick=performance.now();
}
function restartCity(){
  simulation();
  state=0;
  stageCity(0,false);
  auto=true;
  render();
}
function cityMessage(){
  const msg=[
    words('Bola va katta odam bir xil tezlikda yurmoqda.','Оба идут с одинаковой скоростью.','Both are walking at the same speed.'),
    words('Katta odam tezlashdi. Oraliq qisqarmoqda.','Взрослый ускорился. Дистанция сокращается.','The adult sped up. The gap is closing.'),
    confirmed ? words('2/2 · Ota-ona xavfni tasdiqladi.','2/2 · Родитель подтвердил риск.','2/2 · Parent confirmed.') :
    words('1/2 · Ota-onaga demo xabari keldi. Ali ortidan kelayotgan odam 2 m masofada. Xavfni tasdiqlaysizmi?','1/2 · Демо для родителя. Взрослый в 2 м позади Али. Подтвердить риск?','1/2 · Parent demo alert. Adult 2 m behind Ali. Confirm risk?')
  ];
  return status()+' · '+msg[state];
}
function syncCity(){
  displayEvidence();
  const delivery=evidence?.delivery;
  if($('staff-delivery')){
    $('staff-delivery').hidden=!confirmed || !delivery?.staff_total;
    if(delivery?.staff_total) put('staff-delivery',delivery.staff==='sending' ?
      words('Xodimlarga yuborilmoqda…','Отправка…','Sending…') :
      words('Telegram qabul qilgan xabarlar','Принято Telegram','Accepted by Telegram')+
      ' · '+delivery.staff_sent+'/'+delivery.staff_total);
  }
  const sim=source==='demo', alert=pending();
  $('orbit').hidden=!sim;
  canvas.style.touchAction=sim?'none':'auto';
  canvas.style.cursor=sim?'grab':'auto';
  for(const id of ['review','map-review','top-review','confirm-risk']) $(id).hidden=!alert;
  const review=words('Ota-ona javobi','Ответ родителя','Parent response');
  put('review',review+' →');
  put('top-review',review+' →');
  put('map-review',review+' →');
  put('confirm-risk',words('Xavfni tasdiqlash → Xodim','Подтвердить → Сотрудник','Confirm risk → Officer'));
  put('see-map',words('Xarita','Карта','Map'));
  put('overview',words('Umumiy','Обзор','Reset view'));
  put('route-restart','↺ '+words('Boshidan','Сначала','Replay'));
  put('sim-caption',words('360° · Surib aylantiring · G‘ildirak bilan yaqinlashing','360° · Тяните и масштабируйте','360° · Drag to orbit · Scroll to zoom'));
  twinUI(sim);
  put('btn-auto-cycle',state>=2 || !sim ? '↺ 3D' : auto ? 'Ⅱ '+words('Pauza','Пауза','Pause') : '▶ '+words('Davom','Далее','Resume'));
  if(sim && state<=2){
    const message=cityMessage();
    put('alert-body',message);
    put('parent-message',message);
    put('alert-badge',state===2?(confirmed?'2 / 2':'1 / 2'):'DEMO');
    if(state===2) put('red-banner-text',message);
    show('alert-actions',false);
    for(const id of ['status-guard','status-inspector']) put(id,words('Kutmoqda','Ожидание','Waiting'));
    if(confirmed) put('status-guard',words('Demo xabar olindi','Демо получено','Demo received'));
    if(confirmed && delivery?.staff_total){
      const resolved=delivery.response==='resolved';
      const response=resolved ? words('Holat bartaraf etildi','Ситуация разрешена','Resolved') :
        delivery.response==='way' ? words('Xodim yo‘lga chiqdi','Сотрудник выехал','Officer en route') :
        delivery.staff==='failed' ? 'Telegram · Xato' : words('Javob kutilmoqda','Ожидание ответа','Awaiting reply');
      put('status-guard',response);
      put('alert-body',message+' · '+response);
      put('parent-message',message+' · '+response);
      put('red-banner-text',message+' · '+response);
      if(resolved){
        show('red-banner',false);
        put('kpi-status',response);
        $('kpi-status').style.color=colors[0];
        $('alert-body').style.borderColor=colors[0];
      }
    }
  }
  $('parent-sos').hidden=sim && state===2;
  if(!$('view-map').classList.contains('hidden')) updateMap();
}
click('confirm-risk',()=>{
  if(!pending()) return;
  closeTelegram(evidence);
  confirmed=true;
  dispatchedAt=performance.now();
  render();
  beep();
  return record('CAM-06','ALERT_LVL2',cityMessage());
});
for(const id of ['review','map-review','top-review']) click(id,()=>tab('parent'));
click('see-map',()=>tab('map'));
click('back-city',()=>tab('command'));
click('route-restart',restartCity);
function advanceCity(dt){
  if(!auto || source!=='demo' || state>=2 || $('report-modal').open) return;
  elapsed=Math.min(16,elapsed+dt);
  const n=Math.floor(elapsed/8);
  if(n!==state){
    scenario(n,true);
    if(n===2) record('CAM-06','ALERT_LVL2',cityMessage()).catch(e=>notify(e.message));
  }
}
const touches=new Map();
function pinch(){
  const [a,b]=[...touches.values()];
  return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
}
function magnify(k){ twin?.move(0,1/k); zoom=clamp(zoom*k,.7,3.2); }
canvas.onpointerdown=e=>{
  if(twin)return;
  if(source!=='demo') return;
  canvas.setPointerCapture(e.pointerId);
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
};
canvas.onpointermove=e=>{
  const prev=touches.get(e.pointerId);
  if(!prev) return;
  const d=touches.size===2?pinch():0;
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(d) magnify(pinch()/d);
  else {
    yaw+=(e.clientX-prev.x)*.012;
    pitch=clamp(pitch+(e.clientY-prev.y)*.007,.23,1.42);
  }
};
canvas.onlostpointercapture=e=>touches.delete(e.pointerId);
canvas.addEventListener('wheel',e=>{
  if(twin)return;
  if(source!=='demo')return;
  e.preventDefault();
  magnify(Math.exp(-e.deltaY*.0012));
},{passive:false});
click('near',()=>magnify(1.25));
click('far',()=>magnify(.8));
click('left-turn',()=>twin?twin.move(-Math.PI/6,1):yaw-=Math.PI/6);
click('right-turn',()=>twin?twin.move(Math.PI/6,1):yaw+=Math.PI/6);
click('overview',()=>{yaw=-.32;pitch=.59;zoom=1;twinView("wide");});

// World units are metres. Project the street, buildings and joint positions together.
function paintCity(){
  if(paintTwin(ctx)) return;
  renderStreet(ctx,yaw,pitch,zoom);
  put('angle',Math.round((yaw*180/Math.PI%360+360)%360)+'° · '+zoom.toFixed(1)+'×');
}
function renderStreet(ctx,yaw,pitch,zoom){
  const c=Math.cos(yaw),s=Math.sin(yaw),rise=Math.cos(pitch),tilt=Math.sin(pitch);
  const scale=zoom*27;
  const focus=(kidX()-gap()/2)*clamp((zoom-1)*1.6,0,1);
  const depth=(x,z)=>(x-focus)*s+z*c;
  const point=(x,y,z)=>[480+scale*((x-focus)*c-z*s),305+scale*(depth(x,z)*tilt-y*rise)];
  function poly(color,pts){
    ctx.fillStyle=color;ctx.beginPath();
    for(const p of pts) ctx.lineTo(...point(...p));
    ctx.closePath();ctx.fill();
  }
  function line(color,w,...pts){
    ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,w*scale);ctx.beginPath();
    for(const p of pts)ctx.lineTo(...point(...p));
    ctx.stroke();
  }
  function floor(x,z,w,d,color,y=0){
    poly(color,[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]]);
  }
  function box(x,y,z,w,h,d,front,side,roof){
    const a=x+Math.sign(s)*w/2,b=z+Math.sign(c)*d/2;
    poly(side,[[a,y,z-d/2],[a,y,z+d/2],[a,y+h,z+d/2],[a,y+h,z-d/2]]);
    poly(front,[[x-w/2,y,b],[x+w/2,y,b],[x+w/2,y+h,b],[x-w/2,y+h,b]]);
    floor(x,z,w,d,roof,y+h);
  }
  function ball(x,y,z,r,color){
    const [u,v]=point(x,y,z);
    ctx.beginPath();ctx.arc(u,v,r*scale,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
  }
  function label(x,y,z,text,color){
    const [u,v]=point(x,y,z);
    ctx.font='bold 16px Inter, sans-serif';
    const w=ctx.measureText(text).width+18;
    ctx.fillStyle='#07172fee';ctx.beginPath();ctx.roundRect(u-w/2,v-15,w,27,7);ctx.fill();
    ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(text,u,v+4);ctx.textAlign='left';
  }
  const sky=ctx.createLinearGradient(0,0,0,540);
  sky.addColorStop(0,'#193864');sky.addColorStop(1,'#081529');
  ctx.fillStyle=sky;ctx.fillRect(0,0,960,540);
  floor(0,0,62,30,'#153c49');
  floor(0,4.9,62,6.8,'#25354c');
  floor(0,-.8,62,4.6,'#60788e');
  floor(0,1.44,62,.13,'#d2dfec');
  floor(0,8.5,62,.25,'#8da4b8');
  for(let x=-30;x<31;x+=2){
    floor(x,4.9,1,.085,'#bed2e5');
    floor(x,0,.025,2.8,'#485f79');
  }
  for(let z=2;z<8;z+=.68) floor(-11.7,z,2.3,.35,'#d5e4f2');
  const objects=[];
  const add=(x,z,fn)=>objects.push({d:depth(x,z),fn});
  for(const [x,h] of [[-18,7],[-12,5],[-6,7],[0,3.4],[6,5],[12,7],[18,6]]){
    add(x,-5.8,()=>{
      ctx.globalAlpha=c<0?.23:1;
      box(x,0,-5.8,5.7,h,5,'#426288','#233c61','#7596b2');
      box(x,h,-5.8,5.86,.15,5.12,'#7797b8','#476788','#a4bad0');
      box(x+.7,h+.15,-5.6,1.6,.44,1.4,'#567694','#2f4e68','#b6c9d9');
      if(c>0){
        for(let row=1;row<h-.6;row+=1.62)for(let col=-2;col<=2;col++){
          if(row===1 && !col)continue;
          const a=x+col;
          poly((col+Math.round(row)+x)%3?'#132e4d':'#ffda8e',[[a-.34,row-.4,-3.29],[a+.34,row-.4,-3.29],[a+.34,row+.58,-3.29],[a-.34,row+.58,-3.29]]);
        }
        box(x,0,-3.25,1.05,2,.12,'#102641','#192841','#96c7e6');
        if(!x){
          for(let i=-4;i<=4;i++)box(i*.6,2.13,-2.93,.6,.24,.86,i%2?'#e85b59':'#fff3d8','#ae4b52',i%2?'#ff816b':'#fff3d8');
          label(0,2.85,-3.18,words('DO‘KON','МАГАЗИН','SHOP'),'#ffdb94');
        }
      }
      ctx.globalAlpha=1;
    });
  }
  for(const x of [-15,-7,-4,4,7,15]) add(x,-2.2,()=>{
    line('#695344',.16,[x,0,-2.2],[x,1.7,-2.2]);
    ball(x,1.92,-2.2,.81,'#136c66');ball(x-.15,2.25,-2.25,.57,'#32957a');
  });
  const active=Math.min(state,2);
  stations.forEach((x,i)=>{
    const z=i===0?1.25:-2.65, y=i===2?4:3.3, color=colors[i];
    const target=i===active?kidX():clamp(kidX(),x-4,x+5);
    if(i===active) {
      poly(color+'24',[[x,y,z],[target-2,0,.85],[target+2,0,.85],[target+2,0,-.85],[target-2,0,-.85]]);
      for(const side of [-1,1])line(color+'99',.034,[x,y,z],[target+side*2,0,0]);
    }
    add(x,z,()=>{
      if(!i){
        line('#ccd9e5',.13,[x,0,z],[x,3.6,z]);
        box(x,1.7,z,.52,1.44,.42,'#0c182b','#213449','#425578');
        for(let k=0;k<3;k++) ball(x,2.88-k*.46,z+Math.sign(c)*.23,.16,['#fc625d','#ffbf46','#35e39a'][k]);
      } else line('#dae9ff',.1,[x,y,-3.35],[x,y,z]);
      const len=Math.hypot(target-x,z,y-1);
      const lens=[x+(target-x)*.68/len,y-(y-1)*.68/len,z-z*.68/len];
      line('#c0d5e9',.4,[x,y,z],lens);
      ball(...lens,.2,'#051327');ball(...lens,.115,color);
    });
  });
  function walker3D(x,z,h,shirt,step){
    add(x,z,()=>{
      const p=(a,b,d)=>[x+a*h,b*h,z+d*h];
      floor(x,z,.48*h,.23*h,'#06132666');
      for(const dir of [c>=0?-1:1,c>=0?1:-1]){
        const swing=Math.sin(step)*dir*(auto ? .17 : 0);
        const foot=p(swing,.05+Math.max(0,dir*Math.cos(step))*(auto ? .085 : 0),dir*.074);
        line('#152851',.108*h,p(0,.48,dir*.07),p(swing*.5+.04,.27,dir*.08),foot);
        line('#f2f6ff',.069*h,foot,[foot[0]+.09*h,foot[1],foot[2]]);
        line(shirt,.094*h,p(0,.714,dir*.11),p(-swing*.5,.58,dir*.14),p(.047-swing,.47,dir*.14));
        ball(...p(.047-swing,.47,dir*.14),.051*h,'#dc9868');
        if(dir===(c>=0?-1:1)){
          line(shirt,.23*h,p(0,.51,0),p(0,.704,0));
          if(h<1.5)line('#faba4a',.16*h,p(-.12,.55,0),p(-.12,.7,0));
        }
      }
      ball(...p(.02,.88,0),.119*h,'#f1b37f');
      ball(...p(-.004,.936,0),.109*h,'#312438');
      if(h<1.5)line('#1785ff',.058*h,p(-.07,.97,0),p(.18,.97,0));
    });
  }
  walker3D(kidX(),0,1.23,'#35bcff',kidX()*5);
  walker3D(adultX(),-.24,1.83,'#fa9456',adultX()*4);
  if(state===3) for(let i=0;i<3;i++) walker3D(8+i,.8,1.7,'#c084fc',i);
  if(confirmed) add(patrolX(),3.1,()=>{
    const x=patrolX();
    box(x,.19,3.1,3.6,.75,1.62,'#d6e7ff','#97accc','#fff');
    box(x-.2,.94,3.1,1.96,.54,1.38,'#386490','#1d3861','#cee7ff');
    ball(x,1.57,3.1,.14,'#248cff');
    for(const k of [-1,1])ball(x+k*1.16,.32,3.1+Math.sign(c)*.8,.31,'#081426');
  });
  objects.sort((a,b)=>a.d-b.d).forEach(o=>o.fn());
  stations.forEach((x,i)=>label(x,i===2?4.8:4.05,i?-2.65:1.25,(i===active?'● ':'')+cameras[i],colors[i]));
  label(kidX(),1.96,0,'#402','#83d9ff');
  label(adultX(),2.82,-.24,'ID 2','#ffbd85');
  ctx.fillStyle='#06172bea';ctx.fillRect(14,14,338,42);
  ctx.fillStyle=colors[active];ctx.font='bold 20px monospace';
  ctx.fillText(cameras[active]+'   '+gap().toFixed(1)+' m   '+(state===1?'1.50':'1.25')+' m/s',27,42);
}
function draw(now){
  requestAnimationFrame(draw);
  if(!role) return;
  const dt=lastTick ? clamp((now-lastTick)/1000,0,.15) : 0;
  lastTick=now;
  if(document.hidden) return;
  advanceCity(dt);
  if(!$('view-map').classList.contains('hidden') && now-planFrame>100){
    planFrame=now;updateMap();
  }
  if(source!=='demo'||$('view-command').classList.contains('hidden')||now-lastFrame<33) return;
  lastFrame=now;
  paintCity();
}

// Demo route runs across the eastern edge of the 350 m school zone.
const worldGeo=(x,z=0)=>[school[0]-z/111200,school[1]+(329+x)/83600];
const geo=(x,z=0)=>worldGeo(2.6*x,z);
let adultMarker,camMarkers=[],routeLayer,patrolLayer,carMarker;
const carStations=[-30,0,30];
const groupStations=[-12,8];
function drawPlan(){
  const g=$('route-plan').getContext('2d');
  const px=x=>560+31*x;
  g.clearRect(0,0,1120,340);
  const boundary=px(21/2.6);
  g.fillStyle='#124039';g.fillRect(0,0,boundary,340);
  g.fillStyle='#253c59';g.fillRect(0,110,1120,160);
  g.fillStyle='#75e7bd';g.fillRect(boundary,0,2,340);
  g.textAlign='center';g.font='bold 21px sans-serif';
  g.fillText('← 14 · 350 m',boundary-86,32);
  const pin=(x,y,color,name)=>{
    g.fillStyle=color;g.beginPath();g.arc(px(x),y,11,0,Math.PI*2);g.fill();
    g.fillText(name,px(x),y-19);
  };
  stations.forEach((x,i)=>{
    const title=words(['G‘arb','Markaz','Sharq'],['Запад','Центр','Восток'],['West','Center','East'])[i];
    g.fillStyle=colors[i]+'25';g.fillRect(px(x)-84,47,168,62);
    g.fillStyle=colors[i];g.fillText(cameras[i],px(x),72);g.fillText(title,px(x),99);
  });
  g.fillStyle='#93b9eb';g.fillRect(px(-14),198,28*31,3);
  g.fillStyle=colors[Math.min(2,state)];g.fillRect(px(-10),198,31*(kidX()+10),4);
  pin(kidX(),168,'#71d7ff','#402');
  pin(kidX()-gap()/2.6,247,'#ffad64','ID 2');
  pin(patrolX(),321,'#c9ccff',words('Patrul','Патруль','Patrol'));
}
function updateMap(){
  drawPlan();
  const distance=329+2.6*kidX();
  put('distance','#402 · '+distance.toFixed(1)+' m · '+(distance>350?'OUT':'IN'));
  $('distance').style.color=distance>350?colors[2]:colors[0];
  put('map-note',(tileError?words('Oflayn sxema','Схема офлайн','Offline plan'):'DEMO · GPS OFF')+' · '+cameras[Math.min(state,2)]+' · #402 ↔ ID 2 · '+gap().toFixed(1)+' m');
  if(!map) return;
  child.setLatLng(geo(kidX()));
  adultMarker.setLatLng(worldGeo(kidX()*2.6-gap()));
  carMarker.setLatLng(worldGeo(-46+92*(elapsed*.08%1),6.5));
  guard.setLatLng(geo(patrolX(),3.9));
  routeLayer.setLatLngs([geo(-10),geo(kidX())]);
  patrolLayer.setLatLngs([geo(-14,3.9),geo(patrolX(),3.9)]);
  camMarkers.forEach((m,i)=>m.setRadius(i===Math.min(state,2)?10:6));
}
function fitRoute(){
  if(map) map.fitBounds([worldGeo(-46,-22),worldGeo(46,16)],{padding:[28,28],maxZoom:20,animate:false});
}
function renderMap(){
  tileError=!window.L||tileError;
  $('map').hidden=!window.L;
  $('zone-fit').hidden=$('route-fit').hidden=!window.L;
  if(window.L&&!map){
    map=L.map('map',{maxZoom:21,minZoom:12});
    L.control.scale({imperial:false}).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxNativeZoom:19,maxZoom:21,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).on('tileerror',()=>{tileError=true;}).addTo(map);
    L.circle(school,{radius:350,color:colors[0],fillOpacity:.1}).addTo(map);
    const pin=(where,color,title,direction)=>L.circleMarker(where,{color,fillOpacity:1,radius:7})
      .addTo(map).bindTooltip(title,{permanent:true,direction,offset:[0,direction==='top'?-9:9]});
    pin(school,'#23dfab','14','top');
    L.polyline([school,geo(10)],{dashArray:'5 8',color:'#6e95c6'}).addTo(map);
    routeLayer=L.polyline([],{color:'#318fff'}).addTo(map);
    patrolLayer=L.polyline([],{color:'#aa88ff'}).addTo(map);
    camMarkers=stations.map((x,i)=>pin(geo(x,-3.7),colors[i],cameras[i],'top'));
    carStations.forEach((x,i)=>camMarkers.push(pin(worldGeo(x,11),'#26baff','CAM-0'+(i+1),'bottom')));
    groupStations.forEach((x,i)=>camMarkers.push(pin(worldGeo(x,-20),'#fd8b3d','CAM-0'+(i+7),'top')));
    carMarker=pin(worldGeo(-46,6.5),'#16cddd','LPR','bottom');
    child=pin(geo(-10),'#2388ff','#402','right');
    adultMarker=pin(geo(-14),'#ff9e4a','ID 2','left');
    guard=pin(geo(-14,3.1),'#bb96ff','Patrol','bottom');
    map.on('zoomend',()=>{
      for(const marker of [...camMarkers,adultMarker,guard,carMarker]){
        if(map.getZoom()<18)marker.closeTooltip();else marker.openTooltip();
      }
    });
    fitRoute();
  }
  if(map) map.invalidateSize();
  updateMap();
}
click('zone-fit',()=>map?.fitBounds(L.latLng(school).toBounds(760)));
click('route-fit',fitRoute);

let twin=null, triedTwin=false, viewMode='wide';
function initTwin(){
  if(triedTwin) return;
  triedTwin=true;
  try{
    if(!window.THREE?.OrbitControls || !window.makeTwin) throw Error('Three.js unavailable');
    twin=makeTwin(window.THREE,canvas);
    $('twin-bar').hidden=source!=='demo';
  }catch(error){
    console.warn('3D fallback',error);
    put('sim-caption','WebGL OFF · Canvas 2D');
  }
}
function sceneFrame(){
  return {time:elapsed, crowdTime:state===3?(Date.now()-started)/1000:elapsed,
    x:kidX()*2.6, dist:gap(), index:Math.min(2,state),
    color:colors[state], moving:auto, lang, patrol:confirmed?patrolX()*2.6:null};
}
function paintTwin(pen,snapshot=false){
  initTwin();
  if(!twin)return false;
  try{
    const result=twin.render(pen,sceneFrame(),snapshot);
    if(!snapshot){
      put('angle',result.angle+'° · '+result.zoom.toFixed(1)+'×');
      put('focus-car',words('Avto','Авто','Car')+' · '+result.car);
      put('focus-walk','#402 · '+cameras[Math.min(state,2)]);
    }
    return true;
  }catch(error){
    console.warn(error);
    twin.controls.dispose();
    twin=null;
    $('twin-bar').hidden=true;
    put('sim-caption','WebGL OFF · Canvas 2D');
    return false;
  }
}
function twinView(next){
  viewMode=next;
  twin?.view(next);
  for(const name of ['walk','car','group'])
    $('focus-'+name).setAttribute('aria-pressed',String(name===next));
}
for(const name of ['walk','car','group'])click('focus-'+name,()=>twinView(name));
for(const name of ['labels','rays','spin']){
  const button=$(name+'-3d');
  click(button.id,()=>{
    const on=button.getAttribute('aria-pressed')!=='true';
    button.setAttribute('aria-pressed',String(on));
    twin?.toggle(name,on);
    if(name==='labels'&&!on)$('twin-info').hidden=true;
  });
}
click('expand-3d',()=>document.fullscreenElement?document.exitFullscreen():$('twin-stage').requestFullscreen());
click('close-info',()=>$('twin-info').hidden=true);
canvas.addEventListener('click',e=>{
  if(!twin || source!=='demo')return;
  const rect=canvas.getBoundingClientRect();
  const info=twin.info((e.clientX-rect.left)*960/rect.width,(e.clientY-rect.top)*540/rect.height);
  if(!info)return;
  put('place-info',[info.title[lang],info.type[lang],info.desc[lang]].join(' · '));
  $('twin-info').hidden=false;
});
function twinUI(sim){
  $('twin-bar').hidden=!sim||!twin;
  if(twin)twin.controls.enabled=sim;
  if(!sim)$('twin-info').hidden=true;
  put('focus-group',words('Guruh','Группа','Group')+' · 07/08');
  put('labels-3d',words('Yorliqlar','Подписи','Labels'));
  put('rays-3d',words('Nurlar','Лучи','Rays'));
  put('spin-3d',words('Aylanish','Вращение','Orbit'));
  if(sim&&triedTwin&&!twin)put('sim-caption','WebGL OFF · Canvas 2D');
}

