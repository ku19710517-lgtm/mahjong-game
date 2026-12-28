// 卡通麻將遊戲 - Cartoon Mahjong
// 16 張麻將，4 人，卡通風格，中等 AI

// ==================== 搞笑對話系統 ====================
// 依照事件抽一句台詞，顯示在對話氣泡裡（打字機效果）。
// 每位玩家都有自己的人口風格：你是新手，上家是嘴砲王，AI 是機器人。
const DIALOGUE = {
    // 你（玩家 0）：新手葵 tat
    you: {
        draw: ['手滑了…', '這張我不要，謝謝。', '等等我算一下…', '呃，這副牌有問題吧？',
               '喔喔喔來了！', '不要九萬不要九萬不要九萬', '先碰再說！', '我手機快沒電了…'],
        chi:  ['吃！', '湊一手！', '這個順子我拿走了～'],
        peng: ['碰！', '三張一樣，爽！', '不好意思，這張歸我了'],
        hu:  ['胡了！哈！', '我終於贏了一次！', '看到了吧？我很會吧！'],
        ting: ['聽牌了…就是差那麼一點！', '完了完了，這下有得等了'],
        lose: ['我是不是不該摸這張…', '你們串通好了是不是', '下把一定翻盤！'],
        win:  ['看到沒！我說我會贏！', '這局運氣好而已，下一把才是真實力'],
    },
    // AI 玩家：機器人腔 + 偶爾吐槽
    ai: {
        draw: ['計算中…', '此牌效能評估：負值。', '丟棄。', '資料不足，隨機。',
               '依照機率模型，這張不該留。', '嗯…（運算聲）'],
        chi:  ['吃。', '組合優化完成。', '此順子可接受。'],
        peng: ['碰。', '三張同型，效率提升。', '取得。'],
        hu:  ['胡牌。', '運算結果：勝率 100%。', '目標達成。'],
        ting: ['聽牌已鎖定。', '等待最佳牌。'],
        lose: ['系統判定：敗北。', '重新初始化…', '這個機率不合理，我要回報。'],
        win:  ['任務完成。', '勝率如預期。', '這是演算法，不是運氣。'],
    },
    // 特殊狀況插話
    special: {
        flower:   ['哇！花牌，連莊！', '發財了發財了', '這花開得真漂亮～'],
        draw:     ['來啦來啦～', '摸牌時間！', '看看今天的手氣'],
        start:    ['各位老闆，開牌了！', '今天手氣 hopefully 不錯～', '三缺一？不，四缺一！'],
        kong:     ['槓！爽！', '槓了槓了，發大財！', '四張一樣，這不槓對不起自己'],
        exhaustive:['流局啦…牌都摸完了', '沒人胡，這局算和了', '平手，誰都沒贏'],
        tianhu:   ['天胡！！！開門就胡！', '天胡！這手牌是開過光的嗎？', '莊家今天開紅盤啊！'],
        dihu:     ['地胡！第一張就收工！', '地胡！手氣根本是開掛的', '第一巡就胡，快拿錢快拿錢'],
    },
};

/** 對話氣泡：打字機效果把台詞打出來 */
class DialogueBox {
    constructor() {
        this.el = null;
        this.nameEl = null;
        this.textEl = null;
        this.timer = null;
        this.current = '';
        this.shown = 0;
        this.history = [];
    }

    init() {
        this.el = document.getElementById('dialogue');
        this.nameEl = document.getElementById('dialogueName');
        this.textEl = document.getElementById('dialogueText');
    }

    /**
     * 說一句話。
     * @param {string} who   說話者（顯示名稱）
     * @param {string} text  台詞
     * @param {string} cls   泡泡樣式（you / ai / special）
     */
    say(who, text, cls = 'ai') {
        if (!this.el) this.init();
        if (!this.el) return;
        if (this.timer) { clearInterval(this.timer); this.timer = null; }
        this.current = text;
        this.shown = 0;
        this.nameEl.textContent = who;
        this.nameEl.className = 'dlg-name ' + cls;
        this.textEl.textContent = '';
        this.el.className = 'dlg ' + cls + ' show';
        // 打字機：每 35ms 多吐一個字
        this.timer = setInterval(() => {
            this.shown++;
            this.textEl.textContent = this.current.slice(0, this.shown);
            if (this.shown >= this.current.length) {
                clearInterval(this.timer);
                this.timer = null;
            }
        }, 35);
        this.history.push({ who, text, cls });
    }

    hide() {
        if (this.timer) { clearInterval(this.timer); this.timer = null; }
        if (this.el) this.el.classList.remove('show');
    }
}

// ==================== 聲音系統 ====================
// 全部用 WebAudio 即時合成，零音檔。音效 = 一次性 oscillator；
// 背景音樂 = 一個可循環的音序器（setInterval 排程產生音符）。
class SoundManager {
    constructor() {
        this.audioContext = null;
        this.enabled = true;
        this.bgmEnabled = true;
        this.bgmTimer = null;
        this.bgmStep = 0;
        this.bgmNextTime = 0;
        this.masterGain = null;
        this.bgmGain = null;
        this.sfxGain = null;
        this.init();
    }
    
    init() {
        // 初始化音頻上下文
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.audioContext.createGain();
            this.masterGain.gain.value = 0.9;
            this.masterGain.connect(this.audioContext.destination);
            this.bgmGain = this.audioContext.createGain();
            this.bgmGain.gain.value = 0.16;      // 背景音樂壓低，不搶音效
            this.bgmGain.connect(this.masterGain);
            this.sfxGain = this.audioContext.createGain();
            this.sfxGain.gain.value = 1.0;
            this.sfxGain.connect(this.masterGain);
        } catch (e) {
            console.warn('Web Audio API 不支持');
            this.enabled = false;
        }
    }

    /** 瀏覽器要求第一次使用者手勢才能播聲音 */
    resume() {
        if (!this.audioContext) return;
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    }
    
    /** 共用：產生一個 oscillator 並做音量包絡 */
    _tone({ freq, dur = 0.2, type = 'sine', vol = 0.2, slide = 0, delay = 0, dest = null }) {
        if (!this.audioContext) return;
        // 音效總開關只管音效，不影響背景音樂（背景音樂有自己的開關）
        if (dest === this.bgmGain) {
            if (!this.bgmEnabled) return;
        } else if (!this.enabled) {
            return;
        }
        try {
            const ac = this.audioContext;
            const t0 = ac.currentTime + delay;
            const osc = ac.createOscillator();
            const gain = ac.createGain();
            osc.connect(gain);
            gain.connect(dest || this.sfxGain);
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t0);
            if (slide) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
            }
            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t0 + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            osc.start(t0);
            osc.stop(t0 + dur + 0.05);
        } catch (e) { /* 音效是加分項，永遠不能讓遊戲當掉 */ }
    }

    /** 共用：白噪音（打牌碰撞聲） */
    _noise({ dur = 0.15, vol = 0.15, delay = 0 }) {
        if (!this.enabled || !this.audioContext) return;
        try {            const ac = this.audioContext;
            const t0 = ac.currentTime + delay;
            const n = Math.floor(ac.sampleRate * dur);
            const buf = ac.createBuffer(1, n, ac.sampleRate);
            const d = buf.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
            const src = ac.createBufferSource();
            src.buffer = buf;
            const g = ac.createGain();
            g.gain.setValueAtTime(vol, t0);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            src.connect(g); g.connect(this.sfxGain);
            src.start(t0);
        } catch (e) {}
    }
    
    // 播放碰牌聲音
    playPeng() {
        this._tone({ freq: 800, dur: 0.2, type: 'sine', vol: 0.3 });
        this._tone({ freq: 1200, dur: 0.14, type: 'triangle', vol: 0.14, delay: 0.05 });
    }
    
    // 播放吃牌聲音
    playChi() {
        this._tone({ freq: 600, dur: 0.15, type: 'sine', vol: 0.2 });
        this._tone({ freq: 800, dur: 0.12, type: 'sine', vol: 0.12, delay: 0.04 });
    }
    
    // 播放打牌聲音
    playDiscard() {
        this._noise({ dur: 0.12, vol: 0.12 });
        this._tone({ freq: 400, dur: 0.1, type: 'square', vol: 0.08 });
    }
    
    // 播放胡牌聲音
    playHu() {
        // 播放和弦
        const frequencies = [523.25, 659.25, 783.99]; // C, E, G
        frequencies.forEach((freq, index) => {
            this._tone({ freq, dur: 0.5, type: 'sine', vol: 0.2, delay: index * 0.1 });
        });
        // 加上滑音收尾
        this._tone({ freq: 1046.5, dur: 0.6, type: 'triangle', vol: 0.18, delay: 0.4, slide: 400 });
    }

    /* ---------------- 額外音效 ---------------- */

    /** 摸牌聲 */
    playDraw() {
        this._tone({ freq: 520, dur: 0.09, type: 'triangle', vol: 0.1 });
        this._tone({ freq: 660, dur: 0.09, type: 'triangle', vol: 0.08, delay: 0.05 });
    }

    /** 槓牌聲：比碰牌更低更厚 */
    playKang() {
        this._tone({ freq: 300, dur: 0.35, type: 'sawtooth', vol: 0.22, slide: -120 });
        this._noise({ dur: 0.2, vol: 0.16, delay: 0.02 });
    }

    /** 聽牌提示音 */
    playTing() {
        this._tone({ freq: 880, dur: 0.16, type: 'sine', vol: 0.16 });
        this._tone({ freq: 1174.7, dur: 0.22, type: 'sine', vol: 0.14, delay: 0.09 });
    }

    /** 流局 / 結束的失敗音 */
    playLose() {
        this._tone({ freq: 300, dur: 0.45, type: 'sawtooth', vol: 0.16, slide: -180 });
    }

    /** 搞笑對話跳出來的「啵」一聲 */
    playBlip() {
        this._tone({ freq: 700 + Math.random() * 300, dur: 0.07, type: 'square', vol: 0.07, slide: 200 });
    }

    /* ---------------- 背景音樂 ---------------- */
    // 一段輕快的五聲音階循環，用 setInterval 預排程。
    // 音符用「五聲音階」聽起來像東方風，不會太吵。
    startBgm() {
        if (!this.audioContext) return;
        if (!this.bgmEnabled) return;
        this.resume();
        if (this.bgmTimer) return;
        // 五聲音階（宮商角徵羽）對應的 MIDI 音高
        const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
        this.bgmScale = scale;
        this.bgmBase = 220;   // A3
        this.bgmStep = 0;
        const BPM = 96;
        this.bgmBeat = 60 / BPM;              // 每拍秒數
        this.bgmBeatMs = (60 / BPM) * 1000;   // 每拍毫秒
        // 用 wall clock 排程（AudioContext 被瀏覽器暫停時 currentTime 不會前進）
        this.bgmNextWall = performance.now() + 150;
        this.bgmTimer = setInterval(() => this._bgmSchedule(), 60);
        this._bgmSchedule();
    }

    stopBgm() {
        if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
        this.bgmStep = 0;
    }

    /**
     * 預排程：在未來 0.4 秒內把該彈的音符排進音訊時間軸。
     * 用 wall clock 決定「什麼時候該彈」，再用 audioContext.currentTime 當基準點排程，
     * 這樣即使 AudioContext 處於 suspended，節奏器仍會持續推進。
     */
    _bgmSchedule() {
        if (!this.audioContext || !this.bgmEnabled) return;
        const ac = this.audioContext;
        const nowMs = performance.now();
        // 安全上限：最多一次排 8 步，避免時間軸被塞爆
        let guard = 0;
        while (this.bgmNextWall < nowMs + 400 && guard++ < 8) {
            const step = this.bgmStep;
            const s = this.bgmScale;
            // 一小節 8 步：低音 → 中音 → 高音 → 修飾音
            const pattern = [
                [0, -12], [4, 0], [2, 0], [7, 0],
                [5, 0], [3, 0], [4, 0], [2, 12]
            ];
            const [idx, oct] = pattern[step % pattern.length];
            const freq = this.bgmBase * Math.pow(2, (s[idx] + oct) / 12);
            const delay = Math.max(0, (this.bgmNextWall - nowMs) / 1000);
            // 每 4 步加一個打擊感（低音鼓）
            if (step % 4 === 0) {
                this._tone({ freq: 110, dur: 0.16, type: 'sine', vol: 0.22,
                             delay, dest: this.bgmGain });
            }
            // 主旋律
            this._tone({ freq, dur: this.bgmBeat * 0.85, type: 'triangle', vol: 0.30,
                         delay, dest: this.bgmGain });
            // 每次循環加一個裝飾音
            if (step % 8 === 4) {
                this._tone({ freq: freq * 1.5, dur: this.bgmBeat * 0.5, type: 'sine', vol: 0.12,
                             delay, dest: this.bgmGain });
            }
            this.bgmNextWall += this.bgmBeatMs;
            this.bgmStep++;
        }
        this.bgmNextTime = this.bgmNextWall;
    }

    /** 音樂開關 */
    toggleBgm() {
        this.bgmEnabled = !this.bgmEnabled;
        if (this.bgmEnabled) {
            this.startBgm();
        } else {
            this.stopBgm();
        }
        return this.bgmEnabled;
    }

    /** 音效總開關 */
    toggleSfx() {
        this.enabled = !this.enabled;
        if (this.enabled) this.resume();
        return this.enabled;
    }
}

