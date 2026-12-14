import * as THREE from 'three';

function createCarvedStoneTexture(baseHex, darkHex, crackHex) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(1, darkHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Heavy ancient stone pores & chisel marks
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2.5 + 0.4;
    ctx.fillStyle = Math.random() > 0.48 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.11)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Battle scars & weathered cracks
  ctx.strokeStyle = crackHex;
  for (let i = 0; i < 24; i++) {
    ctx.lineWidth = Math.random() * 1.8 + 0.5;
    ctx.beginPath();
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (Math.random() - 0.5) * 42;
      y += (Math.random() - 0.5) * 42;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

let sharedMats = null;

export function getPieceMaterials() {
  if (sharedMats) return sharedMats;

  // Authentic Sorcerer's Stone colors: weathered ivory limestone vs dark volcanic basalt/obsidian!
  const whiteTex = createCarvedStoneTexture('#dcd4c4', '#b8ad99', 'rgba(70,60,48,0.22)');
  const blackTex = createCarvedStoneTexture('#2c3038', '#171a20', 'rgba(170,185,210,0.15)');

  sharedMats = {
    wMain: new THREE.MeshStandardMaterial({
      map: whiteTex,
      bumpMap: whiteTex,
      bumpScale: 0.045,
      roughness: 0.68,
      metalness: 0.08,
    }),
    wAccent: new THREE.MeshStandardMaterial({
      color: 0xa89267,
      map: whiteTex,
      bumpMap: whiteTex,
      bumpScale: 0.03,
      roughness: 0.52,
      metalness: 0.35,
    }),
    wWeapon: new THREE.MeshStandardMaterial({
      color: 0xd8dce3,
      roughness: 0.32,
      metalness: 0.78,
    }),
    wEyes: new THREE.MeshBasicMaterial({ color: 0xffe49e }),

    bMain: new THREE.MeshStandardMaterial({
      map: blackTex,
      bumpMap: blackTex,
      bumpScale: 0.05,
      roughness: 0.56,
      metalness: 0.24,
    }),
    bAccent: new THREE.MeshStandardMaterial({
      color: 0x594a38,
      map: blackTex,
      bumpMap: blackTex,
      bumpScale: 0.03,
      roughness: 0.48,
      metalness: 0.45,
    }),
    bWeapon: new THREE.MeshStandardMaterial({
      color: 0x7c8594,
      roughness: 0.3,
      metalness: 0.85,
    }),
    bEyes: new THREE.MeshBasicMaterial({ color: 0xff6b2b }),
  };
  return sharedMats;
}

function makeBroadsword(weaponMat, accentMat, scale = 1) {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.065 * scale, 0.82 * scale, 0.022 * scale),
    weaponMat
  );
  blade.position.y = 0.41 * scale;
  blade.castShadow = true;

  const fuller = new THREE.Mesh(
    new THREE.BoxGeometry(0.022 * scale, 0.65 * scale, 0.026 * scale),
    accentMat
  );
  fuller.position.y = 0.36 * scale;

  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.048 * scale, 0.15 * scale, 4),
    weaponMat
  );
  tip.position.y = 0.89 * scale;
  tip.rotation.y = Math.PI / 4;

  const crossguard = new THREE.Mesh(
    new THREE.BoxGeometry(0.26 * scale, 0.048 * scale, 0.06 * scale),
    accentMat
  );
  crossguard.position.y = 0.02 * scale;

  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025 * scale, 0.028 * scale, 0.18 * scale, 8),
    accentMat
  );
  grip.position.y = -0.09 * scale;

  const pommel = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.045 * scale, 0),
    accentMat
  );
  pommel.position.y = -0.19 * scale;

  g.add(blade, fuller, tip, crossguard, grip, pommel);
  return g;
}

function makeBattleAxe(weaponMat, accentMat, scale = 1) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026 * scale, 0.03 * scale, 1.05 * scale, 8),
    accentMat
  );
  pole.position.y = 0.42 * scale;
  pole.castShadow = true;

  const bladeR = new THREE.Mesh(
    new THREE.BoxGeometry(0.035 * scale, 0.3 * scale, 0.24 * scale),
    weaponMat
  );
  bladeR.position.set(0, 0.78 * scale, 0.12 * scale);
  bladeR.castShadow = true;

  const bladeL = new THREE.Mesh(
    new THREE.BoxGeometry(0.035 * scale, 0.24 * scale, 0.18 * scale),
    weaponMat
  );
  bladeL.position.set(0, 0.78 * scale, -0.1 * scale);

  const spike = new THREE.Mesh(
    new THREE.ConeGeometry(0.035 * scale, 0.18 * scale, 6),
    weaponMat
  );
  spike.position.y = 1.02 * scale;

  g.add(pole, bladeR, bladeL, spike);
  return g;
}


