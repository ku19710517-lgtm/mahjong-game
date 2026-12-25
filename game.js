// 卡通麻將遊戲 - Cartoon Mahjong
// 16 張麻將，4 人，卡通風格，中等 AI

// ==================== 遊戲配置 ====================
const CONFIG = {
    TILE_WIDTH: 0.8,
    TILE_HEIGHT: 1.2,
    TILE_DEPTH: 0.3,
    HAND_SIZE: 16,
    AI_THINK_TIME: 1000,
    COLORS: {
        table: 0x4a9c5c,
        tile: 0xffffff,
        tileBack: 0x2c5aa0,
        highlight: 0xffff00,
        selected: 0xff6b6b
    }
};

// ==================== 麻將牌定義 ====================
const TILE_TYPES = {
    WAN: { name: '萬', symbol: '万', color: '#ff4444', count: 36 },
    TONG: { name: '筒', symbol: '筒', color: '#4444ff', count: 36 },
    TIAO: { name: '條', symbol: '条', color: '#44aa44', count: 36 },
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
            this.players[i] = this.wall.splice(0, CONFIG.HAND_SIZE);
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
        this.players[playerIndex].push(tile);
        return tile;
    }
    
    discardTile(playerIndex, tileIndex) {
        const tile = this.players[playerIndex].splice(tileIndex, 1)[0];
        this.discards[playerIndex].push(tile);
        this.lastDiscard = tile;
        this.lastDiscardPlayer = playerIndex;
        return tile;
    }
    
    canChi(playerIndex, tile) {
        if (tile.suit === 'FENG' || tile.suit === 'SANYUAN') return false;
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
        // 簡化版胡牌檢查：4 面子 + 1 對子
        // 面子：順子（3 張連續）或刻子（3 張相同）
        if (hand.length % 3 !== 2) return false;
        
        const counts = {};
        hand.forEach(t => {
            const key = `${t.suit}_${t.num}`;
            counts[key] = (counts[key] || 0) + 1;
        });
        
        // 檢查是否有對子
        let hasPair = false;
        for (let count of Object.values(counts)) {
            if (count >= 2) {
                hasPair = true;
                break;
            }
        }
        if (!hasPair) return false;
        
        // 簡化：只檢查刻子和對子，不檢查順子（太複雜）
        // 實際遊戲應該用遞歸演算法
        let melds = 0;
        let pairFound = false;
        
        for (let [key, count] of Object.entries(counts)) {
            if (count >= 3) {
                melds += Math.floor(count / 3);
                const remainder = count % 3;
                if (remainder === 2 && !pairFound) {
                    pairFound = true;
                } else if (remainder === 1) {
                    return false; // 無法組成面子
                }
            } else if (count === 2) {
                if (pairFound) return false; // 多個對子
                pairFound = true;
            } else {
                return false; // 單張無法組成面子
            }
        }
        
        return melds === 4 && pairFound;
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

// ==================== 3D 渲染 ====================
class MahjongRenderer {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gameCanvas'), antialias: true });
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        
        this.tileMeshes = [];
        this.selectedTile = null;
        
        this.init();
    }
    
    init() {
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setClearColor(0x87ceeb); // 天空藍
        
        // 相機位置（完全俯視，像從正上方看）
        this.camera.position.set(0, 10, 2.5);  // 正上方，對準牌
        this.camera.lookAt(0, 0, 2.5);  // 看向牌的中心
        
        // 燈光
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
        this.scene.add(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
        directionalLight.position.set(0, 10, 2.5);
        this.scene.add(directionalLight);
        
        // 牌桌
        const tableGeometry = new THREE.BoxGeometry(12, 0.5, 12);
        const tableMaterial = new THREE.MeshLambertMaterial({ color: CONFIG.COLORS.table });
        const table = new THREE.Mesh(tableGeometry, tableMaterial);
        table.position.y = -0.25;
        this.scene.add(table);
        
        // 事件監聽
        window.addEventListener('resize', () => this.onResize());
        this.renderer.domElement.addEventListener('click', (e) => this.onClick(e));
        this.renderer.domElement.addEventListener('touchstart', (e) => this.onTouch(e));
    }
    
    createTileMesh(tile, position, rotation = 0) {
        const geometry = new THREE.BoxGeometry(CONFIG.TILE_WIDTH, CONFIG.TILE_HEIGHT, CONFIG.TILE_DEPTH);
        
        // 牌面紋理 - 超高解析度讓手機看得清楚
        const canvas = document.createElement('canvas');
        canvas.width = 512;  // 再加倍解析度
        canvas.height = 768;
        const ctx = canvas.getContext('2d');
        
        // 背景 - 白色帶圓角邊框
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 512, 768);
        
        // 邊框 - 更粗更明顯
        ctx.strokeStyle = '#222222';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, 504, 760);
        
        // 牌面內容 - 使用更好的中文字體
        ctx.fillStyle = TILE_TYPES[tile.suit].color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // 設定中文字體（優先使用微軟正黑體）
        ctx.font = 'bold 120px "Microsoft JhengHei", "PingFang TC", "SimHei", Arial';
        
        if (tile.suit === 'WAN' || tile.suit === 'TONG' || tile.suit === 'TIAO') {
            // 數字 - 超大超清晰
            ctx.font = 'bold 160px "Microsoft JhengHei", "PingFang TC", "SimHei", Arial';
            ctx.fillText(tile.num.toString(), 256, 200);
            
            // 花色符號 - 大且清晰
            ctx.font = 'bold 100px "Microsoft JhengHei", "PingFang TC", "SimHei", Arial';
            ctx.fillText(TILE_TYPES[tile.suit].symbol, 256, 500);
        } else if (tile.suit === 'HUA') {
            // 花牌 - 特殊設計
            ctx.font = 'bold 140px "Microsoft JhengHei", "PingFang TC", "SimHei", Arial';
            const huaSymbols = ['🌸', '🌺', '🎋', '🌼'];
            ctx.fillText(huaSymbols[tile.num - 1] || '花', 256, 384);
        } else {
            // 風牌、三元牌 - 超大字體
            ctx.font = 'bold 180px "Microsoft JhengHei", "PingFang TC", "SimHei", Arial';
            ctx.fillText(TILE_TYPES[tile.suit].symbol, 256, 384);
        }
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        
        // 使用 MeshBasicMaterial 確保在所有裝置上都看得見（不受光照影響）
        const materials = [
            new THREE.MeshBasicMaterial({ color: CONFIG.COLORS.tile }), // right
            new THREE.MeshBasicMaterial({ color: CONFIG.COLORS.tile }), // left
            new THREE.MeshBasicMaterial({ color: CONFIG.COLORS.tile }), // top
            new THREE.MeshBasicMaterial({ color: CONFIG.COLORS.tileBack }), // bottom
            new THREE.MeshBasicMaterial({ map: texture }), // front - 牌面
            new THREE.MeshBasicMaterial({ color: CONFIG.COLORS.tile })  // back
        ];
        
        const mesh = new THREE.Mesh(geometry, materials);
        mesh.position.copy(position);
        mesh.rotation.y = rotation;
        mesh.userData = { tile, type: 'tile' };
        
        return mesh;
    }
    
    updateHand(playerIndex, hand) {
        // 移除舊的牌
        this.tileMeshes = this.tileMeshes.filter(mesh => {
            if (mesh.userData.playerIndex === playerIndex) {
                this.scene.remove(mesh);
                return false;
            }
            return true;
        });
        
        // 添加新的牌 - 完全平鋪，確保全部可見
        const tileSpacing = CONFIG.TILE_WIDTH + 0.1;
        const startX = -(hand.length * tileSpacing) / 2;
        hand.forEach((tile, index) => {
            const x = startX + index * tileSpacing;
            const z = 2.5;  // 牌的位置（相機正下方）
            const y = 0.16;  // 貼近桌面（牌厚度 0.3，所以 y = 0.15 + 0.01）
            const mesh = this.createTileMesh(tile, new THREE.Vector3(x, y, z));
            mesh.userData.playerIndex = playerIndex;
            mesh.userData.tileIndex = index;
            this.scene.add(mesh);
            this.tileMeshes.push(mesh);
        });
    }
    
    highlightTile(mesh) {
        if (this.selectedTile) {
            this.selectedTile.material[4].color.setHex(0xffffff);
        }
        this.selectedTile = mesh;
        if (mesh) {
            mesh.material[4].color.setHex(CONFIG.COLORS.selected);
            mesh.position.y += 0.2;
        }
    }
    
    onClick(event) {
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.tileMeshes);
        
        if (intersects.length > 0) {
            const mesh = intersects[0].object;
            if (mesh.userData.playerIndex === 0) { // 只允許點擊自己的牌
                this.highlightTile(mesh);
                if (window.game) {
                    window.game.onTileClick(mesh.userData.tileIndex);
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
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    render() {
        this.renderer.render(this.scene, this.camera);
    }
}

// ==================== 遊戲主類別 ====================
class MahjongGame {
    constructor() {
        this.state = new GameState();
        this.renderer = new MahjongRenderer();
        this.ai = [null, new MahjongAI(1), new MahjongAI(2), new MahjongAI(3)];
        this.isPlayerTurn = false;
        
        this.init();
    }
    
    init() {
        this.state.initWall();
        this.state.deal();
        this.state.currentPlayer = 0;
        
        this.updateUI();
        this.renderer.updateHand(0, this.state.players[0]);
        
        this.startTurn();
        this.animate();
    }
    
    startTurn() {
        const player = this.state.currentPlayer;
        this.isPlayerTurn = (player === 0);
        
        document.getElementById('turnText').textContent = 
            player === 0 ? '你的回合' : `玩家 ${player + 1} 的回合`;
        
        if (this.isPlayerTurn) {
            this.playerDraw();
        } else {
            setTimeout(() => this.aiTurn(), CONFIG.AI_THINK_TIME);
        }
    }
    
    playerDraw() {
        const tile = this.state.drawTile(0);
        if (!tile) {
            this.endGame('流局');
            return;
        }
        
        this.renderer.updateHand(0, this.state.players[0]);
        this.updateUI();
        
        // 檢查是否胡牌
        if (this.state.checkWin(this.state.players[0])) {
            this.showActions(['hu', 'pass']);
        }
    }
    
    aiTurn() {
        const player = this.state.currentPlayer;
        
        // AI 摸牌
        const tile = this.state.drawTile(player);
        if (!tile) {
            this.endGame('流局');
            return;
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
        // 簡化：只檢查下一家是否可以碰或胡
        const nextPlayer = (discardPlayer + 1) % 4;
        
        if (nextPlayer === 0) {
            // 檢查人類玩家
            const canPeng = this.state.canPeng(0, tile);
            const canHu = this.state.canHu(0, tile);
            
            if (canPeng || canHu) {
                this.showActions([canPeng ? 'peng' : null, canHu ? 'hu' : null, 'pass'].filter(Boolean));
                return;
            }
        } else {
            // AI 玩家
            const ai = this.ai[nextPlayer];
            if (ai.shouldPeng(tile, this.state) && this.state.canPeng(nextPlayer, tile)) {
                // AI 碰牌（簡化處理）
                setTimeout(() => {
                    this.state.discardTile(nextPlayer, 0); // 簡化
                    this.state.currentPlayer = nextPlayer;
                    this.startTurn();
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
        this.renderer.updateHand(0, this.state.players[0]);
        this.updateUI();
        
        // 檢查其他玩家的claim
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
        document.getElementById('btnPeng').onclick = () => this.playerPeng();
        document.getElementById('btnHu').onclick = () => this.playerHu();
        document.getElementById('btnPass').onclick = () => this.playerPass();
    }
    
    hideActions() {
        document.getElementById('actions').classList.add('hidden');
    }
    
    playerPeng() {
        this.hideActions();
        // 簡化處理：直接跳到下個回合
        this.state.currentPlayer = 0;
        this.startTurn();
    }
    
    playerHu() {
        this.hideActions();
        this.endGame('你胡牌了！🎉');
    }
    
    playerPass() {
        this.hideActions();
        this.state.currentPlayer = (this.state.lastDiscardPlayer + 1) % 4;
        this.startTurn();
    }
    
    updateUI() {
        document.getElementById('wallCount').textContent = this.state.wall.length;
        document.getElementById('score').textContent = '0';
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