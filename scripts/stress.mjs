// 多局壓力測試：連跑 N 局，每局都檢查牌張守恆與無 console error
import { createRequire } from 'module';
import { execSync } from 'child_process';
const require = createRequire(import.meta.url);
const gRoot = process.env.NPM_GLOBAL_ROOT || execSync('npm root -g').toString().trim();
const { chromium } = require(gRoot.replace(/\\/g, '/') + '/playwright');

const N = Number(process.argv[2] || 5);
const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=default','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));

await page.goto((process.env.MJ_URL || 'http://127.0.0.1:8794/') + '?cb=' + Date.now(), { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);

let ok = 0, bad = 0;
const results = [];

for (let i = 1; i <= N; i++) {
  const r = await page.evaluate(async () => {
    const g = window.game;
    g.restart();
    await new Promise(r => setTimeout(r, 300));
    const st = g.state;
    const total = () => st.players.reduce((a,p)=>a+p.length,0) + st.wall.length + st.flowers.length
        + st.discards.reduce((a,d)=>a+d.length,0)
        + st.melds.reduce((a,m)=>a+m.reduce((b,x)=>b+x.tiles.length,0),0)
        + (st.winningTile ? 1 : 0);

    const origActions = g.showActions.bind(g);
    g.showActions = (acts) => {
      origActions(acts);
      if (acts.includes('pass')) {
        if (acts.includes('hu')) g.playerHu();
        else if (acts.includes('peng')) g.playerPeng();
        else if (acts.includes('chi')) g.playerChi();
        else g.playerPass();
      }
    };
    const auto = setInterval(() => {
      if (g.gameOver || !g.isPlayerTurn || g.state.currentPlayer !== 0) return;
      const hand = g.state.players[0];
      if (!hand.length) return;
      const counts = {};
      hand.forEach((t, idx) => { const k = t.suit+'_'+t.num; (counts[k]=counts[k]||[]).push(idx); });
      let pick = 0;
      for (const [k, idxs] of Object.entries(counts)) if (idxs.length === 1) { pick = idxs[0]; break; }
      g.onTileClick(pick);
    }, 200);

    const start = Date.now();
    while (!g.gameOver && Date.now() - start < 130000) await new Promise(r => setTimeout(r, 200));
    clearInterval(auto);

    // 重置攔截器
    g.showActions = origActions;

    const t = total();
    return {
      over: g.gameOver,
      elapsed: Math.round((Date.now()-start)/1000),
      total: t,
      conserved: t === 144,
      title: document.getElementById('endTitle').textContent,
      panelShown: document.getElementById('endPanel').classList.contains('show'),
      scores: g.scores.slice(),
      melds: st.melds.map(m=>m.length),
      discards: st.discards.map(d=>d.length),
      hands: st.players.map(p=>p.length),
      kang: st.melds.reduce((a,m)=>a+m.filter(x=>x.type==='kang').length,0),
      undefInMeld: st.melds.some(m=>m.some(x=>x.tiles.some(t=>!t))),
    };
  });

  const pass = r.over && r.conserved && r.panelShown && !r.undefInMeld;
  if (pass) ok++; else bad++;
  results.push({ i, pass, ...r });
  console.log(`第 ${i} 局: ${pass ? '✅' : '❌'} | ${r.title} | ${r.elapsed}s | 牌數 ${r.total}/144 ${r.conserved?'✅':'❌'} | 副露 ${JSON.stringify(r.melds)} | 棄 ${JSON.stringify(r.discards)} | 手 ${JSON.stringify(r.hands)} | 槓 ${r.kang}`);
}

console.log('\n========================================');
console.log(`  ${N} 局：通過 ${ok} / 失敗 ${bad}`);
console.log('========================================');
console.log('console errors:', errors.length ? errors.slice(0,6).join(' | ') : 'none');
await browser.close();
process.exit(bad > 0 || errors.length > 0 ? 1 : 0);
