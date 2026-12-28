// 手機版實測：iPhone 尺寸 + 觸控點擊出牌 + 截圖
import { createRequire } from 'module';

const BASE = process.env.MJ_URL || 'http://127.0.0.1:8794/';
import { execSync } from 'child_process';
const require = createRequire(import.meta.url);
const gRoot = process.env.NPM_GLOBAL_ROOT || execSync('npm root -g').toString().trim();
const { chromium, devices } = require(gRoot.replace(/\\/g, '/') + '/playwright');

const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=default','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ ...devices['iPhone 12'], hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));

await page.goto(BASE + '?cb=' + Date.now(), { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);

const info = await page.evaluate(() => ({
  rotateHintShown: document.getElementById('rotateHint').classList.contains('show'),
  canvasSize: [document.querySelector('canvas').width, document.querySelector('canvas').height],
  handCount: window.game.state.players[0].length,
  tileMeshes: window.game.renderer.tileMeshes.length,
  soundBtnsVisible: !!document.getElementById('soundBtns'),
  endPanel: !!document.getElementById('endPanel'),
  dialogue: !!document.getElementById('dialogue'),
}));

console.log('=== 手機版（iPhone 12）===');
console.log('旋轉提示:', info.rotateHintShown);
console.log('canvas 尺寸:', info.canvasSize.join('x'));
console.log('手牌數:', info.handCount, '| 牌 mesh 數:', info.tileMeshes);
console.log('音效開關鈕:', info.soundBtnsVisible, '| 結算面板:', info.endPanel, '| 對話框:', info.dialogue);

// 觸控出牌測試：模擬點擊一張手牌
const touchResult = await page.evaluate(() => {
  const g = window.game;
  const meshes = g.renderer.tileMeshes.filter(m => m.playerIndex === 0);
  if (!meshes.length) return { ok: false, reason: 'no meshes' };
  const m = meshes[0];
  const canvas = g.renderer.canvas;
  const rect = canvas.getBoundingClientRect();
  const scaleX = rect.width / canvas.width;
  const scaleY = rect.height / canvas.height;
  const cx = rect.left + (m.x + 20) * scaleX;
  const cy = rect.top + (m.y + 30) * scaleY;
  const before = g.state.players[0].length;
  // 模擬 touchstart
  const touch = new Touch({ identifier: 1, target: canvas, clientX: cx, clientY: cy });
  canvas.dispatchEvent(new TouchEvent('touchstart', { touches: [touch], bubbles: true, cancelable: true }));
  return { ok: true, before, after: g.state.players[0].length,
           discards: g.state.discards[0].length, cx: Math.round(cx), cy: Math.round(cy) };
});
console.log('觸控出牌:', JSON.stringify(touchResult));

await page.waitForTimeout(800);
await page.screenshot({ path: 'C:/Users/KSACLab/Desktop/mahjong_work/shot_mobile.png' });

// 桌機版截圖
const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page2 = await ctx2.newPage();
await page2.goto(BASE + '?cb=' + Date.now(), { waitUntil: 'networkidle' });
await page2.waitForTimeout(1500);
await page2.screenshot({ path: 'C:/Users/KSACLab/Desktop/mahjong_work/shot_desktop.png' });

console.log('console errors:', errors.length ? errors.slice(0,5).join(' | ') : 'none');
await browser.close();
