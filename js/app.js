const SIZE = 4;
const BEST_KEY = '2048-best';
const SAVE_KEY = '2048-save';
const LEADERS_KEY = '2048-leaders';

const boardTiles = document.getElementById('board-tiles');
const boardGrid  = document.getElementById('board-grid');
const scoreEl    = document.getElementById('score');
const bestEl     = document.getElementById('best-score');
const restartBtn = document.getElementById('restart-button');
const undoBtn    = document.getElementById('undo-button');
const leadersBtn = document.getElementById('leaders-button');
const dpad       = document.getElementById('dpad');
const hint       = document.querySelector('.hint');
const gameBoard  = document.getElementById('game-board');

const gameoverModal = document.getElementById('gameover-modal');
const gameoverText  = document.getElementById('gameover-text');
const saveForm      = document.getElementById('save-form');
const playerName    = document.getElementById('player-name');
const gameoverRestart = document.getElementById('gameover-restart');

const leadersModal = document.getElementById('leaders-modal');
const leadersBody  = document.getElementById('leaders-body');
const leadersEmpty = document.getElementById('leaders-empty');
const leadersClose = document.getElementById('leaders-close');

let nextTileId = 1;
let previousState = null;
const tileEls = new Map();

const state = {
    grid: emptyGrid(),
    score: 0,
    best: readBest(),
    gameOver: false,
    won: false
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

function saveGame() {
    const data = {
        grid: state.grid,
        score: state.score,
        gameOver: state.gameOver
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

function loadGame() {
    const saved = localStorage.getItem(SAVE_KEY);
    if (!saved) return false;
    try {
        const data = JSON.parse(saved);
        state.grid = data.grid;
        state.score = data.score;
        state.gameOver = data.gameOver;
        let maxId = 0;
        for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) {
                if (state.grid[r][c]) {
                    maxId = Math.max(maxId, state.grid[r][c].id);
                }
            }
        }
        nextTileId = maxId + 1;
        return true;
    } catch (e) {
        return false;
    }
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

function spawnTilesAfterMove() {
    const count = Math.random() < 0.9 ? 1 : 2;
    for (let i = 0; i < count; i++) {
        spawnRandomTile();
    }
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
                    el.classList.add('tile--merged');
                    el.addEventListener('animationend', () => el.classList.remove('tile--merged'), { once: true });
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
    updateUndoBtn();
}

function updateScore() {
    scoreEl.textContent = String(state.score);
    bestEl.textContent = String(state.best);
}

function updateUndoBtn() {
    undoBtn.disabled = !previousState || state.gameOver;
}

function toggleControls(show) {
    if (dpad) dpad.style.display = show ? '' : 'none';
    if (hint) hint.style.display = show ? '' : 'none';
}

function startNewGame() {
    state.grid = emptyGrid();
    state.score = 0;
    state.gameOver = false;
    state.won = false;
    previousState = null;

    boardTiles.innerHTML = '';
    tileEls.clear();
    
    gameoverModal.hidden = true;
    leadersModal.hidden = true;
    
    saveForm.hidden = false;
    gameoverText.innerHTML = 'Your score: <strong>0</strong>. Enter your name to save the record.';
    saveForm.reset();

    toggleControls(true);

    spawnRandomTile();
    spawnRandomTile();
    render();
    saveGame();
}

function transpose(matrix) {
    return matrix[0].map((_, colIndex) => matrix.map(row => row[colIndex]));
}

function slideRowLeft(row) {
    let newRow = row.filter(tile => tile !== null);
    let scoreGained = 0;
    
    for (let i = 0; i < newRow.length - 1; i++) {
        if (newRow[i].value === newRow[i + 1].value) {
            newRow[i].value *= 2;
            scoreGained += newRow[i].value;
            newRow[i + 1] = null;
            i++;
        }
    }
    
    newRow = newRow.filter(tile => tile !== null);
    while (newRow.length < SIZE) {
        newRow.push(null);
    }
    return { newRow, scoreGained };
}

function updateTilePositions() {
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            if (state.grid[r][c]) {
                state.grid[r][c].row = r;
                state.grid[r][c].col = c;
            }
        }
    }
}

function checkGameOver() {
    if (emptyCells().length > 0) return false;
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            const val = state.grid[r][c].value;
            if (r < SIZE - 1 && state.grid[r + 1][c].value === val) return false;
            if (c < SIZE - 1 && state.grid[r][c + 1].value === val) return false;
        }
    }
    state.gameOver = true;
    showGameOverModal();
    return true;
}

