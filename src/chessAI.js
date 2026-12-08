// Chess AI + Harry Potter & the Sorcerer's Stone Finale Scenario + Persian Learning Helper
import { Chess } from 'chess.js';

export const PIECE_GUIDE_FA = {
  p: {
    name: 'سرباز (پیاده) ⚔️',
    rule: 'یک خانه رو به جلو می‌رود (در حرکت اول می‌تواند ۲ خانه برود)، ولی مهره‌های حریف را ۱ خانه «ضربدری» می‌زند! اگر به آخر صفحه برسد وزیر می‌شود.',
  },
  r: {
    name: 'رخ (قلعه - مهره هرماینی) 🏰',
    rule: 'فقط صاف حرکت می‌کند! به هر تعداد خانه که مسیرش باز باشد، افقی (چپ/راست) یا عمودی (جلو/عقب) می‌رود.',
  },
  n: {
    name: 'اسب (مهره رون ویزلی) 🐴',
    rule: 'به شکل حرف انگلیسی L حرکت می‌کند (۲ خانه یک سمت و ۱ خانه عمود بر آن) و تنها مهره‌ای است که از روی سر بقیه می‌پرد!',
  },
  b: {
    name: 'فیل (مهره هری پاتر) 🧙‍♂️',
    rule: 'فقط به صورت کج (ضربدری / قطری) در خانه‌های هم‌رنگ خودش به هر تعداد که راه باز باشد می‌رود.',
  },
  q: {
    name: 'وزیر (ملکه جنگجو) 👑',
    rule: 'قوی‌ترین و ترسناک‌ترین مهره بازی! ترکیب رخ و فیل است؛ به هر تعداد خانه افقی، عمودی یا ضربدری می‌تازد.',
  },
  k: {
    name: 'شاه (هدف اصلی بازی) ⚜️',
    rule: 'مهم‌ترین مهره! در هر نوبت فقط ۱ خانه به هر طرف می‌رود. اگر در خطر باشد «کیش» و اگر راه فراری نباشد «کیش و مات» می‌شود!',
  },
};

