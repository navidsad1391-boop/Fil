import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const VEHICLES = [
  { id:'dena', name:'دنا', type:'car', label:'سدان', glyph:'🚘' },
  { id:'pekan', name:'پیکان جوانان', type:'car', label:'سدان کلاسیک', glyph:'🚘' },
  { id:'blue-nissan', name:'نیسان آبی', type:'utility', label:'وانت', glyph:'🛻' },
  { id:'peugeot-206', name:'پژو ۲۰۶', type:'car', label:'هاچ‌بک', glyph:'🚗' },
  { id:'samand-soren', name:'سمند سورن', type:'car', label:'سدان', glyph:'🚘' },
  { id:'peugeot-405', name:'پژو ۴۰۵', type:'car', label:'سدان', glyph:'🚘' },
  { id:'pride-131', name:'پراید ۱۳۱ هاچ‌بک', type:'car', label:'هاچ‌بک', glyph:'🚗' },
  { id:'cerato', name:'سراتو', type:'car', label:'سدان', glyph:'🚘' },
  { id:'minibus-309', name:'مینی‌بوس ۳۰۹', type:'utility', label:'مینی‌بوس', glyph:'🚐' },
  { id:'peugeot-405-slx', name:'پژو ۴۰۵ SLX', type:'car', label:'سدان', glyph:'🚘' },
  { id:'patrol', name:'پاترول', type:'utility', label:'دو دیفرانسیل', glyph:'🚙' },
  { id:'land-cruiser', name:'لندکروز', type:'utility', label:'دو دیفرانسیل', glyph:'🚙' },
  { id:'dodge-charger', name:'دوج چارجر کلاسیک', type:'car', label:'کلاسیک', glyph:'🚘' },
  { id:'vespa', name:'وسپا کلاسیک', type:'motorcycle', label:'موتور', glyph:'🛵' },
  { id:'cb1300', name:'سی‌بی ۱۳۰۰', type:'motorcycle', label:'موتور', glyph:'🏍️' },
  { id:'tractor', name:'تراکتور', type:'utility', label:'وسیلهٔ کاری', glyph:'🚜' },
  { id:'unidentified', name:'مدل با عنوان پوشیده', type:'car', label:'نیازمند بازبینی تصویر', glyph:'🚘' },
];
const TRIP_STEPS = ['درخواست باز','راننده قبول کرد','راننده در راه است','راننده رسید','مسافر سوار شد','پایان سفر'];
const state = {
  mode: 'rider', pinTarget: 'pickup', pins: { pickup: null, destination: null, driver: null },
  service: 'normal', zoom: 1, panX: 0, panY: 0, dragging: false, dragStart: null,
  fare: 6000, counterFare: 7000, requestPosted: false, counterPending: false,
  vehiclePreference: '', passengerCount: 1, tripVehicleId: null,
  driverOnline: false, tripActive: false, tripStep: 1,
  selectedVehicles: JSON.parse(localStorage.getItem('hammasir.vehicles') || '[]'),
  sessionVehicles: JSON.parse(localStorage.getItem('hammasir.sessionVehicles') || '[]'),
  vehicleProfiles: JSON.parse(localStorage.getItem('hammasir.vehicleProfiles') || '{}'),
  filter: 'all', chat: [],
};
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const mapViewport = $('#mapViewport');
const mapWorld = $('#mapWorld');
let toastTimer;
let viewer = null;
let viewerFrame = 0;
let activeShowModel = 'peugeot206';
let activePaint = '#e9ece8';
let modelLoadToken=0;
const gltfLoader = new GLTFLoader();
const MODEL_ASSETS = {
  peugeot206: { name:'پژو ۲۰۶', credit:'Alvier · CC BY 4.0 · چرخ‌ها از همان مدل', body:'./assets/models/peugeot_206.glb', wheel:'./assets/models/peugeot_206_wheel.glb', length:3.8 },
  vespa: { name:'وسپا ۱۵۰ کلاسیک', credit:'Alex_Z · CC BY 4.0 · مدل مرجع', file:'./assets/models/vespa_150_highpoly.glb', length:2.3 },
  charger: { name:'دوج چارجر', credit:'David Sirera · CC BY 3.0 · مدل مرجع', file:'./assets/models/dodge_charger.glb', length:3.7 },
};