// ==================== 遊戲配置 ====================
const CONFIG = {
    TILE_WIDTH: 40,   // 縮小牌寬度（從 60 改為 40）
    TILE_HEIGHT: 60,  // 縮小牌高度（從 80 改為 60）
    HAND_SIZE: 16,
    MAX_MELDS: 5,        // 16 張麻將：5 組面子 + 1 對眼 = 17 張
    AI_THINK_TIME: 1000,
    COLORS: {
        table: '#4a9c5c',
        tile: '#ffffff',
        tileBack: '#2c5aa0',
        highlight: '#ffff00',
        selected: '#ff6b6b'
    }
};

// ==================== 麻將牌定義 ====================
const TILE_TYPES = {
    WAN: { name: '萬', symbol: '萬', color: '#ff4444', count: 36 },
    TONG: { name: '筒', symbol: '筒', color: '#4444ff', count: 36 },
    TIAO: { name: '條', symbol: '條', color: '#44aa44', count: 36 },
    FENG: { name: '風', symbol: '風', color: '#aa44aa', count: 16 },
    SANYUAN: { name: '元', symbol: '元', color: '#ffaa00', count: 12 },
    HUA: { name: '花', symbol: '花', color: '#ff69b4', count: 8 }  // 新增花牌
};

// ==================== 遊戲狀態 ====================
class GameState {
    constructor() {
        this.wall = [];
        this.flowers = [];              // 已亮出的花牌（不佔手牌位置，但仍是牌堆的一部分）
        this.players = [[], [], [], []]; // 4 個玩家的手牌
        this.discards = [[], [], [], []]; // 4 個玩家的棄牌
        this.melds = [[], [], [], []]; // 4 個玩家的副露
        this.currentPlayer = 0;
        this.currentTile = null;
        this.phase = 'waiting'; // waiting, drawing, discarding, claiming
        this.lastDiscard = null;
        this.lastDiscardPlayer = -1;
        this.winningTile = null;       // 被胡掉的那張牌（勝利牌，仍是牌堆的一部分）
    }
    
