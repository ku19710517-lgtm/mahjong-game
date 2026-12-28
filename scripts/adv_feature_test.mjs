// 進階功能測試：大三元/大四喜/七對子/大車/清碰/天胡/地胡/詐胡/莊家輪替/放炮
import { createRequire } from 'module';
import { execSync } from 'child_process';
const require = createRequire(import.meta.url);
const gRoot = process.env.NPM_GLOBAL_ROOT || execSync('npm root -g').toString().trim();
const { chromium } = require(gRoot.replace(/\\/g, '/') + '/playwright');

const BASE = process.argv[2] || 'http://127.0.0.1:8794/';
const URL = BASE + '?cb=' + Date.now();
const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=default','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);

const r = await page.evaluate(() => {
  const T = (suit, num) => ({ suit, num, id: `${suit}_${num}_x` });
  const g = window.game;
  const st = g.state;
  const out = {};

  const reset = (melds = []) => {
    st.players = [[],[],[],[]];
    st.melds = [melds[0]||[], melds[1]||[], melds[2]||[], melds[3]||[]];
    g.scores = [0,0,0,0];
    g.taiDetails = [{},{},{},{}];
  };

  // ---------- 1. 大三元：中發白三個刻子 ----------
  reset();
  st.players[0] = [
    T('SANYUAN',1),T('SANYUAN',1),T('SANYUAN',1),   // 中
    T('SANYUAN',2),T('SANYUAN',2),T('SANYUAN',2),   // 發
    T('SANYUAN',3),T('SANYUAN',3),T('SANYUAN',3),   // 白
    T('WAN',1),T('WAN',2),T('WAN',3),
    T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),
  ];
  const a1 = st.analyzeHand(0);
  out.dragonCount = a1.dragonCount;
  out.windCount = a1.windCount;

  // ---------- 2. 大四喜：東南西北四個刻子 ----------
  reset();
  st.players[0] = [
    T('FENG',1),T('FENG',1),T('FENG',1),
    T('FENG',2),T('FENG',2),T('FENG',2),
    T('FENG',3),T('FENG',3),T('FENG',3),
    T('FENG',4),T('FENG',4),T('FENG',4),
    T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),
  ];
  out.windCount2 = st.analyzeHand(0).windCount;

  // ---------- 3. 七對子：14 張全是對子，無副露 ----------
  reset();
  st.players[0] = [];
  for (const [s,n] of [['WAN',1],['WAN',1],['WAN',2],['WAN',2],['WAN',3],['WAN',3],
                       ['TONG',5],['TONG',5],['TONG',7],['TONG',7],
                       ['TIAO',3],['TIAO',3],['FENG',1],['FENG',1]]) {
    st.players[0].push(T(s,n));
  }
  const a3 = st.analyzeHand(0);
  out.isAllPairs = a3.isAllPairs;
  out.pairs = a3.pairs;

  // ---------- 4. 大車：0-1-2 與 8-9-10 各一組 ----------
  reset();
  st.players[0] = [
    T('WAN',1),T('WAN',2),T('WAN',3),
    T('WAN',8),T('WAN',9),T('WAN',10),
    T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('TONG',1),T('TONG',2),T('TONG',3),T('TONG',4),
  ];
  out.daChe = st.analyzeHand(0).daChe;

  // ---------- 5. 清碰：碰風牌 + 手上無字牌 ----------
  reset([[{type:'peng', tiles:[T('FENG',1),T('FENG',1),T('FENG',1)]}]]);
  st.players[0] = [
    T('WAN',1),T('WAN',2),T('WAN',3),T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9),T('TONG',1),T('TONG',2),T('TONG',3),T('TIAO',5),
  ];
  out.qingPeng = st.analyzeHand(0).qingPeng;

  // ---------- 6. 詐胡攔截 ----------
  // 手牌是 5 面子 + 1 對（可胡），但宣告的牌是「插三四」
  reset();
  st.players[0] = [
    T('WAN',1),T('WAN',2),T('WAN',3),
    T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9),
    T('TONG',1),T('TONG',2),T('TONG',3),
    T('TIAO',1),T('TIAO',2),T('TIAO',3),
    T('TIAO',9),
  ];
  // 加 TIAO_4 → 17 張但湊不出 5 面子+1 對眼 → 應擋
  out.fakeIncomplete = st.canHu(0, T('TIAO',4));
  // 真正的插牌：手牌 13 張 + 宣告 TIAO_9 → 湊 1,2,3 + 9... 手牌已有 1,2,3
  // 測試：手牌湊好 5 面子 + 1 對眼（14 張已含對眼），宣告一張多餘牌
  reset();
  st.players[0] = [
    T('WAN',1),T('WAN',2),T('WAN',3),
    T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9),
    T('TONG',1),T('TONG',2),T('TONG',3),
    T('TIAO',1),T('TIAO',2),T('TIAO',3),
    T('TIAO',4),
  ];
  // 宣告 TIAO_5：手牌 16 張 + 1 = 17 張，湊不出 5 面子+1 對眼 → 應擋
  out.fakeWrongCount = st.canHu(0, T('TIAO',5));
  // 合法胡牌：16 張麻將 = 5 面子 + 1 對眼 = 17 張 → 手牌 16 張 + 宣告 1 張
  reset();
  st.players[0] = [
    T('WAN',1),T('WAN',2),T('WAN',3),
    T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9),
    T('TONG',1),T('TONG',2),T('TONG',3),
    T('TONG',4),T('TONG',5),T('TONG',6),
    T('TIAO',1),
  ];
  // 宣告 TIAO_1 → 湊成對眼 → 合法胡牌
  out.validHu_shape = st.canHu(0, T('TIAO',1));
  out.validHu_content = st.isValidWinTile(0, T('TIAO',1));
  // 宣告一張能湊成對眼的
  out.validHu_pair = st.isValidWinTile(0, T('TIAO',1));
  // 宣告一張能湊成刻子的：
  // 手牌 = WAN_1×2（待湊刻子）+ 4 個順子（12 張）+ 對眼 TIAO_1×2 = 16 張
  // 宣告 WAN_1 → 湊成 WAN_1×3 刻子 → 5 面子 + 1 對眼 = 17 張 ✅
  reset();
  st.players[0] = [
    T('WAN',1),T('WAN',1),                   // 待湊刻子
    T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9),
    T('TONG',1),T('TONG',2),T('TONG',3),
    T('TONG',4),T('TONG',5),T('TONG',6),
    T('TIAO',1),T('TIAO',1),
  ];
  out.validHu_kongs = st.isValidWinTile(0, T('WAN',1));
  out.kongHandLen = st.players[0].length;
  out.kongSameCount = st.players[0].filter(t => t.suit === 'WAN' && t.num === 1).length;
  out.kongShape = st.canHu(0, T('WAN',1));
  // 插牌測試：手牌湊好 5 面子 + 1 對眼（16 張），宣告一張完全不相干的牌
  reset();
  st.players[0] = [
    T('WAN',1),T('WAN',2),T('WAN',3),
    T('WAN',4),T('WAN',5),T('WAN',6),
    T('WAN',7),T('WAN',8),T('WAN',9),
    T('TONG',1),T('TONG',2),T('TONG',3),
    T('TONG',4),T('TONG',5),T('TONG',6),
    T('TIAO',1),
  ];
  out.fakeUnrelated = st.isValidWinTile(0, T('FENG',3));   // 風牌插不進去

  // ---------- 7. 莊家輪替（用明確旗標 dealerLianZhuang）----------
  reset();
  g.dealerSeat = 0; g.dealer = 0; g.dealerRound = 0;
  g.dealerLianZhuang = false; g.lastRoundStuck = false;
  g.restart();
  out.seatAfterFirst = g.dealerSeat;              // 沒連莊 → 換到 seat 1
  // 莊家胡牌 → 連莊（不換）
  g.dealerSeat = 1; g.dealer = 1; g.dealerRound = 1;
  g.dealerLianZhuang = true; g.lastRoundStuck = false;
  g.restart();
  out.staysDealer = (g.dealerSeat === 1);
  // 流局 → 連莊（不換）
  g.dealerSeat = 2; g.dealer = 2; g.dealerRound = 0;
  g.dealerLianZhuang = true; g.lastRoundStuck = true;
  g.restart();
  out.staysDealerOnDrawn = (g.dealerSeat === 2);
  // 還原成玩家 0 當莊
  g.dealerSeat = 0; g.dealer = 0; g.dealerRound = 0;
  g.dealerLianZhuang = true; g.lastRoundStuck = false;
  g.restart();
  out.finalSeat = g.dealerSeat;

  // ---------- 8. 放炮台數 ----------
  reset();
  g.dealer = 1;
  g.dealerRound = 0;
  st.melds[0] = [];
  // 模擬：放炮者 = 1，胡牌者 = 0
  g.settleWin(0, false, { paoPlayer: 1 });
  out.paoWinner = g.scores[0];
  out.paoLoser = g.scores[1];
  out.paoText = g.taiText(1);

  reset();
  g.dealer = 1;
  g.settleWin(0, true);   // 自摸 → 沒有放炮
  out.zimoNoPao = g.scores[1];

  return out;
});

