import * as THREE from 'three';
import type { MovementState } from './types';

export interface ArticulatedCharacter {
  group: THREE.Group;
  contactShadow: THREE.Mesh;
  update: (
    dt: number,
    horizontalSpeed: number,
    maxSpeed: number,
    isGrounded: boolean,
    verticalVelocity: number,
    turnAngleDelta: number,
    groundY: number,
  ) => MovementState;
  dispose: () => void;
}

export function createArticulatedCharacter(
  contactShadowMaterial: THREE.MeshBasicMaterial,
): ArticulatedCharacter {
  const root = new THREE.Group();
  root.name = 'PlayerCharacter';

  // Local forward is +Z, character stands on y = 0 at bottom-center pivot
  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Calibrated PBR materials with >= 0.25 roughness contrast
  const jacketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#27435c'),
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const scarfMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c8643c'),
      roughness: 0.85,
      metalness: 0.0,
    }),
  );
  const trousersMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2c3038'),
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e2b696'),
      roughness: 0.62,
      metalness: 0.02,
    }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2f241d'),
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#6b4228'),
      roughness: 0.45,
      metalness: 0.08,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d6ae62'),
      roughness: 0.22,
      metalness: 0.9,
    }),
  );
  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#eceae4'),
      roughness: 0.42,
      metalness: 0.05,
    }),
  );
  const visorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#181c22'),
      roughness: 0.14,
      metalness: 0.75,
    }),
  );

  // 1. Pelvis / Hip Hub (center at y = 0.86)
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 0.86, 0);
  bodyRig.add(pelvisPivot);

  const pelvisMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.26)),
    trousersMat,
  );
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvisPivot.add(pelvisMesh);

  // Belt + Brass Buckle
  const beltMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.44, 0.06, 0.28)),
    leatherMat,
  );
  beltMesh.position.set(0, 0.07, 0);
  beltMesh.castShadow = true;
  pelvisPivot.add(beltMesh);

  const buckleMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.08, 0.065, 0.04)),
    brassMat,
  );
  buckleMesh.position.set(0, 0.07, 0.135);
  pelvisPivot.add(buckleMesh);

  // 2. Upper Torso & Jacket (pivots from pelvis)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.09, 0);
  pelvisPivot.add(torsoPivot);

  const chestMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.48, 0.48, 0.28)),
    jacketMat,
  );
  chestMesh.position.set(0, 0.24, 0);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torsoPivot.add(chestMesh);

  // Jacket lower flared hem
  const hemMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.27, 0.16, 12)),
    jacketMat,
  );
  hemMesh.scale.set(1.05, 1, 0.65);
  hemMesh.position.set(0, 0.02, 0);
  hemMesh.castShadow = true;
  torsoPivot.add(hemMesh);

  // Scarf / Collar Accent
  const scarfMesh = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.155, 0.055, 10, 20)),
    scarfMat,
  );
  scarfMesh.rotation.x = Math.PI / 2;
  scarfMesh.position.set(0, 0.49, 0.01);
  scarfMesh.castShadow = true;
  torsoPivot.add(scarfMesh);

  // Leather Backpack / Field Satchel on back (-Z)
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.26, -0.2);
  const packBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.36, 0.14)),
    leatherMat,
  );
  packBody.castShadow = true;
  packGroup.add(packBody);

  const packFlap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.34, 0.12, 0.155)),
    leatherMat,
  );
  packFlap.position.set(0, 0.13, -0.005);
  packFlap.castShadow = true;
  packGroup.add(packFlap);

  const packClasp = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.06, 0.05, 0.03)),
    brassMat,
  );
  packClasp.position.set(0, 0.08, -0.08);
  packGroup.add(packClasp);
  torsoPivot.add(packGroup);

  // 3. Head + Hair + Minimalist Visor Glasses
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.54, 0);
  torsoPivot.add(headPivot);

  const neckMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 12)),
    skinMat,
  );
  neckMesh.position.set(0, 0.02, 0);
  headPivot.add(neckMesh);

  const headMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.29, 0.28)),
    skinMat,
  );
  headMesh.position.set(0, 0.19, 0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Sculpted hair cap + side sweeps
  const hairTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.305, 0.11, 0.31)),
    hairMat,
  );
  hairTop.position.set(0, 0.31, -0.01);
  hairTop.castShadow = true;
  headPivot.add(hairTop);

  const hairBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.295, 0.19, 0.09)),
    hairMat,
  );
  hairBack.position.set(0, 0.2, -0.115);
  hairBack.castShadow = true;
  headPivot.add(hairBack);

  // Sunglasses / Visor facing +Z so orientation is unmistakably readable
  const sunglasses = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.23, 0.065, 0.04)),
    visorMat,
  );
  sunglasses.position.set(0, 0.21, 0.14);
  headPivot.add(sunglasses);

  const glassesBridge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.29, 0.02, 0.14)),
    brassMat,
  );
  glassesBridge.position.set(0, 0.22, 0.07);
  headPivot.add(glassesBridge);

  // 4. Articulated Arms (Left & Right)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.31, 0.43, 0);
    torsoPivot.add(shoulder);

    const upperArm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.068, 0.062, 0.28, 10)),
      jacketMat,
    );
    upperArm.position.set(0, -0.12, 0);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.058, 0.05, 0.24, 10)),
      jacketMat,
    );
    forearm.position.set(0, -0.11, 0);
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.056, 10, 10)),
      skinMat,
    );
    hand.position.set(0, -0.24, 0);
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // 5. Articulated Legs (Left & Right) with Thigh, Calf, Sneaker
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, -0.06, 0);
    pelvisPivot.add(hip);

    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.082, 0.072, 0.38, 10)),
      trousersMat,
    );
    thigh.position.set(0, -0.19, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.38, 0);
    hip.add(knee);

    const calf = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.068, 0.056, 0.36, 10)),
      trousersMat,
    );
    calf.position.set(0, -0.18, 0);
    calf.castShadow = true;
    knee.add(calf);

    const shoe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.135, 0.09, 0.24)),
      shoeMat,
    );
    shoe.position.set(0, -0.375, 0.045);
    shoe.castShadow = true;
    shoe.receiveShadow = true;
    knee.add(shoe);

    return { hip, knee };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  // 6. Soft Radial Contact Shadow Disc (grounded independently on floor height)
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.15, 1.15)),
    contactShadowMaterial,
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.02, 0);
  contactShadow.renderOrder = 1;

  // Animation state
  let walkPhase = 0;
  let idleTime = 0;
  let moveBlend = 0;
  let sprintBlend = 0;
  let airBlend = 0;
  let leanRoll = 0;

  const update = (
    dt: number,
    horizontalSpeed: number,
    maxSpeed: number,
    isGrounded: boolean,
    verticalVelocity: number,
    turnAngleDelta: number,
    groundY: number,
  ): MovementState => {
    const safeDt = Math.min(dt, 0.05);
    idleTime += safeDt;

    const targetMoveBlend = isGrounded ? THREE.MathUtils.clamp(horizontalSpeed / 1.4, 0, 1) : 0;
    const targetSprintBlend =
      isGrounded && horizontalSpeed > maxSpeed * 0.68
        ? THREE.MathUtils.clamp((horizontalSpeed - maxSpeed * 0.68) / (maxSpeed * 0.32), 0, 1)
        : 0;
    const targetAirBlend = isGrounded ? 0 : 1;

    moveBlend = THREE.MathUtils.damp(moveBlend, targetMoveBlend, 12, safeDt);
    sprintBlend = THREE.MathUtils.damp(sprintBlend, targetSprintBlend, 10, safeDt);
    airBlend = THREE.MathUtils.damp(airBlend, targetAirBlend, 14, safeDt);

    // Advance stride phase proportional to actual travel speed
    const strideFreq = 2.4 + sprintBlend * 0.75;
    walkPhase += horizontalSpeed * strideFreq * safeDt;

    // Banking lean when turning at speed
    const targetRoll = THREE.MathUtils.clamp(-turnAngleDelta * 0.45 * moveBlend, -0.22, 0.22);
    leanRoll = THREE.MathUtils.damp(leanRoll, targetRoll, 10, safeDt);

    const strideAmp = (0.58 + sprintBlend * 0.34) * moveBlend;
    const sinP = Math.sin(walkPhase);
    const cosP = Math.cos(walkPhase);

    // Idle breathing
    const idleBob = Math.sin(idleTime * 2.1) * 0.014 * (1 - moveBlend) * (1 - airBlend);
    const walkBob = Math.abs(sinP) * (0.045 + sprintBlend * 0.035) * moveBlend;

    pelvisPivot.position.y = 0.86 + idleBob + walkBob;
    bodyRig.rotation.z = leanRoll;

    // Forward torso lean when walking/sprinting or rising in jump
    const forwardLean =
      moveBlend * (0.08 + sprintBlend * 0.16) +
      airBlend * THREE.MathUtils.clamp(-verticalVelocity * 0.025, -0.14, 0.14);
    torsoPivot.rotation.x = THREE.MathUtils.damp(torsoPivot.rotation.x, forwardLean, 12, safeDt);
    torsoPivot.rotation.y = sinP * 0.09 * moveBlend;

    // Subtle head stabilization & idle glance
    headPivot.rotation.x = -torsoPivot.rotation.x * 0.55 + Math.sin(idleTime * 1.4) * 0.025 * (1 - moveBlend);
    headPivot.rotation.y =
      -torsoPivot.rotation.y * 0.5 + Math.sin(idleTime * 0.7) * 0.07 * (1 - moveBlend);

    // Legs (ground stride vs airborne tuck)
    const airLegLeft = -0.35 + THREE.MathUtils.clamp(verticalVelocity * 0.04, -0.2, 0.25);
    const airLegRight = 0.24;

    leftLeg.hip.rotation.x = THREE.MathUtils.lerp(sinP * strideAmp, airLegLeft, airBlend);
    rightLeg.hip.rotation.x = THREE.MathUtils.lerp(-sinP * strideAmp, airLegRight, airBlend);

    // Natural knee bend during swing back & airborne
    const leftKneeBend =
      THREE.MathUtils.lerp(Math.max(0, -cosP) * 0.65 * moveBlend, 0.65, airBlend);
    const rightKneeBend =
      THREE.MathUtils.lerp(Math.max(0, cosP) * 0.65 * moveBlend, 0.42, airBlend);
    leftLeg.knee.rotation.x = leftKneeBend;
    rightLeg.knee.rotation.x = rightKneeBend;

    // Arms (counter-swing to legs, gentle outward rest pose, lifted slightly in air)
    const armAmp = strideAmp * 0.82;
    const idleArmBreath = Math.sin(idleTime * 2.1 + 0.5) * 0.03 * (1 - moveBlend);
    leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(-sinP * armAmp, -0.45, airBlend);
    rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(sinP * armAmp, -0.45, airBlend);

    leftArm.shoulder.rotation.z = THREE.MathUtils.lerp(0.09 + idleArmBreath, 0.42, airBlend);
    rightArm.shoulder.rotation.z = THREE.MathUtils.lerp(-0.09 - idleArmBreath, -0.42, airBlend);

    leftArm.elbow.rotation.x = THREE.MathUtils.lerp(
      -0.18 - Math.max(0, sinP) * 0.45 * moveBlend,
      -0.65,
      airBlend,
    );
    rightArm.elbow.rotation.x = THREE.MathUtils.lerp(
      -0.18 - Math.max(0, -sinP) * 0.45 * moveBlend,
      -0.65,
      airBlend,
    );

    // Keep contact shadow pinned to ground beneath character
    const heightAboveGround = Math.max(0, root.position.y - groundY);
    contactShadow.position.set(root.position.x, groundY + 0.025, root.position.z);
    const shadowScale = THREE.MathUtils.clamp(1 - heightAboveGround * 0.18, 0.45, 1);
    contactShadow.scale.setScalar(shadowScale);
    contactShadowMaterial.opacity = THREE.MathUtils.clamp(0.46 - heightAboveGround * 0.14, 0.12, 0.46);

    if (!isGrounded) return 'airborne';
    if (horizontalSpeed > maxSpeed * 0.68) return 'sprint';
    if (horizontalSpeed > 0.25) return 'walk';
    return 'idle';
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    group: root,
    contactShadow,
    update,
    dispose,
  };
}
