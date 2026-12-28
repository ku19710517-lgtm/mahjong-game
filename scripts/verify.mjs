// 麻將遊戲完整驗證測試
import { createRequire } from 'module';
import { execSync } from 'child_process';
const require = createRequire(import.meta.url);
const gRoot = process.env.NPM_GLOBAL_ROOT || execSync('npm root -g').toString().trim();
const { chromium } = require(gRoot.replace(/\\/g, '/') + '/playwright');

const URL = (process.env.MJ_URL || 'http://127.0.0.1:8794/') + '?cb=' + Date.now();
let pass = 0, fail = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { pass++; console.log('  OK   ' + name); }
  else { fail++; failures.push(name + (detail ? ' → ' + detail : '')); console.log('  FAIL ' + name + (detail ? ' → ' + detail : '')); }
}

const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=default','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);

// ---------- 1. 胡牌判定 ----------
console.log('\n[1] 胡牌判定');
const win = await page.evaluate(() => {
  const st = window.game.state;
  const T = (suit, num) => ({ suit, num, id: `${suit}_${num}_x` });
  const r = {};
  // 16 張麻將：5 組面子 + 1 對眼 = 17 張
  r.plain17 = st.checkWin([
    T('WAN',1),T('WAN',2),T('WAN',3), T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9), T('TONG',1),T('TONG',2),T('TONG',3),
    T('TIAO',1),T('TIAO',2),T('TIAO',3), T('SANYUAN',1),T('SANYUAN',1)]);
  // 副露 1 碰 → 手牌只需 4 面子 + 1 對 = 14 張
  r.meld1_peng = st.checkWin([
    T('WAN',1),T('WAN',2),T('WAN',3), T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9), T('TONG',1),T('TONG',2),T('TONG',3),
    T('SANYUAN',1),T('SANYUAN',1)], 1);
  // 副露 2 碰 → 手牌只需 3 面子 + 1 對 = 11 張
  r.meld2_peng = st.checkWin([
    T('WAN',1),T('WAN',2),T('WAN',3), T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9), T('SANYUAN',1),T('SANYUAN',1)], 2);
  // 副露 3 碰 → 手牌只需 2 面子 + 1 對 = 8 張
  r.meld3_peng = st.checkWin([
    T('WAN',1),T('WAN',2),T('WAN',3), T('WAN',4),T('WAN',5),T('WAN',6),
    T('SANYUAN',1),T('SANYUAN',1)], 3);
  // 不該胡的（缺一張）
  r.notWin = st.checkWin([
    T('WAN',1),T('WAN',2),T('WAN',3), T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9), T('TONG',1),T('TONG',2),T('TONG',3),
    T('TIAO',1),T('TIAO',2),T('TIAO',3), T('SANYUAN',1),T('SANYUAN',2)]);
  // 舊 bug：不帶 meldCount 時應為 false（14 張 ≠ 17 張）
  r.oldBug_noMeldCount = st.checkWin([
    T('WAN',1),T('WAN',2),T('WAN',3), T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9), T('TONG',1),T('TONG',2),T('TONG',3),
    T('SANYUAN',1),T('SANYUAN',1)]);
  // 手牌未排序（剛摸到牌還沒排）：TIAO_3,4,5 必須能湊成順子
  r.unsorted = st.checkWin([
    T('TIAO',4),T('TIAO',5),T('TIAO',3), T('WAN',1),T('WAN',2),T('WAN',3),
    T('WAN',4),T('WAN',5),T('WAN',6), T('WAN',7),T('WAN',8),T('WAN',9),
    T('TONG',1),T('TONG',2),T('TONG',3), T('SANYUAN',1),T('SANYUAN',1)]);
  // 全刻子組
  r.allTriplets = st.checkWin([
    T('WAN',1),T('WAN',1),T('WAN',1), T('WAN',2),T('WAN',2),T('WAN',2),
    T('WAN',3),T('WAN',3),T('WAN',3), T('WAN',4),T('WAN',4),T('WAN',4),
    T('WAN',5),T('WAN',5),T('WAN',5), T('SANYUAN',1),T('SANYUAN',1)]);
  return r;
});
check('16張麻將純手牌 5面子+1對 (17張) 可胡', win.plain17 === true, 'got ' + win.plain17);
check('副露1碰 (手牌14張) 可胡', win.meld1_peng === true, 'got ' + win.meld1_peng);
check('副露2碰 (手牌11張) 可胡', win.meld2_peng === true, 'got ' + win.meld2_peng);
check('副露3碰 (手牌8張) 可胡', win.meld3_peng === true, 'got ' + win.meld3_peng);
check('不成牌組不會誤判胡', win.notWin === false, 'got ' + win.notWin);
check('舊 bug：不帶 meldCount 時應為 false', win.oldBug_noMeldCount === false, 'got ' + win.oldBug_noMeldCount);
check('全刻子組可胡', win.allTriplets === true, 'got ' + win.allTriplets);
check('手牌未排序時也能正確判定胡牌（舊 bug 會誤判）', win.unsorted === true, 'got ' + win.unsorted);

