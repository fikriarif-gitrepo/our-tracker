/* Our Daily Tracker – app logic.
   Data: Firebase (see firebase.js) or demo data when config.js isn't filled in / URL has ?demo. */
/* ===================================================================== helpers */
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTHS_L=['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const $=s=>document.querySelector(s);
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const parse=s=>{if(!s)return null;const[y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return iso(d)};
const addMonths=(s,n)=>{const d=parse(s);const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return iso(d)};
const diff=(a,b)=>Math.round((parse(a)-parse(b))/864e5);
const num=v=>{const n=Number(v);return isNaN(n)?0:n};
const rm=v=>'RM '+num(v).toLocaleString('en-MY',{minimumFractionDigits:num(v)%1?2:0,maximumFractionDigits:2});
const nice=s=>{const d=parse(s);return d?d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}):''};
const niceY=s=>{const d=parse(s);return d?d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):''};
const store={get(k){try{return localStorage.getItem('tracker_'+k)}catch(e){return null}},set(k,v){try{localStorage.setItem('tracker_'+k,v)}catch(e){}}};

const ICON={Work:'💼','Off Day':'😴',Vacation:'✈️',Plan:'📌',Appointment:'🩺',Family:'👨‍👩‍👧',
  Food:'🍛',Drinks:'🧋',Groceries:'🛒',Petrol:'⛽','Toll / Parking':'🅿️',Shopping:'🛍️',Entertainment:'🎬',Health:'💊',Gifts:'🎁',
  Utilities:'💡','Car Loan':'🚗','Motorcycle Loan':'🏍️',House:'🏠',Insurance:'🛡️','Internet / Phone':'📶',Subscription:'📺','Groceries (monthly)':'🛒',Savings:'🐷',
  Service:'🔧','Road Tax':'📄',Bills:'💳','Vehicle upkeep':'🚗','Home upkeep':'🏠',Repair:'🛠️',Tyres:'🛞',Battery:'🔋',Replace:'💧',Refill:'🔁',
  Car:'🚗',Motorcycle:'🏍️','Water Filter (Anways)':'💧','Aircond Service':'❄️','Gas Cylinder':'🔥',
  'Rice & Grains':'🍚','Dry Goods':'🥫',Fresh:'🥬',Frozen:'🧊',Snacks:'🍪',Toiletries:'🧴',Cleaning:'🧽','Baby / Kids':'🍼'};
const ic=(k,d='🧾')=>ICON[k]||d;

/* ===================================================================== state */
let D=null, ME=store.get('me')||'', sheetOpen=false, busy=0, lastSync=0, syncErr=false;
const now0=new Date();
const S={tab:(['groceries','lists'].includes(store.get('tab'))?'todo':store.get('tab'))||'home',homeDay:'',barDay:'',attAll:false,moneySeg:'bills',billM:now0.getMonth(),
  sp:{y:now0.getFullYear(),m:now0.getMonth()},spCat:'',spWho:'',cal:{y:now0.getFullYear(),m:now0.getMonth()},
  selDay:'',who:'all',grocSeg:'buy',grocQ:'',listSeg:store.get('listSeg')||'groc',todoF:'open',weekOff:0,taxY:now0.getFullYear()};
const names=()=>D?D.settings.names:['Me','Partner'];
const L=k=>(D&&D.settings.lists[k])||[];
const whoCls=w=>w===names()[0]?'p1':w===names()[1]?'p2':(w==='Both'||w==='Joint')?'both':'';

/* ===================================================================== data layer: Firebase (or demo) */
const isDemo=!!window.TRACKER_DEMO;
const COLS={Commitments:'commitments',Groceries:'groceries',Spending:'spending',Planner:'planner',Vehicles:'vehicles',Home:'home',Todo:'todo',Meals:'meals'};
const NUMK=new Set(['amount','dueDay','stock','min','price','est','actual','extra','amt']);
/* LHDN personal tax reliefs – from the chart provided by the user. Edit in the app: ⚙️ ▸ Tax relief categories & limits */
const TAX_VERSION='lhdn-2';
const TAX_LIST=[
  ['Individual · Self & dependants',9000],
  ['Individual · Spouse / alimony payments',4000],
  ['Individual · Education fees (self)',7000],
  ['Individual · Disabled individual (OKU)',7000],
  ['Individual · Disabled spouse (OKU)',6000],
  ['Individual · First home loan interest (house up to RM500k)',7000],
  ['Insurance · PERKESO (SOCSO / EIS) contributions',350],
  ['Insurance · Life insurance & EPF (KWSP)',7000],
  ['Insurance · PRS & deferred annuity',3000],
  ['Insurance · SSPN (net savings)',8000],
  ['Insurance · Education & medical insurance (self/spouse/child)',4000],
  ['Medical · Medical expenses (self/spouse/child)',10000],
  ['Medical · Parents – medical treatment & special care',8000],
  ['Medical · Basic support equipment for disabled family member',6000],
  ['Lifestyle · Domestic tourism (local attractions, cultural & arts programmes)',1000],
  ['Lifestyle · EV charging & environment (food-waste composter, home CCTV)',2500],
  ['Lifestyle · Books, gadgets, internet bills & upskilling courses',2500],
  ['Lifestyle · Sports activities',1000],
  ['Child · Under 18, unmarried',2000],
  ['Child · 18+ studying full-time (diploma & above)',8000],
  ['Child · 18+ studying full-time',2000],
  ['Child · Disabled child, unmarried',8000],
  ['Child · Childcare / kindergarten / after-school centre fees',3000],
  ['Child · Breastfeeding equipment (women taxpayers)',1000],
  ['Child · Extra for disabled child (unmarried / studying at IPT)',8000]
];
const TAX_OLD={
  'Lifestyle (books, gadgets, internet, courses)':'Lifestyle · Books, gadgets, internet bills & upskilling courses',
  'Lifestyle – sports & gym':'Lifestyle · Sports activities',
  'Medical (self/spouse/child, incl. dental, check-up)':'Medical · Medical expenses (self/spouse/child)',
  'Medical – parents':'Medical · Parents – medical treatment & special care',
  'Education fees (self)':'Individual · Education fees (self)',
  'Childcare / kindergarten fees':'Child · Childcare / kindergarten / after-school centre fees',
  'Breastfeeding equipment':'Child · Breastfeeding equipment (women taxpayers)',
  'Life insurance & EPF':'Insurance · Life insurance & EPF (KWSP)',
  'Education & medical insurance':'Insurance · Education & medical insurance (self/spouse/child)',
  'PRS / deferred annuity':'Insurance · PRS & deferred annuity',
  'SSPN net savings':'Insurance · SSPN (net savings)',
  'SOCSO / EIS':'Insurance · PERKESO (SOCSO / EIS) contributions',
  'EV charging / composting':'Lifestyle · EV charging & environment (food-waste composter, home CCTV)',
  'Disability equipment':'Medical · Basic support equipment for disabled family member'
};
const DEFAULT_SETTINGS=()=>({
  people:[{name:'Fikri',email:''},{name:'Wife',email:''}],
  lists:{commitCat:['Utilities','Car Loan','Motorcycle Loan','House','Insurance','Internet / Phone','Subscription','Groceries (monthly)','Savings','Other'],
    groceryCat:['Rice & Grains','Dry Goods','Fresh','Frozen','Drinks','Snacks','Toiletries','Cleaning','Baby / Kids','Other'],
    spendCat:['Food','Drinks','Groceries','Petrol','Toll / Parking','Shopping','Entertainment','Health','Gifts','Other'],
    payment:['Cash','Debit Card','Credit Card','eWallet','Online Transfer'],plannerType:['Work','Off Day','Vacation','Plan','Appointment','Family'],
    vehicles:['Car','Motorcycle'],vehicleItem:['Service','Insurance','Road Tax','Repair','Tyres','Battery','Other'],
    homeItem:['Water Filter (Anways)','Aircond Service','Gas Cylinder','Other'],priority:['High','Normal','Low'],meal:['Breakfast','Lunch','Dinner'],
    taxRelief:TAX_LIST.map(t=>t[0])},
  taxLimits:Object.fromEntries(TAX_LIST),taxVersion:TAX_VERSION,
  bridgeUrl:'',bridgeKey:''});
let RAW={settings:null}, unsubs=[], loaded=new Set(), USER=null, fromCache=false, _rt=0;

