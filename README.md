# 健康管理 App

## 2026-12-27 GPT 整體檢視後修錯（sw v41）

- 做法：GPT Astra 檢視 → GPT Sol／Astra 修改複本 → Claude 逐行核對、測試後放回。
- 未滿 18 歲不套成人 BMI、不扣減重熱量；每週活動量只算中等以上（激烈一分抵兩分）；沒填的營養成分寫「未填」不當成 0；匯入會說略過幾筆，只有時間格壞掉的紀錄會留下；清除資料後不會被另一頁寫回；AI 建議在資料變動後作廢、按下前寫明會傳哪些資料；目標體重離開欄位才存；文字對比補足。
- 測試：`01_健康管理_healthcare/_tools/regress_20261227.cjs`（九支同一套，可加 `--url=` 測線上）。

## 2026-12-17 第三輪修錯（sw v39）

- 只換共用核心：匯入錯的檔會擋下並說明、儲存空間不足會明講、家族資料清空真的清掉、兩個分頁不互蓋。新增 `_tools/regress3_20261216.cjs`（02–08、HUB、共用核心共 91 項；可加 `--url=https://health-family.fullmodel.workers.dev`）。
- 壞掉或匯錯的備份、兩個分頁同開、跨日未關，由共用核心統一處理（`HC.watch`）。

## 2026-12-16 第二輪：GPT＋古哥複查後再修（sw v38）
- 資料安全：匯入先檢查整理再寫入，格式錯就擋下且不動原資料；存不進手機會明說；兩個分頁不再互相蓋掉；匯入後身高年齡不被家族舊值蓋回；示範紀錄不匯出；匯入內容與食物名稱不會被當程式執行。
- 健康安全：不再自動設「最新體重 −5 kg」目標；過輕者選減重不扣熱量並提醒；目標 BMI 低於 18.5 出警告。
- 算法改變：消耗＝「平常消耗」與「基礎代謝×1.2＋今日運動」取大的（原本運動會重複算）；近 14 天體重、近 7 日睡眠只用區間內資料；睡眠達標統一看個人目標；沒有紀錄不當成 0。
- 其他：補記舊體重／刪體重後目前體重正確、清空目標不復活、跨日睡眠日期、換照片清掉舊辨識、示範模式補滿剩餘、長名稱不撐寬畫面。
- 離線快取：九支同網域，原本任一支更新都會把其他八支的離線資料刪光；改成只清自己名稱開頭的舊版，檔案逐一存（一個失敗不影響其他）。
- 測試：`node _tools/regress2_20261216.cjs`（先 build；`--url=https://health-family.fullmodel.workers.dev` 測線上）＋原 `regress_20261216.cjs` 58 項。

## 2026-12-16 修正檢查出的 18 項錯誤（sw v37）
- 最重要：新手機（示範模式）匯入備份說成功卻沒存；飲水／睡眠目標改了沒存；份量「一碗→2碗」熱量變 13；沒記錄的日子被當整天沒吃；估算熱量按取消仍加 500 大卡。
- AI：模型由已停用的 gemini-2.5-flash 改 gemini-3.5-flash-lite（官方指定替代款）；金鑰接受 AQ. 與 AIza 開頭；輸出上限 1000→4096。⚠ 只用假回應測過，沒用真金鑰測。
- 計分規則改變：飲食超過目標 5% 以上每多 1% 扣 1 分（下限 30）；睡眠只看起床日＝今天的紀錄；收支只算有記飲食的日子。
- 其餘：健康目標重整亮錯、未來日期、負數、份量 0、85 筆補充料理標「估算」、清除資料可一併清共用基本資料、增重者文字、空白提示、睡眠品質預設、查無食物可帶名稱去手動。
- 測試：`node _tools/regress_20261216.cjs`（58 項；`--url=` 可測線上）。檢查報告在 `04_管理工具\_docs\健康管理_檢查_20261216\`。

## 2026-12-13 圖示換新（署名放大、主圖大小統一）
- 換 10 個圖示檔：apple-touch-icon、icon-1024／192／512、icon-maskable-192／512（PNG）＋icon.svg、favicon.svg、icon-maskable.svg（內嵌 PNG），來源＝正式檔 `02_安裝icon_其他家族` 新版；分享卡 og 重產並改 `?v=20261213`；sw `health-app-v35`→`health-app-v36`。只動圖示相關檔。部署見母資料夾 更新記錄.md（Worker `fd4c371c`）。

## 2026-12-12 開場畫面（D 專屬插畫版，每次開啟都出現）
- 新增開場：GPT 插圖 `splash-art.webp`（晨光窗邊健康早餐）＋圓角題字卡「健康管理」（字型用本支 `vendor/hf-round.woff2`，每字已確認在子集內）；約 1.5 秒自動收、點一下或按鍵即跳過；深色跟系統或手動切換（hcTheme）。母版設定 `04_管理工具\08_開場畫面母版\configs\201.json`、樣式 `d\201.css`，改題字請改母版再跑 `inject.py 201 <本資料夾>`，不要手改 index.html 兩個 RL_SPLASH 區塊。
- sw 升 `health-app-v35`，預先快取加 `./splash-art.webp`（build.ps1 白名單已加）。部署見母資料夾 更新記錄.md。

## 2026-12-02 分享卡換放大版母版（?v=20261202）
- 2026-12-02 分享卡換放大版母版（?v=20261202）：og 圖由主工作階段用共用母版重產（名稱、副標字放大），og:image／twitter:image 的 ?v= 改 20261202。sw 沒改版號，靠 build.ps1 戳記跳更新。部署見母資料夾 更新記錄.md。

## 2026-12-01（二）manifest 網址列色／啟動底色對齊頁首
- manifest.json：theme_color `#141E2B`→`#FBF5EC`、background_color `#F5F4F0`→`#FBF5EC`。依據：線上實測頁首 `header.rl-appbar` 與 body 淺色皆 rgb(251,245,236)，深色 rgb(26,19,17)。
- sw：health-app-v33→v34。與家族其他支同一次部署（見母資料夾 更新記錄.md）。