// ---------- 2. 聽牌提示 ----------
console.log('\n[2] 聽牌提示（含副露）');
const ting = await page.evaluate(() => {
  const st = window.game.state;
  const T = (suit, num) => ({ suit, num, id: `${suit}_${num}_x` });
  const saveHand = st.players[0].slice();
  const saveMelds = st.melds[0].slice();
  // 16 張麻將聽牌：手牌 16 張 = 4 面子(12) + 1 對眼(2) + 差 1 張的順子(2)，再摸 1 張即胡
  st.players[0] = [
    T('WAN',1),T('WAN',2),T('WAN',3), T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9), T('TONG',1),T('TONG',2),T('TONG',3),
    T('SANYUAN',1),T('SANYUAN',1), T('TIAO',5),T('TIAO',6)];
  st.melds[0] = [];
  const noMeld = st.getTingTiles(0).map(t => `${t.suit}${t.num}`);
  // 副露 1 碰後：手牌 13 張（16 - 3）＝ 3 面子 + 1 對眼 + 差 1 張
  st.players[0] = [
    T('WAN',1),T('WAN',2),T('WAN',3), T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9), T('SANYUAN',1),T('SANYUAN',1),
    T('TIAO',5),T('TIAO',6)];
  st.melds[0] = [{ type: 'peng', tiles: [T('TONG',1),T('TONG',1),T('TONG',1)] }];
  const withMeld = st.getTingTiles(0).map(t => `${t.suit}${t.num}`);
  st.players[0] = saveHand;
  st.melds[0] = saveMelds;
  return { noMeld, withMeld };
});
check('16張聽牌提示有結果', ting.noMeld.length > 0, 'got ' + ting.noMeld.length + ' ' + ting.noMeld.join(','));
check('副露1碰後聽牌提示仍有效（舊 bug 會失效）', ting.withMeld.length > 0, 'got ' + ting.withMeld.length + ' ' + ting.withMeld.join(','));

// ---------- 3. 音效系統 ----------
console.log('\n[3] 音效系統');
const snd = await page.evaluate(() => {
  const s = window.game.sound;
  const r = {};
  r.hasCtx = !!s.audioContext;
  r.ctxState = s.audioContext ? s.audioContext.state : 'none';
  r.enabled = s.enabled;
  r.bgmEnabled = s.bgmEnabled;
  r.hasMaster = !!s.masterGain;
  r.hasBgmGain = !!s.bgmGain;
  r.hasSfxGain = !!s.sfxGain;
  r.methods = ['playPeng','playChi','playDiscard','playHu','playDraw','playKang','playTing','playLose','playBlip','startBgm','stopBgm','toggleBgm','toggleSfx']
      .filter(m => typeof s[m] === 'function');
  // 呼叫每個音效，看有沒有 throw
  const errs = [];
  for (const m of r.methods) {
    try { s[m](); } catch (e) { errs.push(m + ': ' + e.message); }
  }
  r.errors = errs;
  r.bgmTimer = !!s.bgmTimer;
  r.bgmStep = s.bgmStep;
  return r;
});
check('AudioContext 已建立', snd.hasCtx);
check('master/bgm/sfx 三個 gain 節點存在', snd.hasMaster && snd.hasBgmGain && snd.hasSfxGain);
check('13 個音效/音樂方法齊全', snd.methods.length === 13, 'got ' + snd.methods.length + ': ' + snd.methods.join(','));
check('呼叫所有音效無例外', snd.errors.length === 0, snd.errors.join(' | '));
check('背景音樂有在走（bgmStep> copol取模）', typeof snd.bgmStep === 'number', 'step=' + snd.bgmStep);

