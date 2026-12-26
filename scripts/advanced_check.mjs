// 進階規則檢查：找出尚未修的問題
// 測：連莊 / 詐胡 / 台數表 / 碰牌後的張數 / 聽牌提示正確性 / 花牌台數 / 多家同時索賠
import { createRequire } from 'module';
import { execSync } from 'child_process';
const require = createRequire(import.meta.url);
const gRoot = process.env.NPM_GLOBAL_ROOT || execSync('npm root -g').toString().trim();
const { chromium } = require(gRoot.replace(/\\/g, '/') + '/playwright');

const BASE = process.argv[2] || 'http://127.0.0.1:8794/';
const URL = BASE + '?cb=' + Date.now();
const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=default','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);

const r = await page.evaluate(() => {
  const g = window.game;
  const st = g.state;
  const T = (suit, num) => ({ suit, num, id: `${suit}_${num}_x` });
  const out = {};

  // ---------- A. 副露後的張數正確性 ----------
  // 16 張麻將：打出後手牌 = 16 - 3N，摸牌後 = 17 - 3N
  const save = st.players.map(p => p.slice());
  const saveMelds = st.melds.map(m => m.slice());
  st.melds[0] = [];
  st.players[0] = Array.from({length:16}, (_,i) => T('WAN', (i%9)+1));
  out.handSizeNoMeld = st.players[0].length;

  // ---------- B. 碰牌後手牌張數 ----------
  st.players[0] = [T('WAN',5),T('WAN',5),T('WAN',1),T('WAN',2),T('WAN',3),
                   T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),
                   T('TONG',3),T('TIAO',1),T('TIAO',2),T('TIAO',3),T('FENG',1),T('FENG',2)];
  st.melds[0] = [];
  st.lastDiscard = T('WAN',5);
  st.lastDiscardPlayer = 1;
  g.playerPeng();
  out.afterPeng = { hand: st.players[0].length, melds: st.melds[0].length };
  // 期望：手牌 16-2=14，副露 1 → 打出後應為 13（=16-3）
  out.expectedAfterPengDiscard = 16 - 3;

  // ---------- C. 吃牌後手牌張數 ----------
  st.players[0] = [T('WAN',3),T('WAN',4),T('WAN',1),T('WAN',2),T('WAN',7),
                   T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('TIAO',1),T('TIAO',2),T('TIAO',3),T('FENG',1),T('FENG',2),T('FENG',3)];
  st.melds[0] = [];
  st.lastDiscard = T('WAN',5);
  st.lastDiscardPlayer = 1;
  g.playerChi();
  out.afterChi = { hand: st.players[0].length, melds: st.melds[0].length };

  // ---------- D. 詐胡：手牌不完整時能不能宣稱胡 ----------
  st.players[0] = [T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',5),T('WAN',6),
                   T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('TIAO',1),T('TIAO',2),T('TIAO',3),T('SANYUAN',1),T('SANYUAN',2)];
  st.melds[0] = [];
  out.fakeHu = st.canHu(0, T('SANYUAN',3));

  // ---------- E. 連莊：莊家胡牌後下一局是否還是莊家 ----------
  out.dealerChanges = {
    hasDealerField: 'dealer' in st || 'dealerIndex' in st,
    currentPlayerIsZero: st.currentPlayer === 0,
  };

  // ---------- F. 台數表：是否有真實的台種計算 ----------
  out.scoreSystem = {
    hasScoreTable: /台數表|大四喜|門前清|自摸/.test(g.constructor.toString()) ||
                   /大四喜|門前清|門清|自摸/.test(document.body.innerHTML),
    scoreFields: Object.keys(g).filter(k => /score|台|bonus/i.test(k)),
  };

  // ---------- G. 聽牌提示正確性：聽牌提示應為「真正能胡的牌」 ----------
  st.players[0] = [T('WAN',1),T('WAN',2),T('WAN',3), T('WAN',4),T('WAN',5),T('WAN',6),
                   T('WAN',7),T('WAN',8),T('WAN',9), T('TONG',1),T('TONG',2),T('TONG',3),
                   T('SANYUAN',1),T('SANYUAN',1), T('TIAO',5),T('TIAO',6)];
  st.melds[0] = [];
  const ting = st.getTingTiles(0).map(t => t.suit + '_' + t.num);
  // 逐一驗證：把該牌加進手牌後 checkWin 必須為 true
  out.tingAllValid = ting.every(k => {
    const [suit, num] = k.split('_');
    const test = [...st.players[0], { suit, num: parseInt(num), id: 'x' }];
    return st.checkWin(test, 0);
  });
  out.tingCount = ting.length;
  out.tingTiles = ting;

  // ---------- H. 多家同時可碰同一張牌：優先序是否正確 ----------
  st.players[0] = [T('WAN',9),T('WAN',9),T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',7),
                   T('WAN',8),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('FENG',1),T('FENG',2),T('FENG',3),T('FENG',4),T('SANYUAN',2)];
  st.players[1] = [T('WAN',9),T('WAN',9),T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',7),
                   T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('FENG',1),T('FENG',2),T('FENG',3),T('FENG',4),T('SANYUAN',2)];
  st.players[2] = [T('WAN',9),T('WAN',9),T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',7),
                   T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('FENG',1),T('FENG',2),T('FENG',3),T('FENG',4),T('SANYUAN',2)];
  st.players[3] = [T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',5),T('WAN',6),
                   T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),
                   T('TIAO',1),T('TIAO',2),T('TIAO',3),T('SANYUAN',1),T('SANYUAN',1)];
  st.melds = [[],[],[],[]];
  st.lastDiscard = T('WAN',9);
  st.lastDiscardPlayer = 3;
  g.checkClaims(T('WAN',9), 3);
  out.multiClaim = (g.claimLog || []).slice();

  // 還原
  st.players.forEach((p,i) => { st.players[i] = save[i]; });
  st.melds.forEach((m,i) => { st.melds[i] = saveMelds[i]; });
  return out;
});

console.log('=== 進階規則檢查 ===');
console.log('A. 16張手牌基準:', r.handSizeNoMeld, '(應為 16)');
console.log('B. 碰牌後:', JSON.stringify(r.afterPeng), '→ 打出後應為', r.expectedAfterPengDiscard, '張');
console.log('C. 吃牌後:', JSON.stringify(r.afterChi), '→ 打出後應為 13 張');
console.log('D. 詐胡（不完整手牌宣稱胡）:', r.fakeHu, r.fakeHu === false ? '✅ 擋下' : '❌ 沒擋');
console.log('E. 連莊:', JSON.stringify(r.dealerChanges));
console.log('F. 真實台數表:', JSON.stringify(r.scoreSystem));
console.log('G. 聽牌提示:', r.tingCount, '張', JSON.stringify(r.tingTiles), '全部真的能胡?', r.tingAllValid ? '✅' : '❌');
console.log('H. 多家同時碰:', JSON.stringify(r.multiClaim));
console.log('console errors:', errors.length ? errors.slice(0,5).join(' | ') : 'none');

await browser.close();
