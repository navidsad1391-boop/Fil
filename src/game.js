import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Chess } from 'chess.js';
import { createWarriorPiece, getPieceMaterials } from './pieces3d.js';
import { PIECE_GUIDE_FA, chooseAIMove } from './chessAI.js';
import { soundFX } from './audio.js';


const SHORT_NAME_FA = {
  p: 'سرباز', r: 'رخ 🏰', n: 'شوالیه 🐴', b: 'فیل 🧙‍♂️', q: 'وزیر 👑', k: 'شاه ⚜️'
};
const COLOR_NAME_FA = { w: 'ارتش سفید 🤍', b: 'ارتش سیاه 🖤' };

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function squareToWorld(sq) {
  const file = FILES.indexOf(sq[0]);
  const rank = parseInt(sq[1], 10) - 1;
  return new THREE.Vector3(file - 3.5, 0, 3.5 - rank);
}

class WizardsChessGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.chess = new Chess();

    this.mode = 'ai'; // 'ai' | 'pvp'
    this.difficulty = 'easy'; // 'easy' | 'medium' | 'hard'
    this.playerColor = 'w'; // 'w' | 'b'
    this.actionCamEnabled = true;

    this.busy = false;
    this.gameId = 0;
    this._aiTimeout = null;
    this.selectedSquare = null;
    this.legalTargets = [];
    this.pendingPromotion = null;
    this.killsWhite = 0;
    this.killsBlack = 0;

    this.pieceMeshes = new Map();
    this.tileMeshes = new Map();
    this.debrisList = [];
    this.sparkList = [];
    this.shockwaves = [];
    this.torches = [];
    this.dustList = [];
    this.slashList = [];
    this.impactFlash = null;
    this.selectedRing = null;
    this.moveRing = null;
    this.shakeIntensity = 0;
    this.fovKick = 0;
    this.timeScale = 1;
    this.lightningList = [];
    this.goldMotes = [];
    this.starBurst = null;
    this.tagsVisible = true;
    this.moveBanner = document.getElementById('move-banner');
    this.moveBannerTimeout = null;

    this.initThree();
    this.buildDungeonHall();
    this.buildBoard();
    this.bindEvents();
    this.startNewGame();
    this.animate();
  }

  initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07090f);
    this.scene.fog = new THREE.FogExp2(0x07090f, 0.03);

    this.camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    this.camera.position.set(0, 7.8, 9.0);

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
    this.renderer.toneMappingExposure = 1.18;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0, 0.45, 0);
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 18;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;

    // Dramatic dungeon moonlight + warm fire rim lights
    const hemi = new THREE.HemisphereLight(0x6d8ec4, 0x2a1c12, 0.8);
    this.scene.add(hemi);

    const moonDir = new THREE.DirectionalLight(0xb5d0ff, 1.45);
    moonDir.position.set(6, 15, 7);
    moonDir.castShadow = true;
    moonDir.shadow.mapSize.set(2048, 2048);
    moonDir.shadow.camera.near = 1;
    moonDir.shadow.camera.far = 36;
    const d = 7.6;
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
    // Ancient Hogwarts underground stone chamber floor
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x13161f,
      roughness: 0.9,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.46;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x20242f,
      roughness: 0.86,
      metalness: 0.14,
    });
    const brazierMat = new THREE.MeshStandardMaterial({
      color: 0x3d2d1d,
      roughness: 0.48,
      metalness: 0.72,
    });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8c24 });

    const corners = [
      [-6.3, -6.3],
      [6.3, -6.3],
      [-6.3, 6.3],
      [6.3, 6.3],
    ];

    corners.forEach(([px, pz], idx) => {
      const group = new THREE.Group();
      group.position.set(px, -0.46, pz);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.85, 9.5, 8), pillarMat);
      col.position.y = 4.75;
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);

      const dirX = -Math.sign(px) * 0.88;
      const dirZ = -Math.sign(pz) * 0.88;

      const bowl = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.36, 8), brazierMat);
      bowl.rotation.x = Math.PI;
      bowl.position.set(dirX, 2.85, dirZ);
      group.add(bowl);

      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 1), flameMat.clone());
      flame.position.set(dirX, 3.18, dirZ);
      group.add(flame);

      const torchLight = new THREE.PointLight(0xff7b22, 6.0, 19, 1.65);
      torchLight.position.set(dirX, 3.42, dirZ);
      group.add(torchLight);

      this.torches.push({ flame, light: torchLight, phase: idx * 1.6 });
      this.scene.add(group);
    });
  }

  buildBoard() {
    this.boardGroup = new THREE.Group();
    this.scene.add(this.boardGroup);

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1b1f28,
      roughness: 0.74,
      metalness: 0.24,
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.45, 9.3), frameMat);
    frame.position.y = -0.23;
    frame.receiveShadow = true;
    frame.castShadow = true;
    this.boardGroup.add(frame);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(8.36, 0.47, 8.36),
      new THREE.MeshStandardMaterial({ color: 0x6b532b, roughness: 0.48, metalness: 0.62 })
    );
    trim.position.y = -0.235;
    this.boardGroup.add(trim);

    const lightTileMat = new THREE.MeshStandardMaterial({
      color: 0xbfb7a6,
      roughness: 0.65,
      metalness: 0.08,
    });
    const darkTileMat = new THREE.MeshStandardMaterial({
      color: 0x2a2f39,
      roughness: 0.6,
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

  clearPiecesAndDebris() {
    for (const mesh of this.pieceMeshes.values()) {
      this.scene.remove(mesh);
    }
    this.pieceMeshes.clear();

    for (const d of this.debrisList) {
      this.scene.remove(d.mesh);
    }
    this.debrisList = [];
  }

  syncBoardFromChess() {
    this.clearPiecesAndDebris();
    const board = this.chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c];
        if (!cell) continue;
        const sq = cell.square;
        const mesh = createWarriorPiece(cell.type, cell.color);
        const pos = squareToWorld(sq);
        mesh.position.copy(pos);
        mesh.userData.square = sq;
        this.scene.add(mesh);
        this.pieceMeshes.set(sq, mesh);
      }
    }
    this.updateCheckHighlight();
  }


  updateTagVisibility() {
    for (const mesh of this.pieceMeshes.values()) {
      if (mesh.userData.tagSprite) mesh.userData.tagSprite.visible = this.tagsVisible;
    }
  }

  toggleTags() {
    this.tagsVisible = !this.tagsVisible;
    this.updateTagVisibility();
    return this.tagsVisible;
  }

  // Big top banner — always answers: who moved, which piece, from→to, what it destroyed!
  showMoveBanner({ side, army, attackerName, from, to, preyName, promotion } = {}) {
    if (!this.moveBanner) return;
    const sq = from && to ? ` <span class="banner-sq">${from} ← ${to}</span>` : '';
    let html = `⚔️ ${army || ''} <b class="banner-side">${side || ''}</b> · <b>${attackerName || ''}</b>${sq}`;
    if (promotion) {
      html += ` <span style="color:#fcd34d;">🪄 تبدیل به ${promotion}</span>`;
    }
    if (preyName) {
      html += ` <span style="color:#fda4af;">— 💥 ${preyName} تکه‌تکه شد!</span>`;
    }
    this.moveBanner.innerHTML = html;
    this.moveBanner.classList.remove('show');
    void this.moveBanner.offsetWidth;
    this.moveBanner.classList.add('show');
    if (this.moveBannerTimeout) clearTimeout(this.moveBannerTimeout);
    this.moveBannerTimeout = setTimeout(() => this.moveBanner.classList.remove('show'), 1900);
  }

  hideMoveBanner() {
    if (this.moveBannerTimeout) clearTimeout(this.moveBannerTimeout);
    if (this.moveBanner) this.moveBanner.classList.remove('show');
  }

  spawnDust(pos, count = 12, spread = 0.5) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xcfc8b8, transparent: true, opacity: 0.85 });
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 5, 5), mat);
      m.position.set(pos.x + (Math.random() - 0.5) * spread, 0.06 + Math.random() * 0.1, pos.z + (Math.random() - 0.5) * spread);
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const sp = 0.6 + Math.random() * 1.4;
      this.dustList.push({ mesh: m, vel: new THREE.Vector3(Math.cos(a) * sp, 0.7 + Math.random() * 1.1, Math.sin(a) * sp), age: 0, life: 0.5 + Math.random() * 0.35 });
    }
  }

  spawnImpactFlash(pos, maxScale = 3.6, life = 0.42) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 120);
    grad.addColorStop(0, 'rgba(255, 244, 214, 1)');
    grad.addColorStop(0.35, 'rgba(255, 180, 70, 0.85)');
    grad.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const spr = new THREE.Sprite(mat);
    spr.position.set(pos.x, pos.y, pos.z);
    spr.renderOrder = 998;
    spr.scale.set(0.5, 0.5, 1);
    this.scene.add(spr);
    if (this.impactFlash) this.scene.remove(this.impactFlash.mesh);
    this.impactFlash = { mesh: spr, age: 0, life, maxScale };
  }


  spawnSlashStreak(pos, angle, opts = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 48;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.35, 'rgba(255,240,190,0.9)');
    grad.addColorStop(0.5, 'rgba(255,255,255,1)');
    grad.addColorStop(0.65, 'rgba(255,240,190,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(20, 8, 216, 32, 14) : ctx.rect(20, 8, 216, 32);
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = 'rgba(255,240,190,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(16, 24); ctx.lineTo(240, 24); ctx.stroke();
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.95,
    });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(2.3, 0.46, 1);
    spr.rotation = 0;
    spr.position.set(pos.x, pos.y, pos.z);
    spr.renderOrder = 997;
    this.scene.add(spr);
    this.slashList.push({ mesh: spr, age: 0, life: opts.life || 0.22 });
  }

  // HP-style jagged lightning arc between two points (clash + boom moments)
  spawnLightningArc(a, b, opts = {}) {
    try {
      const segCount = 8;
      const pts = [];
      for (let i = 0; i <= segCount; i++) {
        const t = i / segCount;
        const p = a.clone().lerp(b, t);
        if (i > 0 && i < segCount) {
          p.x += (Math.random() - 0.5) * 0.4;
          p.y += (Math.random() - 0.5) * 0.34;
          p.z += (Math.random() - 0.5) * 0.4;
        }
        pts.push(p);
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: opts.color || 0xfff3c0,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthTest: false,
      });
      const line = new THREE.Line(geo, mat);
      line.renderOrder = 1000;
      this.scene.add(line);
      this.lightningList.push({ mesh: line, age: 0, life: opts.life || 0.24 });

      // One branch racing back toward the attacker — dramatic!
      const branchStart = a.clone().lerp(b, 0.25 + Math.random() * 0.35);
      const branchEnd = branchStart.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.3 + Math.random() * 0.35, (Math.random() - 0.5) * 0.5));
      const bGeo = new THREE.BufferGeometry().setFromPoints([branchStart, branchEnd]);
      const bMat = new THREE.LineBasicMaterial({
        color: opts.color || 0xfff3c0,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthTest: false,
      });
      const branch = new THREE.Line(bGeo, bMat);
      branch.renderOrder = 999;
      this.scene.add(branch);
      this.lightningList.push({ mesh: branch, age: 0, life: (opts.life || 0.24) * 0.8 });
    } catch (err) {
      console.error('lightning fail', err);
    }
  }

  // Rising golden motes (magic fireflies) — the "Harry Potter" glow
  spawnGoldMotes(pos, count = 18) {
    try {
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: Math.random() < 0.5 ? 0xffd166 : 0xfff0b8,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.028 + Math.random() * 0.03, 6, 6), mat);
        mesh.position.set(pos.x + (Math.random() - 0.5) * 0.9, pos.y + (Math.random() - 0.4) * 0.7, pos.z + (Math.random() - 0.5) * 0.9);
        this.scene.add(mesh);
        const a = Math.random() * Math.PI * 2;
        this.goldMotes.push({
          mesh,
          vel: new THREE.Vector3(Math.cos(a) * (0.25 + Math.random() * 0.4), 1.15 + Math.random() * 1.35, Math.sin(a) * (0.25 + Math.random() * 0.4)),
          age: 0,
          life: 0.7 + Math.random() * 0.7,
          phase: Math.random() * Math.PI * 2,
        });
      }
    } catch (err) {
      console.error('gold motes fail', err);
    }
  }

  // Expanding 4-pointed starburst flash — the decisive "BOOM" punch
  spawnStarBurst(pos, maxScale = 5.2, life = 0.36) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 256;
      const ctx = canvas.getContext('2d');
      // Four-pointed star: two rotated triangles
      const drawStar = (rot, scale, color, alpha) => {
        ctx.save();
        ctx.translate(128, 128);
        ctx.rotate(rot);
        ctx.scale(scale, scale);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -110); ctx.lineTo(26, -26); ctx.lineTo(110, 0); ctx.lineTo(26, 26);
        ctx.lineTo(0, 110); ctx.lineTo(-26, 26); ctx.lineTo(-110, 0); ctx.lineTo(-26, -26);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawStar(0, 1, 'rgba(255,244,214,1)', 1);
      drawStar(Math.PI / 4, 0.55, 'rgba(255,190,90,0.9)', 1);
      const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 60);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(128, 128, 60, 0, Math.PI * 2); ctx.fill();

      const tex = new THREE.CanvasTexture(canvas);
      const mat = new THREE.SpriteMaterial({
        map: tex, transparent: true, depthWrite: false, depthTest: false,
        blending: THREE.AdditiveBlending,
      });
      const spr = new THREE.Sprite(mat);
      spr.position.set(pos.x, pos.y, pos.z);
      spr.renderOrder = 1001;
      spr.scale.set(0.5, 0.5, 1);
      this.scene.add(spr);
      if (this.starBurst) this.scene.remove(this.starBurst.mesh);
      this.starBurst = { mesh: spr, age: 0, life, maxScale };
    } catch (err) {
      console.error('star burst fail', err);
    }
  }

  flashScreen(strength = 1.0) {
    const el = document.getElementById('flash-overlay');
    if (!el) return;
    el.style.opacity = '0.95';
    el.style.transition = 'opacity 0.04s ease-out';
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.35s ease-out'; }, 120);
  }

  ensureMoveRing() {
    if (this.moveRing) return this.moveRing;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.52, 0.62, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 5;
    ring.position.y = 0.04;
    ring.visible = false;
    this.scene.add(ring);
    this.moveRing = ring;
    return ring;
  }

  setMoveRing(mesh) {
    if (!this.moveRing) return;
    if (!mesh) { this.moveRing.visible = false; return; }
    this.moveRing.position.set(mesh.position.x, 0.04, mesh.position.z);
    const armyColor = (mesh && mesh.userData && mesh.userData.color) || 'w';
    this.moveRing.material.color.setHex(armyColor === 'w' ? 0xffe1a8 : 0xff8a5c);
    this.moveRing.visible = true;
  }

  clearMoveRing() {
    if (this.moveRing) this.moveRing.visible = false;
  }

  startNewGame() {
    this.gameId++;
    if (this._aiTimeout) {
      clearTimeout(this._aiTimeout);
      this._aiTimeout = null;
    }
    this.busy = false;
    this.selectedSquare = null;
    this.legalTargets = [];
    this.killsWhite = 0;
    this.killsBlack = 0;
    this.clearHighlights();
    this.hideModal();

    this.chess.reset();

    const camZ = this.mode === 'ai' && this.playerColor === 'b' ? -9.0 : 9.0;
    this.animateCameraTo(new THREE.Vector3(0, 7.8, camZ), new THREE.Vector3(0, 0.45, 0), 650);

    this.syncBoardFromChess();
    this.updateHUD();
    this.setGuideMessage(
      '⚔️ <b>نبرد شطرنج جادوگرها شروع شد!</b> روی یکی از جنگجوهایت بزن؛ دایره‌های <b>سبز</b> یعنی حرکت، و دایره‌های <b>قرمز</b> یعنی دوئل شمشیربه‌شمشیر و تکه‌تکه کردن دشمن!'
    );

    // If playing Black vs AI, let White AI make first move!
    if (this.mode === 'ai' && this.playerColor === 'b') {
      this.busy = true;
      this.scheduleAIMove(this.gameId);
    }
  }

  // Schedule the AI turn: shows a thinking badge, always releases `busy` on failure.
  scheduleAIMove(gid) {
    if (gid === undefined) gid = this.gameId;
    const badge = document.getElementById('turn-badge');
    if (badge) {
      const aiWhite = this.playerColor === 'b'; // AI plays the army opposite the player
      badge.textContent = aiWhite ? '🤍 نوبت سفید — فکر می‌کند…' : '🖤 نوبت سیاه — فکر می‌کند…';
      badge.className = 'turn-badge thinking';
    }
    this._aiTimeout = setTimeout(() => {
      if (this.gameId !== gid) return; // stale move from a previous game — abort silently
      try {
        const aiMove = chooseAIMove(this.chess.fen(), this.difficulty);
        if (!aiMove) {
          this.busy = false;
          this.updateHUD();
          return;
        }
        this.executeMoveAnimated(aiMove).catch((err) => {
          console.error('AI move broke, recovering', err);
          this.hideMoveBanner();
          this.clearMoveRing();
          this.syncBoardFromChess();
          this.updateTagVisibility();
          this.updateHUD();
          this.busy = false;
        });
      } catch (err) {
        console.error('AI turn broke, recovering', err);
        this.hideMoveBanner();
        this.clearMoveRing();
        this.syncBoardFromChess();
        this.updateTagVisibility();
        this.updateHUD();
        this.busy = false;
      }
    }, 350);
  }

  animateCameraTo(targetPos, targetLookAt, dur = 500) {
    const startPos = this.camera.position.clone();
    const startLook = this.controls.target.clone();
    return this.tweenPromise(dur, (t) => {
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(startPos, targetPos, ease);
      this.controls.target.lerpVectors(startLook, targetLookAt, ease);
      this.controls.update();
    });
  }

  setGuideMessage(html) {
    const el = document.getElementById('piece-guide');
    if (el) el.innerHTML = html;
  }

  updateHUD() {
    const turn = this.chess.turn();
    const turnBadge = document.getElementById('turn-badge');
    const scoreEl = document.getElementById('kill-counter');
    if (scoreEl) {
      scoreEl.textContent = `⚔️ نابودشده‌ها — سفید: ${this.killsWhite} | سیاه: ${this.killsBlack}`;
    }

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
        (turn === 'w' ? '🤍 نوبت ارتش سفید' : '🖤 نوبت ارتش سیاه') + checkTxt;
      turnBadge.className = 'turn-badge ' + (this.chess.inCheck() ? 'check' : '');
    }
  }

  clearHighlights() {
    while (this.highlightGroup.children.length > 0) {
      this.highlightGroup.remove(this.highlightGroup.children[0]);
    }
    this.selectedRing = null;
  }

  updateCheckHighlight() {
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
            if (tile) tile.material.emissive.setHex(0x991111);
          }
        }
      }
    }
  }

  selectSquare(sq) {
    const piece = this.chess.get(sq);
    const turn = this.chess.turn();

    if (this.mode === 'ai' && turn !== this.playerColor) return;

    if (!piece || piece.color !== turn) {
      if (piece) {
        const info = PIECE_GUIDE_FA[piece.type];
        this.setGuideMessage(`<b>جنگجوی دشمن — ${info.name}:</b> ${info.rule}`);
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

    const info = PIECE_GUIDE_FA[piece.type];
    this.setGuideMessage(`<b>${info.name}:</b> ${info.rule}`);

    const selPos = squareToWorld(sq);
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.47, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.set(selPos.x, 0.015, selPos.z);
    this.highlightGroup.add(selRing);
    this.selectedRing = selRing;

    this.legalTargets.forEach((m) => {
      const p = squareToWorld(m.to);
      if (m.captured) {
        // Crossed red target ring for lethal battle!
        const atkRing = new THREE.Mesh(
          new THREE.RingGeometry(0.31, 0.48, 24),
          new THREE.MeshBasicMaterial({
            color: 0xef4444,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.95,
          })
        );
        atkRing.rotation.x = -Math.PI / 2;
        atkRing.position.set(p.x, 0.022, p.z);
        this.highlightGroup.add(atkRing);
      } else {
        const dot = new THREE.Mesh(
          new THREE.CircleGeometry(0.19, 20),
          new THREE.MeshBasicMaterial({
            color: 0x22c55e,
            transparent: true,
            opacity: 0.86,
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

  spawnClashSparks(pos, count = 16) {
    for (let i = 0; i < count; i++) {
      const sparkMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffb703 : 0xffffff,
        transparent: true,
        opacity: 1,
      });
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), sparkMat);
      spark.position.copy(pos);
      const a = Math.random() * Math.PI * 2;
      const sp = 2.0 + Math.random() * 4.5;
      this.scene.add(spark);
      this.sparkList.push({
        mesh: spark,
        vel: new THREE.Vector3(Math.cos(a) * sp, 1.5 + Math.random() * 3.5, Math.sin(a) * sp),
        life: 0.35 + Math.random() * 0.25,
        age: 0,
      });
    }
  }

  // MASSIVE MOVIE-STYLE STONE STATUE DESTRUCTION (severed helmet/crown, weapon, torso chunks & dust ring!)
  spawnStoneExplosion(worldPos, victimMesh) {
    const victimColor = victimMesh.userData.color;
    const mats = getPieceMaterials();
    const stoneMat = victimColor === 'w' ? mats.wMain : mats.bMain;
    const accentMat = victimColor === 'w' ? mats.wAccent : mats.bAccent;
    const weaponMat = victimColor === 'w' ? mats.wWeapon : mats.bWeapon;

    // 1. Expanding dust shockwave ring on the stone floor!
    const ringGeo = new THREE.RingGeometry(0.2, 0.45, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd6cfc2,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(worldPos.x, 0.03, worldPos.z);
    this.scene.add(ring);
    this.shockwaves.push({ mesh: ring, age: 0, life: 0.55 });

    // 2. Flying severed statue head/helmet + weapon + 40 heavy jagged stone boulders!
    for (let i = 0; i < 54; i++) {
      let geo;
      let mat = stoneMat;
      if (i === 0) {
        // Severed helmet/crown rolling across the board like in Sorcerer's Stone!
        geo = new THREE.CylinderGeometry(0.15, 0.17, 0.24, 8);
        mat = accentMat;
      } else if (i === 1) {
        // Broken sword blade spinning through the air!
        geo = new THREE.BoxGeometry(0.06, 0.58, 0.025);
        mat = weaponMat;
      } else {
        const sx = 0.08 + Math.random() * 0.2;
        const sy = 0.08 + Math.random() * 0.2;
        const sz = 0.08 + Math.random() * 0.18;
        geo =
          i % 2 === 0
            ? new THREE.DodecahedronGeometry(sx * 0.78, 0)
            : new THREE.BoxGeometry(sx, sy, sz);
        if (i % 5 === 0) mat = accentMat;
      }

      const chunk = new THREE.Mesh(geo, mat);
      chunk.castShadow = true;
      chunk.receiveShadow = true;

      chunk.position.set(
        worldPos.x + (Math.random() - 0.5) * 0.38,
        0.22 + Math.random() * 1.05,
        worldPos.z + (Math.random() - 0.5) * 0.38
      );

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 4.8;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        2.4 + Math.random() * 5.0,
        Math.sin(angle) * speed
      );
      const rotVel = new THREE.Vector3(
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16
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

    this.spawnClashSparks(new THREE.Vector3(worldPos.x, 0.8, worldPos.z), 28);

    // Keep battlefield rubble scattered around (like the movie!) while capping at 180 chunks for 60fps
    if (this.debrisList.length > 180) {
      const extra = this.debrisList.length - 180;
      for (let i = 0; i < extra; i++) {
        this.scene.remove(this.debrisList[i].mesh);
      }
      this.debrisList.splice(0, extra);
    }

    this.shakeIntensity = 0.36;
  }

  tweenPromise(durationMs, onUpdate) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - t0) / durationMs);
        try {
          onUpdate(t);
        } catch (err) {
          // Never let a broken frame freeze the whole game!
        }
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  // FULL CINEMATIC MOVIE DUEL when capturing an enemy piece!
  async playMovieBattleSequence(attacker, victim, startPos, endPos, isKnight, onBoom) {
    try {
    const dir = endPos.clone().sub(startPos).normalize();
    const standPos = endPos.clone().sub(dir.clone().multiplyScalar(0.76));

    // Face each other!
    const atkAngle = Math.atan2(endPos.x - startPos.x, endPos.z - startPos.z);
    const defAngle = Math.atan2(startPos.x - endPos.x, startPos.z - endPos.z);
    attacker.userData.statue.rotation.y = atkAngle;

    // Save player's camera so we can zoom into the swordfight like the movie!
    const savedCamPos = this.camera.position.clone();
    const savedTarget = this.controls.target.clone();

    if (this.actionCamEnabled) {
      const mid = startPos.clone().lerp(endPos, 0.72);
      // Perpendicular dramatic side-angle camera!
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      if (side.dot(savedCamPos.clone().sub(mid)) < 0) side.negate();
      const closeCamPos = mid
        .clone()
        .addScaledVector(side, 3.35)
        .addScaledVector(dir, -1.35)
        .add(new THREE.Vector3(0, 2.35, 0));
      const closeLook = new THREE.Vector3(endPos.x, 0.82, endPos.z);
      this.animateCameraTo(closeCamPos, closeLook, 320);
    }

    // ── Beat 1: Attacker marches / leaps aggressively up to the defender; defender turns to face the threat!
    soundFX.playStoneSlide();
    this.spawnDust(startPos, 12, 0.6);
    const defStartRot = victim.userData.statue.rotation.y;
    await this.tweenPromise(320, (t) => {
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      attacker.position.lerpVectors(startPos, standPos, ease);
      if (isKnight) attacker.position.y = Math.sin(t * Math.PI) * 1.35;
      victim.userData.statue.rotation.y = THREE.MathUtils.lerp(defStartRot, defAngle, ease);
    });
    attacker.position.y = 0;

    const atkR = attacker.userData.rightArm;
    const atkL = attacker.userData.leftArm;
    const defR = victim.userData.rightArm;
    const defL = victim.userData.leftArm;

    const aR0 = atkR ? atkR.rotation.x : 0;
    const aL0 = atkL ? atkL.rotation.x : 0;
    const dR0 = defR ? defR.rotation.x : 0;

    // ── Beat 2: FIRST STRIKE — defender tries to parry, lightning + sparks tear through the clash!
    await this.tweenPromise(140, (t) => {
      if (atkR) atkR.rotation.x = aR0 - t * 1.55;
      if (defR) defR.rotation.x = dR0 - t * 1.15;
      if (defL) defL.rotation.x = -t * 0.8;
    });

    await this.tweenPromise(70, (t) => {
      if (atkR) atkR.rotation.x = aR0 - 1.55 + t * 2.25;
    });

    // Sparks + jagged lightning arc + streak: the parry clash!
    soundFX.playSwordClash();
    const atkTip = standPos.clone().add(new THREE.Vector3(0, 0.92, 0));
    const clashPoint = standPos.clone().lerp(endPos, 0.55).add(new THREE.Vector3(0, 0.95, 0));
    this.spawnClashSparks(clashPoint, 26);
    this.spawnLightningArc(atkTip, clashPoint, { life: 0.22 });
    this.spawnSlashStreak(clashPoint, Math.atan2(dir.x, -dir.z), { life: 0.2 });
    this.shakeIntensity = 0.2;

    // Defender reels backward; attacker winds up BOTH arms high overhead (slowly — the wizard breath)
    await this.tweenPromise(250, (t) => {
      victim.userData.bodyGroup.rotation.x = -Math.sin(t * Math.PI) * 0.32;
      if (atkR) atkR.rotation.x = THREE.MathUtils.lerp(aR0 + 0.85, aR0 - 1.95, t);
      if (atkL) atkL.rotation.x = THREE.MathUtils.lerp(aL0, aL0 - 1.5, t);
      attacker.userData.bodyGroup.rotation.x = -t * 0.26;
    });

    // Wizard glow gathering on the attacker before the finisher
    this.spawnGoldMotes(standPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 12);

    // ── Beat 3: LETHAL FINISHING CLEAVE — the lunge!
    const lungePos = endPos.clone().sub(dir.clone().multiplyScalar(0.4));
    const lungeImpactPoint = endPos.clone().add(new THREE.Vector3(0, 0.85, 0));
    await this.tweenPromise(120, (t) => {
      attacker.position.lerpVectors(standPos, lungePos, t);
      attacker.position.y = Math.sin(t * Math.PI) * 0.24; // small dramatic hop
      if (atkR) atkR.rotation.x = aR0 - 1.95 + t * 3.4;
      if (atkL) atkL.rotation.x = aL0 - 1.5 + t * 2.6;
      attacker.userData.bodyGroup.rotation.x = -0.26 + t * 0.52;
    });
    attacker.position.y = 0;

    // ── Beat 4: BOOM!! — slow-mo + gold starburst + lightning + shatter!
    this.timeScale = 0.22;
    this.fovKick = 10;
    soundFX.playShatter();
    this.scene.remove(victim);
    this.spawnStoneExplosion(victim.position.clone(), victim);
    this.spawnStarBurst(lungeImpactPoint, 5.4, 0.4);
    this.spawnImpactFlash(lungeImpactPoint, 4.8, 0.4);
    this.spawnSlashStreak(lungeImpactPoint, 0, { life: 0.26 });
    this.spawnLightningArc(standPos.clone().add(new THREE.Vector3(0, 0.95, 0)), lungeImpactPoint, { life: 0.3 });
    this.spawnGoldMotes(lungeImpactPoint, 26);
    this.flashScreen();
    this.shakeIntensity = 0.46;
    if (typeof onBoom === 'function') onBoom();
    this.spawnDust(endPos, 14, 0.7);

    // Slow-mo aftermath window, then snap back to real time
    await new Promise((r) => setTimeout(r, 330));
    this.timeScale = 1;

    // ── Beat 5: Attacker straightens armor & claims the bloodied square!
    await this.tweenPromise(250, (t) => {
      if (atkR) atkR.rotation.x = THREE.MathUtils.lerp(aR0 + 1.45, aR0, t);
      if (atkL) atkL.rotation.x = THREE.MathUtils.lerp(aL0 + 1.2, aL0, t);
      attacker.userData.bodyGroup.rotation.x = THREE.MathUtils.lerp(0.26, 0, t);
      attacker.position.lerpVectors(lungePos, endPos, t);
    });

    if (this.actionCamEnabled) {
      await this.animateCameraTo(savedCamPos, savedTarget, 380);
    }
    } finally {
      this.timeScale = 1;
      this.fovKick = 0;
    }
  }

  async executeMoveAnimated(moveObj) {
    const gid = this.gameId;
    this.busy = true;
    this.selectedSquare = null;
    this.legalTargets = [];
    this.clearHighlights();

    let result;
    try {
      result = this.chess.move(moveObj);
    } catch (err) {
      // Illegal move object — abort cleanly instead of freezing the game!
      console.error('Move rejected', err);
      this.busy = false;
      return;
    }
    if (!result) {
      this.busy = false;
      return;
    }

    try {
    const attacker = this.pieceMeshes.get(result.from);
    const startPos = squareToWorld(result.from);
    const endPos = squareToWorld(result.to);

    let victimSq = result.to;
    if (result.flags.includes('e')) {
      const epRank =
        result.color === 'w' ? parseInt(result.to[1], 10) - 1 : parseInt(result.to[1], 10) + 1;
      victimSq = `${result.to[0]}${epRank}`;
    }
    const victim = result.captured ? this.pieceMeshes.get(victimSq) : null;

    if (attacker) {
      const dx = endPos.x - startPos.x;
      const dz = endPos.z - startPos.z;
      attacker.userData.statue.rotation.y = Math.atan2(dx, dz);
      this.ensureMoveRing();
      this.setMoveRing(attacker);
      const attackerName = SHORT_NAME_FA[result.piece] || result.piece;
      const preyName = victim ? (SHORT_NAME_FA[victim.userData.type] || victim.userData.type) : null;
      const isOpponent = this.mode === 'ai' && result.color !== this.playerColor;
      const side = isOpponent ? 'حریف' : (this.mode === 'ai' ? 'شما' : (result.color === 'w' ? 'ارتش سفید' : 'ارتش سیاه'));
      const army = result.color === 'w' ? '🤍' : '🖤';
      const promoName = result.promotion ? (SHORT_NAME_FA[result.promotion] || result.promotion) : null;
      const bannerPayload = {
        side,
        army,
        attackerName,
        from: result.from,
        to: result.to,
        preyName,
        promotion: promoName,
      };
      this.showMoveBanner(bannerPayload);

      if (victim) {
        if (result.color === 'w') this.killsBlack++;
        else this.killsWhite++;

        this.clearMoveRing();
        await this.playMovieBattleSequence(
          attacker,
          victim,
          startPos,
          endPos,
          result.piece === 'n',
          () => this.showMoveBanner(bannerPayload)
        );
        this.pieceMeshes.delete(victimSq);
        this.setMoveRing(attacker);
      } else {
        const isKnight = result.piece === 'n';
        this.spawnDust(startPos, 8, 0.6);
        soundFX.playStoneSlide();
        await this.tweenPromise(390, (t) => {
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          attacker.position.lerpVectors(startPos, endPos, ease);
          if (isKnight) {
            attacker.position.y = Math.sin(t * Math.PI) * 1.25;
          }
          this.setMoveRing(attacker);
        });
        attacker.position.y = 0;
        this.spawnDust(endPos, isKnight ? 14 : 9, 0.55);
        this.setMoveRing(attacker);

        // Castling rook movement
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

      this.clearMoveRing();
      // Game was restarted mid-animation — abort silently before touching the board.
      if (this.gameId !== gid) return;
      // Pawn Promotion
      if (result.promotion) {
        this.scene.remove(attacker);
        const promoted = createWarriorPiece(result.promotion, result.color);
        promoted.position.copy(endPos);
        promoted.userData.square = result.to;
        this.scene.add(promoted);
        this.pieceMeshes.delete(result.from);
        this.pieceMeshes.set(result.to, promoted);
        this.updateTagVisibility();
      } else {
        attacker.userData.statue.rotation.y = result.color === 'w' ? Math.PI : 0;
        this.pieceMeshes.delete(result.from);
        this.pieceMeshes.set(result.to, attacker);
        attacker.userData.square = result.to;
      }
    }

    this.clearMoveRing();

    // The game was restarted while this animation was settling — abort silently.
    if (this.gameId !== gid) return;

    this.updateCheckHighlight();
    this.updateHUD();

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

    this.clearMoveRing();
    this.updateTagVisibility();

    if (this.mode === 'ai' && this.chess.turn() !== this.playerColor && !this.chess.isGameOver()) {
      // Abort the scheduling if the game was restarted mid-animation.
      if (this.gameId !== gid) return;
      this.scheduleAIMove(gid);
      return;
    }

    this.busy = false;
    } catch (err) {
      // Never let a crash mid-duel freeze the game!
      console.error('Move animation broke, recovering board', err);
      this.hideMoveBanner();
      this.clearMoveRing();
      this.syncBoardFromChess();
      this.updateTagVisibility();
      this.updateHUD();
      this.busy = false;
    }
  }

  async playKingSurrender(loserColor) {
    for (const [, mesh] of this.pieceMeshes) {
      if (mesh.userData.type === 'k' && mesh.userData.color === loserColor) {
        if (this.actionCamEnabled) {
          const kp = mesh.position.clone();
          this.animateCameraTo(
            kp.clone().add(new THREE.Vector3(2.2, 2.2, 2.4)),
            kp.clone().add(new THREE.Vector3(0, 0.9, 0)),
            450
          );
        }
        const wp = mesh.userData.rightArm;
        await this.tweenPromise(750, (t) => {
          mesh.userData.bodyGroup.rotation.x = t * 0.28;
          if (wp) {
            wp.position.y = 1.18 - t * 0.98;
            wp.rotation.z = t * 1.5;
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
      title.textContent = winnerIsBlack
        ? '🖤 پیروزی ارتش سیاه با کیش و مات!'
        : '🤍 پیروزی ارتش سفید با کیش و مات!';
      desc.textContent =
        'شاه دشمن کاملاً محاصره شد و مثل صحنه فیلم هری پاتر شمشیرش را به نشانه تسلیم روی زمین انداخت!';
    } else {
      title.textContent = '⚖️ نبرد مساوی شد (پات)!';
      desc.textContent =
        'شاه در خطر کیش نیست ولی هیچ حرکت قانونی هم وجود ندارد (قانون پات در شطرنج).';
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

    let downX = 0;
    let downY = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (this.busy) return;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 8) return;

      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);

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

    // Mode buttons (AI vs 2-Player)
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.mode = btn.dataset.mode;
        document.querySelectorAll('[data-mode]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        document.getElementById('ai-options').style.display =
          this.mode === 'ai' ? 'flex' : 'none';
        this.startNewGame();
      });
    });

    // Choose White or Black army!
    document.querySelectorAll('[data-side]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.playerColor = btn.dataset.side;
        document.querySelectorAll('[data-side]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        this.startNewGame();
      });
    });

    // AI Difficulty
    document.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.difficulty = btn.dataset.diff;
        document.querySelectorAll('[data-diff]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
      });
    });

    // Persian name tag toggle!
    const tagsBtn = document.getElementById('btn-tags');
    if (tagsBtn) {
      tagsBtn.addEventListener('click', (e) => {
        const on = this.toggleTags();
        e.currentTarget.classList.toggle('active', on);
        e.currentTarget.textContent = on ? '🏷 نام جنگجوها: روشن' : '🏷 نام جنگجوها: خاموش';
      });
    }

    // Action Battle Camera toggle!
    document.getElementById('btn-action-cam').addEventListener('click', (e) => {
      this.actionCamEnabled = !this.actionCamEnabled;
      e.currentTarget.classList.toggle('active', this.actionCamEnabled);
      e.currentTarget.textContent = this.actionCamEnabled
        ? '🎬 زوم سینمایی نبرد: روشن'
        : '🎬 زوم سینمایی نبرد: خاموش';
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      this.startNewGame();
    });

    document.getElementById('btn-play-again').addEventListener('click', () => {
      this.startNewGame();
    });

    document.getElementById('btn-sound').addEventListener('click', (e) => {
      const on = soundFX.toggle();
      e.currentTarget.textContent = on ? '🔊 صدا: روشن' : '🔇 صدا: خاموش';
    });

    document.getElementById('btn-cam').addEventListener('click', () => {
      const z = this.camera.position.z >= 0 ? -9.0 : 9.0;
      this.animateCameraTo(new THREE.Vector3(0, 7.8, z), new THREE.Vector3(0, 0.45, 0), 550);
    });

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
    const rawDt = Math.min(0.05, this.clock.getDelta());
    const dt = rawDt * (this.timeScale || 1);
    const elapsed = this.clock.elapsedTime;

    // Flickering Hogwarts torches
    for (const t of this.torches) {
      const flicker =
        Math.sin(elapsed * 9 + t.phase) * 0.5 +
        Math.cos(elapsed * 17 + t.phase) * 0.28;
      t.light.intensity = 5.6 + flicker;
      t.flame.scale.set(
        1 + flicker * 0.12,
        1.15 + Math.sin(elapsed * 13 + t.phase) * 0.22,
        1 + flicker * 0.12
      );
      t.flame.rotation.y += dt * 2.6;
    }

    // Subtle idle breathing / readiness sway for all living stone statues!
    let idx = 0;
    for (const [, mesh] of this.pieceMeshes) {
      idx++;
      if (!this.busy && mesh.userData.headGroup) {
        mesh.userData.headGroup.rotation.y = Math.sin(elapsed * 1.6 + idx) * 0.08;
      }
      // Gentle floating of the Persian name tag so it reads clearly!
      if (mesh.userData.tagSprite && mesh.userData.tagSprite.visible) {
        const base = mesh.userData.tagBaseY || mesh.userData.tagSprite.position.y;
        mesh.userData.tagBaseY = base;
        mesh.userData.tagSprite.position.y = base + Math.sin(elapsed * 2.2 + idx) * 0.05;
      }
    }

    // Pulse selection ring
    if (this.selectedRing) {
      this.selectedRing.material.opacity = 0.55 + 0.35 * Math.sin(elapsed * 6.0);
    }

    // Pulse the moving piece ring
    if (this.moveRing && this.moveRing.visible) {
      this.moveRing.material.opacity = 0.55 + 0.3 * Math.sin(elapsed * 7.5);
      this.moveRing.scale.setScalar(1 + 0.06 * Math.sin(elapsed * 7.5));
    }

    // Slash streaks: fade + grow
    for (let i = this.slashList.length - 1; i >= 0; i--) {
      const s = this.slashList[i];
      s.age += dt;
      const p = Math.min(1, s.age / s.life);
      const sc = 2.3 * (1 + p * 0.9);
      s.mesh.scale.set(sc, 0.46, 1);
      s.mesh.material.opacity = Math.max(0, 0.95 * (1 - p));
      if (p >= 1) {
        this.scene.remove(s.mesh);
        this.slashList.splice(i, 1);
      }
    }

    // Lightning arcs: fade
    for (let i = this.lightningList.length - 1; i >= 0; i--) {
      const l = this.lightningList[i];
      l.age += dt;
      const p = Math.min(1, l.age / l.life);
      l.mesh.material.opacity = Math.max(0, 1 - p);
      if (p >= 1) {
        this.scene.remove(l.mesh);
        this.lightningList.splice(i, 1);
      }
    }

    // Star burst: expand + fade
    if (this.starBurst) {
      const s = this.starBurst;
      s.age += dt;
      const p = Math.min(1, s.age / s.life);
      const sc = 0.5 + (s.maxScale - 0.5) * p;
      s.mesh.scale.set(sc, sc, 1);
      s.mesh.material.opacity = Math.max(0, 1 - p);
      if (p >= 1) {
        this.scene.remove(s.mesh);
        this.starBurst = null;
      }
    }

    // Gold motes: rise + flicker + fade
    for (let i = this.goldMotes.length - 1; i >= 0; i--) {
      const m = this.goldMotes[i];
      m.age += dt;
      const p = Math.min(1, m.age / m.life);
      m.mesh.position.addScaledVector(m.vel, dt);
      m.vel.y += 0.6 * dt;
      m.vel.x *= 0.985;
      m.vel.z *= 0.985;
      const flicker = 0.6 + 0.4 * Math.sin(m.age * 26 + m.phase);
      m.mesh.material.opacity = Math.max(0, 0.95 * (1 - p) * flicker);
      const ms = 1 - p * 0.5;
      m.mesh.scale.setScalar(Math.max(0.2, ms));
      if (p >= 1) {
        this.scene.remove(m.mesh);
        this.goldMotes.splice(i, 1);
      }
    }

    // Impact flash: expand + fade
    if (this.impactFlash) {
      const f = this.impactFlash;
      f.age += dt;
      const p = Math.min(1, f.age / f.life);
      const scale = 0.5 + (f.maxScale - 0.5) * p;
      f.mesh.scale.set(scale, scale, 1);
      f.mesh.material.opacity = Math.max(0, 1 - p);
      if (p >= 1) {
        this.scene.remove(f.mesh);
        this.impactFlash = null;
      }
    }

    // Dust puffs
    for (let i = this.dustList.length - 1; i >= 0; i--) {
      const d = this.dustList[i];
      d.age += dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.vel.y -= 1.8 * dt;
      d.mesh.material.opacity = Math.max(0, 0.85 * (1 - d.age / d.life));
      d.mesh.scale.setScalar(0.6 + d.age * 2.2);
      if (d.age >= d.life) {
        this.scene.remove(d.mesh);
        this.dustList.splice(i, 1);
      }
    }

    // Physics for shattered stone boulders & severed helmets/swords
    for (const d of this.debrisList) {
      if (d.settled) continue;
      d.age += dt;
      d.vel.y -= 14.0 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      d.mesh.rotation.z += d.rotVel.z * dt;

      const groundY =
        Math.abs(d.mesh.position.x) < 4.35 && Math.abs(d.mesh.position.z) < 4.35
          ? 0.05
          : -0.39;
      if (d.mesh.position.y < groundY) {
        d.mesh.position.y = groundY;
        d.vel.y *= -0.35;
        d.vel.x *= 0.6;
        d.vel.z *= 0.6;
        d.rotVel.multiplyScalar(0.55);
        if (Math.abs(d.vel.y) < 0.24 && d.age > 0.65) {
          d.settled = true;
        }
      }
    }

    // Sparks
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

    // Expanding floor dust shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const p = sw.age / sw.life;
      const scale = 1 + p * 5.4;
      sw.mesh.scale.set(scale, scale, 1);
      sw.mesh.material.opacity = Math.max(0, 0.85 * (1 - p));
      if (sw.age >= sw.life) {
        this.scene.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      }
    }

    // Impact camera shake!
    if (this.shakeIntensity > 0.004) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= 0.84;
    }

    // Cinematic FOV punch on the decisive blow!
    if (this.fovKick > 0.05) {
      this.camera.fov = 45 + this.fovKick;
      this.camera.updateProjectionMatrix();
      this.fovKick *= 0.82;
    } else if (Math.abs(this.camera.fov - 45) > 0.01) {
      this.camera.fov = 45;
      this.camera.updateProjectionMatrix();
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new WizardsChessGame();
});
