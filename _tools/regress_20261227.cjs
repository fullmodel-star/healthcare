/** 2026-12-27 健康家族整體檢視（GPT Astra 檢視、Sol 修）重點回歸：對整包 dist 測
 *  先跑 build.ps1，再 node _tools/regress_20261227.cjs ；測線上：--url=https://health-family.fullmodel.workers.dev */
const pp=require('D:/App專案/04_管理工具/09_體驗評分/node_modules/puppeteer-core');
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../../dist');const W=ms=>new Promise(r=>setTimeout(r,ms));let pass=0,fail=0;
const ok=(n,c,x)=>{c?pass++:fail++;console.log((c?'  ok   ':'  FAIL ')+n+(x!==undefined&&!c?'  '+JSON.stringify(x).slice(0,300):''))};
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
(async()=>{
let B=(process.argv.find(x=>x.startsWith('--url='))||'').slice(6).replace(/\/$/,''),srv;
if(!B){srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d)})});await new Promise(r=>srv.listen(0,'127.0.0.1',511,r));B='http://127.0.0.1:'+srv.address().port}
const b=await pp.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--lang=zh-TW','--mute-audio']});const errs=[];
async function open(app,seed,q=''){const c=await b.createBrowserContext(),p=await c.newPage();await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});p.dlg=[];p.yes=true;
 p.on('dialog',async d=>{p.dlg.push(d.message());p.yes?await d.accept():await d.dismiss()});p.on('pageerror',e=>errs.push(app+': '+e.message));
 await p.goto(B+'/healthcare/manifest.json');await p.evaluate(s=>{localStorage.clear();for(const k in s)localStorage.setItem(k,typeof s[k]==='string'?s[k]:JSON.stringify(s[k]))},{['hf_welcome_'+app]:'1',hf_senior_mode:'0',healthDemoDismissed:'1',gluMigrated:'1',...seed});
 await p.goto(B+'/'+(app==='hub'?'':app+'/')+q,{waitUntil:'load'});await W(2300);return p}
const G=async(n,f)=>{console.log('['+n+']');try{await f()}catch(e){ok(n+' 測試中斷',false,e.message)}};
const LS=(p,k)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),k);
const backup=p=>p.evaluate(async()=>{let bl=null;const o=URL.createObjectURL;URL.createObjectURL=x=>{bl=x;return o.call(URL,x)};HC.exportAllFamilyData();await new Promise(r=>setTimeout(r,300));URL.createObjectURL=o;return bl?bl.text():''});
const restore=(p,t)=>p.evaluate(t=>{HC.importAllFamilyData(new File([t],'b.json',{type:'application/json'}))},t).then(()=>W(3500));
const water={goal:2000,cup:250,logs:{[day(0)]:[{t:'00:01',ml:300,ts:Date.now()-1000}]},reminder:{on:false,intervalMin:60,startH:9,endH:21},settings:{}};

await G('全家備份',async()=>{let p=await open('hub',{hcProfile:{heightCm:9999,sex:'m'},waterState:water,sitState:'{壞掉',googleApiKey:'AQ.secretsecret'});
 const t=await backup(p);ok('一支壞掉、身高不合理仍能備份其他資料',t.includes('waterState')&&t.includes('300')&&!t.includes('壞掉'),t.slice(0,200));ok('備份不含不合理身高',!t.includes('9999'));ok('備份不含 AI 金鑰',!t.includes('secretsecret'));
 p=await open('healthwater',{});await restore(p,t);ok('備份還原得回來',(await LS(p,'waterState'))?.logs?.[day(0)]?.[0]?.ml===300,await LS(p,'waterState'));
 p=await open('healthwater',{waterState:water});await restore(p,'{"x":1}');ok('不是備份檔就不動原資料',(await LS(p,'waterState')).logs[day(0)][0].ml===300)});

await G('血壓',async()=>{const p=await open('healthsenior',{seniorSimple:'0',sanGaoState:{profile:{bpSys:130,bpDia:80},bp:[],weight:[],meds:[],medLog:{}}});
 const v=await p.evaluate(()=>[[88,58],[110,55],[89,70],[90,60],[118,76],[125,75],[135,85],[185,100]].map(x=>bpClass(...x).t));
 ok('偏低會標偏低',v.slice(0,3).every(x=>x==='偏低'),v);ok('90/60 起不算偏低，其他分級不變',v[3]==='正常'&&v[4]==='正常'&&v[5]==='血壓升高'&&v[6]==='高血壓第一期'&&v[7].includes('危急'),v);
 ok('糖化血色素三段',await p.evaluate(()=>hba1cClass(5.6).t==='一般範圍'&&hba1cClass(6).t.includes('前期')&&hba1cClass(6.5).t.includes('就醫')));
 p.yes=false;await p.evaluate(()=>chooseBpPhoto());ok('拍照先問同不同意傳給 Google',p.dlg.some(x=>x.includes('Google')));ok('不同意就不能辨識',await p.evaluate(()=>!bpPhotoConsent))});