// ---------- 4. 背景音樂 ----------
console.log('\n[4] 背景音樂');
const bgm = await page.evaluate(async () => {
  const s = window.game.sound;
  // 確保音樂是開的且排程器在跑
  if (!s.bgmEnabled) s.bgmEnabled = true;
  s.startBgm();
  await new Promise(r => setTimeout(r, 250));
  const s1 = s.bgmStep;
  const t1 = s.bgmNextTime;
  await new Promise(r => setTimeout(r, 900));
  const s2 = s.bgmStep;
  const t2 = s.bgmNextTime;
  return { s1, s2, t1, t2, gain: s.bgmGain ? s.bgmGain.gain.value : null, timer: !!s.bgmTimer };
});
check('背景音樂排程器在跑', bgm.timer === true);
check('背景音樂節奏器有推進（step 變化）', bgm.s2 !== bgm.s1, `s1=${bgm.s1} s2=${bgm.s2}`);
check('背景音樂排程時間有推進', bgm.t2 !== bgm.t1, `t1=${bgm.t1} t2=${bgm.t2}`);
check('背景音樂音量壓低（<=0.3）', bgm.gain !== null && bgm.gain <= 0.3, 'gain=' + bgm.gain);

const bgmToggle = await page.evaluate(() => {
  const s = window.game.sound;
  const before = s.bgmEnabled;
  s.toggleBgm();
  const after = s.bgmEnabled;
  const timerStopped = !s.bgmTimer;
  s.toggleBgm();
  return { before, after, timerStopped, backOn: s.bgmEnabled, timerBack: !!s.bgmTimer };
});
check('背景音樂可開關', bgmToggle.before !== bgmToggle.after, `before=${bgmToggle.before} after=${bgmToggle.after}`);
check('關閉後排程器停止', bgmToggle.timerStopped);
check('可重新開啟', bgmToggle.backOn === true);
check('重新開啟後排程器恢復', bgmToggle.timerBack === true);

// ---------- 5. 搞笑對話 ----------
console.log('\n[5] 搞笑對話');
const dlg = await page.evaluate(async () => {
  const g = window.game;
  const d = g.dialogue;
  const r = {};
  r.hasDialogueObj = !!d;
  r.youLines = Array.isArray(window.DIALOGUE) ? 0 : null;
  // 直接觸發各類台詞
  const texts = [];
  for (const k of ['draw','chi','peng','hu','ting','lose','win']) {
    g.speak('you', k, 0);
    texts.push(d.current);
  }
  for (const k of ['draw','chi','peng','hu','ting','lose','win']) {
    g.speak('ai', k, 1);
    texts.push(d.current);
  }
  for (const k of ['flower','draw','start','kong','exhaustive']) {
    g.speakSpecial(k);
    texts.push(d.current);
  }
  r.lineCount = texts.length;
  r.emptyLines = texts.filter(t => !t || !t.trim()).length;
  r.uniqueLines = new Set(texts).size;
  // 打字機效果
  g.speak('you', 'hu', 0);
  const t0 = document.getElementById('dialogueText').textContent;
  await new Promise(r => setTimeout(r, 300));
  const t1 = document.getElementById('dialogueText').textContent;
  r.typewriterGrew = t1.length > t0.length;
  r.typewriterFull = t1;
  r.bubbleVisible = document.getElementById('dialogue').classList.contains('show');
  r.nameShown = document.getElementById('dialogueName').textContent;
  return r;
});
check('對話系統存在', dlg.hasDialogueObj);
check('19 種情境台詞都能產生', dlg.lineCount === 19, 'got ' + dlg.lineCount);
check('沒有空台詞', dlg.emptyLines === 0, 'empty=' + dlg.emptyLines);
check('台詞有變化（不重複）', dlg.uniqueLines > 10, 'unique=' + dlg.uniqueLines);
check('打字機效果會逐步吐字', dlg.typewriterGrew, `t0=${dlg.typewriterFull}`);
check('對話氣泡有顯示', dlg.bubbleVisible);
check('說話者名稱有設定', !!dlg.nameShown, dlg.nameShown);

// ---------- 6. 計分 / 結算面板 ----------
console.log('\n[6] 計分與結算');
const score = await page.evaluate(() => {
  const g = window.game;
  g.scores = [0,0,0,0];
  g.scores[0] += 1; g.scores[0] += 2; g.scores[1] += 1; g.scores[3] += 2;
  g.updateUI();
  const hud = document.getElementById('score').textContent;
  g.endGame('測試結束', 0);
  const panel = document.getElementById('endPanel');
  const rows = document.getElementById('endScores').innerHTML;
  const title = document.getElementById('endTitle').textContent;
  return { hud, panelShown: panel.classList.contains('show'), rows, title,
           rowCount: rows.split('</div>').filter(x => x.includes('台')).length, hasTrophy: rows.includes('🏆') };
});
check('HUD 台數有更新', score.hud === '3', 'got ' + score.hud);
check('結算面板有顯示', score.panelShown);
check('結算面板列出四家台數', score.rowCount >= 4 && score.rowCount <= 8, 'got ' + score.rowCount);
check('勝家有 🏆 標記', score.hasTrophy);
check('結算標題正確', score.title === '測試結束', score.title);

