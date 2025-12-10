// Client-side Snake with a simple password lock (client-side).
// NOTE: This is intentionally client-only per your request. The password is visible in the JS bundle
// so only use this for casual "friends only" protection, not real security.

// ---- CONFIG - change as you like ----
const PASSWORD = "friends-only"; // <-- change the password here
const PASSWORD_HINT = "Ask a friend for the code.";
const CELL_COUNT = 18;     // grid dimension (square)
const TICK_MS = 110;       // game speed (ms per tick)
const START_LENGTH = 4;

// ---- DOM ----
const lockScreen = document.getElementById("lockScreen");
const pwForm = document.getElementById("pwForm");
const pwInput = document.getElementById("pwInput");
const pwFeedback = document.getElementById("pwFeedback");
const pwHint = document.getElementById("pwHint");
const appMain = document.getElementById("app");

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d", { alpha: true });
const scoreEl = document.getElementById("score");
const btnRestart = document.getElementById("btnRestart");
const btnPause = document.getElementById("btnPause");
const msgEl = document.getElementById("msg");

pwHint.textContent = PASSWORD_HINT;

// ---- Password handling (client-side) ----
pwForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const val = pwInput.value || "";
  if (val === PASSWORD) {
    unlockAndStart();
  } else {
    pwFeedback.textContent = "Wrong password.";
    pwInput.value = "";
    pwInput.focus();
    lockScreen.animate([{ transform: "translateY(0)" }, { transform: "translateY(-6px)" }, { transform: "translateY(0)" }], { duration: 220 });
  }
});

pwInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    pwForm.dispatchEvent(new Event("submit", { cancelable: true }));
  }
});

// keep focus on the password field while lockscreen visible
if (pwInput) pwInput.focus();

// ---- Game state ----
let gridSize = CELL_COUNT;
let cellPx = 16; // will be computed
let widthCells = gridSize;
let heightCells = gridSize;

let snake = [];
let dir = { x: 1, y: 0 }; // initial move right
let pendingDir = null;
let food = null;
let tickTimer = null;
let score = 0;
let running = false;
let paused = false;
let startedOnce = false; // start on first input

// ---- Canvas resizing ----
function resizeCanvas() {
  // fill container while keeping square grid
  const rect = canvas.parentElement.getBoundingClientRect();
  const size = Math.min(rect.width - 28, window.innerHeight * 0.65);
  canvas.width = canvas.height = Math.max(240, Math.floor(size));
  // cell size
  cellPx = Math.floor(canvas.width / gridSize);
  // adjust canvas to exact multiple for crisp rendering
  canvas.width = cellPx * gridSize;
  canvas.height = cellPx * gridSize;
  draw(); // redraw after resize
}
window.addEventListener("resize", throttle(resizeCanvas, 120));

// ---- Game logic ----
function resetGame() {
  snake = [];
  const midX = Math.floor(widthCells / 2);
  const midY = Math.floor(heightCells / 2);
  for (let i = 0; i < START_LENGTH; i++) {
    snake.push({ x: midX - i, y: midY });
  }
  dir = { x: 1, y: 0 };
  pendingDir = null;
  score = 0;
  spawnFood();
  updateScore();
  running = true;
  paused = false;
  startedOnce = false;
  msgEl.textContent = "Swipe to start (mobile) or use WASD / Arrows";
}

function spawnFood() {
  while (true) {
    const pos = {
      x: Math.floor(Math.random() * widthCells),
      y: Math.floor(Math.random() * heightCells),
    };
    if (!snake.some(s => s.x === pos.x && s.y === pos.y)) {
      food = pos;
      return;
    }
  }
}

function step() {
  if (!running || paused) return;
  if (pendingDir) {
    // apply pending direction if not opposite
    if ((pendingDir.x !== -dir.x || pendingDir.y !== -dir.y) ) {
      dir = pendingDir;
    }
    pendingDir = null;
  }
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

  // wrap around edges
  head.x = (head.x + widthCells) % widthCells;
  head.y = (head.y + heightCells) % heightCells;

  // collision with self?
  if (snake.some(s => s.x === head.x && s.y === head.y)) {
    gameOver();
    return;
  }

  snake.unshift(head);

  // eat food?
  if (food && head.x === food.x && head.y === food.y) {
    score += 1;
    updateScore();
    spawnFood();
  } else {
    snake.pop();
  }
  draw();
}