function loadGltf(url) {
  return new Promise((resolve,reject)=>gltfLoader.load(url,gltf=>resolve(gltf.scene),undefined,reject));
}
function disposeObject(root) {
  root?.traverse(obj=>{if(obj.geometry)obj.geometry.dispose();if(obj.material)(Array.isArray(obj.material)?obj.material:[obj.material]).forEach(m=>m.dispose())});
}
function setPaintColor(hex) {
  activePaint=hex;
  if(!viewer?.paintTargets)return;
  viewer.paintTargets.forEach(material=>material.color?.set(hex));
}
function collectPaintTargets(root) {
  const targets=[];
  root.traverse(obj=>{
    if(!obj.isMesh)return;
    const mats=Array.isArray(obj.material)?obj.material:[obj.material];
    mats.forEach(material=>{const name=(material.name||'').toLowerCase();if(name==='body'||name.includes('paint')||name.includes('carpaint'))targets.push(material)});
  });
  return [...new Set(targets)];
}
function normalizeVehicle(root,targetLength) {
  let box=new THREE.Box3().setFromObject(root);const size=box.getSize(new THREE.Vector3());
  const scale=targetLength/Math.max(size.x,size.y,size.z);
  root.scale.setScalar(scale);box=new THREE.Box3().setFromObject(root);
  const center=box.getCenter(new THREE.Vector3());root.position.x-=center.x;root.position.z-=center.z;root.position.y-=box.min.y;
}
function buildPeugeot206(bodyScene,wheelScene) {
  const assembly=new THREE.Group();
  const body=bodyScene;assembly.add(body);
  // The attributed source intentionally separates its wheels; assemble the original tyre/rim at the measured wheel arches.
  const wheelScale=.43;
  for(const x of [-.82,.82])for(const z of [-1.28,1.12]){
    const wheel=wheelScene.clone(true);wheel.scale.setScalar(wheelScale);wheel.position.set(x,.39,z);assembly.add(wheel);
  }
  return assembly;
}
function initShowroomRenderer() {
  if(viewer)return;
  const canvas=$('#vehicleCanvas');if(!canvas)return;
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(32,canvas.clientWidth/canvas.clientHeight,.05,80);camera.position.set(4.2,2.0,5.0);
  const controls=new OrbitControls(camera,canvas);controls.target.set(0,.62,0);controls.enableDamping=true;controls.dampingFactor=.065;controls.autoRotate=true;controls.autoRotateSpeed=.52;controls.minDistance=2.2;controls.maxDistance=9;controls.maxPolarAngle=Math.PI*.48;
  scene.add(new THREE.HemisphereLight(0xd9f3e6,0x17221f,2.0));
  const key=new THREE.DirectionalLight(0xfff1d9,3.2);key.position.set(-3,6,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;scene.add(key);
  const rim=new THREE.DirectionalLight(0x72c8b0,2.4);rim.position.set(4,3,-4);scene.add(rim);
  const fill=new THREE.PointLight(0x9dc7ff,1.2,10);fill.position.set(2,1,4);scene.add(fill);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(2.55,72),new THREE.MeshStandardMaterial({color:0x23322d,roughness:.82,metalness:.18}));floor.rotation.x=-Math.PI/2;floor.position.y=-.025;floor.receiveShadow=true;scene.add(floor);
  const halo=new THREE.Mesh(new THREE.TorusGeometry(2.08,.008,8,120),new THREE.MeshBasicMaterial({color:0x8cbd91,transparent:true,opacity:.4}));halo.rotation.x=Math.PI/2;halo.position.y=.002;scene.add(halo);
  viewer={renderer,scene,camera,controls,model:null,paintTargets:[],resizeObserver:null};
  viewer.resizeObserver=new ResizeObserver(()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()});viewer.resizeObserver.observe(canvas);
  const tick=()=>{viewerFrame=requestAnimationFrame(tick);if(state.mode==='garage'&&!state.tripActive){controls.update();renderer.render(scene,camera)}};tick();
}
async function loadShowModel(id) {
  const asset=MODEL_ASSETS[id];if(!asset)return;
  const loadToken=++modelLoadToken;
  activeShowModel=id;$('#showroomName').textContent=asset.name;$('#showroomCredit').textContent=asset.credit;
  $$('.show-model').forEach(btn=>btn.classList.toggle('active',btn.dataset.showModel===id));
  const loading=$('#modelLoading');loading.className='model-loading';loading.innerHTML='<span class="spinner"></span><b>در حال بارگذاری مدل…</b>';
  try{
    initShowroomRenderer();
    const next=id==='peugeot206'?buildPeugeot206(...await Promise.all([loadGltf(asset.body),loadGltf(asset.wheel)])):await loadGltf(asset.file);
    if(loadToken!==modelLoadToken){disposeObject(next);return}
    normalizeVehicle(next,asset.length);
    next.traverse(obj=>{if(obj.isMesh){obj.castShadow=true;obj.receiveShadow=true;if(obj.material){const mats=Array.isArray(obj.material)?obj.material:[obj.material];mats.forEach(m=>{m.needsUpdate=true})}}});
    const paintTargets=collectPaintTargets(next);paintTargets.forEach(m=>m.color?.set(activePaint));
    if(viewer.model){viewer.scene.remove(viewer.model);disposeObject(viewer.model)}
    viewer.model=next;viewer.paintTargets=paintTargets;viewer.scene.add(next);
    const box=new THREE.Box3().setFromObject(next),size=box.getSize(new THREE.Vector3());viewer.controls.target.set(0,size.y*.43,0);viewer.controls.update();
    loading.classList.add('loaded');
  }catch(error){if(loadToken!==modelLoadToken)return;console.error('3D model load failed',id,error);loading.className='model-loading failed';loading.textContent='مدل بارگذاری نشد؛ اتصال یا فایل مدل را بررسی کن'}
}