function buildSettings(s){
  const p=s.people&&s.people.length>=2?s.people:DEFAULT_SETTINGS().people, n=p.map(x=>x.name);
  return {names:n,people:p,lists:{...DEFAULT_SETTINGS().lists,...(s.lists||{}),paidBy:[n[0],n[1],'Joint'],who:[n[0],n[1],'Both'],status:['Pending','Done'],months:MONTHS},
    taxLimits:s.taxLimits||{},bridgeUrl:s.bridgeUrl||'',bridgeKey:s.bridgeKey||'',
    notify:s.notify||{},devices:s.devices||{},vapidKey:s.vapidKey||'',
    holStates:Array.isArray(s.holStates)?s.holStates:null,holSchool:s.holSchool!==false};
}
function assemble(){
  const d={today:iso(new Date()),settings:buildSettings(RAW.settings||{})};
  for(const k in COLS) d[k]=RAW[k]||[];
  D=d; if(!S.selDay) S.selDay=D.today;
}
function changed(){
  if(loaded.size<Object.keys(COLS).length+1) return;
  assemble(); lastSync=Date.now(); syncErr=false; migrateTax();
  clearTimeout(_rt);
  _rt=setTimeout(()=>{const a=document.activeElement;if(a&&a.closest&&a.closest('#main')&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'))renderChrome();else render()},40);
}
let taxMigrating=false;
async function migrateTax(){
  if(isDemo||taxMigrating||!RAW.settings||RAW.settings.taxVersion===TAX_VERSION) return;
  taxMigrating=true;
  try{
    const b=FB.F.writeBatch(FB.db);
    for(const k of ['Spending','Commitments']) (RAW[k]||[]).forEach(r=>{if(r.tax&&TAX_OLD[r.tax])b.update(dref(k,r._row),{tax:TAX_OLD[r.tax]})});
    const cur=(RAW.settings.lists&&RAW.settings.lists.taxRelief)||[];
    const custom=cur.filter(x=>!TAX_OLD[x]&&!TAX_LIST.some(t=>t[0]===x));   // keep categories you added yourself
    const lim=Object.fromEntries(TAX_LIST); custom.forEach(c=>lim[c]=((RAW.settings.taxLimits||{})[c])||0);
    b.update(FB.settingsRef(),{'lists.taxRelief':[...TAX_LIST.map(t=>t[0]),...custom],taxLimits:lim,taxVersion:TAX_VERSION});
    await b.commit(); toast('🧾 Tax relief list updated to the LHDN categories');
  }catch(e){console.warn('tax update',e)}finally{taxMigrating=false}
}
function fbErr(e){
  if(e&&e.code==='permission-denied') return showDenied(USER&&USER.email);
  syncErr=true; renderSync(); toast('⚠️ '+(e&&e.message||e));
}
function stopFB(){unsubs.forEach(u=>{try{u()}catch(e){}});unsubs=[];loaded=new Set();RAW={settings:null}}
function startFB(){
  FB.A.onAuthStateChanged(FB.auth,async user=>{
    stopFB(); USER=user;
    if(!user){D=null;showLogin();return}
    document.body.classList.remove('out');
    $('#main').innerHTML=loadingHtml('Opening your tracker…');
    try{
      const ref=FB.settingsRef(), snap=await FB.F.getDoc(ref);
      if(!snap.exists()){const s=DEFAULT_SETTINGS();s.people[0].email=String(user.email).toLowerCase();await FB.F.setDoc(ref,s)}
    }catch(e){
      if(e.code==='permission-denied') return showDenied(user.email);
      if(e.code!=='unavailable') return showFbError(e);   // 'unavailable' = offline: carry on with the phone's cache
    }
    listen();
  });
}
function listen(){
  unsubs.push(FB.F.onSnapshot(FB.settingsRef(),{includeMetadataChanges:true},snap=>{
    fromCache=snap.metadata.fromCache; if(!snap.exists()){renderSync();return}
    RAW.settings=snap.data(); loaded.add('settings'); autoMe(); changed(); renderSync();
  },fbErr));
  const yNow=new Date().getFullYear();
  for(const [k,c] of Object.entries(COLS)){
    let q=FB.col(c);
    if(k==='Spending') q=FB.F.query(q,FB.F.where('date','>=',(yNow-1)+'-01-01'));   // this year + last year keeps reads low
    unsubs.push(FB.F.onSnapshot(q,snap=>{
      RAW[k]=snap.docs.map(d=>{const x=d.data({serverTimestamps:'estimate'});x._row=d.id;
        x._ts=x.createdAt&&x.createdAt.toMillis?x.createdAt.toMillis():0;
        if(k==='Commitments')x.months=(x.paid&&x.paid[String(yNow)])||Array(12).fill(false);
        return x});
      loaded.add(k); changed();
    },fbErr));
  }
}
function autoMe(){
  if(!USER||!RAW.settings) return;
  const p=RAW.settings.people||[], me=p.find(x=>x.email&&x.email.toLowerCase()===String(USER.email).toLowerCase());
  if(me&&ME!==me.name){ME=me.name;store.set('me',ME)}
}

const clean=o=>{const r={};for(const [k,v] of Object.entries(o||{})){if(k[0]==='_'||k==='months')continue;
  r[k]=NUMK.has(k)?(v===''||v==null||isNaN(Number(v))?'':Number(v)):(v===undefined||v===null?'':v)}return r};
const dref=(n,id)=>FB.F.doc(FB.col(COLS[n]),String(id));
const stamp=()=>({updatedAt:FB.ts(),by:FB.email()});
const FBAPI={
  saveRow:(n,row,obj)=>row
    ?FB.F.updateDoc(dref(n,row),{...clean(obj),...stamp()})
    :FB.F.addDoc(FB.col(COLS[n]),{...clean(obj),...(n==='Commitments'?{paid:{}}:{}),createdAt:FB.ts(),...stamp()}),
  saveRows:async(n,objs)=>{for(let i=0;i<objs.length;i+=400){const b=FB.F.writeBatch(FB.db);
    objs.slice(i,i+400).forEach(o=>b.set(FB.F.doc(FB.col(COLS[n])),{...clean(o),...(n==='Commitments'&&!o.paid?{paid:{}}:{}),...(o.paid?{paid:o.paid}:{}),createdAt:FB.ts(),...stamp()}));
    await b.commit()}},
  deleteRow:(n,row)=>FB.F.deleteDoc(dref(n,row)),
  payBill:(row,y,m,pay)=>FB.F.updateDoc(dref('Commitments',row),{['pay.'+ymKey(y,m)]:clean(pay),...stamp()}),
  unpayBill:(row,y,m)=>{const b=(RAW.Commitments||[]).find(x=>x._row===row);const up={['pay.'+ymKey(y,m)]:FB.F.deleteField(),...stamp()};
    if(b&&b.paid&&b.paid[String(y)]){const arr=[...b.paid[String(y)]];arr[m]=false;up['paid.'+y]=arr}
    return FB.F.updateDoc(dref('Commitments',row),up)},
  toggleBill:(row,m,v)=>{const b=(RAW.Commitments||[]).find(x=>x._row===row);const y=String(new Date().getFullYear());
    const arr=[...((b&&b.paid&&b.paid[y])||Array(12).fill(false))];arr[m]=!!v;
    return FB.F.updateDoc(dref('Commitments',row),{['paid.'+y]:arr,...stamp()})},
  markDone:(n,row,actual,nextDue,nextEst,receipt)=>{const src=(RAW[n]||[]).find(x=>x._row===row)||{};const b=FB.F.writeBatch(FB.db);
    const up={status:'Done',doneOn:iso(new Date()),doneBy:ME||'',...stamp()};if(actual!==''&&actual!=null)up.actual=Number(actual);if(receipt)up.receipt=receipt;b.update(dref(n,row),up);
    if(nextDue)b.set(FB.F.doc(FB.col(COLS[n])),{asset:src.asset||'',item:src.item||'',due:nextDue,
      est:nextEst!==''&&nextEst!=null?Number(nextEst):(src.est===''||src.est==null?'':Number(src.est)),actual:'',status:'Pending',
      extra:n==='Home'?(src.extra??''):'',notes:'',receipt:'',doneOn:'',doneBy:'',createdAt:FB.ts(),...stamp()});
    return b.commit()},
  saveList:(k,items)=>k==='taxRelief'
    ?FB.F.updateDoc(FB.settingsRef(),{'lists.taxRelief':items.map(i=>i[0]),taxLimits:Object.fromEntries(items.map(i=>[i[0],Number(i[1])||0]))})
    :FB.F.updateDoc(FB.settingsRef(),{['lists.'+k]:items}),
  saveNames:(a,b,e1,e2)=>{const p=JSON.parse(JSON.stringify((RAW.settings&&RAW.settings.people)||[{},{}]));
    p[0]={name:a,email:String(e1??(p[0]&&p[0].email)??'').trim().toLowerCase()};p[1]={name:b,email:String(e2??(p[1]&&p[1].email)??'').trim().toLowerCase()};
    return FB.F.updateDoc(FB.settingsRef(),{people:p})},
  saveBridge:(url,key)=>FB.F.updateDoc(FB.settingsRef(),{bridgeUrl:url,bridgeKey:key}),
  saveNotify:(name,prefs)=>FB.F.updateDoc(FB.settingsRef(),new FB.F.FieldPath('notify',name),prefs),
  saveDevice:(name,id,dev)=>dev?FB.F.updateDoc(FB.settingsRef(),new FB.F.FieldPath('devices',name,id),dev)
                            :FB.F.updateDoc(FB.settingsRef(),new FB.F.FieldPath('devices',name,id),FB.F.deleteField()),
  saveVapid:(k)=>FB.F.updateDoc(FB.settingsRef(),{vapidKey:k}),
  saveHol:(states,school)=>FB.F.updateDoc(FB.settingsRef(),{holStates:states,holSchool:!!school}),
  claimMe:(name)=>{const p=JSON.parse(JSON.stringify(RAW.settings.people||[]));const i=p.findIndex(x=>x.name===name);
    if(i>=0&&!p[i].email&&USER){p[i].email=String(USER.email).toLowerCase();return FB.F.updateDoc(FB.settingsRef(),{people:p})}return Promise.resolve()},
  // owner = the person uploading (from their Gmail ▸ Names), so it lands in their own Drive sub-folder
  uploadReceipt:async(name,mime,b64)=>{const r=await bridge({action:'upload',name,mime,data:b64,by:FB.email(),owner:ME||FB.email()});return r.url},
  importSheet:async(data)=>importData(data)
};
async function bridge(body,url,key){
  const s=(D&&D.settings)||{}; url=url||s.bridgeUrl; key=key||s.bridgeKey;
  if(!url||!key) throw new Error('Set up receipts first: ⚙️ ▸ Receipts & import');
  let res; try{res=await fetch(url,{method:'POST',body:JSON.stringify({...body,key})})}catch(e){throw new Error('Could not reach the bridge – check the URL and your connection')}
  let j; try{j=await res.json()}catch(e){throw new Error('The bridge did not answer correctly – check the URL ends with /exec')}
  if(!j.ok) throw new Error(j.error||'Bridge error'); return j;
}

function call(fn,...args){
  if(!isDemo) return Promise.resolve().then(()=>FBAPI[fn](...args));
  return new Promise((res,rej)=>setTimeout(()=>{try{res(MOCK[fn](...args))}catch(e){rej(e)}},250));
}
async function refresh(silent){
  if(!isDemo) return;          // Firebase pushes changes live; nothing to poll
  if(busy) return;
  try{
    const d=await call('getData'); if(busy) return;
    D=d; D.today=iso(new Date()); lastSync=Date.now(); syncErr=false;
    if(!S.selDay) S.selDay=D.today;
    if(!silent||!isTyping()) render(); else renderChrome();
  }catch(e){syncErr=true;renderSync();if(!silent)toast('⚠️ '+(e.message||e))}
}
function write(fn,args,optimistic,okMsg){
  if(optimistic&&D){try{optimistic()}catch(e){} render();}
  busy++; renderSync();
  if(isDemo) return call(fn,...args).then(d=>{D=d;D.today=iso(new Date());lastSync=Date.now();if(okMsg)toast(okMsg)})
    .catch(e=>toast('⚠️ '+(e.message||e))).finally(()=>{busy--;render()});
  if(okMsg) toast(okMsg);   // Firebase shows the change instantly and syncs in the background (also offline)
  return call(fn,...args)
    .catch(e=>{toast('⚠️ '+(e&&e.code==='permission-denied'?'No permission – is this Google account allowed in the Firestore rules?':(e&&e.message||e)))})
    .finally(()=>{busy--;renderSync()});
}
const isTyping=()=>{const a=document.activeElement;return a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')};
if(isDemo){setInterval(()=>{if(!document.hidden&&!sheetOpen)refresh(true)},20000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!sheetOpen)refresh(true)})}
setInterval(renderSync,5000);
window.addEventListener('online',renderSync);window.addEventListener('offline',renderSync);

/* ---------- screens shown before data loads ---------- */
const loadingHtml=t=>`<div class="loading"><div><div class="spin"></div>${h(t)}</div></div>`;
const inAppBrowser=()=>/FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Telegram|MicroMessenger|; wv\)/i.test(navigator.userAgent||'');
function showLogin(){
  document.body.classList.add('out'); if(sheetOpen) closeSheet();
  $('#main').innerHTML=`<div class="login"><div class="card"><div style="font-size:48px">🏡</div>
    <div style="font-size:21px;font-weight:800;letter-spacing:-.3px;margin:6px 0 4px">Our Daily Tracker</div>
    <p class="hint" style="font-size:14px;margin:0 0 20px">Sign in with the Google account that was added to the tracker.</p>
    ${inAppBrowser()?`<div class="demo" style="text-align:left;margin-bottom:14px">⚠️ You're in an app's built-in browser (e.g. WhatsApp). Google sign-in doesn't work here. Long-press the link ▸ <b>Open in Safari</b> (iPhone) or <b>Open in Chrome</b> (Android).</div>`:''}
    <button class="gbtn" data-act="login"><span class="g">G</span> Sign in with Google</button>
    <p class="hint" style="margin-top:18px">🔒 Only the two of you can open this data.</p></div></div>`;
  renderChrome();
}
function showDenied(email){
  stopFB(); document.body.classList.add('out'); if(sheetOpen) closeSheet();
  $('#main').innerHTML=`<div class="login"><div class="card"><div style="font-size:44px">🔒</div>
    <div style="font-size:19px;font-weight:800;margin:6px 0">This account isn't allowed</div>
    <p class="hint" style="font-size:14px">You're signed in as <b>${h(email||'')}</b>. Only the two Gmail addresses in the Firestore rules can open the tracker.</p>
    <button class="btn" style="margin-top:12px" data-act="logout">Sign in with another account</button></div></div>`;
  renderChrome();
}
function showFbError(e){
  document.body.classList.add('out');
  $('#main').innerHTML=`<div class="login"><div class="card"><div style="font-size:44px">⚠️</div><div style="font-size:18px;font-weight:800;margin:6px 0">Couldn't connect to Firebase</div>
    <p class="hint" style="font-size:13px;word-break:break-word">${h(e&&(e.message||e.code)||e)}</p><p class="hint">Check config.js – it should contain your Firebase settings (see docs/).</p>
    <button class="btn" style="margin-top:12px" onclick="location.reload()">Try again</button></div></div>`;
}

/* ---------- import from the old Google Sheet ---------- */
async function importData(x){
  const y=String(x.year||new Date().getFullYear()), map={Commitments:1,Groceries:1,Spending:1,Planner:1,Vehicles:1,Home:1,Todo:1,Meals:1};
  let n=0;
  for(const k of Object.keys(map)){
    const rows=(x[k]||[]).map(r=>{const o={...r};if(k==='Commitments'){o.paid={[y]:(r.months||[]).slice(0,12).map(v=>v===true)};delete o.months}
      Object.keys(o).forEach(f=>{if(o[f]===null||o[f]===undefined)o[f]=''});return o});
    if(rows.length){await FBAPI.saveRows(k,rows);n+=rows.length}
  }
  const up={};
  if(x.names&&x.names.length>=2){const p=JSON.parse(JSON.stringify(RAW.settings.people||[{},{}]));p[0].name=x.names[0]||p[0].name;p[1].name=x.names[1]||p[1].name;up.people=p}
  if(x.lists){['commitCat','groceryCat','spendCat','payment','plannerType','vehicles','vehicleItem','homeItem','priority','meal','taxRelief']
    .forEach(k=>{if(x.lists[k]&&x.lists[k].length)up['lists.'+k]=x.lists[k]})}
  if(x.taxLimits&&Object.keys(x.taxLimits).length)up.taxLimits=x.taxLimits;
  if(Object.keys(up).length) await FB.F.updateDoc(FB.settingsRef(),up);
  return n;
}

/* ---------- export to Excel ---------- */
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Could not load '+src));document.head.appendChild(s)})}
async function exportExcel(){
  if(!window.XLSX) await loadScript('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js');
  const wb=XLSX.utils.book_new(), y=String(tYear());
  const strip=r=>{const o={};for(const [k,v] of Object.entries(r)){if(k[0]==='_'||['createdAt','updatedAt','paid','months','pay'].includes(k))continue;o[k]=v}return o};
  for(const k of Object.keys(COLS)){
    if((k==='Groceries'||k==='Meals')&&!(D[k]||[]).length) continue;
    let rows=(D[k]||[]).map(r=>{const o=strip(r);if(k==='Commitments'){MONTHS.forEach((m,i)=>o[m+' '+y]=billPaid(r,+y,i)?billAmt(r,+y,i):(billDue(r,+y,i)?'unpaid':''))}return o});
    if(!rows.length) rows=[{note:'No entries'}];
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),k);
  }
  XLSX.writeFile(wb,`Our_Tracker_${D.today}.xlsx`);
}

/* ===================================================================== chrome */
const TABS=[
 ['home','Home','<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
 ['calendar','Calendar','<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
 ['money','Money','<rect x="2.5" y="6" width="19" height="14" rx="3"/><path d="M2.5 10.5h19M16 15h2"/>'],
 ['todo','To-do','<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/>'],
 ['due','Due dates','<path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3 17.7 6.3 21l6.3-6.3a4 4 0 0 0 5.1-5.4l-2.6 2.6-2.5-.5-.5-2.5z"/>']];
function renderChrome(){
  $('#tabs').innerHTML=TABS.map(([k,l,p])=>`<button class="${S.tab===k?'on':''}" data-act="tab" data-tab="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg>${l}</button>`).join('');
  const mb=$('#mebtn'); mb.textContent=ME?ME[0].toUpperCase():'?'; mb.className='me '+whoCls(ME);
  if(D) $('#subtitle').textContent=names().join(' & ');
  $('#demo').innerHTML=isDemo?'<div class="demo">👀 Demo preview with sample data. Changes are not saved. Fill in config.js with your Firebase settings to use your real data.</div>':'';
  renderSync();
}
function renderSync(){
  const el=$('#sync'); if(!el) return;
  const off=!isDemo&&!!D&&(!navigator.onLine||fromCache);
  el.className='sync'+(off||syncErr?' err':busy?' saving':'');
  let t='Connecting';
  if(off)t='Offline · saved on phone'; else if(busy)t='Saving…'; else if(syncErr)t='Connection problem';
  else if(!isDemo&&D)t='Live'; else if(lastSync){const s=Math.round((Date.now()-lastSync)/1000);t=s<10?'Live · just now':s<60?`Live · ${s}s ago`:`Live · ${Math.round(s/60)}m ago`}
  $('#synctxt').textContent=t;
}
function render(){
  renderChrome();
  if(!D) return;
  if(!ME){openWho();}
  const v={home:vHome,calendar:vCalendar,money:vMoney,todo:vTodoTab,lists:vTodoTab,due:vDue}[S.tab]||vHome;
  $('#main').innerHTML=v();
}

/* ===================================================================== derived data */
const plansOn=(day,who)=>D.Planner.filter(p=>p.start&&p.start<=day&&(p.end||p.start)>=day&&(!who||who==='all'||p.who===who||p.who==='Both'))
  .sort((a,b)=>(a.type||'').localeCompare(b.type||''));
const dueItems=()=>[...D.Vehicles.map(r=>({...r,_type:'Vehicles'})),...D.Home.map(r=>({...r,_type:'Home'}))];
const pendingDue=()=>dueItems().filter(r=>r.status!=='Done'&&r.due).sort((a,b)=>a.due.localeCompare(b.due));
const daysChip=d=>{const n=diff(d,D.today);if(n<0)return`<span class="chip bad">${-n}d overdue</span>`;if(n===0)return'<span class="chip bad">Today</span>';if(n<=30)return`<span class="chip warn">in ${n}d</span>`;return`<span class="chip ok">in ${n}d</span>`};
const toBuy=()=>D.Groceries.filter(g=>num(g.stock)<=num(g.min));
const ym=(y,m)=>y+'-'+pad(m+1);
const spendIn=(y,m)=>D.Spending.filter(s=>String(s.date).startsWith(ym(y,m)));
const tYear=()=>parse(D.today).getFullYear(), tMonth=()=>parse(D.today).getMonth();

/* ---------- Malaysian public & school holidays (data in holidays.js) ---------- */
const HOL_DEF=['Pulau Pinang','Perlis'];
const holStates=()=>(D&&Array.isArray(D.settings.holStates))?D.settings.holStates:HOL_DEF;
const holSchool=()=>!(D&&D.settings.holSchool===false);
let _hol={key:'',map:{}};
function holMap(){
  const H=window.MY_HOLIDAYS; if(!H) return {};
  const st=holStates(), key=st.join('|')+'#'+holSchool(); if(_hol.key===key) return _hol.map;
  const map={}, add=(d,kind,name,states)=>{const on=states.filter(x=>st.includes(x));if(!on.length)return;
    const e=(map[d]=map[d]||{pub:[],sch:[]}), f=e[kind].find(x=>x.name===name);
    if(f) on.forEach(x=>{if(!f.states.includes(x))f.states.push(x)}); else e[kind].push({name,states:[...on]})};
  H.PUBLIC.forEach(([d,n,s])=>add(d,'pub',n,s));
  if(holSchool()) H.SCHOOL.forEach(([a,b,n,s])=>{for(let d=a;d<=b;d=addDays(d,1))add(d,'sch',n,s)});
  _hol={key,map}; return map;
}
const holOn=d=>holMap()[d]||{pub:[],sch:[]};
const holWhere=x=>{const st=holStates();return st.length>1&&x.states.length<st.length?x.states.join(', '):''};
const holLabel=x=>{const w=holWhere(x);return x.name+(w?' ('+w+')':'')};

/* ---------- bills paid and finished car/home items also count as spending ---------- */
function billSpendDate(b,y,m){const dim=new Date(y,m+1,0).getDate();return ymKey(y,m)+'-'+pad(Math.min(Math.max(1,num(b.dueDay)||1),dim))}
function extraSpend(){
  const out=[];
  D.Commitments.forEach(b=>{
    const keys=new Set(Object.keys(b.pay||{}).filter(k=>b.pay[k]&&/^\d{4}-\d{2}$/.test(k)));
    Object.entries(b.paid||{}).forEach(([yy,arr])=>Object.entries(arr||{}).forEach(([mi,v])=>{if(v)keys.add(ymKey(+yy,+mi))}));
    if(!b.paid&&!b.pay&&Array.isArray(b.months)) b.months.forEach((v,mi)=>{if(v)keys.add(ymKey(tYear(),mi))});
    keys.forEach(k=>{const y=+k.slice(0,4),m=+k.slice(5,7)-1,p=billPay(b,y,m);if(!p)return;const amt=billAmt(b,y,m);if(!amt)return;
      out.push({_src:'bill',_row:b._row,_y:y,_m:m,date:p.on||billSpendDate(b,y,m),amount:amt,category:b.category||'Bills',
        desc:b.item+(billFreq(b)==='Monthly'?'':' · '+MONTHS[m]),paidBy:p.by||b.paidBy||'',receipt:p.receipt||''})});
  });
  dueItems().filter(r=>r.status==='Done').forEach(r=>{
    const amt=r.actual!==''&&r.actual!=null?num(r.actual):num(r.est), date=r.doneOn||r.due; if(!amt||!date) return;
    out.push({_src:'due',_type:r._type,_row:r._row,date,amount:amt,category:r._type==='Home'?'Home upkeep':'Vehicle upkeep',
      desc:`${r.asset} · ${r.item}`,paidBy:r.doneBy||'',receipt:r.receipt||''})});
  return out;
}
const allSpend=()=>[...D.Spending,...extraSpend()];
const spendAll=(y,m)=>{const p=ym(y,m);return allSpend().filter(s=>String(s.date).startsWith(p))};

/* ===================================================================== views */
function vHome(){
  const t=D.today, hr=new Date().getHours(), n=names();
  const greet=hr<12?'Good morning':hr<18?'Good afternoon':'Good evening';
  const m=tMonth(), y=tYear();
  const bills=billsDue(y,m), bTotal=bills.reduce((a,b)=>a+billAmt(b,y,m),0);
  const bPaid=bills.filter(b=>billPaid(b,y,m)).reduce((a,b)=>a+billAmt(b,y,m),0);
  const pct=bTotal?Math.round(bPaid/bTotal*100):(bills.length?0:100);
  const spT=spendAll(y,m).reduce((a,s)=>a+num(s.amount),0);
  const pm=m?m-1:11, py=m?y:y-1, spPrev=spendAll(py,pm).reduce((a,s)=>a+num(s.amount),0);
  // week strip
  const ws=(()=>{const d=parse(t);d.setDate(d.getDate()-((d.getDay()+6)%7));return iso(d)})();
  const sel=S.homeDay||t, days=[...Array(7)].map((_,i)=>addDays(ws,i));
  const strip=days.map(d=>{const a=plansOn(d,n[0]).length,b=plansOn(d,n[1]).length,dw=DOW[(parse(d).getDay()+6)%7],ho=holOn(d);
    return `<button class="wd ${d===sel?'on':''} ${d===t?'today':''} ${ho.pub.length?'hol':''} ${ho.sch.length?'sch':''}" data-act="hday" data-d="${d}" aria-label="${nice(d)}${ho.pub.length?' – '+h(ho.pub[0].name):''}"><span class="dw">${dw[0]}</span><b>${parse(d).getDate()}</b><span class="dots">${a?'<i class="p1"></i>':''}${b?'<i class="p2"></i>':''}</span></button>`}).join('');
  const dayList=nm=>{const p=plansOn(sel,nm);return p.length?p.map(e=>`<div class="pl" data-act="edit" data-type="Planner" data-row="${e._row}">${ic(e.type,'📌')} ${h(e.title)}</div>`).join(''):'<div class="pl free">Free</div>'};
  // needs attention
  const items=[], dom=parse(t).getDate();
  bills.filter(b=>!billPaid(b,y,m)).forEach(b=>{const dd=num(b.dueDay)?num(b.dueDay)-dom:99;
    items.push({k:dd,ic:ic(b.category,'💳'),t:b.item,s:dd===99?'Bill · due this month':dd<0?`Bill · ${-dd}d late`:dd===0?'Bill · due today':`Bill · due in ${dd}d`,tone:dd<0?'bad':dd<=5?'warn':'',amt:rm(billAmt(b,y,m)),act:`data-act="bill" data-row="${b._row}" data-m="${m}" data-y="${y}"`,btn:'Pay',cls:''})});
  openTodos().filter(x=>x.due&&diff(x.due,t)<=3).forEach(x=>{const dd=diff(x.due,t);
    items.push({k:dd,ic:x.priority==='High'?'❗':'✅',t:x.task,s:`To-do${x.who?' · '+x.who:''} · ${dd<0?-dd+'d late':dd===0?'today':'in '+dd+'d'}`,tone:dd<0?'bad':'warn',amt:'',act:`data-act="todo" data-row="${x._row}"`,btn:'Done',cls:'ok'})});
  pendingDue().filter(r=>diff(r.due,t)<=30).forEach(r=>{const dd=diff(r.due,t);
    items.push({k:dd,ic:ic(r.item,ic(r.asset,'🔧')),t:`${r.asset} · ${r.item}`,s:dd<0?`${-dd}d overdue`:dd===0?'Due today':`Due in ${dd}d`,tone:dd<0?'bad':dd<=7?'warn':'',amt:r.est?'≈ '+rm(r.est):'',act:`data-act="done" data-type="${r._type}" data-row="${r._row}"`,btn:'Done',cls:'ok'})});
  items.sort((a,b)=>a.k-b.k);
  const shown=S.attAll?items:items.slice(0,5);
  // last 7 days spending
  const AS=allSpend(), last7=[...Array(7)].map((_,i)=>{const d=addDays(t,i-6);return{d,v:AS.filter(s=>s.date===d).reduce((a,s)=>a+num(s.amount),0)}});
  const mx=Math.max(1,...last7.map(x=>x.v)), bsel=S.barDay?last7.find(x=>x.d===S.barDay):null, w7=last7.reduce((a,x)=>a+x.v,0);
  const C=2*Math.PI*34;
  return `
  <div class="hhead"><div class="hdate">${parse(t).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</div>
    <div class="hgreet">${greet}${ME?', '+h(ME):''}</div></div>
  <div class="qrow"><button data-act="add" data-type="Spending">🍔 Spending</button><button data-act="add" data-type="Todo">✅ To-do</button><button data-act="add" data-type="Planner">📌 Plan</button><button data-act="chooser">＋ More</button></div>

  <div class="card weekcard">
    <div class="week7">${strip}</div>
    <div class="dphead">${sel===t?'Today':nice(sel)}${(()=>{const ho=holOn(sel);return ho.pub.map(x=>` · <span class="red">🇲🇾 ${h(holLabel(x))}</span>`).join('')+(ho.sch.length&&!ho.pub.length?' · 🎒 School holiday':'')})()}</div>
    <div class="daypanel"><div class="dp p1"><div class="dpn">${h(n[0])}</div>${dayList(n[0])}</div><div class="dp p2"><div class="dpn">${h(n[1])}</div>${dayList(n[1])}</div></div>
    <button class="linkbtn" data-act="addplan" data-d="${sel}">+ Add plan</button>
  </div>

  <div class="grid2" style="margin-top:12px">
    <div class="card tap" data-act="go" data-tab="money" data-seg="bills">
      <div class="ringwrap"><svg viewBox="0 0 80 80" class="ring"><circle cx="40" cy="40" r="34" class="trk"/><circle cx="40" cy="40" r="34" class="val" style="stroke-dasharray:${(C*pct/100).toFixed(1)} ${C.toFixed(1)}"/></svg>
        <div class="ringtxt"><b>${pct}%</b><span>paid</span></div></div>
      <div class="klbl">Bills · ${MONTHS[m]}</div><div class="kval">${rm(bPaid)}<small> / ${rm(bTotal)}</small></div>
    </div>
    <div class="card tap" data-act="go" data-tab="money" data-seg="spend">
      <div class="klbl">Spent · ${MONTHS[m]}</div><div class="kval big">${rm(spT)}</div>
      <div class="trend ${spT>spPrev?'up':'down'}">${spPrev?`${spT>spPrev?'▲':'▼'} ${Math.abs(Math.round((spT-spPrev)/spPrev*100))}% vs ${MONTHS[pm]}`:'&nbsp;'}</div>
      <div class="bars">${last7.map(x=>`<button class="bcol ${bsel&&bsel.d===x.d?'on':''} ${x.d===t?'today':''}" data-act="bar" data-d="${x.d}" aria-label="${nice(x.d)} ${rm(x.v)}"><i style="height:${Math.max(6,Math.round(x.v/mx*100))}%"></i><span>${DOW[(parse(x.d).getDay()+6)%7][0]}</span></button>`).join('')}</div>
      <div class="bartxt">${bsel?`${nice(bsel.d)} · <b>${rm(bsel.v)}</b>`:`Last 7 days · <b>${rm(w7)}</b>`}</div>
    </div>
  </div>

  <h2>Needs attention ${items.length?`<span class="cnt">${items.length}</span>`:''}</h2>
  ${items.length?`<div class="list">${shown.map(i=>`<div class="row"><div class="emo">${i.ic}</div>
      <div class="main"><div class="t">${h(i.t)}</div><div class="m"><span class="${i.tone==='bad'?'red':i.tone==='warn'?'amber':''}">${h(i.s)}</span>${i.amt?' · '+i.amt:''}</div></div>
      <button class="btn sm ${i.cls}" ${i.act}>${i.btn}</button></div>`).join('')}</div>
    ${items.length>5?`<button class="linkbtn" data-act="attall">${S.attAll?'Show less':'Show all '+items.length}</button>`:''}`
  :`<div class="card allclear"><span>✨</span><div><b>All clear</b><div class="hint" style="margin:2px 0 0">No bills, tasks or renewals need you right now.</div></div></div>`}
  `;
}
function vCalendar(){
  const {y,m}=S.cal, first=new Date(y,m,1), start=new Date(y,m,1-((first.getDay()+6)%7));
  const sel=S.selDay||D.today, who=S.who, n=names();
  const due=pendingDue(), bills=D.Commitments;
  let cells='';
  for(let i=0;i<42;i++){
    const d=new Date(start);d.setDate(start.getDate()+i);const s=iso(d);
    if(i===35&&d.getMonth()!==m)break;
    const ev=plansOn(s,who), ho=holOn(s), lim=ho.pub.length?2:3, dd=due.filter(r=>r.due===s), bd=d.getMonth()===m?bills.filter(b=>num(b.dueDay)===d.getDate()&&billDue(b,y,m)&&!billPaid(b,y,m)):[];
    cells+=`<div class="day ${d.getMonth()!==m?'out':''} ${s===sel?'sel':''} ${s===D.today?'today':''} ${ho.pub.length?'hol':''} ${ho.sch.length?'sch':''}" data-act="day" data-d="${s}">
      <div class="n"><span>${d.getDate()}</span><span class="mk">${dd.length?'🔧':''}${bd.length?'💳':''}</span></div>
      ${ho.pub.length?`<span class="ev hol">${h(ho.pub[0].name)}</span>`:''}${ev.slice(0,lim).map(e=>`<span class="ev ${whoCls(e.who)}">${h(e.title)}</span>`).join('')}${ev.length>lim?`<span class="more">+${ev.length-lim} more</span>`:''}</div>`;
  }
  const dayEv=plansOn(sel,who), dayDue=due.filter(r=>r.due===sel), selD=parse(sel);
  const dayBills=bills.filter(b=>num(b.dueDay)===selD.getDate()&&billDue(b,selD.getFullYear(),selD.getMonth()));
  const dayHol=holOn(sel), holRows=[...dayHol.pub.map(x=>['🇲🇾',x,'Public holiday']),...dayHol.sch.map(x=>['🎒',x,'School holiday'])]
    .map(([e,x,k])=>`<div class="row"><div class="emo">${e}</div><div class="main"><div class="t">${h(x.name)}</div><div class="m">${k}${holWhere(x)?' · '+h(holWhere(x)):''}</div></div></div>`).join('');
  const H=window.MY_HOLIDAYS, noHol=H&&!H.YEARS.includes(y);
  return `
  <div class="monthnav"><button class="nav" data-act="cal" data-d="-1">‹</button><b>${MONTHS_L[m]} ${y}</b><button class="nav" data-act="cal" data-d="1">›</button></div>
  <div class="scroller">
    <button class="pill ${who==='all'?'on':''}" data-act="who" data-w="all">Everyone</button>
    <button class="pill p1 ${who===n[0]?'on':''}" data-act="who" data-w="${h(n[0])}">${h(n[0])}</button>
    <button class="pill p2 ${who===n[1]?'on':''}" data-act="who" data-w="${h(n[1])}">${h(n[1])}</button>
    <button class="pill" data-act="caltoday">Today</button>
  </div>
  <div class="cal">${DOW.map(d=>`<div class="dow">${d}</div>`).join('')}${cells}</div>
  <div class="legend" style="margin:10px 4px 0"><span><i class="sw" style="background:var(--p1)"></i>${h(n[0])}</span><span><i class="sw" style="background:var(--p2)"></i>${h(n[1])}</span><span><i class="sw" style="background:var(--both)"></i>Both</span><span>🔧 due item</span><span>💳 bill due</span><span><i class="sw" style="background:#F6C9C9"></i>Public holiday</span>${holSchool()?'<span><i class="sw" style="background:#FBE6B0"></i>School holiday</span>':''}</div>
  <div class="hint" style="margin:6px 4px 0">${noHol?`Holiday dates for ${y} aren’t in the app yet.`:`Holidays for ${h(holStates().join(' & ')||'no state')} · change in ⚙️ Settings ▸ Holidays`}</div>
  <h2>${nice(sel)} <button data-act="add" data-type="Planner">+ Add plan</button></h2>
  ${dayEv.length||dayDue.length||dayBills.length||holRows?`<div class="list">
    ${holRows}${dayEv.map(e=>`<div class="row"><div class="emo">${ic(e.type,'📌')}</div><div class="main" data-act="edit" data-type="Planner" data-row="${e._row}">
      <div class="t">${h(e.title)}</div><div class="m">${h(e.type||'')}${e.end&&e.end!==e.start?` · ${nice(e.start)} → ${nice(e.end)}`:''}${e.notes?' · '+h(e.notes):''}</div></div><span class="chip ${whoCls(e.who)}">${h(e.who)}</span></div>`).join('')}
    ${dayDue.map(dueRow).join('')}
    ${dayBills.map(b=>billRow(b,selD.getMonth(),selD.getFullYear())).join('')}
  </div>`:`<div class="card empty"><span>🌤️</span>Nothing on this day.<br><button class="btn" style="margin-top:10px" data-act="add" data-type="Planner">Add a plan</button></div>`}`;
}

/* ---------- recurring bills ---------- */
const ymKey=(y,m)=>y+'-'+pad(m+1);
const billFreq=b=>b.freq||'Monthly';
const dueMonthIdx=b=>{const i=MONTHS.indexOf(b.dueMonth);return i<0?0:i};
function billDue(b,y,m){
  const k=ymKey(y,m);
  if(b.from&&k<b.from) return false;
  if(b.end&&k>b.end) return false;
  const f=billFreq(b);
  if(f==='Yearly') return m===dueMonthIdx(b);
  if(f==='Quarterly') return ((m-dueMonthIdx(b))%3+3)%3===0;
  return true;
}
function billPay(b,y,m){
  const p=b.pay&&b.pay[ymKey(y,m)]; if(p) return p;
  if(b.paid&&b.paid[String(y)]&&b.paid[String(y)][m]) return {amt:num(b.amount),legacy:1};
  if(y===tYear()&&!b.paid&&b.months&&b.months[m]&&!b.pay) return {amt:num(b.amount),legacy:1};
  return null;
}
const billPaid=(b,y,m)=>!!billPay(b,y,m);
const billAmt=(b,y,m)=>{const p=billPay(b,y,m);return p&&p.amt!==''&&p.amt!=null?num(p.amt):num(b.amount)};
const billsDue=(y,m)=>D.Commitments.filter(b=>billDue(b,y,m));
function billLeft(b){
  if(!b.end) return null;
  let y=tYear(),m=tMonth(),n=0;
  for(let i=0;i<600;i++){if(ymKey(y,m)>b.end)break;if(billDue(b,y,m)&&!billPaid(b,y,m))n++;m++;if(m>11){m=0;y++}}
  return n;
}
function billNext(b){
  let y=tYear(),m=tMonth();
  for(let i=0;i<60;i++){if(billDue(b,y,m)&&!billPaid(b,y,m))return MONTHS[m]+' '+y;m++;if(m>11){m=0;y++}}
  return b.end&&ymKey(tYear(),tMonth())>b.end?'finished':'—';
}
const freqLabel=b=>{const f=billFreq(b);return f==='Yearly'?`Yearly (${b.dueMonth||'Jan'})`:f==='Quarterly'?`Every 3 months`:'Monthly'};
const lastAmt=(b,y,m)=>{for(let i=1;i<=12;i++){let mm=m-i,yy=y;while(mm<0){mm+=12;yy--}const p=b.pay&&b.pay[ymKey(yy,mm)];if(p&&p.amt!==''&&p.amt!=null)return num(p.amt)}return num(b.amount)};
function billRow(b,m,y){
  y=y??tYear();
  const p=billPay(b,y,m), paid=!!p, cur=m===tMonth()&&y===tYear(), day=parse(D.today).getDate();
  const late=cur&&!paid&&num(b.dueDay)&&day>num(b.dueDay), soon=cur&&!paid&&num(b.dueDay)&&!late&&num(b.dueDay)-day<=3;
  const left=billLeft(b), diffAmt=paid&&!p.legacy&&p.amt!==''&&num(p.amt)!==num(b.amount);
  return `<div class="row"><button class="check ${paid?'on':''}" data-act="bill" data-row="${b._row}" data-m="${m}" data-y="${y}" aria-label="Paid"></button>
    <div class="main" data-act="edit" data-type="Commitments" data-row="${b._row}"><div class="t">${ic(b.category,'🧾')} ${h(b.item)}</div>
    <div class="m">${b.dueDay?'Due '+ordinal(b.dueDay):'No due day'}${billFreq(b)!=='Monthly'?' · '+freqLabel(b):''}${b.paidBy?' · '+h(b.paidBy):''} ${late?'<span class="chip bad">Late</span>':soon?'<span class="chip warn">Due soon</span>':''}${left!==null?` <span class="chip">${left} payment${left===1?'':'s'} left</span>`:''}${p&&p.receipt?rcLink(p.receipt):''}</div></div>
    <div style="text-align:right"><div class="amt ${paid?'green':''}">${rm(billAmt(b,y,m))}</div>${diffAmt?`<div class="hint" style="margin:0">usual ${rm(b.amount)}</div>`:''}</div></div>`;
}
const ordinal=n=>{n=num(n);const s=['th','st','nd','rd'],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])};