    initWall() {
        this.wall = [];
        // 萬、筒、條各 36 張（1-9 各 4 張）= 108 張
        for (let suit of ['WAN', 'TONG', 'TIAO']) {
            for (let num = 1; num <= 9; num++) {
                for (let i = 0; i < 4; i++) {
                    this.wall.push({ suit, num, id: `${suit}_${num}_${i}` });
                }
            }
        }
        // 風牌 16 張（東南西北各 4 張）
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                this.wall.push({ suit: 'FENG', num: i + 1, id: `FENG_${i+1}_${j}` });
            }
        }
        // 三元牌 12 張（中發白各 4 張）
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 4; j++) {
                this.wall.push({ suit: 'SANYUAN', num: i + 1, id: `SANYUAN_${i+1}_${j}` });
            }
        }
        // 花牌 8 張（梅蘭竹菊各 2 張）- 新增
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 2; j++) {
                this.wall.push({ suit: 'HUA', num: i + 1, id: `HUA_${i+1}_${j}` });
            }
        }
        this.shuffle();
    }
    
    shuffle() {
        for (let i = this.wall.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.wall[i], this.wall[j]] = [this.wall[j], this.wall[i]];
        }
    }
    
    /**
     * 依莊家座位發牌。莊家拿 17 張（開門多 1 張），其餘三家 16 張。
     * @param {number} dealerIndex 莊家座位（0..3）
     */
    dealWithDealer(dealerIndex = 0) {
        for (let i = 0; i < 4; i++) {
            this.players[i] = [];
            const handSize = (i === dealerIndex) ? CONFIG.HAND_SIZE + 1 : CONFIG.HAND_SIZE;
            let dealt = 0;

            // 發牌時處理花牌：亮出但不佔手牌位置
            while (dealt < handSize && this.wall.length > 0) {
                let tile = this.wall.pop();
                // 如果是花牌，亮出來（不加入手牌），繼續抽下一張
                if (tile.suit === 'HUA') {
                    this.flowers.push(tile);
                    continue;  // 花牌不計入發牌數量
                }
                this.players[i].push(tile);
                dealt++;
            }
            this.sortHand(i);
        }
    }

    /** 預設發牌（莊家 = player 0），保持舊 API 相容 */
    deal() {
        this.dealWithDealer(0);
    }
    
    sortHand(playerIndex) {
        this.players[playerIndex].sort((a, b) => {
            const suitOrder = ['WAN', 'TONG', 'TIAO', 'FENG', 'SANYUAN'];
            if (suitOrder.indexOf(a.suit) !== suitOrder.indexOf(b.suit)) {
                return suitOrder.indexOf(a.suit) - suitOrder.indexOf(b.suit);
            }
            return a.num - b.num;
        });
    }
    
    /**
     * 摸牌。摸到花牌就亮出（放進 this.flowers，不佔手牌位置）並繼續摸，
     * 直到摸到一般牌為止。回傳摸到的牌；花牌數記在 lastFlowerCount。
     */
    drawTile(playerIndex) {
        let guard = 0;
        let flowers = 0;
        while (guard++ < 20) {
            if (this.wall.length === 0) return null;
            const tile = this.wall.pop();
            if (tile.suit === 'HUA') {
                this.flowers.push(tile);
                flowers++;
                continue;
            }
            this.players[playerIndex].push(tile);  // 加入手牌（不整理，讓玩家看到摸了什麼牌）
            this.lastFlowerCount = flowers;
            return tile;
        }
        return null;
    }

    /**
     * 槓之後的「補牌」：從牌堆的另一端（死牌端）摸。
     * 摸到花牌要一直補到非花牌為止（花牌不佔手牌位置）。
     * 回傳摸到的牌（花牌會回傳 null，由呼叫端處理加台）。
     */
    drawReplacement(playerIndex) {
        let guard = 0;
        let flowers = 0;
        while (guard++ < 20) {
            if (this.wall.length === 0) return null;
            const tile = this.wall.shift();
            if (tile.suit === 'HUA') { this.flowers.push(tile); flowers++; continue; }
            this.players[playerIndex].push(tile);
            this.lastFlowerCount = flowers;
            return tile;
        }
        return null;
    }
    
    /**
     * 某張牌被吃/碰/槓/胡拿走時，把它從棄牌堆移除。
     * （否則這張牌會同時算在「棄牌堆」和「副露」裡，牌張總數會多算）
     */
    claimDiscard(tile) {
        if (!tile) return;
        for (let i = 0; i < this.discards.length; i++) {
            const idx = this.discards[i].findIndex(t =>
                t.suit === tile.suit && t.num === tile.num);
            if (idx !== -1) {
                this.discards[i].splice(idx, 1);
                return;
            }
        }
    }

    /**
     * 被胡掉的那張牌：從棄牌堆移到 winningTile。
     * 這張牌並沒有消失，它變成了「勝利牌」，所以牌張總數要守恆。
     */
    claimForWin(tile) {
        if (!tile) return;
        this.claimDiscard(tile);
        this.winningTile = tile;
    }

    discardTile(playerIndex, tileIndex) {
        this.firstTurn = false;   // 只要有人打過牌，天胡/地胡的判定窗口就關閉
        const tile = this.players[playerIndex].splice(tileIndex, 1)[0];
        this.discards[playerIndex].push(tile);
        this.lastDiscard = tile;
        this.lastDiscardPlayer = playerIndex;
        return tile;
    }
    
    // 檢查是否可以吃（只限上家）
    canChi(playerIndex, tile) {
        // 只能吃上家的牌（playerIndex - 1）
        if (tile.suit === 'FENG' || tile.suit === 'SANYUAN' || tile.suit === 'HUA') return false;
        // 副露不能超過 5 個
        if (this.melds[playerIndex].length >= CONFIG.MAX_MELDS) return false;
        
        const hand = this.players[playerIndex];
        const sameSuit = hand.filter(t => t.suit === tile.suit);
        const nums = sameSuit.map(t => t.num);
        
        // 檢查是否能組成順子
        const patterns = [
            [tile.num - 2, tile.num - 1],
            [tile.num - 1, tile.num + 1],
            [tile.num + 1, tile.num + 2]
        ];
        
        for (let [a, b] of patterns) {
            if (a >= 1 && b <= 9 && nums.includes(a) && nums.includes(b)) {
                return true;
            }
        }
        return false;
    }
    
    // 取得所有可以吃的組合
    getChiOptions(playerIndex, tile) {
        if (tile.suit === 'FENG' || tile.suit === 'SANYUAN' || tile.suit === 'HUA') return [];
        
        const hand = this.players[playerIndex];
        const options = [];
        
        const patterns = [
            [tile.num - 2, tile.num - 1],
            [tile.num - 1, tile.num + 1],
            [tile.num + 1, tile.num + 2]
        ];
        
        for (let [a, b] of patterns) {
            if (a >= 1 && b <= 9) {
                const tileA = hand.find(t => t.suit === tile.suit && t.num === a);
                const tileB = hand.find(t => t.suit === tile.suit && t.num === b);
                if (tileA && tileB) {
                    options.push([tileA, tileB, tile]);
                }
            }
        }
        
        return options;
    }
    
    /**
     * 聽牌檢查：計算還差哪些牌可以胡。
     *
     * 台灣 16 張麻將：每人手牌 16 張，胡牌型 = 5 面子 + 1 對眼（17 張）。
     * 副露 N 個面子時（每個副露吃掉 3 張手牌），
     *   手牌張數 = 16 - 3N（尚未摸牌）或 17 - 3N（已摸牌）
     * 聽牌 = 已摸牌且手牌只差 1 張就能湊成 5-N 面子 + 1 對眼。
     */
    getTingTiles(playerIndex) {
        const hand = this.players[playerIndex];
        const meldCount = this.melds[playerIndex].length;
        // 聽牌狀態 = 剛打完牌的手牌 = 16 - 3N 張（再摸 1 張即可胡）
        const tingLen = 16 - meldCount * 3;
        if (hand.length !== tingLen) return []; // 不是聽牌狀態

        const tingTiles = [];
        // 副露的每個碰/吃/槓都算一個面子 → 聽牌時手牌只需湊 (5-meldCount) 面子+1對
        const suits = ['WAN', 'TONG', 'TIAO'];
        const fengNames = ['東', '南', '西', '北'];
        const sanyuanNames = ['中', '發', '白'];
        
        // 檢查萬筒條（1-9）
        for (let suit of suits) {
            for (let num = 1; num <= 9; num++) {
                const testTile = { suit, num };
                const testHand = [...hand, testTile];
                if (this.checkWin(testHand, meldCount)) {
                    tingTiles.push(testTile);
                }
            }
        }
        // 逐一驗證每種牌加進去後能不能胡（checkWin 內部會排序，不受手牌順序影響）
        
        // 檢查風牌
        for (let num = 1; num <= 4; num++) {
            const testTile = { suit: 'FENG', num };
            const testHand = [...hand, testTile];
            if (this.checkWin(testHand, meldCount)) {
                tingTiles.push(testTile);
            }
        }
        
        // 檢查三元牌
        for (let num = 1; num <= 3; num++) {
            const testTile = { suit: 'SANYUAN', num };
            const testHand = [...hand, testTile];
            if (this.checkWin(testHand, meldCount)) {
                tingTiles.push(testTile);
            }
        }
        
        return tingTiles;
    }
    
    canPeng(playerIndex, tile) {
        // 副露不能超過 5 個（16 張麻將：5 面子 + 1 對 = 17 張）
        if (this.melds[playerIndex].length >= CONFIG.MAX_MELDS) return false;
        const hand = this.players[playerIndex];
        const count = hand.filter(t => t.suit === tile.suit && t.num === tile.num).length;
        return count >= 2;
    }

    canKang(playerIndex, tile) {
        // 明槓：手上剛好 3 張 + 別人打出的第 4 張
        if (this.melds[playerIndex].length >= CONFIG.MAX_MELDS) return false;
        const hand = this.players[playerIndex];
        const count = hand.filter(t => t.suit === tile.suit && t.num === tile.num).length;
        return count === 3;
    }
    
    /**
     * 分析一個玩家的完整牌型（手牌 + 副露），回傳可用的台種判定資料。
     *
     * @param {number} playerIndex 玩家
     * @returns {object} {
     *   counts:      {suit_num: count} 全部牌的張數統計
     *   triplets:    [{suit,num}]       所有刻子（含副露的碰/槓）
     *   winds:       [1,2,3,4]         已湊成的風牌刻子數
     *   dragons:     [1,2,3]           已湊成的三元牌刻子數
     *   pairs:       int               對子數（用於七對子判定）
     *   meldCount:   int               副露數
     *   isAllPairs:  boolean           是否全部都是對子（七對子）
     *   qingPeng:    boolean           是否有清碰（碰風牌且手上無字牌）
     *   daChe:       boolean           是否有大車（0-1-2 或 8-9-10 各一個完整順子組）
     * }
     */
    analyzeHand(playerIndex) {
        const hand = this.players[playerIndex] || [];
        const melds = this.melds[playerIndex] || [];

        const counts = {};
        const bump = (t) => {
            if (!t) return;
            const key = `${t.suit}_${t.num}`;
            counts[key] = (counts[key] || 0) + 1;
        };
        hand.forEach(bump);

        // 副露的碰/槓 → 都算刻子；吃 → 算順子（不影響字牌統計）
        const triplets = [];
        const seqs = [];
        melds.forEach(meld => {
            if (meld.type === 'peng' || meld.type === 'kang') {
                const t = meld.tiles[0];
                bump(t);
                bump(t);
                bump(t);
                triplets.push({ suit: t.suit, num: t.num });
            } else if (meld.type === 'chi') {
                const sorted = [...meld.tiles].sort((a, b) => a.num - b.num);
                sorted.forEach(bump);
                seqs.push(sorted.map(t => ({ suit: t.suit, num: t.num })));
            }
        });

        // 手牌裡的刻子（count >= 3）
        Object.keys(counts).forEach(key => {
            const c = counts[key];
            if (c >= 3) {
                const [suit, num] = key.split('_');
                triplets.push({ suit, num: parseInt(num) });
            }
        });

        // 風牌 / 三元牌刻子數
        const windCount = triplets.filter(t => t.suit === 'FENG').length;
        const dragonCount = triplets.filter(t => t.suit === 'SANYUAN').length;

        // 對子數
        let pairs = 0;
        Object.keys(counts).forEach(key => {
            if (counts[key] >= 2) pairs += Math.floor(counts[key] / 2);
        });

        // 七對子：無副露 + 全部成對（14 張 = 7 對）
        const isAllPairs = melds.length === 0 && hand.length === 14 &&
            Object.keys(counts).every(k => counts[k] === 2);

        // 清碰：有碰風牌，且手上沒有任何字牌（風/三元）
        const hasWindPeng = melds.some(m => m.type === 'peng' && m.tiles[0].suit === 'FENG');
        const hasHonorInHand = hand.some(t => t.suit === 'FENG' || t.suit === 'SANYUAN');
        const qingPeng = hasWindPeng && !hasHonorInHand;

        // 大車：0-1-2 與 8-9-10 兩台車（萬/筒/條 任一即可）
        const cheSuits = ['WAN', 'TONG', 'TIAO'];
        const daChe = cheSuits.some(suit => {
            const c1 = counts[`${suit}_1`] || 0, c2 = counts[`${suit}_2`] || 0, c3 = counts[`${suit}_3`] || 0;
            const c8 = counts[`${suit}_8`] || 0, c9 = counts[`${suit}_9`] || 0, c10 = counts[`${suit}_10`] || 0;
            return c1 >= 1 && c2 >= 1 && c3 >= 1 && c8 >= 1 && c9 >= 1 && c10 >= 1;
        });

        return {
            counts, triplets, windCount, dragonCount, pairs,
            meldCount: melds.length,
            isAllPairs, qingPeng, daChe,
            handSize: hand.length,
        };
    }

    canHu(playerIndex, tile) {
        const hand = [...this.players[playerIndex], tile];
        // 副露的每個碰/吃/槓都算一個面子（必須帶，否則副露後永遠胡不了）
        const meldCount = this.melds[playerIndex].length;
        return this.checkWin(hand, meldCount);
    }

    /**
     * 詐胡攔截：確認這張牌真的是「合法的勝利牌」。
     *
     * 分兩層：
     *  1. 形狀檢查 —— 加進去後是否湊成 5 面子 + 1 對眼（checkWin）
     *  2. 內容檢查 —— 這張牌必須是「合法的胡牌張」：
     *     ・湊成順子（萬筒條的連續三張）→ 合法
     *     ・湊成刻子（手上已有 2 張相同的）→ 合法
     *     ・湊成對眼（手上已有 1 張相同的）→ 合法
     *     ・否則就是「插三四」→ 詐胡
     *
     * 例外：七對子（手上 7 對 + 湊成一對 = 8 對 → 其實是 7 對 14 張）
     *      這種情況湊的那張牌本身是對眼的一員，合法。
     *
     * @param {number} playerIndex 玩家
     * @param {object} tile         宣告胡牌的牌
     * @returns {boolean} true = 合法胡牌
     */
    isValidWinTile(playerIndex, tile) {
        const hand = this.players[playerIndex] || [];
        const meldCount = this.melds[playerIndex].length;

        // 層 1：形狀檢查
        const testHand = [...hand, tile];
        if (!this.checkWin(testHand, meldCount)) return false;

        // 層 2：內容檢查 —— 這張牌怎麼被用掉？
        const sameCount = hand.filter(t => t.suit === tile.suit && t.num === tile.num).length;

        // 情形 A：湊刻子（手上已有 2 張相同 → 這張是刻子第 3 張）
        if (sameCount >= 2) return true;
        // 情形 B：湊對眼（手上已有 1 張相同 → 這張是對眼第 2 張）
        if (sameCount >= 1) return true;

        // 情形 C：湊順子（萬筒條，且手上有相鄰的牌）
        if (tile.suit !== 'FENG' && tile.suit !== 'SANYUAN') {
            const has = (n) => hand.some(t => t.suit === tile.suit && t.num === n);
            // 這張當順子的第 1/2/3 張
            if (has(tile.num - 1) && has(tile.num - 2)) return true;
            if (has(tile.num + 1) && has(tile.num + 2)) return true;
            if (has(tile.num - 1) && has(tile.num + 1)) return true;
        }

        // 情形 D：七對子 —— 手牌已經是 7 對，這張是第 8 張湊成對
        //         （此時 sameCount 必須 >= 1，已在情形 B 涵蓋）
        // 情形 E：字牌湊成對（sameCount >= 1，已涵蓋）

        return false;   // 插牌 → 詐胡
    }
    
    /**
     * 胡牌檢查（台灣 16 張麻將規則：5 組面子 + 1 對眼 = 17 張）。
     *
     * @param {Array} hand     手牌（不含已副露的面子）
     * @param {number} meldCount 已副露的面子數（碰/吃/槓各算 1 個面子）
     *
     * 麻將胡牌 = 5 個面子 + 1 個對子。副露的每個碰/吃/槓都已經算一個面子，
     * 所以手牌只需要湊出 (5 - meldCount) 個面子 + 1 個對子。
     */
    checkWin(hand, meldCount = 0) {
        // 面子：順子（3 張連續）或刻子（3 張相同）
        const needMelds = 5 - meldCount;
        if (needMelds < 0) return false;
        // 手牌張數必須剛好等於 needMelds*3 + 2
        if (hand.length !== needMelds * 3 + 2) return false;

        const counts = {};
        hand.forEach(t => {
            const key = `${t.suit}_${t.num}`;
            counts[key] = (counts[key] || 0) + 1;
        });

        // 遞迴檢查：嘗試組成 needMelds 個面子 + 1 對子
        return this.checkWinRecursive(counts, 0, false, needMelds);
    }

    /**
     * 遞迴檢查：嘗試組成 needMelds 個面子 + 1 個對子。
     *
     * 關鍵：每次必須挑「花色序最小、數字最小」的那張牌來處理。
     * 若挑錯牌（例如挑到 TIAO_4 而手上有 TIAO_3,4,5），
     * 順子方向就被限制死（只能往 TIAO_4,5,6 湊），會誤判為不能胡。
     */
    checkWinRecursive(counts, melds, hasPair, needMelds = 5) {
        // 已經組成 needMelds 個面子 + 1 對子 → 胡牌
        if (melds === needMelds && hasPair) {
            // 檢查是否還有剩餘的牌
            let totalTiles = 0;
            for (let count of Object.values(counts)) {
                totalTiles += count;
            }
            return totalTiles === 0;
        }

        // 已經超過需求的面子數 → 失敗
        if (melds > needMelds) return false;

        // 找出「最小的一張」還有的牌（固定排序 → 遞迴完整且正確）
        const suitOrder = ['WAN', 'TONG', 'TIAO', 'FENG', 'SANYUAN'];
        const keys = Object.keys(counts)
            .filter(k => counts[k] > 0)
            .sort((a, b) => {
                const [sa, na] = a.split('_');
                const [sb, nb] = b.split('_');
                const d = suitOrder.indexOf(sa) - suitOrder.indexOf(sb);
                if (d !== 0) return d;
                return parseInt(na) - parseInt(nb);
            });

        if (keys.length === 0) return false;

        const key = keys[0];
        const count = counts[key];
        const [suit, num] = key.split('_');
        const numNum = parseInt(num);

        // 嘗試組刻子（3 張相同）
        if (count >= 3) {
            counts[key] -= 3;
            if (this.checkWinRecursive(counts, melds + 1, hasPair, needMelds)) {
                counts[key] += 3;
                return true;
            }
            counts[key] += 3;
        }

        // 嘗試組順子（3 張連續，只限萬筒條；這張牌必須是最小的那張）
        if (suit !== 'FENG' && suit !== 'SANYUAN' && numNum <= 7) {
            const key2 = `${suit}_${numNum + 1}`;
            const key3 = `${suit}_${numNum + 2}`;
            if ((counts[key2] || 0) >= 1 && (counts[key3] || 0) >= 1) {
                counts[key] -= 1;
                counts[key2] -= 1;
                counts[key3] -= 1;
                if (this.checkWinRecursive(counts, melds + 1, hasPair, needMelds)) {
                    counts[key] += 1;
                    counts[key2] += 1;
                    counts[key3] += 1;
                    return true;
                }
                counts[key] += 1;
                counts[key2] += 1;
                counts[key3] += 1;
            }
        }

        // 嘗試組對子（2 張相同）
        if (count >= 2 && !hasPair) {
            counts[key] -= 2;
            if (this.checkWinRecursive(counts, melds, true, needMelds)) {
                counts[key] += 2;
                return true;
            }
            counts[key] += 2;
        }

        // 這張牌無法組成面子 → 失敗
        return false;
    }}