## 2026-12-01 網址列色改成與頁首一致
- `<meta name="theme-color">` 淺色由 `#0C6D56` 改為 `#FBF5EC`（加 `media="(prefers-color-scheme: light)"`），深色維持 `#1A1311`；與同家族血壓日記、喝水提醒相同。
- 量色依據：headless Chrome 390 寬實量頁首 `header.rl-appbar` 背景，淺色 rgb(251,245,236)＝#FBF5EC、深色 rgb(26,19,17)＝#1A1311。程式裡沒有用 JS 動態改 theme-color。
- 淺色那行補上 media：原本第一行沒有 media，瀏覽器取「第一個符合」的 meta，深色模式也會用到淺色那行。
- sw：health-app-v32→v33。部署：`build.ps1 -NoOpen -Only hub,healthcare,healthkids,healthfem` → `npx wrangler deploy`。

## 2026-10-20 文字量調整第二波：頁尾免責收合（**未部署**）
- 依 05_品牌資源/01_品牌規範/05_App套用範本/App文字分層規則.md 規則 B：頁尾免責改成一行「⚠ 使用前須知 ›」（原生 `<details class="disc-fold">`，可鍵盤開合、字級 13px 不變、深淺色都可讀），全文仍在 DOM；© 與署名照常直接顯示。家族選單頁尾（共用 core.js）同樣收合。樣式在共用 core.css。
- 「資料」頁「隱私與雲端 AI」的「資料會送到哪裡？」四行說明 → 一行「資料會送到哪裡？預設只存這台裝置 ⓘ」（`<details id="privacy-fold">`，點開看原四行全文）。CSS 照抄 core.css 的 .disc-fold／.info-fold（01 不載 core.css）。
- 驗證：_tools/ui_tests.mjs 全過；收合預設關閉、Enter 開合、全文在 DOM、360/390 寬不左右滑、深色對比 ≥4.5（截圖 04_管理工具/_docs/文字量調整_2026-10-20/wave2/200/）。
- sw：health-app-v27→v28。部署照家族流程 build.ps1 -NoOpen → npx wrangler deploy。

## 2026-10-20 返回鍵修正（**未部署、未 commit**）
- **問題**：10-20 點擊巡檢報「點分頁後按上一頁 → 沒有上一頁紀錄（跳出 App）」。查證：一般情況分頁返回本來就正常；真因是**重新整理會保留 history.state**——在分頁上或家族選單開著時重整，殘留的 `{hcPage}`／`{hcLayer}` 讓下一次切分頁誤判成「已在分頁紀錄上」改用 replaceState，於是沒有上一頁紀錄、手機返回直接離開 App。另外各支的彈出層（表單、對話框）沒接返回鍵。
- **修法**：共用 `core.js`（00_共用核心 → 同步 01–08＋HUB）載入時 `replaceState({hcPage:首頁})` 標記首頁；「在分頁紀錄上」改判 hcPage 存在且非首頁、非內層；history.back() 未完成前的下一筆 push 排隊；內層可帶 isOpen；新增 `HC.layerFns()` 把既有開／關函式包成返回鍵內層；首訪三步若是彈窗也進返回鍵。 本支另改 `index.html` 的 `hcDialog`（輸入對話框）：開著按返回＝取消，不換頁。
- **驗證**：`_tools/ui_tests.mjs` 新增「[返回鍵]」段（共用 `00_共用核心_health-core/_tools/back_test_lib.mjs`）：分頁→上一頁回首頁、家族選單／彈出層先關且留在原分頁、首頁上一頁才離開、重新整理後仍有紀錄。改前跑 FAIL（重新整理情境＋彈出層），改後全過；巡檢 back 欄＝「回到前一個畫面 ✓」。
- **sw**：`health-app-v26` → `health-app-v27`。**未部署**。

