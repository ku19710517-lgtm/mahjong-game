// 真實對局實測：自動打到有人胡牌 / 流局，驗證完整流程
import { createRequire } from 'module';
import { execSync } from 'child_process';
const require = createRequire(import.meta.url);
const gRoot = process.env.NPM_GLOBAL_ROOT || execSync('npm root -g').toString().trim();
const { chromium } = require(gRoot.replace(/\\/g, '/') + '/playwright');

const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=default','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));

await page.goto((process.env.MJ_URL || 'http://127.0.0.1:8794/') + '?cb=' + Date.now(), { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);

// 安裝自動出牌機器人：直接在頁面內定時驅動真人回合
await page.evaluate(() => {
  window.__log = [];
  const g = window.game;
  const origShow = g.showMessage.bind(g);
  g.showMessage = (t) => { window.__log.push('MSG:' + t); origShow(t); };

  // 攔截索賠按鈕：真人自動決定
  const origActions = g.showActions.bind(g);
  g.showActions = (acts) => {
    origActions(acts);
    if (acts.includes('pass')) {
      if (acts.includes('hu')) { window.__log.push('CLAIM:hu'); g.playerHu(); }
      else if (acts.includes('peng')) { window.__log.push('CLAIM:peng'); g.playerPeng(); }
      else if (acts.includes('chi')) { window.__log.push('CLAIM:chi'); g.playerChi(); }
      else { window.__log.push('CLAIM:pass'); g.playerPass(); }
    }
  };

  // 自動出牌：真人回合時直接呼叫 onTileClick
  window.__auto = setInterval(() => {
    if (g.gameOver || !g.isPlayerTurn) return;
    if (g.state.currentPlayer !== 0) return;
    const hand = g.state.players[0];
    if (!hand.length) return;
    // 選一張打：優先孤張
    const counts = {};
    hand.forEach((t, idx) => { const k = t.suit+'_'+t.num; (counts[k] = counts[k]||[]).push(idx); });
    let pick = 0;
    for (const [k, idxs] of Object.entries(counts)) {
      if (idxs.length === 1) { pick = idxs[0]; break; }
    }
    window.__log.push('DISCARD:' + hand[pick].suit + hand[pick].num);
    g.onTileClick(pick);
  }, 300);
});

const result = await page.evaluate(async () => {
  const start = Date.now();
  while (!window.game.gameOver && Date.now() - start < 150000) {
    await new Promise(r => setTimeout(r, 250));
  }
  clearInterval(window.__auto);
  const g = window.game;
  const st = g.state;
  return {
    gameOver: g.gameOver,
    elapsed: Math.round((Date.now() - start) / 1000),
    log: window.__log.slice(0, 80),
    logCount: window.__log.length,
    endTitle: document.getElementById('endTitle').textContent,
    endPanelShown: document.getElementById('endPanel').classList.contains('show'),
    endScores: document.getElementById('endScores').innerText,
    endScoresHTML: document.getElementById('endScores').innerHTML,
    taiDetails: g.taiDetails.map(d => Object.entries(d).map(([k,v]) => k+'x'+v.count+'+'+v.tai)),
    scores: g.scores.slice(),
    wallLeft: st.wall.length,
    flowers: st.flowers.length,
    // 牌張守恆：手牌 + 牌堆 + 花牌 + 棄牌 + 副露 = 144
    total: st.players.reduce((a,p)=>a+p.length,0) + st.wall.length + st.flowers.length
         + st.discards.reduce((a,d)=>a+d.length,0)
         + st.melds.reduce((a,m)=>a+m.reduce((b,x)=>b+x.tiles.length,0),0)
         + (st.winningTile ? 1 : 0),
    meldTiles: st.melds.reduce((a,m)=>a+m.reduce((b,x)=>b+x.tiles.length,0),0),
    kangCount: st.melds.reduce((a,m)=>a+m.filter(x=>x.type==='kang').length,0),
    meldTypes: st.melds.map(m => m.map(x=>x.type).join('/')),
    discards: st.discards.map(d => d.length),
    melds: st.melds.map(m => m.length),
    hands: st.players.map(p => p.length),
    dialogueShown: document.getElementById('dialogue').classList.contains('show'),
    dialogueText: document.getElementById('dialogueText').textContent,
    dialogueName: document.getElementById('dialogueName').textContent,
    turnText: document.getElementById('turnText').textContent,
    soundCalls: window.__soundCalls || 0,
  };
});

console.log('=== 真實對局實測 ===');
console.log('結束:', result.gameOver, '| 耗時', result.elapsed, '秒');
console.log('結算標題:', result.endTitle);
console.log('結算面板顯示:', result.endPanelShown);
console.log('結算台數:\n' + result.endScores);
console.log('台種明細 HTML 含明細行:', result.endScoresHTML.includes('tai-detail'));
console.log('各家台種:', JSON.stringify(result.taiDetails));
console.log('各家台數:', JSON.stringify(result.scores));
console.log('牌堆剩:', result.wallLeft, '| 花牌:', result.flowers);
console.log('棄牌數:', JSON.stringify(result.discards), '| 副露數:', JSON.stringify(result.melds), '| 手牌:', JSON.stringify(result.hands));
console.log('牌張總數(手+堆+花+棄+副露):', result.total, '/ 144', result.total === 144 ? '✅ 守恆' : '❌ 不守恆 (差 ' + (result.total-144) + ')');
console.log('槓數:', result.kangCount, '| 各家副露:', JSON.stringify(result.meldTypes));
console.log('事件數:', result.logCount);
console.log('對話:', result.dialogueShown ? result.dialogueName + ': ' + result.dialogueText : '(未顯示)');
console.log('回合文字:', result.turnText);
console.log('前 50 個事件:');
result.log.slice(0, 50).forEach(l => console.log('   ' + l));
console.log('console errors:', errors.length ? errors.slice(0,5).join(' | ') : 'none');

await browser.close();
process.exit(result.gameOver ? 0 : 1);