function vMoney(){
  const seg=`<div class="seg"><button class="${S.moneySeg==='bills'?'on':''}" data-act="mseg" data-s="bills">💳 Bills</button><button class="${S.moneySeg==='spend'?'on':''}" data-act="mseg" data-s="spend">🍔 Spending</button><button class="${S.moneySeg==='tax'?'on':''}" data-act="mseg" data-s="tax">🧾 Tax</button></div>`;
  return seg+(S.moneySeg==='bills'?vBills():S.moneySeg==='tax'?vTax():vSpend());
}
function vBills(){
  const m=S.billM, y=S.billY||tYear(), all=[...D.Commitments].sort((a,b)=>num(a.dueDay)-num(b.dueDay));
  const due=all.filter(b=>billDue(b,y,m)), notDue=all.filter(b=>!billDue(b,y,m));
  const tot=due.reduce((a,b)=>a+billAmt(b,y,m),0), paid=due.filter(b=>billPaid(b,y,m)).reduce((a,b)=>a+billAmt(b,y,m),0);
  const left=due.filter(b=>!billPaid(b,y,m)).length;
  const past=i=>y<tYear()||(y===tYear()&&i<=tMonth());
  return `<div class="monthnav"><button class="nav" data-act="billy" data-d="-1">‹</button><b>${y}</b><button class="nav" data-act="billy" data-d="1">›</button></div>
  <div class="scroller">${MONTHS.map((x,i)=>{const any=past(i)&&all.some(b=>billDue(b,y,i)&&!billPaid(b,y,i));return`<button class="pill ${i===m?'on':''}" data-act="billm" data-m="${i}">${x}${any&&i!==m?'<span class="badge"></span>':''}</button>`}).join('')}</div>
  <div class="card"><div class="stat"><div class="lbl">${MONTHS_L[m]} ${y}</div><div class="val">${rm(paid)} <span style="font-size:14px;color:var(--muted);font-weight:600">of ${rm(tot)} paid</span></div>
  <div class="bar"><i style="width:${tot?Math.round(paid/tot*100):0}%"></i></div>
  <div class="note" style="margin-top:8px">${left?`<b class="red">${left} unpaid · ${rm(tot-paid)}</b> — tap the circle to record a payment`:due.length?'<b class="green">🎉 Everything paid this month</b>':'Nothing due this month'}</div></div></div>
  <h2>Due in ${MONTHS[m]} <button data-act="add" data-type="Commitments">+ Add bill</button></h2>
  ${due.length?`<div class="list">${due.map(b=>billRow(b,m,y)).join('')}</div>`:all.length?'<div class="card empty" style="padding:16px">No bills due this month.</div>':'<div class="card empty"><span>💳</span>No bills yet. Add your loans, insurance and utilities once – they repeat automatically.</div>'}
  ${notDue.length?`<details ${due.length?'':'open'}><summary>Not due in ${MONTHS[m]} (${notDue.length}) ▾</summary><div class="list">${notDue.map(b=>`<div class="row" data-act="edit" data-type="Commitments" data-row="${b._row}" style="cursor:pointer;opacity:.8"><div class="emo">${ic(b.category,'🧾')}</div>
    <div class="main"><div class="t">${h(b.item)}</div><div class="m">${freqLabel(b)} · next: ${billNext(b)}${b.end?' · ends '+MONTHS[+b.end.slice(5,7)-1]+' '+b.end.slice(0,4):''}</div></div><div class="amt">${rm(b.amount)}</div></div>`).join('')}</div></details>`:''}`;
}
function openPay(b,y,m){
  const p=billPay(b,y,m), def=p?billAmt(b,y,m):lastAmt(b,y,m);
  FORM={type:'Commitments',row:b._row,kind:'pay',vals:{receipt:(p&&p.receipt)||''},uploading:false,y,m};
  openSheet(`<h3>${p?'✓ Paid':'Record payment'} · ${h(b.item)}</h3>
   <p class="hint" style="margin-top:-8px">${MONTHS_L[m]} ${y}${b.dueDay?' · due '+ordinal(b.dueDay):''} · ${freqLabel(b)}</p>
   <div class="f"><label>Amount paid</label><div class="money"><span>RM</span><input type="number" step="0.01" inputmode="decimal" id="pay_amt" value="${def}"></div>
     ${num(b.amount)?`<div class="hint">Usual amount: ${rm(b.amount)}. Change it if this month's bill is different (e.g. TNB).</div>`:''}</div>
   <div class="f"><label>Paid on</label><input type="date" id="pay_on" value="${h((p&&p.on)||D.today)}"><div class="hint">Shows in Money ▸ Spending on this date.</div></div>
   <div class="f"><label>Receipt / transfer slip (optional)</label><div id="att_receipt">${attachHtml('receipt')}</div><input type="file" id="file_receipt" accept="image/*,application/pdf" style="display:none" onchange="pickFile('receipt',this)"></div>
   <div class="actions"><button class="btn ghost" data-act="close">Cancel</button><button class="btn ok" data-act="payyes">${p?'Save':'✓ Mark paid'}</button></div>
   ${p?'<div class="actions"><button class="btn danger" data-act="unpay">↩︎ Mark as not paid</button></div>':''}`);
}
function vSpend(){
  const {y,m}=S.sp, both=spendAll(y,m), n=names();
  const isWho=(s,w)=>w==='Joint'?(s.paidBy!==n[0]&&s.paidBy!==n[1]):s.paidBy===w;
  const who=[n[0],n[1],'Joint'].includes(S.spWho)?S.spWho:'';
  const all=who?both.filter(s=>isWho(s,who)):both, bothTot=both.reduce((a,s)=>a+num(s.amount),0);
  const list=S.spCat?all.filter(s=>(s.category||'Other')===S.spCat):all;
  const tot=all.reduce((a,s)=>a+num(s.amount),0), billTot=all.filter(s=>s._src).reduce((a,s)=>a+num(s.amount),0);
  const whoTabs=`<div class="scroller">${[['','👫 Both'],[n[0],n[0]],[n[1],n[1]],['Joint','Joint']].map(([v,l])=>`<button class="pill ${v===who?'on ':''}${v?whoCls(v):''}" data-act="spwho" data-v="${h(v)}">${h(l)}</button>`).join('')}</div>`;
  const byCat={};all.forEach(s=>{const c=s.category||'Other';byCat[c]=(byCat[c]||0)+num(s.amount)});
  const cats=Object.entries(byCat).sort((a,b)=>b[1]-a[1]), mx=cats.length?cats[0][1]:1;
  const oth={};all.forEach(s=>{if((s.category||'Other')==='Other'){const k=s.other||s.desc||'Not specified';oth[k]=(oth[k]||0)+num(s.amount)}});
  const othList=Object.entries(oth).sort((a,b)=>b[1]-a[1]), othLine=othList.length?`<div class="othsub">${othList.map(([k,v])=>`<div class="oi"><span>${h(k)}</span><b>${rm(v)}</b></div>`).join('')}</div>`:'';
  const by=w=>all.filter(s=>isWho(s,w)).reduce((a,s)=>a+num(s.amount),0);
  const a1=by(n[0]),a2=by(n[1]),a3=by('Joint');
  const groups={};[...list].sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b._ts||0)-(a._ts||0)).forEach(s=>(groups[s.date]=groups[s.date]||[]).push(s));
  return `<div class="monthnav"><button class="nav" data-act="spm" data-d="-1">‹</button><b>${MONTHS_L[m]} ${y}</b><button class="nav" data-act="spm" data-d="1">›</button></div>
  ${whoTabs}
  <div class="card"><div class="stat"><div class="lbl">${who?(who==='Joint'?'Joint spending':h(who)+' spent'):'Total spent'}</div><div class="val">${rm(tot)}</div>${who&&bothTot?`<div class="note" style="margin-top:4px">${Math.round(tot/bothTot*100)}% of ${rm(bothTot)} total for both</div>`:''}${billTot?`<div class="note" style="margin-top:4px">Includes ${rm(billTot)} bills &amp; car/home upkeep · daily spending ${rm(tot-billTot)}</div>`:''}</div>
    ${tot&&!who?`<div class="split"><i class="p1" style="width:${a1/tot*100}%"></i><i class="p2" style="width:${a2/tot*100}%"></i><i class="both" style="width:${a3/tot*100}%"></i></div>
    <div class="legend"><span><i class="sw" style="background:var(--p1)"></i>${h(n[0])} <b>${rm(a1)}</b></span><span><i class="sw" style="background:var(--p2)"></i>${h(n[1])} <b>${rm(a2)}</b></span><span><i class="sw" style="background:var(--both)"></i>Joint <b>${rm(a3)}</b></span></div>`:''}
    ${cats.length?`<div style="margin-top:12px">${cats.map(([c,v])=>`<div class="catbar ${S.spCat&&S.spCat!==c?'dim':''}" data-act="spcat" data-c="${h(c)}"><span class="nm">${ic(c)} ${h(c)}</span><span class="b"><i style="width:${v/mx*100}%"></i></span><span class="v">${rm(v)}</span></div>${c==='Other'?othLine:''}`).join('')}</div>`:''}
  </div>
  <h2>${S.spCat?`${ic(S.spCat)} ${h(S.spCat)} <button data-act="spcat" data-c="">Show all ✕</button>`:`Transactions <span style="display:flex;gap:14px"><button data-act="bulkspend">+ Add several</button><button data-act="add" data-type="Spending">+ Add</button></span>`}</h2>
  ${Object.keys(groups).length?Object.entries(groups).map(([d,rows])=>`<div class="dategrp">${nice(d)} · ${rm(rows.reduce((a,s)=>a+num(s.amount),0))}</div><div class="list">${rows.map(s=>`
    <div class="row" ${s._src==='bill'?`data-act="bill" data-row="${s._row}" data-m="${s._m}" data-y="${s._y}"`:s._src==='due'?`data-act="edit" data-type="${s._type}" data-row="${s._row}"`:`data-act="edit" data-type="Spending" data-row="${s._row}"`} style="cursor:pointer"><div class="emo">${ic(s.category)}</div><div class="main"><div class="t">${h(s.desc||s.other||s.category||'Spending')}</div>
    <div class="m">${s._src?`<span class="chip src">${s._src==='bill'?'💳 Bill paid':'🔧 Upkeep done'}</span> `:''}${h(s.category||'')}${s.category==='Other'&&s.other?': '+h(s.other):''}${s.payment?' · '+h(s.payment):''}${s.tax?' · <span class="chip ok">🧾 Tax</span>':''}${rcLink(s.receipt)}</div></div><div style="text-align:right"><div class="amt">${rm(s.amount)}</div>${s.paidBy?`<span class="chip ${whoCls(s.paidBy)}">${h(s.paidBy)}</span>`:''}</div></div>`).join('')}</div>`).join('')
  :`<div class="card empty"><span>🧾</span>No spending recorded${who?' for '+h(who):''} this month.</div>`}`;
}

function vGroceries(){
  const tb=toBuy(), q=S.grocQ.toLowerCase();
  let items=S.grocSeg==='buy'?tb:D.Groceries;
  if(q) items=items.filter(g=>String(g.item).toLowerCase().includes(q)||String(g.category).toLowerCase().includes(q));
  const groups={};[...items].sort((a,b)=>String(a.item).localeCompare(String(b.item))).forEach(g=>(groups[g.category||'Other']=groups[g.category||'Other']||[]).push(g));
  return `<div class="scroller"><button class="pill ${S.grocSeg==='buy'?'on':''}" data-act="gseg" data-s="buy">🛒 To buy (${tb.length})</button><button class="pill ${S.grocSeg==='all'?'on':''}" data-act="gseg" data-s="all">📦 All stock (${D.Groceries.length})</button><button class="pill" data-act="bulkgroc">➕ Add several</button></div>
  ${S.grocSeg==='buy'&&tb.length?`<div class="card" style="margin-bottom:10px"><div class="stat"><div class="lbl">Estimated shopping cost</div><div class="val">${rm(tb.reduce((a,g)=>a+num(g.price),0))}</div><div class="note">Tap “Got it” after buying, or use − / + to update stock.</div></div></div>`:''}
  <input class="search" id="gq" placeholder="🔍  Search items…" value="${h(S.grocQ)}" oninput="S.grocQ=this.value;clearTimeout(window._gq);window._gq=setTimeout(()=>{const p=this.selectionStart;render();const e=$('#gq');e.focus();e.setSelectionRange(p,p)},250)">
  ${Object.keys(groups).length?Object.entries(groups).map(([c,rows])=>`<div class="dategrp">${ic(c)} ${h(c)}</div><div class="list">${rows.map(g=>{const low=num(g.stock)<=num(g.min);return`
    <div class="row"><div class="main" data-act="edit" data-type="Groceries" data-row="${g._row}"><div class="t">${h(g.item)}</div>
      <div class="m">${low?'<span class="chip bad">BUY</span> ':''}${g.unit?h(g.unit)+' · ':''}${g.price?rm(g.price)+' · ':''}min ${num(g.min)}</div></div>
      ${S.grocSeg==='buy'?`<button class="btn ok" data-act="gotit" data-row="${g._row}">✓ Got it</button>`:''}
      <div class="stepper"><button data-act="stock" data-row="${g._row}" data-d="-1">−</button><b>${num(g.stock)}</b><button data-act="stock" data-row="${g._row}" data-d="1">+</button></div></div>`}).join('')}</div>`).join('')
  :`<div class="card empty"><span>${S.grocSeg==='buy'?'🎉':'📦'}</span>${S.grocSeg==='buy'?'Nothing to buy. Stock is all good!':'No items yet. Add what you keep at home.'}</div>`}`;
}

/* ---------- v2 helpers & views ---------- */
const rcLink=u=>u?` <a class="rc" href="${h(u)}" target="_blank" title="View receipt">📎</a>`:'';
const PRIO={High:0,Normal:1,Low:2};
const openTodos=()=>D.Todo.filter(x=>!x.done).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(PRIO[a.priority]??1)-(PRIO[b.priority]??1));
const mealOrder=ms=>{const o=L('meal');return [...ms].sort((a,b)=>(o.indexOf(a.meal)+99)%99-(o.indexOf(b.meal)+99)%99)};
function todoRow(x){
  const n=x.due?diff(x.due,D.today):null;
  const dueChip=x.done?'':n===null?'':n<0?`<span class="chip bad">${-n}d late</span>`:n===0?'<span class="chip warn">Today</span>':n<=3?`<span class="chip warn">${nice(x.due)}</span>`:`<span class="chip">${nice(x.due)}</span>`;
  return `<div class="row" ${x.done?'style="opacity:.6"':''}><button class="check ${x.done?'on':''}" data-act="todo" data-row="${x._row}" aria-label="Done"></button>
    <div class="main" data-act="edit" data-type="Todo" data-row="${x._row}"><div class="t" ${x.done?'style="text-decoration:line-through"':''}>${x.priority==='High'?'<span class="prio High">❗</span> ':''}${h(x.task)}</div>
    <div class="m">${x.who?`<span class="chip ${whoCls(x.who)}">${h(x.who)}</span> `:''}${dueChip}${x.notes?' '+h(x.notes):''}${x.done&&x.doneOn?' · done '+nice(x.doneOn):''}</div></div></div>`;
}
function vLists(){
  const tb=toBuy().length, td=openTodos().length;
  const seg=`<div class="seg"><button class="${S.listSeg==='groc'?'on':''}" data-act="lseg" data-s="groc">🛒 Groceries${tb?` (${tb})`:''}</button><button class="${S.listSeg==='todo'?'on':''}" data-act="lseg" data-s="todo">✅ To-do${td?` (${td})`:''}</button><button class="${S.listSeg==='meals'?'on':''}" data-act="lseg" data-s="meals">🍽️ Meals</button></div>`;
  return seg+(S.listSeg==='todo'?vTodo():S.listSeg==='meals'?vMeals():vGroceries());
}
function vTodoTab(){return `<div class="monthnav" style="margin-bottom:4px"><b>Shared to-do</b><button class="btn sm" data-act="add" data-type="Todo">+ Add task</button></div>`+vTodo()}
function vTodo(){
  const n=names(), f=S.todoF;
  let items=f==='done'?D.Todo.filter(x=>x.done).sort((a,b)=>String(b.doneOn||'').localeCompare(String(a.doneOn||''))):openTodos();
  if(f===n[0]||f===n[1]) items=items.filter(x=>x.who===f||x.who==='Both'||!x.who);
  const late=openTodos().filter(x=>x.due&&x.due<D.today).length;
  return `<div class="scroller">
    <button class="pill ${f==='open'?'on':''}" data-act="todof" data-f="open">All open</button>
    <button class="pill p1 ${f===n[0]?'on':''}" data-act="todof" data-f="${h(n[0])}">${h(n[0])}</button>
    <button class="pill p2 ${f===n[1]?'on':''}" data-act="todof" data-f="${h(n[1])}">${h(n[1])}</button>
    <button class="pill ${f==='done'?'on':''}" data-act="todof" data-f="done">✓ Completed</button></div>
  ${late&&f!=='done'?`<div class="demo" style="background:var(--badbg);color:var(--bad)">⏰ ${late} task${late>1?'s are':' is'} past due</div>`:''}
  ${items.length?`<div class="list">${items.map(todoRow).join('')}</div>`:`<div class="card empty"><span>${f==='done'?'📭':'🎉'}</span>${f==='done'?'Nothing completed yet.':'All done! Nothing on the list.'}<br><button class="btn" style="margin-top:10px" data-act="add" data-type="Todo">Add a task</button></div>`}`;
}
function weekStart(){const t=parse(D.today);t.setDate(t.getDate()-((t.getDay()+6)%7)+S.weekOff*7);return iso(t)}
function vMeals(){
  const ws=weekStart(), days=[...Array(7)].map((_,i)=>addDays(ws,i)), meals=L('meal').length?L('meal'):['Breakfast','Lunch','Dinner'];
  const wk=D.Meals.filter(x=>x.date>=ws&&x.date<=days[6]);
  return `<div class="monthnav"><button class="nav" data-act="week" data-d="-1">‹</button><b style="font-size:16px">${nice(ws)} – ${nice(days[6])}</b><button class="nav" data-act="week" data-d="1">›</button></div>
  <div class="scroller"><button class="pill" data-act="week" data-d="0">This week</button><button class="pill" data-act="pushing" ${wk.length?'':'disabled style="opacity:.5"'}>🛒 Add ingredients to grocery list</button></div>
  <div class="week">${days.map(d=>{const dm=wk.filter(x=>x.date===d);const extra=dm.filter(x=>!meals.includes(x.meal));
    return `<div class="mday ${d===D.today?'today':''}"><div class="hd"><span>${nice(d)}</span></div>
    ${meals.map(m=>{const e=dm.filter(x=>x.meal===m);return e.length?e.map(x=>`<div class="slot" data-act="edit" data-type="Meals" data-row="${x._row}"><span class="ml">${h(m)}</span><span class="ds">${h(x.dish)}</span>${x.cook?`<span class="chip ${whoCls(x.cook)}">${h(x.cook)}</span>`:''}</div>`).join('')
      :`<div class="slot" data-act="addmeal" data-d="${d}" data-m="${h(m)}"><span class="ml">${h(m)}</span><span class="ds emptyslot">+ add</span></div>`}).join('')}
    ${extra.map(x=>`<div class="slot" data-act="edit" data-type="Meals" data-row="${x._row}"><span class="ml">${h(x.meal)}</span><span class="ds">${h(x.dish)}</span></div>`).join('')}</div>`}).join('')}</div>`;
}
function taxItems(y){
  const n=names(), out=[];
  D.Spending.filter(s=>s.tax&&String(s.date).startsWith(String(y))).forEach(s=>out.push({who:s.claimBy||s.paidBy,cat:s.tax,amt:num(s.amount),label:s.desc||s.category||'Spending',date:s.date,receipt:s.receipt,type:'Spending',row:s._row}));
  D.Commitments.filter(b=>b.tax).forEach(b=>{let k=0,amt=0,miss=0,first='';
    for(let m=0;m<12;m++){const p=billPay(b,y,m);if(!p)continue;k++;amt+=billAmt(b,y,m);if(p.receipt){first=first||p.receipt}else miss++}
    if(k)out.push({who:b.claimBy||b.paidBy,cat:b.tax,amt,label:`${b.item} (${k} payment${k>1?'s':''}${miss?`, ${miss} without receipt`:''})`,date:'',receipt:miss?'':first,type:'Commitments',row:b._row,bill:miss?0:1})});
  return out;
}
function vTax(){
  const y=S.taxY, n=names(), items=taxItems(y), lim=(D.settings.taxLimits||{});
  const person=(nm,cls)=>{const mine=items.filter(i=>i.who===nm);const tot=mine.reduce((a,i)=>a+i.amt,0);
    const cats={};mine.forEach(i=>(cats[i.cat]=cats[i.cat]||[]).push(i));
    const claimable=Object.entries(cats).reduce((a,[c,l])=>{const s=l.reduce((x,i)=>x+i.amt,0);return a+(lim[c]?Math.min(s,lim[c]):s)},0);
    const noRc=mine.filter(i=>!i.receipt&&!i.bill).length;
    return `<h2><span class="chip ${cls}" style="font-size:12px">${h(nm)}</span><span style="text-transform:none;letter-spacing:0">Claimable ≈ ${rm(claimable)}</span></h2>
    ${mine.length?`<div class="card">${noRc?`<div class="hint" style="color:var(--warn);margin:0 0 6px">⚠️ ${noRc} item${noRc>1?'s':''} without a receipt</div>`:''}
    ${Object.entries(cats).map(([c,l])=>{const s=l.reduce((x,i)=>x+i.amt,0),L2=lim[c]||0,pct=L2?Math.min(100,s/L2*100):0;
      return `<div class="limit ${L2&&s>=L2?'full':''}"><div class="top"><span>${h(c)}</span><b>${rm(s)}${L2?` / ${rm(L2)}`:''}</b></div>${L2?`<div class="bar"><i style="width:${pct}%"></i></div>`:''}
      ${L2&&s>L2?`<div class="hint" style="color:var(--warn)">Over the limit by ${rm(s-L2)}; only ${rm(L2)} counts</div>`:''}
      <details><summary style="padding:6px 0 0;font-size:12px">${l.length} item${l.length>1?'s':''} ▾</summary>${l.map(i=>`<div class="ing" style="cursor:pointer" data-act="edit" data-type="${i.type}" data-row="${i.row}"><span style="flex:1;font-size:13px">${h(i.label)}${i.date?` <span class="hint">· ${nice(i.date)}</span>`:''}</span><b style="font-size:13px">${rm(i.amt)}</b>${i.receipt?rcLink(i.receipt):i.bill?'':'<span title="No receipt">⚠️</span>'}</div>`).join('')}</details></div>`}).join('')}
    <div class="hint" style="margin-top:8px">Total spent on relief items: ${rm(tot)}</div></div>`
    :`<div class="card empty" style="padding:16px">No tax relief items for ${y} yet.</div>`}`};
  return `<div class="monthnav"><button class="nav" data-act="taxy" data-d="-1">‹</button><b>Year ${y}</b><button class="nav" data-act="taxy" data-d="1">›</button></div>
  <div class="card" style="font-size:13px;color:var(--muted)">Mark spending or a monthly bill (e.g. insurance) as <b>tax relief</b> when adding it, and attach the receipt. Totals are grouped by LHDN category for whoever claims it.
   <div class="actions" style="margin-top:10px"><button class="btn ghost" data-act="taxcopy">📋 Copy summary</button><button class="btn ghost" data-act="editlist" data-k="taxRelief">✏️ Categories & limits</button></div></div>
  ${person(n[0],'p1')}${person(n[1],'p2')}
  <p class="hint" style="text-align:center;margin-top:16px">Categories and limits follow the LHDN relief chart you shared. Some reliefs (e.g. self, child) are fixed amounts and need no receipts. Always confirm with LHDN before filing – this is a helper, not tax advice.</p>`;
}

function dueRow(r){
  return `<div class="row"><div class="emo">${ic(r.item,ic(r.asset,'🔧'))}</div>
    <div class="main" data-act="edit" data-type="${r._type}" data-row="${r._row}"><div class="t">${h(r.asset)} · ${h(r.item)}</div>
    <div class="m">${niceY(r.due)}${r.est?' · ≈ '+rm(r.est):''}${r.extra?(r._type==='Vehicles'?' · at '+num(r.extra).toLocaleString()+' km':' · every '+num(r.extra)+' mo'):''}</div></div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">${daysChip(r.due)}<button class="btn ghost" style="padding:6px 10px;font-size:12px" data-act="done" data-type="${r._type}" data-row="${r._row}">✓ Done</button></div></div>`;
}
function vDue(){
  const items=dueItems(), pend=pendingDue(), t=D.today, y=String(tYear());
  const over=pend.filter(r=>diff(r.due,t)<0).length, soon=pend.filter(r=>{const n=diff(r.due,t);return n>=0&&n<=30}).length;
  const est90=pend.filter(r=>diff(r.due,t)<=90).reduce((a,r)=>a+num(r.est),0);
  const assets=[...new Set([...L('vehicles'),...items.filter(r=>r._type==='Vehicles').map(r=>r.asset),...items.filter(r=>r._type==='Home').map(r=>r.asset)])].filter(a=>items.some(r=>r.asset===a));
  return `<div class="grid2" style="grid-template-columns:repeat(3,1fr)">
    <div class="card stat"><div class="lbl">Overdue</div><div class="val ${over?'red':''}">${over}</div></div>
    <div class="card stat"><div class="lbl">≤ 30 days</div><div class="val ${soon?'amber':''}">${soon}</div></div>
    <div class="card stat"><div class="lbl">Next 90 days</div><div class="val" style="font-size:17px">${rm(est90)}</div></div></div>
  ${assets.length?assets.map(a=>{const rows=items.filter(r=>r.asset===a), p=rows.filter(r=>r.status!=='Done').sort((x,z)=>String(x.due).localeCompare(String(z.due))), d=rows.filter(r=>r.status==='Done').sort((x,z)=>String(z.due).localeCompare(String(x.due)));
    const spent=d.filter(r=>String(r.due).startsWith(y)).reduce((s,r)=>s+num(r.actual||r.est),0);
    return `<h2>${ic(a,rows[0]._type==='Home'?'🏠':'🚗')} ${h(a)} ${spent?`<span style="text-transform:none;letter-spacing:0">Spent ${y}: ${rm(spent)}</span>`:''}</h2>
    ${p.length?`<div class="list">${p.map(dueRow).join('')}</div>`:'<div class="card empty" style="padding:14px">✅ Nothing pending</div>'}
    ${d.length?`<details><summary>History (${d.length}) ▾</summary><div class="list">${d.map(r=>`<div class="row" data-act="edit" data-type="${r._type}" data-row="${r._row}" style="cursor:pointer;opacity:.75"><div class="emo">${ic(r.item,'🔧')}</div><div class="main"><div class="t">${h(r.item)}</div><div class="m">${niceY(r.due)}${r.notes?' · '+h(r.notes):''}${rcLink(r.receipt)}</div></div><div class="amt">${rm(r.actual||r.est)}</div></div>`).join('')}</div></details>`:''}`}).join('')
  :'<div class="card empty" style="margin-top:14px"><span>🚗</span>Add service, insurance, road tax or water filter dates.</div>'}
  <h2>Add <span></span></h2><div class="quick" style="grid-template-columns:1fr 1fr"><button data-act="add" data-type="Vehicles"><span>🚗</span>Vehicle item</button><button data-act="add" data-type="Home"><span>🏠</span>Home item</button></div>`;
}

/* ===================================================================== forms */
const FORMS={
 Spending:{title:'🍔 Spending',fields:[
  {k:'amount',l:'Amount',t:'money',req:1},{k:'category',l:'Category',t:'chips',list:'spendCat',def:'Food'},
  {k:'other',l:'What kind of “Other”?',t:'text',ph:'e.g. Haircut, Donation, Parking fine',showIf:'category=Other'},
  {k:'desc',l:'Description',t:'area',ph:'e.g. Lunch at mamak'},{k:'date',l:'Date',t:'date',req:1,def:()=>D.today},
  {k:'paidBy',l:'Paid by',t:'chips',list:'paidBy',def:()=>ME},{k:'payment',l:'Payment',t:'chips',list:'payment'},
  {k:'receipt',l:'Receipt',t:'file'},
  {k:'tax',l:'Tax relief (LHDN) – leave empty if not claimable',t:'select',list:'taxRelief'},
  {k:'claimBy',l:'Claim under',t:'chips',list:'names',def:()=>ME,showIf:'tax'}]},
 Todo:{title:'✅ To-do',fields:[
  {k:'task',l:'Task',t:'text',req:1,ph:'e.g. Renew passport, Fix kitchen sink'},
  {k:'who',l:'Who',t:'chips',list:'who',def:()=>ME},{k:'due',l:'Due date (optional)',t:'date'},
  {k:'priority',l:'Priority',t:'chips',list:'priority',def:'Normal'},{k:'notes',l:'Notes',t:'area'},
  {k:'done',l:'Status',t:'chips',opts:['Open','Done'],edit:1,map:{Open:false,Done:true}}]},
 Meals:{title:'🍽️ Meal',fields:[
  {k:'dish',l:'Dish',t:'text',req:1,ph:'e.g. Nasi ayam, Spaghetti'},
  {k:'meal',l:'Meal',t:'chips',list:'meal',req:1,def:'Dinner'},{k:'date',l:'Date',t:'date',req:1,def:()=>D.today},
  {k:'ingredients',l:'Ingredients (comma separated)',t:'text',ph:'chicken, rice, cucumber, chilli'},
  {k:'cook',l:'Cook',t:'chips',list:'who'},{k:'notes',l:'Notes',t:'area'}]},
 Planner:{title:'📌 Plan',fields:[
  {k:'title',l:'What',t:'text',req:1,ph:'e.g. Morning shift, Dinner with family'},
  {k:'who',l:'Who',t:'chips',list:'who',req:1,def:()=>ME},{k:'type',l:'Type',t:'chips',list:'plannerType',def:'Plan'},
  {k:'start',l:'Date',t:'date',req:1,def:()=>S.tab==='calendar'?S.selDay:D.today},{k:'end',l:'Until (optional, for multi-day)',t:'date'},
  {k:'notes',l:'Notes',t:'area'}]},
 Commitments:{title:'💳 Recurring bill',fields:[
  {k:'item',l:'Name',t:'text',req:1,ph:'e.g. Car loan (Maybank), TNB, Medical card'},{k:'amount',l:'Usual amount',t:'money',req:1},
  {k:'freq',l:'How often',t:'chips',opts:['Monthly','Quarterly','Yearly'],def:'Monthly'},
  {k:'dueMonth',l:'Due month (for quarterly: the first one)',t:'chips',opts:MONTHS,def:()=>MONTHS[tMonth()],showIf:'freq!=Monthly'},
  {k:'category',l:'Category',t:'chips',list:'commitCat'},{k:'dueDay',l:'Due day of month (1–31)',t:'number'},
  {k:'from',l:'First payment month (optional)',t:'month',ph:'yyyy-mm'},
  {k:'end',l:'Last payment month (optional – e.g. when the loan ends)',t:'month',ph:'yyyy-mm'},
  {k:'paidBy',l:'Usually paid by',t:'chips',list:'paidBy',def:()=>ME},{k:'notes',l:'Notes',t:'area'},
  {k:'tax',l:'Tax relief (e.g. life / medical insurance) – optional',t:'select',list:'taxRelief'},
  {k:'claimBy',l:'Claim under',t:'chips',list:'names',def:()=>ME,showIf:'tax'}]},
 Groceries:{title:'🛒 Grocery item',fields:[
  {k:'item',l:'Item',t:'text',req:1,ph:'e.g. Rice 10kg'},{k:'category',l:'Category',t:'chips',list:'groceryCat'},
  {k:'stock',l:'How many at home now',t:'number',def:0},{k:'min',l:'Buy again when at or below',t:'number',def:1},
  {k:'unit',l:'Unit',t:'text',ph:'pack, bottle, kg'},{k:'price',l:'Est. price',t:'money'},{k:'notes',l:'Notes',t:'area'}]},
 Vehicles:{title:'🚗 Vehicle item',fields:[
  {k:'asset',l:'Vehicle',t:'chips',list:'vehicles',req:1,def:()=>L('vehicles')[0]},{k:'item',l:'What',t:'chips',list:'vehicleItem',req:1,def:'Service'},
  {k:'due',l:'Due date',t:'date',req:1},{k:'est',l:'Estimated cost',t:'money'},{k:'extra',l:'Service at (km, optional)',t:'number'},
  {k:'actual',l:'Actual cost',t:'money',edit:1},{k:'status',l:'Status',t:'chips',list:'status',edit:1},{k:'notes',l:'Notes',t:'area'},{k:'receipt',l:'Receipt',t:'file'}]},
 Home:{title:'🏠 Home / kitchen item',fields:[
  {k:'asset',l:'Item',t:'chips',list:'homeItem',req:1,def:()=>L('homeItem')[0]},{k:'item',l:'Task',t:'chips',opts:['Replace','Service','Refill','Other'],def:'Replace'},
  {k:'due',l:'Due date',t:'date',req:1},{k:'est',l:'Estimated cost',t:'money'},{k:'extra',l:'Repeat every (months)',t:'number'},
  {k:'actual',l:'Actual cost',t:'money',edit:1},{k:'status',l:'Status',t:'chips',list:'status',edit:1},{k:'notes',l:'Notes',t:'area'},{k:'receipt',l:'Receipt',t:'file'}]}
};
let FORM=null;
let sheetHist=false;   // a history entry exists for the open pop-up, so the phone's Back closes it
function openSheet(html){
  $('#sheetin').innerHTML='<div class="sheettop"><div class="grab"></div><button type="button" class="sheetx" data-act="close" aria-label="Close">✕</button></div>'+html;
  $('#sheetin').scrollTop=0;
  if(!sheetOpen&&!sheetHist){if(ignorePop>0)wantPush=true;else{try{history.pushState({sheet:1},'');sheetHist=true}catch(e){}}}
  $('#scrim').classList.add('on');$('#sheet').classList.add('on');sheetOpen=true;
}
function closeSheet(fromBack){
  $('#scrim').classList.remove('on');$('#sheet').classList.remove('on');sheetOpen=false;FORM=null;
  if(sheetHist&&fromBack!==true){sheetHist=false;ignorePop++;try{history.back()}catch(e){ignorePop--}}
  else if(fromBack===true) sheetHist=false;
}
let ignorePop=0, wantPush=false;
window.addEventListener('popstate',()=>{
  if(ignorePop>0){ignorePop--;if(wantPush&&sheetOpen&&!sheetHist){try{history.pushState({sheet:1},'');sheetHist=true}catch(e){}}wantPush=false;return}
  if(sheetOpen)closeSheet(true);else sheetHist=false;
});

const optsFor=f=>f.opts||(f.list==='names'?names():L(f.list));
function openForm(type,row,preset){
  const cfg=FORMS[type], rec=row?D[type].find(r=>String(r._row)===String(row)):null;
  FORM={type,row:rec?rec._row:null,vals:{},uploading:false};
  const fields=cfg.fields.filter(f=>!f.edit||rec);
  fields.forEach(f=>{let v=rec?rec[f.k]:(preset&&f.k in preset?preset[f.k]:(typeof f.def==='function'?f.def():f.def));
    if(f.map){const inv=Object.keys(f.map).find(k=>f.map[k]===(v===true));v=inv}
    FORM.vals[f.k]=v??''});
  const body=fields.map(f=>{
    const v=FORM.vals[f.k], star=f.req?' *':'', wrap=x=>`<div class="f" ${f.showIf?`data-show="${f.showIf}"`:''}><label>${f.l}${star}</label>${x}</div>`;
    if(f.t==='chips'){const opts=optsFor(f);const all=v&&!opts.includes(v)?[...opts,v]:opts;
      return wrap(`<div class="chips">${all.map(o=>`<button type="button" class="${o===v?'on ':''}${whoCls(o)}" data-act="chip" data-k="${f.k}" data-v="${h(o)}">${ICON[o]&&!['paidBy','who','names'].includes(f.list)?ICON[o]+' ':''}${h(o)}</button>`).join('')}</div>`)}
    if(f.t==='select'){const opts=optsFor(f);const all=v&&!opts.includes(v)?[...opts,v]:opts;
      const lim=(D.settings.taxLimits||{}), opt=(o,lab)=>`<option value="${h(o)}" ${o===v?'selected':''}>${h(lab)}${f.list==='taxRelief'&&lim[o]?` (max ${rm(lim[o])})`:''}</option>`;
      let inner;
      if(all.some(o=>o.includes(' · '))){const g={};all.forEach(o=>{const i=o.indexOf(' · ');const gr=i>0?o.slice(0,i):'Other';(g[gr]=g[gr]||[]).push([o,i>0?o.slice(i+3):o])});
        inner=Object.entries(g).map(([gr,l])=>`<optgroup label="${h(gr)}">${l.map(([o,lab])=>opt(o,lab)).join('')}</optgroup>`).join('')}
      else inner=all.map(o=>opt(o,o)).join('');
      return wrap(`<select id="fk_${f.k}" onchange="formShow()"><option value="">— None —</option>${inner}</select>`)}
    if(f.t==='file') return wrap(`<div id="att_${f.k}">${attachHtml(f.k)}</div><input type="file" id="file_${f.k}" accept="image/*,application/pdf" style="display:none" onchange="pickFile('${f.k}',this)">`);
    if(f.t==='money')return wrap(`<div class="money"><span>RM</span><input type="number" step="0.01" inputmode="decimal" id="fk_${f.k}" value="${h(v)}" placeholder="0.00"></div>`);
    if(f.t==='area')return wrap(`<textarea class="grow" rows="1" id="fk_${f.k}" placeholder="${h(f.ph||'')}" oninput="growTA(this)">${h(v)}</textarea>`);
    return wrap(`<input type="${f.t}" enterkeyhint="done" ${f.t==='number'?'inputmode="numeric"':''} id="fk_${f.k}" value="${h(v)}" placeholder="${h(f.ph||'')}">`);
  }).join('');
  openSheet(`<h3>${rec?'Edit':'Add'} ${cfg.title}</h3><form id="frm" onsubmit="return false">${body}
    <div class="actions"><button type="button" class="btn ghost" data-act="close">Cancel</button><button type="button" class="btn" data-act="save">${rec?'Save changes':'Add'}</button></div>
    ${rec?'<div class="actions"><button type="button" class="btn danger" data-act="del">🗑 Delete</button></div>':''}</form>`);
  formShow(); document.querySelectorAll('#sheetin textarea.grow').forEach(growTA);
  const firstInput=$('#sheetin input[type=text],#sheetin input[type=number]'); if(firstInput&&!rec&&!('ontouchstart' in window)) setTimeout(()=>firstInput.focus(),260);
}
function growTA(t){t.style.height='auto';t.style.height=Math.min(t.scrollHeight+2,240)+'px'}
function showOk(expr,get){const m=String(expr).match(/^(\w+)(!=|=)(.*)$/);if(!m)return !!get(expr);const v=get(m[1]);return m[2]==='='?v===m[3]:(!!v&&v!==m[3])}
function formShow(){
  const get=k=>{const src=document.getElementById('fk_'+k);return src?src.value:(FORM&&FORM.vals[k])};
  document.querySelectorAll('#sheetin [data-show]').forEach(el=>{el.style.display=showOk(el.dataset.show,get)?'':'none'});
}
function attachHtml(k){
  const v=FORM.vals[k];
  if(FORM.uploading) return `<div class="attach"><div class="spin" style="width:18px;height:18px;margin:0;border-width:2px"></div> Uploading…</div>`;
  if(v) return `<div class="attach ok">📎 <a href="${h(v)}" target="_blank">Receipt attached – view</a><span class="x" data-act="rmfile" data-k="${k}">✕ Remove</span></div>`;
  return `<div class="attach" data-act="pickfile" data-k="${k}">📷 Take photo or choose file <span class="x">image / PDF</span></div>`;
}
async function fileToB64(file){
  if(file.type.startsWith('image/')){
    try{
      const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(file)});
      const sc=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');
      c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      return {mime:'image/jpeg',name:file.name.replace(/\.\w+$/,'')+'.jpg',b64:c.toDataURL('image/jpeg',0.75).split(',')[1]};
    }catch(e){/* fall through to raw upload */}
  }
  if(file.size>10*1024*1024) throw new Error('File is larger than 10 MB');
  const b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(file)});
  return {mime:file.type||'application/octet-stream',name:file.name,b64};
}
async function pickFile(k,input){
  const file=input.files&&input.files[0]; if(!file||!FORM) return;
  const form=FORM; form.uploading=true; $('#att_'+k).innerHTML=attachHtml(k);
  try{const f=await fileToB64(file);const url=await call('uploadReceipt',f.name,f.mime,f.b64);form.vals[k]=url;toast('📎 Receipt uploaded')}
  catch(e){toast('⚠️ Upload failed: '+(e.message||e))}
  form.uploading=false; if(FORM===form){const el=$('#att_'+k);if(el)el.innerHTML=attachHtml(k)}
  input.value='';
}
function collect(){
  const cfg=FORMS[FORM.type], out={};
  if(FORM.uploading){toast('Please wait – receipt still uploading');return null}
  const fields=cfg.fields.filter(f=>!f.edit||FORM.row);
  fields.forEach(f=>{const el=document.getElementById('fk_'+f.k);let v=el?el.value.trim():FORM.vals[f.k];if(f.map)v=f.map[v]===true;out[f.k]=v??''});
  fields.forEach(f=>{if(f.showIf&&!showOk(f.showIf,k=>out[k]))out[f.k]=''});
  for(const f of fields){if(f.t==='month'&&out[f.k]&&!/^\d{4}-\d{2}$/.test(out[f.k]))return toast(f.l.split(' (')[0]+': use the format yyyy-mm, e.g. 2029-03'),null}
  if(out.from&&out.end&&out.end<out.from){toast('Last payment month is before the first one');return null}
  for(const f of fields){if(f.req&&(out[f.k]===undefined||String(out[f.k]).trim()===''))return toast('Please fill in: '+f.l),null}
  if(FORM.type==='Spending'&&out.category==='Other'&&!out.other){toast('Please say what this “Other” is, e.g. Haircut');return null}
  if(out.end&&out.start&&out.end<out.start){toast('“Until” date is before the start date');return null}
  if((FORM.type==='Vehicles'||FORM.type==='Home')&&'status' in out){const rec=FORM.row&&D[FORM.type].find(r=>r._row===FORM.row);
    if(out.status==='Done'){out.doneOn=(rec&&rec.doneOn)||D.today;out.doneBy=(rec&&rec.doneBy)||ME||''}else{out.doneOn='';out.doneBy=''}}
  if(FORM.type==='Todo'&&'done' in out){const rec=FORM.row&&D.Todo.find(r=>r._row===FORM.row);out.doneOn=out.done?(rec&&rec.doneOn)||D.today:''}
  return out;
}
function saveForm(){
  if(!FORM||FORM.kind) return;
  const obj=collect(); if(!obj) return;
  const {type,row}=FORM; closeSheet();
  if(row) write('saveRow',[type,row,obj],()=>Object.assign(D[type].find(r=>r._row===row),obj),'✅ Saved');
  else{write('saveRow',[type,null,obj],()=>D[type].push({...obj,_row:'new'+Date.now(),months:Array(12).fill(false)}),'✅ Added');notifyAdded(type,obj)}
}
function delForm(){
  const {type,row}=FORM;
  openSheet(`<h3>Delete this entry?</h3><p style="color:var(--muted);margin-top:-6px">This removes it for both of you.</p>
   <div class="actions"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" style="background:var(--bad)" data-act="delyes" data-type="${type}" data-row="${row}">Delete</button></div>`);
}
function openChooser(only){
  const opts=[['Spending','🍔','Spending','Food, drinks, petrol…'],['Todo','✅','To-do','Shared task'],['Planner','📌','Plan','Work, off day, vacation'],
    ['Commitments','💳','Recurring bill','Loans, insurance, utilities'],['Vehicles','🚗','Vehicle','Service, insurance, road tax'],['Home','🏠','Home item','Water filter etc.']].filter(o=>!only||only.includes(o[0]));
  openSheet(`<h3>What do you want to add?</h3><div class="choose">${opts.map(o=>`<button data-act="add" data-type="${o[0]}"><span>${o[1]}</span>${o[2]}<small>${o[3]}</small></button>`).join('')}</div>`);
}
function openDone(type,row){
  const r=D[type].find(x=>x._row===row); if(!r)return;
  let next;
  if(r.item==='Insurance'||r.item==='Road Tax') next=addMonths(r.due,12);
  else next=addMonths(D.today,num(r.extra)&&type==='Home'?num(r.extra):6);
  openSheet(`<h3>✓ ${h(r.asset)} · ${h(r.item)} done</h3>
   <div class="f"><label>Actual cost</label><div class="money"><span>RM</span><input type="number" step="0.01" inputmode="decimal" id="dn_actual" value="${h(r.est)}"></div><div class="hint">Counted in Money ▸ Spending for today.</div></div>
   <div class="f"><label>Receipt (optional)</label><div id="att_receipt">${(FORM={type:type,row:row,kind:'done',vals:{receipt:r.receipt||''},uploading:false},attachHtml('receipt'))}</div><input type="file" id="file_receipt" accept="image/*,application/pdf" style="display:none" onchange="pickFile('receipt',this)"></div>
   <div class="toggle">Schedule the next one<button class="sw2 on" id="dn_sw" data-act="sw"></button></div>
   <div id="dn_next"><div class="f"><label>Next due date</label><input type="date" id="dn_due" value="${next}"></div>
   <div class="f"><label>Next estimated cost</label><div class="money"><span>RM</span><input type="number" step="0.01" id="dn_est" value="${h(r.est)}"></div></div></div>
   <div class="actions"><button class="btn ghost" data-act="close">Cancel</button><button class="btn ok" data-act="doneyes" data-type="${type}" data-row="${row}">Mark done</button></div>`);
}
/* ---------- bulk add ---------- */
let BULK=null;
function openBulkSpend(){
  BULK={rows:[{amount:'',desc:'',category:'Food'}],date:D.today,paidBy:ME,payment:''};
  renderBulkSpend();
}
function bulkRowHtml(r,i){
  return `<div class="bulkcard"><div class="bulkrow"><input type="number" step="0.01" inputmode="decimal" placeholder="RM" value="${h(r.amount)}" oninput="BULK.rows[${i}].amount=this.value">
    <input type="text" placeholder="Description" value="${h(r.desc)}" oninput="BULK.rows[${i}].desc=this.value">
    <button type="button" class="rm" data-act="bulkrm" data-i="${i}">✕</button>
    <select class="cat" onchange="BULK.rows[${i}].category=this.value">${L('spendCat').map(c=>`<option ${c===r.category?'selected':''}>${h(c)}</option>`).join('')}</select></div></div>`;
}
function renderBulkSpend(){
  const tot=BULK.rows.reduce((a,r)=>a+num(r.amount),0);
  openSheet(`<h3>🍔 Add several spendings</h3>
   <div class="f"><label>Date (for all)</label><input type="date" value="${BULK.date}" onchange="BULK.date=this.value"></div>
   <div class="f"><label>Paid by (for all)</label><div class="chips">${L('paidBy').map(o=>`<button type="button" class="${o===BULK.paidBy?'on ':''}${whoCls(o)}" data-act="bulkset" data-k="paidBy" data-v="${h(o)}">${h(o)}</button>`).join('')}</div></div>
   <div class="f"><label>Payment (for all)</label><div class="chips">${L('payment').map(o=>`<button type="button" class="${o===BULK.payment?'on':''}" data-act="bulkset" data-k="payment" data-v="${h(o)}">${h(o)}</button>`).join('')}</div></div>
   <div class="f"><label>Items</label><div id="bulkrows">${BULK.rows.map(bulkRowHtml).join('')}</div>
   <button type="button" class="btn ghost" style="width:100%" data-act="bulkadd">+ Another item</button></div>
   <div class="hint" style="margin-bottom:10px">To attach a receipt or mark tax relief, tap the item afterwards to edit it.</div>
   <div class="actions"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="bulksave">Save all</button></div>`);
}
function openBulkGroc(){
  BULK={category:''};
  openSheet(`<h3>🛒 Add several grocery items</h3>
   <div class="f"><label>One item per line. Optionally add “, in stock, minimum”</label>
   <textarea id="bulkg" placeholder="Rice 10kg&#10;Eggs, 0, 1&#10;Cooking oil, 2, 1&#10;Bread"></textarea>
   <div class="hint">Without numbers, an item starts at 0 in stock (so it shows on the To-buy list) with a minimum of 1.</div></div>
   <div class="f"><label>Category (for all, optional)</label><div class="chips">${L('groceryCat').map(o=>`<button type="button" data-act="bulkset" data-k="category" data-v="${h(o)}">${ic(o,'')} ${h(o)}</button>`).join('')}</div></div>
   <div class="actions"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="bulkgsave">Add items</button></div>`);
  setTimeout(()=>{const t=$('#bulkg');if(t&&!('ontouchstart' in window))t.focus()},260);
}
/* ---------- meal ingredients → groceries ---------- */
function openPushIng(){
  const ws=weekStart(), we=addDays(ws,6), have={};
  D.Groceries.forEach(g=>have[String(g.item).trim().toLowerCase()]=g);
  const seen={},list=[];
  D.Meals.filter(x=>x.date>=ws&&x.date<=we).forEach(x=>String(x.ingredients||'').split(/[,\n;]/).map(s=>s.trim()).filter(Boolean).forEach(i=>{const k=i.toLowerCase();if(!seen[k]){seen[k]=1;list.push({name:i,g:have[k]})}}));
  if(!list.length) return toast('No ingredients listed in this week\'s meals');
  BULK={ing:list};
  openSheet(`<h3>🛒 Ingredients for this week</h3><p class="hint" style="margin-top:-8px">Ticked items go on the To-buy list. New ones are added to your grocery list.</p>
   <div>${list.map((x,i)=>{const low=x.g&&num(x.g.stock)<=num(x.g.min);const chk=!x.g;return`<label class="ing"><input type="checkbox" id="ing_${i}" ${chk?'checked':''}>
     <span style="flex:1;font-weight:650">${h(x.name)}</span>${!x.g?'<span class="chip warn">new</span>':low?'<span class="chip bad">already on To-buy</span>':`<span class="chip ok">in stock (${num(x.g.stock)})</span>`}</label>`}).join('')}</div>
   <div class="actions" style="margin-top:12px"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="pushyes">Add to To-buy</button></div>`);
}
async function pushIngredients(){
  const picks=BULK.ing.filter((x,i)=>{const el=$('#ing_'+i);return el&&el.checked});
  closeSheet(); if(!picks.length) return;
  const news=picks.filter(x=>!x.g).map(x=>({item:x.name,stock:0,min:1,category:'',notes:'From meal plan'}));
  const olds=picks.filter(x=>x.g&&num(x.g.stock)>num(x.g.min));
  if(news.length) await write('saveRows',['Groceries',news],()=>news.forEach(n=>D.Groceries.push({...n,_row:'new'+Math.random()})));
  for(const x of olds){const v=num(x.g.min);await write('saveRow',['Groceries',x.g._row,{stock:v}],()=>{x.g.stock=v})}
  toast(`🛒 ${picks.length} ingredient${picks.length>1?'s':''} on the To-buy list`);
}
/* ---------- settings: lists ---------- */
const LIST_LABELS={spendCat:'Spending categories',commitCat:'Bill categories',payment:'Payment methods',
  plannerType:'Planner types',vehicles:'Vehicles',vehicleItem:'Vehicle items',homeItem:'Home items',priority:'To-do priorities',taxRelief:'Tax relief categories & limits'};