> PWA，可安裝到手機桌面離線使用；也可直接用瀏覽器開啟 `index.html`。

「健康產品家族」旗艦款，8 支 App 中功能最完整的一支，自帶整套樣式（**唯一不套用共用 `core.css`**，但 2026-09-24 起已接上共用 `core.js`，家族選單／基本資料共用／長輩大字模式與其他 7 支同步）。純 HTML/CSS/JS，無建置步驟。

---

## 2026-10-19 · 版面美化第二階段「健康存摺」（薄荷綠）（未 commit／**未部署**）
- **為什麼**：老闆選定二系列方向 A「淺色暖光」（深色＝樣稿 B 暖深底＋金色主鈕）；評比 201 輸在「首屏先是示範說明框與紫色小鈕，分數環被推到下方，視線要跳兩次」。派工說明 `04_管理工具\_docs\App版面美化_2026-10-19\POLISH_BRIEF_二系列.md`。
- **01 不載 core.css**：家族暖色 tokens（淺 `#FBF5EC`／深 `#1A1311`、`#261C19`、底欄 `#120D0B`）照 core.css 的值寫進自己的 `:root`；`@font-face HF Round`、圓體套用、卡片、不透明底欄、`.hf-hero`、`.hf-go`（深色金 `#FFC83D`）整段**逐字照抄** core.css（index.html `<style>` 尾段，註解標明；core.css 改了要重抄）。core.js／00 共用核心未改。
- **首屏儀表**：總覽的頁首＋示範橫幅＋分數卡合併成一張 `.hf-hero.hc6-hero`：日期・健康存摺、大標「今天的健康分數」、分數環放大（手機 196px／桌機 240px，圓體大數字，3D 綠色書本貼紙）、「怎麼算」說明、**唯一主行動「記一筆飲食」**（→飲食頁，原 `p6GoLog('p2')`）；示範說明（`#demo-banner`，文字與 `clearDemoData／dismissDemoBanner` 不變）收進同一張卡、改成虛線框次要鈕。桌機左欄文字＋主鈕、右欄大分數環。
- **六項分數**改成 3D 小圖格（沙拉／跑鞋／月亮／水滴／天平／月曆），每格可點進對應頁（新增 `hc6Go()`，返回鍵回總覽）；元素 id 與 `setMetric` 邏輯不變。
- 頁首、主要按鈕、分頁選中改走 `--brand`（預設薄荷 `#12A07E`，白字底 `--brand-solid`）；`--purple` 仍是「運動」分類色。家族選單換強調色後主鈕／頁首／分數環跟著換。`theme-color` 改 `#0C6D56`／深色 `#1A1311`（manifest.json 與 play-store 未動）。
- **套件**：jf open 粉圓 v2.1（OFL-1.1）子集 `vendor/hf-round.woff2` 213KB（1014 字；用 00 的 `build_hf_round.py`，但把 `food-db.js` 排除——2,261 筆食品名不用圓體，收進來會超過 600KB；重產指令：`PYTHONPATH=<pylib>;00_共用核心_health-core/_tools python -c "import sys,build_hf_round as b; b.SKIP_JS|={'food-db.js'}; sys.argv=['x','01_健康管理_healthcare']; b.main()"`）＋`hf-round-LICENSE.txt`；Microsoft Fluent Emoji 3D（MIT）7 張 128px `vendor/fluent-3d/`（book=Green book、salad=Green salad、shoe=Running shoe、moon=Crescent moon、drop=Droplet、scale=Balance scale、cal=Calendar）＋LICENSE.txt。新增約 306KB（之後走快取）。
- **sw**：`health-app-v23 → v24`，預先快取加 `vendor/hf-round.woff2` 與 7 張 3D 圖。
- **測試**：新增 `_tools/ui_tests.mjs`（`node _tools/ui_tests.mjs [--root=副本] [--shots=資料夾]`）44 項：示範資料流程（不落盤／先留著看／清除示範要確認且重整後不再出現）、有資料狀態、主視覺與唯一主鈕在首屏、分數環弧長＝分數、圓體載入且被用到、3D 圖 new Image 全載得出來、操作元件無 emoji、桌機兩欄、360/390 六頁無水平捲動、底欄不透明、深色（系統／手動）對比 ≥4.5 與金色主鈕、換強調色、長輩模式不溢出、sw 清單、只連本機（＋既有 Chart.js cdnjs）。改前 16/44 → 改後 44/44。品牌檢核 0 FAIL（4 WARN 皆既有：brand.config、favicon-32、reg.update、Chart.js CDN）。截圖 `04_管理工具\_docs\App版面美化_2026-10-19\201截圖\`。
- **審查退回修正（同日）**：3D 書本移出分數環，改放主視覺卡右上與大標同列（桌機在文字與環之間）；頁首改家族暖底淺色版 `.rl-appbar.hf-bar`（從 core.css 逐字抄入；深色＝暖深底；山形磚走 --brand-solid、換強調色同步；注入的 LINE／回報鈕 svg 改跟字色，同 206）。測試加書本／環不重疊與頁首檢查，改前 16/44 → 改後 44/44。
- 未做：`build.ps1 -NoOpen` 沒跑（會把 00 的 core 同步到其他支、與並行 agent 互撞；`vendor/` 不是 `_` 開頭會照常出貨、`_tools/` 會被排除）。

## 快速開始

1. 直接開啟（或從《健康家族 HUB》安裝）
2. 到 **總覽** 頁看健康分數；到 **資料** 頁填入身高、體重、年齡
3. 儲存後 BMI、BMR、TDEE 自動計算並同步至所有頁面與家族其他 App
4. 貼上 Google Gemini API Key（選填，家族共用同一把）啟用 AI 餐盤掃描與個人化建議

---

## 頁面說明

| 頁面 | 功能 |
|------|------|
| 總覽（首頁） | 健康分數計算、熱量收支、本週概況、Gemini AI 個人化建議 |
| 體重 | 每日記錄、趨勢圖（7/30/90 天）、BMI 動態更新、目標設定與安全速率評估 |
| 飲食 | 餐盤拍照辨識（Gemini 3.5 Flash-Lite）、食藥署 2,261 筆食品資料庫搜尋、手動輸入 |
| 運動 | 22 種運動、MET 熱量計算、三段強度、今日 / 近 7 天歷史查看 |
| 睡眠 | 睡眠時長與品質、飲水量追蹤（每日歸零）、趨勢圖 |
| 資料 | 身高體重、BMI/BMR/TDEE 計算、體組成進階欄位、大字體/主題、API Key 設定 |

首次開啟會有示範資料方便試用，只在畫面上顯示、不會落盤，新增第一筆真實紀錄或按「清除示範」才會消失。

---

## AI 功能啟用

1. 到 **資料** 頁最下方貼上 Google Gemini API Key（[取得方式](https://aistudio.google.com/apikey)），點「儲存」
2. 飲食頁拍照辨識與總覽頁 AI 建議即時生效
3. 使用模型：`gemini-3.5-flash-lite`
4. ⚠️ 請勿在公用電腦使用，Key 儲存於瀏覽器 localStorage（家族共用同一把，清除時會提示是否一併清掉）

---

## 食品資料庫

- **主要來源**：衛生福利部食品藥物管理署 TFDA 食品營養成分資料庫，共 2,261 筆（`process-tfda.py` 由官方 Open Data 聚合，1,111 筆含官方每份克數）
- 資料包含：熱量、蛋白質、脂肪、碳水化合物、膳食纖維

---

## 技術規格

- `index.html` 約 2,800 行，無需後端；PWA（`manifest.json` + `sw.js`）可安裝、離線使用
- 資料存於瀏覽器 localStorage，關閉後保留
- 支援深色模式（跟隨系統，也可手動切換）
- 依賴套件（CDN 載入）：Chart.js、Tabler Icons
- 建議瀏覽器：Chrome 110+、Safari 16+、Firefox 110+

---

## 開發歷程

本 App 由 Claude Sonnet 4.6 協助開發，歷經以下階段：

1. 需求分析與競品比較（MyFitnessPal、Cronometer、Garmin、Oura）
2. 六頁面架構規劃
3. P1–P6 逐頁開發
4. Haiku 4.5 餐盤掃描整合
5. 衛福部食品資料庫整合 + Open Food Facts 補充
6. 完整測試（108 項）
7. 14 項問題修正

---

## 已知限制

- 無穿戴裝置整合（Apple Health / Garmin）
- 睡眠只能手動輸入，無 HRV / 睡眠分期
- 條碼掃描尚未實作
- InBody OCR 自動讀取為第二期功能

---

## 更新記錄 2026-09-24

> 依前一輪審查（誠信類／接共用核心／版面觸控驗證）修正；`node --check` 全部 inline script 通過、Chrome headless 實測 0 錯誤。**尚未 commit、尚未部署。**

### 誠信類
1. **示範資料不再落盤**：示範紀錄只放記憶體（`STATE._demo`），`saveState` 一律排除；新增第一筆真實紀錄（`beginRealData()`）或按橫幅「清除示範，開始記錄」才結束示範。只改設定／逛頁面不會讓示範消失（`healthDemoDismissed` key）。示範模式下 p1 不拿示範體重、也不把示範體重寫進家族共用資料。橫幅移到總覽首頁。
2. **拍照區直接開相機**：`<input type=file accept="image/*" capture="environment">`；沒有照片按辨識一律提示、不回 MOCK；`MOCK_SCAN` 只留在「看示範」小連結（`p2ShowDemoScan`），結果明確標示為示範且「加入記錄」鈕隱藏、`p2ConfirmScan` 拒收。`p2SimUpload` 已刪。
3. **提醒頁假 toggle 移除**：改成說明卡＋《喝水提醒》`/healthwater/`、《久坐提醒》`/healthsit/` 兩個 root-relative 按鈕。
4. **建議來源徽章誠實化**：預設灰色「一般建議（依規則）」，只有 `p6GetAI` 真的拿到 Gemini 回應才切成綠色「AI 個人化 · Gemini 2.5」；API Key 未設定的說明文字也不再說「示範模式」。

### 接上共用核心（core.js，最小版）
5. `<script src="core.js">` 放在 **head**（不是 body 結尾：主程式 inline script 就會呼叫 `HC.*`，且 HC 載入時先套手動主題避免閃爍）。**不載入 core.css**；`.fam-*`／`.hc-ib*`／`.hc-upd*`／`.pick-*`／`.note*`／`.btn-secondary` 樣式已抄進自帶 `<style>`，並補 `--brand/--brand-bg` 變數。
   - `HC.familyMenu('healthcare')`：右下家族浮鈕＋底部選單＋安裝橫幅。
   - 大字體／主題改走 `HC.setSeniorMode/isSeniorMode/setTheme/currentTheme`（key `hcBigFont`／`hcTheme`），舊 key `bigfont`／`senior_mode`／`theme` 一次性遷移後移除。
   - 身高／性別／體重／目標體重讀寫 `HC.getProfile()/patchProfile()`（`heightCm/sex/weightKg/goalWeightKg`；年齡由 `birth` 換算、只讀不寫），監聽 `hcProfileChange` 反向同步。
   - 01 資料夾原本就有一份 2026-07 的舊 core.js/core.css，已用 `00_共用核心` 現行版覆蓋。
6. `--text3` `#9B9A97 → #6A6965`；補 `.field-row>*{min-width:0}`、`.note`/`.note-amber` 等。