const TAG_HEIGHT = { p: 1.18, r: 1.9, n: 2.2, b: 2.1, q: 2.15, k: 2.25 };
const SHORT_NAME = {
  p: 'سرباز', r: 'رخ 🏰', n: 'شوالیه 🐴', b: 'فیل 🧙‍♂️', q: 'وزیر 👑', k: 'شاه ⚜️'
};
const tagCache = new Map();

function makePieceTagCanvas(shortName) {
  const w = 256, h = 72;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const r = 26;
  // rounded pill background
  ctx.fillStyle = 'rgba(6, 8, 14, 0.72)';
  ctx.beginPath();
  ctx.moveTo(r, 4);
  ctx.lineTo(w - r, 4);
  ctx.arcTo(w - 4, 4, w - 4, 4 + r, r);
  ctx.lineTo(w - 4, h - 4 - r);
  ctx.arcTo(w - 4, h - 4, w - r, h - 4, r);
  ctx.lineTo(r, h - 4);
  ctx.arcTo(4, h - 4, 4, h - 4 - r, r);
  ctx.lineTo(4, 4 + r);
  ctx.arcTo(4, 4, r, 4, r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.88)';
  ctx.lineWidth = 4;
  ctx.stroke();
  // text (right-to-left)
  ctx.font = 'bold 34px Tahoma, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff4d6';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.fillText(shortName, w / 2, h / 2 + 1);
  return canvas;
}