function openListEditor(k){
  const tax=k==='taxRelief', lim=D.settings.taxLimits||{};
  const text=tax?L('taxRelief').map(n=>`${n} | ${lim[n]||0}`).join('\n'):L(k).join('\n');
  openSheet(`<h3>✏️ ${LIST_LABELS[k]}</h3>
   <div class="f"><label>${tax?'One per line: Category name | limit in RM':'One per line'}</label><textarea id="listed" style="min-height:220px">${h(text)}</textarea>
   <div class="hint">${tax?'Check the current limits on LHDN\'s website each year. ':''}Renaming an item doesn't change entries already saved with the old name.</div></div>
   <div class="actions"><button class="btn ghost" data-act="settings">Back</button><button class="btn" data-act="listsave" data-k="${k}">Save</button></div>`);
}
function openNames(){
  const n=names(), p=(D.settings.people||[]);
  const em=i=>!isDemo?`<div class="f"><label>Person ${i+1} Gmail</label><input type="text" id="em${i+1}" inputmode="email" value="${h((p[i]||{}).email||'')}" placeholder="name@gmail.com"></div>`:'';
  openSheet(`<h3>👫 Names</h3>
   <div class="f"><label>Person 1 (blue)</label><input type="text" id="nm1" value="${h(n[0])}"></div>${em(0)}
   <div class="f"><label>Person 2 (pink)</label><input type="text" id="nm2" value="${h(n[1])}"></div>${em(1)}
   <div class="hint" style="margin-bottom:12px">${!isDemo?'The Gmail tells the app who is using it, so “Paid by” and “Who” are filled in for you. Who may sign in at all is set in the Firestore rules. ':''}Entries already saved under an old name keep it.</div>
   <div class="actions"><button class="btn ghost" data-act="settings">Back</button><button class="btn" data-act="namesave">Save</button></div>`);
}
function taxSummaryText(){
  const y=S.taxY, items=taxItems(y), lim=D.settings.taxLimits||{};
  let t=`Tax relief summary – Year ${y}\n`;
  names().forEach(nm=>{const mine=items.filter(i=>i.who===nm);if(!mine.length)return;t+=`\n== ${nm} ==\n`;
    const cats={};mine.forEach(i=>(cats[i.cat]=cats[i.cat]||[]).push(i));
    Object.entries(cats).forEach(([c,l])=>{const s=l.reduce((a,i)=>a+i.amt,0);t+=`${c}: ${rm(s)}${lim[c]?` (limit ${rm(lim[c])}, claim ${rm(Math.min(s,lim[c]))})`:''}\n`;
      l.forEach(i=>t+=`   - ${i.date?i.date+' ':''}${i.label}: ${rm(i.amt)}${i.receipt?' [receipt: '+i.receipt+']':''}\n`)})});
  return t;
}
/* ---------- Firebase-only settings screens ---------- */
function openBridge(){
  const s=D.settings;
  openSheet(`<h3>📎 Receipts & import (Google Drive)</h3>
   <p class="hint" style="margin-top:-6px">Receipts are saved in your Google Drive through a small Apps Script "bridge". The setup guide (Part C) shows how to get these two values.</p>
   <div class="f"><label>Bridge URL (ends with /exec)</label><input type="text" id="br_url" value="${h(s.bridgeUrl)}" placeholder="https://script.google.com/macros/s/…/exec"></div>
   <div class="f"><label>Secret key</label><input type="text" id="br_key" value="${h(s.bridgeKey)}" placeholder="from setup() in Apps Script"></div>
   <div id="br_msg" class="hint" style="margin-bottom:10px"></div>
   <div class="actions"><button class="btn ghost" data-act="bridgetest">Test</button><button class="btn" data-act="bridgesave">Save</button></div>
   <div class="actions"><button class="btn ghost" data-act="settings">Back</button></div>`);
}
function openImport(){
  const s=D.settings, has=Object.keys(COLS).reduce((a,k)=>a+(D[k]||[]).length,0);
  if(!s.bridgeUrl||!s.bridgeKey) return openSheet(`<h3>⬇️ Import from Google Sheet</h3><p>First set up the bridge under <b>Receipts & import</b>. The same bridge reads your old sheet.</p>
    <div class="actions"><button class="btn ghost" data-act="settings">Back</button><button class="btn" data-act="bridge">Set up bridge</button></div>`);
  openSheet(`<h3>⬇️ Import from Google Sheet</h3>
   <p class="hint" style="margin-top:-6px">Copies everything from your old tracker Google Sheet into Firebase: bills (with this year's ticks), spending, groceries, plans, vehicles, home items, to-dos, meals, names and lists. Do this <b>once</b>.</p>
   ${has?`<div class="demo" style="background:var(--badbg);color:var(--bad)">⚠️ The app already has ${has} entries. Importing again will create duplicates.</div>`:''}
   <div id="im_msg" class="hint" style="margin:8px 0"></div>
   <div class="actions"><button class="btn ghost" data-act="settings">Back</button><button class="btn" data-act="importgo" id="im_btn">Read my sheet</button></div>`);
}
let IMPORT=null;
async function importGo(){
  const msg=$('#im_msg'), btn=$('#im_btn');
  if(!IMPORT){
    msg.textContent='Reading your Google Sheet…'; btn.disabled=true;
    try{const r=await bridge({action:'export'});IMPORT=r.data}catch(e){msg.textContent='⚠️ '+e.message;btn.disabled=false;return}
    const parts=Object.keys(COLS).map(k=>`${k}: ${(IMPORT[k]||[]).length}`).join(' · ');
    msg.innerHTML=`Found <b>${parts}</b>.<br>Tap <b>Import now</b> to copy it into the app.`; btn.textContent='Import now'; btn.disabled=false; return;
  }
  msg.textContent='Importing… keep this open.'; btn.disabled=true;
  try{const n=await importData(IMPORT);IMPORT=null;closeSheet();toast(`✅ Imported ${n} entries`)}
  catch(e){msg.textContent='⚠️ '+(e.message||e);btn.disabled=false}
}
function openAccount(){
  openSheet(`<h3>👤 Account</h3><p>Signed in as <b>${h(USER?USER.email:'')}</b></p>
   <p class="hint">Your data is stored in Firebase and kept on this phone too, so it opens and saves even without signal.</p>
   <div class="actions"><button class="btn ghost" data-act="settings">Back</button><button class="btn danger" data-act="logout">Sign out</button></div>`);
}
/* ===================================================================== notifications */
const DEVICE_ID=(()=>{let id=store.get('device');if(!id){id='d'+Math.random().toString(36).slice(2,10)+Date.now().toString(36);store.set('device',id)}return id})();
const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isStandalone=()=>!!(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
const pushApi=()=>'Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window;
const myPrefs=()=>({bills:true,todos:true,renewals:true,partner:true,hour:9,daysBefore:3,...((D.settings.notify||{})[ME]||{})});
const myDevice=()=>((D.settings.devices||{})[ME]||{})[DEVICE_ID];
function phoneLabel(){const u=navigator.userAgent||'';return /iPhone/.test(u)?'iPhone':/iPad/.test(u)?'iPad':/Android/.test(u)?'Android phone':/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows PC':'This device'}

/** Tell the other person (called after add / pay / done). Never blocks or fails the save. */
function notifyPartner(title,body,tab){
  if(isDemo||!D||!ME||!D.settings.bridgeUrl) return;
  const other=names().find(x=>x!==ME);
  if(!other||!Object.keys((D.settings.devices||{})[other]||{}).length) return;   // partner has no phone registered
  bridge({action:'notify',from:FB.email(),fromName:ME,title,body,tab}).catch(e=>console.warn('notify',e));
}
const ENTRY_LABEL={Spending:s=>`🍔 ${s.desc||s.other||s.category||'Spending'} · ${rm(s.amount)}`,Todo:x=>`✅ ${x.task}${x.who&&x.who!==ME?' (for '+x.who+')':''}`,
  Planner:x=>`📌 ${x.title} · ${nice(x.start)}${x.end&&x.end!==x.start?' – '+nice(x.end):''}`,Commitments:b=>`💳 ${b.item} · ${rm(b.amount)}`,
  Vehicles:r=>`🚗 ${r.asset} · ${r.item} due ${nice(r.due)}`,Home:r=>`🏠 ${r.asset} · ${r.item} due ${nice(r.due)}`};
const TYPE_TAB={Spending:'money',Commitments:'money',Todo:'todo',Planner:'calendar',Vehicles:'due',Home:'due'};
function notifyAdded(type,obj,count){
  const f=ENTRY_LABEL[type]; if(!f) return;
  if(count>1) return notifyPartner(`${ME} added ${count} ${type==='Spending'?'spendings':'entries'}`,`Total ${rm(obj.total||0)}`,TYPE_TAB[type]);
  notifyPartner(`${ME} added`,f(obj),TYPE_TAB[type]);
}

function openNotify(){
  const st=notifStatus(), pr=myPrefs(), s=D.settings, n=names(), other=n.find(x=>x!==ME);
  const otherOn=Object.keys((s.devices||{})[other]||{}).length;
  const tog=(k,lab,sub)=>`<div class="toggle"><span>${lab}<br><span class="hint" style="font-weight:500">${sub}</span></span><button class="sw2 ${pr[k]?'on':''}" data-act="ntog" data-k="${k}"></button></div>`;
  const hours=[...Array(16)].map((_,i)=>i+6);
  const ready=!!(s.bridgeUrl&&s.vapidKey);
  openSheet(`<h3>🔔 Notifications</h3>
   <div class="card" style="box-shadow:none;border:1px solid var(--line);margin-bottom:12px">
     <div style="font-weight:750">${h(phoneLabel())} · ${st.icon} ${h(st.text)}</div>
     <div class="hint" style="margin:4px 0 0">${st.help}</div>
     ${st.action?`<div class="actions" style="margin-top:10px">${st.action}</div>`:''}
   </div>
   ${!ready?`<div class="demo">One-time setup needed (do it once, on one phone): ${!s.bridgeUrl?'connect <b>Receipts & import</b> first, then ':''}follow <b>docs/Notifications_Setup.md</b> and paste the web-push key below.</div>`:''}
   <h2 style="margin-top:4px">What to notify me about</h2>
   <div class="card" style="box-shadow:none;border:1px solid var(--line);padding:6px 14px">
    ${tog('bills','💳 Bill reminders','Before the due day, on the day, and if late')}
    ${tog('todos','✅ To-do reminders','The day before, on the day, and if overdue')}
    ${tog('renewals','🔧 Renewal reminders','Service, insurance, road tax, filter – 14, 7 and 1 day before')}
    ${tog('partner','👫 '+h(other||'Partner')+'’s activity','When '+h(other||'they')+' adds something or pays a bill')}
   </div>
   <div class="grid2" style="margin-top:12px">
    <div class="f"><label>Daily reminder time</label><select id="n_hour">${hours.map(x=>`<option value="${x}" ${x===Number(pr.hour)?'selected':''}>${x<12?x+' am':x===12?'12 pm':(x-12)+' pm'}</option>`).join('')}</select></div>
    <div class="f"><label>Bill reminder</label><select id="n_days">${[1,2,3,5,7].map(x=>`<option value="${x}" ${x===Number(pr.daysBefore)?'selected':''}>${x} day${x>1?'s':''} before</option>`).join('')}</select></div>
   </div>
   <div class="hint" style="margin-top:-4px">${other?`${h(other)}: ${otherOn?'✅ notifications on':'not turned on yet'}`:''}</div>
   <div class="actions"><button class="btn ghost" data-act="settings">Back</button><button class="btn" data-act="nsave">Save</button></div>
   <details style="margin-top:8px"><summary>Advanced · web-push key ${s.vapidKey?'✅':''}</summary>
     <div class="f"><label>Web Push certificate key (from Firebase ▸ Cloud Messaging)</label><input type="text" id="n_vapid" value="${h(s.vapidKey)}" placeholder="B…"></div>
     <div class="actions"><button class="btn ghost" data-act="vapidsave">Save key</button></div></details>`);
}
function notifStatus(){
  if(isDemo) return {icon:'👀',text:'Demo mode',help:'Notifications work in the real app only.'};
  const on=!!myDevice();
  if(isIOS()&&!isStandalone()) return {icon:'📲',text:'Add to Home Screen first',help:'On iPhone, notifications only work in the app opened from the Home Screen icon. In Safari: Share ▸ Add to Home Screen, then open it from the icon and come back here.'};
  if(!pushApi()) return {icon:'⚠️',text:'Not supported',help:'This browser can’t receive notifications. On iPhone you need iOS 16.4 or newer, using the Home Screen app.'};
  if(Notification.permission==='denied') return {icon:'🚫',text:'Blocked',help:isIOS()?'Turn them back on in iPhone Settings ▸ Notifications ▸ Our Tracker.':'Allow notifications for this site in your browser settings.'};
  if(on&&Notification.permission==='granted') return {icon:'✅',text:'On',help:'This phone will get reminders and alerts.',action:'<button class="btn ghost" data-act="ntest">Send test</button><button class="btn danger" data-act="noff">Turn off</button>'};
  return {icon:'🔕',text:'Off',help:'Turn on to get reminders on this phone.',action:'<button class="btn ok" data-act="non">🔔 Turn on notifications</button>'};
}
async function enableNotif(){
  const s=D.settings;
  if(!s.bridgeUrl) return toast('Set up Receipts & import first – notifications are sent through the same bridge');
  if(!s.vapidKey) return toast('Paste the web-push key under Advanced first (see the setup guide)');
  try{
    const perm=await Notification.requestPermission();
    if(perm!=='granted') return toast(perm==='denied'?'Notifications were blocked':'Notifications not allowed'),openNotify();
    toast('Turning on…');
    const token=await FB.pushToken(s.vapidKey);
    if(!token) throw new Error('No token');
    await FBAPI.saveDevice(ME,DEVICE_ID,{token,label:phoneLabel(),email:FB.email(),added:new Date().toISOString()});
    D.settings.devices={...(D.settings.devices||{}),[ME]:{...((D.settings.devices||{})[ME]||{}),[DEVICE_ID]:{token}}};
    toast('✅ Notifications on');openNotify();
  }catch(e){console.warn(e);toast('⚠️ '+(e.code==='unsupported'?'This browser can’t receive notifications':(e.message||e)))}
}
function openWho(){
  if(sheetOpen) return;
  const n=names();
  openSheet(`<h3>Who's using this phone?</h3><p style="color:var(--muted);margin-top:-6px">Used to pre-fill “Paid by” and “Who”. You can change it any time by tapping your initial at the top.</p>
   <div class="choose">${n.map((x,i)=>`<button data-act="setme" data-v="${h(x)}" style="background:var(--p${i+1}bg)"><span>${i?'👩':'👨'}</span>${h(x)}</button>`).join('')}</div>`);
}
function openHol(){
  const H=window.MY_HOLIDAYS, st=holStates();
  openSheet(`<h3>🇲🇾 Holidays on the calendar</h3>
   <p class="hint" style="margin-top:-8px">Public holidays and school holidays differ by state. Pick one or more – this is shared by both of you.</p>
   <div class="f"><label>States</label><div class="chips" id="hol_st">${(H?H.STATES:HOL_DEF).map(x=>`<button class="${st.includes(x)?'on':''}" data-act="holtog" data-v="${h(x)}">${h(x)}</button>`).join('')}</div></div>
   <div class="toggle">Show school holidays<button class="sw2 ${holSchool()?'on':''}" id="hol_sch" data-act="ntog"></button></div>
   <p class="hint">Dates for ${H?H.YEARS.join(' & '):'—'} (from the official JPM & KPM lists). Islamic holidays may move by a day when announced.</p>
   <div class="actions"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="holsave">Save</button></div>`);
}
function openSettings(){
  const n=names();
  openSheet(`<h3>⚙️ Settings</h3>
   <div class="f"><label>I am</label><div class="chips">${n.map(x=>`<button class="${x===ME?'on ':''}${whoCls(x)}" data-act="setme" data-v="${h(x)}">${h(x)}</button>`).join('')}</div></div>
   <div class="list" style="box-shadow:none;border:1px solid var(--line)">
    ${!isDemo?`<div class="row" data-act="account" style="cursor:pointer"><div class="emo">👤</div><div class="main"><div class="t">Account</div><div class="m">${h(USER?USER.email:'')}</div></div><span>›</span></div>`:''}
    <div class="row" data-act="notify" style="cursor:pointer"><div class="emo">🔔</div><div class="main"><div class="t">Notifications</div><div class="m">${myDevice()?'✅ On for this phone':'Reminders & partner alerts'}</div></div><span>›</span></div>
    <div class="row" data-act="bridge" style="cursor:pointer"><div class="emo">📎</div><div class="main"><div class="t">Receipts & import</div><div class="m">${D&&D.settings.bridgeUrl?'✅ Google Drive connected':'Not set up yet'}</div></div><span>›</span></div>
    <div class="row" data-act="importsheet" style="cursor:pointer"><div class="emo">⬇️</div><div class="main"><div class="t">Import from Google Sheet</div><div class="m">One-time copy of your old tracker data</div></div><span>›</span></div>
    <div class="row" data-act="export" style="cursor:pointer"><div class="emo">📤</div><div class="main"><div class="t">Export to Excel</div><div class="m">Download everything as a spreadsheet</div></div><span>›</span></div>
    <div class="row" data-act="holset" style="cursor:pointer"><div class="emo">🇲🇾</div><div class="main"><div class="t">Holidays on the calendar</div><div class="m">${h(holStates().join(', ')||'Off')}${holSchool()?' · public & school':' · public only'}</div></div><span>›</span></div>
    <div class="row" data-act="names" style="cursor:pointer"><div class="emo">👫</div><div class="main"><div class="t">Names</div><div class="m">${h(n.join(' & '))}</div></div><span>›</span></div>
    ${Object.keys(LIST_LABELS).map(k=>`<div class="row" data-act="editlist" data-k="${k}" style="cursor:pointer"><div class="emo">${{spendCat:'🍔',commitCat:'💳',payment:'💳',plannerType:'📌',vehicles:'🚗',vehicleItem:'🔧',homeItem:'🏠',priority:'❗',taxRelief:'🧾'}[k]}</div><div class="main"><div class="t">${LIST_LABELS[k]}</div><div class="m">${h(L(k).slice(0,4).join(', '))}${L(k).length>4?'…':''}</div></div><span>›</span></div>`).join('')}
    <div class="row" data-act="refresh" style="cursor:pointer"><div class="emo">🔄</div><div class="main"><div class="t">Refresh now</div><div class="m">The app also checks for updates every 20 seconds</div></div></div>
    ${D&&D.sheetUrl?`<a class="row" href="${h(D.sheetUrl)}" target="_blank" style="text-decoration:none;color:inherit"><div class="emo">📊</div><div class="main"><div class="t">Open the Google Sheet</div><div class="m">Change names, categories, vehicles in the Settings tab</div></div></a>`:''}
   </div><p style="font-size:12px;color:var(--muted);text-align:center;margin-top:16px">Our Daily Tracker · version ${h(window.APP_VERSION||'?')} (${h(window.APP_DATE||'')})<br>Data in your private Firebase · receipts in Google Drive</p>`);
}

/* ===================================================================== actions */
const ACT={
  tab:d=>{S.tab=d.tab;store.set('tab',d.tab);render();scrollTo(0,0)},
  go:d=>{if(d.tab==='lists')d={...d,tab:'todo'};S.tab=d.tab;if(d.seg){if(d.tab==='lists'){S.listSeg=d.seg;store.set('listSeg',d.seg)}else S.moneySeg=d.seg}store.set('tab',d.tab);render();scrollTo(0,0)},
  fab:()=>{const t=S.tab;if(t==='home')openChooser();else if(t==='calendar')openForm('Planner');
    else if(t==='money')S.moneySeg==='bills'?openForm('Commitments'):openForm('Spending');
    else if(t==='todo'||t==='lists')openForm('Todo');else openChooser(['Vehicles','Home'])},
  add:d=>openForm(d.type),chooser:()=>openChooser(),
  edit:d=>openForm(d.type,d.row),
  close:closeSheet,save:saveForm,del:delForm,
  delyes:d=>{closeSheet();const row=d.row;write('deleteRow',[d.type,row],()=>{D[d.type]=D[d.type].filter(r=>r._row!==row)},'🗑 Deleted')},
  chip:(d,el)=>{FORM.vals[d.k]=FORM.vals[d.k]===d.v?'':d.v;el.parentNode.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===FORM.vals[d.k]));formShow()},
  pickfile:d=>{const i=document.getElementById('file_'+d.k);if(i)i.click()},
  rmfile:d=>{FORM.vals[d.k]='';$('#att_'+d.k).innerHTML=attachHtml(d.k)},
  bill:d=>{const b=D.Commitments.find(x=>x._row===d.row);if(b)openPay(b,d.y?+d.y:tYear(),+d.m)},
  payyes:()=>{if(FORM.uploading)return toast('Please wait – receipt still uploading');
    const {row,y,m}=FORM, a=$('#pay_amt').value, pay={amt:a===''?'':num(a),on:$('#pay_on').value||D.today,receipt:FORM.vals.receipt||'',by:ME||''};closeSheet();
    const wasPaid=!!billPay(D.Commitments.find(x=>x._row===row)||{},y,m), bn=(D.Commitments.find(x=>x._row===row)||{}).item||'a bill';
    write('payBill',[row,y,m,pay],()=>{const b=D.Commitments.find(x=>x._row===row);b.pay={...(b.pay||{}),[ymKey(y,m)]:pay}},'✅ Paid · '+rm(pay.amt));
    if(!wasPaid) notifyPartner(`${ME} paid ${bn}`,`${rm(pay.amt)} · ${MONTHS[m]} ${y}${pay.receipt?' · receipt attached':''}`,'money')},
  unpay:()=>{const {row,y,m}=FORM;closeSheet();
    write('unpayBill',[row,y,m],()=>{const b=D.Commitments.find(x=>x._row===row);if(b.pay)delete b.pay[ymKey(y,m)];if(b.paid&&b.paid[String(y)])b.paid[String(y)][m]=false;if(b.months&&y===tYear())b.months[m]=false},'Marked as not paid')},
  billm:d=>{S.billM=+d.m;render()},
  billy:d=>{S.billY=(S.billY||tYear())+ +d.d;render()},
  mseg:d=>{S.moneySeg=d.s;render()},
  spm:d=>{let m=S.sp.m+ +d.d,y=S.sp.y;if(m<0){m=11;y--}if(m>11){m=0;y++}S.sp={y,m};render()},
  spcat:d=>{S.spCat=S.spCat===d.c?'':d.c;render()},
  spwho:d=>{S.spWho=d.v||'';S.spCat='';render()},
  cal:d=>{let m=S.cal.m+ +d.d,y=S.cal.y;if(m<0){m=11;y--}if(m>11){m=0;y++}S.cal={y,m};render()},
  caltoday:()=>{const t=parse(D.today);S.cal={y:t.getFullYear(),m:t.getMonth()};S.selDay=D.today;render()},
  day:d=>{S.selDay=d.d;const t=parse(d.d);if(t.getMonth()!==S.cal.m)S.cal={y:t.getFullYear(),m:t.getMonth()};render()},
  who:d=>{S.who=d.w;render()},
  gseg:d=>{S.grocSeg=d.s;render()},
  lseg:d=>{S.listSeg=d.s;store.set('listSeg',d.s);render()},
  todof:d=>{S.todoF=d.f;render()},
  todo:d=>{const row=d.row,x=D.Todo.find(r=>r._row===row);if(!x)return;const v=!x.done,on=v?D.today:'';
    write('saveRow',['Todo',row,{done:v,doneOn:on}],()=>{x.done=v;x.doneOn=on},v?'✅ Done!':'Re-opened');
    if(v) notifyPartner(`${ME} finished a task`,`✅ ${x.task}`,'todo')},
  week:d=>{S.weekOff=+d.d===0?0:S.weekOff+ +d.d;render()},
  addmeal:d=>openForm('Meals',null,{date:d.d,meal:d.m}),
  pushing:()=>openPushIng(), pushyes:()=>pushIngredients(),
  taxy:d=>{S.taxY+= +d.d;render()},
  taxcopy:()=>{const t=taxSummaryText();
    openSheet(`<h3>📋 Tax relief summary</h3><div class="f"><textarea id="taxtxt" style="min-height:260px;font-size:12px" readonly>${h(t)}</textarea></div>
    <div class="actions"><button class="btn ghost" data-act="close">Close</button><button class="btn" data-act="taxcopy2">Copy</button></div>`)},
  taxcopy2:()=>{const ta=$('#taxtxt');ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}
    if(navigator.clipboard)navigator.clipboard.writeText(ta.value).then(()=>toast('📋 Copied'),()=>toast(ok?'📋 Copied':'Select the text and copy it manually'));else toast(ok?'📋 Copied':'Select the text and copy it manually')},
  editlist:d=>openListEditor(d.k),
  listsave:d=>{const lines=$('#listed').value.split('\n').map(x=>x.trim()).filter(Boolean);
    const items=d.k==='taxRelief'?lines.map(l=>{const p=l.split('|');return[p[0].trim(),num((p[1]||'').replace(/[^\d.]/g,''))]}):lines;
    if(!items.length)return toast('The list needs at least one item');
    closeSheet();write('saveList',[d.k,items],null,'✅ List updated')},
  names:()=>openNames(),
  namesave:()=>{const a=$('#nm1').value.trim(),b=$('#nm2').value.trim();if(!a||!b)return toast('Both names are needed');
    const old=names();if(ME===old[0])ME=a;else if(ME===old[1])ME=b;store.set('me',ME);closeSheet();write('saveNames',[a,b,($('#em1')||{}).value,($('#em2')||{}).value],null,'✅ Names updated')},
  bulkspend:()=>openBulkSpend(), bulkgroc:()=>openBulkGroc(),
  bulkset:(d,el)=>{BULK[d.k]=BULK[d.k]===d.v?'':d.v;el.parentNode.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===BULK[d.k]))},
  bulkadd:()=>{BULK.rows.push({amount:'',desc:'',category:BULK.rows[BULK.rows.length-1].category});$('#bulkrows').insertAdjacentHTML('beforeend',bulkRowHtml(BULK.rows[BULK.rows.length-1],BULK.rows.length-1));
    const ins=$('#bulkrows').querySelectorAll('input[type=number]');ins[ins.length-1].focus()},
  bulkrm:d=>{BULK.rows.splice(+d.i,1);if(!BULK.rows.length)BULK.rows.push({amount:'',desc:'',category:'Food'});$('#bulkrows').innerHTML=BULK.rows.map(bulkRowHtml).join('')},
  bulksave:()=>{const rows=BULK.rows.filter(r=>num(r.amount)>0);if(!rows.length)return toast('Enter at least one amount');if(!BULK.date)return toast('Pick a date');
    const objs=rows.map(r=>({date:BULK.date,amount:num(r.amount),desc:r.desc.trim(),category:r.category,paidBy:BULK.paidBy,payment:BULK.payment}));
    closeSheet();write('saveRows',['Spending',objs],()=>objs.forEach(o=>D.Spending.push({...o,_row:'new'+Math.random()})),`✅ ${objs.length} added · ${rm(objs.reduce((a,o)=>a+o.amount,0))}`);
    notifyAdded('Spending',objs.length>1?{total:objs.reduce((a,o)=>a+o.amount,0)}:objs[0],objs.length)},
  bulkgsave:()=>{const lines=$('#bulkg').value.split('\n').map(x=>x.trim()).filter(Boolean);if(!lines.length)return toast('Type at least one item');
    const have=new Set(D.Groceries.map(g=>String(g.item).trim().toLowerCase()));let dup=0;
    const objs=lines.map(l=>{const p=l.split(',').map(x=>x.trim());return{item:p[0],stock:p[1]!==undefined&&p[1]!==''?num(p[1]):0,min:p[2]!==undefined&&p[2]!==''?num(p[2]):1,category:BULK.category||''}})
      .filter(o=>{if(!o.item)return false;if(have.has(o.item.toLowerCase())){dup++;return false}have.add(o.item.toLowerCase());return true});
    if(!objs.length)return toast('All those items are already on your list');
    closeSheet();write('saveRows',['Groceries',objs],()=>objs.forEach(o=>D.Groceries.push({...o,_row:'new'+Math.random()})),`✅ ${objs.length} added${dup?` · ${dup} already listed`:''}`)},
  done:d=>openDone(d.type,d.row),
  sw:(d,el)=>{el.classList.toggle('on');$('#dn_next').style.display=el.classList.contains('on')?'':'none'},
  doneyes:d=>{if(FORM&&FORM.uploading)return toast('Please wait – receipt still uploading');
    const row=d.row,type=d.type,a=$('#dn_actual').value,on=$('#dn_sw').classList.contains('on'),nd=on?$('#dn_due').value:'',ne=on?$('#dn_est').value:'',rc=FORM?FORM.vals.receipt:'';closeSheet();
    write('markDone',[type,row,a,nd,ne,rc],()=>{const r=D[type].find(x=>x._row===row);r.status='Done';r.actual=a;r.receipt=rc;r.doneOn=D.today;r.doneBy=ME||'';if(nd)D[type].push({...r,_row:'new',due:nd,est:ne,status:'Pending',actual:'',receipt:'',doneOn:'',doneBy:''})},nd?'✅ Done · next one scheduled':'✅ Marked done');
    {const r=D[type].find(x=>x._row===row);if(r)notifyPartner(`${ME} completed`,`${type==='Home'?'🏠':'🚗'} ${r.asset} · ${r.item}${a?' · '+rm(a):''}`,'due')}},
  hday:d=>{S.homeDay=d.d;render()},
  addplan:d=>openForm('Planner',null,{start:d.d}),
  bar:d=>{S.barDay=S.barDay===d.d?'':d.d;render()},
  attall:()=>{S.attAll=!S.attAll;render()},
  notify:()=>openNotify(),
  non:()=>enableNotif(),
  noff:async()=>{try{await FBAPI.saveDevice(ME,DEVICE_ID,null);await FB.pushOff()}catch(e){}
    if(D.settings.devices&&D.settings.devices[ME])delete D.settings.devices[ME][DEVICE_ID];toast('🔕 Off for this phone');openNotify()},
  ntest:async()=>{const d=myDevice();if(!d)return;toast('Sending…');
    try{await bridge({action:'testpush',name:ME,token:d.token});toast('📨 Sent – it should arrive in a few seconds')}catch(e){toast('⚠️ '+e.message)}},
  ntog:(d,el)=>{el.classList.toggle('on')},
  nsave:()=>{const pr={};document.querySelectorAll('#sheetin [data-act=ntog]').forEach(b=>pr[b.dataset.k]=b.classList.contains('on'));
    pr.hour=num($('#n_hour').value);pr.daysBefore=num($('#n_days').value);
    closeSheet();write('saveNotify',[ME,pr],()=>{D.settings.notify={...(D.settings.notify||{}),[ME]:pr}},'✅ Notification settings saved')},
  vapidsave:()=>{const k=$('#n_vapid').value.trim();if(k&&!/^B[A-Za-z0-9_-]{60,}$/.test(k))return toast('That doesn\u2019t look like a web-push key (it starts with B and is ~88 characters)');
    write('saveVapid',[k],()=>{D.settings.vapidKey=k},'✅ Key saved');setTimeout(openNotify,300)},
  setme:d=>{ME=d.v;store.set('me',ME);closeSheet();render();if(!isDemo)FBAPI.claimMe(d.v).catch(()=>{})},
  settings:()=>openSettings(),
  holset:()=>openHol(),
  holtog:(d,el)=>el.classList.toggle('on'),
  holsave:()=>{const st=[...document.querySelectorAll('#hol_st button.on')].map(b=>b.dataset.v),sc=$('#hol_sch').classList.contains('on');
    closeSheet();write('saveHol',[st,sc],()=>{D.settings.holStates=st;D.settings.holSchool=sc},'✅ Holidays updated')},
  refresh:()=>{closeSheet();if(!isDemo)return toast('🔄 Live sync is on – changes appear automatically');refresh().then(()=>toast('🔄 Up to date'))},
  login:()=>FB.login().catch(e=>{
    const c=e&&e.code||'';
    if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request') return toast('Sign-in cancelled');
    if(c==='auth/unauthorized-domain') return toast('⚠️ Add this website in Firebase ▸ Authentication ▸ Settings ▸ Authorized domains');
    openSheet(`<h3>Sign-in was blocked</h3>
      ${c==='auth/popup-blocked'?`<p>The Google sign-in window was blocked.</p>
      <p><b>iPhone:</b> Settings ▸ Apps ▸ Safari ▸ turn off <b>Block Pop-ups</b>, then come back and tap Sign in again.<br><b>Android:</b> tap ⋮ ▸ Settings ▸ Site settings ▸ Pop-ups ▸ Allow.</p>`
      :`<p>This browser can't complete Google sign-in${inAppBrowser()?' (it looks like the browser inside WhatsApp / another app)':''}.</p>
      <p>Open the link in <b>Safari</b> (iPhone) or <b>Chrome</b> (Android) and sign in there. In WhatsApp: long-press the link ▸ <b>Open in Safari</b>.</p>`}
      <p class="hint">Details: ${h(c||e.message||e)}</p>
      <div class="actions"><button class="btn" data-act="close">OK</button></div>`);
  }),
  logout:()=>{if(sheetOpen)closeSheet();if(isDemo)return toast('Demo mode – nothing to sign out of');FB.logout()},
  account:()=>openAccount(), bridge:()=>openBridge(), importsheet:()=>openImport(), importgo:()=>importGo(),
  bridgetest:async()=>{const u=$('#br_url').value.trim(),k=$('#br_key').value.trim(),m=$('#br_msg');m.textContent='Testing…';
    try{await bridge({action:'ping'},u,k);m.innerHTML='<b class="green">✅ Connected to Google Drive</b>'}catch(e){m.innerHTML='<b class="red">'+h(e.message)+'</b>'}},
  bridgesave:()=>{const u=$('#br_url').value.trim(),k=$('#br_key').value.trim();
    if(u&&!/^https:\/\/script\.google\.com\/.+\/exec$/.test(u))return toast('The URL should start with https://script.google.com and end with /exec');
    closeSheet();write('saveBridge',[u,k],null,'✅ Saved')},
  export:()=>{toast('Preparing Excel file…');exportExcel().catch(e=>toast('⚠️ '+e.message))}
};
document.addEventListener('click',e=>{if(e.target.closest('a[href]'))return;const el=e.target.closest('[data-act]');if(!el)return;const a=ACT[el.dataset.act];if(a){e.preventDefault();a(el.dataset,el,e)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheetOpen)closeSheet();if(e.key==='Enter'&&sheetOpen&&e.target.tagName==='INPUT'&&e.target.type!=='file'){e.preventDefault();e.target.blur()}});   // Enter never saves – only the Add/Save button does; in a one-line box it just closes the keyboard
let _tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(_tt);_tt=setTimeout(()=>t.classList.remove('on'),2200)}