// ==================== AI 邏輯 ====================
// ==================== AI ====================
// AI 邏輯：不再用寫死的隨機機率，而是依手牌內容判斷。
// 原則：
//   碰 → 手上剛好有對子（且未滿 4 副露），風牌/三元牌優先
//   吃 → 能湊順子且不拆掉對子（未滿 4 副露）
//   槓 → 手上已有 3 張（未滿 4 副露）
//   打牌 → 先打孤張，再打最沒用的字牌，最後才動對子
class MahjongAI {
    constructor(playerIndex) {
        this.playerIndex = playerIndex;
    }

    /** 手上是否已滿副露上限（滿了不能再吃碰槓） */
    meldFull(gameState) {
        return gameState.melds[this.playerIndex].length >= CONFIG.MAX_MELDS;
    }

    /** 這張牌是不是「字牌」（風牌/三元牌）→ 碰的價值高 */
    isHonor(tile) {
        return tile.suit === 'FENG' || tile.suit === 'SANYUAN';
    }

    /** 手上這張牌有幾張 */
    countOf(gameState, tile) {
        return gameState.players[this.playerIndex]
            .filter(t => t.suit === tile.suit && t.num === tile.num).length;
    }

    shouldChi(tile, gameState) {
        if (this.meldFull(gameState)) return false;
        if (!gameState.canChi(this.playerIndex, tile)) return false;
        const hand = gameState.players[this.playerIndex];

        // 吃牌會拆掉手上的對子 → 不吃（除非是搭順子的關鍵牌）
        const options = gameState.getChiOptions(this.playerIndex, tile);
        for (const opt of options) {
            const used = opt.filter(t => !(t.suit === tile.suit && t.num === tile.num));
            // 如果湊這手順子會拆掉某張牌的對子，就不考慮
            let breaksPair = false;
            used.forEach(t => {
                if (this.countOf(gameState, t) >= 2) breaksPair = true;
            });
            if (!breaksPair) return true;
        }
        return false;
    }

    shouldPeng(tile, gameState) {
        if (this.meldFull(gameState)) return false;
        const count = this.countOf(gameState, tile);
        if (count < 2) return false;

        // 字牌（風/三元）碰掉最划算 → 幾乎都碰
        if (this.isHonor(tile)) return true;

        // 數牌：手上剛好只有這一對（不是三張）才碰，避免沖掉手牌
        return count === 2;
    }

    shouldKang(tile, gameState) {
        if (this.meldFull(gameState)) return false;
        return this.countOf(gameState, tile) >= 3;
    }

    chooseDiscard(gameState) {
        const hand = gameState.players[this.playerIndex];
        if (hand.length === 0) return 0;

        const counts = {};
        hand.forEach((t, idx) => {
            const key = `${t.suit}_${t.num}`;
            if (!counts[key]) counts[key] = [];
            counts[key].push(idx);
        });

        // 判斷某張牌是否是「孤張」（沒有人能跟它組成任何組合）
        const isIsolated = (tile) => {
            const same = counts[`${tile.suit}_${tile.num}`];
            if (same && same.length >= 2) return false;         // 有對子
            if (tile.suit === 'FENG' || tile.suit === 'SANYUAN') {
                // 字牌：只有自己一張且沒有對子 → 孤張（除非是三元牌）
                return !(tile.suit === 'SANYUAN' && tile.num === 2);
            }
            // 數牌：左右都沒有同花色相鄰牌
            const has = (n) => (counts[`${tile.suit}_${n}`] || []).length > 0;
            return !(has(tile.num - 1) || has(tile.num + 1) || has(tile.num - 2) || has(tile.num + 2));
        };

        // 1) 先打孤張
        for (const [key, indices] of Object.entries(counts)) {
            if (indices.length === 1) {
                const tile = hand[indices[0]];
                if (isIsolated(tile)) return indices[0];
            }
        }

        // 2) 再打非三元牌的孤字
        for (const [key, indices] of Object.entries(counts)) {
            if (indices.length === 1) {
                const tile = hand[indices[0]];
                if (tile.suit === 'FENG' || (tile.suit === 'SANYUAN' && tile.num !== 2)) {
                    return indices[0];
                }
            }
        }

        // 3) 都打不掉 → 打出離任何順子最遠的那張（例如 1 萬/9 萬）
        let worstIdx = 0, worstScore = -Infinity;
        for (const [key, indices] of Object.entries(counts)) {
            const tile = hand[indices[0]];
            if (tile.suit === 'FENG' || tile.suit === 'SANYUAN') continue;
            // 分數越低越該打：邊張(1/9)比中間張更該打
            let score = 10 - Math.min(tile.num - 1, 9 - tile.num);
            if (score > worstScore) { worstScore = score; worstIdx = indices[0]; }
        }
        if (worstScore > -Infinity) return worstIdx;

        // 4) 最後才動對子
        return 0;
    }
}

// ==================== 2D 渲染 ====================
class MahjongRenderer {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.tileMeshes = [];
        this.selectedTile = null;
        
        this.init();
    }
    
    init() {
        // 設置 canvas 尺寸
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        
        // 確保 canvas 正確顯示
        this.canvas.style.width = '100%';
        this.canvas.style.height = '100%';
        this.canvas.style.position = 'absolute';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        
        window.addEventListener('resize', () => this.onResize());
        this.canvas.addEventListener('click', (e) => this.onClick(e));
        // 必須加 passive:false，否則 Chrome 會忽略 preventDefault() 並丟出警告
        // （與射擊遊戲同一個 bug）
        this.canvas.addEventListener('touchstart', (e) => this.onTouch(e), { passive: false });
    }
    
    /** 牌寬相對於基準 40px 的比例（字級跟著縮放） */
    tileScale() {
        return (this.tileWidth || CONFIG.TILE_WIDTH) / 40;
    }

    drawTile(tile, x, y, isSelected = false) {
        const ctx = this.ctx;
        const w = this.tileWidth || CONFIG.TILE_WIDTH;
        const h = CONFIG.TILE_HEIGHT;
        
        // 牌背景
        ctx.fillStyle = isSelected ? CONFIG.COLORS.selected : CONFIG.COLORS.tile;
        ctx.fillRect(x, y, w, h);
        
        // 邊框
        ctx.strokeStyle = '#222222';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);
        
        // 牌面內容
        ctx.fillStyle = TILE_TYPES[tile.suit].color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        if (tile.suit === 'WAN' || tile.suit === 'TONG' || tile.suit === 'TIAO') {
            // 數字
            ctx.font = `bold ${Math.max(11, Math.round(20 * this.tileScale()))}px "Microsoft JhengHei", Arial`;
            ctx.fillText(tile.num.toString(), x + w/2, y + h/3);
            
            // 花色符號
            ctx.font = `bold ${Math.max(9, Math.round(16 * this.tileScale()))}px "Microsoft JhengHei", Arial`;
            ctx.fillText(TILE_TYPES[tile.suit].symbol, x + w/2, y + 2*h/3);
        } else if (tile.suit === 'HUA') {
            // 花牌
            ctx.font = `bold ${Math.max(11, Math.round(18 * this.tileScale()))}px "Microsoft JhengHei", Arial`;
            const huaSymbols = ['🌸', '🌺', '🎋', '🌼'];
            ctx.fillText(huaSymbols[tile.num - 1] || '花', x + w/2, y + h/2);
        } else if (tile.suit === 'FENG') {
            // 風牌：東南西北
            const fengNames = ['東', '南', '西', '北'];
            ctx.font = `bold ${Math.max(13, Math.round(24 * this.tileScale()))}px "Microsoft JhengHei", Arial`;
            ctx.fillText(fengNames[tile.num - 1] || '風', x + w/2, y + h/2);
        } else if (tile.suit === 'SANYUAN') {
            // 三元牌：中發白
            const sanyuanNames = ['中', '發', '白'];
            ctx.font = `bold ${Math.max(13, Math.round(24 * this.tileScale()))}px "Microsoft JhengHei", Arial`;
            ctx.fillText(sanyuanNames[tile.num - 1] || '元', x + w/2, y + h/2);
        }
    }
    
    updateHand(playerIndex, hand) {
        // 移除舊的牌
        this.tileMeshes = this.tileMeshes.filter(mesh => {
            if (mesh.playerIndex === playerIndex) {
                return false;
            }
            return true;
        });
        
        // 添加新的牌：依畫面寬度自動排版，確保 17 張牌全部在畫面內
        const tileHeight = CONFIG.TILE_HEIGHT;
        // 可用寬度 = 畫面寬 - 左右留白
        const availW = this.canvas.width - 12;
        // 牌寬不縮小太多（字才看得清楚），改用「重疊攤開」的方式排
        const MIN_TW = 28;
        let tileWidth = CONFIG.TILE_WIDTH;
        if (hand.length * (tileWidth + 3) - 3 > availW) {
            tileWidth = Math.max(MIN_TW, Math.floor((availW + 3) / hand.length) - 3);
        }
        this.tileWidth = tileWidth;   // drawTile / 點擊判定共用

        // 每張牌的「步進距離」：不重疊時 = 牌寬 + 間距；
        // 畫面不夠寬時自動縮小步進 → 牌互相重疊攤開（實體麻將牌的樣子）
        let step = tileWidth + 3;
        const needW = hand.length * step - 3;
        if (needW > availW) {
            step = (availW - tileWidth) / Math.max(1, hand.length - 1);  // 攤開剛好塞滿
            if (step < 10) step = 10;   // 下限，避免疊到看不見
        }
        const totalWidth = tileWidth + step * (hand.length - 1);
        // 保證左右邊界都在畫面內
        let startX = Math.max(6, (this.canvas.width - totalWidth) / 2);
        startX = Math.min(startX, this.canvas.width - totalWidth - 6);
        startX = Math.max(6, startX);
        const y = this.canvas.height - tileHeight - 120;  // 距離底部 120px
        
        hand.forEach((tile, index) => {
            const x = startX + index * step;
            this.tileMeshes.push({
                tile,
                x,
                y,
                playerIndex,
                tileIndex: index
            });
        });
    }
    
    highlightTile(mesh) {
        if (this.selectedTile) {
            this.selectedTile.isSelected = false;
        }
        this.selectedTile = mesh;
        if (mesh) {
            mesh.isSelected = true;
        }
    }
    
    onClick(event) {
        const rect = this.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        const tw = this.tileWidth || CONFIG.TILE_WIDTH;
        for (let mesh of this.tileMeshes) {
            if (x >= mesh.x && x <= mesh.x + tw &&
                y >= mesh.y && y <= mesh.y + CONFIG.TILE_HEIGHT) {
                if (mesh.playerIndex === 0) {
                    this.highlightTile(mesh);
                    if (window.game) {
                        window.game.onTileClick(mesh.tileIndex);
                    }
                }
            }
        }
    }
    
    onTouch(event) {
        event.preventDefault();
        const touch = event.touches[0];
        this.onClick({ clientX: touch.clientX, clientY: touch.clientY });
    }
    
    onResize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    
    render() {
        const ctx = this.ctx;
        
        // 清空畫布
        ctx.fillStyle = CONFIG.COLORS.table;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // 繪製牌
        for (let mesh of this.tileMeshes) {
            this.drawTile(mesh.tile, mesh.x, mesh.y, mesh.isSelected);
        }
    }
}

