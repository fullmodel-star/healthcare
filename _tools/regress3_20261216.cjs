/** 2026-12-16 第三輪：02–08、HUB、共用核心的回歸測試（對整包 dist 測，九支同網域）
 *  先跑 build.ps1，再 node _tools/regress3_20261216.cjs ；測線上：--url=https://health-family.fullmodel.workers.dev ；測別包：--root=資料夾
 *  AI 不會被呼叫。 */
const pp=require('../../../../04_管理工具/09_體驗評分/node_modules/puppeteer-core');
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const arg=k=>(process.argv.find(x=>x.startsWith('--'+k+'='))||'').slice(k.length+3);const ROOT=path.resolve(arg('root')||path.resolve(__dirname,'../../dist'));
const W=ms=>new Promise(r=>setTimeout(r,ms));let pass=0,fail=0;
const ok=(n,c,x)=>{c?pass++:fail++;console.log((c?'  ok   ':'  FAIL ')+n+(x!==undefined&&!c?'  '+JSON.stringify(x).slice(0,900):''))};
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
(async()=>{
let B=arg('url').replace(/\/$/,''),srv;
if(!B){srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});r.end(d)})});await new Promise(r=>srv.listen(0,'127.0.0.1',r));B='http://127.0.0.1:'+srv.address().port}
const b=await pp.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--lang=zh-TW','--mute-audio']});const errs=[];
const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const KEY={healthsenior:'sanGaoState',healthkids:'growTreeState',healthfem:'rhythmState',healthwater:'waterState',healthsit:'sitState',healthglu:'gluState',healthstretch:'stretchState'};
async function open(c,app,tz){const p=await c.newPage();p.app=app;await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});if(!tz&&app==='healthsit'&&new Date().getHours()<3)tz='Pacific/Auckland';/*凌晨跑時「兩小時前」是昨天，App 換日會歸零*/if(tz)await p.emulateTimezone(tz);p.dlg=[];p.accept=true;p.on('dialog',async d=>{p.dlg.push(d.message());p.accept?await d.accept():await d.dismiss()});p.errs=[];p.on('pageerror',e=>{p.errs.push(e.message);errs.push(app+' '+e.message)});await p.goto(B+'/'+app+'/',{waitUntil:'load'});return p}
async function fresh(app,state,x={},tz){const c=await b.createBrowserContext();const p=await open(c,app,tz);const s={['hf_welcome_'+app]:'1',...x};if(state)s[KEY[app]]=state;await p.goto(B+'/hub/manifest.json');await p.evaluate(s=>{localStorage.clear();for(const k in s)localStorage.setItem(k,typeof s[k]==='string'?s[k]:JSON.stringify(s[k]))},s);await p.goto(B+'/'+app+'/',{waitUntil:'load'});await W(1300);p.ctx=c;p.app=app;return p}
const ST=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}'),KEY[p.app]);const PF=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('hcProfile')||'{}'));
const nav=async(p,i)=>{await p.evaluate(i=>nav(i,document.querySelector(`.nav-item[data-page="${i}"]`)),i);await W(350)};
const txt=(p,s)=>p.evaluate(s=>{const e=document.querySelector(s);return e?(e.tagName==='INPUT'?e.value:e.innerText).replace(/\s+/g,' ').trim():null},s);
const set=(p,id,v)=>p.evaluate((id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},id,String(v));
const toast=p=>p.evaluate(()=>document.getElementById('toast-wrap')?.innerText||'');
const imp=async(p,d,sel='#imp')=>{const f=path.join(os.tmpdir(),'hc3_'+process.pid+'.json');fs.writeFileSync(f,typeof d==='string'?d:JSON.stringify(d));await (await p.$(sel)).uploadFile(f);await W(450);const t=await toast(p);await W(1500);return t};
const G=async(n,f)=>{console.log('['+n+']');try{await f()}catch(e){ok(n+' 測試中斷',false,(e.stack||e.message).slice(0,900))}};
const GOOD={healthsenior:{profile:{bpSys:130,bpDia:80},bp:[{sys:120,dia:78,time:day(-1)+'T08:00'}],weight:[{date:day(-1),value:60}],meds:[],medLog:{},labs:[],glucose:[]},
 healthkids:{children:[{id:'a',name:'小樹',sex:'f',birth:'2022-01-01',records:[{date:'2024-01-01',height:86,weight:12}]}],currentId:'a',settings:{}},
 healthfem:{profile:{avgCycle:28,avgPeriod:5,mode:'normal',lmp:null},periods:[{start:day(-10),end:day(-6)}],logs:{}},
 healthwater:{goal:2000,cup:250,logs:{[day(0)]:[{t:'08:00',ml:333,ts:1}]},reminder:{on:false,intervalMin:60,startH:9,endH:21},settings:{}},
 healthsit:{intervalMin:45,startH:0,endH:23,on:true,lastStand:Date.now(),sessions:{[day(0)]:3},remindCount:0,settings:{}},
 healthglu:{profile:{name:'',gluF:130,gluP:180},glucose:[{value:123,timing:'fasting',time:day(-1)+'T08:00'}]},
 healthstretch:{log:{[day(-1)]:{stretch:true,strength:false}},weights:{},settings:{sound:true,vibrate:true}}};
