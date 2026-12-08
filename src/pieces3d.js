import * as THREE from 'three';

// Procedural bumped stone texture so warrior statues look carved from ancient Hogwarts granite/marble
function createStoneTexture(baseHex, veinHex) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle stone grain & battle scratches
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2.4 + 0.5;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = veinHex;
  for (let i = 0; i < 18; i++) {
    ctx.lineWidth = Math.random() * 1.5 + 0.4;
    ctx.beginPath();
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 45;
      y += (Math.random() - 0.5) * 45;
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

  const whiteTex = createStoneTexture('#d8d2c5', 'rgba(90,82,70,0.18)');
  const blackTex = createStoneTexture('#2a2d34', 'rgba(160,175,200,0.12)');

  sharedMats = {
    wMain: new THREE.MeshStandardMaterial({
      map: whiteTex,
      bumpMap: whiteTex,
      bumpScale: 0.03,
      roughness: 0.58,
      metalness: 0.12,
    }),
    wAccent: new THREE.MeshStandardMaterial({
      color: 0xc9a24b,
      roughness: 0.35,
      metalness: 0.72,
    }),
    wWeapon: new THREE.MeshStandardMaterial({
      color: 0xe6e8ee,
      roughness: 0.25,
      metalness: 0.85,
    }),
    bMain: new THREE.MeshStandardMaterial({
      map: blackTex,
      bumpMap: blackTex,
      bumpScale: 0.04,
      roughness: 0.48,
      metalness: 0.28,
    }),
    bAccent: new THREE.MeshStandardMaterial({
      color: 0x8f5b28,
      roughness: 0.4,
      metalness: 0.68,
    }),
    bWeapon: new THREE.MeshStandardMaterial({
      color: 0x9aa4b4,
      roughness: 0.28,
      metalness: 0.88,
    }),
    heroRonGlow: new THREE.MeshStandardMaterial({
      color: 0xff7b29,
      emissive: 0xff5500,
      emissiveIntensity: 0.55,
      roughness: 0.4,
    }),
    heroHarryGlow: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.4,
    }),
  };
  return sharedMats;
}

function makeSword(weaponMat, accentMat, scale = 1) {
  const sword = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05 * scale, 0.72 * scale, 0.018 * scale), weaponMat);
  blade.position.y = 0.36 * scale;
  blade.castShadow = true;

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036 * scale, 0.12 * scale, 4), weaponMat);
  tip.position.y = 0.78 * scale;
  tip.rotation.y = Math.PI / 4;

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22 * scale, 0.04 * scale, 0.05 * scale), accentMat);
  guard.position.y = 0.02 * scale;

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * scale, 0.022 * scale, 0.16 * scale, 8), accentMat);
  hilt.position.y = -0.08 * scale;

  sword.add(blade, tip, guard, hilt);
  return sword;
}

