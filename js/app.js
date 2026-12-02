const SIZE = 4;
const BEST_KEY = '2048-best';

const boardTiles = document.getElementById('board-tiles');
const boardGrid  = document.getElementById('board-grid');
const scoreEl    = document.getElementById('score');
const bestEl     = document.getElementById('best-score');
const restartBtn = document.getElementById('restart-button');

let nextTileId = 1;
const tileEls = new Map();

const state = {
    grid: emptyGrid(),
    score: 0,
    best: readBest(),
    gameOver: false,
    won: false,
    history: [],
};


function buildBackgroundGrid() {
    boardGrid.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < SIZE * SIZE; i++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        frag.appendChild(cell);
    }
    boardGrid.appendChild(frag);
}

function emptyGrid() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
}

function readBest() {
    const n = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? n : 0;
}

function saveBest() {
    localStorage.setItem(BEST_KEY, String(state.best));
}


function createTile(row, col, value) {
    return { id: nextTileId++, row, col, value };
}

function emptyCells() {
    const cells = [];
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            if (!state.grid[r][c]) cells.push({ r, c });
        }
    }
    return cells;
}

function spawnRandomTile() {
    const empty = emptyCells();
    if (!empty.length) return null;

    const { r, c } = empty[Math.floor(Math.random() * empty.length)];
    const value = Math.random() < 0.9 ? 2 : 4;
    const tile = createTile(r, c, value);
    state.grid[r][c] = tile;
    return tile;
}


function createTileEl(tile) {
    const el = document.createElement('div');
    el.className = 'tile tile--spawn';
    el.textContent = tile.value;
    el.dataset.value = tile.value;
    el.dataset.id = String(tile.id);
    el.style.setProperty('--x', tile.col);
    el.style.setProperty('--y', tile.row);
    el.addEventListener('animationend', () => el.classList.remove('tile--spawn'), { once: true });
    return el;
}

function placeTileEl(el, tile) {
    el.style.setProperty('--x', tile.col);
    el.style.setProperty('--y', tile.row);
}

function render() {
    const seen = new Set();

    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            const tile = state.grid[r][c];
            if (!tile) continue;
            seen.add(tile.id);

            let el = tileEls.get(tile.id);
            if (!el) {
                el = createTileEl(tile);
                tileEls.set(tile.id, el);
                boardTiles.appendChild(el);
            } else {
                if (el.dataset.value !== String(tile.value)) {
                    el.dataset.value = tile.value;
                    el.textContent = tile.value;
                }
                placeTileEl(el, tile);
            }
        }
    }

    for (const [id, el] of tileEls) {
        if (!seen.has(id)) {
            el.remove();
            tileEls.delete(id);
        }
    }

    updateScore();
}

function updateScore() {
    scoreEl.textContent = String(state.score);
    bestEl.textContent = String(state.best);
}


function startNewGame() {
    state.grid = emptyGrid();
    state.score = 0;
    state.gameOver = false;
    state.won = false;
    state.history = [];

    boardTiles.innerHTML = '';
    tileEls.clear();
    spawnRandomTile();
    spawnRandomTile();

    render();
}

buildBackgroundGrid();
startNewGame();

restartBtn.addEventListener('click', startNewGame);