await G('疫苗',async()=>{const kid=birth=>({growTreeState:{children:[{id:'a',name:'小樹',sex:'f',birth,records:[],vaccines:{}}],cur:'a',activeId:'a'}});
 let p=await open('healthkids',kid(day(-1100)));let r=await p.evaluate(()=>vaccineSchedule(STATE.children[0]).filter(o=>o.v.id.startsWith('rota')).map(o=>[o.st.k,needsVaccineReminder(o)]));
 ok('三歲的輪狀病毒不再標逾期、不提醒',r.length>0&&r.every(x=>x[0]==='agedOut'&&!x[1]),r);
 p=await open('healthkids',kid(day(-75)));r=await p.evaluate(()=>vaccineSchedule(STATE.children[0]).filter(o=>o.v.id.startsWith('rota')).map(o=>o.st.k));ok('兩個多月大仍會提醒',r.length>0&&!r.includes('agedOut'),r)});

await G('體溫排卵',async()=>{const s=day(-20),logs={};for(let i=0;i<20;i++)logs[day(-20+i)]={temp:i<12?36.3:36.7};const p=await open('healthfem',{rhythmState:{profile:{avgCycle:28,avgPeriod:5,mode:'normal',lmp:null},periods:[{start:s,end:day(-16)}],logs}});
 const o=await p.evaluate(()=>ovInfo());ok('體溫升高前一天＝排卵日',o&&o.method==='bbt'&&o.date===day(-9),o)});

await G('喝水',async()=>{let p=await open('healthwater',{waterState:{...water,goal:2000,logs:{[day(-1)]:[{t:'08:00',ml:2000}],[day(0)]:[]}}});
 ok('昨天達標算連續 1 天',await p.evaluate(()=>streakDays()===1));await p.evaluate(()=>{setGoal(3000);persist()});ok('調高目標不改寫昨天的達標',await p.evaluate(()=>streakDays()===1));
 p=await open('healthwater',{waterState:water},'?add=250');ok('網址帶水量不會自動記',(await LS(p,'waterState')).logs[day(0)].length===1);await p.click('#shortcut-confirm');await W(300);ok('按確認才記一筆',(await LS(p,'waterState')).logs[day(0)].length===2)});

await G('久坐',async()=>{const p=await open('healthsit',{sitState:{intervalMin:45,startH:0,endH:23,on:true,lastStand:Date.now()-60000,sessions:{},remindCount:0,settings:{}}});
 const r=await p.evaluate(()=>{const a=STATE.lastStand;snoozeSit(10);return[STATE.lastStand===a,STATE.snoozeUntil>=a+55*60000-1000]});ok('延後提醒不改久坐起算時間',r[0]&&r[1],r)});

await G('血糖',async()=>{const p=await open('healthglu',{gluState:{profile:{name:'',gluF:130,gluP:180},glucose:[]}});
 const v=await p.evaluate(()=>({low:gluClass(50,'random'),l2:gluClass(65,'fasting'),hi:gluClass(320,'post'),ex:gluClass(620,'random'),fa:gluClass(130,'fasting'),po:gluClass(170,'post')}));
 ok('嚴重低血糖：叫不醒不要餵、打 119',v.low.edu.includes('不要餵食')&&v.low.edu.includes('119')&&v.low.edu.includes('15 克'));ok('偏低也有吞不下去的處置',v.l2.edu.includes('不要餵食'));
 ok('300 以上再量並聯絡醫師',v.hi.edu.includes('聯絡醫師'));ok('600 以上立即就醫',v.ex.edu.includes('立即就醫'));ok('不下診斷',!JSON.stringify(v).includes('診斷門檻'));ok('飯後 170 在目標 180 內',v.po.t==='在目標內',v.po);
 await p.evaluate(()=>{nav('p2',document.querySelector('.nav-item[data-page=p2]'));document.getElementById('in-glu').value='120.5';saveGlu()});ok('小數不會被偷偷改掉存進去',!((await LS(p,'gluState'))?.glucose||[]).length)});

await G('伸展',async()=>{const p=await open('healthstretch',{});
 const r=await p.evaluate(()=>{ACTIVE_MODE='stretch';ACTIVE_STEPS=STEPS;ACTIVE_VARIANT='full';beginPlayer();for(let i=0;i<STEPS.length;i++)stepNext(true);return Object.keys(STATE.log).length});ok('一路跳過不算完成',r===0,r)});

await G('健康管理',async()=>{const st=(pr,o={})=>({healthAppState:{profile:{height:170,weight:65,age:28,sex:'m',actFactor:1.375,goal:'lose',waterGoal:2000,sleepGoal:7.5,goalWeight:null,goalDate:null,...pr},meals:{},weightRecords:[{date:day(0),weight:pr.weight||65,time:'07:00'}],exerciseRecords:[],sleepRecords:[],waterLogs:[],...o}});
 let p=await open('healthcare',st({age:15}));ok('未滿 18 歲選減重不扣熱量',await p.evaluate(()=>calcTDEE()===maintenanceTDEE()));ok('未滿 18 歲不套成人 BMI',await p.evaluate(()=>bmiInfo(22).t.includes('兒童青少年')));
 p=await open('healthcare',st({},{exerciseRecords:[{id:1,date:day(0),name:'散步',duration:60,cal:100,intensity:'light'},{id:2,date:day(0),name:'跑步',duration:30,cal:300,intensity:'high'}]}));ok('輕度不算、激烈一分抵兩分',await p.$eval('#p6-wk-ex',e=>e.textContent)==='60',await p.$eval('#p6-wk-ex',e=>e.textContent))});

ok('全程沒有程式錯誤',!errs.length,errs);console.log(`\n${pass} 過、${fail} 敗`);await b.close();srv&&srv.close();process.exit(fail?1:0)})();