// ---------- 6b. 台數系統 ----------
console.log('\n[6b] 台數系統');
const tai = await page.evaluate(() => {
  const g = window.game;
  const r = {};
  r.hasAddTai = typeof g.addTai === 'function';
  r.hasSettleWin = typeof g.settleWin === 'function';
  r.hasTaiText = typeof g.taiText === 'function';
  // 加台測試
  g.scores = [0,0,0,0];
  g.taiDetails = [{},{},{},{}];
  g.addTai(0, 'base');       // 底台 1
  r.base = g.scores[0];
  g.addTai(0, 'kang');       // 槓 2
  r.kang = g.scores[0];
  g.addTai(0, 'flowers');    // 花 1
  r.flowers = g.scores[0];
  r.taiTextStr = g.taiText(0);
  // 結算測試：門前清（無副露）
  g.scores = [0,0,0,0];
  g.taiDetails = [{},{},{},{}];
  g.state.melds[0] = [];
  g.dealer = 0;
  g.dealerRound = 0;
  g.settleWin(0, true);
  r.menqingScore = g.scores[0];
  r.menqingText = g.taiText(0);
  // 連莊累積：第 1、2 局莊家胡 → 不給三連莊；第 3 局才給
  g.scores = [0,0,0,0];
  g.taiDetails = [{},{},{},{}];
  g.dealerRound = 0;
  g.settleWin(0, false);
  r.lian1 = g.scores[0];
  g.scores = [0,0,0,0]; g.taiDetails = [{},{},{},{}];
  g.settleWin(0, false);
  r.lian2 = g.scores[0];
  g.scores = [0,0,0,0]; g.taiDetails = [{},{},{},{}];
  g.settleWin(0, false);
  r.lian3 = g.scores[0];
  r.lian3Text = g.taiText(0);
  g.dealerRound = 0;
  // 結算測試：有副露 → 沒有門前清
  g.scores = [0,0,0,0];
  g.taiDetails = [{},{},{},{}];
  g.state.melds[0] = [{ type: 'peng', tiles: [{suit:'WAN',num:1},{suit:'WAN',num:1},{suit:'WAN',num:1}] }];
  g.settleWin(0, false);
  r.menfengScore = g.scores[0];
  r.menfengText = g.taiText(0);
  // 還原
  g.state.melds[0] = [];
  return r;
});
check('台數系統方法齊全', tai.hasAddTai && tai.hasSettleWin && tai.hasTaiText);
check('底台 1 台', tai.base === 1, 'got ' + tai.base);
check('槓 +2 台（累計 3）', tai.kang === 3, 'got ' + tai.kang);
check('花牌 +1 台（累計 4）', tai.flowers === 4, 'got ' + tai.flowers);
check('台種明細有文字', /底台/.test(tai.taiTextStr) && /槓/.test(tai.taiTextStr), tai.taiTextStr);
check('門前清結算 9 台（底1+莊1+門前清3+自摸1+自摸三家2+連莊1=9）', tai.menqingScore === 9, 'got ' + tai.menqingScore);
check('連莊第1局不給三連莊（底1+莊1+門前清3+連莊1=6，非自摸無自摸三家）', tai.lian1 === 6, 'got ' + tai.lian1);
check('連莊第2局仍不給三連莊（莊家Round=2）', tai.lian2 === 6, 'got ' + tai.lian2);
check('連莊第3局才給三連莊 8 台（6+8=14）', tai.lian3 === 14, 'got ' + tai.lian3);
check('三連莊明細有記錄', /三連莊/.test(tai.lian3Text), tai.lian3Text);
check('門前清明細列出門前清', /門前清/.test(tai.menqingText), tai.menqingText);
check('有副露時不是門前清（門風清）', /門風清/.test(tai.menfengText) && !/門前清/.test(tai.menfengText), tai.menfengText);