/* ===================================================================== demo backend (only used outside Google) */
const MOCK=(()=>{
  const T=new Date(),t=iso(T),dd=n=>addDays(t,n),y=T.getFullYear(),m=T.getMonth();
  const paidTo=k=>Array.from({length:12},(_,i)=>i<m||(i===m&&k));
  let db={tz:'Asia/Kuala_Lumpur',sheetUrl:'',
   settings:{names:['Fikri','Wife'],lists:{paidBy:['Fikri','Wife','Joint'],who:['Fikri','Wife','Both'],
    commitCat:['Utilities','Car Loan','Motorcycle Loan','House','Insurance','Internet / Phone','Subscription','Groceries (monthly)','Savings','Other'],
    groceryCat:['Rice & Grains','Dry Goods','Fresh','Frozen','Drinks','Snacks','Toiletries','Cleaning','Baby / Kids','Other'],
    spendCat:['Food','Drinks','Groceries','Petrol','Toll / Parking','Shopping','Entertainment','Health','Gifts','Other'],
    payment:['Cash','Debit Card','Credit Card','eWallet','Online Transfer'],plannerType:['Work','Off Day','Vacation','Plan','Appointment','Family'],
    vehicles:['Car','Motorcycle'],vehicleItem:['Service','Insurance','Road Tax','Repair','Tyres','Battery','Other'],
    homeItem:['Water Filter (Anways)','Aircond Service','Gas Cylinder','Other'],status:['Pending','Done'],months:MONTHS,
    taxRelief:TAX_LIST.map(t=>t[0]),
    priority:['High','Normal','Low'],meal:['Breakfast','Lunch','Dinner']},
   taxLimits:Object.fromEntries(TAX_LIST)},
   Commitments:[
    {_row:5,item:'TNB Electricity',category:'Utilities',amount:180,dueDay:15,paidBy:'Fikri',notes:'',months:paidTo(false)},
    {_row:6,item:'Air Selangor',category:'Utilities',amount:35,dueDay:20,paidBy:'Fikri',notes:'',months:paidTo(false)},
    {_row:7,item:'Unifi',category:'Internet / Phone',amount:139,dueDay:5,paidBy:'Wife',notes:'',months:paidTo(true)},
    {_row:8,item:'Car Loan',category:'Car Loan',amount:850,dueDay:7,paidBy:'Fikri',notes:'Maybank',months:paidTo(true),end:(y+2)+'-03'},
    {_row:9,item:'Motorcycle Loan',category:'Motorcycle Loan',amount:220,dueDay:10,paidBy:'Fikri',notes:'',months:paidTo(false)},
    {_row:10,item:'Groceries budget',category:'Groceries (monthly)',amount:800,dueDay:1,paidBy:'Joint',notes:'',months:paidTo(true)},
    {_row:11,item:'Medical card (Takaful)',category:'Insurance',amount:1800,dueDay:3,paidBy:'Fikri',notes:'Paid yearly',months:paidTo(true),freq:'Yearly',dueMonth:MONTHS[m],tax:'Education & medical insurance',claimBy:'Fikri'},
    {_row:12,item:'Car insurance',category:'Insurance',amount:1450,dueDay:15,paidBy:'Fikri',notes:'',months:Array(12).fill(false),freq:'Yearly',dueMonth:MONTHS[(m+3)%12]}],
   Groceries:[
    {_row:5,item:'Rice 10kg',category:'Rice & Grains',stock:1,min:1,unit:'bag',price:32,notes:''},
    {_row:6,item:'Cooking Oil 5kg',category:'Dry Goods',stock:2,min:1,unit:'bottle',price:30,notes:''},
    {_row:7,item:'Eggs',category:'Fresh',stock:0,min:1,unit:'tray',price:13,notes:''},
    {_row:8,item:'Milo 2kg',category:'Drinks',stock:1,min:1,unit:'pack',price:38,notes:''},
    {_row:9,item:'Dishwashing Liquid',category:'Cleaning',stock:3,min:1,unit:'bottle',price:6.5,notes:''},
    {_row:10,item:'Chicken',category:'Frozen',stock:2,min:1,unit:'kg',price:11,notes:''}],
   Spending:[
    {_row:5,date:dd(-4),category:'Food',desc:'Nasi lemak breakfast',amount:18.5,paidBy:'Fikri',payment:'eWallet'},
    {_row:6,date:dd(-3),category:'Drinks',desc:'Coffee',amount:14,paidBy:'Wife',payment:'Debit Card'},
    {_row:7,date:dd(-2),category:'Petrol',desc:'Car petrol',amount:60,paidBy:'Fikri',payment:'Credit Card'},
    {_row:8,date:dd(-1),category:'Food',desc:'Dinner out',amount:72,paidBy:'Joint',payment:'Credit Card'},
    {_row:9,date:t,category:'Shopping',desc:'Household bits',amount:45.9,paidBy:'Wife',payment:'eWallet'},
    {_row:10,date:dd(-1),category:'Shopping',desc:'Laptop for work',amount:2899,paidBy:'Wife',payment:'Credit Card',tax:'Lifestyle (books, gadgets, internet, courses)',claimBy:'Wife',receipt:'https://drive.google.com/'},
    {_row:11,date:dd(-2),category:'Health',desc:'Dental scaling',amount:180,paidBy:'Fikri',payment:'Debit Card',tax:'Medical (self/spouse/child, incl. dental, check-up)',claimBy:'Fikri'},
    {_row:12,date:dd(-3),category:'Entertainment',desc:'Gym membership',amount:150,paidBy:'Fikri',payment:'Online Transfer',tax:'Lifestyle – sports & gym',claimBy:'Fikri',receipt:'https://drive.google.com/'},
    {_row:13,date:dd(-2),category:'Other',other:'Haircut',desc:'',amount:25,paidBy:'Fikri',payment:'Cash'},
    {_row:14,date:dd(-1),category:'Other',other:'Donation',desc:'Masjid Jumaat',amount:50,paidBy:'Joint',payment:'Online Transfer'}].filter(s=>s.date.startsWith(ym(y,m))),
   Todo:[
    {_row:5,task:'Renew passport',who:'Fikri',due:dd(-1),priority:'High',done:false,notes:'',doneOn:''},
    {_row:6,task:'Fix kitchen sink',who:'Both',due:dd(2),priority:'Normal',done:false,notes:'Call plumber',doneOn:''},
    {_row:7,task:'Buy birthday gift for Mak',who:'Wife',due:dd(6),priority:'Normal',done:false,notes:'',doneOn:''},
    {_row:8,task:'Book car service',who:'Fikri',due:'',priority:'Low',done:false,notes:'',doneOn:''},
    {_row:9,task:'Pay school fees',who:'Wife',due:dd(-3),priority:'High',done:true,notes:'',doneOn:dd(-3)}],
   Meals:[
    {_row:5,date:t,meal:'Breakfast',dish:'Roti canai',ingredients:'',cook:'',notes:''},
    {_row:6,date:t,meal:'Dinner',dish:'Ayam masak merah',ingredients:'chicken, tomato puree, onion, chilli, rice',cook:'Wife',notes:''},
    {_row:7,date:dd(1),meal:'Lunch',dish:'Spaghetti bolognese',ingredients:'spaghetti, minced beef, tomato, onion, cheese',cook:'Fikri',notes:''},
    {_row:8,date:dd(2),meal:'Dinner',dish:'Ikan bakar',ingredients:'fish, sambal, lime, rice',cook:'Both',notes:''}],
   Planner:[
    {_row:5,start:t,end:'',who:'Both',type:'Plan',title:'Groceries run',notes:''},
    {_row:6,start:t,end:dd(4),who:'Fikri',type:'Work',title:'Day shift',notes:''},
    {_row:7,start:dd(1),end:dd(3),who:'Wife',type:'Work',title:'Office',notes:''},
    {_row:8,start:dd(5),end:'',who:'Wife',type:'Off Day',title:'Off',notes:''},
    {_row:9,start:dd(7),end:'',who:'Both',type:'Family',title:'Family lunch',notes:''},
    {_row:10,start:dd(12),end:dd(16),who:'Both',type:'Vacation',title:'Holiday trip',notes:''},
    {_row:11,start:dd(9),end:'',who:'Fikri',type:'Appointment',title:'Dentist 3pm',notes:''}],
   Vehicles:[
    {_row:5,asset:'Car',item:'Service',due:dd(15),est:350,actual:'',status:'Pending',extra:85000,notes:''},
    {_row:6,asset:'Car',item:'Insurance',due:dd(100),est:1450,actual:'',status:'Pending',extra:'',notes:''},
    {_row:7,asset:'Car',item:'Road Tax',due:dd(100),est:90,actual:'',status:'Pending',extra:'',notes:''},
    {_row:8,asset:'Motorcycle',item:'Service',due:dd(-2),est:80,actual:'',status:'Pending',extra:22000,notes:''},
    {_row:9,asset:'Motorcycle',item:'Road Tax',due:dd(178),est:30,actual:'',status:'Pending',extra:'',notes:''},
    {_row:10,asset:'Car',item:'Repair',due:dd(-33),est:200,actual:185,status:'Done',extra:'',notes:'Brake pads'}],
   Home:[
    {_row:5,asset:'Water Filter (Anways)',item:'Replace',due:dd(36),est:280,actual:'',status:'Pending',extra:6,notes:''},
    {_row:6,asset:'Aircond Service',item:'Service',due:dd(58),est:150,actual:'',status:'Pending',extra:6,notes:'2 units'}]};
  for(const k of Object.keys(db))if(Array.isArray(db[k]))db[k].forEach(r=>r._row=String(r._row));
  db.Commitments.forEach(r=>{r.paid={[String(y)]:r.months}});
  ['Spending','Commitments'].forEach(k=>db[k].forEach(r=>{if(r.tax&&TAX_OLD[r.tax])r.tax=TAX_OLD[r.tax]}));
  {const tnb=db.Commitments.find(r=>r.item==='TNB Electricity');tnb.pay={};if(m>0){tnb.pay[y+'-'+String(m).padStart(2,'0')]={amt:212.4,on:'',receipt:'https://drive.google.com/',by:'Fikri'}}}
  const out=()=>{db.today=iso(new Date());db.syncedAt=Date.now();return JSON.parse(JSON.stringify(db))};
  return {
    getData:out,
    saveRow:(n,row,obj)=>{if(row){Object.assign(db[n].find(r=>r._row===row),obj)}else{const r=Math.max(4,...db[n].map(x=>x._row))+1;db[n].push({...obj,_row:String(r),months:n==='Commitments'?Array(12).fill(false):undefined})}return out()},
    deleteRow:(n,row)=>{db[n]=db[n].filter(r=>r._row!==row);return out()},
    saveBridge:(u,k)=>{db.settings.bridgeUrl=u;db.settings.bridgeKey=k;return out()},
    claimMe:()=>out(),
    saveNotify:(n,pr)=>{db.settings.notify={...(db.settings.notify||{}),[n]:pr};return out()},
    saveDevice:()=>out(),saveVapid:(k)=>{db.settings.vapidKey=k;return out()},
    saveHol:(st,sc)=>{db.settings.holStates=st;db.settings.holSchool=!!sc;return out()},
    payBill:(row,yy,mm,pay)=>{const b=db.Commitments.find(r=>r._row===row);b.pay={...(b.pay||{}),[yy+'-'+String(mm+1).padStart(2,'0')]:pay};return out()},
    unpayBill:(row,yy,mm)=>{const b=db.Commitments.find(r=>r._row===row);if(b.pay)delete b.pay[yy+'-'+String(mm+1).padStart(2,'0')];if(b.paid&&b.paid[String(yy)])b.paid[String(yy)][mm]=false;return out()},
    saveRows:(n,objs)=>{objs.forEach(o=>{const r=Math.max(4,...db[n].map(x=>x._row))+1;db[n].push({...o,_row:String(r),months:n==='Commitments'?Array(12).fill(false):undefined})});return out()},
    uploadReceipt:(name,mime,b64)=>'https://drive.google.com/file/demo-'+Date.now(),
    saveList:(k,items)=>{if(k==='taxRelief'){db.settings.lists.taxRelief=items.map(i=>i[0]);db.settings.taxLimits={};items.forEach(i=>db.settings.taxLimits[i[0]]=i[1])}else db.settings.lists[k]=items;return out()},
    saveNames:(a,b)=>{db.settings.names=[a,b];db.settings.lists.paidBy=[a,b,'Joint'];db.settings.lists.who=[a,b,'Both'];return out()},
    toggleBill:(row,mi,v)=>{db.Commitments.find(r=>r._row===row).months[mi]=v;return out()},
    markDone:(n,row,a,nd,ne,rc)=>{const r=db[n].find(x=>x._row===row);r.status='Done';r.actual=a;r.doneOn=iso(new Date());r.doneBy=ME||'';if(rc)r.receipt=rc;if(nd){const nr=Math.max(...db[n].map(x=>+x._row))+1;db[n].push({...r,_row:String(nr),due:nd,est:ne||r.est,actual:'',status:'Pending',receipt:'',doneOn:'',doneBy:'',extra:n==='Home'?r.extra:''})}return out()}
  };
})();