const BAD={healthsenior:{profile:null,bp:[null,{sys:'150',dia:'95'},{sys:'140',dia:'90',time:day(-2)+'T08:00'}],weight:[{value:'abc'},{date:day(-1),value:'61.5'}],meds:[{name:'甲'},{},{name:'乙',id:"x');window.__x=1//",times:'08:00'}],medLog:[],labs:[{hba1c:'7'}],glucose:{}},
 healthkids:{children:[null,{id:1,name:5,birth:'x'},{id:'a',name:'小樹',sex:'f',birth:'2022-01-01',records:{},symptoms:'x',vaccines:null}],currentId:'zz',settings:null},
 healthfem:{profile:null,periods:[null,{start:'bad'},{start:day(-10),end:day(-20)},{start:day(-10)}],logs:{bad:{},[day(0)]:{symptoms:'x',temp:'36.5',flow:'9',note:5}}},
 healthwater:{goal:'abc',cup:null,logs:{x:[],[day(0)]:[null,{ml:'250'},{t:'08:00',ml:100,ts:2}],[day(-1)]:'x'},reminder:'x',settings:null},
 healthsit:{intervalMin:'x',sessions:{[day(0)]:'3',[day(-1)]:{}},lastStand:Date.now()+9e9,remindCount:'x',on:1},
 healthglu:{profile:null,glucose:[null,{value:'abc'},{value:'150',timing:'fasting'},{value:'140',timing:'zz',time:day(-1)+'T08:00'}]},
 healthstretch:{log:{bad:1,[day(0)]:5,[day(-1)]:{completed:true}},weights:{squat:'abc'},settings:null}};