### 版面／觸控／驗證
7. 體重與睡眠輸入列 三欄→兩欄＋日期跨欄（`.span-all`）；`.stat-grid.four` 改 `repeat(auto-fit,minmax(72px,1fr))`。360/320px 實測無水平溢出。
8. 觸控目標：seg-btn／int-tab／si-edit／分數說明鈕／今日‧近7天／複製昨日／導航快捷鈕 ≥40px；toggle 36×20→44×24。
9. 身高／體重／年齡清空或超出範圍 → 紅框＋inline 提示「（未儲存）」，不落盤、不改回預設；體重範圍統一 20–300。
10. 「昨晚睡眠」與睡眠分數改取**日期最新**一筆（`latestSleep()`），載入時 sleep/weight 陣列先排序。
11. 分類 chip 空關鍵字上限 50 筆＋「輸入關鍵字縮小範圍」提示。
12. `p5DelSleep`、`p1Reset` 補 `confirm`；`p1Reset` 補 `goalWeight/goalDate/foodPicks`。
13. 總覽（p6）改為預設首頁，底部導覽順序 總覽／體重／飲食／運動／睡眠／資料。
14. 圖表配色改看 `document.documentElement.dataset.theme`（`chartColors()`），切換主題會重畫。

### 其他
- `sw.js` 快取 `health-app-v18 → v19`，`ASSETS` 加入 `./core.js`。
- **build.ps1 要配合**：目前腳本對 `01_健康管理_healthcare` 跳過 `Copy-Item core.js`，需改成也複製 core.js（core.css 可不複製）。