function showGameOverModal() {
    gameoverText.innerHTML = `Your score: <strong>${state.score}</strong>. Enter your name to save the record.`;
    gameoverModal.hidden = false;
    saveForm.hidden = false;
    saveForm.reset();
    updateUndoBtn();
    toggleControls(false);
}

function move(direction) {
    if (state.gameOver) return;

    const snapshotGrid = state.grid.map(row => row.map(tile => tile ? { ...tile } : null));
    const snapshotScore = state.score;

    let moved = false;
    let scoreGained = 0;

    if (direction === 'right') {
        state.grid.forEach(row => row.reverse());
    } else if (direction === 'up') {
        state.grid = transpose(state.grid);
    } else if (direction === 'down') {
        state.grid = transpose(state.grid);
        state.grid.forEach(row => row.reverse());
    }

    for (let r = 0; r < SIZE; r++) {
        const row = state.grid[r];
        const result = slideRowLeft(row);
        for (let c = 0; c < SIZE; c++) {
            if (row[c] !== result.newRow[c]) moved = true;
        }
        state.grid[r] = result.newRow;
        scoreGained += result.scoreGained;
    }

    if (direction === 'right') {
        state.grid.forEach(row => row.reverse());
    } else if (direction === 'up') {
        state.grid = transpose(state.grid);
    } else if (direction === 'down') {
        state.grid.forEach(row => row.reverse());
        state.grid = transpose(state.grid);
    }

    if (moved) {
        previousState = { grid: snapshotGrid, score: snapshotScore };
        state.score += scoreGained;
        if (state.score > state.best) {
            state.best = state.score;
            saveBest();
        }
        updateTilePositions();
        spawnTilesAfterMove();
        render();
        saveGame();
        checkGameOver();
    }
}

function undoMove() {
    if (!previousState || state.gameOver) return;
    state.grid = previousState.grid;
    state.score = previousState.score;
    previousState = null;
    render();
    saveGame();
}

function getLeaders() {
    const data = localStorage.getItem(LEADERS_KEY);
    return data ? JSON.parse(data) : [];
}

function saveLeader(name) {
    const leaders = getLeaders();
    leaders.push({
        name: name,
        score: state.score,
        date: new Date().toLocaleDateString('en-US')
    });
    leaders.sort((a, b) => b.score - a.score);
    localStorage.setItem(LEADERS_KEY, JSON.stringify(leaders.slice(0, 10)));
}

function renderLeaders() {
    const leaders = getLeaders();
    leadersBody.innerHTML = '';
    
    if (leaders.length === 0) {
        leadersEmpty.hidden = false;
    } else {
        leadersEmpty.hidden = true;
        leaders.forEach(l => {
            const tr = document.createElement('tr');
            const tdName = document.createElement('td');
            const tdScore = document.createElement('td');
            const tdDate = document.createElement('td');
            
            tdName.textContent = l.name;
            tdScore.textContent = l.score;
            tdDate.textContent = l.date;
            
            tr.appendChild(tdName);
            tr.appendChild(tdScore);
            tr.appendChild(tdDate);
            leadersBody.appendChild(tr);
        });
    }
}

document.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'ArrowUp') move('up');
        if (e.key === 'ArrowDown') move('down');
        if (e.key === 'ArrowLeft') move('left');
        if (e.key === 'ArrowRight') move('right');
    }
});

dpad.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-move]');
    if (btn) move(btn.dataset.move);
});

let touchStartX = 0;
let touchStartY = 0;

gameBoard.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
}, { passive: true });

gameBoard.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].screenX - touchStartX;
    const dy = e.changedTouches[0].screenY - touchStartY;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    if (Math.max(absDx, absDy) > 30) {
        if (absDx > absDy) {
            move(dx > 0 ? 'right' : 'left');
        } else {
            move(dy > 0 ? 'down' : 'up');
        }
    }
}, { passive: true });

saveForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = playerName.value.trim() || 'Anonymous';
    saveLeader(name);
    saveForm.hidden = true;
    gameoverText.innerHTML = 'Your record is saved!';
});

restartBtn.addEventListener('click', startNewGame);
undoBtn.addEventListener('click', undoMove);
gameoverRestart.addEventListener('click', startNewGame);

leadersBtn.addEventListener('click', () => {
    renderLeaders();
    leadersModal.hidden = false;
    toggleControls(false);
});

leadersClose.addEventListener('click', () => {
    leadersModal.hidden = true;
    if (!state.gameOver) {
        toggleControls(true);
    }
});

buildBackgroundGrid();

if (!loadGame()) {
    startNewGame();
} else {
    render();
    if (state.gameOver) {
        showGameOverModal();
    } else {
        toggleControls(true);
        updateUndoBtn();
    }
}