// ==================== 台數表 ====================
// 台灣 16 張麻將的台種（依《十六張麻將》規則整理）
// base  = 底台（1 台）
// 莊家 = 做莊 +1
// 門前清 = 沒有任何副露（吃碰槓都沒有）
// 自摸 = 自己摸到 winning tile
// 花牌 = 每張花 +1
const TAI_TYPES = {
    // ---- 基本台 ----
    base:      { name: '底台',       tai: 1 },
    dealer:    { name: '莊家',       tai: 1 },
    zimo:      { name: '自摸',       tai: 1 },
    lian1:     { name: '連莊',       tai: 1 },
    lian2:     { name: '流局連莊',   tai: 2 },
    sianlin:   { name: '三連莊',     tai: 8 },
    // ---- 門清相關 ----
    menqing:   { name: '門前清',     tai: 3 },
    menfeng:   { name: '門風清',     tai: 3 },
    // ---- 牌型台 ----
    sanyuan:   { name: '大三元',     tai: 8 },   // 中發白三個刻子
    sixi:      { name: '大四喜',     tai: 8 },   // 東南西北四個刻子
    qidui:     { name: '七對子',     tai: 4 },   // 七個對子（無副露）
    dache:     { name: '大車',       tai: 2 },   // 兩台車（0-1-2 連續）
    qingpeng:  { name: '清碰',       tai: 2 },   // 碰風牌（無字牌）
    // ---- 花牌 / 槓 ----
    flowers:   { name: '花牌',       tai: 1 },
    kang:      { name: '槓',         tai: 2 },
    // ---- 特殊胡 ----
    tianhu:    { name: '天胡',       tai: 16 },  // 莊家第一張牌就胡
    dihu:      { name: '地胡',       tai: 16 },  // 閒家第一巡摸到的第一張牌就胡
    zimo3:     { name: '自摸三家',   tai: 2 },   // 自摸時三家都付
    // ---- 0 台（不顯示，但影響門前清判定）----
    peng:      { name: '碰',         tai: 0 },
    chi:       { name: '吃',         tai: 0 },
    piao:      { name: '放炮',       tai: 0 },
};

// ==================== 遊戲主類別 ====================
class MahjongGame {
    constructor() {
        this.state = new GameState();
        this.renderer = new MahjongRenderer();
        this.ai = [null, new MahjongAI(1), new MahjongAI(2), new MahjongAI(3)];
        this.sound = new SoundManager();
        this.dialogue = new DialogueBox();
        this.isPlayerTurn = false;
        this.scores = [0, 0, 0, 0];     // 四家的台數
        this.taiDetails = [{}, {}, {}, {}];  // 每家的台種明細
        this.dealer = 0;               // 莊家（0..3，每 4 局輪替；連莊時不換）
        this.dealerRound = 0;          // 連莊次數（莊家連莊時遞增）
        this.dealerSeat = 0;           // 莊家座位（輪替用；連莊時保持）
        this.firstTurn = true;         // 本局是否還沒有人打過牌（天胡/地胡判定用）
        this.lastRoundStuck = false;   // 上一局是否流局（流局 → 莊家連莊）
        this.dealerLianZhuang = false; // 本局莊家是否連莊（結算時設定，決定下一局是否換莊）
        this.tianhuFlag = false;       // 本局是否出現天胡
        this.dihuFlag = false;         // 本局是否出現地胡
        this.gameOver = false;
        
        this.init();
        this.checkOrientation();
        this.bindSoundButtons();
        window.addEventListener('resize', () => this.checkOrientation());
    }
    
    /** 音效 / 背景音樂 開關 */
    bindSoundButtons() {
        const sfxBtn = document.getElementById('btnSfx');
        const bgmBtn = document.getElementById('btnBgm');
        if (sfxBtn) {
            sfxBtn.onclick = () => {
                const on = this.sound.toggleSfx();
                sfxBtn.classList.toggle('off', !on);
                sfxBtn.textContent = on ? '🔊 音效' : '🔇 音效';
            };
        }
        if (bgmBtn) {
            bgmBtn.onclick = () => {
                const on = this.sound.toggleBgm();
                bgmBtn.classList.toggle('off', !on);
                bgmBtn.textContent = on ? '🎵 音樂' : '🔕 音樂';
            };
        }
    }
    
    /**
     * 記錄一個台種到某家的台數明細，並累加台數。
     * @param {number} playerIndex 玩家
     * @param {string} type        台種代號（TAI_TYPES 的 key）
     */
    addTai(playerIndex, type) {
        const def = TAI_TYPES[type];
        if (!def) return;
        if (!this.taiDetails[playerIndex]) this.taiDetails[playerIndex] = {};
        if (!this.taiDetails[playerIndex][type]) {
            this.taiDetails[playerIndex][type] = { count: 0, tai: def.tai };
        }
        this.taiDetails[playerIndex][type].count++;
        this.scores[playerIndex] += def.tai;
    }

    /** 台數明細轉文字（結算面板用） */
    taiText(playerIndex) {
        const detail = this.taiDetails[playerIndex] || {};
        const parts = [];
        for (const [key, info] of Object.entries(detail)) {
            const def = TAI_TYPES[key];
            if (!def) continue;
            // 放炮是負台（info.tai 會被設成負數）→ 一律顯示
            if (info.tai < 0) {
                parts.push(`${def.name} ${info.tai}台`);
                continue;
            }
            // 0 台的台種（吃/碰）不顯示，只在有實際台數時列出
            if (!def.tai) continue;
            parts.push(def.name + (info.count > 1 ? `×${info.count}` : '') + ` ${def.tai}台`);
        }
        return parts.length ? parts.join('、') : '無台';
    }

    /**
     * 胡牌結算：補上底台、莊家、門前清/門風清、自摸等台種。
     * @param {number} winner    胡牌者
     * @param {boolean} isZimo   是否自摸
     */
    settleWin(winner, isZimo, opts = {}) {
        this.addTai(winner, 'base');          // 底台 1 台
        if (winner === this.dealer) this.addTai(winner, 'dealer');  // 莊家 1 台

        // 牌型分析（手牌 + 副露）
        const a = this.state.analyzeHand(winner);
        const melds = a.meldCount;

        // 門前清：完全沒有副露
        if (melds === 0) {
            this.addTai(winner, 'menqing');    // 門前清 3 台
        } else if (melds === 1 && this.state.melds[winner][0].type === 'peng') {
            this.addTai(winner, 'menfeng');    // 門風清 3 台（只有 1 個碰）
        }

        // ---- 進階牌型台 ----
        if (a.dragonCount >= 3) this.addTai(winner, 'sanyuan');   // 大三元 8 台
        if (a.windCount >= 4) this.addTai(winner, 'sixi');       // 大四喜 8 台
        if (a.isAllPairs) this.addTai(winner, 'qidui');          // 七對子 4 台
        if (a.daChe) this.addTai(winner, 'dache');               // 大車 2 台
        if (a.qingPeng) this.addTai(winner, 'qingpeng');         // 清碰 2 台

        if (isZimo) {
            this.addTai(winner, 'zimo');        // 自摸 1 台
            this.addTai(winner, 'zimo3');       // 自摸三家 2 台
        }

        // ---- 天胡 / 地胡 ----
        // 天胡：莊家拿完 17 張（開門前）的第一張牌就是胡牌
        // 地胡：閒家第一巡摸到的第一張牌就胡
        if (opts.tianhu) this.addTai(winner, 'tianhu');   // 天胡 16 台
        if (opts.dihu) this.addTai(winner, 'dihu');       // 地胡 16 台

        // ---- 放炮：放炮者要付台（不是輸全部）----
        // 規則：非自摸時，放炮者付「胡牌者台數 × 1/3」（四捨五入，至少 1 台）
        if (!isZimo && opts.paoPlayer !== undefined && opts.paoPlayer >= 0) {
            const paoTai = Math.max(1, Math.round(this.scores[winner] / 3));
            this.scores[opts.paoPlayer] -= paoTai;
            if (!this.taiDetails[opts.paoPlayer]) this.taiDetails[opts.paoPlayer] = {};
            if (!this.taiDetails[opts.paoPlayer]['piao']) {
                this.taiDetails[opts.paoPlayer]['piao'] = { count: 0, tai: 0 };
            }
            this.taiDetails[opts.paoPlayer]['piao'].count++;
            this.taiDetails[opts.paoPlayer]['piao'].tai = -paoTai;
        }

        // 連莊：莊家胡牌 → 下局還是莊家
        // 三連莊 8 台：莊家連續 3 局做莊且都胡，才成立
        if (winner === this.dealer) {
            this.dealerRound++;
            this.dealerLianZhuang = true;                                // 下一局連莊
            this.addTai(winner, 'lian1');                                 // 連莊 1 台
            if (this.dealerRound >= 3) this.addTai(winner, 'sianlin');    // 三連莊 8 台
        }
    }

    /** 抽一句台詞並說出來 */
    speak(who, kind, playerIndex = 0) {
        const isYou = (playerIndex === 0);
        const table = isYou ? DIALOGUE.you : DIALOGUE.ai;
        const lines = table[kind] || table.draw || ['…'];
        const text = lines[Math.floor(Math.random() * lines.length)];
        const name = isYou ? '你' : `玩家 ${playerIndex + 1}`;
        this.dialogue.say(name, text, isYou ? 'you' : 'ai');
        this.sound.playBlip();
        return text;
    }
    
    /** 特殊插話（不屬於某個玩家） */
    speakSpecial(kind) {
        const lines = DIALOGUE.special[kind] || ['…'];
        const text = lines[Math.floor(Math.random() * lines.length)];
        this.dialogue.say('牌桌', text, 'special');
        this.sound.playBlip();
        return text;
    }
    
