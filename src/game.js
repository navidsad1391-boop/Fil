import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Chess } from 'chess.js';
import { createWarriorPiece, getPieceMaterials } from './pieces3d.js';
import { PIECE_GUIDE_FA, HP_PUZZLE_CONFIG, chooseAIMove } from './chessAI.js';
import { soundFX } from './audio.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function squareToWorld(sq) {
  const file = FILES.indexOf(sq[0]);
  const rank = parseInt(sq[1], 10) - 1;
  // file a..h => x -3.5 .. +3.5
  // rank 1..8 => z +3.5 .. -3.5
  return new THREE.Vector3(file - 3.5, 0, 3.5 - rank);
}

class WizardsChessGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.chess = new Chess();

    this.mode = 'ai'; // 'ai' | 'pvp' | 'hp'
    this.difficulty = 'easy'; // 'easy' | 'medium' | 'hard'
    this.playerColor = 'w';
    this.busy = false;
    this.selectedSquare = null;
    this.legalTargets = [];
    this.pendingPromotion = null;
    this.heroMap = {}; // square -> 'ron' | 'harry' | 'hermione'

    this.pieceMeshes = new Map(); // square -> THREE.Group
    this.tileMeshes = new Map();  // square -> THREE.Mesh
    this.highlightMeshes = [];
    this.debrisList = [];
    this.sparkList = [];
    this.torches = [];
    this.shakeIntensity = 0;

    this.initThree();
    this.buildDungeonHall();
    this.buildBoard();
    this.bindEvents();
    this.startNewGame('ai');
    this.animate();
  }

  initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090b12);
    this.scene.fog = new THREE.FogExp2(0x090b12, 0.032);

    this.camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    this.camera.position.set(0, 8.2, 9.2);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0, 0.4, 0);
    this.controls.minDistance = 5.2;
    this.controls.maxDistance = 17.5;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.08;

    // Cold moonlight + dungeon ambient
    const hemi = new THREE.HemisphereLight(0x6889b8, 0x231a14, 0.75);
    this.scene.add(hemi);

    const moonDir = new THREE.DirectionalLight(0xaac8ff, 1.35);
    moonDir.position.set(6, 14, 7);
    moonDir.castShadow = true;
    moonDir.shadow.mapSize.set(2048, 2048);
    moonDir.shadow.camera.near = 1;
    moonDir.shadow.camera.far = 35;
    const d = 7.5;
    moonDir.shadow.camera.left = -d;
    moonDir.shadow.camera.right = d;
    moonDir.shadow.camera.top = d;
    moonDir.shadow.camera.bottom = -d;
    this.scene.add(moonDir);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.clock = new THREE.Clock();
  }

  buildDungeonHall() {
    // Underground Hogwarts Chamber stone floor
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x161922,
      roughness: 0.88,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.45;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // 4 Giant Gothic Pillars with Flaming Braziers around the giant chessboard!
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x222631,
      roughness: 0.85,
      metalness: 0.15,
    });
    const brazierMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c1e,
      roughness: 0.5,
      metalness: 0.7,
    });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8c24 });

    const corners = [
      [-6.4, -6.4],
      [6.4, -6.4],
      [-6.4, 6.4],
      [6.4, 6.4],
    ];

    corners.forEach(([px, pz], idx) => {
      const group = new THREE.Group();
      group.position.set(px, -0.45, pz);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 9, 8), pillarMat);
      col.position.y = 4.5;
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);

      // Brazier arm facing center
      const dirX = -Math.sign(px) * 0.85;
      const dirZ = -Math.sign(pz) * 0.85;

      const bowl = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.35, 8), brazierMat);
      bowl.rotation.x = Math.PI;
      bowl.position.set(dirX, 2.8, dirZ);
      group.add(bowl);

      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 1), flameMat.clone());
      flame.position.set(dirX, 3.12, dirZ);
      group.add(flame);

      const torchLight = new THREE.PointLight(0xff7b22, 5.5, 18, 1.7);
      torchLight.position.set(dirX, 3.35, dirZ);
      group.add(torchLight);

      this.torches.push({ flame, light: torchLight, phase: idx * 1.7 });
      this.scene.add(group);
    });
  }

  buildBoard() {
    this.boardGroup = new THREE.Group();
    this.scene.add(this.boardGroup);

    // Massive carved stone border frame
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e222b,
      roughness: 0.72,
      metalness: 0.25,
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.44, 9.2), frameMat);
    frame.position.y = -0.23;
    frame.receiveShadow = true;
    frame.castShadow = true;
    this.boardGroup.add(frame);

    const goldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(8.35, 0.46, 8.35),
      new THREE.MeshStandardMaterial({ color: 0x6e5529, roughness: 0.45, metalness: 0.65 })
    );
    goldTrim.position.y = -0.235;
    this.boardGroup.add(goldTrim);

    const lightTileMat = new THREE.MeshStandardMaterial({
      color: 0xbab3a4,
      roughness: 0.62,
      metalness: 0.08,
    });
    const darkTileMat = new THREE.MeshStandardMaterial({
      color: 0x2d323c,
      roughness: 0.58,
      metalness: 0.18,
    });

    const tileGeo = new THREE.BoxGeometry(0.98, 0.14, 0.98);

    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = `${FILES[f]}${r + 1}`;
        const isLight = (f + r) % 2 === 1;
        const tile = new THREE.Mesh(tileGeo, isLight ? lightTileMat.clone() : darkTileMat.clone());
        const pos = squareToWorld(sq);
        tile.position.set(pos.x, -0.07, pos.z);
        tile.receiveShadow = true;
        tile.userData = { square: sq, isLight };
        this.boardGroup.add(tile);
        this.tileMeshes.set(sq, tile);
      }
    }

    this.highlightGroup = new THREE.Group();
    this.scene.add(this.highlightGroup);
  }

  clearPiecesAndDebris(keepRubble = false) {
    for (const mesh of this.pieceMeshes.values()) {
      this.scene.remove(mesh);
    }
    this.pieceMeshes.clear();

    if (!keepRubble) {
      for (const d of this.debrisList) {
        this.scene.remove(d.mesh);
      }
      this.debrisList = [];
    }
  }

  syncBoardFromChess() {
    this.clearPiecesAndDebris(false);
    const board = this.chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c];
        if (!cell) continue;
        const sq = cell.square;
        const heroTag = this.heroMap[sq] || null;
        const mesh = createWarriorPiece(cell.type, cell.color, heroTag);
        const pos = squareToWorld(sq);
        mesh.position.copy(pos);
        mesh.userData.square = sq;
        this.scene.add(mesh);
        this.pieceMeshes.set(sq, mesh);
      }
    }
    this.updateCheckHighlight();
  }

  startNewGame(mode = this.mode) {
    this.mode = mode;
    this.busy = false;
    this.selectedSquare = null;
    this.legalTargets = [];
    this.clearHighlights();
    this.hideModal();

    // Update UI mode buttons
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    document.getElementById('difficulty-bar').style.display = mode === 'ai' ? 'flex' : 'none';

    const banner = document.getElementById('story-banner');

    if (mode === 'hp') {
      this.chess.load(HP_PUZZLE_CONFIG.fen);
      this.playerColor = 'b';
      this.heroMap = { ...HP_PUZZLE_CONFIG.heroes };
      // Swing camera to Black's side (behind Harry, Ron & Hermione!)
      this.animateCameraTo(new THREE.Vector3(0, 7.8, -9.2));
      banner.classList.remove('hidden');
      banner.innerHTML = `
        <strong>⚡ مرحله ویژه آخر فیلم اول هری پاتر!</strong>
        <span>تو نقش مهره‌های سیاه هستی: <b>رون ویزلی</b> سوار بر اسب نارنجی (خانه g6) و <b>هری پاتر</b> فیل آبی (خانه c2) است!</span>
        <span class="hint-gold">قدم اول: مثل فیلم، با اسبِ رون برو به خانه <b>h4</b> و فداکاری کن تا وزیر سفید مجبور شود رون را بزند و راه برای هری باز شود!</span>
      `;
    } else {
      this.chess.reset();
      this.playerColor = 'w';
      this.heroMap = {};
      this.animateCameraTo(new THREE.Vector3(0, 8.2, 9.2));
      banner.classList.add('hidden');
    }

    this.syncBoardFromChess();
    this.updateHUD();
    this.setGuideMessage(
      'روی هر مهره بزن تا ببینی اسمش چیه و چطوری راه می‌ره! خونه‌های سبز یعنی حرکت مجاز و خونه‌های قرمز یعنی حمله و نابود کردن دشمن! ⚔️'
    );
  }

  animateCameraTo(targetPos) {
    const start = this.camera.position.clone();
    const t0 = performance.now();
    const dur = 750;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      this.camera.position.lerpVectors(start, targetPos, ease);
      this.controls.update();
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  setGuideMessage(html) {
    const el = document.getElementById('piece-guide');
    if (el) el.innerHTML = html;
  }

  updateHUD() {
    const turn = this.chess.turn();
    const turnBadge = document.getElementById('turn-badge');
    if (this.chess.isCheckmate()) {
      const winner = turn === 'w' ? 'ارتش سیاه 🖤' : 'ارتش سفید 🤍';
      turnBadge.textContent = `🏆 کیش و مات! برنده: ${winner}`;
      turnBadge.className = 'turn-badge mate';
    } else if (this.chess.isDraw()) {
      turnBadge.textContent = '⚖️ بازی مساوی (پات)!';
      turnBadge.className = 'turn-badge';
    } else {
      const checkTxt = this.chess.inCheck() ? ' — ⚠️ کیش!' : '';
      turnBadge.textContent =
        (turn === 'w' ? '🤍 نوبت سفید' : '🖤 نوبت سیاه') + checkTxt;
      turnBadge.className = 'turn-badge ' + (this.chess.inCheck() ? 'check' : '');
    }
  }

  clearHighlights() {
    while (this.highlightGroup.children.length > 0) {
      this.highlightGroup.remove(this.highlightGroup.children[0]);
    }
  }

  updateCheckHighlight() {
    // Reset tile emissive first
    for (const [, tile] of this.tileMeshes) {
      tile.material.emissive.setHex(0x000000);
    }
    if (this.chess.inCheck()) {
      const turn = this.chess.turn();
      const board = this.chess.board();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = board[r][c];
          if (p && p.type === 'k' && p.color === turn) {
            const tile = this.tileMeshes.get(p.square);
            if (tile) tile.material.emissive.setHex(0x881111);
          }
        }
      }
    }
  }

  selectSquare(sq) {
    const piece = this.chess.get(sq);
    const turn = this.chess.turn();

    // In AI or HP mode, only allow moving own color on own turn
    if ((this.mode === 'ai' || this.mode === 'hp') && turn !== this.playerColor) return;

    if (!piece || piece.color !== turn) {
      // Even if clicking enemy piece, explain what piece it is for learning!
      if (piece) {
        const info = PIECE_GUIDE_FA[piece.type];
        this.setGuideMessage(
          `<b>مهره حریف — ${info.name}:</b> ${info.rule}`
        );
      }
      this.selectedSquare = null;
      this.legalTargets = [];
      this.clearHighlights();
      return;
    }

    soundFX.playSelect();
    this.selectedSquare = sq;
    this.legalTargets = this.chess.moves({ square: sq, verbose: true });
    this.clearHighlights();

    // Show educational Persian guide for this piece!
    const info = PIECE_GUIDE_FA[piece.type];
    let heroExtra = '';
    if (this.heroMap[sq] === 'ron') heroExtra = ' <span class="tag-ron">(رون ویزلی!)</span>';
    if (this.heroMap[sq] === 'harry') heroExtra = ' <span class="tag-harry">(هری پاتر!)</span>';
    if (this.heroMap[sq] === 'hermione') heroExtra = ' <span class="tag-ron">(هرماینی!)</span>';

    this.setGuideMessage(`<b>${info.name}${heroExtra}:</b> ${info.rule}`);

    // Selected glow ring
    const selPos = squareToWorld(sq);
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.46, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.set(selPos.x, 0.015, selPos.z);
    this.highlightGroup.add(selRing);

    // Legal move markers (Green circle for move, Red pulsing target for battle capture!)
    this.legalTargets.forEach((m) => {
      const p = squareToWorld(m.to);
      const isCapture = Boolean(m.captured);
      if (isCapture) {
        const atkRing = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.47, 24),
          new THREE.MeshBasicMaterial({
            color: 0xef4444,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.92,
          })
        );
        atkRing.rotation.x = -Math.PI / 2;
        atkRing.position.set(p.x, 0.02, p.z);
        this.highlightGroup.add(atkRing);
      } else {
        const dot = new THREE.Mesh(
          new THREE.CircleGeometry(0.19, 20),
          new THREE.MeshBasicMaterial({
            color: 0x22c55e,
            transparent: true,
            opacity: 0.85,
          })
        );
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(p.x, 0.02, p.z);
        this.highlightGroup.add(dot);
      }
    });
  }

  async tryPlayerMove(toSq) {
    const matching = this.legalTargets.filter((m) => m.to === toSq);
    if (matching.length === 0) return false;

    // Check HP puzzle special hint if player plays wrong move in HP Finale!
    if (this.mode === 'hp') {
      const fromSq = this.selectedSquare;
      const fenStart = this.chess.fen();
      if (fenStart === HP_PUZZLE_CONFIG.fen && !(fromSq === 'g6' && toSq === 'h4')) {
        if (fromSq === 'c2' && toSq === 'e4') {
          this.setGuideMessage(
            '⚠️ <b>صبر کن هری!</b> الان وزیر سفید خانه e4 را زیر نظر دارد و اگر هری جلو برود وزیر او را می‌کشد! اول مثل فیلم با <b>اسبِ رون (g6)</b> برو به <b>h4</b> و فداکاری کن!'
          );
        } else {
          this.setGuideMessage(
            '💡 <b>راهنمای صحنه فیلم:</b> اول باید با <b>اسبِ رون (خانه g6)</b> بپری به خانه <b>h4</b> و به شاه سفید کیش بدهی!'
          );
        }
        return true;
      }
    }

    // Check if pawn promotion
    if (matching.some((m) => m.promotion)) {
      this.showPromotionModal(this.selectedSquare, toSq);
      return true;
    }

    await this.executeMoveAnimated(matching[0]);
    return true;
  }

  showPromotionModal(from, to) {
    this.pendingPromotion = { from, to };
    document.getElementById('promo-modal').classList.remove('hidden');
  }

  // VIOLENT STONE SHATTER EXPLOSION when a warrior piece gets struck!
  spawnStoneExplosion(worldPos, victimColor) {
    const mats = getPieceMaterials();
    const stoneMat = victimColor === 'w' ? mats.wMain : mats.bMain;
    const accentMat = victimColor === 'w' ? mats.wAccent : mats.bAccent;

    // 34 Jagged flying stone chunks with gravity & floor bounce!
    for (let i = 0; i < 34; i++) {
      const sx = 0.08 + Math.random() * 0.17;
      const sy = 0.07 + Math.random() * 0.18;
      const sz = 0.08 + Math.random() * 0.16;
      const geo =
        i % 3 === 0
          ? new THREE.DodecahedronGeometry(sx * 0.75, 0)
          : new THREE.BoxGeometry(sx, sy, sz);
      const mat = i % 6 === 0 ? accentMat : stoneMat;
      const chunk = new THREE.Mesh(geo, mat);
      chunk.castShadow = true;
      chunk.receiveShadow = true;

      chunk.position.set(
        worldPos.x + (Math.random() - 0.5) * 0.35,
        0.25 + Math.random() * 0.95,
        worldPos.z + (Math.random() - 0.5) * 0.35
      );

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 4.4;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        2.2 + Math.random() * 4.5,
        Math.sin(angle) * speed
      );
      const rotVel = new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );

      this.scene.add(chunk);
      this.debrisList.push({
        mesh: chunk,
        vel,
        rotVel,
        age: 0,
        settled: false,
      });
    }

    // Fiery orange/blue battle sparks + dust shockwave!
    for (let i = 0; i < 24; i++) {
      const sparkMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff9f1c : 0xffe66d,
        transparent: true,
        opacity: 1,
      });
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), sparkMat);
      spark.position.set(worldPos.x, 0.7, worldPos.z);
      const a = Math.random() * Math.PI * 2;
      const sp = 2.5 + Math.random() * 5.5;
      this.scene.add(spark);
      this.sparkList.push({
        mesh: spark,
        vel: new THREE.Vector3(Math.cos(a) * sp, 1.5 + Math.random() * 4, Math.sin(a) * sp),
        life: 0.55 + Math.random() * 0.3,
        age: 0,
      });
    }

    // Keep rubble count bounded so game stays super smooth
    if (this.debrisList.length > 140) {
      const removeCount = this.debrisList.length - 140;
      for (let i = 0; i < removeCount; i++) {
        this.scene.remove(this.debrisList[i].mesh);
      }
      this.debrisList.splice(0, removeCount);
    }

    this.shakeIntensity = 0.28;
  }

  tweenPromise(durationMs, onUpdate) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - t0) / durationMs);
        onUpdate(t);
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  async executeMoveAnimated(moveObj) {
    this.busy = true;
    this.selectedSquare = null;
    this.legalTargets = [];
    this.clearHighlights();

    const result = this.chess.move(moveObj);
    if (!result) {
      this.busy = false;
      return;
    }

    // Track hero tag if hero moved
    if (this.heroMap[result.from]) {
      this.heroMap[result.to] = this.heroMap[result.from];
      delete this.heroMap[result.from];
    }

    const attacker = this.pieceMeshes.get(result.from);
    const startPos = squareToWorld(result.from);
    const endPos = squareToWorld(result.to);

    // Determine victim square (handle en-passant too!)
    let victimSq = result.to;
    if (result.flags.includes('e')) {
      const epRank = result.color === 'w' ? parseInt(result.to[1], 10) - 1 : parseInt(result.to[1], 10) + 1;
      victimSq = `${result.to[0]}${epRank}`;
    }
    const victim = result.captured ? this.pieceMeshes.get(victimSq) : null;

    if (attacker) {
      // Rotate statue toward target direction!
      const dx = endPos.x - startPos.x;
      const dz = endPos.z - startPos.z;
      const targetAngle = Math.atan2(dx, dz);
      attacker.userData.statue.rotation.y = targetAngle;

      if (victim) {
        // 1. March up right in front of the enemy statue!
        const dir = endPos.clone().sub(startPos).normalize();
        const strikeStandPos = endPos.clone().sub(dir.multiplyScalar(0.68));
        const isKnight = result.piece === 'n';

        soundFX.playStoneSlide();
        await this.tweenPromise(420, (t) => {
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          attacker.position.lerpVectors(startPos, strikeStandPos, ease);
          if (isKnight) attacker.position.y = Math.sin(t * Math.PI) * 0.9;
        });
        attacker.position.y = 0;

        // 2. Wind-up weapon overhead!
        const wp = attacker.userData.weaponPivot;
        const origRotX = wp ? wp.rotation.x : 0;
        await this.tweenPromise(220, (t) => {
          if (wp) wp.rotation.x = origRotX - t * 1.45;
          attacker.userData.bodyGroup.rotation.x = -t * 0.14;
        });

        // 3. VIOLENT SWORD / STAFF SLAM!!
        await this.tweenPromise(110, (t) => {
          if (wp) wp.rotation.x = origRotX - 1.45 + t * 2.55;
          attacker.userData.bodyGroup.rotation.x = -0.14 + t * 0.32;
        });

        // 4. BOOM! Victim shatters into 35 stone pieces across the board!
        soundFX.playShatter();
        this.spawnStoneExplosion(victim.position.clone(), victim.userData.color);
        this.scene.remove(victim);
        this.pieceMeshes.delete(victimSq);

        // 5. Recover pose & march triumphantly onto conquered square!
        await this.tweenPromise(280, (t) => {
          if (wp) wp.rotation.x = THREE.MathUtils.lerp(origRotX + 1.1, origRotX, t);
          attacker.userData.bodyGroup.rotation.x = THREE.MathUtils.lerp(0.18, 0, t);
          attacker.position.lerpVectors(strikeStandPos, endPos, t);
        });
      } else {
        // Normal stone slide (or Knight leap!)
        const isKnight = result.piece === 'n';
        soundFX.playStoneSlide();
        await this.tweenPromise(380, (t) => {
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          attacker.position.lerpVectors(startPos, endPos, ease);
          if (isKnight) {
            attacker.position.y = Math.sin(t * Math.PI) * 1.05;
          }
        });
        attacker.position.y = 0;

        // Handle Castling rook slide!
        if (result.flags.includes('k') || result.flags.includes('q')) {
          const rank = result.color === 'w' ? '1' : '8';
          const rookFrom = result.flags.includes('k') ? `h${rank}` : `a${rank}`;
          const rookTo = result.flags.includes('k') ? `f${rank}` : `d${rank}`;
          const rookMesh = this.pieceMeshes.get(rookFrom);
          if (rookMesh) {
            const rStart = squareToWorld(rookFrom);
            const rEnd = squareToWorld(rookTo);
            await this.tweenPromise(260, (t) => {
              rookMesh.position.lerpVectors(rStart, rEnd, t);
            });
            this.pieceMeshes.delete(rookFrom);
            this.pieceMeshes.set(rookTo, rookMesh);
            rookMesh.userData.square = rookTo;
          }
        }
      }

      // Handle Pawn Promotion transformation!
      if (result.promotion) {
        this.scene.remove(attacker);
        const promoted = createWarriorPiece(result.promotion, result.color);
        promoted.position.copy(endPos);
        promoted.userData.square = result.to;
        this.scene.add(promoted);
        this.pieceMeshes.delete(result.from);
        this.pieceMeshes.set(result.to, promoted);
      } else {
        // Restore default forward facing smoothly
        attacker.userData.statue.rotation.y = result.color === 'w' ? Math.PI : 0;
        this.pieceMeshes.delete(result.from);
        this.pieceMeshes.set(result.to, attacker);
        attacker.userData.square = result.to;
      }
    }

    this.updateCheckHighlight();
    this.updateHUD();

    // Check / Checkmate / Sword drop!
    if (this.chess.isCheckmate()) {
      soundFX.playCheck(true);
      await this.playKingSurrender(this.chess.turn());
      this.showEndModal();
      this.busy = false;
      return;
    } else if (this.chess.isDraw()) {
      this.showEndModal();
      this.busy = false;
      return;
    } else if (this.chess.inCheck()) {
      soundFX.playCheck(false);
    }

    // Next turn trigger for HP puzzle or AI!
    if (this.mode === 'hp' && this.chess.turn() === 'w') {
      // White Queen smashes Ron Weasley (`Qxh4`)!
      const banner = document.getElementById('story-banner');
      banner.innerHTML = `
        <strong>😱 «نه رون، نـــه!!» — فداکاری قهرمانانه رون!</strong>
        <span>وزیر سفید به سمت اسبِ رون حمله می‌کند...</span>
      `;
      await new Promise((r) => setTimeout(r, 550));
      const whiteReply = this.chess.moves({ verbose: true })[0];
      this.busy = false;
      if (whiteReply) {
        await this.executeMoveAnimated(whiteReply);
        banner.innerHTML = `
          <strong>⚡ نوبت هری پاتر! کار را تمام کن!</strong>
          <span class="hint-gold">حالا راه باز شد! فیل آبیِ <b>هری پاتر (خانه c2)</b> را انتخاب کن و ضربدری ببر به خانه <b>e4</b> و بگو: <b>کیش و مات!!</b> 🏆</span>
        `;
      }
      return;
    }

    if (this.mode === 'ai' && this.chess.turn() !== this.playerColor && !this.chess.isGameOver()) {
      setTimeout(async () => {
        const aiMove = chooseAIMove(this.chess.fen(), this.difficulty);
        if (aiMove) {
          await this.executeMoveAnimated(aiMove);
        } else {
          this.busy = false;
        }
      }, 320);
      return;
    }

    this.busy = false;
  }

  // Just like Sorcerer's Stone: defeated King bows & drops his royal sword onto the stone tiles!
  async playKingSurrender(loserColor) {
    for (const [, mesh] of this.pieceMeshes) {
      if (mesh.userData.type === 'k' && mesh.userData.color === loserColor) {
        const wp = mesh.userData.weaponPivot;
        await this.tweenPromise(650, (t) => {
          mesh.userData.bodyGroup.rotation.x = t * 0.25;
          if (wp) {
            wp.position.y = 1.12 - t * 0.95;
            wp.rotation.z = t * 1.45;
          }
        });
        soundFX.playStoneSlide();
        break;
      }
    }
  }

  showEndModal() {
    const modal = document.getElementById('end-modal');
    const title = document.getElementById('end-title');
    const desc = document.getElementById('end-desc');

    if (this.chess.isCheckmate()) {
      const winnerIsBlack = this.chess.turn() === 'w';
      if (this.mode === 'hp' && winnerIsBlack) {
        title.textContent = '⚡ کیش و مات!! شاه سفید شمشیرش را انداخت!';
        desc.textContent =
          'دقیقاً مثل فیلم اول هری پاتر! با فداکاری رون ویزلی و حرکت ضربدری فیلِ هری پاتر، شاه سفید محاصره شد و راه رسیدن به سنگ جادو باز شد!';
      } else {
        title.textContent = winnerIsBlack
          ? '🖤 پیروزی ارتش سیاه با کیش و مات!'
          : '🤍 پیروزی ارتش سفید با کیش و مات!';
        desc.textContent =
          'شاه حریف در معرض خطر (کیش) بود و هیچ خانه امن یا راه دفاعی نداشت؛ به همین حالت «کیش و مات» می‌گویند!';
      }
    } else {
      title.textContent = '⚖️ بازی مساوی شد (پات)!';
      desc.textContent =
        'شاه در خطر کیش نیست ولی بازیکن هیچ حرکت قانونی ندارد؛ در قوانین شطرنج به این حالت «پات» (مساوی) می‌گویند!';
    }
    modal.classList.remove('hidden');
  }

  hideModal() {
    document.getElementById('end-modal').classList.add('hidden');
    document.getElementById('promo-modal').classList.add('hidden');
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Distinguish clean tap/click from camera drag
    let downX = 0;
    let downY = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (this.busy) return;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 8) return; // User was rotating camera

      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);

      // Raycast against both tiles and pieces!
      const targets = [
        ...Array.from(this.tileMeshes.values()),
        ...Array.from(this.pieceMeshes.values()),
      ];
      const hits = this.raycaster.intersectObjects(targets, true);
      if (hits.length === 0) return;

      let obj = hits[0].object;
      let clickedSq = null;
      while (obj) {
        if (obj.userData && obj.userData.square) {
          clickedSq = obj.userData.square;
          break;
        }
        obj = obj.parent;
      }

      if (!clickedSq) return;

      if (this.selectedSquare) {
        this.tryPlayerMove(clickedSq).then((moved) => {
          if (!moved) this.selectSquare(clickedSq);
        });
      } else {
        this.selectSquare(clickedSq);
      }
    });

    // UI Controls
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => this.startNewGame(btn.dataset.mode));
    });

    document.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.difficulty = btn.dataset.diff;
        document.querySelectorAll('[data-diff]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
      });
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      this.startNewGame(this.mode);
    });

    document.getElementById('btn-play-again').addEventListener('click', () => {
      this.startNewGame(this.mode);
    });

    document.getElementById('btn-hp-from-modal').addEventListener('click', () => {
      this.startNewGame('hp');
    });

    document.getElementById('btn-sound').addEventListener('click', (e) => {
      const on = soundFX.toggle();
      e.currentTarget.textContent = on ? '🔊 صدا: روشن' : '🔇 صدا: خاموش';
    });

    document.getElementById('btn-cam').addEventListener('click', () => {
      const z = this.camera.position.z >= 0 ? -9.2 : 9.2;
      this.animateCameraTo(new THREE.Vector3(0, 8.2, z));
    });

    // Promotion choice buttons
    document.querySelectorAll('[data-promo]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const promoPiece = btn.dataset.promo;
        document.getElementById('promo-modal').classList.add('hidden');
        if (this.pendingPromotion) {
          const { from, to } = this.pendingPromotion;
          this.pendingPromotion = null;
          await this.executeMoveAnimated({ from, to, promotion: promoPiece });
        }
      });
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Flickering dungeon torches
    for (const t of this.torches) {
      const flicker =
        Math.sin(elapsed * 9 + t.phase) * 0.45 +
        Math.cos(elapsed * 17 + t.phase) * 0.25;
      t.light.intensity = 5.2 + flicker;
      t.flame.scale.set(
        1 + flicker * 0.12,
        1.15 + Math.sin(elapsed * 13 + t.phase) * 0.22,
        1 + flicker * 0.12
      );
      t.flame.rotation.y += dt * 2.5;
    }

    // Physics for shattered stone chunks!
    for (const d of this.debrisList) {
      if (d.settled) continue;
      d.age += dt;
      d.vel.y -= 13.5 * dt; // gravity
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      d.mesh.rotation.z += d.rotVel.z * dt;

      // Floor / board surface bounce
      const groundY =
        Math.abs(d.mesh.position.x) < 4.3 && Math.abs(d.mesh.position.z) < 4.3
          ? 0.05
          : -0.38;
      if (d.mesh.position.y < groundY) {
        d.mesh.position.y = groundY;
        d.vel.y *= -0.36;
        d.vel.x *= 0.62;
        d.vel.z *= 0.62;
        d.rotVel.multiplyScalar(0.55);
        if (Math.abs(d.vel.y) < 0.25 && d.age > 0.6) {
          d.settled = true;
        }
      }
    }

    // Battle sparks
    for (let i = this.sparkList.length - 1; i >= 0; i--) {
      const s = this.sparkList[i];
      s.age += dt;
      s.vel.y -= 9.5 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.material.opacity = Math.max(0, 1 - s.age / s.life);
      if (s.age >= s.life) {
        this.scene.remove(s.mesh);
        this.sparkList.splice(i, 1);
      }
    }

    // Camera impact shake on shatter!
    if (this.shakeIntensity > 0.004) {
      this.controls.target.set(
        (Math.random() - 0.5) * this.shakeIntensity,
        0.4 + (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity
      );
      this.shakeIntensity *= 0.86;
    } else {
      this.controls.target.lerp(new THREE.Vector3(0, 0.4, 0), 0.2);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new WizardsChessGame();
});