function gameOver() {
  running = false;
  clearInterval(tickTimer);
  msgEl.textContent = "Game Over — press Restart";
  // small flash
  canvas.animate([{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], { duration: 360 });
}

function updateScore() {
  scoreEl.textContent = "Score: " + score;
}

// ---- Drawing ----
function draw() {
  // background (white)
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // subtle grid background
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // draw food
  if (food) {
    drawCell(food.x, food.y, "#ff8fb2", true);
    // white highlight
    drawCellInset(food.x, food.y, "rgba(255,255,255,0.35)");
  }

  // draw snake
  for (let i = snake.length - 1; i >= 0; i--) {
    const s = snake[i];
    const isHead = i === 0;
    drawCell(s.x, s.y, isHead ? "#e34f87" : "#ffb0c9", !isHead);
  }
}

// helper: draw rounded cell
function drawCell(x, y, color, rounded = false) {
  const px = x * cellPx;
  const py = y * cellPx;
  const gap = Math.max(1, Math.round(cellPx * 0.08));
  const size = cellPx - gap * 2;
  const r = Math.max(4, Math.round(cellPx * 0.18));
  ctx.fillStyle = color;
  roundRect(ctx, px + gap, py + gap, size, size, r, true, false);
  if (rounded) {
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(ctx, px + gap + 1, py + gap + 1, size - 2, size - 2, r, true, false);
  }
}

function drawCellInset(x, y, color) {
  const px = x * cellPx;
  const py = y * cellPx;
  const gap = Math.max(1, Math.round(cellPx * 0.12));
  const size = cellPx - gap * 2;
  ctx.fillStyle = color;
  roundRect(ctx, px + gap, py + gap, size, size, Math.round(cellPx * 0.12), true, false);
}

// rounded rect helper
function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  if (typeof r === "number") r = { tl: r, tr: r, br: r, bl: r };
  ctx.beginPath();
  ctx.moveTo(x + r.tl, y);
  ctx.lineTo(x + w - r.tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r.tr);
  ctx.lineTo(x + w, y + h - r.br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
  ctx.lineTo(x + r.bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r.bl);
  ctx.lineTo(x, y + r.tl);
  ctx.quadraticCurveTo(x, y, x + r.tl, y);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

// ---- Input: keyboard ----
window.addEventListener("keydown", (e) => {
  const key = e.key;
  let newDir = null;
  if (key === "ArrowUp" || key === "w" || key === "W") newDir = { x: 0, y: -1 };
  if (key === "ArrowDown" || key === "s" || key === "S") newDir = { x: 0, y: 1 };
  if (key === "ArrowLeft" || key === "a" || key === "A") newDir = { x: -1, y: 0 };
  if (key === "ArrowRight" || key === "d" || key === "D") newDir = { x: 1, y: 0 };

  if (newDir) {
    // start the game on first input
    if (!startedOnce) {
      startedOnce = true;
      msgEl.textContent = "";
    }
    // queue direction (prevent immediate 180-turn)
    if (newDir.x !== -dir.x || newDir.y !== -dir.y) {
      pendingDir = newDir;
    }
  }

  if (key === " " || key === "Spacebar") {
    // toggle pause
    togglePause();
  }
});

// ---- Input: touch swipe for mobile ----
let touchStart = null;
canvas.addEventListener("touchstart", (e) => {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });

canvas.addEventListener("touchmove", (e) => {
  // prevent scrolling while swiping
  if (touchStart) e.preventDefault();
}, { passive: false });

canvas.addEventListener("touchend", (e) => {
  if (!touchStart) return;
  const t = (e.changedTouches && e.changedTouches[0]) || {};
  const dx = (t.clientX || 0) - touchStart.x;
  const dy = (t.clientY || 0) - touchStart.y;
  touchStart = null;
  if (Math.hypot(dx, dy) < 18) return; // slight tap
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  let newDir = null;
  if (absX > absY) {
    newDir = dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 };
  } else {
    newDir = dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 };
  }
  if (!startedOnce) {
    startedOnce = true;
    msgEl.textContent = "";
  }
  if (newDir && (newDir.x !== -dir.x || newDir.y !== -dir.y)) pendingDir = newDir;
}, { passive: true });

// ---- Controls ----
btnRestart.addEventListener("click", () => {
  resetGame();
  startTicker();
});
btnPause.addEventListener("click", () => {
  togglePause();
});

function togglePause() {
  if (!running) return;
  paused = !paused;
  btnPause.textContent = paused ? "Resume" : "Pause";
  msgEl.textContent = paused ? "Paused" : "";
}

// ---- Ticker ----
function startTicker() {
  clearInterval(tickTimer);
  tickTimer = setInterval(step, TICK_MS);
}

// ---- Unlock and start ----
function unlockAndStart() {
  // hide lockscreen (white overlay) so the game is visible
  lockScreen.style.display = "none";
  appMain.removeAttribute("aria-hidden");
  // setup canvas and game
  resizeCanvas();
  resetGame();
  startTicker();
  draw();
}

// ---- Utilities ----
function throttle(fn, wait) {
  let last = 0;
  return function(...args) {
    const now = Date.now();
    if (now - last >= wait) {
      last = now;
      fn.apply(this, args);
    }
  };
}

// init sizing (but keep locked until password accepted)
resizeCanvas();
draw();