function formatNumber(value) { return new Intl.NumberFormat('fa-IR').format(value); }
function showToast(message) {
  const toast = $('#toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}
function serverValue() { return $('#serverInput').value.trim(); }
function setMode(mode) {
  state.mode = mode;
  $$('.mode-tab,.mobile-nav-item').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle('active', active);
    if (tab.hasAttribute('aria-selected')) tab.setAttribute('aria-selected', String(active));
  });
  $('#riderPanel').classList.toggle('hidden', mode !== 'rider' || state.tripActive);
  $('#driverPanel').classList.toggle('hidden', mode !== 'driver' || state.tripActive);
  $('#garagePanel').classList.toggle('hidden', mode !== 'garage' || state.tripActive);
  $('#tripPanel').classList.toggle('hidden', !state.tripActive);
  $('#panelTitle').textContent = state.tripActive ? 'سفر شما' : ({rider:'یک سفر جور کنیم',driver:'پنل راننده',garage:'خودروهای من'}[mode]);
  $('#serverStateText').textContent = (mode === 'driver' ? $('#driverServer').value.trim() : serverValue()) || 'سرور انتخاب نشده';
  updateMapHint();
  if (window.innerWidth <= 760) $('.side-panel').classList.remove('collapsed');
  if(mode==='garage'&&!state.tripActive)loadShowModel(activeShowModel);
}
function updateMapTransform() { mapWorld.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`; }
function updateMapHint() {
  const hint = $('#pinHint');
  const text = state.pinTarget === 'pickup' ? 'روی نقشه بزن تا مبدأ ثبت شود' : state.pinTarget === 'destination' ? 'روی نقشه بزن تا مقصد ثبت شود' : 'روی نقشه بزن تا موقعیت فعلی‌ات ثبت شود';
  hint.querySelector('span:last-child').textContent = text;
  const hasRelevantPin = state.pinTarget === 'driver' ? state.pins.driver : state.pins[state.pinTarget];
  hint.classList.toggle('hidden', Boolean(hasRelevantPin));
}
function syncPinElements() {
  const names = {pickup:'pickupPin', destination:'destinationPin'};
  for (const [key,id] of Object.entries(names)) {
    const el = document.getElementById(id); const point = state.pins[key];
    el.classList.toggle('hidden', !point);
    if (point) { el.style.left = `${point.x*100}%`; el.style.top = `${point.y*100}%`; }
  }
  let driverPin = $('#driverPin');
  if (state.pins.driver) {
    if (!driverPin) {
      driverPin = document.createElement('div'); driverPin.id = 'driverPin'; driverPin.className = 'driver-map-pin';
      driverPin.innerHTML = '<span>ش</span><b>راننده</b>'; mapWorld.append(driverPin);
    }
    driverPin.style.left = `${state.pins.driver.x*100}%`; driverPin.style.top = `${state.pins.driver.y*100}%`;
  } else if (driverPin) driverPin.remove();
  const p=state.pins.pickup,d=state.pins.destination;
  $('#pickupLabel').textContent = p ? `نقطهٔ ${formatNumber(Math.round(p.x*100))}، ${formatNumber(Math.round(p.y*100))}` : 'روی نقشه انتخاب کن';
  $('#destinationLabel').textContent = d ? `نقطهٔ ${formatNumber(Math.round(d.x*100))}، ${formatNumber(Math.round(d.y*100))}` : 'روی نقشه انتخاب کن';
  $('#driverLocationLabel').textContent = state.pins.driver ? 'روی نقشه ثبت شد · دستی' : 'روی نقشه ثبت نشده';
  updateMapHint();
}
function setPinFromPointer(event) {
  const rect = mapWorld.getBoundingClientRect();
  const x = Math.min(0.98, Math.max(0.02, (event.clientX - rect.left) / rect.width));
  const y = Math.min(0.98, Math.max(0.02, (event.clientY - rect.top) / rect.height));
  if (state.pinTarget === 'driver') {
    state.pins.driver={x,y}; $('#driverLocationLabel').textContent='روی نقشه ثبت شد · دستی';
    showToast('موقعیت فعلی بازی به‌صورت دستی ثبت شد');
  } else {
    state.pins[state.pinTarget]={x,y};
    showToast(state.pinTarget==='pickup'?'مبدأ روی نقشه ثبت شد':'مقصد روی نقشه ثبت شد');
    if (state.pinTarget==='pickup') { state.pinTarget='destination'; $('#choosePickup').classList.remove('selected'); $('#chooseDestination').classList.add('selected'); }
    else { $('#chooseDestination').classList.remove('selected'); }
  }
  syncPinElements();
}
function profileFor(id) {
  if (!state.vehicleProfiles[id]) state.vehicleProfiles[id]={capacity:'',services:{normal:true,special:false}};
  return state.vehicleProfiles[id];
}
function persistVehicleSettings() {
  localStorage.setItem('hammasir.vehicles',JSON.stringify(state.selectedVehicles));
  localStorage.setItem('hammasir.sessionVehicles',JSON.stringify(state.sessionVehicles));
  localStorage.setItem('hammasir.vehicleProfiles',JSON.stringify(state.vehicleProfiles));
}
function renderVehicles() {
  const grid=$('#vehicleGrid');
  const visible=VEHICLES.filter(v=>state.filter==='all'||v.type===state.filter);
  grid.innerHTML=visible.map(v=>{
    const chosen=state.selectedVehicles.includes(v.id), profile=profileFor(v.id);
    return `<article class="vehicle-card ${chosen?'selected':''}" data-vehicle-card="${v.id}"><button class="vehicle-select" data-vehicle="${v.id}" aria-pressed="${chosen}"><span class="vehicle-glyph">${v.glyph}</span><strong>${v.name}</strong><small>${v.label}</small><span class="vehicle-check">${chosen?'✓':''}</span></button>${chosen?`<div class="vehicle-settings"><label class="capacity-row"><span>ظرفیت سرنشین*</span><input data-capacity="${v.id}" type="number" min="1" max="20" value="${profile.capacity}" placeholder="؟" aria-label="ظرفیت سرنشین ${v.name}" /></label><div class="service-tags"><button class="service-tag ${profile.services.normal?'active':''}" data-profile-service="normal" data-for="${v.id}">معمولی</button><button class="service-tag ${profile.services.special?'active':''}" data-profile-service="special" data-for="${v.id}">ویژه</button></div></div>`:''}</article>`;
  }).join('');
  grid.querySelectorAll('[data-vehicle]').forEach(card=>card.addEventListener('click',()=>toggleVehicle(card.dataset.vehicle)));
  grid.querySelectorAll('[data-capacity]').forEach(input=>input.addEventListener('input',e=>{profileFor(e.target.dataset.capacity).capacity=e.target.value;persistVehicleSettings()}));
  grid.querySelectorAll('[data-profile-service]').forEach(button=>button.addEventListener('click',e=>{const id=e.currentTarget.dataset.for,kind=e.currentTarget.dataset.profileService;profileFor(id).services[kind]=!profileFor(id).services[kind];persistVehicleSettings();renderVehicles()}));
  grid.querySelectorAll('.vehicle-settings').forEach(el=>el.addEventListener('click',e=>e.stopPropagation()));
  renderDriverCars();
}
function toggleVehicle(id) {
  const wasSelected=state.selectedVehicles.includes(id);
  state.selectedVehicles=wasSelected?state.selectedVehicles.filter(x=>x!==id):[...state.selectedVehicles,id];
  if(!wasSelected) profileFor(id);
  state.sessionVehicles=state.sessionVehicles.filter(x=>state.selectedVehicles.includes(x));
  persistVehicleSettings();renderVehicles();
}
function toggleSessionVehicle(id) {
  state.sessionVehicles=state.sessionVehicles.includes(id)?state.sessionVehicles.filter(x=>x!==id):[...state.sessionVehicles,id];
  persistVehicleSettings();renderDriverCars();
}
function renderDriverCars() {
  const container=$('#driverCarChips');
  const selected=VEHICLES.filter(v=>state.selectedVehicles.includes(v.id));
  container.innerHTML=selected.length?selected.map(v=>`<button class="car-chip ${state.sessionVehicles.includes(v.id)?'active':''}" data-session-car="${v.id}" aria-pressed="${state.sessionVehicles.includes(v.id)}">${v.glyph} ${v.name}</button>`).join(''):'<span class="empty-state">اول خودروها را در گاراژ ثبت کن</span>';
  container.querySelectorAll('[data-session-car]').forEach(btn=>btn.addEventListener('click',()=>toggleSessionVehicle(btn.dataset.sessionCar)));
}
function saveGarage() {
  persistVehicleSettings();
  showToast(`${formatNumber(state.selectedVehicles.length)} وسیله در گاراژ این دستگاه ذخیره شد`);
  renderDriverCars();
}
function renderIncoming() {
  const posted=state.requestPosted;
  $('#requestCount').textContent=posted?'۱':'۰';
  $('#incomingCard').style.opacity=posted?'1':'.52';
  $('#driverPickup').textContent=posted?$('#pickupLabel').textContent:'پس از ثبت درخواست';
  $('#driverDestination').textContent=posted?$('#destinationLabel').textContent:'پس از ثبت درخواست';
  $('#driverService').textContent=state.service==='normal'?'معمولی':'ویژه';
  $('#driverFare').textContent=`${formatNumber(state.counterPending?state.counterFare:state.fare)} سکه`;
}
function startRequest() {
  if(state.counterPending){
    state.fare=state.counterFare;state.counterPending=false;state.requestPosted=false;state.tripActive=true;state.tripStep=1;
    $('#tripFare').innerHTML=`${formatNumber(state.fare)} <small>سکه</small>`;
    $('#tripStatus').textContent=TRIP_STEPS[1];$('#tripPickup').textContent=$('#pickupLabel').textContent;$('#tripDestination').textContent=$('#destinationLabel').textContent;
    renderTripSteps();setMode('rider');showToast('مبلغ جایگزین تأیید و سفر ثبت شد');return;
  }
  if(!serverValue()){showToast('اول نام دقیق سرور را وارد کن');$('#serverInput').focus();return;}
  if(!state.pins.pickup||!state.pins.destination){showToast('مبدأ و مقصد را روی نقشه مشخص کن');return;}
  state.requestPosted=true;$('#requestRide').querySelector('span:first-child').textContent='در انتظار راننده…';
  $('#serverStateText').textContent=serverValue();renderIncoming();showToast('درخواست برای راننده‌های واجدشرایط همین سرور ثبت شد');
}
function acceptRide() {
  if(!state.requestPosted){showToast('در این نمونه ابتدا از بخش مسافر درخواست ثبت کن');return;}
  if(!state.driverOnline){showToast('برای پذیرش، راننده باید آنلاین باشد');return;}
  if(!$('#driverServer').value.trim()||$('#driverServer').value.trim()!==serverValue()){showToast('سرور راننده و درخواست باید یکسان باشد');return;}
  if(!state.sessionVehicles.length){showToast('برای این نوبت، خودروهای در دسترس را انتخاب کن');return;}
  const eligibleVehicles=state.sessionVehicles.filter(id=>{
    const profile=profileFor(id), vehicle=VEHICLES.find(v=>v.id===id);
    return profile.services[state.service] && (!state.vehiclePreference||id===state.vehiclePreference) && Number(profile.capacity)>=state.passengerCount && Number(profile.capacity)>0 && vehicle;
  });
  if(!eligibleVehicles.length){showToast('خودروی انتخابی باید سرویس مجاز و ظرفیت ثبت‌شدهٔ کافی داشته باشد');return;}
  state.tripVehicleId=eligibleVehicles[0];
  $('#tripDriverCar').textContent=`راننده · ${VEHICLES.find(v=>v.id===state.tripVehicleId).name}`;
  state.tripActive=true;state.tripStep=1;$('#tripFare').innerHTML=`${formatNumber(state.counterPending?state.counterFare:state.fare)} <small>سکه</small>`;
  $('#tripStatus').textContent=TRIP_STEPS[state.tripStep];$('#tripPickup').textContent=$('#pickupLabel').textContent;$('#tripDestination').textContent=$('#destinationLabel').textContent;
  renderTripSteps();setMode('driver');showToast('در این نمونه، پذیرش محلی شبیه‌سازی شد');
}
function renderTripSteps() {
  $('#statusStepper').innerHTML=TRIP_STEPS.map((s,i)=>`<button class="status-step ${i<=state.tripStep?'active':''}" data-step="${i}">${s}</button>`).join('');
  $$('#statusStepper [data-step]').forEach(btn=>btn.addEventListener('click',()=>{
    const next=Number(btn.dataset.step);
    if(next>state.tripStep+1){showToast('مراحل سفر باید به‌ترتیب ثبت شوند');return;}
    if(next<state.tripStep){showToast('برگرداندن مرحله در نمونه فعال نیست');return;}
    state.tripStep=next;$('#tripStatus').textContent=TRIP_STEPS[next];renderTripSteps();
    if(next===TRIP_STEPS.length-1){showToast('پایان سفر در نمونه ثبت شد');setTimeout(()=>{state.tripActive=false;state.requestPosted=false;setMode('rider');$('#requestRide').querySelector('span:first-child').textContent='ثبت درخواست';},1200)}
  }));
}
function addMessage(text,mine=true) {
  const item={text,mine};state.chat.push(item);
  const node=document.createElement('div');node.className=`chat-bubble ${mine?'mine':'other'}`;node.textContent=text;
  const time=document.createElement('time');time.textContent='همین حالا';node.append(time);$('#chatMessages').append(node);$('#chatMessages').scrollTop=$('#chatMessages').scrollHeight;
}
function updateModeText(){
  const server=state.mode==='driver'?$('#driverServer').value.trim():serverValue();
  $('#serverStateText').textContent=server||'سرور انتخاب نشده';
}

$$('.mode-tab,.mobile-nav-item').forEach(button=>button.addEventListener('click',()=>setMode(button.dataset.mode)));
$('#vehiclePreference').insertAdjacentHTML('beforeend',VEHICLES.map(v=>`<option value="${v.id}">${v.name}</option>`).join(''));
$('#vehiclePreference').addEventListener('change',e=>{state.vehiclePreference=e.target.value;renderIncoming()});
$('#passengerCount').addEventListener('change',e=>{state.passengerCount=Math.min(8,Math.max(1,Number(e.target.value)||1));e.target.value=state.passengerCount});
$('#passengerUp').addEventListener('click',()=>{$('#passengerCount').value=state.passengerCount=Math.min(8,state.passengerCount+1)});
$('#passengerDown').addEventListener('click',()=>{$('#passengerCount').value=state.passengerCount=Math.max(1,state.passengerCount-1)});
$('#serverInput').addEventListener('input',updateModeText);$('#driverServer').addEventListener('input',updateModeText);
$('#choosePickup').addEventListener('click',()=>{state.pinTarget='pickup';$('#choosePickup').classList.add('selected');$('#chooseDestination').classList.remove('selected');updateMapHint();showToast('مبدأ را روی نقشه لمس کن')});
$('#chooseDestination').addEventListener('click',()=>{state.pinTarget='destination';$('#choosePickup').classList.remove('selected');$('#chooseDestination').classList.add('selected');updateMapHint();showToast('مقصد را روی نقشه لمس کن')});
$('#setDriverLocation').addEventListener('click',()=>{state.pinTarget='driver';updateMapHint();showToast('موقعیت فعلی بازی را روی نقشه لمس کن')});
mapViewport.addEventListener('pointerdown',e=>{if(e.target.closest('.map-controls'))return;state.dragging=true;state.dragStart={x:e.clientX,y:e.clientY,px:state.panX,py:state.panY,moved:false};mapViewport.setPointerCapture(e.pointerId)});
mapViewport.addEventListener('pointermove',e=>{if(!state.dragging||!state.dragStart)return;const dx=e.clientX-state.dragStart.x,dy=e.clientY-state.dragStart.y;if(Math.hypot(dx,dy)>5)state.dragStart.moved=true;if(state.dragStart.moved){state.panX=state.dragStart.px+dx;state.panY=state.dragStart.py+dy;updateMapTransform()}});
mapViewport.addEventListener('pointerup',e=>{if(!state.dragging)return;const moved=state.dragStart?.moved;state.dragging=false;if(!moved&&!e.target.closest('.map-controls'))setPinFromPointer(e);state.dragStart=null});
mapViewport.addEventListener('pointercancel',()=>{state.dragging=false;state.dragStart=null});
$('#zoomIn').addEventListener('click',()=>{state.zoom=Math.min(2.4,state.zoom+.15);updateMapTransform()});$('#zoomOut').addEventListener('click',()=>{state.zoom=Math.max(1,state.zoom-.15);if(state.zoom===1)state.panX=state.panY=0;updateMapTransform()});
$('#resetMap').addEventListener('click',()=>{state.zoom=1;state.panX=state.panY=0;updateMapTransform()});$('#clearPins').addEventListener('click',()=>{state.pins={pickup:null,destination:null,driver:null};syncPinElements();showToast('پین‌های نقشه پاک شدند')});
$$('.service-card').forEach(card=>card.addEventListener('click',()=>{$$('.service-card').forEach(c=>c.classList.toggle('active',c===card));state.service=card.dataset.service;renderIncoming()}));
function changeFare(delta,input=$('#fareInput')){input.value=Math.max(0,Number(input.value||0)+delta);state.fare=Number(input.value);renderIncoming()}
$('#fareUp').addEventListener('click',()=>changeFare(500));$('#fareDown').addEventListener('click',()=>changeFare(-500));$('#fareInput').addEventListener('input',e=>{state.fare=Number(e.target.value||0);renderIncoming()});$('#requestRide').addEventListener('click',startRequest);
$('#driverToggle').addEventListener('click',()=>{state.driverOnline=!state.driverOnline;$('#driverToggle').classList.toggle('on',state.driverOnline);$('#driverStatus').textContent=state.driverOnline?'آنلاین در همین دستگاه':'آفلاین';$('#driverStatus').style.color=state.driverOnline?'var(--mint)':'var(--text)';showToast(state.driverOnline?'نوبت رانندگی محلی فعال شد':'از نوبت رانندگی خارج شد')});
$$('.filter-chip').forEach(btn=>btn.addEventListener('click',()=>{$$('.filter-chip').forEach(b=>b.classList.toggle('active',b===btn));state.filter=btn.dataset.filter;renderVehicles()}));
$$('[data-go="garage"]').forEach(btn=>btn.addEventListener('click',()=>setMode('garage')));$('#saveGarage').addEventListener('click',saveGarage);
$('#acceptRide').addEventListener('click',acceptRide);$('#counterOffer').addEventListener('click',()=>{$('#counterFare').value=String(state.fare+1000);$('#counterModal').classList.remove('hidden')});$('#closeCounter').addEventListener('click',()=>$('#counterModal').classList.add('hidden'));$('#counterModal').addEventListener('click',e=>{if(e.target.id==='counterModal')$('#counterModal').classList.add('hidden')});
$('#counterUp').addEventListener('click',()=>changeFare(500,$('#counterFare')));$('#counterDown').addEventListener('click',()=>changeFare(-500,$('#counterFare')));
$('#sendCounter').addEventListener('click',()=>{state.counterFare=Number($('#counterFare').value||0);if(state.counterFare<=0){showToast('مبلغ باید بیشتر از صفر باشد');return}state.counterPending=true;$('#counterModal').classList.add('hidden');renderIncoming();$('#requestRide').querySelector('span:first-child').textContent=`تأیید پیشنهاد ${formatNumber(state.counterFare)}`;setMode('rider');showToast('پیشنهاد برای تأیید مسافر فرستاده شد')});
$('#chatForm').addEventListener('submit',e=>{e.preventDefault();const input=$('#chatInput');const text=input.value.trim();if(!text)return;addMessage(text);input.value=''});
$$('.quick-replies button').forEach(btn=>btn.addEventListener('click',()=>addMessage(btn.textContent)));
$('#cancelTrip').addEventListener('click',()=>{state.tripActive=false;state.requestPosted=false;state.counterPending=false;$('#requestRide').querySelector('span:first-child').textContent='ثبت درخواست';setMode('rider');showToast('سفر آزمایشی لغو شد؛ در نسخهٔ واقعی دلیل لغو ثبت می‌شود')});
$('#profileButton').addEventListener('click',()=>showToast('پروفایل در نسخهٔ بعدی تکمیل می‌شود'));
$$('.show-model').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.showModel;if(id!==activeShowModel)loadShowModel(id)}));
$$('.swatch').forEach(button=>button.addEventListener('click',()=>{$$('.swatch').forEach(item=>item.classList.toggle('active',item===button));setPaintColor(button.dataset.color)}));
window.addEventListener('resize',updateMapTransform);
window.addEventListener('pagehide',()=>{cancelAnimationFrame(viewerFrame);viewer?.resizeObserver?.disconnect();viewer?.renderer?.dispose()});

renderVehicles();syncPinElements();renderIncoming();updateMapTransform();