// 流局連莊 + 0 台台種隱藏
const extra = await page.evaluate(() => {
  const g = window.game;
  const r = {};
  // 流局：莊家連莊 +2 台
  g.scores = [0,0,0,0]; g.taiDetails = [{},{},{},{}];
  g.dealer = 0; g.dealerRound = 0; g.gameOver = false;
  g.endGame('流局', -1);
  r.liuJuScore = g.scores[0];
  r.liuJuText = g.taiText(0);
  r.dealerRoundAfter = g.dealerRound;
  // 0 台台種（吃/碰）不顯示
  g.scores = [0,0,0,0]; g.taiDetails = [{},{},{},{}];
  g.addTai(0, 'chi'); g.addTai(0, 'peng');
  r.zeroTaiText = g.taiText(0);
  // 有台時才顯示
  g.addTai(0, 'base');
  r.withTaiText = g.taiText(0);
  g.gameOver = false;
  g.dealerRound = 0;
  return r;
});
check('流局時莊家連莊 +2 台', extra.liuJuScore === 2, 'got ' + extra.liuJuScore);
check('流局連莊明細有記錄', /流局連莊/.test(extra.liuJuText), extra.liuJuText);
check('流局後連莊次數遞增', extra.dealerRoundAfter === 1, 'got ' + extra.dealerRoundAfter);
check('0 台的台種（吃/碰）不顯示', extra.zeroTaiText === '無台', extra.zeroTaiText);
check('有台時才顯示明細', /底台/.test(extra.withTaiText), extra.withTaiText);

// ---------- 6c. 進階牌型 / 詐胡 / 莊家輪替 / 放炮 ----------
console.log('\n[6c] 進階牌型 · 詐胡攔截 · 莊家輪替 · 放炮');
const adv = await page.evaluate(() => {
  const g = window.game;
  const st = g.state;
  const T = (suit, num) => ({ suit, num, id: `${suit}_${num}_x` });
  const r = {};
  const reset = (melds = []) => {
    st.players = [[], [], [], []];
    st.melds = [melds[0] || [], melds[1] || [], melds[2] || [], melds[3] || []];
    g.scores = [0, 0, 0, 0];
    g.taiDetails = [{}, {}, {}, {}];
  };

  // 大三元 / 大四喜
  reset();
  st.players[0] = [T('SANYUAN',1),T('SANYUAN',1),T('SANYUAN',1),
                   T('SANYUAN',2),T('SANYUAN',2),T('SANYUAN',2),
                   T('SANYUAN',3),T('SANYUAN',3),T('SANYUAN',3),
                   T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',5),T('WAN',6),T('WAN',7)];
  r.dragonCount = st.analyzeHand(0).dragonCount;
  reset();
  st.players[0] = [T('FENG',1),T('FENG',1),T('FENG',1),T('FENG',2),T('FENG',2),T('FENG',2),
                   T('FENG',3),T('FENG',3),T('FENG',3),T('FENG',4),T('FENG',4),T('FENG',4),
                   T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4)];
  r.windCount = st.analyzeHand(0).windCount;

  // 七對子 / 大車 / 清碰
  reset();
  const pairs = [['WAN',1],['WAN',1],['WAN',2],['WAN',2],['WAN',3],['WAN',3],
                 ['TONG',5],['TONG',5],['TONG',7],['TONG',7],['TIAO',3],['TIAO',3],
                 ['FENG',1],['FENG',1]];
  st.players[0] = pairs.map(([s, n]) => T(s, n));
  r.isAllPairs = st.analyzeHand(0).isAllPairs;
  reset();
  st.players[0] = [T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',8),T('WAN',9),T('WAN',10),
                   T('WAN',4),T('WAN',5),T('WAN',6),T('WAN',7),T('TONG',1),T('TONG',2),
                   T('TONG',3),T('TONG',4)];
  r.daChe = st.analyzeHand(0).daChe;
  reset([[{type:'peng', tiles:[T('FENG',1),T('FENG',1),T('FENG',1)]}]]);
  st.players[0] = [T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',5),T('WAN',6),
                   T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),T('TIAO',5)];
  r.qingPeng = st.analyzeHand(0).qingPeng;

  // 詐胡攔截
  reset();
  st.players[0] = [T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',5),T('WAN',6),
                   T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('TONG',4),T('TONG',5),T('TONG',6),T('TIAO',1)];
  r.validHuShape = st.canHu(0, T('TIAO',1));
  r.validHuContent = st.isValidWinTile(0, T('TIAO',1));
  r.fakeUnrelated = st.isValidWinTile(0, T('FENG',3));
  reset();
  st.players[0] = [T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',5),T('WAN',6),
                   T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('TIAO',1),T('TIAO',2),T('TIAO',3),T('TIAO',9)];
  r.fakeIncomplete = st.canHu(0, T('TIAO',4));

  // 莊家輪替（用明確旗標 dealerLianZhuang）
  g.dealerSeat = 0; g.dealer = 0; g.dealerRound = 0;
  g.dealerLianZhuang = false; g.lastRoundStuck = false;
  g.restart();
  r.seatAfter1 = g.dealerSeat;                       // 沒連莊 → 換到 seat 1
  g.dealerSeat = 1; g.dealer = 1; g.dealerRound = 1;
  g.dealerLianZhuang = true; g.lastRoundStuck = false;
  g.restart();
  r.staysOnDealerWin = (g.dealerSeat === 1);         // 莊家胡牌 → 連莊不換
  g.dealerSeat = 2; g.dealer = 2; g.dealerRound = 0;
  g.dealerLianZhuang = true; g.lastRoundStuck = true;
  g.restart();
  r.staysOnDraw = (g.dealerSeat === 2);              // 流局 → 連莊不換

  // 放炮
  reset();
  g.dealer = 1; g.dealerRound = 0;
  g.settleWin(0, false, { paoPlayer: 1 });
  r.paoLoser = g.scores[1];
  r.paoText = g.taiText(1);
  reset();
  g.dealer = 1;
  g.settleWin(0, true);
  r.zimoNoPao = g.scores[1];
  // 還原成玩家 0 當莊（避免影響後續 [7] 的測試前提）
  g.dealerSeat = 0; g.dealer = 0; g.dealerRound = 0;
  g.dealerLianZhuang = true;   // 連莊 → 保持玩家 0 當莊
  g.lastRoundStuck = false;
  g.restart();
  r.finalSeat = g.dealerSeat;
  return r;
});
check('大三元：3 個三元牌刻子', adv.dragonCount === 3, 'got ' + adv.dragonCount);
check('大四喜：4 個風牌刻子', adv.windCount === 4, 'got ' + adv.windCount);
check('七對子偵測', adv.isAllPairs === true, 'got ' + adv.isAllPairs);
check('大車偵測（0-1-2 + 8-9-10）', adv.daChe === true, 'got ' + adv.daChe);
check('清碰偵測', adv.qingPeng === true, 'got ' + adv.qingPeng);
check('合法胡牌：形狀通過', adv.validHuShape === true, 'got ' + adv.validHuShape);
check('合法胡牌：內容通過（湊對眼）', adv.validHuContent === true, 'got ' + adv.validHuContent);
check('詐胡擋下：不相干的牌', adv.fakeUnrelated === false, 'got ' + adv.fakeUnrelated);
check('詐胡擋下：牌型不完整', adv.fakeIncomplete === false, 'got ' + adv.fakeIncomplete);
check('莊家輪替：下一局換莊', adv.seatAfter1 === 1, 'got ' + adv.seatAfter1);
check('莊家胡牌 → 連莊不換', adv.staysOnDealerWin === true, 'got ' + adv.staysOnDealerWin);
check('流局 → 連莊不換', adv.staysOnDraw === true, 'got ' + adv.staysOnDraw);
check('放炮：放炮者扣台', adv.paoLoser < 0, 'got ' + adv.paoLoser);
check('放炮：明細顯示負台', /放炮/.test(adv.paoText), adv.paoText);
check('自摸：無人放炮扣台', adv.zimoNoPao === 0, 'got ' + adv.zimoNoPao);
check('還原：玩家 0 回到莊家', adv.finalSeat === 0, 'got ' + adv.finalSeat);