    init() {
        this.state.initWall();
        this.state.deal();
        // 莊家 = dealerSeat（0..3 輪替）。莊家開門多 1 張 → 發牌要依莊家座位調整
        this.dealer = this.dealerSeat;
        this.state.currentPlayer = this.dealer;
        this.state.dealWithDealer(this.dealer);
        
        this.updateUI();
        this.updateMelds();
        this.renderer.updateHand(0, this.state.players[0]);
        
        // 莊家開局已有 17 張，直接進入打牌階段，不摸牌
        this.isPlayerTurn = (this.dealer === 0);
        document.getElementById('turnText').textContent =
            this.dealer === 0 ? '你的回合（莊家）' : `玩家 ${this.dealer + 1} 的回合（莊家）`;
        
        // ⚠️ 莊家是 AI 時必須主動開打，否則整局卡死（棄牌 0、副露 0、130s 超時）
        if (this.dealer !== 0) {
            setTimeout(() => this.aiTurn(), CONFIG.AI_THINK_TIME);
        }

        // 天胡判定：莊家拿完開門牌後，手牌是否已經湊成胡牌型
        if (this.dealer === 0) {
            const hand = this.state.players[0];
            if (this.state.checkWin(hand, 0)) {
                this.tianhuFlag = true;
                this.showMessage('天胡！莊家開門牌就是胡牌！');
                this.speakSpecial('tianhu');
                this.sound.playHu();
                this.settleWin(0, false, { tianhu: true });
                setTimeout(() => this.endGame('天胡！你贏了！🎉', 0), 2000);
            }
        }
        
        this.animate();
    }
    
    // 橫屏檢測
    checkOrientation() {
        const isLandscape = window.innerWidth > window.innerHeight;
        const rotateHint = document.getElementById('rotateHint');
        
        if (!isLandscape) {
            rotateHint.classList.add('show');
        } else {
            rotateHint.classList.remove('show');
        }
    }
    
    // 更新副露顯示
    updateMelds() {
        for (let i = 0; i < 4; i++) {
            const meldsDiv = document.getElementById(`melds${i}`);
            meldsDiv.innerHTML = '';
            
            const melds = this.state.melds[i];
            melds.forEach(meld => {
                const meldEl = document.createElement('div');
                meldEl.className = `meld ${meld.type}`;
                
                // 顯示副露內容
                let text = '';
                if (meld.type === 'chi') {
                    text = meld.tiles.map(t => `${t.num}${TILE_TYPES[t.suit].symbol}`).join('-');
                } else if (meld.type === 'peng') {
                    text = `${meld.tiles[0].num}${TILE_TYPES[meld.tiles[0].suit].symbol}×3`;
                } else if (meld.type === 'kang') {
                    text = `${meld.tiles[0].num}${TILE_TYPES[meld.tiles[0].suit].symbol}×4`;
                }
                
                meldEl.textContent = text;
                meldsDiv.appendChild(meldEl);
            });
        }
    }
    
    startTurn() {
        const player = this.state.currentPlayer;
        this.isPlayerTurn = (player === 0);
        
        document.getElementById('turnText').textContent = 
            player === 0 ? '你的回合' : `玩家 ${player + 1} 的回合`;
        
        if (this.isPlayerTurn) {
            // 玩家回合：摸牌（開局或正常回合）
            this.playerDraw();
        } else {
            setTimeout(() => this.aiTurn(), CONFIG.AI_THINK_TIME);
        }
    }
    
    // 玩家回合：處理花牌邏輯
    playerDraw() {
        let tile = this.state.drawTile(0);
        if (!tile) {
            this.endGame('流局');
            return;
        }
        this.sound.playDraw();

        // 摸到花牌：亮出並加台（drawTile 已經自動補摸到一般牌）
        const flowerCount = this.state.lastFlowerCount || 0;
        if (flowerCount > 0) {
            this.showMessage(`摸到 ${flowerCount} 張花牌！`);
            this.speakSpecial('flower');
            this.addTai(0, 'flowers');        // 每張花牌 +1 台
        }

        // 更新手牌顯示
        this.renderer.updateHand(0, this.state.players[0]);
        this.updateUI();

        // 檢查是否可以槓（自己回合摸到第 4 張）
        const hand = this.state.players[0];
        const counts = {};
        hand.forEach(t => {
            const key = `${t.suit}_${t.num}`;
            counts[key] = (counts[key] || 0) + 1;
        });

        for (let [key, count] of Object.entries(counts)) {
            if (count === 4) {
                // 有 4 張相同的牌，可以暗槓
                this.currentClaim = null;      // 這是自摸槓，不是索賠
                this.claimContext = null;
                this.claimFromDiscard = false;
                this.showActions(['kang', 'pass']);
                return;
            }
        }

        // 檢查是否胡牌（自摸）
        if (this.state.checkWin(this.state.players[0], this.state.melds[0].length)) {
            this.currentClaim = null;
            this.claimContext = null;
            this.claimFromDiscard = false;   // 自摸，不是吃別人的牌
            // 地胡：閒家第一巡摸到的第一張牌就胡（且不是莊家）
            if (this.firstTurn && this.dealer !== 0) {
                this.dihuFlag = true;
                this.showMessage('地胡！第一巡第一張就胡！');
                this.speakSpecial('dihu');
            }
            this.showActions(['hu', 'pass']);
        }
        // 玩家現在等待點擊出牌
    }
    
    aiTurn() {
        const player = this.state.currentPlayer;

        // ⚠️ 莊家開局已有 17 張（開門多 1 張）→ 不再摸牌，直接打牌
        //    閒家開局 16 張 → 第一回合要摸 1 張變 17 張
        const isDealerOpening = (player === this.dealer) && this.firstTurn &&
            this.state.players[player].length > CONFIG.HAND_SIZE;
        let tile = null;
        if (!isDealerOpening) {
            // AI 摸牌（drawTile 會自動處理花牌：亮出並補摸到一般牌）
            tile = this.state.drawTile(player);
            if (!tile) {
                this.endGame('流局');
                return;
            }
        }
        this.sound.playDraw();

        const flowerCount = this.state.lastFlowerCount || 0;
        if (flowerCount > 0) {
            this.showMessage(`玩家 ${player + 1} 摸到 ${flowerCount} 張花牌！`);
            this.speak('ai', 'draw', player);
            this.addTai(player, 'flowers');   // 每張花牌 +1 台
        }
        
        // AI 檢查胡牌（自摸；要帶副露數，否則副露後永遠胡不了）
        if (this.state.checkWin(this.state.players[player], this.state.melds[player].length)) {
            // 地胡：閒家第一巡摸到的第一張牌就胡
            if (this.firstTurn && this.dealer !== player) {
                this.dihuFlag = true;
                this.showMessage(`玩家 ${player + 1} 地胡！`);
                this.speakSpecial('dihu');
            }
            this.showMessage(`玩家 ${player + 1} 胡牌！`);
            this.speak('ai', 'hu', player);
            this.sound.playHu();
            this.settleWin(player, true, { dihu: this.dihuFlag });  // 自摸（可能地胡）
            setTimeout(() => this.endGame(`玩家 ${player + 1} 獲勝`, player), 2000);
            return;
        }

        // AI 暗槓：自己回合摸到第 4 張相同的牌
        const kongCounts = {};
        this.state.players[player].forEach(t => {
            const key = `${t.suit}_${t.num}`;
            kongCounts[key] = (kongCounts[key] || 0) + 1;
        });
        const kongKey = Object.keys(kongCounts).find(k => kongCounts[k] === 4);
        if (kongKey) {
            const [suit, num] = kongKey.split('_');
            const hand = this.state.players[player];
            const removed = [];
            for (let i = hand.length - 1; i >= 0; i--) {
                if (hand[i].suit === suit && hand[i].num === parseInt(num)) {
                    removed.unshift(hand.splice(i, 1)[0]);
                    if (removed.length === 4) break;
                }
            }
            if (removed.length === 4) {
                this.state.melds[player].push({ type: 'kang', tiles: removed });
                this.updateMelds();
                this.sound.playKang();
                this.showMessage(`玩家 ${player + 1} 暗槓！`);
                this.speakSpecial('kong');
                this.addTai(player, 'kang');
                const rep = this.state.drawReplacement(player);
                if (rep && this.state.lastFlowerCount) {
                    this.addTai(player, 'flowers');
                }
                // 暗槓後要打牌
                setTimeout(() => {
                    const discardIndex = this.ai[player].chooseDiscard(this.state);
                    this.state.discardTile(player, discardIndex);
                    this.sound.playDiscard();
                    this.checkClaims(this.state.lastDiscard, player);
                }, 500);
                return;
            }
        }
        
        // AI 打牌
        setTimeout(() => {
            const discardIndex = this.ai[player].chooseDiscard(this.state);
            this.state.discardTile(player, discardIndex);
            this.sound.playDiscard();
            this.speak('ai', 'draw', player);

            // 檢查其他玩家是否可以吃碰槓胡（用「剛打出去的那張牌」）
            this.checkClaims(this.state.lastDiscard, player);
        }, 500);
    }
    
    /**
     * 檢查其他玩家對「剛打出的牌」能不能吃/碰/槓/胡。
     *
     * 優先序（台灣麻將規則）：
     *   1. 胡牌（任何家都可以，且最優先）
     *   2. 碰 / 槓（任何家都可以，下家優先）
     *   3. 吃（只有上家，也就是緊接著打牌的那一家）
     * 同順位有多人 → 距離打牌者越近的越優先（家 → 對家 → 上家）。
     *
     * 真人一律先問（同順位時真人優先），真人按「pass」後 AI 才有機會接。
     */
    checkClaims(tile, discardPlayer) {
        this.claimQueue = [];
        this.claimContext = null;

        // 下家 → 對家 → 上家（依序 = 碰的優先序）
        // ⚠️ 必須排除真人玩家 0，否則真人會被重複加入索賠佇列
        const order = [1, 2, 3].map(i => (discardPlayer + i) % 4).filter(p => p !== 0);
        const upper = (discardPlayer + 1) % 4;   // 只有上家可以吃

        // 收集所有索賠（真人 + AI），依 tier 排序
        const all = [];
        const add = (player, type, tier) => all.push({ player, type, tier });

        // tier 1：胡（任何家）
        // 詐胡攔截：不仅要能湊成牌型，這張牌還必須是「合法的胡牌張」
        if (this.state.canHu(0, tile) && this.state.isValidWinTile(0, tile)) add(0, 'hu', 1);
        for (const p of order) {
            if (this.state.canHu(p, tile) && this.state.isValidWinTile(p, tile)) add(p, 'hu', 1);
        }
        // tier 2：碰 / 槓
        if (this.state.canKang(0, tile)) add(0, 'kang', 2);
        else if (this.state.canPeng(0, tile)) add(0, 'peng', 2);
        for (const p of order) {
            if (this.state.canKang(p, tile)) add(p, 'kang', 2);
            else if (this.state.canPeng(p, tile)) add(p, 'peng', 2);
        }
        // tier 3：吃（只有上家）
        // ⚠️ upper 可能是真人 0 → 只加入一次，否則會重複
        if (this.state.canChi(upper, tile)) add(upper, 'chi', 3);

        // 排序：tier 小優先；同 tier 依 order（真人在前）
        const rank = (p) => (p === 0 ? -1 : (order.indexOf(p) === -1 ? 99 : order.indexOf(p)));
        all.sort((a, b) => (a.tier !== b.tier ? a.tier - b.tier : rank(a.player) - rank(b.player)));

        this.claimLog = all.map(c => `${c.player}:${c.type}:t${c.tier}`);

        // 真人能做的動作（全部列出來給玩家選）
        const humanActions = [];
        for (const c of all) {
            if (c.player !== 0) continue;
            if (!humanActions.includes(c.type)) humanActions.push(c.type);
        }

        // 先問真人
        if (humanActions.length > 0) {
            this.claimContext = 'human';
            // 記錄這是「別人打出的牌」引起的索賠（明槓/胡牌要靠這個判斷）
            this.claimFromDiscard = true;
            humanActions.push('pass');
            this.showActions(humanActions);
            return;
        }

        // AI 的索賠排進佇列
        this.claimQueue = all.filter(c => c.player !== 0);
        this.processNextClaim();
    }

