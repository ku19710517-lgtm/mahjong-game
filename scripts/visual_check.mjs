// 畫面亮度與元素可見性的程式化檢查（不靠肉眼判斷）
import { createRequire } from 'module';

const BASE = process.env.MJ_URL || 'http://127.0.0.1:8794/';
import { execSync } from 'child_process';
const require = createRequire(import.meta.url);
const gRoot = process.env.NPM_GLOBAL_ROOT || execSync('npm root -g').toString().trim();
const { chromium, devices } = require(gRoot.replace(/\\/g, '/') + '/playwright');

const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=default','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });

async function analyze(label, contextOpts, url) {
  const ctx = await browser.newContext(contextOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const r = await page.evaluate(async () => {
    const g = window.game;
    const canvas = g.renderer.canvas;
    // 取 canvas 像素資料算亮度
    const ctx2 = canvas.getContext('2d');
    const data = ctx2.getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0, n = 0, bright = 0, veryBright = 0;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299*data[i] + 0.587*data[i+1] + 0.114*data[i+2];
      sum += lum; n++;
      if (lum > 128) bright++;
      if (lum > 200) veryBright++;
    }
    // 對話框實測（觸發一次對話，等打字機跑完再量）
    g.speak('you', 'hu', 0);
    await new Promise(r => setTimeout(r, 700));
    const dlg = document.getElementById('dialogue');
    const dlgRect = dlg.getBoundingClientRect();
    const dlgVisible = dlg.classList.contains('show');
    const dlgText = document.getElementById('dialogueText').textContent;
    // 音效開關鈕
    const sfx = document.getElementById('btnSfx').getBoundingClientRect();
    const bgm = document.getElementById('btnBgm').getBoundingClientRect();
    // 手牌 mesh 座標範圍（是否都在畫面內，用實際牌寬判斷）
    const tw = g.renderer.tileWidth || 40;
    const meshes = g.renderer.tileMeshes.filter(m => m.playerIndex === 0);
    const inView = meshes.filter(m => m.x >= 0 && m.y >= 0 &&
        m.x + tw <= canvas.width && m.y + 60 <= canvas.height).length;
    const tileW = tw;
    // 副露區（看 .playerMeldArea 容器，不是空的 .melds）
    const meldAreas = Array.from(document.querySelectorAll('.playerMeldArea'));
    const meldsVisible = meldAreas.map(el => {
      const r2 = el.getBoundingClientRect();
      return r2.width > 20 && r2.height > 10 && r2.bottom <= window.innerHeight && r2.top >= 0;
    });
    // 副露區有沒有被手牌蓋住（手牌 y 起點之上）
    const meldBottom = Math.max(...meldAreas.map(el => el.getBoundingClientRect().bottom));
    const handTop = Math.min(...meshes.map(m => m.y));
    // 棄牌區
    const discRect = document.getElementById('discards').getBoundingClientRect();
    // 對話框有沒有被副露區蓋住
    const dlgRect2 = document.getElementById('dialogue').getBoundingClientRect();
    const dlgOverlapsMeld = dlgRect2.bottom > meldBottom && dlgRect2.top < meldBottom;
    return {
      canvas: [canvas.width, canvas.height],
      avgLum: +(sum/n).toFixed(1),
      brightPct: +(bright/n*100).toFixed(1),
      veryBrightPct: +(veryBright/n*100).toFixed(1),
      dlgVisible, dlgText, dlgW: Math.round(dlgRect.width), dlgH: Math.round(dlgRect.height),
      dlgTop: Math.round(dlgRect.top),
      sfxBtn: { w: Math.round(sfx.width), h: Math.round(sfx.height), top: Math.round(sfx.top) },
      bgmBtn: { w: Math.round(bgm.width), h: Math.round(bgm.height), top: Math.round(bgm.top) },
      handMeshes: meshes.length, handInView: inView, tileW,
      meldsVisible,
      meldCoveredByHand: meldBottom > handTop,
      discVisible: discRect.width > 0 && discRect.height > 0,
      dlgOverlapsMeld,
      rotateHint: document.getElementById('rotateHint').classList.contains('show'),
    };
  });
  console.log('=== ' + label + ' ===');
  console.log('canvas:', r.canvas.join('x'), '| 平均亮度:', r.avgLum, '| 亮像素%:', r.brightPct, '| 很亮%:', r.veryBrightPct);
  console.log('旋轉提示:', r.rotateHint);
  console.log('對話框: 可見=' + r.dlgVisible, '| 尺寸', r.dlgW + 'x' + r.dlgH, '| 文字="' + r.dlgText + '"');
  console.log('音效鈕:', JSON.stringify(r.sfxBtn), '| 音樂鈕:', JSON.stringify(r.bgmBtn));
  console.log('手牌 mesh:', r.handMeshes, '在畫面內:', r.handInView, '| 牌寬:', r.tileW);
  console.log('四家副露區可見:', JSON.stringify(r.meldsVisible), '| 被手牌蓋住:', r.meldCoveredByHand);
  console.log('棄牌區可見:', r.discVisible, '| 對話框壓到副露區:', r.dlgOverlapsMeld);
  console.log('console errors:', errors.length ? errors.slice(0,3).join(' | ') : 'none');
  await ctx.close();
  return r;
}

const URL = BASE + '?cb=' + Date.now();
await analyze('桌機版 1280x720', { viewport: { width: 1280, height: 720 } }, URL);
await analyze('手機版 iPhone 12', { ...devices['iPhone 12'], hasTouch: true, isMobile: true }, URL);
await analyze('手機版 小螢幕 360x640', { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }, URL);

await browser.close();