renderChrome();
if(isDemo) refresh();
else{
  $('#main').innerHTML=loadingHtml('Connecting…');
  if(window.FB) startFB();
  else{window.addEventListener('fb-ready',startFB,{once:true});window.addEventListener('fb-error',e=>showFbError(e.detail),{once:true})}
}
/* ---------- open the right tab when a notification is tapped ---------- */
function openTabFromHash(){const t=(location.hash||'').slice(1);if(['home','calendar','money','todo','due'].includes(t)){S.tab=t;store.set('tab',t);if(D)render();try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}}}
openTabFromHash();
if('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.type==='open-tab'){location.hash=e.data.tab;openTabFromHash()}});
/* ---------- updates: when a new version is published, show a banner ---------- */
function showUpdateBanner(){
  if($('#updbar')) return;
  const b=document.createElement('div');b.id='updbar';b.className='updbar';
  b.innerHTML='✨ A new version is available <button data-act="reload">Update</button>';
  document.body.appendChild(b);
}
ACT.reload=()=>location.reload();
if('serviceWorker' in navigator&&location.protocol==='https:'){
  navigator.serviceWorker.register('sw.js').then(reg=>{
    const hadController=!!navigator.serviceWorker.controller;
    const watch=w=>w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&hadController)showUpdateBanner()});
    if(reg.waiting&&hadController) showUpdateBanner();
    reg.addEventListener('updatefound',()=>watch(reg.installing));
    const check=()=>reg.update().catch(()=>{});
    setInterval(check,30*60*1000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  }).catch(()=>{});
}
