// 卡通麻將遊戲 - Cartoon Mahjong
// 16 張麻將，4 人，卡通風格，中等 AI

// ==================== 聲音系統 ====================
class SoundManager {
    constructor() {
        this.audioContext = null;
        this.enabled = true;
        this.init();
    }
    
    init() {
        // 初始化音頻上下文
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.warn('Web Audio API 不支持');
            this.enabled = false;
        }
    }
    
    // 播放碰牌聲音
    playPeng() {
        if (!this.enabled || !this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.2);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 0.2);
    }
    
    // 播放吃牌聲音
    playChi() {
        if (!this.enabled || !this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.frequency.value = 600;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.2, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.15);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 0.15);
    }
    
    // 播放打牌聲音
    playDiscard() {
        if (!this.enabled || !this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.frequency.value = 400;
        oscillator.type = 'square';
        
        gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.1);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 0.1);
    }
    
    // 播放胡牌聲音
    playHu() {
        if (!this.enabled || !this.audioContext) return;
        
        // 播放和弦
        const frequencies = [523.25, 659.25, 783.99]; // C, E, G
        frequencies.forEach((freq, index) => {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.frequency.value = freq;
            oscillator.type = 'sine';
            
            gainNode.gain.setValueAtTime(0.2, this.audioContext.currentTime + index * 0.1);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + index * 0.1 + 0.5);
            
            oscillator.start(this.audioContext.currentTime + index * 0.1);
            oscillator.stop(this.audioContext.currentTime + index * 0.1 + 0.5);
        });
    }
}

