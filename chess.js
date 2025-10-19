// chess.js
const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const timerEl = document.getElementById("timer");

let selected = null;
let turn = "white";
let board = [];
let whiteTime = 300; // seconds
let blackTime = 300;
let timerInterval = null;
let gameOver = false;

const initialBoard = [
  ["♜","♞","♝","♛","♚","♝","♞","♜"],
  ["♟","♟","♟","♟","♟","♟","♟","♟"],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["♙","♙","♙","♙","♙","♙","♙","♙"],
  ["♖","♘","♗","♕","♔","♗","♘","♖"]
];

function resetGame() {
  board = JSON.parse(JSON.stringify(initialBoard));
  selected = null;
  turn = "white";
  whiteTime = 300;
  blackTime = 300;
  gameOver = false;
  updateTimerDisplay();
  clearInterval(timerInterval);
  startTimer();
  drawBoard();
  updateStatus();
}

function drawBoard() {
  boardEl.innerHTML = "";
  for (let r=0; r<8; r++) {
    for (let c=0; c<8; c++) {
      const sq = document.createElement("div");
      sq.classList.add("square", (r+c)%2===0 ? "light" : "dark");
      sq.textContent = board[r][c];
      sq.dataset.row = r;
      sq.dataset.col = c;
      sq.addEventListener("click", onSquareClick);
      boardEl.appendChild(sq);
    }
  }
  // highlight selection if exists
  if (selected) {
    const idx = selected.r*8 + selected.c;
    if (boardEl.children[idx]) boardEl.children[idx].classList.add("selected");
  }
}

function updateStatus(text) {
  if (text) {
    statusEl.textContent = text;
  } else {
    statusEl.textContent = gameOver ? "Game over" : `${turn === "white" ? "White" : "Black"}'s turn`;
  }
}

function isWhite(piece) { return "♙♖♘♗♕♔".includes(piece); }
function isBlack(piece) { return "♟♜♞♝♛♚".includes(piece); }
function sameColor(a,b) {
  if (!a || !b) return false;
  return (isWhite(a) && isWhite(b)) || (isBlack(a) && isBlack(b));
}

function onSquareClick(e) {
  if (gameOver) return;
  const r = +e.target.dataset.row;
  const c = +e.target.dataset.col;
  const piece = board[r][c];

  if (!selected) {
    if (piece && ((turn==="white" && isWhite(piece)) || (turn==="black" && isBlack(piece)))) {
      selected = {r, c};
      drawBoard();
    }
  } else {
    const from = selected;
    const to = {r, c};
    if (from.r === to.r && from.c === to.c) {
      selected = null;
      drawBoard();
      return;
    }
    const legal = generateAllLegalMoves(turn).some(m =>
      m.from.r===from.r && m.from.c===from.c && m.to.r===to.r && m.to.c===to.c
    );
    if (legal) {
      performMove(from, to);
    } else {
      // invalid move — just deselect
      // keep selection if clicking your own piece
      if (piece && ((turn==="white" && isWhite(piece)) || (turn==="black" && isBlack(piece)))) {
        selected = {r,c};
      } else {
        selected = null;
      }
    }
    drawBoard();
  }
}

function performMove(from, to) {
  // move and handle promotion
  const piece = board[from.r][from.c];
  board[to.r][to.c] = piece;
  board[from.r][from.c] = "";

  // pawn promotion (auto to queen)
  if (piece === "♙" && to.r === 0) board[to.r][to.c] = "♕";
  if (piece === "♟" && to.r === 7) board[to.r][to.c] = "♛";

  // switch turn
  turn = (turn === "white") ? "black" : "white";
  selected = null;

  // check for game end
  const opponent = (turn === "white") ? "black" : "white"; // after switch, opponent moved
  const myColor = turn;
  const oppColor = opponent;

  const legalAfter = generateAllLegalMoves(turn);
  if (inCheck(turn) && legalAfter.length === 0) {
    // the side who is about to move is in check and has no legal moves -> they are checkmated
    gameOver = true;
    updateStatus(`${oppColor === "white" ? "White" : "Black"} wins by checkmate!`);
    clearInterval(timerInterval);
    return;
  }
  if (!inCheck(turn) && legalAfter.length === 0) {
    gameOver = true;
    updateStatus("Stalemate — draw");
    clearInterval(timerInterval);
    return;
  }

  // if it's AI's turn (black), let AI play
  if (!gameOver && turn === "black") {
    setTimeout(() => { aiPlay(); }, 350);
  }
}

// ----------------- Move generation (legal moves considering check) -----------------

function copyBoard(b) {
  return b.map(row => row.slice());
}