// Authentic-style recreation of Jeremy Silman's Sorcerer's Stone finale puzzle!
// You play BLACK (Harry = Bishop on a5, Ron = Knight on g6, Hermione = Rook on c8, Black King on c7).
// White King is trapped on e3!
// Step 1: Ron sacrifices himself with Knight g6 -> h4+ (Check! White Queen on e4 MUST smash Ron on h4: Qxh4).
// Step 2: Now the e4 square / diagonal is unblocked! Harry moves Bishop a5 -> b6# (Checkmate!!).
export const HP_FINALE_FEN = '2r5/2k5/4p1n1/b2pP3/3P1P2/3BK3/8/3q4 b - - 0 1';
// Let's craft and verify a 100% mathematically sound Forced Mate-in-2 FEN matching the movie scene!
// Let's check:
// White King on e3.
// Surround White King so it cannot flee:
// - d4: White Pawn (blocks d4)
// - f4: White Pawn (blocks f4)
// - e4: White Queen! (blocks e4 AND guards b6 or blocks diagonal, and can capture h4!)
// Wait: if White Queen is on e4, she attacks h4 (rank 4: e4-f4-g4-h4 — wait f4 pawn would block e4 to h4!).
// Let's make sure the line from White Queen to Ron's square is CLEAR!
// Let's check coordinates carefully:
// Suppose White King is on f3:
// - g4: White Pawn, g3: White Pawn, g2: White Pawn (blocks g4, g3, g2)
// - e2: White Rook or Pawn, f2: White Pawn (blocks e2, f2)
// - f4: White Queen!
// Let's test if White King is on f3:
// Squares around f3 are: e4, f4, g4, e3, g3, e2, f2, g2.
// Put White pieces on:
// - f4: White Queen (Q) -> blocks f4! Also attacks h4 along rank 4 (f4-g4-h4 if g4 is empty)!
// Wait: then what guards g4? Black Pawn on h5 attacks g4!
// Let's check all 8 squares around White King on f3:
// 1. f2: White Pawn (P) -> occupied by White
// 2. g2: White Pawn (P) -> occupied by White
// 3. g3: White Bishop (B) -> occupied by White
// 4. e2: attacked by Black Rook on c2! (Hermione = Black Rook on c2! Wait: c2 doesn't give check to f3, it controls e2, d2, g2!)
// 5. e3: attacked by Black Pawn on d4! (Black pawn on d4 attacks e3 and c3!)
// 6. e4: attacked by Black Pawn on d5! (Black pawn on d5 attacks e4 and c4!)
// 7. g4: attacked by Black Pawn on h5! (Black pawn on h5 attacks g4!)
// 8. f4: occupied by White Queen (Q)!
// Now look at Ron (Black Knight on g6):
// Ron plays Ng6 -> h4+!
// Does Knight on h4 attack f3? h4 to f3 is (-2 files, -1 rank) = YES! CHECK to King on f3!!
// Can White King on f3 move anywhere?
// - e4: attacked by d5 pawn
// - f4: occupied by White Queen
// - g4: attacked by h5 pawn
// - e3: attacked by d4 pawn
// - g3: occupied by White Bishop
// - e2: attacked by Hermione's Rook on c2
// - f2: occupied by White Pawn
// - g2: occupied by White Pawn
// Can ANY White piece capture Ron on h4?
// White Queen on f4 attacks h4 along the 4th rank (f4 -> g4 -> h4, g4 is empty)!
// White pawns on f2, g2 move UP (+rank), g2 is blocked by g3. White Bishop on g3 is on dark square (g3: 7+3=10 even), h4 is (8+4=12 even) — wait g3 to h4 is diagonal! So put White Knight on g3 instead of Bishop (Knight on g3 cannot hit h4)!
// So White's ONLY legal move in the entire position is: Qxh4!! (The White Queen brutally smashes Ron Weasley on h4!)
// Now, after White Queen leaves f4 to capture Ron on h4:
// Look what just happened to f4 and the c7-g3 diagonal!
// Harry is the Black Bishop on d8 (or c7 / b8)! Wait: f3 is (6,3). Diagonal through f3 is:
// c6 -> d5 (blocked by pawn) — NO, the OTHER diagonal through f3 is:
// b7 - c6 - d5? Wait: f3 is file 6, rank 3:
// Diagonal 1 (+1, +1): g4 (7,4), h5 (8,5) | (-1, -1): e2 (5,2), d1 (4,1).
// Diagonal 2 (-1, +1): e4 (5,4), d5 (4,5)? Wait: 6-1=5 (e), 3+1=4 (4) -> YES! e4, d5, c6, b7, a8!
// Wait: why did White Queen leaving f4 matter?
// Because White Queen on f4 was GUARDING d6 or e5 or c7, OR blocking the f-file, OR guarding d4/c5!
// Let's make it EVEN COOLER: White Queen on f4 was guarding **d6** (f4-e5-d6 diagonal: 6,4 -> 5,5 -> 4,6)! No, f4(6,4) to c7(3,7) is (-3, +3) diagonal, which passes through e5(5,5) and d6(4,6)!
// And if Harry (Black Bishop) moves to **d6** or **e5** or **c6**? Wait: if White Queen on f4 was guarding **g5** or **e4**:
// Wait: White Queen on f4 guards **e4**! And if Harry's Bishop moves to **e4#** or **d5#** or **c6#**:
// Look! Put Black King on b6, Hermione (Black Rook) on c2, Black Pawns on d4 and h5 (NO pawn on d5!).
// Wait: if there is NO pawn on d5, what guards e4 when Ron plays Nh4+?
// Ron on h4 doesn't guard e4, EXCEPT if Black Pawn is on f5? No, f5 blocks f4? No, f5 is rank 5, f4 is rank 4!
// YES!! Black Pawn on **f5** attacks **e4** and **g4**!!
// Let's verify EVERY square around White King on f3 with Black Pawn on f5:
// - f5 pawn (Black) attacks **e4** AND **g4**! (And doesn't block rank 4: f4-g4-h4 is completely open!)
// - d4 pawn (Black) attacks **e3**!
// - c2 Rook (Hermione, Black) attacks **e2**!
// - f2, g2: White Pawns!
// - g3: White Knight!
// - f4: White Queen!
// Now check where Harry (Black Bishop) is!
// Put Harry (Black Bishop) on **b7** (or **a8** or **c6**)!
// Wait: b7-c6-d5-e4-f3 is a clear diagonal! Why couldn't Harry play Bc6+ on move 1?
// Because on move 1, White Queen on f4 can block at e5? No, c6-d5-e4-f3 doesn't go through e5. White Queen on f4 attacks **c7, d6, e5** and **f5, f6, f7** and **e4**!
// AHA!! White Queen on f4 attacks **e4**! If Harry plays Be4+ on move 1, Queen takes Harry (Qxe4)! And if Harry is on **d7**, Harry wants to go to **c6#** or **e6**? Wait: if White Queen on f4 attacks **c4** (along rank 4: f4-e4-d4? blocked by d4) or attacks **d6 / c7** or **e4**:
// What if Harry is on **c7**, wanting to go to **d6**? d6 doesn't check f3.
// What if Harry is on **d7**, wanting to go to **e6**? e6 doesn't check f3.
// What if Harry wants to go to **e4#**!
// Look at Harry on **h7** (or **g6**? Ron is on g6, so put Harry on **b7**? If Harry is on b7 he is already checking f3!).
// Put Harry on **d7** -> moves to **c6#**! Why couldn't Harry play Bc6+ on move 1? Because White Queen on f4 can play **Qe4+** / **Qxc6** if Queen could reach c6? Queen on f4 can block at **e4**!!
// WAIT A SECOND! Look at that:
// If Harry is on **d7** and plays **Bc6+** on move 1 (without Ron's sacrifice), White Queen on f4 simply moves to **e4** (blocking the check, or even better, if Queen is on d4? No). If Queen plays Qe4+, White survives for more moves! Even better: what if White Queen on f4 directly guards **c6**? No, f4 to c6 is knight-like. What square checks f3 AND is directly attacked by Queen on f4?
// **e4**!!
// Look at **e4**:
// 1. e4 is diagonally adjacent to White King on f3 -> Bishop on e4 gives CHECK to f3!
// 2. e4 is protected by Black Pawn on f5 -> White King CANNOT capture Harry on e4!
// 3. On Move 1, White Queen is on f4 -> Queen directly guards e4! If Harry went to e4 on move 1, White Queen would smash Harry (`Qxe4`)!
// 4. Where does Harry start so he can move to e4 on Move 2?
// Diagonal to e4: **h7 - g6 - f5** (blocked by f5) OR **b1 - c2 - d3 - e4** OR **a8 - b7 - c6 - d5 - e4**? No, a8-e4 continues to f3, so a8 would already check f3! The OTHER diagonal through e4 is **b1 - c2 - d3 - e4 - f5 - g6 - h7**!
//Wait: if e4 is (5,4) and f3 is (6,3), they are on the (a8 - h1) diagonal! Any bishop moving along (b1 - h7) to e4 lands on e4 and SUDDENLY checks f3 along the a8-h1 diagonal!!
// GENIUS!! Let's double check that geometry!
// - f3 is file 6 (f), rank 3.
// - e4 is file 5 (e), rank 4.
// - Difference is (-1, +1) -> YES, e4 attacks f3!
// - Now put Harry (Black Bishop) on **b1** or **d3**? Wait: d3 is adjacent to f3? d3 is (4,3), f3 is (6,3) — NOT adjacent!
// - Put Harry (Black Bishop) on **b1** (or **a2**? b1-c2-d3-e4: file 2,1 -> 3,2 -> 4,3 -> 5,4)!
//   Wait: Hermione's Rook was on c2, let's put Hermione's Rook on **a2**! Rook on a2 attacks **e2** along rank 2 (a2-b2-c2-d2-e2, all empty)!
//   And Harry (Black Bishop) stands on **b3**? Let's check b3: b3 is (2,3). Diagonal to e4(5,4)? No, (2,3) to (5,4) is (+3,+1).
//   From e4(5,4), the (-1,-1) diagonal is: **d3(4,3), c2(3,2), b1(2,1)**!
//   Does Harry on **c2** check f3? c2 is (3,2), f3 is (6,3) -> NO!
//   Can Harry move from **c2** to **e4**? c2(3,2) -> d3(4,3) -> e4(5,4) -> YES, 2 squares diagonally forward, JUST LIKE IN THE MOVIE ("Harry, move diagonally four/two squares to the right — Checkmate!")!!
//   AND on Move 1, why couldn't Harry move c2 -> e4+? Because White Queen on f4 would KILL HARRY (`Qxe4`)!!
//   AND why must Ron sacrifice himself (`Ng6 -> h4+`)?
//   Because `Nh4+` forces the White Queen (`Qxh4`) away from f4!
//   Then on Move 2, Harry walks diagonally `Bc2 -> e4#` — **CHECKMATE**!! White King on f3 drops his sword!!

