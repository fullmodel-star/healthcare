/* =============================================================
   health-core · 共用核心邏輯（健康產品家族）
   來源：旗艦款 healthcare 抽取並泛化。四支 App 共用。
   用法：每支 App 先 <script src="core.js"> 再寫自己的邏輯。
   全域命名空間：HC.*   （避免污染各 App 變數）
   ============================================================= */
const HC = (function () {
  'use strict';

  /* ---------- 日期（一律本機時區，避免 UTC 把台灣清晨算成昨天）---------- */
  function ymd(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  function todayStr(){ return ymd(new Date()); }
  // 「YYYY-MM-DD」一律當本機日期解讀：new Date('2026-12-01') 會被當成 UTC，人在美洲時整組日期會少一天
  function date(s){ const m=typeof s==='string'&&/^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m?new Date(+m[1],+m[2]-1,+m[3]):new Date(s); }
  // 讀回存檔／備份時的檢查：日期格式正確、數字在範圍內（字串數字也收）；不合格回 false／null
  function okDate(s){ if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const d=date(s); return !isNaN(d.getTime()) && ymd(d)===s; }
  function numIn(v,lo,hi){ const n=(typeof v==='string'&&v.trim()!=='')?Number(v):v; return (typeof n==='number'&&isFinite(n)&&n>=lo&&n<=hi)?n:null; }
  function fmtDate(d){ const dt=d?date(d):new Date(); return dt.toLocaleDateString('zh-TW',{month:'long',day:'numeric',weekday:'short'}); }
  function dateOffset(n,from){ const d=from?date(from):new Date(); d.setDate(d.getDate()+n); return ymd(d); }
  function daysBetween(a,b){ return Math.round((date(b)-date(a))/86400000); }
  // 從生日算「幾歲幾個月」與總月數
  function ageFrom(birthISO){
    if(!okDate(birthISO) || birthISO>todayStr()) return {months:0,years:0,remMonths:0,days:0,valid:false};
    const b=date(birthISO), n=new Date();
    let months=(n.getFullYear()-b.getFullYear())*12+(n.getMonth()-b.getMonth());
    if(n.getDate()<b.getDate()) months--;
    return { months:Math.max(0,months), years:Math.floor(months/12), remMonths:months%12,
             days:daysBetween(birthISO, todayStr()) };
  }

  /* ---------- 數字動畫 ---------- */
  const _animations=new WeakMap();
  function animateNum(el, to, opts){
    if(!el) return; const o=opts||{};
    const duration=o.duration||400, decimals=o.decimals||0;
    const fmt=o.format||(v=>v.toLocaleString());
    const token={}; _animations.set(el,token);
    const finalText=fmt(decimals?+to.toFixed(decimals):Math.round(to));
    const from=parseFloat((el.textContent||'').replace(/[^0-9.\-]/g,''))||0;
    if(from===to){ el.textContent=finalText; return; }
    let done=false; const start=performance.now();
    function tick(t){ if(done || _animations.get(el)!==token)return;
      const p=Math.min((t-start)/duration,1); const eased=1-Math.pow(1-p,3);
      const v=from+(to-from)*eased;
      el.textContent=p===1?finalText:fmt(decimals?+v.toFixed(decimals):Math.round(v));
      if(p<1) requestAnimationFrame(tick); else done=true;
    }
    requestAnimationFrame(tick);
    setTimeout(()=>{ if(!done && _animations.get(el)===token){ el.textContent=finalText; done=true; } }, duration+150);
  }

  /* ---------- Toast ---------- */
  function ensureToastWrap(){
    let w=document.getElementById('toast-wrap');
    if(!w){ w=document.createElement('div'); w.id='toast-wrap'; w.className='toast-wrap'; document.body.appendChild(w); }
    ['alert','status'].forEach(role=>{
      if(w.querySelector('[role="'+role+'"]')) return;
      const live=document.createElement('div'); live.className='hc-live'; live.setAttribute('role',role); w.appendChild(live);
    });
    return w;
  }
  if(document.body) ensureToastWrap(); else document.addEventListener('DOMContentLoaded',ensureToastWrap);
  function toast(msg, type='ok', duration=2400){
    if(_saveFail && type!=='warn') return; // 這一下根本沒存成功，別再跳「已記錄」
    const wrap=ensureToastWrap();
    const live=wrap.querySelector(type==='warn'?'[role="alert"]':'[role="status"]');
    live.textContent='';
    const t=document.createElement('div'); t.className='toast toast-'+type; t.setAttribute('aria-hidden','true');
    const icon=type==='warn'?'alert-triangle':type==='info'?'info-circle':'circle-check';
    t.innerHTML='<i class="ti ti-'+icon+'" aria-hidden="true"></i><span>'+_famEsc(msg)+'</span>';
    wrap.appendChild(t);
    setTimeout(()=>{ live.textContent=msg; t.classList.add('show'); },20);
    setTimeout(()=>{ t.classList.remove('show'); setTimeout(()=>t.remove(),260); }, duration);
  }

  /* ---------- 儲存（每支 App 傳自己的 key；純本機 localStorage）---------- */
  const _st={key:null,target:null,defaults:'{}',raw:null,fix:null,show:null,dirty:false,pending:false,day:ymd(new Date()),hid:0};
  let _saveFail=false;
  function _isObj(o){ return !!o && typeof o==='object' && !Array.isArray(o); }
  function load(key, target){
    _st.key=key; _st.target=target; _st.defaults=JSON.stringify(target);
    try{ const s=localStorage.getItem(key); _st.raw=s; if(s){ const d=JSON.parse(s); if(_isObj(d)) Object.assign(target, d); } }catch(e){}
    return target;
  }
  // 回傳有沒有真的存進去；失敗時同一下的「已記錄」提示不會出現
  function save(key, obj){
    try{ const s=JSON.stringify(obj); localStorage.setItem(key, s); if(key===_st.key){ _st.raw=s; _st.dirty=false; } return true; }
    catch(e){ toast('儲存空間不足，剛才的變更沒有存起來','warn',5000); _saveFail=true; setTimeout(()=>{ _saveFail=false; },0); return false; }
  }
  /* 同一支 App 開兩個分頁、或放著過夜再回來（2026-12-16）：
     以前各分頁各拿一份舊資料，後存的會把另一頁剛記的蓋掉；畫面也停在昨天。
     HC.watch(整理資料的函式, 換頁時重畫的函式)：別頁改過資料就先讀進來，跨日或離開 5 分鐘以上再重畫目前這頁。
     正在填的表單（_st.dirty）只更新資料、不重畫，免得打到一半被清掉。 */
  function watch(fix, show){ _st.fix=fix; _st.show=show; }
  function _pull(){
    if(!_st.key || !_st.fix) return false;
    let raw; try{ raw=localStorage.getItem(_st.key); }catch(e){ return false; }
    if(raw===_st.raw) return false;
    if(raw===null){ location.reload(); return false; }
    let d; try{ d=JSON.parse(raw); }catch(e){ return false; }
    if(!_isObj(d)) return false;
    const t=_st.target; Object.keys(t).forEach(k=>delete t[k]);
    Object.assign(t, JSON.parse(_st.defaults), d); _st.raw=raw;
    const dirty=_st.dirty; try{ _st.fix(); }catch(e){} _st.dirty=dirty;
    return true;
  }
  function _resume(){
    const changed=_pull(); const today=todayStr();
    const stale=_st.day!==today || (_st.hid && Date.now()-_st.hid>300000);
    if(!document.hidden) _st.hid=0;
    if(changed || stale) _st.pending=true;
    _redrawPending();
  }
  function _redrawPending(){
    if(!_st.pending) return;
    if(_st.dirty || !_st.show || _nav.layers.length) return;
    try{ _st.show(_navCur()); _st.day=todayStr(); _st.pending=false; }catch(e){}
  }
  window.addEventListener('storage', e=>{ if(e.key===null || e.key===_st.key) _resume(); });
  window.addEventListener('pageshow', e=>{ if(e.persisted) _resume(); });
  document.addEventListener('visibilitychange', ()=>{ if(document.hidden) _st.hid=Date.now(); else _resume(); });
  setInterval(()=>{ if(!document.hidden && _st.day!==todayStr()) _resume(); }, 30000);
  document.addEventListener('input', e=>{ if(e.target && e.target.closest && e.target.closest('.page')) _st.dirty=true; }, true);
  document.addEventListener('click', e=>{ if(e.target && e.target.closest && e.target.closest('.page .pick-btn,.page .chip,.page .stepper-btn')) _st.dirty=true; }, true);

  function exportData(key, filename){
    const data=localStorage.getItem(key)||'{}';
    const blob=new Blob([data],{type:'application/json'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download=(filename||key)+'-backup-'+todayStr()+'.json';
    a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    toast('已匯出備份','ok');
  }
  /* 備份檔檢查：每支 App 的資料長相不同，拿錯檔案就擋下來，不覆蓋原本的紀錄 */
  const STORES={
    healthAppState:['健康管理', d=>_isObj(d.profile)&&_isObj(d.meals)],
    sanGaoState:['血壓日記', d=>Array.isArray(d.bp)],
    growTreeState:['成長樹', d=>Array.isArray(d.children)],
    rhythmState:['她的節奏', d=>Array.isArray(d.periods)],
    waterState:['喝水提醒', d=>_isObj(d.logs)&&('goal' in d||'cup' in d)&&!Array.isArray(d.periods)],
    sitState:['久坐提醒', d=>_isObj(d.sessions)&&'intervalMin' in d],
    gluState:['血糖日記', d=>Array.isArray(d.glucose)&&!Array.isArray(d.bp)],
    stretchState:['伸展運動', d=>_isObj(d.log)&&(_isObj(d.weights)||_isObj(d.settings))]
  };
  function _whose(d){ return Object.keys(STORES).find(k=>{ try{ return STORES[k][1](d); }catch(e){ return false; } })||null; }
  function _asObj(v){ if(typeof v==='string'){ try{ v=JSON.parse(v); }catch(e){ return null; } } return _isObj(v)?v:null; }
  function importData(key, file, onDone, opts){
    const r=new FileReader();
    const no=m=>toast(m+'，原本的資料沒有動','warn',5000);
    r.onerror=()=>no('檔案讀不出來');
    r.onload=e=>{
      let d; try{ d=JSON.parse(String(e.target.result).replace(/^\uFEFF/,'')); }catch(err){ no('這不是備份檔，或檔案已損壞'); return; }
      if(_isObj(d) && _isObj(d.stores)){ d=_asObj(d.stores[key]); if(!d){ no('這份家族備份裡沒有這支 App 的資料'); return; } }
      if(!_isObj(d) || !Object.keys(d).length){ no('這份備份是空的'); return; }
      if(STORES[key] && !STORES[key][1](d)){ const w=_whose(d); no(w?('這是「'+STORES[w][0]+'」的備份，請到那支 App 匯入'):'這不是這支 App 的備份檔'); return; }
      if(!(opts&&opts.asked) && localStorage.getItem(key) && !confirm('匯入會覆蓋這支 App 目前的所有紀錄，無法復原。確定匯入？')) return;
      try{ localStorage.setItem(key, JSON.stringify(d)); }catch(err){ no('儲存空間不足，匯入失敗'); return; }
      toast('匯入成功，重新載入…','ok'); setTimeout(()=>location.reload(),700); if(onDone)onDone();
    };
    r.readAsText(file);
  }
  function clearData(key){ if(!confirm('確定清除本 App 所有資料？此動作無法復原。')) return; localStorage.removeItem(key); location.reload(); }

  /* ---------- 全家族一鍵資料備份與還原 ---------- */
  const _fontKeys=['hf_senior_mode','hcBigFont','hs_simple','hg_simple'];
  function _validFont(v){ return v==='0' || v==='1'; }
  function exportAllFamilyData(){
    try {
      const backup = {
        version: 1,
        exportedAt: new Date().toISOString(),
        family: 'health-family',
        stores: {}
      };
      for(const k of Object.keys(STORES)){
        const v=localStorage.getItem(k);
        if(v===null) continue;
        const d=_asObj(v);
        if(!d || !STORES[k][1](d)){
          toast('「'+STORES[k][0]+'」的資料讀不出來，這份備份不含它','warn',5000);
          continue;
        }
        backup.stores[k]=v;
      }
      const profile=getProfile();
      if(Object.keys(profile).length) backup.stores.hcProfile=JSON.stringify(profile);
      for(const k of _fontKeys){
        const v=localStorage.getItem(k);
        if(_validFont(v)) backup.stores[k]=v;
      }
      if(!Object.keys(backup.stores).length){ toast('沒有可備份的資料','warn',5000); return; }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {type:'application/json'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'health-family-backup-' + todayStr() + '.json';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
      try{ localStorage.setItem('hf_last_backup', todayStr()); }catch(e){}
      toast('全家族資料備份成功！（不含 AI 金鑰，換手機要重填）','ok',3600);
    } catch(e) {
      toast('匯出備份失敗','warn');
    }
  }

  function importAllFamilyData(file, onDone){
    const r = new FileReader();
    const no = m => toast(m+'，原本的資料沒有動', 'warn', 5000);
    r.onerror = () => no('檔案讀不出來');
    r.onload = e => {
      let json; try{ json = JSON.parse(String(e.target.result).replace(/^\uFEFF/,'')); }catch(err){ no('這不是備份檔，或檔案已損壞'); return; }
      const known = Object.keys(STORES);
      const stores = _isObj(json) ? (_isObj(json.stores) ? json.stores : ([...known,'hcProfile',..._fontKeys].some(k=>k in json) ? json : null)) : null;
      if(!stores){ const w = _isObj(json) && _whose(json); no(w ? ('這是「'+STORES[w][0]+'」單支 App 的備份，請到那支 App 匯入') : '這不是全家族備份檔'); return; }
      const has = known.filter(k => k in stores);
      for(const k of has){
        const d=_asObj(stores[k]);
        if(!d || !STORES[k][1](d)){ no('「'+STORES[k][0]+'」的資料格式不正確'); return; }
      }
      const restore={};
      for(const k of has) restore[k]=stores[k];
      if('hcProfile' in stores){
        const p=_asObj(stores.hcProfile);
        if(!p){ no('家族基本資料格式不正確'); return; }
        _invalidProfileFields(p).forEach(k=>delete p[k]);
        if(Object.keys(p).length) restore.hcProfile=p;
      }
      for(const k of _fontKeys){
        if(_validFont(stores[k])) restore[k]=stores[k];
      }
      if(!Object.keys(restore).length){ no('沒有可還原的資料'); return; }
      const when = json.exportedAt && !isNaN(new Date(json.exportedAt)) ? ymd(new Date(json.exportedAt))+' 的' : '這份';
      const items=has.map(k=>STORES[k][0]).join('、')||(restore.hcProfile?'家族基本資料':'字體設定');
      if(!confirm('要用'+when+'備份，覆蓋以下資料嗎？無法復原。\n\n'+items+'\n\n也會還原家族共用的基本資料與字體設定')) return;
      const before = {};
      try {
        Object.keys(restore).forEach(k => {
          const v = restore[k];
          before[k] = localStorage.getItem(k);
          localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
        });
      } catch(err) { // 存到一半空間不足：全部還原，不留半套
        Object.keys(before).forEach(k => { try{ localStorage.removeItem(k); }catch(e){} });
        Object.keys(before).forEach(k => { try{ if(before[k]!==null) localStorage.setItem(k, before[k]); }catch(e){} });
        no('儲存空間不足，匯入失敗'); return;
      }
      toast('已還原家族資料，重新載入…', 'ok', 2000);
      setTimeout(() => location.reload(), 900);
      if(onDone) onDone();
    };
    r.readAsText(file);
  }

  /* ---------- 主題 ---------- */
  function setTheme(mode){
    if(mode==='auto'){ document.documentElement.removeAttribute('data-theme'); localStorage.removeItem('hcTheme'); }
    else { document.documentElement.setAttribute('data-theme',mode); localStorage.setItem('hcTheme',mode); }
    ['auto','light','dark'].forEach(m=>{ const el=document.getElementById('th-'+m); if(el) el.classList.toggle('on', m===mode); });
  }
  function currentTheme(){ return localStorage.getItem('hcTheme')||'auto'; }
  (function applyInitTheme(){ const t=localStorage.getItem('hcTheme'); if(t==='dark'||t==='light') document.documentElement.setAttribute('data-theme',t); })();

  /* ---------- 大字體與長輩模式（長輩友善）---------- */
  function _applySeniorMode(on){
    document.documentElement.classList.toggle('bigfont', !!on);
    document.documentElement.classList.toggle('simple', !!on);
    const toggle=document.getElementById('hub-senior-toggle'), label=document.getElementById('hc-senior-txt');
    if(toggle) toggle.checked=!!on;
    if(label) label.textContent=on?'【大字開啟中】':'【標準字體】';
  }
  function setSeniorMode(on){
    _applySeniorMode(on);
    localStorage.setItem('hf_senior_mode', on?'1':'0');
    localStorage.setItem('hcBigFont', on?'1':'0');
    localStorage.setItem('hs_simple', on?'1':'0');
    localStorage.setItem('hg_simple', on?'1':'0');
  }
  function isSeniorMode(){
    return localStorage.getItem('hf_senior_mode')==='1' || localStorage.getItem('hcBigFont')==='1' || localStorage.getItem('hs_simple')==='1' || localStorage.getItem('hg_simple')==='1';
  }
  function toggleSeniorMode(){
    const next = !isSeniorMode();
    setSeniorMode(next);
    toast(next ? '已開啟長輩大字模式' : '已關閉長輩大字模式', 'ok');
    return next;
  }
  function setBigFont(on){ setSeniorMode(on); }
  function bigFontOn(){ return isSeniorMode(); }
  (function initSenior(){
    _applySeniorMode(isSeniorMode());
    window.addEventListener('storage',e=>{
      if(e.key===null || _fontKeys.includes(e.key)) _applySeniorMode(isSeniorMode());
    });
  })();

  /* ---------- 音效輔助（Web Audio API）---------- */
  let _audioCtx = null;
  function getAudioCtx(){
    try {
      if(!_audioCtx && (window.AudioContext || window.webkitAudioContext)){
        _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if(_audioCtx && _audioCtx.state === 'suspended') _audioCtx.resume();
    }catch(e){}
    return _audioCtx;
  }
  function playTone(freq, duration, type='sine', gainVal=0.15){
    try {
      const ctx = getAudioCtx(); if(!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    }catch(e){}
  }
  function playBeep(kind='tap'){
    if(kind==='tap'){ playTone(880, 0.05, 'sine', 0.08); }
    else if(kind==='success'){
      playTone(523.25, 0.08, 'sine', 0.12);
      setTimeout(()=>playTone(659.25, 0.08, 'sine', 0.12), 80);
      setTimeout(()=>playTone(783.99, 0.2, 'sine', 0.15), 160);
    }
    else if(kind==='alert'){
      playTone(440, 0.1, 'triangle', 0.18);
      setTimeout(()=>playTone(392, 0.15, 'triangle', 0.18), 100);
    }
  }

  /* ---------- 返回鍵（2026-10-13 UI/UX 評比 X5：分頁切換不進瀏覽紀錄，手機返回鍵直接離開 App）----------
     規則（同 Android 底部導覽慣例）：首頁＝第一個 .nav-item；從首頁切到其他分頁 pushState 一筆，分頁之間 replaceState，
     點回首頁則 history.back()。所以任何分頁按返回 → 回首頁；在首頁按返回才離開 App。網址不變（重新整理一律回首頁）。
     內層畫面（例如伸展播放中、家族選單）用 HC.openLayer(name,onBack)：返回鍵先呼叫 onBack，回傳 false 代表使用者取消、留在原畫面。
     2026-10-20 返回鍵修正（BACK_FIX_BRIEF）：
       ① 重新整理會保留 history.state：在分頁上或家族選單開著時重整，殘留的 {hcPage}／{hcLayer} 讓下一次切分頁誤判成「已在分頁紀錄上」
          而改用 replaceState → 沒有上一頁紀錄，按返回直接離開 App（10-20 巡檢 201–208 的真因）。
          → 載入時一律 replaceState({hcPage:首頁}) 標記首頁；判斷「在分頁紀錄上」改成 hcPage 存在且不是首頁、也不是內層。
       ② closeLayer／回首頁的 history.back() 是非同步：期間若立刻又開下一層（連續兩個對話框、確認窗→播放器），先排隊等 popstate 再 push。
       ③ 內層可帶 {isOpen}：已被其他途徑關掉的內層，返回時直接略過，不會白按一次。
       ④ HC.layerFns(name, 開函式名, 關函式名, {el, form})：把各支既有的彈出層開／關函式包成內層；form:true 時表單改過才按返回會先問。 */
  const _nav={home:null, show:null, onShow:null, restoring:false, skip:0, layers:[], pend:[], skipT:0};
  function _navHome(){ if(_nav.home) return _nav.home; const b=document.querySelector('.nav-item[data-page]'); if(b) return b.getAttribute('data-page'); const p=document.querySelector('.page'); return p?p.id:''; }
  function _navCur(){ const p=document.querySelector('.page.active'); return p?p.id:''; }
  function navSetup(o){ Object.assign(_nav, o||{}); }
  function _navFlush(){ const q=_nav.pend.splice(0); q.forEach(f=>{ try{ f(); }catch(e){} }); }
  function _navBack(){
    _nav.skip++; clearTimeout(_nav.skipT);
    _nav.skipT=setTimeout(()=>{ if(_nav.skip>0){ _nav.skip=0; _navFlush(); } }, 1500); // 保險：popstate 沒來就不要永遠卡住
    history.back();
  }
  function _navLater(f){ if(_nav.skip>0){ _nav.pend.push(f); return true; } return false; }
  function navTrack(from, to){
    if(_nav.restoring || !from || !to || from===to) return;
    if(_navLater(()=>navTrack(from, to))) return;
    const st=history.state||{}; const home=_navHome();
    const onTab=!!(st.hcPage && st.hcPage!==home && !st.hcLayer);
    try{
      if(to===home){ if(onTab) _navBack(); }
      else if(onTab) history.replaceState(Object.assign({}, st, {hcPage:to}), '');
      else history.pushState({hcPage:to}, '');
    }catch(e){}
  }
  function openLayer(name, onBack, opts){
    const dup=_nav.layers.find(l=>l.name===name);
    if(dup){ if(dup.isOpen && !dup.isOpen()) _nav.layers.splice(_nav.layers.indexOf(dup),1); else return; }
    const L={name, onBack, isOpen:opts&&opts.isOpen, pushed:false};
    _nav.layers.push(L);
    const push=()=>{ if(_nav.layers.indexOf(L)<0) return; try{ history.pushState({hcPage:_navCur()||(history.state&&history.state.hcPage)||null, hcLayer:name}, ''); L.pushed=true; }catch(e){} };
    if(!_navLater(push)) push();
  }
  // 內層畫面由畫面上的按鈕關閉時呼叫：把 openLayer 那一筆紀錄退掉（不觸發 onBack）
  function closeLayer(name){
    const i=_nav.layers.map(l=>l.name).lastIndexOf(name); if(i<0) return;
    const L=_nav.layers[i]; _nav.layers.splice(i,1);
    if(_st.pending && !_nav.layers.length) setTimeout(_redrawPending,0);
    if(!L.pushed) return; // 還在排隊、沒寫進紀錄
    try{ if(history.state && history.state.hcLayer===name) _navBack(); }catch(e){}
  }
  window.addEventListener('popstate', e=>{
    if(_nav.skip>0){ _nav.skip--; if(!_nav.skip){ clearTimeout(_nav.skipT); _navFlush(); } return; }
    while(_nav.layers.length){ const T=_nav.layers[_nav.layers.length-1]; if(T.isOpen && !T.isOpen()) _nav.layers.pop(); else break; }
    if(_nav.layers.length){
      const L=_nav.layers[_nav.layers.length-1]; let ok=true;
      try{ ok=(L.onBack? L.onBack() : true)!==false; }catch(err){}
      if(ok){ const i=_nav.layers.indexOf(L); if(i>=0) _nav.layers.splice(i,1); _redrawPending(); } // onBack 內若已自行 closeLayer，這裡不重複移除
      else { try{ history.pushState({hcPage:_navCur()||null, hcLayer:L.name}, ''); L.pushed=true; }catch(err){} }
      return;
    }
    _redrawPending();
    const st=e.state||{}; const target=st.hcPage||_navHome();
    if(!target || target===_navCur()) return;
    _nav.restoring=true;
    try{ if(_nav.show) _nav.show(target); else goPage(target, null, _nav.onShow); }catch(err){}
    _nav.restoring=false;
  });
  // ① 首次載入：把目前這筆紀錄標成首頁（清掉重新整理殘留的分頁／內層 state）
  function _navInit(){
    try{
      const home=_navHome(); if(!home) return;
      const st=history.state;
      if(!st || st.hcPage!==home || st.hcLayer) history.replaceState({hcPage:home}, '');
    }catch(e){}
  }
  try{ if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', _navInit); else _navInit(); }catch(e){}
  // ④ 各支彈出層接上返回鍵：openName／closeName 是全域函式名（inline onclick 呼叫的那個）
  function layerFns(name, openName, closeName, opts){
    opts=opts||{};
    const o=window[openName], c=window[closeName];
    if(typeof o!=='function' || typeof c!=='function') return false;
    const el=()=>opts.el?document.getElementById(opts.el):null;
    const isOpen=opts.isOpen||(()=>{ const m=el(); return !!(m && m.isConnected && getComputedStyle(m).display!=='none'); });
    const snapOf=()=>{ const m=el(); if(!m) return '';
      return [...m.querySelectorAll('input,select,textarea')].filter(i=>i.type!=='search' && !/search/i.test(i.id||'')).map(i=>(i.type==='checkbox'||i.type==='radio')?i.checked:i.value).join('\u0001')
        +'|'+[...m.querySelectorAll('.pick-btn.on,.chip.on,[aria-pressed="true"]')].map(b=>(b.dataset&&(b.dataset.t||b.dataset.s))||b.textContent.trim()).join(','); };
    let snap='';
    window[openName]=function(){
      const r=o.apply(this, arguments);
      try{
        if(isOpen()){
          snap=opts.form?snapOf():'';
          openLayer(name, ()=>{
            if(opts.form && snapOf()!==snap && !confirm(opts.ask||'剛剛填的內容還沒儲存，確定要關閉嗎？')) return false;
            c();
          }, {isOpen});
        }
      }catch(e){}
      return r;
    };
    window[closeName]=function(){ try{ closeLayer(name); }catch(e){} return c.apply(this, arguments); };
    return true;
  }

  /* ---------- 分頁導覽 ---------- */
  function goPage(id, btn, onShow){
    if(onShow) _nav.onShow=onShow;
    _st.dirty=false;
    navTrack(_navCur(), id);
    // 安裝橫幅只在首頁出現（2026-10-13：202/203/205 表單頁的按鈕被橫幅＋底部導覽蓋住）
    try{ document.body.classList.toggle('hc-not-home', id!==_navHome()); }catch(e){}
    document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.remove('active'));
    const pg=document.getElementById(id); if(pg) pg.classList.add('active');
    if(btn) btn.classList.add('active');
    else { const nb=document.querySelector('.nav-item[data-page="'+id+'"]'); if(nb) nb.classList.add('active'); }
    if(onShow) onShow(id);
    else _redrawPending();
    window.scrollTo(0,0);
    _navNarrow();
  }
  // 2026-10-13：≥1280 時單欄頁內容只有 980px，底部導覽跟著縮（評比 208 U4：導覽橫跨 1240、內容只在中間）
  function _navNarrow(){ try{ const pg=document.querySelector('.page.active'); if(pg) document.body.classList.toggle('hc-narrow', pg.getBoundingClientRect().width<=1000); }catch(e){} }
  try{ window.addEventListener('load', _navNarrow); window.addEventListener('resize', ()=>{ clearTimeout(_navNarrow._t); _navNarrow._t=setTimeout(_navNarrow,150); }); }catch(e){}

  /* ---------- 計算：BMI / BMR / TDEE ---------- */
  function bmi(w,h){ if(!h||!w) return 0; return +(w/((h/100)**2)).toFixed(1); }
  function bmiInfo(b){ if(!Number.isFinite(b)||b<=0)return{t:'—',c:'c-muted'}; if(b<18.5)return{t:'過輕',c:'c-amber'}; if(b<24)return{t:'正常',c:'c-green'}; if(b<27)return{t:'過重',c:'c-amber'}; return{t:'肥胖',c:'c-red'}; }
  function bmr(sex,w,h,age){
    if((sex!=='m'&&sex!=='f') || numIn(w,0,Infinity)===null || numIn(h,0,Infinity)===null || numIn(age,0,Infinity)===null || w<=0 || h<=0) return NaN;
    return sex==='m'?(10*w)+(6.25*h)-(5*age)+5:(10*w)+(6.25*h)-(5*age)-161;
  }

  /* ---------- 常態分布 CDF → 百分位（兒童生長曲線用）---------- */
  function normalCdf(z){ // Abramowitz-Stegun 近似
    const t=1/(1+0.2316419*Math.abs(z));
    const d=0.3989423*Math.exp(-z*z/2);
    let p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));
    return z>0 ? 1-p : p;
  }
  function zToPercentile(z){ return Math.round(normalCdf(z)*100); }

  /* ---------- API Key / 離線 / Gemini 呼叫（AI 功能需使用者自帶 key）---------- */
  function getApiKey(){ return localStorage.getItem('googleApiKey')||''; }
  function saveApiKey(val){
    // 清掉貼上常見的雜訊：零寬字元/不斷行空白/全形空白、頭尾空白、包住的引號
    let key=(val||'').replace(/[\u200B-\u200D\uFEFF\u00A0\u3000]/g,'').trim().replace(/^['"\u300C\u300D\u300E\u300F]+|['"\u300C\u300D\u300E\u300F]+$/g,'');
    if(!key){ toast('請輸入 API Key','warn'); return false; }
    // 2026 起 Google AI Studio 新發的金鑰是 AQ. 開頭，舊的是 AIza
    if(!/^(AIza|AQ\.)[\w.\-]{10,}$/.test(key)){
      toast('金鑰格式不對：開頭應該是 AQ. 或 AIza，請確認有貼對、貼完整','warn',4500);
      return false;
    }
    localStorage.setItem('googleApiKey',key); toast('API Key 已儲存','ok'); return true;
  }
  function clearApiKey(){ if(!confirm('確定清除 API Key？')) return; localStorage.removeItem('googleApiKey'); }
  function isOffline(){ return localStorage.getItem('offlineMode')==='1'; }
  function setOffline(on){ localStorage.setItem('offlineMode', on?'1':'0'); toast(on?'已開啟離線模式':'已關閉離線模式','info',1600); }
  async function callAI(contents, maxTokens=4096){ // 思考字數也算在上限內，設太小會只剩半句或空白
    if(isOffline()) throw new Error('offline');
    const key=getApiKey(); if(!key) throw new Error('no_key');
    const url='https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
    const resp=await fetch(url,{ method:'POST',
      headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents,generationConfig:{maxOutputTokens:maxTokens,temperature:0.7}}) });
    if(!resp.ok){ const e=await resp.json().catch(()=>({})); throw new Error(e.error?.message||'API '+resp.status); }
    const data=await resp.json();
    return { text:(data.candidates?.[0]?.content?.parts||[]).filter(p=>p.text&&!p.thought).map(p=>p.text).join(''), _raw:data };
  }

  /* ---------- .ics 行事曆匯出（把「準時提醒」外包給手機系統鬧鐘）----------
     events: [{ uid, title, desc, date:'YYYY-MM-DD'(整日) | datetime:'YYYY-MM-DDTHH:MM',
                alarm:'-P14D'|'-PT0M'(提前量,選填), rrule:'FREQ=DAILY'(重複,選填) }] */
  function icsEsc(s){ return String(s||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\n/g,'\\n'); }
  function icsStamp(){ const d=new Date(); const p=n=>String(n).padStart(2,'0');
    return d.getUTCFullYear()+p(d.getUTCMonth()+1)+p(d.getUTCDate())+'T'+p(d.getUTCHours())+p(d.getUTCMinutes())+p(d.getUTCSeconds())+'Z'; }
  function buildICS(events, calName){
    const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//health-family//TW//ZH','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
    if(calName) L.push('X-WR-CALNAME:'+icsEsc(calName));
    const stamp=icsStamp();
    events.forEach((e,i)=>{
      L.push('BEGIN:VEVENT');
      L.push('UID:'+(e.uid||('hc-'+i+'-'+stamp))+'@health-family');
      L.push('DTSTAMP:'+stamp);
      if(e.datetime){ const dt=e.datetime.replace(/[-:]/g,'').slice(0,13); L.push('DTSTART:'+dt+'00'); }
      else if(e.date){ L.push('DTSTART;VALUE=DATE:'+e.date.replace(/-/g,'')); }
      if(e.rrule) L.push('RRULE:'+e.rrule);
      L.push('SUMMARY:'+icsEsc(e.title));
      if(e.desc) L.push('DESCRIPTION:'+icsEsc(e.desc));
      if(e.alarm){ L.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsEsc(e.title),'TRIGGER:'+e.alarm,'END:VALARM'); }
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.join('\r\n');
  }
  function downloadICS(events, filename, calName){
    const blob=new Blob([buildICS(events, calName)],{type:'text/calendar;charset=utf-8'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
    a.download=(filename||'reminders')+'.ics'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    toast('已匯出行事曆，請匯入手機日曆以取得系統提醒','ok',3000);
  }

  /* ---------- 本機通知（App 開啟時可提醒；背景推播受 PWA 限制，另配 .ics）---------- */
  function canNotify(){ return typeof Notification!=='undefined'; }
  function notifyPermission(){ return canNotify()?Notification.permission:'unsupported'; }
  function requestNotify(){
    if(!canNotify()){ toast('此裝置瀏覽器不支援通知','warn'); return Promise.resolve('unsupported'); }
    return Notification.requestPermission().then(p=>{ toast(p==='granted'?'已開啟通知':'未授權通知，將以畫面提示為主', p==='granted'?'ok':'info'); return p; });
  }
  // 顯示通知；未授權或不支援時回 false（呼叫端可改用 toast）
  function notify(title, body, opts){
    if(!canNotify() || Notification.permission!=='granted') return false;
    const o=Object.assign({body, icon:'icon-192.png', badge:'icon-192.png'}, opts||{});
    try{ new Notification(title, o); return true; }catch(e){}
    // Android 的 Chrome 不准網頁直接發通知，要請背景程式代發；以前在這裡就放棄了，所以手機從來不會跳
    try{ if(navigator.serviceWorker && navigator.serviceWorker.controller){
      navigator.serviceWorker.ready.then(r=>r.showNotification(title, o)).catch(()=>toast(title+' '+body,'info',5000)); return true; } }catch(e){}
    return false;
  }
  // 通知權限三態的說明 HTML（granted / default＋按鈕 / denied 解鎖指引 / unsupported）
  // 用法：el.innerHTML=HC.notifyStatusHtml()；按鈕按下取權限後會自動就地刷新所有 [data-hc-notify] 區塊
  function notifyStatusHtml(){
    const p=notifyPermission(); let inner='';
    if(p==='granted') inner='<span class="badge badge-green"><i class="ti ti-bell-check"></i> 已允許</span><span style="font-size:12px;color:var(--text3);margin-left:8px">App 開啟時會以系統通知提醒</span>';
    else if(p==='default') inner='<span class="badge badge-gray"><i class="ti ti-bell-question"></i> 尚未詢問</span><button type="button" class="btn btn-primary" style="min-height:44px;font-size:15px;margin-top:8px;width:100%" onclick="HC._notifyBtn()"><i class="ti ti-bell-ringing"></i>開啟系統通知權限</button>';
    else if(p==='denied') inner='<span class="badge badge-red"><i class="ti ti-bell-off"></i> 已拒絕</span><div style="font-size:12px;color:var(--text2);margin-top:6px;line-height:1.5">請到瀏覽器「網站設定 → 通知」解鎖後重新整理。未解鎖前提醒只會以畫面提示顯示。</div>';
    else inner='<span class="badge badge-gray"><i class="ti ti-bell-off"></i> 此瀏覽器不支援</span><div style="font-size:12px;color:var(--text2);margin-top:6px">提醒將以畫面提示為主；要準時提醒請匯入手機行事曆。</div>';
    return '<div class="hc-notify" data-hc-notify>'+inner+'</div>';
  }
  function _notifyBtn(){
    return requestNotify().then(p=>{
      try{ document.querySelectorAll('[data-hc-notify]').forEach(el=>{ el.outerHTML=notifyStatusHtml(); }); }catch(e){}
      try{ window.dispatchEvent(new CustomEvent('hcNotifyChange',{detail:p})); }catch(e){}
      return p;
    });
  }

  /* ---------- Service Worker 註冊（PWA）---------- */
  // 註冊 Service Worker + 「有新版跳橫幅立即更新」（與旗艦 healthcare 一致）
  function registerSW(){
    if(!('serviceWorker' in navigator)) return;
    let _reloading=false;
    // 首訪（載入時沒有 controller）時 SW 第一次 clients.claim() 只記下、不重整；之後的 controllerchange（＝新版接手）才重整（2026-10-12）
    let _hadCtrl=!!navigator.serviceWorker.controller;
    // 2026-10-20：各支頁尾 RL_UPDATE_OPEN（打開 10 秒內套用已下載好的新版）也掛 controllerchange 重載；共用 window.__rlUpdReload 旗標，只重整一次
    navigator.serviceWorker.addEventListener('controllerchange',()=>{ if(!_hadCtrl){ _hadCtrl=true; return; } if(!_reloading && !window.__rlUpdReload){ _reloading=true; window.__rlUpdReload=1; location.reload(); } });
    window.addEventListener('load',()=>{
      navigator.serviceWorker.register('./sw.js').then(reg=>{
        if(reg.waiting && navigator.serviceWorker.controller) _updateBar(reg.waiting); // 已有等待中的新版
        reg.addEventListener('updatefound',()=>{                                       // 之後偵測到新版
          const sw=reg.installing; if(!sw) return;
          sw.addEventListener('statechange',()=>{ if(sw.state==='installed' && navigator.serviceWorker.controller) _updateBar(sw); });
        });
      }).catch(()=>{});
    });
  }
  function _updateBar(waitingSW){
    if(document.getElementById('hc-upd')) return;
    const bar=document.createElement('div'); bar.className='hc-upd'; bar.id='hc-upd';
    bar.innerHTML='<span class="hc-upd-t"><i class="ti ti-refresh-alert"></i> 有新版可用</span><button class="hc-upd-go">立即更新</button>';
    bar.querySelector('.hc-upd-go').onclick=()=>{ try{ waitingSW.postMessage({type:'SKIP_WAITING'}); }catch(e){} bar.querySelector('.hc-upd-go').textContent='更新中…'; };
    document.body.appendChild(bar);
  }

  /* ---------- Chart.js 折線圖便利函式 ---------- */
  function lineChart(ctx, labels, datasets, opts){
    if(typeof Chart==='undefined') return null;
    const css=getComputedStyle(document.documentElement);
    const grid=css.getPropertyValue('--border').trim()||'rgba(0,0,0,.08)';
    const text=css.getPropertyValue('--text3').trim()||'#999';
    return new Chart(ctx,{ type:'line',
      data:{ labels, datasets:datasets.map(d=>Object.assign({tension:.35,borderWidth:2,pointRadius:2,fill:false},d)) },
      options:Object.assign({ responsive:true, maintainAspectRatio:false,
        plugins:{legend:{display:datasets.length>1,labels:{color:text,boxWidth:10,font:{size:11}}}},
        scales:{ x:{grid:{display:false},ticks:{color:text,font:{size:10},maxRotation:0}},
                 y:{grid:{color:grid},ticks:{color:text,font:{size:10}}} }
      }, opts||{}) });
  }

  /* ---------- 家族共用「基本資料」（同源共通：填一次，各 App 皆可讀）----------
     欄位：{name, sex:'m'|'f', birth:'YYYY-MM-DD', heightCm} */
  function _invalidProfileFields(p){
    const bad=[];
    if(p.name!=null && typeof p.name!=='string') bad.push('name');
    if(p.sex!=null && !['','m','f'].includes(p.sex)) bad.push('sex');
    if(p.birth!=null && p.birth!=='' && (!okDate(p.birth)||p.birth<'1900-01-01'||p.birth>todayStr())) bad.push('birth');
    for(const [key,range] of [['heightCm','height'],['weightKg','weight'],['goalWeightKg','goalw']]){
      const v=p[key], r=PROFILE_RANGE[range];
      if(v!=null && v!=='' && numIn(v,r[0],r[1])===null) bad.push(key);
    }
    return bad;
  }
  function getProfile(){
    try{
      const p=_asObj(localStorage.getItem('hcProfile'))||{};
      _invalidProfileFields(p).forEach(k=>delete p[k]);
      return p;
    }catch(e){ return {}; }
  }
  // 只寫入「有意義」的值，避免 undefined/空字串把既有共用資料覆蓋掉
  // clear=true：使用者在表單上把欄位清空，就真的清掉（以前清空會顯示已儲存，重開又跑回來）
  function patchProfile(obj, clear){ const p=getProfile(); Object.keys(obj||{}).forEach(k=>{ const v=obj[k]; if(v!==undefined && v!==null && v!=='') p[k]=v; else if(clear) delete p[k]; });
    try{ localStorage.setItem('hcProfile', JSON.stringify(p)); }catch(e){ toast('儲存空間不足，基本資料沒有存起來','warn',5000); _saveFail=true; setTimeout(()=>{ _saveFail=false; },0); return null; } return p; }

  /* ---------- 家族切換選單（浮鈕 + 底部選單 + 基本資料表）---------- */
  const FAMILY=[
    {slug:'healthcare',name:'健康管理',emo:'🩺',ic:'heart-rate-monitor'},
    {slug:'healthsenior',name:'血壓日記',emo:'🩸',ic:'heartbeat'},
    {slug:'healthkids',name:'成長樹',emo:'🌱',ic:'plant-2'},
    {slug:'healthfem',name:'她的節奏',emo:'🌙',ic:'moon'},
    {slug:'healthwater',name:'喝水提醒',emo:'💧',ic:'glass-full'},
    {slug:'healthsit',name:'久坐提醒',emo:'🚶',ic:'armchair'},
    {slug:'healthglu',name:'血糖日記',emo:'🍬',ic:'droplet-half-2'},
    {slug:'healthstretch',name:'伸展運動',emo:'🧘',ic:'stretching'},
  ];
  const FAMILY_BASE='/'; // root-relative：同一網域下的 /<slug>/，GitHub Pages 與 Cloudflare Pages 皆適用
  function _famEsc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  // 安裝到桌面（PWA）：Android 觸發原生安裝，iOS/桌面給引導
  let _deferredInstall=null;
  try{ window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); _deferredInstall=e; }); }catch(e){}
  function isInstalled(){ try{ return window.navigator.standalone===true || matchMedia('(display-mode: standalone)').matches; }catch(e){ return false; } }
  function promptInstall(guide){
    if(isInstalled()){ toast('已經安裝在桌面囉 🎉','ok'); return; }
    if(_deferredInstall){
      const c=_deferredInstall; _deferredInstall=null;
      try{
        c.prompt();
        c.userChoice.then(r=>{ if(r&&r.outcome==='accepted') toast('安裝完成！','ok'); },()=>promptInstall(guide));
        return;
      }catch(e){}
    }
    if(typeof guide==='function'){ guide(); return; }
    const ua=navigator.userAgent;
    const isIOS=/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && 'ontouchend' in document);
    const inApp=/fbav|fban|instagram|line\/|micromessenger/i.test(ua);
    const tip=isIOS && inApp?'請用 Safari 開啟本頁，再點「分享」→「加入主畫面」':
      isIOS?'iPhone：用 Safari 底部「分享」鍵 →「加入主畫面」':'請用瀏覽器選單的「安裝應用程式／加到主畫面」';
    toast(tip,'info',4800);
  }
  // 按下安裝後，有原生提示就開啟，否則顯示安裝方式
  function _ibHide(slug){ try{ sessionStorage.setItem('hcIB_'+(slug||''),'x'); }catch(e){} const b=document.getElementById('hc-ib'); if(b) b.remove(); }
  function installBar(slug, appName){
    try{
      if(isInstalled()) return;                                   // 已在桌面模式就不吵
      const urge=/[?&]install=1/.test(location.search);            // 從 HUB「安裝」進來 → 強調脈動＋忽略先前關閉
      if(!urge && sessionStorage.getItem('hcIB_'+(slug||''))==='x') return; // 這次瀏覽已被關掉
      if(urge){ try{ history.replaceState(history.state,'',location.pathname); }catch(e){} } // 清掉網址上的 ?install=1
      const bar=document.createElement('div'); bar.className='hc-ib'+(urge?' urge':''); bar.id='hc-ib';
      const x='<button class="hc-ib-x" aria-label="關閉" onclick="HC._ibHide(\''+slug+'\')">×</button>';
      bar.innerHTML='<span class="hc-ib-t"><i class="ti ti-device-mobile-down"></i> 安裝到手機桌面</span>'
        +'<button class="hc-ib-go" onclick="HC.promptInstall()">安裝</button>'+x;
      // 2026-10-13 UI/UX 評比：固定在底部的橫幅（疊在底部導覽上）會蓋住表單的儲存鈕、喝水的「其他量／復原」（202/203/205 誤觸分頁）。
      // 改成：一般情況＝放在首頁內容最後面的一張卡（不蓋任何東西）；只有從 HUB 按「安裝」進來（urge）才固定在底部，
      // 且只在首頁、沒有在輸入時出現（CSS：body.hc-not-home／body.hc-typing），頁面底部另留空間。
      let vc=1; try{ vc=(+localStorage.getItem('hf_visits_'+slug)||0)+1; localStorage.setItem('hf_visits_'+slug,String(vc)); }catch(e){}
      if(urge){ setTimeout(()=>{ if(!document.getElementById('hc-ib')) document.body.appendChild(bar); }, 0); }
      else {
        const put=()=>{ if(document.getElementById('hc-ib')) return; const hp=document.getElementById(_navHome());
          if(hp){ bar.classList.add('inline'); hp.appendChild(bar); } else document.body.appendChild(bar); };
        if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', put); else setTimeout(put, 0);
      }
      if(!window._hcTypingBound){ window._hcTypingBound=1;
        const isField=t=>t && t.matches && t.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,select');
        document.addEventListener('focusin', e=>{ if(isField(e.target)) document.body.classList.add('hc-typing'); });
        document.addEventListener('focusout', e=>{ if(isField(e.target)) document.body.classList.remove('hc-typing'); }); }
      window.addEventListener('appinstalled', ()=>{ _ibHide(slug); try{ toast('安裝完成！','ok'); }catch(e){} });
    }catch(e){}
  }
  let _famSex='';
  // 本 App 強調色（每支各自記住；預設＝各 App 自己的品牌色）
  const ACCENTS=[{k:'default',name:'預設',c:null},{k:'purple',name:'紫',c:'#534AB7',bg:'--purple-bg'},{k:'red',name:'紅',c:'#D85A30',bg:'--red-bg'},{k:'orange',name:'橘',c:'#F97316',bg:'--amber-bg'},{k:'green',name:'綠',c:'#1D9E75',bg:'--green-bg'},{k:'teal',name:'青',c:'#14B8A6',bg:'--green-bg'},{k:'blue',name:'藍',c:'#0EA5E9',bg:'--blue-bg'},{k:'pink',name:'粉',c:'#C6417F',bg:'--pink-bg'}];
  function _accentKey(slug){ return 'hcAccent_'+(slug||'app'); }
  function applyAccent(slug){ const k=localStorage.getItem(_accentKey(slug)); const a=ACCENTS.find(x=>x.k===k); const r=document.documentElement.style;
    if(a&&a.c){ r.setProperty('--brand',a.c); r.setProperty('--brand-bg','var('+a.bg+')'); } else { r.removeProperty('--brand'); r.removeProperty('--brand-bg'); } }
  function setAccent(slug,k){ localStorage.setItem(_accentKey(slug),k); applyAccent(slug); document.querySelectorAll('.fam-swatch').forEach(s=>s.classList.toggle('on', s.dataset.k===k)); toast('已套用配色','ok',1400); }
  function _famSexSet(s){ _famSex=s; const m=document.getElementById('fam-m'),f=document.getElementById('fam-f');
    if(m){ m.classList.toggle('on',s==='m'); m.setAttribute('aria-pressed',s==='m'); }
    if(f){ f.classList.toggle('on',s==='f'); f.setAttribute('aria-pressed',s==='f'); } }
  function _famSexTap(s){ _famSexSet(_famSex===s?'':s); } // 再點一次＝取消
  // 開啟選單時把所有欄位刷新成最新的共用資料（避免顯示/回寫到過時值）
  let _famSnapshot;
  function profileForm(prefix, sex){
    const g=id=>document.getElementById(prefix+id).value;
    return {name:g('name').trim()||undefined, sex:sex||undefined, birth:g('birth')||undefined,
      heightCm:parseFloat(g('height'))||undefined, weightKg:parseFloat(g('weight'))||undefined, goalWeightKg:parseFloat(g('goalw'))||undefined};
  }
  function profileChanges(snapshot, values){
    const changes={};
    Object.keys(values).forEach(k=>{ if(values[k]!==snapshot[k]) changes[k]=values[k]; });
    return changes;
  }
  function _famRefresh(){ const p=getProfile(); const g=id=>document.getElementById(id);
    if(g('fam-name')) g('fam-name').value=p.name||''; if(g('fam-birth')) g('fam-birth').value=p.birth||''; if(g('fam-height')) g('fam-height').value=p.heightCm||'';
    if(g('fam-weight')) g('fam-weight').value=p.weightKg||''; if(g('fam-goalw')) g('fam-goalw').value=p.goalWeightKg||''; _famSexSet(p.sex||'');
    ['birth','height','weight','goalw'].forEach(k=>fieldError(g('fam-'+k),''));
    _famSnapshot=profileForm('fam-',_famSex);
  }
  /* 2026-10-13 家族基本資料範圍檢查（評比 200：身高 9999 照樣「已儲存」並帶入其他 App）。
     ids＝{height,weight,goalw,birth} 各欄位的 input id；不合理就在欄位下方顯示紅字並回傳 false（不存）。 */
  const PROFILE_RANGE={height:[50,250,'身高請填 50～250 cm'],weight:[2,300,'體重請填 2～300 kg'],goalw:[2,300,'目標體重請填 2～300 kg']};
  function fieldError(el, msg){
    if(!el) return; const box=el.closest('.field')||el.parentNode; let m=box.querySelector('.hc-ferr');
    if(!msg){ if(m) m.remove(); el.removeAttribute('aria-invalid'); return; }
    if(!m){ m=document.createElement('div'); m.className='hc-ferr'; m.setAttribute('role','alert'); box.appendChild(m); }
    m.textContent=msg; el.setAttribute('aria-invalid','true');
  }
  function checkProfileFields(ids){
    let bad=null; const g=id=>id?document.getElementById(id):null;
    Object.keys(PROFILE_RANGE).forEach(k=>{ const el=g(ids[k]); if(!el) return; const raw=String(el.value||'').trim(); const r=PROFILE_RANGE[k];
      const v=parseFloat(raw); const err=el.validity.badInput?'請把數字填完整':raw!=='' && (!isFinite(v) || v<r[0] || v>r[1]) ? r[2] : '';
      fieldError(el, err); if(err && !bad) bad=el; });
    const b=g(ids.birth); if(b){ const v=b.value; let err='';
      if(b.validity.badInput || (v && !okDate(v))) err='請把生日填完整';
      else if(v>todayStr()) err='生日不能晚於今天'; else if(v && v<'1900-01-01') err='生日年份請確認（1900 年以後）';
      fieldError(b, err); if(err && !bad) bad=b; }
    if(bad){ try{ bad.scrollIntoView({block:'center'}); bad.focus(); }catch(e){} toast('請確認紅字標示的欄位，填完整後再儲存','warn',3000); return false; }
    return true;
  }
  function _famSaveProfile(){
    if(!checkProfileFields({height:'fam-height',weight:'fam-weight',goalw:'fam-goalw',birth:'fam-birth'})) return;
    const was=getProfile();
    const changes=profileChanges(_famSnapshot||{},profileForm('fam-',_famSex));
    const now=patchProfile(changes,true);
    if(!now) return;
    // changed／cleared 告訴各 App 到底動了哪幾欄，沒動的不要跟著改
    const ks=Object.keys(changes);
    try{ window.dispatchEvent(new CustomEvent('hcProfileChange',{detail:{ changed:ks.filter(k=>now[k]!==undefined&&now[k]!==was[k]), cleared:ks.filter(k=>now[k]===undefined&&was[k]!==undefined) }})); }catch(e){}
    toast('已儲存家族基本資料，支援的 App 會自動帶入','ok',2600);
    _famClose();
  }
  function _famClose(){ const ov=document.getElementById('fam-ov'); if(ov && ov.classList.contains('show')){ ov.classList.remove('show'); closeLayer('fam'); } }
  // 2026-10-11 無障礙補丁：各 App 共用。①頁面主區補 role=main（LH 缺 main landmark）②沒有名稱的欄位/按鈕補 aria-label
  //（優先順序：同欄位的 <label> → placeholder → title → 前一個兄弟文字）。動態產生的彈窗也要補，所以掛 MutationObserver（節流）。
  function a11yPatch(){
    document.querySelectorAll('img[alt=""]:not([role])').forEach(i=>i.setAttribute('role','presentation'));
    const pages=document.querySelectorAll('.page');
    if(pages.length) pages.forEach(p=>{ if(!p.getAttribute('role')) p.setAttribute('role','main'); });
    else { const a=document.querySelector('.app')||document.body; if(!document.querySelector('main,[role=main]')) a.setAttribute('role','main'); }
    const run=()=>{
      document.querySelectorAll('input:not([type=hidden]),select,textarea').forEach(el=>{
        if(el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')) return;
        if(el.id && document.querySelector('label[for="'+el.id+'"]')) return;
        if(el.closest('label') && el.closest('label').textContent.trim()) return;
        const f=el.closest('.field'); const lb=f&&f.querySelector('label');
        let t=(lb&&lb.textContent.trim())||el.getAttribute('placeholder')||el.title||'';
        if(!t){ let pv=el.previousElementSibling; if(pv) t=pv.textContent; }
        if(!t && el.type==='file') t='選擇檔案';
        if(!t && el.type==='checkbox') t='勾選';
        t=(t||'').replace(/\s+/g,' ').trim().slice(0,30);
        if(t) el.setAttribute('aria-label',t);
      });
      document.querySelectorAll('button:not([aria-label])').forEach(el=>{
        if(el.textContent.trim()||el.title) return;
        const ic=el.querySelector('i[class*="ti-"]'); if(!ic) return;
        const m=(ic.className.match(/ti-([a-z0-9-]+)/g)||[]).map(x=>x.slice(3)).filter(x=>x!=='ti')[0]||'';
        const map={settings:'設定',plus:'新增',x:'關閉',trash:'刪除',share:'分享',report:'報告','file-text':'報告',apps:'選單',download:'下載',upload:'上傳'};
        el.setAttribute('aria-label',map[m]||'按鈕');
      });
    };
    run();
    let tm=0; try{ new MutationObserver(()=>{ clearTimeout(tm); tm=setTimeout(run,400); }).observe(document.body,{childList:true,subtree:true}); }catch(e){}
  }

  // 2026-10-11 A7 首次使用引導：每支 App 第一次開啟跳一次三步說明（localStorage 記住；01 有示範資料、04 有自己的 onboarding，不走這裡）
  const WELCOME={
    healthsenior:{t:'歡迎使用血壓日記',l:'三步開始，資料只存在這支手機。',s:[['記一筆血壓','點首頁大按鈕；收縮壓要大於舒張壓'],['設定吃藥提醒','到「用藥」頁新增藥物與時間'],['看診前整理報告','到「報告」頁一鍵整理給醫師看']]},
    healthkids:{t:'歡迎使用成長樹',l:'三步開始，資料只存在這支手機。',s:[['新增第一個孩子','填生日與性別就能開始'],['記身高體重','到「生長」頁，對照 WHO 百分位'],['匯出疫苗提醒','到「疫苗」頁，未接種項目可匯出到行事曆']]},
    healthwater:{t:'歡迎使用喝水提醒',l:'三步開始，資料只存在這支手機。',s:[['點杯量記一杯','150／250／350／500 ml 一鍵記錄'],['調整每日目標','到「設定」頁修改目標與杯量'],['開啟提醒','提醒只在 App 開著時響；也可匯出 .ics 行事曆']]},
    healthsit:{t:'歡迎使用久坐提醒',l:'三步開始，資料只存在這支手機。',s:[['讓這頁開著','計時會從現在開始累積久坐時間'],['起身後按大按鈕','按「我站起來活動了」歸零並累計次數'],['調整間隔','到「設定」頁改提醒間隔；提醒只在 App 開著時響']]},
    healthglu:{t:'歡迎使用血糖日記',l:'三步開始，資料只存在這支手機。',s:[['選測量時機','空腹、飯後 2 小時、睡前、隨機'],['輸入數值','系統會附上參考範圍的判讀'],['看趨勢','到「趨勢」頁看變化；判讀僅供參考，以醫師為準']]},
    hub:{t:'歡迎來到健康家族',l:'8 支獨立的健康小工具，各自可安裝，資料只存在你的裝置。',s:[['挑一支需要的','血壓、血糖、喝水、久坐、伸展、成長樹、她的節奏、健康管理'],['點「安裝」或「開啟」','「安裝」會帶你加到手機桌面，「開啟」直接使用'],['家族資料填一次','往下的「家族基本資料」填好，支援的 App 會自動帶入']]},
    healthstretch:{t:'歡迎使用伸展運動',l:'三步開始，約 25 分鐘全身伸展。',s:[['選方案','25 分鐘完整，或 6 分鐘肩頸'],['跟著畫面做','插圖示範，倒數計時全程引導'],['到「紀錄」看連續天數','做不到疼痛的程度；有不適立刻停止']]}
  };
  /* 2026-10-19 版面美化：首訪三步改成「內嵌」——頁面有 [data-hf-steps] 容器（通常放在首屏 .hf-hero 裡）就把三步
     渲染成 .hf-steps 放進去，不再跳全螢幕彈窗；沒有容器的頁面維持原彈窗（向下相容）。
     「已看過」的 key 不變（hf_welcome_<slug>）；內嵌版有「知道了」可收起。容器若被 App 重繪（innerHTML）會自動補回，看過就不再補。 */
  function _welSeen(key){ try{ return !!localStorage.getItem(key); }catch(e){ return true; } }
  function _welEsc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
  function welcomeInline(slug, box){
    const w=WELCOME[slug]; if(!w || !box) return false;
    const key='hf_welcome_'+slug;
    if(_welSeen(key)){ box.innerHTML=''; box.hidden=true; return true; }
    if(box.querySelector('.hf-steps')) return true;
    box.hidden=false;
    const head=box.getAttribute('data-hf-steps-title')||'第一次用？三步開始';
    box.innerHTML='<div class="hf-steps" role="note" aria-label="'+_welEsc(w.t)+'">'+
      '<div class="hf-steps-h"><span><span class="hf-steps-short">'+_welEsc(head)+'</span><span class="hf-steps-lead">第一次用？'+_welEsc(w.l)+'</span></span><button type="button" class="hf-steps-x">知道了</button></div>'+
      '<ol>'+w.s.map((x,i)=>'<li class="hf-step"><i class="n" aria-hidden="true">'+(i+1)+'</i><span><b>'+_welEsc(x[0])+'</b><small>'+_welEsc(x[1])+'</small></span></li>').join('')+'</ol></div>';
    box.querySelector('.hf-steps-x').onclick=()=>{
      try{ localStorage.setItem(key,'1'); }catch(e){}
      document.querySelectorAll('[data-hf-steps]').forEach(b=>{ b.innerHTML=''; b.hidden=true; });
      if(window._hcWelObs){ try{ window._hcWelObs.disconnect(); }catch(e){} window._hcWelObs=null; }
    };
    return true;
  }
  function _welInlineAll(slug){
    const boxes=document.querySelectorAll('[data-hf-steps]'); if(!boxes.length) return false;
    boxes.forEach(b=>welcomeInline(slug,b));
    if(!window._hcWelObs && !_welSeen('hf_welcome_'+slug)){
      let tm=0;
      try{ window._hcWelObs=new MutationObserver(()=>{ clearTimeout(tm); tm=setTimeout(()=>{
        if(_welSeen('hf_welcome_'+slug)){ if(window._hcWelObs){ window._hcWelObs.disconnect(); window._hcWelObs=null; } return; }
        document.querySelectorAll('[data-hf-steps]').forEach(b=>{ if(!b.querySelector('.hf-steps')) welcomeInline(slug,b); });
      },60); }); window._hcWelObs.observe(document.body,{childList:true,subtree:true}); }catch(e){}
    }
    return true;
  }
  function welcome(slug){
    const w=WELCOME[slug]; if(!w) return;
    const key='hf_welcome_'+slug;
    try{ if(localStorage.getItem(key)) return; }catch(e){ return; }
    if(_welInlineAll(slug)) return;
    setTimeout(()=>{
      if(_welInlineAll(slug)) return;
      if(document.querySelector('.hc-wel')) return;
      const el=document.createElement('div'); el.className='hc-wel'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label',w.t);
      el.innerHTML='<div class="sheet"><h2>'+w.t+'</h2><p class="lead">'+w.l+'</p><ol>'+
        w.s.map((x,i)=>'<li><b class="n">'+(i+1)+'</b><div>'+x[0]+'<small>'+x[1]+'</small></div></li>').join('')+
        '</ol><button type="button" class="go">開始使用</button></div>';
      const shut=()=>{ try{ localStorage.setItem(key,'1'); }catch(e){} el.remove(); };
      const close=()=>{ closeLayer('wel'); shut(); }; // 2026-10-20：彈窗也進返回鍵（按返回＝關掉彈窗，不離開 App）
      el.querySelector('.go').onclick=close;
      el.addEventListener('click',e=>{ if(e.target===el) close(); });
      document.body.appendChild(el);
      openLayer('wel', shut, {isOpen:()=>el.isConnected});
    },700);
  }

  function familyMenu(current){
    if(document.getElementById('fam-fab')) return;
    applyAccent(current); // 載入時先套用使用者選過的強調色
    const curAccent=localStorage.getItem(_accentKey(current))||'default';
    const swatches='<div class="fam-swatches">'+ACCENTS.map(a=>'<button type="button" class="fam-swatch'+(a.k===curAccent?' on':'')+'" data-k="'+a.k+'" title="'+a.name+'" onclick="HC.setAccent(\''+current+'\',\''+a.k+'\')" style="'+(a.c?'background:'+a.c:'')+'">'+(a.c?'':'預設')+'</button>').join('')+'</div>';
    const fab=document.createElement('button'); fab.id='fam-fab'; fab.className='fam-fab'; fab.title='健康家族'; fab.innerHTML='<i class="ti ti-apps"></i>';
    const ov=document.createElement('div'); ov.className='fam-overlay'; ov.id='fam-ov';
    const p=getProfile();
    const list=FAMILY.map(f=>{ const cur=f.slug===current;
      return '<a class="fam-row'+(cur?' cur':'')+'" '+(cur?'':'href="'+FAMILY_BASE+f.slug+'/"')+'>'+
        '<span class="fam-emo"><i class="ti ti-'+f.ic+'" aria-hidden="true"></i></span><span class="fam-name">'+f.name+'</span>'+
        (cur?'<span class="fam-here">目前</span>':'<i class="ti ti-chevron-right"></i>')+'</a>'; }).join('');
    const homeRow='<a class="fam-row" href="/hub/"><span class="fam-emo"><i class="ti ti-home" aria-hidden="true"></i></span><span class="fam-name">健康家族 首頁</span><i class="ti ti-chevron-right"></i></a>';
    ov.innerHTML='<div class="fam-sheet">'+
      '<div class="fam-title">健康家族</div>'+
      '<div class="fam-sub">資料存在本機；僅在你主動啟用 AI 時才會傳送給 Google</div>'+
      '<button class="btn btn-primary btn-block" onclick="HC.promptInstall()"><i class="ti ti-device-mobile-down"></i>安裝這支 App 到桌面</button>'+
      '<div class="note note-brand" style="margin:8px 0 14px;font-size:12px"><i class="ti ti-info-circle"></i><span><b>各 App 可各自安裝。</b>Android：點上方按鈕（或瀏覽器選單「安裝應用程式」）。iPhone：用 Safari 底部「分享」→「加入主畫面」。裝好後桌面會出現這支 App 專屬圖示。</span></div>'+
      '<div class="fam-divider">偏好與備份</div>'+
      '<button class="btn btn-secondary btn-block" id="hc-senior-btn" style="min-height:50px;font-size:16px;margin-bottom:8px" onclick="HC.toggleSeniorMode()"><i class="ti ti-typography"></i>長輩大字模式：<span id="hc-senior-txt">'+(isSeniorMode()?'【大字開啟中】':'【標準字體】')+'</span></button>'+
      '<div class="field-row two" style="margin-bottom:12px">'+
        '<button class="btn btn-outline" style="min-height:44px;font-size:13px" onclick="HC.exportAllFamilyData()"><i class="ti ti-download"></i>備份全家族</button>'+
        '<button type="button" class="btn btn-outline" style="min-height:44px;font-size:13px" onclick="document.getElementById(\'fam-import-file\').click()"><i class="ti ti-upload"></i>還原備份</button><input id="fam-import-file" type="file" accept=".json" style="display:none" onchange="if(this.files[0])HC.importAllFamilyData(this.files[0]);this.value=\'\'">'+
      '</div>'+
      '<div class="fam-divider">前往</div>'+
      homeRow+
      list+
      '<div class="fam-divider" style="margin-top:14px">本 App 強調色</div>'+
      swatches+
      '<div class="fam-basic" style="margin-top:14px">'+
        '<div class="fam-divider">家族基本資料（填一次，支援的 App 共用）</div>'+
        '<div class="field"><label for="fam-name">稱呼</label><input id="fam-name" type="text" value="'+_famEsc(p.name)+'" placeholder="例如：王先生"></div>'+
        '<div class="field"><label id="fam-sex-label">生理性別</label><div class="pick-grid two" role="group" aria-labelledby="fam-sex-label"><button type="button" class="pick-btn" id="fam-m" aria-pressed="false" onclick="HC._famSexTap(\'m\')">男</button><button type="button" class="pick-btn" id="fam-f" aria-pressed="false" onclick="HC._famSexTap(\'f\')">女</button></div></div>'+
        '<div class="field-row two"><div class="field"><label for="fam-birth">生日</label><input id="fam-birth" type="date" value="'+_famEsc(p.birth)+'"></div>'+
        '<div class="field"><label for="fam-height">身高 cm</label><input id="fam-height" type="number" inputmode="decimal" value="'+_famEsc(p.heightCm)+'" placeholder="170"></div></div>'+
        '<div class="field-row two"><div class="field"><label for="fam-weight">目前體重 kg</label><input id="fam-weight" type="number" inputmode="decimal" value="'+_famEsc(p.weightKg)+'" placeholder="65"></div>'+
        '<div class="field"><label for="fam-goalw">目標體重 kg</label><input id="fam-goalw" type="number" inputmode="decimal" value="'+_famEsc(p.goalWeightKg)+'" placeholder="選填"></div></div>'+
        '<button class="btn btn-primary btn-block" onclick="HC._famSaveProfile()"><i class="ti ti-check"></i>儲存基本資料</button>'+
      '</div>'+
      '<footer class="rl-signature"><div class="rl-sig-row"><svg class="rl-sig-glyph" width="56" height="56" viewBox="0 0 64 64" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.6"><path d="M0 54 L8 48 L14 51 L22 38 L26 42 L36 14 L46 34 L61 44" stroke="currentColor"/><path d="M31.3 27.2 L36 14 L38.7 19.4" stroke="#DE9A45"/></svg><span class="rl-sig-rule"></span><p class="rl-sig-quote">人生走稜，<br>高低都是風景。</p></div><p class="rl-sig-by">Ridgeline · by Lucas</p><p class="fam-credits">© 2026 Lucas・免費參考使用 · 圖示 Tabler · 圖表 Chart.js · 生長標準 WHO · 時程 衛福部</p><details class="disc-fold"><summary>⚠ 使用前須知</summary><div class="disc-fold-body">免責：本 App 內容與提醒僅供健康參考，不能取代醫師診斷；身體不適請就醫。</div></details></footer>'+
      '<button type="button" class="fam-close" onclick="HC._famClose()">關閉</button>'+
      '</div>';
    fab.onclick=()=>{ ov.classList.add('show'); _famRefresh(); openLayer('fam', ()=>{ ov.classList.remove('show'); }, {isOpen:()=>ov.classList.contains('show')}); };
    ov.addEventListener('click',e=>{ if(e.target===ov) _famClose(); });
    // 2026-10-13 HUB「已使用過的 App N/8」原本只看資料 key，打開但還沒存東西的 App 不算（評比 200：開過 2 支仍 0/8）→ 開啟就記一筆
    try{ localStorage.setItem('hf_opened_'+current, todayStr()); }catch(e){}
    // 2026-10-11 家族選單鈕：有頁首列就放進頁首右側（原本是浮在內容上的圓鈕，常蓋住卡片文字）；沒有頁首列才退回浮鈕
    const bar=document.querySelector('.rl-appbar');
    fab.setAttribute('aria-label','健康家族選單');
    if(bar){ fab.classList.add('in-bar'); bar.appendChild(fab); } else document.body.appendChild(fab);
    document.body.appendChild(ov);
    try{ a11yPatch(); }catch(e){}
    try{ welcome(current); }catch(e){}
    // 在瀏覽器開啟、尚未安裝時，自動跳出醒目安裝橫幅
    try{ const me=FAMILY.find(f=>f.slug===current); installBar(current, me?me.name:''); }catch(e){}
  }

  return { ymd, todayStr, date, okDate, numIn, watch, fmtDate, dateOffset, daysBetween, ageFrom,
           animateNum, toast, ensureToastWrap,
           load, save, exportData, importData, clearData,
           exportAllFamilyData, importAllFamilyData,
           setTheme, currentTheme, setBigFont, bigFontOn,
           setSeniorMode, isSeniorMode, toggleSeniorMode, playTone, playBeep, goPage,
           bmi, bmiInfo, bmr, normalCdf, zToPercentile,
           getApiKey, saveApiKey, clearApiKey, isOffline, setOffline, callAI,
           buildICS, downloadICS, canNotify, notifyPermission, requestNotify, notify, notifyStatusHtml, _notifyBtn,
           getProfile, patchProfile, profileForm, profileChanges, familyMenu, welcome, welcomeInline, _famSexSet, _famSexTap, _famSaveProfile, _famClose, checkProfileFields, fieldError,
           navSetup, navTrack, openLayer, closeLayer, layerFns,
           promptInstall, isInstalled, installBar, _ibHide, applyAccent, setAccent,
           registerSW, lineChart };
})();