function findKing(color) {
  const target = (color === "white") ? "♔" : "♚";
  for (let r=0;r<8;r++) for (let c=0;c<8;c++) if (board[r][c] === target) return {r,c};
  return null;
}

// check if square (r,c) is attacked by color attackerColor
function squareAttacked(r,c,attackerColor, boardState) {
  // boardState optional, else use current board
  const b = boardState || board;

  // knight attacks
  const knightOffsets = [[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]];
  for (const [dr,dc] of knightOffsets) {
    const rr = r+dr, cc = c+dc;
    if (rr>=0 && rr<8 && cc>=0 && cc<8) {
      const p = b[rr][cc];
      if (attackerColor==="white" && p==="♘") return true;
      if (attackerColor==="black" && p==="♞") return true;
    }
  }

  // pawn attacks
  if (attackerColor==="white") {
    // white pawns attack diagonally up (r-1, c±1)
    const dr = -1;
    for (const dc of [-1,1]) {
      const rr = r+dr, cc = c+dc;
      if (rr>=0 && rr<8 && cc>=0 && cc<8) {
        if (b[rr][cc] === "♙") return true;
      }
    }
  } else {
    const dr = 1;
    for (const dc of [-1,1]) {
      const rr = r+dr, cc = c+dc;
      if (rr>=0 && rr<8 && cc>=0 && cc<8) {
        if (b[rr][cc] === "♟") return true;
      }
    }
  }

  // sliding pieces: rook/queen (orthogonal), bishop/queen (diagonal)
  const directions = [
    {dr:1,dc:0, attackersBlack:['♜','♛'], attackersWhite:['♖','♕']},
    {dr:-1,dc:0, attackersBlack:['♜','♛'], attackersWhite:['♖','♕']},
    {dr:0,dc:1, attackersBlack:['♜','♛'], attackersWhite:['♖','♕']},
    {dr:0,dc:-1, attackersBlack:['♜','♛'], attackersWhite:['♖','♕']},
    {dr:1,dc:1, attackersBlack:['♝','♛'], attackersWhite:['♗','♕']},
    {dr:1,dc:-1, attackersBlack:['♝','♛'], attackersWhite:['♗','♕']},
    {dr:-1,dc:1, attackersBlack:['♝','♛'], attackersWhite:['♗','♕']},
    {dr:-1,dc:-1, attackersBlack:['♝','♛'], attackersWhite:['♗','♕']}
  ];

  for (const d of directions) {
    let rr = r + d.dr, cc = c + d.dc;
    while (rr>=0 && rr<8 && cc>=0 && cc<8) {
      const p = b[rr][cc];
      if (p !== "") {
        if (attackerColor === "white") {
          if (d.attackersWhite.includes(p)) return true;
        } else {
          if (d.attackersBlack.includes(p)) return true;
        }
        break; // blocked
      }
      rr += d.dr;
      cc += d.dc;
    }
  }

  // king adjacent
  for (let dr=-1; dr<=1; dr++) for (let dc=-1; dc<=1; dc++) {
    if (dr===0 && dc===0) continue;
    const rr = r+dr, cc = c+dc;
    if (rr>=0 && rr<8 && cc>=0 && cc<8) {
      const p = b[rr][cc];
      if (attackerColor==="white" && p==="♔") return true;
      if (attackerColor==="black" && p==="♚") return true;
    }
  }

  return false;
}

function inCheck(color) {
  // find king position
  const king = (color === "white") ? "♔" : "♚";
  let pos = null;
  for (let r=0;r<8;r++) for (let c=0;c<8;c++) if (board[r][c] === king) pos = {r,c};
  if (!pos) return false; // shouldn't happen normally
  const attacker = (color==="white") ? "black" : "white";
  return squareAttacked(pos.r, pos.c, attacker);
}

// base move legality without considering check (piece-specific + basic board checks)
function basicIsLegal(from, to, bState) {
  const b = bState || board;
  const piece = b[from.r][from.c];
  if (!piece) return false;
  const target = b[to.r][to.c];
  if (target && ((isWhite(piece) && isWhite(target)) || (isBlack(piece) && isBlack(target)))) return false;

  const dr = to.r - from.r;
  const dc = to.c - from.c;
  const absR = Math.abs(dr), absC = Math.abs(dc);
  const dir = isWhite(piece) ? -1 : 1;

  // PAWN
  if (piece === "♙" || piece === "♟") {
    // forward
    if (dc === 0) {
      if (target !== "") return false;
      if (dr === dir) return true;
      // first double move
      if (isWhite(piece) && from.r === 6 && dr === -2 && b[5][from.c] === "" ) return true;
      if (isBlack(piece) && from.r === 1 && dr === 2 && b[2][from.c] === "" ) return true;
      return false;
    } else if (absC === 1 && dr === dir) {
      if (target !== "" && ((isWhite(piece) && isBlack(target)) || (isBlack(piece) && isWhite(target)))) return true;
      // en-passant not implemented
      return false;
    }
    return false;
  }

  // ROOK
  if (piece === "♖" || piece === "♜") {
    if (dr !== 0 && dc !== 0) return false;
    return pathClearGeneric(from, to, b);
  }

  // BISHOP
  if (piece === "♗" || piece === "♝") {
    if (absR !== absC) return false;
    return pathClearGeneric(from, to, b);
  }

  // QUEEN
  if (piece === "♕" || piece === "♛") {
    if (dr === 0 || dc === 0 || absR === absC) return pathClearGeneric(from, to, b);
    return false;
  }

  // KNIGHT
  if (piece === "♘" || piece === "♞") {
    return (absR === 2 && absC === 1) || (absR === 1 && absC === 2);
  }

  // KING
  if (piece === "♔" || piece === "♚") {
    return absR <= 1 && absC <= 1;
    // castling not implemented
  }

  return false;
}

