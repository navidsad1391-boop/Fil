// Full Chess AI + Persian Piece Movement Guide
import { Chess } from 'chess.js';

export const PIECE_GUIDE_FA = {
  p: {
    name: 'سرباز دو شمشیره (پیاده) ⚔️',
    rule: 'رو به جلو ۱ خانه می‌رود (حرکت اول می‌تواند ۲ خانه برود)، اما دشمن را ۱ خانه «ضربدری» با شمشیرهایش نابود می‌کند! در آخر صفحه وزیر می‌شود.',
  },
  r: {
    name: 'رخ غول‌پیکر (قلعه) 🏰',
    rule: 'فقط صاف (افقی چپ/راست یا عمودی جلو/عقب) به هر تعداد خانه که مسیر باز باشد حمله می‌کند.',
  },
  n: {
    name: 'شوالیه سوارکار (اسب) 🐴',
    rule: 'به شکل حرف انگلیسی L می‌پرد (۲ خانه یک طرف و ۱ خانه عمود بر آن) و تنها جنگجویی است که از بالای سر بقیه مهره‌ها می‌پرد!',
  },
  b: {
    name: 'فیل جنگجو 🧙‍♂️',
    rule: 'فقط به صورت کج (ضربدری / قطری) روی خانه‌های هم‌رنگ خودش به هر تعداد که راه باز باشد حرکت می‌کند.',
  },
  q: {
    name: 'وزیر (ملکه مرگبار) 👑',
    rule: 'قوی‌ترین و بی‌رحم‌ترین جنگجوی میدان! هم صاف و هم ضربدری به هر تعداد خانه می‌تازد و دشمن را تکهتکه می‌کند.',
  },
  k: {
    name: 'شاه (فرمانده ارتش) ⚜️',
    rule: 'مهم‌ترین مهره! در هر نوبت ۱ خانه به هر سو می‌رود. اگر تهدید شود «کیش» و اگر راه فراری نباشد «کیش و مات» شده و شمشیرش را به زمین می‌اندازد!',
  },
};

const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

const PST_PAWN = [
  [0,  0,  0,  0,  0,  0,  0,  0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5,  5, 10, 25, 25, 10,  5,  5],
  [0,  0,  0, 20, 20,  0,  0,  0],
  [5, -5,-10,  0,  0,-10, -5,  5],
  [5, 10, 10,-20,-20, 10, 10,  5],
  [0,  0,  0,  0,  0,  0,  0,  0]
];

const PST_CENTER = [
  [-30,-20,-20,-20,-20,-20,-20,-30],
  [-20,  0,  0,  5,  5,  0,  0,-20],
  [-20,  5, 15, 20, 20, 15,  5,-20],
  [-20, 10, 20, 28, 28, 20, 10,-20],
  [-20, 10, 20, 28, 28, 20, 10,-20],
  [-20,  5, 15, 20, 20, 15,  5,-20],
  [-20,  0,  5,  5,  5,  5,  0,-20],
  [-30,-20,-20,-20,-20,-20,-20,-30]
];

function evaluateBoard(chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw()) return 0;

  const board = chess.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      let val = PIECE_VALUES[sq.type] || 0;
      const tableRow = sq.color === 'w' ? r : 7 - r;
      if (sq.type === 'p') val += PST_PAWN[tableRow][c];
      else if (sq.type !== 'k') val += PST_CENTER[tableRow][c];

      score += sq.color === 'w' ? val : -val;
    }
  }
  return score;
}

function minimax(chess, depth, alpha, beta, isMaximizing, deadline) {
  if (depth === 0 || chess.isGameOver()) {
    return evaluateBoard(chess);
  }
  if (Date.now() > deadline) {
    // Never let the search block the UI forever!
    throw new Error('SEARCH_TIMEOUT');
  }

  const moves = chess.moves({ verbose: true });
  moves.sort((a, b) => (b.captured ? 10 : 0) - (a.captured ? 10 : 0));

  if (isMaximizing) {
    let best = -Infinity;
    for (const m of moves) {
      chess.move(m);
      best = Math.max(best, minimax(chess, depth - 1, alpha, beta, false, deadline));
      chess.undo();
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      chess.move(m);
      best = Math.min(best, minimax(chess, depth - 1, alpha, beta, true, deadline));
      chess.undo();
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

function captureMove(moves) {
  const captures = moves.filter((m) => m.captured);
  if (captures.length > 0) {
    return captures[Math.floor(Math.random() * captures.length)];
  }
  return moves[Math.floor(Math.random() * moves.length)];
}

export function chooseAIMove(fen, difficulty = 'easy') {
  // Safety first: a broken FEN or an ancient branch of the AI must NEVER freeze the game.
  let chess;
  try {
    chess = new Chess(fen);
  } catch (err) {
    console.error('AI: FEN rejected', err);
    return null;
  }
  let moves;
  try {
    moves = chess.moves({ verbose: true });
  } catch (err) {
    console.error('AI: moves failed', err);
    return null;
  }
  if (moves.length === 0) return null;

  // Easy mode loves dramatic captures so the player gets lots of fun sword battles, while staying beatable!
  if (difficulty === 'easy') {
    const captures = moves.filter((m) => m.captured);
    if (captures.length > 0 && Math.random() < 0.72) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  // Time-boxed search: hard mode runs a small (not blocking) search so the UI never freezes!
  const budget = difficulty === 'hard' ? 950 : 650;
  const deadline = Date.now() + budget;
  const depth = difficulty === 'hard' ? 3 : 2;
  const isWhite = chess.turn() === 'w';
  let bestMove = moves[0];
  let bestVal = isWhite ? -Infinity : Infinity;

  try {
    moves.sort((a, b) => (b.captured ? 10 : 0) - (a.captured ? 10 : 0));
    for (const m of moves) {
      if (Date.now() > deadline) throw new Error('SEARCH_TIMEOUT');
      chess.move(m);
      const val = minimax(chess, depth - 1, -Infinity, Infinity, !isWhite, deadline);
      chess.undo();

      if (isWhite ? val > bestVal : val < bestVal) {
        bestVal = val;
        bestMove = m;
      }
    }
  } catch (err) {
    // Search ran out of time → fall back to a dramatic capture, never freeze!
    console.warn('AI search timed out, using capture fallback:', err.message);
    return captureMove(moves);
  }
  return bestMove;
}
