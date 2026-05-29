/* ============================================================
   GAMES.JS — Snake · Memory Pokémon · Tic-Tac-Toe
   ============================================================ */

/* ── Tab switching ── */
document.querySelectorAll('.game-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.game-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.game-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
  });
});


/* ================================================================
   SNAKE
   ================================================================ */
(() => {
  const canvas  = document.getElementById('snake-canvas');
  const ctx     = canvas.getContext('2d');
  const overlay = document.getElementById('snake-overlay');
  const scoreEl = document.getElementById('snake-score');
  const levelEl = document.getElementById('snake-level');
  const startBtn= document.getElementById('snake-start-btn');
  const titleEl = document.getElementById('snake-overlay-title');
  const msgEl   = document.getElementById('snake-overlay-msg');

  const GRID  = 20;
  const COLS  = canvas.width  / GRID;
  const ROWS  = canvas.height / GRID;

  let snake, dir, nextDir, food, score, level, running, paused, loopId;

  function initGame() {
    snake   = [{x:10, y:10}, {x:9, y:10}, {x:8, y:10}];
    dir     = {x:1, y:0};
    nextDir = {x:1, y:0};
    score   = 0;
    level   = 1;
    paused  = false;
    scoreEl.textContent = 0;
    levelEl.textContent = 1;
    placeFood();
  }

  function placeFood() {
    let pos;
    do {
      pos = { x: Math.floor(Math.random()*COLS), y: Math.floor(Math.random()*ROWS) };
    } while (snake.some(s => s.x === pos.x && s.y === pos.y));
    food = pos;
  }

  function speed() { return Math.max(60, 220 - (level-1)*18); }

  function gameLoop() {
    if (!running || paused) return;
    dir = { ...nextDir };
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    // wall collision
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) { endGame(); return; }
    // self collision
    if (snake.some(s => s.x === head.x && s.y === head.y)) { endGame(); return; }

    snake.unshift(head);

    if (head.x === food.x && head.y === food.y) {
      score += 10 * level;
      scoreEl.textContent = score;
      level = 1 + Math.floor(score / 100);
      levelEl.textContent = level;
      placeFood();
    } else {
      snake.pop();
    }

    draw();
    loopId = setTimeout(gameLoop, speed());
  }

  function draw() {
    // background
    ctx.fillStyle = '#161b22';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // grid dots
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
      ctx.fillRect(x*GRID + GRID/2 - 1, y*GRID + GRID/2 - 1, 2, 2);
    }

    // food
    ctx.font = `${GRID-2}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🍎', food.x*GRID + GRID/2, food.y*GRID + GRID/2);

    // snake body
    snake.forEach((seg, i) => {
      const ratio = 1 - i / snake.length;
      ctx.fillStyle = i === 0
        ? '#3fb950'
        : `hsl(135,60%,${20 + ratio*25}%)`;
      ctx.beginPath();
      ctx.roundRect(seg.x*GRID + 1, seg.y*GRID + 1, GRID-2, GRID-2, 5);
      ctx.fill();
    });

    // head eyes
    const h = snake[0];
    ctx.fillStyle = '#fff';
    const ex = h.x*GRID + GRID/2 + dir.y*3;
    const ey = h.y*GRID + GRID/2 + dir.x*3;
    ctx.beginPath(); ctx.arc(ex - dir.y*4, ey - dir.x*4, 2.5, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex + dir.y*4, ey + dir.x*4, 2.5, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(ex - dir.y*4 + dir.x, ey - dir.x*4 + dir.y, 1.2, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex + dir.y*4 + dir.x, ey + dir.x*4 + dir.y, 1.2, 0, Math.PI*2); ctx.fill();
  }

  function startGame() {
    overlay.style.display = 'none';
    initGame();
    draw();
    running = true;
    loopId  = setTimeout(gameLoop, speed());
  }

  function endGame() {
    running = false;
    clearTimeout(loopId);
    titleEl.textContent  = '💀 Game Over';
    msgEl.textContent    = `Punteggio: ${score}`;
    startBtn.textContent = '▶ Rigioca';
    overlay.style.display = 'flex';
  }

  function togglePause() {
    if (!running) return;
    paused = !paused;
    if (!paused) loopId = setTimeout(gameLoop, speed());
    titleEl.textContent = paused ? '⏸ Pausa' : '';
    overlay.style.display = paused ? 'flex' : 'none';
    if (paused) {
      startBtn.textContent = '▶ Continua';
      msgEl.textContent    = 'Premi P per continuare';
    }
  }

  // keyboard
  const DIRS = {
    ArrowUp:{x:0,y:-1}, w:{x:0,y:-1},
    ArrowDown:{x:0,y:1}, s:{x:0,y:1},
    ArrowLeft:{x:-1,y:0}, a:{x:-1,y:0},
    ArrowRight:{x:1,y:0}, d:{x:1,y:0}
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'p' || e.key === 'P') { togglePause(); return; }
    const newDir = DIRS[e.key] || DIRS[e.key.toLowerCase()];
    if (!newDir) return;
    if (running && !paused) {
      // prevent reversing
      if (newDir.x === -dir.x && newDir.y === -dir.y) return;
      nextDir = newDir;
      e.preventDefault();
    }
  });

  // d-pad buttons
  document.querySelectorAll('.dpad-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const map = { UP:{x:0,y:-1}, DOWN:{x:0,y:1}, LEFT:{x:-1,y:0}, RIGHT:{x:1,y:0} };
      const nd  = map[btn.dataset.dir];
      if (!nd || !running || paused) return;
      if (nd.x === -dir.x && nd.y === -dir.y) return;
      nextDir = nd;
    });
  });

  // touch swipe
  let tx = 0, ty = 0;
  canvas.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, {passive:true});
  canvas.addEventListener('touchend',   e => {
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    if (Math.abs(dx) > Math.abs(dy)) nextDir = dx > 0 ? {x:1,y:0} : {x:-1,y:0};
    else                             nextDir = dy > 0 ? {x:0,y:1} : {x:0,y:-1};
  }, {passive:true});

  startBtn.addEventListener('click', startGame);

  // initial draw
  ctx.fillStyle = '#161b22';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
})();


/* ================================================================
   MEMORY — Pokémon card matching
   ================================================================ */
(() => {
  const grid      = document.getElementById('memory-grid');
  const movesEl   = document.getElementById('mem-moves');
  const pairsEl   = document.getElementById('mem-pairs');
  const timeEl    = document.getElementById('mem-time');
  const winMsg    = document.getElementById('mem-win-msg');
  const restartBtn= document.getElementById('mem-restart');

  const SPRITE = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
  const TOTAL_PAIRS = 8;

  // Pick 8 random Pokémon IDs from first 251
  function pickIds() {
    const pool = Array.from({length:251}, (_,i) => i+1);
    for (let i = pool.length-1; i > 0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, TOTAL_PAIRS);
  }

  let cards = [], flipped = [], matched = 0, moves = 0;
  let locked = false, timerInterval, seconds = 0, started = false;

  function formatTime(s) { return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; }

  function startTimer() {
    if (started) return;
    started = true;
    timerInterval = setInterval(() => { seconds++; timeEl.textContent = formatTime(seconds); }, 1000);
  }

  function stopTimer() { clearInterval(timerInterval); }

  function buildGrid() {
    stopTimer();
    grid.innerHTML = '';
    winMsg.style.display = 'none';
    cards = []; flipped = []; matched = 0; moves = 0; seconds = 0; started = false; locked = false;
    movesEl.textContent = '0';
    pairsEl.textContent = `0/${TOTAL_PAIRS}`;
    timeEl.textContent  = '0:00';

    const ids = pickIds();
    const pairs = [...ids, ...ids];
    // shuffle
    for (let i = pairs.length-1; i > 0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }

    pairs.forEach((id, idx) => {
      const card = document.createElement('div');
      card.className = 'mem-card';
      card.dataset.id  = id;
      card.dataset.idx = idx;
      card.innerHTML = `
        <div class="mem-card-inner">
          <div class="mem-face mem-front">⚡</div>
          <div class="mem-face mem-back">
            <img src="${SPRITE(id)}" alt="${id}" loading="lazy">
          </div>
        </div>`;
      card.addEventListener('click', () => flipCard(card, id, idx));
      grid.appendChild(card);
      cards.push(card);
    });
  }

  function flipCard(card, id, idx) {
    if (locked || card.classList.contains('flipped') || card.classList.contains('matched')) return;
    startTimer();
    card.classList.add('flipped');
    flipped.push({card, id, idx});

    if (flipped.length === 2) {
      moves++;
      movesEl.textContent = moves;
      locked = true;

      if (flipped[0].id === flipped[1].id) {
        flipped[0].card.classList.add('matched');
        flipped[1].card.classList.add('matched');
        matched++;
        pairsEl.textContent = `${matched}/${TOTAL_PAIRS}`;
        flipped = [];
        locked  = false;
        if (matched === TOTAL_PAIRS) {
          stopTimer();
          winMsg.style.display = 'block';
          winMsg.innerHTML = `🎉 Hai vinto! ${moves} mosse in ${formatTime(seconds)}`;
        }
      } else {
        setTimeout(() => {
          flipped[0].card.classList.remove('flipped');
          flipped[1].card.classList.remove('flipped');
          flipped = [];
          locked  = false;
        }, 900);
      }
    }
  }

  restartBtn.addEventListener('click', buildGrid);
  buildGrid();
})();


/* ================================================================
   TIC-TAC-TOE with minimax AI
   ================================================================ */
(() => {
  const boardEl    = document.getElementById('ttt-board');
  const statusEl   = document.getElementById('ttt-status');
  const resetBtn   = document.getElementById('ttt-reset');
  const modeBtn    = document.getElementById('ttt-mode-btn');
  const xScoreEl   = document.getElementById('ttt-x-score');
  const dScoreEl   = document.getElementById('ttt-d-score');
  const oScoreEl   = document.getElementById('ttt-o-score');
  const cells      = boardEl.querySelectorAll('.ttt-cell');

  let board, current, gameOver, vsAI;
  let scores = {
    X: parseInt(localStorage.getItem('tttWins')  || '0'),
    D: parseInt(localStorage.getItem('tttDraws') || '0'),
    O: parseInt(localStorage.getItem('tttLossO') || '0')
  };

  vsAI = true;
  modeBtn.textContent = '👥 2 Giocatori';

  const WINS = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

  function updateScoreDisplay() {
    xScoreEl.textContent = scores.X;
    dScoreEl.textContent = scores.D;
    oScoreEl.textContent = scores.O;
  }
  updateScoreDisplay();

  function initGame() {
    board    = Array(9).fill(null);
    current  = 'X';
    gameOver = false;
    cells.forEach(c => {
      c.textContent = '';
      c.className   = 'ttt-cell';
    });
    statusEl.textContent = vsAI ? 'Il tuo turno (X)' : 'Turno di X';
  }

  function checkWin(b, player) {
    return WINS.find(combo => combo.every(i => b[i] === player)) || null;
  }

  function isDraw(b) { return b.every(c => c !== null); }

  function applyMove(idx, player) {
    board[idx] = player;
    cells[idx].textContent = player;
    cells[idx].classList.add(player.toLowerCase(), 'taken');
  }

  function endGame(winner, combo) {
    gameOver = true;
    if (winner) {
      combo.forEach(i => cells[i].classList.add('win-cell'));
      if (winner === 'X') {
        statusEl.textContent = vsAI ? '🎉 Hai vinto!' : '🎉 Ha vinto X!';
        scores.X++;
        localStorage.setItem('tttWins', scores.X);
      } else {
        statusEl.textContent = vsAI ? '🤖 CPU ha vinto!' : '🎉 Ha vinto O!';
        scores.O++;
        localStorage.setItem('tttLossO', scores.O);
      }
    } else {
      statusEl.textContent = '🤝 Pareggio!';
      scores.D++;
      localStorage.setItem('tttDraws', scores.D);
    }
    updateScoreDisplay();
  }

  // Minimax
  function minimax(b, isMax, depth, alpha, beta) {
    const wX = checkWin(b, 'X');
    const wO = checkWin(b, 'O');
    if (wO) return  10 - depth;
    if (wX) return -10 + depth;
    if (isDraw(b)) return 0;

    if (isMax) {
      let best = -Infinity;
      for (let i = 0; i < 9; i++) {
        if (b[i]) continue;
        b[i] = 'O';
        best = Math.max(best, minimax(b, false, depth+1, alpha, beta));
        b[i] = null;
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (let i = 0; i < 9; i++) {
        if (b[i]) continue;
        b[i] = 'X';
        best = Math.min(best, minimax(b, true, depth+1, alpha, beta));
        b[i] = null;
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  function bestMove() {
    let best = -Infinity, idx = -1;
    for (let i = 0; i < 9; i++) {
      if (board[i]) continue;
      board[i] = 'O';
      const v = minimax(board, false, 0, -Infinity, Infinity);
      board[i] = null;
      if (v > best) { best = v; idx = i; }
    }
    return idx;
  }

  function handleClick(idx) {
    if (gameOver || board[idx]) return;
    if (vsAI && current === 'O') return;

    applyMove(idx, current);

    const combo = checkWin(board, current);
    if (combo)       { endGame(current, combo); return; }
    if (isDraw(board)){ endGame(null, []); return; }

    current = current === 'X' ? 'O' : 'X';

    if (vsAI && current === 'O') {
      statusEl.textContent = '🤖 CPU sta pensando…';
      setTimeout(() => {
        const ai = bestMove();
        if (ai === -1) return;
        applyMove(ai, 'O');
        const c2 = checkWin(board, 'O');
        if (c2)          { endGame('O', c2); return; }
        if (isDraw(board)){ endGame(null, []); return; }
        current = 'X';
        statusEl.textContent = 'Il tuo turno (X)';
      }, 350);
    } else {
      statusEl.textContent = `Turno di ${current}`;
    }
  }

  cells.forEach((cell, i) => cell.addEventListener('click', () => handleClick(i)));

  resetBtn.addEventListener('click', initGame);

  modeBtn.addEventListener('click', () => {
    vsAI = !vsAI;
    modeBtn.textContent = vsAI ? '👥 2 Giocatori' : '🤖 VS CPU';
    initGame();
  });

  initGame();
})();