    /** 依序處理 AI 索賠佇列；佇列空了就換下一位出牌 */
    processNextClaim() {
        if (this.gameOver) return;
        if (!this.claimQueue || this.claimQueue.length === 0) {
            this.state.currentPlayer = (this.state.lastDiscardPlayer + 1) % 4;
            this.startTurn();
            return;
        }

        const claim = this.claimQueue.shift();
        this.currentClaim = claim;

        // AI：依手牌判斷要不要接
        const ai = this.ai[claim.player];
        const tile = this.state.lastDiscard;
        let accept = false;
        if (claim.type === 'hu') accept = true;
        else if (claim.type === 'peng') accept = ai.shouldPeng(tile, this.state);
        else if (claim.type === 'chi') accept = ai.shouldChi(tile, this.state);
        else if (claim.type === 'kang') accept = ai.shouldKang(tile, this.state);

        if (accept) {
            setTimeout(() => this.applyAiClaim(claim), 500);
        } else {
            this.processNextClaim();
        }
    }

    /** AI 接受索賠後的處理 */
    applyAiClaim(claim) {
        const tile = this.state.lastDiscard;
        // 有人接了這張牌 → 其他人的索賠全部作廢
        this.claimQueue = [];
        this.claimContext = null;
        this.currentClaim = null;

        if (claim.type === 'hu') {
            this.state.claimForWin(tile);       // 被胡的牌移到勝利牌（不是消失）
            this.showMessage(`玩家 ${claim.player + 1} 胡牌！`);
            this.speak('ai', 'hu', claim.player);
            this.sound.playHu();
            this.settleWin(claim.player, false, { paoPlayer: this.state.lastDiscardPlayer });  // 榮牌
            this.endGame(`玩家 ${claim.player + 1} 獲勝`, claim.player);
            return;
        }
        if (claim.type === 'peng') { this.aiPeng(claim.player, tile); return; }
        if (claim.type === 'chi') { this.aiChi(claim.player, tile); return; }
        if (claim.type === 'kang') { this.aiKang(claim.player, tile); return; }
    }
    
    onTileClick(tileIndex) {
        if (!this.isPlayerTurn) return;
        if (this.gameOver) return;
        
        // 打出牌
        this.state.discardTile(0, tileIndex);
        
        // 打牌後整理手牌
        this.state.sortHand(0);
        
        this.renderer.updateHand(0, this.state.players[0]);
        this.updateUI();
        
        // 播放打牌聲音
        this.sound.playDiscard();
        this.speak('you', 'draw', 0);
        
        // 結束玩家回合，檢查其他玩家的 claim
        this.isPlayerTurn = false;
        const tile = this.state.lastDiscard;
        this.checkClaims(tile, 0);
    }
    
    showActions(actions) {
        const actionsDiv = document.getElementById('actions');
        actionsDiv.classList.remove('hidden');
        
        document.getElementById('btnChi').disabled = !actions.includes('chi');
        document.getElementById('btnPeng').disabled = !actions.includes('peng');
        document.getElementById('btnKang').disabled = !actions.includes('kang');
        document.getElementById('btnHu').disabled = !actions.includes('hu');
        
        // 綁定事件
        document.getElementById('btnChi').onclick = () => this.playerChi();
        document.getElementById('btnPeng').onclick = () => this.playerPeng();
        document.getElementById('btnKang').onclick = () => this.playerKang();
        document.getElementById('btnHu').onclick = () => this.playerHu();
        document.getElementById('btnPass').onclick = () => this.playerPass();
    }
    
    hideActions() {
        document.getElementById('actions').classList.add('hidden');
    }
    
    playerPeng() {
        this.hideActions();
        this.claimFromDiscard = false;
        this.currentClaim = null;
        this.claimContext = null;
        this.claimQueue = [];          // 真人接了 → 其他人的索賠作廢
        // 播放碰牌聲音
        this.sound.playPeng();
        this.speak('you', 'peng', 0);
        this.addTai(0, 'peng');           // 碰不計台，但會破壞門前清
        
        // 從手牌移除 2 張相同的牌，記錄副露
        const tile = this.state.lastDiscard;
        const hand = this.state.players[0];
        const tileIndices = [];
        for (let i = 0; i < hand.length; i++) {
            if (hand[i].suit === tile.suit && hand[i].num === tile.num) {
                tileIndices.push(i);
                if (tileIndices.length >= 2) break;
            }
        }
        
        if (tileIndices.length >= 2) {
            // 從後往前移除，避免索引錯亂
            const removedTiles = [];
            for (let i = tileIndices.length - 1; i >= 0; i--) {
                removedTiles.unshift(hand.splice(tileIndices[i], 1)[0]);
            }
            this.state.melds[0].push({ type: 'peng', tiles: [...removedTiles, tile] });
            this.state.claimDiscard(tile);  // 被碰掉的牌要從棄牌堆移除
            this.updateMelds();
        }
        
        this.renderer.updateHand(0, this.state.players[0]);
        this.updateUI();
        
        // 碰牌後不摸牌，直接打牌（玩家點擊出牌）
        this.isPlayerTurn = true;
        this.state.currentPlayer = 0;
        document.getElementById('turnText').textContent = '你的回合';
    }
    
    playerHu() {
        this.hideActions();
        const fromDiscard = this.claimContext === 'human' && this.claimFromDiscard;
        this.claimFromDiscard = false;
        // 吃別人打出的牌 → 被胡的牌移到勝利牌；自摸則不動
        if (fromDiscard) this.state.claimForWin(this.state.lastDiscard);
        this.currentClaim = null;
        this.claimContext = null;
        this.claimQueue = [];
        // 播放胡牌聲音
        this.sound.playHu();
        this.speak('you', 'hu', 0);
        // 放炮者 = 打出那張牌的人
        const paoPlayer = fromDiscard ? this.state.lastDiscardPlayer : -1;
        this.settleWin(0, !fromDiscard, { paoPlayer });  // 吃別人的牌 = 榮牌（非自摸）
        this.endGame('你胡牌了！🎉', 0);
    }
    
    playerPass() {
        this.hideActions();
        this.claimFromDiscard = false;
        // 索賠情境 → 放棄真人權利，讓 AI 接
        if (this.claimContext === 'human') {
            this.claimContext = null;
            this.currentClaim = null;
            this.processNextClaim();
            return;
        }
        // 沒有索賠（自摸槓的放棄）→ 留在自己回合，等玩家點牌打出
        this.isPlayerTurn = true;
    }
    
    playerKang() {
        this.hideActions();
        // 先記錄是不是「別人打出的第 4 張」（明槓）——不能事後才判斷，
        // 因為 state.lastDiscard 可能是上一輪的舊棄牌
        const wasClaim = this.claimContext === 'human' && this.claimFromDiscard;
        const claimTile = this.state.lastDiscard;
        this.currentClaim = null;
        this.claimContext = null;
        this.claimQueue = [];
        this.claimFromDiscard = false;
        // 播放槓牌聲音
        this.sound.playKang();
        this.speakSpecial('kong');
        this.addTai(0, 'kang');           // 槓 +2 台

        const hand = this.state.players[0];
        const isOpenKong = wasClaim && claimTile &&
            hand.filter(t => t.suit === claimTile.suit &&
                            t.num === claimTile.num).length === 3;

        if (isOpenKong) {
            // 明槓：手上 3 張 + 別人打出的第 4 張
            const removed = [];
            for (let i = hand.length - 1; i >= 0; i--) {
                if (hand[i].suit === this.state.lastDiscard.suit &&
                    hand[i].num === this.state.lastDiscard.num) {
                    removed.unshift(hand.splice(i, 1)[0]);
                    if (removed.length === 3) break;
                }
            }
            this.state.melds[0].push({ type: 'kang', tiles: [...removed, claimTile] });
            this.state.claimDiscard(claimTile);   // 明槓的牌要從棄牌堆移除
        } else {
            // 暗槓：手上 4 張相同
            const counts = {};
            hand.forEach((t, idx) => {
                const key = `${t.suit}_${t.num}`;
                if (!counts[key]) counts[key] = [];
                counts[key].push(idx);
            });
            for (const [key, indices] of Object.entries(counts)) {
                if (indices.length === 4) {
                    const removedTiles = [];
                    for (let i = indices.length - 1; i >= 0; i--) {
                        removedTiles.unshift(hand.splice(indices[i], 1)[0]);
                    }
                    this.state.melds[0].push({ type: 'kang', tiles: removedTiles });
                    break;
                }
            }
        }

        this.updateMelds();

        // 槓後補牌（從死牌端摸），摸到花牌要繼續補
        const rep = this.state.drawReplacement(0);
        if (rep) {
            if (this.state.lastFlowerCount) {
                this.addTai(0, 'flowers');
                this.showMessage(`補到 ${this.state.lastFlowerCount} 張花牌！`);
            }
        } else {
            this.showMessage('牌堆已空，無法補牌');
        }

        this.state.sortHand(0);
        this.renderer.updateHand(0, this.state.players[0]);
        this.updateUI();

        // 槓完換自己打牌（不摸新牌）
        this.isPlayerTurn = true;
        this.state.currentPlayer = 0;
        document.getElementById('turnText').textContent = '你的回合';
    }
    
    // 玩家吃牌
    playerChi() {
        this.hideActions();
        this.claimFromDiscard = false;
        this.currentClaim = null;
        this.claimContext = null;
        this.claimQueue = [];          // 真人接了 → 其他人的索賠作廢
        this.sound.playChi();
        this.speak('you', 'chi', 0);
        this.addTai(0, 'chi');            // 吃不計台，但會破壞門前清
        
        const tile = this.state.lastDiscard;
        const options = this.state.getChiOptions(0, tile);
        
        if (options.length === 0) {
            this.showMessage('無法吃牌');
            return;
        }
        
        // 簡化：如果有多个选项，选择第一个
        const chiTiles = options[0];
        const hand = this.state.players[0];
        
        // 從手牌移除組成的兩張牌
        chiTiles.forEach(t => {
            if (t !== tile) {  // 不移除打出的牌
                const idx = hand.findIndex(h => h.suit === t.suit && h.num === t.num);
                if (idx !== -1) {
                    hand.splice(idx, 1);
                }
            }
        });
        
        // 記錄副露
        this.state.melds[0].push({ type: 'chi', tiles: chiTiles });
        this.state.claimDiscard(tile);      // 被吃掉的牌要從棄牌堆移除
        this.updateMelds();
        
        this.renderer.updateHand(0, hand);
        this.updateUI();
        
        // 吃牌後直接打牌（玩家點擊出牌）
        this.isPlayerTurn = true;
        this.state.currentPlayer = 0;
        document.getElementById('turnText').textContent = '你的回合';
    }
    