// ---------- 7. 重新開始 ----------
console.log('\n[7] 重新開始');
const restart = await page.evaluate(async () => {
  const g = window.game;
  g.restart();
  await new Promise(r => setTimeout(r, 300));
  const st = g.state;
  return {
    panelHidden: !document.getElementById('endPanel').classList.contains('show'),
    gameOver: g.gameOver,
    scores: g.scores.slice(),
    taiDetails: g.taiDetails.map(d => Object.keys(d)),
    hands: st.players.map(p => p.length),
    wall: st.wall.length,
    melds: st.melds.map(m => m.length),
    hand0: st.players[0].length,
    flowers: st.flowers.length,
    totalTiles: st.players.reduce((a,p)=>a+p.length,0) + st.wall.length + st.flowers.length,
    playerTurn: g.isPlayerTurn,
    dealer: g.dealer,
  };
});
check('結算面板已隱藏', restart.panelHidden);
check('gameOver 已重置', restart.gameOver === false);
check('台數已歸零', restart.scores.every(s => s === 0), JSON.stringify(restart.scores));
check('台數明細已重置', restart.taiDetails.every(d => Object.keys(d).length === 0), JSON.stringify(restart.taiDetails));
// ⚠️ 莊家會輪替 → 不能寫死玩家 0 是莊家
check('莊家 17 張 / 其他 16 張', (() => {
  const h = restart.hands, d = restart.dealer;
  return h[d] === 17 && h.filter((_, i) => i !== d).every(x => x === 16);
})(), JSON.stringify(restart.hands) + ' dealer=' + restart.dealer);
check('牌堆剩 79 張左右（144 - 65）', restart.wall > 60 && restart.wall < 90, 'wall=' + restart.wall);
check('牌張總數守恆（144，含花牌）', restart.totalTiles === 144, 'got ' + restart.totalTiles + ' (hand+wall+flowers)');
check('副露已清空', restart.melds.every(m => m === 0), JSON.stringify(restart.melds));
check('輪到玩家（莊家是玩家 0 時）', restart.playerTurn === (restart.dealer === 0), 'playerTurn=' + restart.playerTurn + ' dealer=' + restart.dealer);