// ==================== 遊戲配置 ====================
const CONFIG = {
    TILE_WIDTH: 40,   // 縮小牌寬度（從 60 改為 40）
    TILE_HEIGHT: 60,  // 縮小牌高度（從 80 改為 60）
    HAND_SIZE: 16,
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
        this.players = [[], [], [], []]; // 4 個玩家的手牌
        this.discards = [[], [], [], []]; // 4 個玩家的棄牌
        this.melds = [[], [], [], []]; // 4 個玩家的副露
        this.currentPlayer = 0;
        this.currentTile = null;
        this.phase = 'waiting'; // waiting, drawing, discarding, claiming
        this.lastDiscard = null;
        this.lastDiscardPlayer = -1;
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
    
    deal() {
        for (let i = 0; i < 4; i++) {
            this.players[i] = [];
            // 莊家（player 0）發 17 張，其他玩家發 16 張
            const handSize = (i === 0) ? CONFIG.HAND_SIZE + 1 : CONFIG.HAND_SIZE;
            let dealt = 0;
            
            // 發牌時處理花牌：花牌不佔手牌位置
            while (dealt < handSize && this.wall.length > 0) {
                let tile = this.wall.pop();
                // 如果是花牌，跳過（不加入手牌），繼續抽下一張
                if (tile.suit === 'HUA') {
                    continue;  // 跳過花牌，不計入發牌數量
                }
                this.players[i].push(tile);
                dealt++;
            }
            this.sortHand(i);
        }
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
    
    drawTile(playerIndex) {
        if (this.wall.length === 0) return null;
        const tile = this.wall.pop();
        this.players[playerIndex].push(tile);  // 加入手牌（不整理，讓玩家看到摸了什麼牌）
        return tile;
    }
    
    discardTile(playerIndex, tileIndex) {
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
    
    // 聽牌檢查：計算還差哪些牌可以胡
    getTingTiles(playerIndex) {
        const hand = this.players[playerIndex];
        if (hand.length % 3 !== 1) return []; // 必須是 3n+1 張（摸牌後）
        
        const tingTiles = [];
        const suits = ['WAN', 'TONG', 'TIAO'];
        const fengNames = ['東', '南', '西', '北'];
        const sanyuanNames = ['中', '發', '白'];
        
        // 檢查萬筒條（1-9）
        for (let suit of suits) {
            for (let num = 1; num <= 9; num++) {
                const testTile = { suit, num };
                const testHand = [...hand, testTile];
                if (this.checkWin(testHand)) {
                    tingTiles.push(testTile);
                }
            }
        }
        
        // 檢查風牌
        for (let num = 1; num <= 4; num++) {
            const testTile = { suit: 'FENG', num };
            const testHand = [...hand, testTile];
            if (this.checkWin(testHand)) {
                tingTiles.push(testTile);
            }
        }
        
        // 檢查三元牌
        for (let num = 1; num <= 3; num++) {
            const testTile = { suit: 'SANYUAN', num };
            const testHand = [...hand, testTile];
            if (this.checkWin(testHand)) {
                tingTiles.push(testTile);
            }
        }
        
        return tingTiles;
    }
    
    canPeng(playerIndex, tile) {
        const hand = this.players[playerIndex];
        const count = hand.filter(t => t.suit === tile.suit && t.num === tile.num).length;
        return count >= 2;
    }
    
    canKang(playerIndex, tile) {
        const hand = this.players[playerIndex];
        const count = hand.filter(t => t.suit === tile.suit && t.num === tile.num).length;
        return count >= 3;
    }
    
    canHu(playerIndex, tile) {
        const hand = [...this.players[playerIndex], tile];
        return this.checkWin(hand);
    }
    
    checkWin(hand) {
        // 胡牌檢查：4 面子 + 1 對子
        // 面子：順子（3 張連續）或刻子（3 張相同）
        if (hand.length % 3 !== 2) return false;
        
        const counts = {};
        hand.forEach(t => {
            const key = `${t.suit}_${t.num}`;
            counts[key] = (counts[key] || 0) + 1;
        });
        
        // 遞歸檢查：嘗試組成 4 面子 + 1 對子
        return this.checkWinRecursive(counts, 0, false);
    }
    
    checkWinRecursive(counts, melds, hasPair) {
        // 已經組成 4 面子 + 1 對子 → 胡牌
        if (melds === 4 && hasPair) {
            // 檢查是否還有剩餘的牌
            let totalTiles = 0;
            for (let count of Object.values(counts)) {
                totalTiles += count;
            }
            return totalTiles === 0;
        }
        
        // 已經超過 4 面子 → 失敗
        if (melds > 4) return false;
        
        // 找到第一種還有牌的牌
        for (let [key, count] of Object.entries(counts)) {
            if (count === 0) continue;
            
            const [suit, num] = key.split('_');
            const numNum = parseInt(num);
            
            // 嘗試組刻子（3 張相同）
            if (count >= 3) {
                counts[key] -= 3;
                if (this.checkWinRecursive(counts, melds + 1, hasPair)) {
                    counts[key] += 3;
                    return true;
                }
                counts[key] += 3;
            }
            
            // 嘗試組順子（3 張連續，只限萬筒條）
            if (suit !== 'FENG' && suit !== 'SANYUAN' && numNum <= 7) {
                const key2 = `${suit}_${numNum + 1}`;
                const key3 = `${suit}_${numNum + 2}`;
                if ((counts[key2] || 0) >= 1 && (counts[key3] || 0) >= 1) {
                    counts[key] -= 1;
                    counts[key2] -= 1;
                    counts[key3] -= 1;
                    if (this.checkWinRecursive(counts, melds + 1, hasPair)) {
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
                if (this.checkWinRecursive(counts, melds, true)) {
                    counts[key] += 2;
                    return true;
                }
                counts[key] += 2;
            }
            
            // 這張牌無法組成面子 → 失敗
            return false;
        }
        
        return false;
    }
}

// ==================== AI 邏輯 ====================
class MahjongAI {
    constructor(playerIndex) {
        this.playerIndex = playerIndex;
    }
    
    shouldChi(tile, gameState) {
        return Math.random() > 0.7; // 30% 機率吃
    }
    
    shouldPeng(tile, gameState) {
        return Math.random() > 0.5; // 50% 機率碰
    }
    
    shouldKang(tile, gameState) {
        return Math.random() > 0.6; // 40% 機率槓
    }
    
    chooseDiscard(gameState) {
        const hand = gameState.players[this.playerIndex];
        if (hand.length === 0) return 0;
        
        // 中等 AI：保留對子和順子，打出孤張
        const counts = {};
        hand.forEach((t, idx) => {
            const key = `${t.suit}_${t.num}`;
            if (!counts[key]) counts[key] = [];
            counts[key].push(idx);
        });
        
        // 優先打出單張
        for (let [key, indices] of Object.entries(counts)) {
            if (indices.length === 1) {
                return indices[0];
            }
        }
        
        // 沒有單張，隨機打一張
        return Math.floor(Math.random() * hand.length);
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
        this.canvas.addEventListener('touchstart', (e) => this.onTouch(e));
    }
    
    drawTile(tile, x, y, isSelected = false) {
        const ctx = this.ctx;
        const w = CONFIG.TILE_WIDTH;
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
            ctx.font = 'bold 20px "Microsoft JhengHei", Arial';
            ctx.fillText(tile.num.toString(), x + w/2, y + h/3);
            
            // 花色符號
            ctx.font = 'bold 16px "Microsoft JhengHei", Arial';
            ctx.fillText(TILE_TYPES[tile.suit].symbol, x + w/2, y + 2*h/3);
        } else if (tile.suit === 'HUA') {
            // 花牌
            ctx.font = 'bold 18px "Microsoft JhengHei", Arial';
            const huaSymbols = ['🌸', '🌺', '🎋', '🌼'];
            ctx.fillText(huaSymbols[tile.num - 1] || '花', x + w/2, y + h/2);
        } else if (tile.suit === 'FENG') {
            // 風牌：東南西北
            const fengNames = ['東', '南', '西', '北'];
            ctx.font = 'bold 24px "Microsoft JhengHei", Arial';
            ctx.fillText(fengNames[tile.num - 1] || '風', x + w/2, y + h/2);
        } else if (tile.suit === 'SANYUAN') {
            // 三元牌：中發白
            const sanyuanNames = ['中', '發', '白'];
            ctx.font = 'bold 24px "Microsoft JhengHei", Arial';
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
        
        // 添加新的牌 - 確保 16 張牌都能顯示
        const tileWidth = CONFIG.TILE_WIDTH;
        const tileHeight = CONFIG.TILE_HEIGHT;
        const spacing = 3;  // 縮小間距
        const totalWidth = hand.length * (tileWidth + spacing);
        const startX = Math.max(5, (this.canvas.width - totalWidth) / 2);
        const y = this.canvas.height - tileHeight - 120;  // 距離底部 120px
        
        hand.forEach((tile, index) => {
            const x = startX + index * (tileWidth + spacing);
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
        
        for (let mesh of this.tileMeshes) {
            if (x >= mesh.x && x <= mesh.x + CONFIG.TILE_WIDTH &&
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

// ==================== 遊戲主類別 ====================
class MahjongGame {
    constructor() {
        this.state = new GameState();
        this.renderer = new MahjongRenderer();
        this.ai = [null, new MahjongAI(1), new MahjongAI(2), new MahjongAI(3)];
        this.sound = new SoundManager();
        this.isPlayerTurn = false;
        
        this.init();
        this.checkOrientation();
        window.addEventListener('resize', () => this.checkOrientation());
    }
    
    init() {
        this.state.initWall();
        this.state.deal();
        this.state.currentPlayer = 0;
        
        this.updateUI();
        this.updateMelds();
        this.renderer.updateHand(0, this.state.players[0]);
        
        // 莊家開局已有 17 張，直接進入打牌階段，不摸牌
        this.isPlayerTurn = true;
        document.getElementById('turnText').textContent = '你的回合';
        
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
        
        // 處理花牌：亮出並補充（花牌不佔手牌位置）
        let flowerCount = 0;
        while (tile && tile.suit === 'HUA') {
            flowerCount++;
            this.showMessage(`摸到花牌！(${flowerCount})`);
            // 從手牌移除花牌（pop 移除最後一張，就是剛摸到的花牌）
            this.state.players[0].pop();
            // 補充新牌
            tile = this.state.drawTile(0);
            if (!tile) {
                this.endGame('流局');
                return;
            }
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
                // 有 4 張相同的牌，可以槓
                this.showActions(['kang', 'pass']);
                return;
            }
        }
        
        // 檢查是否胡牌
        if (this.state.checkWin(this.state.players[0])) {
            this.showActions(['hu', 'pass']);
        }
        // 玩家現在有 17 張牌，等待點擊出牌
    }
    
    aiTurn() {
        const player = this.state.currentPlayer;
        
        // AI 摸牌：處理花牌邏輯
        let tile = this.state.drawTile(player);
        if (!tile) {
            this.endGame('流局');
            return;
        }
        
        // 處理花牌：亮出並補充（花牌不佔手牌位置）
        let flowerCount = 0;
        while (tile && tile.suit === 'HUA') {
            flowerCount++;
            this.showMessage(`玩家 ${player + 1} 摸到花牌！(${flowerCount})`);
            // 從手牌移除花牌，補充新牌
            this.state.players[player].pop();
            tile = this.state.drawTile(player);
            if (!tile) {
                this.endGame('流局');
                return;
            }
        }
        
        // AI 檢查胡牌
        if (this.state.checkWin(this.state.players[player])) {
            this.showMessage(`玩家 ${player + 1} 胡牌！`);
            setTimeout(() => this.endGame(`玩家 ${player + 1} 獲勝`), 2000);
            return;
        }
        
        // AI 打牌
        setTimeout(() => {
            const discardIndex = this.ai[player].chooseDiscard(this.state);
            this.state.discardTile(player, discardIndex);
            
            // 檢查其他玩家是否可以吃碰槓胡
            this.checkClaims(tile, player);
        }, 500);
    }
    
    checkClaims(tile, discardPlayer) {
        // 檢查所有其他玩家是否可以吃碰槓胡
        // 吃：只有上家（discardPlayer + 1）可以吃
        // 碰/槓/胡：所有其他玩家都可以
        
        const nextPlayer = (discardPlayer + 1) % 4;
        
        if (nextPlayer === 0) {
            // 檢查人類玩家
            const canChi = this.state.canChi(0, tile);
            const canPeng = this.state.canPeng(0, tile);
            const canKang = this.state.canKang(0, tile);
            const canHu = this.state.canHu(0, tile);
            
            if (canChi || canPeng || canKang || canHu) {
                const actions = [];
                if (canChi) actions.push('chi');
                if (canPeng) actions.push('peng');
                if (canKang) actions.push('kang');
                if (canHu) actions.push('hu');
                actions.push('pass');
                this.showActions(actions);
                return;
            }
        } else {
            // AI 玩家
            const ai = this.ai[nextPlayer];
            
            // AI 檢查吃（只限上家）
            if (nextPlayer === (discardPlayer + 1) % 4 && 
                ai.shouldChi(tile, this.state) && 
                this.state.canChi(nextPlayer, tile)) {
                setTimeout(() => {
                    this.aiChi(nextPlayer, tile);
                }, 500);
                return;
            }
            
            // AI 檢查碰
            if (ai.shouldPeng(tile, this.state) && this.state.canPeng(nextPlayer, tile)) {
                setTimeout(() => {
                    this.aiPeng(nextPlayer, tile);
                }, 500);
                return;
            }
        }
        
        // 繼續下個玩家
        this.state.currentPlayer = (discardPlayer + 1) % 4;
        this.startTurn();
    }
    
    onTileClick(tileIndex) {
        if (!this.isPlayerTurn) return;
        
        // 打出牌
        this.state.discardTile(0, tileIndex);
        
        // 打牌後整理手牌
        this.state.sortHand(0);
        
        this.renderer.updateHand(0, this.state.players[0]);
        this.updateUI();
        
        // 播放打牌聲音
        this.sound.playDiscard();
        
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
        // 播放碰牌聲音
        this.sound.playPeng();
        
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
        // 播放胡牌聲音
        this.sound.playHu();
        this.endGame('你胡牌了！🎉');
    }
    
    playerPass() {
        this.hideActions();
        this.state.currentPlayer = (this.state.lastDiscardPlayer + 1) % 4;
        this.startTurn();
    }
    
    playerKang() {
        this.hideActions();
        // 播放槓牌聲音（使用碰牌聲音）
        this.sound.playPeng();
        
        // 從手牌移除 4 張相同的牌，記錄副露
        const hand = this.state.players[0];
        const counts = {};
        hand.forEach((t, idx) => {
            const key = `${t.suit}_${t.num}`;
            if (!counts[key]) counts[key] = [];
            counts[key].push(idx);
        });
        
        // 找到 4 張相同的牌
        for (let [key, indices] of Object.entries(counts)) {
            if (indices.length === 4) {
                // 從後往前移除，避免索引錯亂
                const removedTiles = [];
                for (let i = indices.length - 1; i >= 0; i--) {
                    removedTiles.unshift(hand.splice(indices[i], 1)[0]);
                }
                this.state.melds[0].push({ type: 'kang', tiles: removedTiles });
                this.updateMelds();
                break;
            }
        }
        
        this.renderer.updateHand(0, this.state.players[0]);
        this.updateUI();
        
        // 槓牌後補充一張牌（從牌堆尾補牌）
        this.playerDraw();
    }
    
    // 玩家吃牌
    playerChi() {
        this.hideActions();
        this.sound.playChi();
        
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
        this.updateMelds();
        
        this.sound.playChi();
        this.showMessage(`玩家 ${playerIndex + 1} 吃牌！`);
        
        // AI 吃牌後需要打牌
        setTimeout(() => {
            const discardIndex = this.ai[playerIndex].chooseDiscard(this.state);
            this.state.discardTile(playerIndex, discardIndex);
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
            const removedTiles = tileIndices.map(idx => hand.splice(idx, 1)[0]);
            removedTiles.push(tile);
            
            this.state.melds[playerIndex].push({
                type: 'peng',
                tiles: removedTiles
            });
            
            this.updateMelds();
            this.sound.playPeng();
            this.showMessage(`玩家 ${playerIndex + 1} 碰牌！`);
            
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
        document.getElementById('score').textContent = '0';
        
        // 更新聽牌提示
        this.updateTingDisplay();
        
        // 更新棄牌顯示
        this.updateDiscards();
    }
    
    // 更新聽牌顯示
    updateTingDisplay() {
        const tingDiv = document.getElementById('tingDisplay');
        if (!tingDiv) return;
        
        // 檢查玩家是否聽牌（13 張或 3n+1 張時）
        const hand = this.state.players[0];
        if (hand.length % 3 !== 1) {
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
    
    endGame(message) {
        this.showMessage(message);
        this.isPlayerTurn = false;
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        this.renderer.render();
    }
}

// ==================== 啟動遊戲 ====================
window.addEventListener('DOMContentLoaded', () => {
    window.game = new MahjongGame();
});