// Creates an armored Wizard's Chess statue with weaponArm for combat animations!
export function createWarriorPiece(type, color, heroTag = null) {
  const mats = getPieceMaterials();
  const mainMat = color === 'w' ? mats.wMain : mats.bMain;
  const accentMat = color === 'w' ? mats.wAccent : mats.bAccent;
  const weaponMat = color === 'w' ? mats.wWeapon : mats.bWeapon;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Heavy carved octagonal stone pedestal
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.43, 0.11, 8), mainMat);
  base1.position.y = 0.055;
  base1.castShadow = true;
  base1.receiveShadow = true;

  const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.37, 0.07, 8), accentMat);
  baseRing.position.y = 0.14;
  baseRing.castShadow = true;

  bodyGroup.add(base1, baseRing);

  // Facing direction: White faces -Z (toward Black), Black faces +Z (toward White)
  const facing = color === 'w' ? Math.PI : 0;
  const statue = new THREE.Group();
  statue.rotation.y = facing;
  bodyGroup.add(statue);

  let weaponPivot = new THREE.Group();

  if (type === 'p') {
    // PAWN: Armored foot-soldier kneeling/standing with dual/crossed broadsword & shield
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.48, 8), mainMat);
    torso.position.y = 0.41;
    torso.castShadow = true;

    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.25), mainMat);
    shoulders.position.y = 0.62;
    shoulders.castShadow = true;

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mainMat);
    helmet.position.y = 0.8;
    helmet.castShadow = true;

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.18), accentMat);
    visor.position.set(0, 0.79, 0.08);

    // Shield on left
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.05), accentMat);
    shield.position.set(-0.2, 0.5, 0.17);
    shield.rotation.y = 0.3;
    shield.castShadow = true;

    // Weapon arm on right
    weaponPivot.position.set(0.22, 0.58, 0.08);
    const sword = makeSword(weaponMat, accentMat, 0.78);
    sword.rotation.x = 0.35;
    weaponPivot.add(sword);

    statue.add(torso, shoulders, helmet, visor, shield, weaponPivot);
  } else if (type === 'r') {
    // ROOK (Hermione's piece): Giant siege tower guardian with battlements & war-hammer/halberd
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.46), mainMat);
    tower.position.y = 0.56;
    tower.castShadow = true;

    const topCrown = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.54), mainMat);
    topCrown.position.y = 1.02;
    topCrown.castShadow = true;

    // 4 Battlement merlons
    const offsets = [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]];
    offsets.forEach(([ox, oz]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), accentMat);
      m.position.set(ox, 1.16, oz);
      m.castShadow = true;
      statue.add(m);
    });

    // Grim carved face visor in front of tower
    const facePlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.08), accentMat);
    facePlate.position.set(0, 0.78, 0.22);

    weaponPivot.position.set(0.28, 0.72, 0.1);
    const axePole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8), weaponMat);
    axePole.position.y = 0.35;
    const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.28), weaponMat);
    axeHead.position.set(0, 0.7, 0.1);
    weaponPivot.add(axePole, axeHead);

    statue.add(tower, topCrown, facePlate, weaponPivot);
  } else if (type === 'n') {
    // KNIGHT (Ron Weasley's steed!): Rearing armored warhorse + mounted knight rider with lance/sword
    const horseBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.52), mainMat);
    horseBase.position.set(0, 0.38, -0.03);
    horseBase.castShadow = true;

    const horseNeck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.26), mainMat);
    horseNeck.position.set(0, 0.72, 0.14);
    horseNeck.rotation.x = -0.35;
    horseNeck.castShadow = true;

    const horseHead = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.38), mainMat);
    horseHead.position.set(0, 0.96, 0.28);
    horseHead.rotation.x = 0.35;
    horseHead.castShadow = true;

    const chanfron = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.08, 0.32), accentMat);
    chanfron.position.set(0, 1.02, 0.3);
    chanfron.rotation.x = 0.35;

    // Rider (Ron in HP mode!)
    const riderMat = heroTag === 'ron' ? mats.heroRonGlow : mainMat;
    const riderTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.38, 8), riderMat);
    riderTorso.position.set(0, 0.76, -0.08);
    riderTorso.castShadow = true;

    const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), riderMat);
    riderHead.position.set(0, 1.03, -0.08);

    weaponPivot.position.set(0.2, 0.82, -0.04);
    const sword = makeSword(weaponMat, accentMat, 0.92);
    sword.rotation.x = 0.55;
    weaponPivot.add(sword);

    statue.add(horseBase, horseNeck, horseHead, chanfron, riderTorso, riderHead, weaponPivot);
  } else if (type === 'b') {
    // BISHOP (Harry Potter's piece!): Tall robed battle-cleric with mitre & glowing war-staff
    const bMat = heroTag === 'harry' ? mats.heroHarryGlow : mainMat;
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, 0.86, 10), bMat);
    robe.position.y = 0.6;
    robe.castShadow = true;

    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.26), accentMat);
    cape.position.y = 0.95;
    cape.castShadow = true;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bMat);
    head.position.y = 1.14;

    const mitre = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.28, 6), accentMat);
    mitre.position.y = 1.34;
    mitre.castShadow = true;

    weaponPivot.position.set(0.22, 0.78, 0.08);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 8), weaponMat);
    staff.position.y = 0.32;
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.09, 0),
      heroTag === 'harry' ? mats.heroHarryGlow : accentMat
    );
    orb.position.y = 0.88;
    weaponPivot.add(staff, orb);

    statue.add(robe, cape, head, mitre, weaponPivot);
  } else if (type === 'q') {
    // QUEEN (The terrifying White Queen from HP1!): Tall armored Valkyrie/Empress with spiked crown & giant greatsword
    const gown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 0.98, 12), mainMat);
    gown.position.y = 0.66;
    gown.castShadow = true;

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.17, 0.32, 10), mainMat);
    chest.position.y = 1.12;
    chest.castShadow = true;

    const pauldrons = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.26), accentMat);
    pauldrons.position.y = 1.22;
    pauldrons.castShadow = true;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), mainMat);
    head.position.y = 1.4;

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.16, 8, 1, true), accentMat);
    crown.position.y = 1.54;
    crown.material.side = THREE.DoubleSide;

    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), weaponMat);
    crownGem.position.y = 1.63;

    // Throne-back / high collar like in the movie!
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.35, 0.05), mainMat);
    collar.position.set(0, 1.38, -0.14);

    weaponPivot.position.set(0.26, 1.08, 0.12);
    const greatsword = makeSword(weaponMat, accentMat, 1.18);
    greatsword.rotation.x = 0.4;
    weaponPivot.add(greatsword);

    statue.add(gown, chest, pauldrons, head, crown, crownGem, collar, weaponPivot);
  } else if (type === 'k') {
    // KING: Towering monarch warrior holding royal broadsword (which drops on Checkmate!)
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 1.05, 10), mainMat);
    robe.position.y = 0.7;
    robe.castShadow = true;

    const armor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.32), mainMat);
    armor.position.y = 1.18;
    armor.castShadow = true;

    const mantle = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.34), accentMat);
    mantle.position.y = 1.32;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), mainMat);
    head.position.y = 1.5;

    // Tall Royal Crown + Cross
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.18, 8), accentMat);
    crown.position.y = 1.72;

    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), accentMat);
    crossV.position.y = 1.9;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), accentMat);
    crossH.position.y = 1.92;

    weaponPivot.position.set(0.27, 1.12, 0.14);
    const kingSword = makeSword(weaponMat, accentMat, 1.15);
    kingSword.rotation.x = 0.25;
    weaponPivot.add(kingSword);

    statue.add(robe, armor, mantle, head, crown, crossV, crossH, weaponPivot);
  }

  root.userData = {
    type,
    color,
    heroTag,
    statue,
    weaponPivot,
    bodyGroup,
  };

  return root;
}
