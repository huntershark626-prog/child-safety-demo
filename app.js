'use strict';
const $ = id => document.getElementById(id);
const put = (id, value) => $(id).textContent = value;
const show = (id, yes) => $(id).classList.toggle('hidden', !yes);
const click = (id, fn) => $(id).onclick = () => Promise.resolve().then(fn).catch(error => notify(error.message));
const canvas = $('cctv-canvas'), ctx = canvas.getContext('2d'), video = $('real-video');
canvas.width = 960;
canvas.height = 540;
let lang = 'uz', role, state = 0, auto = true, sound = true, started = Date.now();
let source = 'demo', facing = 'environment', stream, objectURL, generation = 0, modelPromise;
let rows = [], map, child, guard, tileError = false, timer, audio, recognition;
const words = (uz, ru, en) => ({uz, ru, en})[lang];
const cameras = ['CAM-04','CAM-05','CAM-06','CAM-07 / CAM-08','SOS'];
const colors = ['#34d399','#fbbf24','#f87171','#c084fc','#f87171'];
const labels = () => words(['Xavfsiz','Kuzatuv','Xavf','To‘planish','Yordam'],
  ['Безопасно','Наблюдение','Опасность','Скопление','Помощь'],
  ['Safe','Watch','Danger','Crowd','Help']);