const check = (name, cond, detail = '') => {
  console.log((cond ? '  OK   ' : '  FAIL ') + name + (cond ? '' : ' → ' + detail));
  if (!cond) process.exitCode = 1;
};

console.log('=== 進階功能測試 ===');
check('大三元：3 個三元牌刻子', r.dragonCount === 3, 'got ' + r.dragonCount);
check('大四喜：4 個風牌刻子', r.windCount2 === 4, 'got ' + r.windCount2);
check('七對子：14 張全對子', r.isAllPairs === true, 'got ' + r.isAllPairs);
check('七對子：對子數 = 7', r.pairs === 7, 'got ' + r.pairs);
check('大車：0-1-2 + 8-9-10', r.daChe === true, 'got ' + r.daChe);
check('清碰：碰風牌且手上無字牌', r.qingPeng === true, 'got ' + r.qingPeng);
check('詐胡擋下：手牌不完整', r.fakeIncomplete === false, 'got ' + r.fakeIncomplete);
check('詐胡擋下：張數不對', r.fakeWrongCount === false, 'got ' + r.fakeWrongCount);
check('合法胡牌：形狀通過', r.validHu_shape === true, 'got ' + r.validHu_shape);
check('合法胡牌：內容通過（湊順子）', r.validHu_content === true, 'got ' + r.validHu_content);
check('合法胡牌：內容通過（湊對眼）', r.validHu_pair === true, 'got ' + r.validHu_pair);
check('合法胡牌：內容通過（湊刻子）', r.validHu_kongs === true, 'got ' + r.validHu_kongs + ' (shape=' + r.kongShape + ' len=' + r.kongHandLen + ' same=' + r.kongSameCount + ')');
check('詐胡擋下：不相干的牌', r.fakeUnrelated === false, 'got ' + r.fakeUnrelated);
check('莊家輪替：沒連莊就換莊', r.seatAfterFirst === 1, 'got ' + r.seatAfterFirst);
check('還原：玩家 0 回到莊家', r.finalSeat === 0, 'got ' + r.finalSeat);
check('莊家胡牌 → 連莊不換', r.staysDealer === true, 'got ' + r.staysDealer);
check('流局 → 連莊不換', r.staysDealerOnDrawn === true, 'got ' + r.staysDealerOnDrawn);
check('放炮：放炮者扣台', r.paoLoser < 0, 'got ' + r.paoLoser);
check('放炮：明細顯示負台', /放炮/.test(r.paoText), r.paoText);
check('自摸：無人放炮扣台', r.zimoNoPao === 0, 'got ' + r.zimoNoPao);
console.log('console errors:', errors.length ? errors.slice(0,5).join(' | ') : 'none');

await browser.close();