// ---------- 8. AI 邏輯 ----------
console.log('\n[8] AI 邏輯（不再是亂吃亂碰）');
const ai = await page.evaluate(() => {
  const g = window.game;
  const st = g.state;
  const T = (suit, num) => ({ suit, num, id: `${suit}_${num}_x` });
  const save = [st.players[1].slice(), st.players[2].slice(), st.players[3].slice()];
  const saveMelds = st.melds.map(m => m.slice());
  const r = {};

  // AI1 手上有 2 張 5 萬 + 雜牌 → 應該碰（手上剛好一對）
  st.players[1] = [T('WAN',5),T('WAN',5),T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',7),T('WAN',8)];
  st.melds[1] = [];
  r.peng_pair = g.ai[1].shouldPeng(T('WAN',5), st);
  // AI2 手上有 3 張 5 萬 → 明槓
  st.players[2] = [T('WAN',5),T('WAN',5),T('WAN',5),T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',7)];
  st.melds[2] = [];
  r.kang_three = g.ai[2].shouldKang(T('WAN',5), st);
  // AI3 手上有東東 → 字牌必碰
  st.players[3] = [T('FENG',1),T('FENG',1),T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',7),T('WAN',8)];
  st.melds[3] = [];
  r.peng_honor = g.ai[3].shouldPeng(T('FENG',1), st);
  // AI1 手上只有 1 張 5 萬 → 不該碰
  st.players[1] = [T('WAN',5),T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',7),T('WAN',8),T('TONG',1)];
  r.peng_single = g.ai[1].shouldPeng(T('WAN',5), st);
  // AI1 吃牌會拆掉對子 → 不吃
  st.players[1] = [T('WAN',3),T('WAN',3),T('WAN',4),T('WAN',1),T('WAN',7),T('WAN',8),T('TONG',1)];
  r.chi_breakPair = g.ai[1].shouldChi(T('WAN',5), st);
  // AI1 有 2,3,4 萬 → 吃 5 萬不拆對子 → 可以吃
  st.players[1] = [T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',1),T('WAN',7),T('WAN',8),T('TONG',1)];
  r.chi_ok = g.ai[1].shouldChi(T('WAN',5), st);
  // 副露已滿 4 → 不能再吃碰槓
  st.players[1] = [T('WAN',5),T('WAN',5),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',7)];
  st.melds[1] = [{},{},{},{},{}];
  r.peng_full = g.ai[1].shouldPeng(T('WAN',5), st);
  r.kang_full = g.ai[1].shouldKang(T('WAN',5), st);

  // 打牌策略：孤張優先
  st.players[1] = [T('WAN',1),T('WAN',2),T('WAN',3),T('FENG',1),T('SANYUAN',1),T('SANYUAN',2),T('TONG',1)];
  st.melds[1] = [];
  const idx = g.ai[1].chooseDiscard(st);
  r.discardIdx = idx;
  r.discardTile = `${st.players[1][idx].suit}${st.players[1][idx].num}`;

  // 還原
  st.players[1] = save[0]; st.players[2] = save[1]; st.players[3] = save[2];
  st.melds.forEach((m,i) => { st.melds[i] = saveMelds[i]; });
  return r;
});
check('AI 手上有一對會碰', ai.peng_pair === true, 'got ' + ai.peng_pair);
check('AI 手上三張會槓', ai.kang_three === true, 'got ' + ai.kang_three);
check('AI 碰到字牌必碰', ai.peng_honor === true, 'got ' + ai.peng_honor);
check('AI 手上只有單張不碰', ai.peng_single === false, 'got ' + ai.peng_single);
check('AI 不吃會拆對子的牌', ai.chi_breakPair === false, 'got ' + ai.chi_breakPair);
check('AI 吃不會拆對子時可以吃', ai.chi_ok === true, 'got ' + ai.chi_ok);
check('副露滿 5 不能再碰', ai.peng_full === false, 'got ' + ai.peng_full);
check('副露滿 5 不能再槓', ai.kang_full === false, 'got ' + ai.kang_full);
check('AI 打牌會選離群獨的牌', ai.discardTile === 'FENG1' || ai.discardTile === 'SANYUAN1' || ai.discardTile === 'TONG1', 'picked ' + ai.discardTile);

// ---------- 9. 索賠優先序 ----------
console.log('\n[9] 索賠優先序（胡 > 碰/槓 > 吃）');
const claim = await page.evaluate(() => {
  const g = window.game;
  const st = g.state;
  const T = (suit, num) => ({ suit, num, id: `${suit}_${num}_x` });
  const save = st.players.map(p => p.slice());
  const saveMelds = st.melds.map(m => m.slice());
  const saveDiscard = st.lastDiscard, saveDiscardP = st.lastDiscardPlayer;
  const r = {};

  // 玩家 0 可以胡（手牌 16 張 + 別人打出的 TIAO_3 = 17 張 5 面子+1對眼）
  // 玩家 1 可以碰（手上有兩張 TIAO_3）
  st.players[0] = [T('WAN',1),T('WAN',2),T('WAN',3), T('WAN',4),T('WAN',5),T('WAN',6),
                   T('WAN',7),T('WAN',8),T('WAN',9), T('TONG',1),T('TONG',2),T('TONG',3),
                   T('SANYUAN',1),T('SANYUAN',1), T('TIAO',4),T('TIAO',5)];
  st.players[1] = [T('TIAO',3),T('TIAO',3),T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',7),
                   T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('FENG',1),T('FENG',2),T('FENG',3),T('FENG',4),T('SANYUAN',2)];
  st.players[2] = [T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',5),T('WAN',6),
                   T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('TIAO',1),T('TIAO',2),T('TIAO',4),T('TIAO',5),T('SANYUAN',1)];
  st.players[3] = [T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',5),T('WAN',6),
                   T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('TIAO',1),T('TIAO',2),T('TIAO',4),T('TIAO',5),T('SANYUAN',1)];
  st.melds = [[],[],[],[]];
  st.lastDiscard = T('TIAO',3);
  st.lastDiscardPlayer = 2;
  g.checkClaims(T('TIAO',3), 2);
  r.queue = (g.claimLog||[]).slice();
  r.humanContext = g.claimContext;

  // 只有吃的情況：discardPlayer=0 → 上家是 player1；player3 是對家不能吃
  const plain = [T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',5),T('WAN',6),
                  T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                  T('TIAO',1),T('TIAO',2),T('TIAO',4),T('TIAO',5),T('SANYUAN',1)];
  st.players[0] = plain.slice();
  st.players[2] = plain.slice();
  st.players[3] = plain.slice();
  // player1（上家）有 TIAO_6,TIAO_7 → 可以吃 TIAO_8
  st.players[1] = [T('TIAO',6),T('TIAO',7),T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),
                   T('WAN',5),T('WAN',6),T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),
                   T('TONG',2),T('TONG',3),T('FENG',1),T('FENG',2)];
  st.melds = [[],[],[],[]];
  st.lastDiscard = T('TIAO',8);
  st.lastDiscardPlayer = 0;
  g.checkClaims(T('TIAO',8), 0);
  r.chiQueue = (g.claimLog||[]).slice();

  // 還原
  st.players.forEach((p,i) => { st.players[i] = save[i]; });
  st.melds.forEach((m,i) => { st.melds[i] = saveMelds[i]; });
  st.lastDiscard = saveDiscard; st.lastDiscardPlayer = saveDiscardP;
  return r;
});
check('胡牌排第一優先（tier 1）', claim.queue.some(q => q.includes(':hu:t1')), JSON.stringify(claim.queue));
check('碰排在吃之前', (() => {
  const pi = claim.queue.findIndex(q => q.includes(':peng'));
  const ci = claim.queue.findIndex(q => q.includes(':chi'));
  return pi < 0 || (ci >= 0 && pi < ci);
})(), JSON.stringify(claim.queue));
check('吃只給上家（discardPlayer=0 → 上家 player1）', claim.chiQueue.filter(q => q.includes(':chi')).every(q => q.startsWith('1:chi')) && claim.chiQueue.some(q => q.startsWith('1:chi')), JSON.stringify(claim.chiQueue));
check('真人有索賠機會時先問真人', claim.humanContext === 'human', String(claim.humanContext));

// ---------- 10. 執行時錯誤 ----------
console.log('\n[10] 執行時錯誤檢查');
check('全程無 console error / pageerror', errors.length === 0, errors.slice(0,5).join(' | '));

console.log('\n========================================');
console.log(`  通過 ${pass} / 失敗 ${fail}`);
if (failures.length) { console.log('  失敗項目:'); failures.forEach(f => console.log('   - ' + f)); }
console.log('========================================');
await browser.close();
process.exit(fail > 0 ? 1 : 0);