function makePieceTag(shortName) {
  const key = shortName;
  if (!tagCache.has(key)) {
    const canvas = makePieceTagCanvas(shortName);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tagCache.set(key, tex);
  }
  const mat = new THREE.SpriteMaterial({
    map: tagCache.get(key),
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const spr = new THREE.Sprite(mat);
  spr.scale.set(1.55, 0.44, 1);
  spr.renderOrder = 999;
  return spr;
}

function addPieceTag(root, type, color) {
  const short = SHORT_NAME[type] || type;
  const spr = makePieceTag(short);
  const height = TAG_HEIGHT[type] || 1.8;
  spr.position.set(0, height, 0);
  root.add(spr);
  root.userData.tagSprite = spr;
  return spr;
}

// Builds authentic medieval Lewis-chessmen / Sorcerer's Stone style stone statues with articulated arms!
export function createWarriorPiece(type, color) {
  const mats = getPieceMaterials();
  const mainMat = color === 'w' ? mats.wMain : mats.bMain;
  const accentMat = color === 'w' ? mats.wAccent : mats.bAccent;
  const weaponMat = color === 'w' ? mats.wWeapon : mats.bWeapon;
  const eyeMat = color === 'w' ? mats.wEyes : mats.bEyes;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Heavy ancient carved stone plinth
  const plinth1 = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.45, 0.1, 8), mainMat);
  plinth1.position.y = 0.05;
  plinth1.castShadow = true;
  plinth1.receiveShadow = true;

  const plinth2 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.39, 0.08, 8), accentMat);
  plinth2.position.y = 0.13;
  plinth2.castShadow = true;

  bodyGroup.add(plinth1, plinth2);

  // White faces -Z (toward Black), Black faces +Z (toward White)
  const defaultFacing = color === 'w' ? Math.PI : 0;
  const statue = new THREE.Group();
  statue.rotation.y = defaultFacing;
  bodyGroup.add(statue);

  const rightArm = new THREE.Group();
  const leftArm = new THREE.Group();
  const headGroup = new THREE.Group();

  if (type === 'p') {
    // PAWN (Movie style!): Stocky medieval armored foot-soldier holding CROSSED Twin Broadswords in front of chest!
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.34, 8), mainMat);
    skirt.position.y = 0.33;
    skirt.castShadow = true;

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 0.26), mainMat);
    chest.position.y = 0.6;
    chest.castShadow = true;

    const pauldrons = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.28), accentMat);
    pauldrons.position.y = 0.72;
    pauldrons.castShadow = true;

    headGroup.position.set(0, 0.88, 0);
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 8), mainMat);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), accentMat);
    dome.position.y = 0.09;
    const visorSlit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.05), eyeMat);
    visorSlit.position.set(0, 0.02, 0.14);
    headGroup.add(helm, dome, visorSlit);

    // Crossed twin swords like the movie pawns!
    rightArm.position.set(0.24, 0.66, 0.12);
    const swordR = makeBroadsword(weaponMat, accentMat, 0.76);
    swordR.rotation.z = 0.42;
    swordR.rotation.x = 0.25;
    rightArm.add(swordR);

    leftArm.position.set(-0.24, 0.66, 0.12);
    const swordL = makeBroadsword(weaponMat, accentMat, 0.76);
    swordL.rotation.z = -0.42;
    swordL.rotation.x = 0.25;
    leftArm.add(swordL);

    statue.add(skirt, chest, pauldrons, headGroup, rightArm, leftArm);
  } else if (type === 'r') {
    // ROOK: Colossal Castle-Shield Berserker Warden (Lewis Chessmen style!) biting shield & wielding giant Battle-Axe!
    const towerBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.78, 0.44), mainMat);
    towerBody.position.y = 0.56;
    towerBody.castShadow = true;

    const battlements = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.52), accentMat);
    battlements.position.y = 1.02;
    battlements.castShadow = true;

    [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].forEach(([mx, mz]) => {
      const crenel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.14), mainMat);
      crenel.position.set(mx, 1.16, mz);
      crenel.castShadow = true;
      statue.add(crenel);
    });

    headGroup.position.set(0, 0.84, 0.18);
    const grimFace = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.14), mainMat);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.04), eyeMat);
    eyeL.position.set(-0.06, 0.04, 0.06);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.06;
    headGroup.add(grimFace, eyeL, eyeR);

    // Massive tower shield on left arm
    leftArm.position.set(-0.22, 0.58, 0.25);
    const towerShield = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.07), accentMat);
    towerShield.castShadow = true;
    leftArm.add(towerShield);

    // Giant Executioner Halberd/Axe on right arm
    rightArm.position.set(0.28, 0.68, 0.14);
    const axe = makeBattleAxe(weaponMat, accentMat, 0.98);
    axe.rotation.x = 0.28;
    rightArm.add(axe);

    statue.add(towerBody, battlements, headGroup, leftArm, rightArm);
  } else if (type === 'n') {
    // KNIGHT: Armored Warhorse rearing up + Heavy Plate-Armored Rider wielding Longsword & Kite Shield!
    const horseHaunch = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.54), mainMat);
    horseHaunch.position.set(0, 0.39, -0.04);
    horseHaunch.castShadow = true;

    const barding = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.58), accentMat);
    barding.position.set(0, 0.32, -0.04);

    const horseNeck = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.56, 0.28), mainMat);
    horseNeck.position.set(0, 0.74, 0.16);
    horseNeck.rotation.x = -0.36;
    horseNeck.castShadow = true;

    const horseHead = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.22, 0.4), mainMat);
    horseHead.position.set(0, 0.98, 0.3);
    horseHead.rotation.x = 0.38;
    horseHead.castShadow = true;

    const horseArmor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.36), accentMat);
    horseArmor.position.set(0, 1.05, 0.31);
    horseArmor.rotation.x = 0.38;

    // Armored Knight Rider
    const riderBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.4, 8), mainMat);
    riderBody.position.set(0, 0.78, -0.1);
    riderBody.castShadow = true;

    headGroup.position.set(0, 1.08, -0.1);
    const knightHelm = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 8), accentMat);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.14), eyeMat);
    visor.position.set(0, -0.03, 0.07);
    headGroup.add(knightHelm, visor);

    leftArm.position.set(-0.22, 0.8, -0.02);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.28), accentMat);
    leftArm.add(shield);

    rightArm.position.set(0.22, 0.84, -0.04);
    const sword = makeBroadsword(weaponMat, accentMat, 0.95);
    sword.rotation.x = 0.5;
    rightArm.add(sword);

    statue.add(horseHaunch, barding, horseNeck, horseHead, horseArmor, riderBody, headGroup, leftArm, rightArm);
  } else if (type === 'b') {
    // BISHOP: Tall Medieval War-Cleric with carved robes, tall Mitre & Heavy Iron War-Crosier / Mace!
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.34, 0.9, 10), mainMat);
    robe.position.y = 0.62;
    robe.castShadow = true;

    const stole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 0.31), accentMat);
    stole.position.set(0, 0.62, 0.03);

    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.28), accentMat);
    shoulders.position.y = 0.99;
    shoulders.castShadow = true;

    headGroup.position.set(0, 1.22, 0);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 10), mainMat);
    const mitre = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 6), accentMat);
    mitre.position.y = 0.24;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.06), eyeMat);
    eyes.position.set(0, 0.02, 0.11);
    headGroup.add(face, mitre, eyes);

    rightArm.position.set(0.24, 0.86, 0.1);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.15, 8), weaponMat);
    staff.position.y = 0.34;
    const maceHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), accentMat);
    maceHead.position.y = 0.95;
    rightArm.add(staff, maceHead);

    leftArm.position.set(-0.2, 0.82, 0.14);
    const tome = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.08), accentMat);
    tome.rotation.x = -0.4;
    leftArm.add(tome);

    statue.add(robe, stole, shoulders, headGroup, rightArm, leftArm);
  } else if (type === 'q') {
    // QUEEN (Exact HP Movie Terror!): Towering Armored Warrior-Queen with High Throne-Collar, Spiked Crown & Massive Executioner Greatsword!
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.37, 1.02, 12), mainMat);
    skirt.position.y = 0.68;
    skirt.castShadow = true;

    const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.18, 0.36, 10), accentMat);
    cuirass.position.y = 1.16;
    cuirass.castShadow = true;

    const pauldrons = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.28), mainMat);
    pauldrons.position.y = 1.28;
    pauldrons.castShadow = true;

    // Iconic movie high throne-back behind her shoulders
    const highBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.06), accentMat);
    highBack.position.set(0, 1.42, -0.15);
    highBack.castShadow = true;

    headGroup.position.set(0, 1.46, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), mainMat);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.18, 8), accentMat);
    crown.position.y = 0.15;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.06), eyeMat);
    eyes.position.set(0, 0.01, 0.13);
    headGroup.add(head, crown, eyes);

    rightArm.position.set(0.29, 1.14, 0.12);
    const greatsword = makeBroadsword(weaponMat, accentMat, 1.22);
    greatsword.rotation.x = 0.38;
    rightArm.add(greatsword);

    leftArm.position.set(-0.28, 1.12, 0.12);
    const scepter = makeBattleAxe(weaponMat, accentMat, 0.85);
    scepter.rotation.x = 0.35;
    leftArm.add(scepter);

    statue.add(skirt, cuirass, pauldrons, highBack, headGroup, rightArm, leftArm);
  } else if (type === 'k') {
    // KING: Giant Bearded Stone Monarch in heavy plate & royal mantle holding two-handed Royal Greatsword!
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.39, 1.08, 10), mainMat);
    robe.position.y = 0.71;
    robe.castShadow = true;

    const breastplate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.38, 0.34), accentMat);
    breastplate.position.y = 1.22;
    breastplate.castShadow = true;

    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.98, 0.08), accentMat);
    cape.position.set(0, 0.84, -0.18);
    cape.castShadow = true;

    headGroup.position.set(0, 1.54, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), mainMat);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 6), mainMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.18, 0.06);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.2, 8), accentMat);
    crown.position.y = 0.22;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), weaponMat);
    crossV.position.y = 0.39;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), weaponMat);
    crossH.position.y = 0.4;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.06), eyeMat);
    eyes.position.set(0, 0.03, 0.12);
    headGroup.add(head, beard, crown, crossV, crossH, eyes);

    rightArm.position.set(0.28, 1.18, 0.16);
    const royalSword = makeBroadsword(weaponMat, accentMat, 1.25);
    royalSword.rotation.x = 0.22;
    rightArm.add(royalSword);

    leftArm.position.set(-0.28, 1.12, 0.16);
    const royalShield = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 0.07), accentMat);
    royalShield.rotation.y = 0.25;
    leftArm.add(royalShield);

    statue.add(robe, breastplate, cape, headGroup, rightArm, leftArm);
  }

  const tagSprite = addPieceTag(root, type, color);

  root.userData = {
    type,
    color,
    statue,
    bodyGroup,
    rightArm,
    leftArm,
    headGroup,
    weaponPivot: rightArm,
  };

  return root;
}