const status = () => 'DEMO · ' + cameras[state] + ' · ' + labels()[state];
function notify(message) {
  clearTimeout(timer);
  put('notice', message);
  $('notice').hidden = false;
  timer = setTimeout(() => $('notice').hidden = true, 5500);
}
async function api(path, data, method = data ? 'POST' : 'GET') {
  if (role === 'guest' && path === 'whitelist') return [];
  if (role === 'guest' && path === 'incidents') {
    if (data) {
      rows.unshift({...data,id:(rows[0]?.id||0)+1,created_at:new Date().toLocaleString()});
      rows.length=Math.min(rows.length,50);
    }
    return rows;
  }
  if(path==='me') return {role:'guest'};
  throw Error('Faqat demo');
}
function form(id, fn) {
  $(id).onsubmit = async e => {
    e.preventDefault();
    const button = $(id).querySelector('button');
    button.disabled = true;
    try {
      await fn(Object.fromEntries(new FormData($(id))));
      $(id).reset();
    } catch (err) {
      if (id === 'signin') put('login-error', err.message);
      else notify(err.message);
    } finally { button.disabled = false; }
  };
}
const tabs = ['command','map','parent','whitelist'];
function tab(name) {
  for (const key of tabs) {
    show('view-' + key, key === name);
    $('tab-' + key).classList.toggle('tab-active',key === name);
    $('tab-' + key).classList.toggle('tab-idle',key !== name);
  }
  if (name === 'map') renderMap();
  if(name==='command' && source!=='demo') loadContacts(generation);
  if (name === 'whitelist') return contacts();
}
tabs.forEach(key => click('tab-' + key, () => tab(key)));
const line = row => [row.created_at, row.camera, row.level, row.message].join(' · ');
async function refresh() {
  const list = await api('incidents');
  if (list[0]?.id < rows[0]?.id) return;
  rows = list;
  for (const id of ['incident-log','history']) {
    $(id).replaceChildren(...rows.map(row => {
      const li = document.createElement('li');
      li.textContent = line(row);
      return li;
    }));
  }
}
async function record(camera, level, message) {
  await api('incidents',{camera, level, message});
  await refresh();
}
async function contacts() {
  const list = await api('whitelist');
  $('contacts').replaceChildren(...list.map(item => {
    const li = document.createElement('li');
    li.textContent = item.name + ' · ' + item.role;
    if (role === 'admin') {
      const btn = document.createElement('button');
      btn.textContent = words('O‘chirish','Удалить','Delete');
      btn.onclick = async () => {
        if (!confirm(btn.textContent + ' · ' + item.name + '?')) return;
        try { await api('whitelist/' + item.id, undefined, 'DELETE'); await contacts(); }
        catch (err) { notify(err.message); }
      };
      li.append(btn);
    }
    return li;
  }));
}
form('add', async data => { await api('whitelist',data); await contacts(); });
form('ask', async data => put('answer',(await api('ai-assistant',data)).reply));
click('telegram', async () => {
  if (confirm(words('Telegramga haqiqiy test xabari yuborilsinmi?','Отправить тест в Telegram?','Send a real Telegram test message?'))) {
    await api('telegram',{});
    notify('Telegram ✓');
  }
});
function updateTelegram(info) {
  if($('staff-chats') && role==='admin'){
    $('staff-chats').hidden=false;
    put('staff-chats',words('Xodim chatlari','Чаты сотрудников','Staff chats')+' · '+(info.staff_count||0));
  }
  for(const node of document.querySelectorAll('[data-bot-name]'))
    node.textContent=info.bot_name?'@'+info.bot_name:'Child Safety';
  if($('bot-state')) put('bot-state',role==='guest'?'Telegram · DEMO':'Telegram · '+(info.bot_status || 'off'));
  photoEnabled = photoPanelReady && role === 'admin' && !!info.parent_photo;
  displayEvidence();
}
async function init() {
  if (await window.launchLogin === false) notify('Admin kirishi amalga oshmadi. START.bat orqali qayta oching.');
  const info = await api('me');
  role = info.role;
  updateTelegram(info);
  if(role==='admin') setInterval(async()=>{
    try {
      const fresh=await api('me');
      if(fresh.role!==role) return location.reload();
      updateTelegram(fresh);
    } catch { put('bot-state','Telegram · Server bilan aloqa yo‘q'); }
  },5000);
  if (photoPanelReady) $('photo-auto').checked = false;
  else notify('CAM-06 surat paneli topilmadi. Sahifani yangilang.');
  $('ask').parentElement.hidden = role === 'guest';
  $('guest-note').hidden = role !== 'guest';
  if (/^\+?[0-9]{7,15}$/.test(info.contact || '')) {
    const contact = $('call-contact');
    contact.hidden = false;
    contact.href = 'tel:' + info.contact;
    contact.textContent = '☎ ' + info.contact;
    contact.onclick = () => confirm(words('Kontaktga qo‘ng‘iroq qilasizmi?', 'Позвонить контакту?', 'Call contact?') + ' ' + info.contact);
  }
  $('login').close();
  put('account',role + ' · #402');
  $('add').hidden = role !== 'admin';
  $('telegram').hidden = role !== 'admin' || !info.telegram;
  translate();
  if (source === 'demo') paintCity();
  requestAnimationFrame(draw);
  setInterval(() => refresh().catch(e => notify(e.message)), 6000);
  await refresh();
}
click('cancel-login', ()=>$('login').close());
form('signin', async data => { await api('login',data); location.reload(); });
click('logout', async () => {
  if (role === 'guest') {
    put('login-error','');
    return $('login').showModal();
  }
  stopMedia();
  await api('logout',{});
  location.reload();
});
function beep() {
  if (!sound || !audio) return;
  const tone = audio.createOscillator(), gain = audio.createGain();
  gain.gain.value = .06;
  tone.connect(gain).connect(audio.destination);
  tone.frequency.value = 660;
  tone.start();
  tone.stop(audio.currentTime + .25);
}
document.addEventListener('click', () => {
  if (window.AudioContext) {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  }
});
function render() {
  const alert = state >= 2, color = colors[state];
  put('kpi-cam',source === 'demo' ? cameras[state] : source);
  put('kpi-status',source === 'demo' || state === 4 ? labels()[state] : 'AI · ' + $('kpi-cosine').textContent);
  $('kpi-status').style.color = color;
  put('alert-badge', 'DEMO');
  put('alert-body',status() + ' · Ali #402');
  $('alert-body').style.borderColor = color;
  put('parent-message',status());
  put('red-banner-text', status() + ' · ' + words('Real xabar yuborilmadi','Сообщение не отправлено','No notification sent'));
  for (const id of ['status-guard','status-inspector']) put(id,alert ? 'DEMO · !' : '—');
  show('red-banner',alert);
  show('anpr-box',false);
  show('alert-actions',state > 0);
  put('reid-trail', source === 'demo' ? cameras.slice(0,Math.min(3,state+1)).join(' → ') : source);
  put('btn-auto-cycle','Auto 3D · ' + (auto ? 'ON' : 'OFF'));
  put('sound-label',words('Ovoz','Звук','Sound') + (sound ? ' ON' : ' OFF'));
  if(source!=='demo' && state!==4) {
    put('alert-body',liveText||source);
    put('parent-message',liveText||source);
  }
  syncCity();
}
function scenario(n, automatic = false) {
  if (!automatic) auto = false;
  started = Date.now();
  state = n;
  stageCity(n,automatic);
  render();
  if (n >= 2) beep();
  if (!automatic) record(cameras[n], n >= 2 ? 'ALERT_LVL2' : n ? 'WARN_LVL1' : 'INFO',status()).catch(e => notify(e.message));
}
['safe','cowalk','danger','fight'].forEach((key,i) => click('scen-'+key, () => { simulation(); scenario(i); }));
for (const id of ['parent-safe','btn-resolve-banner','btn-mark-safe']) click(id, () => scenario(0));
for (const id of ['parent-sos','btn-sos']) click(id, () => scenario(4));
click('btn-auto-cycle', () => {
  if (source!=='demo' || state>=2) return restartCity();
  auto=!auto;
  lastTick=performance.now();
  render();
});
click('btn-sound-toggle', () => { sound = !sound; render(); beep(); });
setInterval(() => {
  if (!role) return;
  const sec = Math.floor((Date.now()-started)/1000);
  put('cam-timer',sec+'s');
  if (map && !$('view-map').classList.contains('hidden')) updateMap();
},1000);
for (const id of ['btn-open-report','btn-open-report-top']) click(id, () => {
  put('report',[new Date().toLocaleString(),source==='demo'||state===4?status():liveText,source,...rows.slice(0,12).map(line)].join('\n'));
  $('report-modal').showModal();
});
click('print', () => window.print());
click('close', () => $('report-modal').close());
click('btn-voice-sos', () => {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) return notify(words('Brauzer ovozni tanimaydi','Нет поддержки речи','Speech recognition unavailable'));
  if (recognition) return recognition.abort();
  recognition = new Speech();
  recognition.lang = words('uz-UZ','ru-RU','en-US');
  recognition.onresult = e => {
    const said = e.results[0][0].transcript;
    if (/yordam|помо(щ|г)|help|sos/i.test(said)) scenario(4);
    else notify(said);
  };
  recognition.onerror = e => notify('Mic · ' + e.error);
  recognition.onend = () => { recognition = null; translate(); };
  recognition.start();
  put('voice-label','● Mic · Stop');
});
function stopMedia() {
  generation++;
  stream?.getTracks().forEach(track => track.stop());
  stream = null;
  video.pause();
  video.srcObject = null;
  video.removeAttribute('src');
  video.load();
  if (objectURL) URL.revokeObjectURL(objectURL);
  objectURL = null;
}
function selectSource(value) {
  stopMedia();
  source = value;
  auto = false;
  started = Date.now();
  if (state !== 4) state = 0;
  const sim = value === 'demo';
  stageCity(state,false);
  resetAnalysis(sim);
  show('real-video',!sim);
  show('sim-caption',sim);
  canvas.style.position = sim ? 'relative' : 'absolute';
  canvas.style.inset = '0';
  ctx.clearRect(0,0,960,540);
  put('source-status',value);
  put('kpi-cosine','—');
  put('tf-status',sim?'—':'…');
  render();
}
function simulation() { selectSource('demo'); }
function script(url) {
  return new Promise((resolve,reject) => {
    const el = document.createElement('script');
    el.src=url;
    el.onload=resolve;
    el.onerror=reject;
    document.head.append(el);
  });
}
async function model() {
  if (!window.tf) await script('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
  if (!window.cocoSsd) await script('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
  return cocoSsd.load();
}
async function detect(id) {
  try {
    modelPromise ??= model();
    const net = await modelPromise;
    const sent = new Map();
    let previous = -1;
    while (generation === id) {
      const t=video.currentTime;
      if (t<previous) tracker=new MotionTracker();
      if (t!==previous && video.readyState>=2) {
        previous=t;
        const predictions=await net.detect(video);
        if (generation !== id) return;
        const signals=overlay(predictions,t);
        for (const key of signals) {
          const at=Date.now();
          if (at-(sent.get(key)||0)<15000) continue;
          sent.set(key,at);
          if(key!=='crowd') beep();
          record(source,'WARN_LVL1','AI ? '+signalText(key)).catch(e=>notify(e.message));
        }
      }
      await new Promise(done=>setTimeout(done,200));
    }
  } catch (error) {
    console.warn(error);
    modelPromise = null;
    if (id === generation) {
      put('tf-status','AI OFF');
      put('source-status',source+' / AI OFF');
      put('signals',words('AI ishlamadi. Video tahlilsiz.','AI OFF','Video without analysis'));
      if (state!==4) put('alert-body','AI OFF');
    }
  }
}
async function media(file) {
  selectSource(file?'MP4':'Camera');
  const id = generation;
  try {
    if (file) video.src = objectURL = URL.createObjectURL(file);
    else {
      const camera = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing}},audio:false});
      if (id!==generation) return camera.getTracks().forEach(t=>t.stop());
      video.srcObject = stream = camera;
    }
    await video.play();
    if (id===generation) detect(id);
  } catch (err) {
    if (id!==generation) return;
    simulation();
    notify((file?'MP4':'Camera')+' · '+err.message);
  }
}
click('src-sim',()=>restartCity());
click('src-webcam',()=>media());
click('src-flip-cam',()=>{facing=facing==='environment'?'user':'environment';return media();});
$('video-upload').onchange = e => {
  const file = e.target.files[0];
  e.target.value='';
  if (file) media(file);
};
window.addEventListener('pagehide',stopMedia);
const translations = [
  ['Monitoring','Мониторинг','Monitoring'],
  ['Geofence Xarita','Геозона','Geofence map'],
  ['Ota-ona','Родитель','Parent'],
  ["Oq Ro'yxat",'Доверенные лица','Trusted contacts'],
  ['Oq ro‘yxat','Доверенные лица','Trusted contacts'],
  ['Tezkor boshqaruv','Управление','Controls'],
  ['Chiqish','Выход','Log out'],
  ['Kameralar:','Камеры:','Cameras:'],
  ['Maktab:','Школа:','School:'],
  ['ODAM:','ЛЮДИ:','PEOPLE:'],
  ['Sinash:','Проверка:','Try:'],
  ['1) CAM-04 (Yashil) → CAM-05 (Sariq) → CAM-06 (Qizil)','1) CAM-04 → CAM-05 → CAM-06','1) CAM-04 → CAM-05 → CAM-06'],
  ['2) Ovozli SOS','2) Голосовой SOS','2) Voice SOS'],
  ['4) Kamera / MP4','4) Камера / MP4','4) Camera / MP4'],
  ['Bayonnoma (PDF)','Отчёт (PDF)','Report (PDF)'],
  ['📄 Bayonnoma (PDF)','📄 Отчёт (PDF)','📄 Report (PDF)'],
  ['Holatni yopish (Xavfsiz)','Закрыть событие','Resolve'],
  ["Alisher Navoiy ko'chasi · 3D Shahar AI Simulyatsiyasi",'Улица Алишера Навои · Демо','Alisher Navoiy Street · Demo'],
  ['3D Simulyatsiya','3D симуляция','3D simulation'],
  ['MP4 yuklash','Загрузить MP4','Upload MP4'],
  ['Kamera (AI)','Камера (AI)','Camera (AI)'],
  ['Orqa / Old','Сменить камеру','Flip camera'],
  ["demo_scenarios (bosib sinab ko'ring):",'Сценарии','Scenarios'],
  ['✅ Tanishim (Xavfsiz)','✅ Знакомый','✅ Known person'],
  ['🚨 YORDAM! (demo)','🚨 ПОМОЩЬ (демо)','🚨 HELP (demo)'],
  ['Demo xodimlar / avtomobil deteksiyasi','Демо · Сотрудники и авто','Demo · Responders and vehicle'],
  ['Milliy Gvardiya (14-Maktab)','Нацгвардия (школа №14)','National Guard (School 14)'],
  ['Mahalla profilaktika inspektori','Участковый инспектор','Community inspector'],
  ['Demo avto raqami: 01 X 404 QA','Демо · 01 X 404 QA','Demo · 01 X 404 QA'],
  ["Statik namuna · raqam AI orqali o'qilmagan",'Образец без распознавания','Static example without plate recognition'],
  ['QIDIRUV','ДЕМО','DEMO'],
  ["Alisher Navoiy ko'chasi — Geofence & Patrul marshruti",'Геозона и патруль','Geofence and patrol route'],
  ['14-Maktab xavfsiz zonasi (350m radius) va Milliy Gvardiya harakati','Школа №14 · Радиус 350 м','School 14 · Radius 350 m'],
  ['Bola #402','Ребёнок #402','Child #402'],
  ['Xavfsiz','Безопасно','Safe'],
  ['Yuborish','Отправить','Send'],
  ['Qo‘shish','Добавить','Add']
];
const localized = [];
const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
while (walker.nextNode()) {
  const node = walker.currentNode;
  const entry = translations.find(row=>row[0]===node.data.trim());
  if (entry) localized.push([node,entry]);
}
function translate() {
  if (role === 'guest') {
    put('logout',words('Kirish','Войти','Sign in'));
    put('account',words('Mehmon','Гость','Guest'));
    put('guest-note',words('Jurnal vaqtinchalik','Временный журнал','Temporary log'));
  }
  analysisLabels();
  document.documentElement.lang = lang;
  for (const [node,entry] of localized) node.data = words(...entry);
  document.querySelectorAll('[data-lang]').forEach(btn=>btn.style.background = btn.dataset.lang===lang?'#2f81f7':'#102042');
  put('voice-label',words('Ovozli SOS · Yordam','Голосовой SOS · Помощь','Voice SOS · Help'));
  put('mode',words('DEMO · Favqulodda xizmatlarga ulanmagan','ДЕМО · Без связи с экстренными службами','DEMO · No emergency dispatch'));
  if ($('demo-notice')) put('demo-notice',words('Bot va xodimlar simulyatsiyasi','Бот и сотрудники смоделированы','Simulated bot and responders'));
  put('sim-caption','CAM-04 → CAM-05 → CAM-06 · DEMO');
  put('privacy',words('Savol va so‘nggi 10 hodisa darajasi OpenAI ga yuboriladi. Shaxsiy ma’lumot kiritmang.','Вопрос и уровни 10 событий отправляются в OpenAI. Не вводите личные данные.','Your question and last 10 event levels go to OpenAI. Omit personal data.'));
  $('ask').elements.question.placeholder = words('Savol','Вопрос','Question');
  $('add').elements.name.placeholder = words('Ism','Имя','Name');
  $('add').elements.role.placeholder = words('Qarindoshligi','Кем приходится','Relationship');
  ['safe','cowalk','danger','fight'].forEach((key,i)=>put('scen-'+key,(i+1)+'. '+labels()[i]+(i<3?' · '+cameras[i]:'')));
  render();
}
document.querySelectorAll('[data-lang]').forEach(btn=>btn.onclick = () => {
  lang = btn.dataset.lang;
  translate();
  if (!$('view-whitelist').classList.contains('hidden')) contacts().catch(err=>notify(err.message));
});
window.lucide?.createIcons();
document.addEventListener('DOMContentLoaded',()=>init().catch(e => notify(e.message)));

if($('close-guide')) $('close-guide').onclick=()=>$('judge-guide').remove();