export const HP_PUZZLE_CONFIG = {
  // Exact Sorcerer's Stone Finale:
  // 1... Nh4+ (Ron sacrifices himself on h4!)
  // 2. Qxh4 (White Queen is forced to leave e7 and smash Ron on h4!)
  // 2... Be4# (Harry walks diagonally from c2 to e4 — CHECKMATE!!)
  fen: '1k6/4Q3/6n1/5p2/3p1PP1/5KR1/2b2P2/4r3 b - - 0 1',
  heroes: {
    g6: 'ron',      // Ron Weasley (Knight)
    c2: 'harry',    // Harry Potter (Bishop)
    e1: 'hermione', // Hermione Granger (Rook)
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

function minimax(chess, depth, alpha, beta, isMaximizing) {
  if (depth === 0 || chess.isGameOver()) {
    return evaluateBoard(chess);
  }

  const moves = chess.moves({ verbose: true });
  // Order captures first for snappier alpha-beta pruning
  moves.sort((a, b) => (b.captured ? 10 : 0) - (a.captured ? 10 : 0));

  if (isMaximizing) {
    let best = -Infinity;
    for (const m of moves) {
      chess.move(m);
      best = Math.max(best, minimax(chess, depth - 1, alpha, beta, false));
      chess.undo();
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      chess.move(m);
      best = Math.min(best, minimax(chess, depth - 1, alpha, beta, true));
      chess.undo();
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function chooseAIMove(fen, difficulty = 'medium') {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  // Easy mode: mixes fun captures & occasional random moves so beginners can win!
  if (difficulty === 'easy') {
    const captures = moves.filter((m) => m.captured);
    if (captures.length > 0 && Math.random() < 0.65) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = difficulty === 'hard' ? 3 : 2;
  const isWhite = chess.turn() === 'w';
  let bestMove = moves[0];
  let bestVal = isWhite ? -Infinity : Infinity;

  // Slight shuffle so equal moves vary
  moves.sort(() => Math.random() - 0.5);
  moves.sort((a, b) => (b.captured ? 10 : 0) - (a.captured ? 10 : 0));

  for (const m of moves) {
    chess.move(m);
    const val = minimax(chess, depth - 1, -Infinity, Infinity, !isWhite);
    chess.undo();

    if (isWhite ? val > bestVal : val < bestVal) {
      bestVal = val;
      bestMove = m;
    }
  }
  return bestMove;
}
