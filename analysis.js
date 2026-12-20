'use strict';
// Coordinates are in video pixels. IDs last only for one continuous source.
class MotionTracker {
  constructor() {
    this.next = 1;
    this.tracks = [];
    this.pairs = new Map();
  }
  update(boxes,t) {
    this.tracks = this.tracks.filter(p=>t-p.t < 1.2);
    const detections = boxes.map(([x,y,w,h])=>({x:x+w/2,y:y+h/2,w,h,t}));
    const edges = [];
    for (const p of this.tracks) for (const d of detections) {
      const dt = t-p.t;
      const cost = Math.hypot(d.x-p.x-p.vx*dt,d.y-p.y-p.vy*dt)/p.h;
      if (cost<.72 && d.h/p.h>.6 && d.h/p.h<1.65) edges.push({cost,p,d});
    }
    const seen = new Set(), assigned = new Set();
    for (const {p,d} of edges.sort((a,b)=>a.cost-b.cost)) {
      if (seen.has(p) || assigned.has(d)) continue;
      const dt = Math.max(.05,t-p.t);
      const vx=(d.x-p.x)/dt, vy=(d.y-p.y)/dt;
      p.jerk = Math.hypot(vx-p.vx,vy-p.vy)/p.h;
      p.vx=.55*vx+.45*p.vx;
      p.vy=.55*vy+.45*p.vy;
      Object.assign(p,d);
      seen.add(p);
      assigned.add(d);
    }
    for (const d of detections) if (!assigned.has(d)) {
      const p={...d,id:this.next++,vx:0,vy:0,jerk:0};
      this.tracks.push(p);
      seen.add(p);
    }
    const visible = [...seen], signals = new Set(), pairs = new Map();
    for (let i=0;i<visible.length;i++) for (const b of visible.slice(i+1)) {
      const a=visible[i], h=(a.h+b.h)/2;
      const dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy);
      if (dist>2.2*h) continue;
      const key=[a.id,b.id].sort().join('-');
      const prior=this.pairs.get(key);
      const dt=prior?Math.min(.75,t-prior.t):0;
      const va=Math.hypot(a.vx,a.vy), vb=Math.hypot(b.vx,b.vy);
      const parallel=a.vx*b.vx+a.vy*b.vy>.87*va*vb;
      const aligned=Math.abs(dx*a.vx+dy*a.vy)>.78*dist*va;
      const moving=dist>.35*h && Math.min(va,vb)>.12*h && parallel && aligned;
      const abrupt=dist<.85*h && Math.max(a.jerk,b.jerk)>.85 && Math.max(va,vb)>.22*h;
      const follow=moving?(prior?.follow||0)+dt:0;
      const burst=abrupt?(prior?.burst||0)+dt:Math.max(0,(prior?.burst||0)-dt);
      pairs.set(key,{t,follow,burst});
      if(follow>=4) signals.add('follow');
      if(burst>=.7) signals.add('burst');
    }
    this.pairs=pairs;
    if(visible.length>=3) signals.add('crowd');
    return {visible,signals:[...signals]};
  }
}

let tracker, vehicles=[], ocrPromise, cropStart, still, liveText='';
function signalText(key) {
  return {
    follow:words('Bir yo‘nalishda ketma-ket harakat ≥ 4 s','Движение друг за другом ≥ 4 с','Moving in line ≥ 4 s'),
    burst:words('Yaqin masofada keskin harakat','Резкие движения рядом','Abrupt motion at close range'),
    crowd:labels()[3]
  }[key];
}
function analysisLabels() {
  put('analysis-title',words('Kadr tahlili','Анализ кадра','Frame analysis'));
  put('analysis-note',words('ID vaqtinchalik. Kontaktni operator tanlaydi. Harakat belgisi ta’qib yoki janjalni tasdiqlamaydi.',
    'ID временный. Контакт выбирает оператор. Движение не доказывает преследование или драку.',
    'Temporary IDs. An operator assigns contacts. Motion cannot confirm pursuit or fighting.'));
  put('bind',words('Belgilash','Назначить','Assign'));
  put('plate',words('Avtodan o‘qish','Прочесть номер','Read vehicle plate'));
  put('crop',words('Raqamni ajratish','Выделить номер','Select plate'));
  put('stop-video',words('To‘xtatish','Остановить','Stop'));
  put('crop-help',words('Raqam atrofida to‘rtburchak chizing','Выделите номер рамкой','Drag around the plate'));
}
function resetAnalysis(sim) {
  tracker=new MotionTracker();
  vehicles=[];
  liveText='';
  $('analysis').hidden=sim;
  $('track').replaceChildren();
  $('known').replaceChildren();
  $('crop-dialog').close();
  clearStill();
  put('plate-result','');
  put('signals','…');
  if (!sim) loadContacts(generation);
}
async function loadContacts(id) {
  try {
    const items=await api('whitelist');
    if (id!==generation) return;
    $('known').replaceChildren(new Option('—',''),...items.map(c=>new Option(c.name,String(c.id))));
  } catch(err) { notify(err.message); }
}
click('bind',()=>{
  const p=tracker.tracks.find(p=>String(p.id)===$('track').value);
  if (p) p.name=$('known').value ? $('known').selectedOptions[0].text : '';
});
click('stop-video',simulation);
function overlay(predictions,t) {
  const {visible,signals}=tracker.update(predictions.filter(p=>p.class==='person').map(p=>p.bbox),t);
  vehicles=predictions.filter(p=>['car','truck','bus'].includes(p.class)).map(p=>p.bbox)
    .sort((a,b)=>b[2]*b[3]-a[2]*a[3]);
  const ids=visible.map(p=>p.id).sort((a,b)=>a-b);
  if (ids.join()!==Array.from($('track').options,o=>o.value).join()) {
    const prev=$('track').value;
    $('track').replaceChildren(...ids.map(id=>new Option('ID '+id,String(id))));
    if (prev) $('track').value=prev;
  }
  const scale=Math.min(960/video.videoWidth,540/video.videoHeight);
  ctx.clearRect(0,0,960,540);
  ctx.lineWidth=3;
  ctx.font='bold 16px sans-serif';
  function box(x,y,w,h,color,label) {
    const left=480+(x-video.videoWidth/2)*scale,top=270+(y-video.videoHeight/2)*scale;
    ctx.strokeStyle=color;
    ctx.strokeRect(left,top,w*scale,h*scale);
    ctx.fillStyle='#061329';
    ctx.fillRect(left,Math.max(0,top-21),ctx.measureText(label).width+10,21);
    ctx.fillStyle=color;
    ctx.fillText(label,left+5,Math.max(16,top-5));
  }
  for (const p of visible) box(p.x-p.w/2,p.y-p.h/2,p.w,p.h,signals.length?colors[1]:'#98dfef','ID '+p.id+' '+(p.name||''));
  vehicles.forEach((v,i)=>box(...v,'#a4baff','AUTO '+(i+1)));
  liveText=source+' · '+visible.length+' · AUTO '+vehicles.length;
  if (signals.length) liveText+=' · '+signals.map(signalText).join(' / ');
  put('signals',liveText);
  put('tf-status','COCO · ON');
  put('kpi-cosine',visible.length);
  put('source-status',source+' · AI · '+visible.length);
  if (state!==4) {
    put('alert-body',liveText);
    put('parent-message',liveText);
    put('kpi-status',signals.length?signalText(signals[0]):'AI · '+visible.length);
    $('kpi-status').style.color=signals.length?colors[1]:'#9bc1f5';
    $('alert-body').style.borderColor=$('kpi-status').style.color;
  }
  return signals;
}