await G('七支：壞備份、匯錯檔、存不進去、兩個分頁',async()=>{for(const a of Object.keys(KEY)){
 let p=await fresh(a,BAD[a]);const pages=await p.$$eval('.nav-item[data-page]',e=>e.map(x=>x.dataset.page));for(const i of pages)await nav(p,i);const len=await p.evaluate(()=>{const t=document.querySelector('.page.active')?.innerText||'';return /NaN|undefined|Invalid Date/.test(document.body.innerText)?-1:t.length});
 ok(a+' 資料壞掉也能開、每頁都能看',!p.errs.length&&len>20&&!(await p.evaluate(()=>window.__x)),[p.errs,len]);
 p=await fresh(a,GOOD[a]);const before=await ST(p);let t=await imp(p,{foo:1,hello:[]});ok(a+' 匯錯檔擋下',JSON.stringify(await ST(p))===JSON.stringify(before)&&t.includes('原本的資料沒有動'),[t]);
 t=await imp(p,GOOD[a==='healthwater'?'healthglu':'healthwater']);ok(a+' 別支 App 的備份擋下並說是哪一支',t.includes(a==='healthwater'?'血糖日記':'喝水提醒')&&JSON.stringify(await ST(p))===JSON.stringify(before),t);
 p.dlg.length=0;await imp(p,GOOD[a]);ok(a+' 正確備份匯得進、只問一次',p.dlg.length===1&&!p.errs.length,p.dlg);
 const q=await open(p.ctx,a);await W(900);await p.bringToFront();await p.evaluate(()=>{STATE.__mark=1;persist()});await W(300);await q.bringToFront();await W(400);await q.evaluate(()=>{STATE.__two=1;persist()});await W(200);const s=await ST(q);ok(a+' 兩個分頁輪流存不互蓋',s.__mark===1&&s.__two===1,Object.keys(s));
 t=await q.evaluate(()=>{Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError')};persist();HC.toast('已記錄','ok');return document.getElementById('toast-wrap').innerText});ok(a+' 存不進去會明講',t.includes('沒有存起來')&&!t.includes('已記錄'),t);await p.ctx.close()}});

await G('血壓日記',async()=>{let p=await fresh('healthsenior',{...GOOD.healthsenior,bp:[],weight:[]},{hcProfile:{weightKg:60,heightCm:170,name:'甲'}});
 ok('家族體重只帶一次',(await ST(p)).weight.length===1);await p.evaluate(()=>delWt(0));await p.reload();await W(1000);ok('全刪掉後重開不會再長出來',(await ST(p)).weight.length===0);
 await nav(p,'p5');await set(p,'set-height','');await p.evaluate(()=>saveProfile());await p.reload();await W(1000);ok('清空身高重開不會復活',!(await ST(p)).profile.height&&!(await PF(p)).heightCm);
 const names=await p.evaluate(()=>JSON.stringify(MEDDB));for(const [g,w] of [['雅脈 Olmetec','雅施達 Olmetec'],['康肯 Concor','汰脈穩 Concor'],['悅您定 Renitec','益穩定 Renitec'],['怡妥 Ezetrol','易夕 Ezetrol'],['洛脂 Lopid','康你脂 Lopid']])ok('藥名 '+g,names.includes(g)&&!names.includes(w));
 p=await fresh('healthsenior',{...GOOD.healthsenior,meds:[{id:'m1',name:'雅施達 Olmetec (Olmesartan)',dose:'',times:['08:00']}]});await nav(p,'p3');ok('舊的錯藥名會提醒對照藥袋',(await p.evaluate(()=>document.getElementById('p3').innerText)).includes('對照藥袋'));
 p=await fresh('healthsenior',{...GOOD.healthsenior,bp:[{sys:190,dia:125,time:day(-20)+'T08:00'}]});ok('20 天前的高血壓不再一直警報',!/119|急診/.test(await txt(p,'#p1')),await txt(p,'#p1'))});

await G('成長樹',async()=>{const birth=day(-400);const kid={id:'a',name:'小樹',sex:'f',birth,records:[],vaccines:{},symptoms:[{id:'s',date:day(-340),type:'fever',temp:38.5,flags:[],note:''}]};let p=await fresh('healthkids',{children:[kid],currentId:'a',settings:{vacAdvance:7}});
 ok('兩個月大時的發燒，長大後仍顯示就醫',await p.evaluate(()=>evalSymptom(curChild(),curChild().symptoms[0]).level)==='urgent');
 const ics=await p.evaluate(()=>{let r;const o=HC.downloadICS;HC.downloadICS=e=>{r=e};exportVaccineICS();HC.downloadICS=o;return r});ok('行事曆：過期的排到明天、提前天數照設定',ics.every(e=>e.date>=day(0))&&ics.some(e=>e.alarm==='-P7D')&&!ics.some(e=>e.alarm==='-P14D'),ics.slice(0,3));
 p=await fresh('healthkids',{children:[kid],currentId:'a',settings:{}},{},'America/Los_Angeles');ok('美國時區加月份不會少一天',await p.evaluate(()=>addMonths('2026-01-15',1))==='2026-02-15')});

await G('她的節奏',async()=>{const S=(pr={},o={})=>({profile:{avgCycle:28,avgPeriod:5,mode:'normal',lmp:null,...pr},periods:[],logs:{},...o});
 let p=await fresh('healthfem',S({mode:'pregnant',lmp:day(-70)},{periods:[{start:day(-70),end:day(-66)}]}));await nav(p,'p2');ok('孕期月曆不標預測經期與排卵',await p.evaluate(()=>{for(let i=-45;i<60;i++)if(/pred|fert|ov/.test(dayClass(HC.dateOffset(i))||''))return false;return true}));ok('孕期不列下次月經',(await txt(p,'#p2')).includes('孕期模式中，不預測'));
 ok('產檢 14 次',await p.evaluate(()=>PRENATAL.filter(x=>x.label.includes('次產檢')).length)===14&&await p.evaluate(()=>[8,12,16,20,24,28,30,32,34,36,37,38,39,40].every(w=>PRENATAL.some(x=>x.w===w&&x.label.includes('次產檢')))));
 await p.evaluate(()=>{localStorage.setItem('fem_privacy_mode','1')});await p.evaluate(()=>{togglePrivacyMode(true)});await nav(p,'p1');ok('隱私模式首頁不露出懷孕',!/孕|產檢|胎/.test(await txt(p,'#p1')),await txt(p,'#p1'));
 p=await fresh('healthfem',S({mode:'pregnant',lmp:day(-300)}));ok('超過 42 週會問是否已生產',(await txt(p,'#p1')).includes('寶寶出生了嗎'));
 p=await fresh('healthfem',S({avgCycle:21},{periods:[{start:day(-2),end:null}]}));ok('週期短的人經期中不說機率低',await p.evaluate(()=>safeStatus(4,0).label).then(x=>x.includes('易孕期')));ok('一般週期第 2 天仍是生理期',await (await fresh('healthfem',S({},{periods:[{start:day(-1),end:null}]}))).evaluate(()=>safeStatus(2,0).label)==='生理期');
 p=await fresh('healthfem',S({},{periods:[{start:day(-10),end:day(-6)}]}),{hcProfile:{weightKg:55}});await p.evaluate(d=>calPick(d),day(-3));await W(400);ok('從月曆點進去是那一天',await txt(p,'#log-date')===day(-3));await nav(p,'p1');await nav(p,'p3');ok('再按記錄回到今天',await txt(p,'#log-date')===day(0));
 await p.evaluate(()=>{setMood(MOODS[0]);saveLog()});await W(300);let g=(await ST(p)).logs[day(0)];ok('只記心情不會多一筆體重',g&&g.weight==null,g);
 await nav(p,'p3');await set(p,'in-temp',365);await p.evaluate(()=>saveLog());ok('體溫 365 擋下',(await ST(p)).logs[day(0)].temp==null);
 await set(p,'in-temp','');await set(p,'in-weight',56);await p.evaluate(()=>saveLog());await p.evaluate(d=>calPick(d),day(-5));await W(400);await set(p,'in-weight',50);await p.evaluate(()=>saveLog());ok('補記舊體重不蓋掉目前體重',(await PF(p)).weightKg===56,await PF(p));
 p.accept=false;p.dlg.length=0;const n=(await ST(p)).periods.length;await p.evaluate(d=>markPeriodStart(d),day(-1));ok('太近的經期會先問',p.dlg.length===1&&(await ST(p)).periods.length===n);ok('緊急避孕說明要處方',await p.evaluate(()=>document.documentElement.innerHTML.includes('需醫師處方')&&!document.documentElement.innerHTML.includes('至藥局取得緊急避孕')))});

await G('喝水與久坐',async()=>{let p=await fresh('healthwater',GOOD.healthwater);await p.evaluate(()=>addWater(100));await W(200);const q=await open(p.ctx,'healthwater');await W(900);await q.evaluate(()=>addWater(200));await W(300);await p.bringToFront();await W(400);await p.evaluate(()=>{const b=[...document.querySelectorAll('#toast-wrap button')].pop();b&&b.click()});await W(300);ok('另一頁記過後，復原只拿掉自己那杯',(await ST(p)).logs[day(0)].map(r=>r.ml).join()==='333,200',(await ST(p)).logs);
 p=await fresh('healthsit');const t0=(await ST(p)).lastStand;await W(1200);await p.reload();await W(700);ok('重新整理不會重新計時',t0&&(await ST(p)).lastStand===t0,t0);
 const M=60000;p=await fresh('healthsit',{...GOOD.healthsit,intervalMin:30,lastStand:Date.now()-100*M,remindCount:3});await p.evaluate(()=>setInt(90));ok('改間隔後提醒次數跟著重算',(await ST(p)).remindCount===1,(await ST(p)).remindCount);
 p=await fresh('healthsit',{...GOOD.healthsit,lastStand:Date.now()-120*M},{sitLastAlive:String(Date.now()-100*M)});ok('關掉很久再開會問剛才有沒有離開',await p.$eval('#away-card',e=>e.style.display)!=='none');
 p=await fresh('healthsit',{...GOOD.healthsit,lastStand:Date.now()-5*M},{sitLastAlive:String(Date.now()-2*M)});ok('剛關掉馬上開不打擾',await p.$eval('#away-card',e=>e.style.display)==='none')});

await G('血糖日記',async()=>{let p=await fresh('healthglu',GOOD.healthglu,{glu_post_rem_target:String(Date.now()-1000)});ok('有紀錄顯示 123',(await txt(p,'#p1-glu')).includes('123'));await p.evaluate(()=>delRecord(0));await nav(p,'p1');ok('刪光後首頁不留舊數字',!(await txt(p,'#p1')).includes('123')&&(await txt(p,'#p1-glu-sub')).includes('尚無紀錄'),await txt(p,'#p1-glu'));
 await nav(p,'p2');await p.evaluate(()=>setGluTiming('post'));await p.evaluate(()=>{const e=document.getElementById('in-glu-time');const d=new Date(Date.now()-40*60000-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);e.value=e.dataset.auto=d});await set(p,'in-glu',150);await p.evaluate(()=>saveGlu());await W(300);const g=(await ST(p)).glucose[0];ok('時間沒改過就記現在',Math.abs(new Date(g.time)-Date.now())<120000,g);ok('量完飯後血糖，提醒就取消',await p.evaluate(()=>localStorage.getItem('glu_post_rem_target'))===null);
 await nav(p,'p4');await set(p,'set-glu-f',1300);await p.evaluate(()=>saveProfile('set-glu-f'));ok('目標 1300 不合理，維持原本的目標',(await ST(p)).profile.gluF<=400&&(await ST(p)).profile.gluF>=60);
 ok('睡前 180 標示與判斷一致',await p.evaluate(()=>gluClass(180,'bed').t).then(x=>x.includes('≥180')))});

await G('伸展運動',async()=>{let p=await fresh('healthstretch',{...GOOD.healthstretch,settings:{}},{stretch_ack:'1'});const s=await p.evaluate(()=>[STATE.settings.sound,STATE.settings.vibrate]);ok('舊備份沒有聲音設定時＝開',s[0]===true&&s[1]===true,s);
 const n=await p.evaluate(()=>{let n=0;const A=window.AudioContext;window.AudioContext=class extends A{constructor(){super();n++}};for(let i=0;i<5;i++)beep();return n});ok('連響五次只開一個音效',n===1,n);
 const d=await p.evaluate(async()=>{startSession('stretch');beginPlayer();paused=false;const a=endAt;const c=window.confirm;window.confirm=()=>{const t=Date.now();while(Date.now()-t<1500);return false};exitSession();window.confirm=c;return endAt-a});ok('確認視窗開著時倒數停住',d>=1400,d)});

await G('入口頁與全家族備份',async()=>{let p=await fresh('hub',null,{hcProfile:{name:'甲',heightCm:170,weightKg:60},gluState:GOOD.healthglu,googleApiKey:'AQ.testtesttest12'});await p.evaluate(()=>{loadBasic();document.getElementById('hb-height').value='';saveBasic()}).catch(()=>{});ok('清空身高真的清掉',!('heightCm' in await PF(p))&&(await PF(p)).name==='甲',await PF(p));
 const j=await p.evaluate(async()=>{let bl;const o=URL.createObjectURL;URL.createObjectURL=x=>{bl=x;return o.call(URL,x)};HC.exportAllFamilyData();return bl.text()});ok('備份不含 AI 金鑰',!j.includes('AQ.test'));
 const keep=await p.evaluate(()=>localStorage.getItem('gluState'));let t=await imp(p,{stores:{gluState:'壞掉'}},'#hub-import-file');ok('壞的全家族備份擋下',await p.evaluate(()=>localStorage.getItem('gluState'))===keep,t);p.dlg.length=0;await imp(p,{stores:{gluState:{...GOOD.healthglu,glucose:[]}}},'#hub-import-file');ok('全家族還原先問再做',p.dlg.length===1&&JSON.parse(await p.evaluate(()=>localStorage.getItem('gluState'))).glucose.length===0,p.dlg);
 const q=await fresh('healthglu',GOOD.healthglu);await imp(q,{stores:{gluState:{...GOOD.healthglu,glucose:[{value:99,timing:'fasting',time:day(-1)+'T07:00'}]}}});ok('單支 App 也能吃全家族備份',(await ST(q)).glucose[0].value===99);
 await q.evaluate(()=>navigator.serviceWorker.ready);await W(2000);await q.goto(B+'/hub/',{waitUntil:'load'});await q.evaluate(()=>navigator.serviceWorker.ready);await W(2000);await q.setOfflineMode(true);await q.evaluate(()=>document.querySelector('a[href*="healthglu"]').click());await W(2000);ok('離線從入口能開開過的 App',q.url().includes('/healthglu/'),q.url());await q.setOfflineMode(true);await q.goto(B+'/hub/',{waitUntil:'load'}).catch(()=>{});await W(800);await q.evaluate(()=>document.querySelector('a[href*="healthsit"]').click());await W(900);ok('離線沒開過的擋下說明',q.url().includes('/hub/')&&(await toast(q)).includes('離線'),[q.url(),await toast(q)])});
ok('操作期間沒有程式錯誤',!errs.length,[...new Set(errs)]);
console.log(`\n通過 ${pass}，失敗 ${fail}`);await b.close();srv?.close();process.exit(fail?1:0)})();