    // AI 吃牌
    aiChi(playerIndex, tile) {
        const options = this.state.getChiOptions(playerIndex, tile);
        if (options.length === 0) return;
        
        const chiTiles = options[0];
        const hand = this.state.players[playerIndex];
        
        // 從手牌移除組成的兩張牌
        chiTiles.forEach(t => {
            if (t !== tile) {
                const idx = hand.findIndex(h => h.suit === t.suit && h.num === t.num);
                if (idx !== -1) {
                    hand.splice(idx, 1);
                }
            }
        });
        
        // 記錄副露
        this.state.melds[playerIndex].push({ type: 'chi', tiles: chiTiles });
        this.state.claimDiscard(tile);      // 被吃掉的牌要從棄牌堆移除
        this.updateMelds();
        
        this.sound.playChi();
        this.showMessage(`玩家 ${playerIndex + 1} 吃牌！`);
        this.speak('ai', 'chi', playerIndex);
        this.addTai(playerIndex, 'chi');
        
        // AI 吃牌後需要打牌
        setTimeout(() => {
            const discardIndex = this.ai[playerIndex].chooseDiscard(this.state);
            this.state.discardTile(playerIndex, discardIndex);
            this.checkClaims(this.state.lastDiscard, playerIndex);
        }, 500);
    }
    
    // AI 槓（明槓：手上 3 張 + 別人打出的第 4 張）
    aiKang(playerIndex, tile) {
        const hand = this.state.players[playerIndex];
        const removed = [];
        for (let i = hand.length - 1; i >= 0; i--) {
            if (hand[i].suit === tile.suit && hand[i].num === tile.num) {
                removed.unshift(hand.splice(i, 1)[0]);
                if (removed.length === 3) break;
            }
        }
        if (removed.length < 3) {
            // 手牌不夠 3 張就放棄，換下一位
            removed.forEach(t => hand.push(t));
            this.processNextClaim();
            return;
        }

        this.state.melds[playerIndex].push({ type: 'kang', tiles: [...removed, tile] });
        this.state.claimDiscard(tile);      // 被槓掉的牌要從棄牌堆移除
        this.updateMelds();
        this.sound.playKang();
        this.showMessage(`玩家 ${playerIndex + 1} 槓牌！`);
        this.speak('ai', 'peng', playerIndex);
        this.addTai(playerIndex, 'kang');

        // 槓後補牌
        const rep = this.state.drawReplacement(playerIndex);
        if (rep && this.state.lastFlowerCount) {
            this.addTai(playerIndex, 'flowers');
        }

        // 槓完換自己打牌
        setTimeout(() => {
            const discardIndex = this.ai[playerIndex].chooseDiscard(this.state);
            this.state.discardTile(playerIndex, discardIndex);
            this.sound.playDiscard();
            this.checkClaims(this.state.lastDiscard, playerIndex);
        }, 500);
    }

    // AI 碰牌
    aiPeng(playerIndex, tile) {
        const hand = this.state.players[playerIndex];
        const tileIndices = [];
        
        for (let i = 0; i < hand.length; i++) {
            if (hand[i].suit === tile.suit && hand[i].num === tile.num) {
                tileIndices.push(i);
                if (tileIndices.length >= 2) break;
            }
        }
        
        if (tileIndices.length >= 2) {
            // 必須由後往前移除，否則移除第一張後索引位移、第二張會移除錯的牌
            // （原 bug：實際只少 1 張牌，卻塞 3 張進副露 → 牌數多算 +1，且 meld 混入 undefined）
            const removedTiles = [];
            for (let i = tileIndices.length - 1; i >= 0; i--) {
                removedTiles.unshift(hand.splice(tileIndices[i], 1)[0]);
            }
            removedTiles.push(tile);
            
            this.state.melds[playerIndex].push({
                type: 'peng',
                tiles: removedTiles
            });
            this.state.claimDiscard(tile);  // 被碰掉的牌要從棄牌堆移除
            
            this.updateMelds();
            this.sound.playPeng();
            this.showMessage(`玩家 ${playerIndex + 1} 碰牌！`);
            this.speak('ai', 'peng', playerIndex);
            this.addTai(playerIndex, 'peng');
            
            // AI 碰牌後需要打牌
            setTimeout(() => {
                const discardIndex = this.ai[playerIndex].chooseDiscard(this.state);
                this.state.discardTile(playerIndex, discardIndex);
                this.checkClaims(this.state.lastDiscard, playerIndex);
            }, 500);
        }
    }
    
    updateUI() {
        document.getElementById('wallCount').textContent = this.state.wall.length;
        document.getElementById('score').textContent = String(this.scores[0]);
        
        // 更新聽牌提示
        this.updateTingDisplay();
        
        // 更新棄牌顯示
        this.updateDiscards();
    }
    
    // 更新聽牌顯示
    updateTingDisplay() {
        const tingDiv = document.getElementById('tingDisplay');
        if (!tingDiv) return;
        
        // 檢查玩家是否聽牌（16 張麻將：打出後手牌 = 16 - 3*副露數 張）
        const hand = this.state.players[0];
        const meldCount = this.state.melds[0].length;
        if (hand.length !== 16 - meldCount * 3) {
            tingDiv.innerHTML = '';
            return;
        }
        
        const tingTiles = this.state.getTingTiles(0);
        if (tingTiles.length === 0) {
            tingDiv.innerHTML = '';
            return;
        }
        
        let html = '<div class="ting-label">聽牌：</div>';
        tingTiles.forEach(tile => {
            let symbol = '';
            if (tile.suit === 'WAN' || tile.suit === 'TONG' || tile.suit === 'TIAO') {
                symbol = tile.num + TILE_TYPES[tile.suit].symbol;
            } else if (tile.suit === 'FENG') {
                const fengNames = ['東', '南', '西', '北'];
                symbol = fengNames[tile.num - 1];
            } else if (tile.suit === 'SANYUAN') {
                const sanyuanNames = ['中', '發', '白'];
                symbol = sanyuanNames[tile.num - 1];
            }
            html += `<span class="ting-tile">${symbol}</span>`;
        });
        
        tingDiv.innerHTML = html;
    }
    
    // 更新棄牌顯示
    updateDiscards() {
        const discardsDiv = document.getElementById('discards');
        if (!discardsDiv) return;
        
        discardsDiv.innerHTML = '';
        
        // 顯示 4 個玩家的棄牌（簡化版：只顯示最近 5 張）
        for (let i = 0; i < 4; i++) {
            const playerDiscards = this.state.discards[i];
            if (playerDiscards.length === 0) continue;
            
            const recentDiscards = playerDiscards.slice(-5);
            const playerLabel = document.createElement('div');
            playerLabel.className = 'discard-player-label';
            playerLabel.textContent = i === 0 ? '你' : `玩家${i + 1}`;
            discardsDiv.appendChild(playerLabel);
            
            const discardRow = document.createElement('div');
            discardRow.className = 'discard-row';
            
            recentDiscards.forEach(tile => {
                const tileEl = document.createElement('div');
                tileEl.className = 'discard-tile';
                
                let symbol = '';
                if (tile.suit === 'WAN' || tile.suit === 'TONG' || tile.suit === 'TIAO') {
                    symbol = tile.num + TILE_TYPES[tile.suit].symbol;
                } else if (tile.suit === 'FENG') {
                    const fengNames = ['東', '南', '西', '北'];
                    symbol = fengNames[tile.num - 1];
                } else if (tile.suit === 'SANYUAN') {
                    const sanyuanNames = ['中', '發', '白'];
                    symbol = sanyuanNames[tile.num - 1];
                }
                
                tileEl.textContent = symbol;
                discardRow.appendChild(tileEl);
            });
            
            discardsDiv.appendChild(discardRow);
        }
    }
    
    showMessage(text) {
        const msg = document.getElementById('message');
        msg.textContent = text;
        msg.style.display = 'block';
        setTimeout(() => {
            msg.style.display = 'none';
        }, 2000);
    }
    
    endGame(message, winner = -1) {
        if (this.gameOver) return;
        this.gameOver = true;
        this.showMessage(message);
        this.isPlayerTurn = false;
        
        // 贏家 / 輸家的台詞
        if (winner === 0) this.speak('you', 'win', 0);
        else if (winner > 0) this.speak('ai', 'win', winner);
        else {
            // 流局：台灣規則莊家連莊
            this.speakSpecial('exhaustive');
            this.lastRoundStuck = true;         // 流局 → 莊家連莊
            this.dealerLianZhuang = true;       // 下一局莊家連莊
            this.dealerRound++;
            this.addTai(this.dealer, 'lian2');   // 流局連莊 2 台
        }
        if (winner === 0) this.sound.playHu();
        else if (winner > 0) this.sound.playHu();
        else this.sound.playLose();
        
        // 結算面板
        const panel = document.getElementById('endPanel');
        const title = document.getElementById('endTitle');
        const sub = document.getElementById('endSub');
        const scores = document.getElementById('endScores');
        if (panel) {
            title.textContent = message;
            sub.textContent = winner === 0 ? '你贏了這局！' 
                          : (winner > 0 ? `玩家 ${winner + 1} 贏了這局` : '本局和局');
            let html = '';
            const names = ['你', '南家', '西家', '北家'];
            this.scores.forEach((sc, i) => {
                const detail = this.taiText(i);
                html += `<div>${names[i]}：${sc} 台${i === winner ? ' 🏆' : ''}` +
                        `<div class="tai-detail">${detail}</div></div>`;
            });
            scores.innerHTML = html;
            panel.classList.add('show');
        }
    }
    
    /** 重新開始一局 */
    restart() {
        const panel = document.getElementById('endPanel');
        if (panel) panel.classList.remove('show');
        this.hideActions();
        this.gameOver = false;
        this.scores = [0, 0, 0, 0];
        this.taiDetails = [{}, {}, {}, {}];
        this.firstTurn = true;
        this.tianhuFlag = false;
        this.dihuFlag = false;

        // 莊家輪替：莊家胡牌或流局 → 連莊（不換莊）；否則下一位做莊
        // ⚠️ 用明確旗標 dealerLianZhuang（上一局莊家是否連莊）判斷，
        //    不要用 dealerRound > 0 推導 —— 那是「連莊次數」不是「是否連莊」
        if (!this.dealerLianZhuang) {
            this.dealerSeat = (this.dealerSeat + 1) % 4;
            this.dealerRound = 0;
        }
        this.dealer = this.dealerSeat;
        this.dealerLianZhuang = false;   // 本局尚未連莊（結算時設定）

        this.state = new GameState();
        this.state.initWall();
        this.state.dealWithDealer(this.dealer);
        this.state.currentPlayer = this.dealer;
        this.isPlayerTurn = (this.dealer === 0);
        this.updateUI();
        this.updateMelds();
        this.renderer.updateHand(0, this.state.players[0]);
        document.getElementById('turnText').textContent =
            this.dealer === 0 ? '你的回合（莊家）' : `玩家 ${this.dealer + 1} 的回合（莊家）`;
        this.speakSpecial('start');

        // ⚠️ 莊家是 AI 時必須主動開打，否則整局卡死
        if (this.dealer !== 0) {
            setTimeout(() => this.aiTurn(), CONFIG.AI_THINK_TIME);
        }
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        this.renderer.render();
    }
}

// ==================== 啟動遊戲 ====================
window.addEventListener('DOMContentLoaded', () => {
    window.game = new MahjongGame();
    // 背景音樂：瀏覽器要求使用者手勢才能播聲音，所以第一次點擊/觸控才啟動
    const startMusic = () => {
        if (window.game) window.game.sound.startBgm();
        window.removeEventListener('pointerdown', startMusic);
        window.removeEventListener('touchstart', startMusic);
    };

    window.addEventListener('pointerdown', startMusic);
    window.addEventListener('touchstart', startMusic, { passive: false });
    // 重新開始按鈕
    const rb = document.getElementById('btnRestart');
    if (rb) rb.onclick = () => window.game.restart();
});