function snapshot() {
  if (!video.videoWidth || video.readyState<2) throw Error('Video …');
  const frame=document.createElement('canvas');
  frame.width=video.videoWidth;
  frame.height=video.videoHeight;
  frame.getContext('2d').drawImage(video,0,0);
  return frame;
}
async function createReader() {
  if (!window.Tesseract) await script('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  const worker=await Tesseract.createWorker('eng');
  await worker.setParameters({tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',tessedit_pageseg_mode:'11'});
  return worker;
}
function plateCandidate(text) {
  return text.toUpperCase().split(/\r?\n/).map(s=>s.replace(/[^A-Z0-9]/g,''))
    .find(s=>/^\d{2}([A-Z]\d{3}[A-Z]{2}|\d{3}[A-Z]{3})$/.test(s));
}
async function readRegion(frame,x,y,w,h) {
  const id=generation;
  const part=document.createElement('canvas');
  const scale=Math.min(4,1600/w,900/h);
  part.width=Math.round(w*scale);
  part.height=Math.round(h*scale);
  const c=part.getContext('2d');
  c.filter='grayscale(1) contrast(155%)';
  c.drawImage(frame,x,y,w,h,0,0,part.width,part.height);
  put('plate-result','OCR …');
  $('plate').disabled=$('crop').disabled=true;
  try {
    ocrPromise??=createReader();
    const worker=await ocrPromise;
    if (id!==generation) return;
    const {data}=await worker.recognize(part);
    if (id!==generation) return;
    const plate=plateCandidate(data.text);
    put('plate-result',plate?plate+' · '+words('Tekshiring','Проверьте','Verify'):
      words('Raqam o‘qilmadi. Yaqinroq ajrating.','Выделите номер точнее','Try a tighter crop'));
  } catch {
    ocrPromise=null;
    if (id===generation) put('plate-result','OCR OFF · CDN');
  } finally { $('plate').disabled=$('crop').disabled=false; }
}
click('plate',()=>{
  if (!vehicles.length) return notify(words('Avtomobil topilmadi','Авто не найдено','No vehicle detected'));
  const [x,y,w,h]=vehicles[0];
  return readRegion(snapshot(),x,y+.4*h,w,h*.6);
});
const snap=$('snapshot');
function clearStill() {
  still=null;
  cropStart=null;
  snap.width=1;
  snap.height=1;
}
click('crop',()=>{
  still=snapshot();
  snap.width=still.width;
  snap.height=still.height;
  snap.getContext('2d').drawImage(still,0,0);
  $('crop-dialog').showModal();
});
click('crop-close',()=>$('crop-dialog').close());
$('crop-dialog').onclose=clearStill;
function point(e) {
  const r=snap.getBoundingClientRect();
  return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*snap.width,
          Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))*snap.height];
}
snap.onpointerdown=e=>{snap.setPointerCapture(e.pointerId);cropStart=point(e);};
snap.onpointermove=e=>{
  if(!cropStart) return;
  const [x,y]=point(e), c=snap.getContext('2d');
  c.drawImage(still,0,0);
  c.strokeStyle='#34d399';
  c.lineWidth=4;
  c.strokeRect(...cropStart,x-cropStart[0],y-cropStart[1]);
};
snap.onpointercancel=()=>cropStart=null;
snap.onpointerup=e=>{
  if(!cropStart) return;
  const [x,y]=point(e),[a,b]=cropStart;
  cropStart=null;
  if(Math.abs(x-a)<16||Math.abs(y-b)<6) return;
  readRegion(still,Math.min(a,x),Math.min(b,y),Math.abs(x-a),Math.abs(y-b));
  $('crop-dialog').close();
};