function pathClearGeneric(from, to, bState) {
  const b = bState || board;
  const stepR = Math.sign(to.r - from.r);
  const stepC = Math.sign(to.c - from.c);
  let r = from.r + stepR;
  let c = from.c + stepC;
  while (r !== to.r || c !== to.c) {
    if (b[r][c] !== "") return false;
    r += stepR;
    c += stepC;
  }
  return true;
}

// generate all legal moves for 'color' that do not leave own king in check
function generateAllLegalMoves(color) {
  const moves = [];
  for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
    const p = board[r][c];
    if (!p) continue;
    if (color === "white" && !isWhite(p)) continue;
    if (color === "black" && !isBlack(p)) continue;
    for (let tr=0; tr<8; tr++) for (let tc=0; tc<8; tc++) {
      if (r===tr && c===tc) continue;
      if (!basicIsLegal({r,c}, {r:tr,c:tc})) continue;
      // simulate move on copied board and check king safety
      const bCopy = copyBoard(board);
      bCopy[tr][tc] = bCopy[r][c];
      bCopy[r][c] = "";
      // promotion simulation
      if (bCopy[tr][tc] === "♙" && tr === 0) bCopy[tr][tc] = "♕";
      if (bCopy[tr][tc] === "♟" && tr === 7) bCopy[tr][tc] = "♛";

      // check if own king is in check after move
      const kingPos = findKingPosInBoard(color, bCopy);
      if (!kingPos) continue;
      const attacked = squareAttacked(kingPos.r, kingPos.c, (color==="white"?"black":"white"), bCopy);
      if (!attacked) moves.push({from:{r,c}, to:{r:tr,c:tc}});
    }
  }
  return moves;
}

function findKingPosInBoard(color, bState) {
  const target = (color === "white") ? "♔" : "♚";
  for (let r=0;r<8;r++) for (let c=0;c<8;c++) if (bState[r][c] === target) return {r,c};
  return null;
}

// ----------------- AI -----------------
function aiPlay() {
  if (gameOver) return;
  const moves = generateAllLegalMoves("black");
  if (moves.length === 0) {
    // if no legal moves, handled elsewhere
    return;
  }

  // prefer captures (simple heuristic)
  const captureMoves = moves.filter(m => {
    return board[m.to.r][m.to.c] !== "";
  });
  let chosen;
  if (captureMoves.length > 0) chosen = captureMoves[Math.floor(Math.random() * captureMoves.length)];
  else chosen = moves[Math.floor(Math.random() * moves.length)];

  performMove(chosen.from, chosen.to);
  drawBoard();
  updateStatus();

  // after AI move, check for mate/stalemate/time handled in performMove
}

// ----------------- TIMER -----------------
function startTimer() {
  timerInterval = setInterval(() => {
    if (gameOver) {
      clearInterval(timerInterval);
      return;
    }
    if (turn === "white") {
      whiteTime--;
      if (whiteTime <= 0) {
        gameOver = true;
        updateStatus("Black wins on time!");
        clearInterval(timerInterval);
        return;
      }
    } else {
      blackTime--;
      if (blackTime <= 0) {
        gameOver = true;
        updateStatus("White wins on time!");
        clearInterval(timerInterval);
        return;
      }
    }
    updateTimerDisplay();
  }, 1000);
}

function updateTimerDisplay() {
  timerEl.textContent = `White: ${formatTime(whiteTime)} | Black: ${formatTime(blackTime)}`;
}

function formatTime(t) {
  if (t < 0) t = 0;
  const m = Math.floor(t / 60).toString().padStart(2,"0");
  const s = (t % 60).toString().padStart(2,"0");
  return `${m}:${s}`;
}

// ----------------- Init -----------------
resetGame();

