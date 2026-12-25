(function () {
  'use strict';

  function createBird(THREE, scene) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    // Translucent opalescent white materials (fast on mobile & desktop)
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0xcfe2ff,
      emissiveIntensity: 0.42,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 0.85,
      iridescence: 0.65,
      iridescenceIOR: 1.35,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide
    });

    const featherMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7fbff,
      emissive: 0xd8ecff,
      emissiveIntensity: 0.48,
      roughness: 0.14,
      metalness: 0.04,
      transparent: true,
      opacity: 0.66,
      side: THREE.DoubleSide
    });

    const innerGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfff8e8,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Sleek sculpted torso (facing -Z forward)
    const torsoGeo = new THREE.SphereGeometry(0.42, 20, 16);
    torsoGeo.scale(0.88, 0.72, 2.35);
    const torso = new THREE.Mesh(torsoGeo, bodyMat);
    bodyGroup.add(torso);

    // Inner translucent light heart
    const heartGeo = new THREE.SphereGeometry(0.24, 14, 12);
    heartGeo.scale(0.85, 0.75, 1.85);
    const heart = new THREE.Mesh(heartGeo, innerGlowMat);
    bodyGroup.add(heart);

    // Subtle neck & head
    const neckGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.55, 12);
    neckGeo.rotateX(Math.PI * 0.42);
    const neck = new THREE.Mesh(neckGeo, bodyMat);
    neck.position.set(0, 0.14, -0.92);
    bodyGroup.add(neck);

    const headGeo = new THREE.SphereGeometry(0.22, 16, 14);
    headGeo.scale(0.88, 0.85, 1.15);
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.position.set(0, 0.24, -1.24);
    bodyGroup.add(head);

    const beakGeo = new THREE.ConeGeometry(0.065, 0.34, 8);
    beakGeo.rotateX(-Math.PI * 0.5);
    const beak = new THREE.Mesh(beakGeo, featherMat);
    beak.position.set(0, 0.21, -1.56);
    bodyGroup.add(beak);

    // Articulated Tail (5 overlapping translucent feathers)
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.02, 0.86);
    bodyGroup.add(tailPivot);

    const tailAngles = [-0.32, -0.16, 0, 0.16, 0.32];
    const tailLengths = [0.95, 1.15, 1.28, 1.15, 0.95];
    for (let i = 0; i < tailAngles.length; i++) {
      const fGeo = new THREE.ConeGeometry(0.14, tailLengths[i], 4);
      fGeo.scale(1.0, 1.0, 0.12);
      fGeo.rotateX(Math.PI * 0.5);
      const f = new THREE.Mesh(fGeo, featherMat);
      f.position.set(Math.sin(tailAngles[i]) * 0.48, 0, tailLengths[i] * 0.45);
      f.rotation.y = tailAngles[i];
      tailPivot.add(f);
    }

    // Build 2-joint articulated wing helper
    function buildWing(side) {
      // side: -1 left, +1 right
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.24, 0.08, -0.15);

      // Inner wing plane (swept gracefully)
      const innerShape = new THREE.Shape();
      innerShape.moveTo(0, 0.42);
      innerShape.quadraticCurveTo(0.85, 0.34, 1.55, 0.18);
      innerShape.lineTo(1.48, -0.46);
      innerShape.quadraticCurveTo(0.75, -0.56, 0, -0.34);
      innerShape.closePath();

      const innerGeo = new THREE.ShapeGeometry(innerShape, 8);
      innerGeo.rotateX(-Math.PI / 2);
      if (side < 0) innerGeo.scale(-1, 1, 1);
      const innerMesh = new THREE.Mesh(innerGeo, bodyMat);
      shoulder.add(innerMesh);

      // Secondary feathers along inner trailing edge
      for (let i = 0; i < 4; i++) {
        const sGeo = new THREE.ConeGeometry(0.12, 0.72, 4);
        sGeo.scale(1, 1, 0.1);
        sGeo.rotateX(Math.PI * 0.5);
        const sm = new THREE.Mesh(sGeo, featherMat);
        sm.position.set(side * (0.35 + i * 0.33), -0.01, 0.48);
        sm.rotation.y = side * -0.1;
        shoulder.add(sm);
      }

      // Outer wrist joint
      const wrist = new THREE.Group();
      wrist.position.set(side * 1.48, 0.0, -0.04);
      shoulder.add(wrist);

      // Outer wing membrane
      const outerShape = new THREE.Shape();
      outerShape.moveTo(0, 0.22);
      outerShape.quadraticCurveTo(0.78, 0.14, 1.55, -0.18);
      outerShape.lineTo(1.18, -0.45);
      outerShape.quadraticCurveTo(0.55, -0.44, 0, -0.38);
      outerShape.closePath();

      const outerGeo = new THREE.ShapeGeometry(outerShape, 8);
      outerGeo.rotateX(-Math.PI / 2);
      if (side < 0) outerGeo.scale(-1, 1, 1);
      const outerMesh = new THREE.Mesh(outerGeo, featherMat);
      wrist.add(outerMesh);

      // 5 fanned primary feather blades
      for (let i = 0; i < 5; i++) {
        const len = 0.75 + i * 0.14;
        const pGeo = new THREE.ConeGeometry(0.095, len, 4);
        pGeo.scale(1.0, 1.0, 0.09);
        pGeo.rotateZ(side * -Math.PI * 0.5);
        const pm = new THREE.Mesh(pGeo, featherMat);
        const spread = -0.35 + i * 0.15;
        pm.position.set(side * (0.65 + i * 0.19), 0, -0.04 + i * 0.13);
        pm.rotation.y = side * spread;
        wrist.add(pm);
      }

      // Tip marker for particle trail
      const tipMarker = new THREE.Object3D();
      tipMarker.position.set(side * 1.55, 0, 0.12);
      wrist.add(tipMarker);

      return { shoulder, wrist, tipMarker };
    }

    const leftWing = buildWing(-1);
    const rightWing = buildWing(1);
    bodyGroup.add(leftWing.shoulder);
    bodyGroup.add(rightWing.shoulder);

    // Soft local halo light on the bird so nearby mushrooms & mist shimmer gently
    const birdLight = new THREE.PointLight(0xeef6ff, 1.6, 22, 1.5);
    birdLight.position.set(0, 0.5, 0);
    bodyGroup.add(birdLight);

    // Wingtip translucent spore trail in world space
    const TRAIL_COUNT = 120;
    const trailPositions = new Float32Array(TRAIL_COUNT * 3);
    const trailAges = new Float32Array(TRAIL_COUNT);
    const trailColors = new Float32Array(TRAIL_COUNT * 3);
    for (let i = 0; i < TRAIL_COUNT; i++) {
      trailAges[i] = 99;
      trailPositions[i * 3 + 1] = -9999;
    }

    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));

    const trailMat = new THREE.PointsMaterial({
      size: 0.7,
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const trailPoints = new THREE.Points(trailGeo, trailMat);
    trailPoints.frustumCulled = false;
    scene.add(trailPoints);

    let trailCursor = 0;
    let trailSpawnAccum = 0;

    // Animation state
    let flapPhase = 0;
    let prevSin = 0;
    let currentBank = 0;
    let currentPitchVis = 0;
    let currentFlapAmp = 0.55;
    let glideBlend = 0;

    const tmpL = new THREE.Vector3();
    const tmpR = new THREE.Vector3();

    function resetTrail() {
      for (let i = 0; i < TRAIL_COUNT; i++) {
        trailAges[i] = 99;
        trailPositions[i * 3 + 1] = -9999;
        trailColors[i * 3] = 0;
        trailColors[i * 3 + 1] = 0;
        trailColors[i * 3 + 2] = 0;
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.color.needsUpdate = true;
    }

    function spawnTrailPoint(pos, boostGlow) {
      const idx = trailCursor % TRAIL_COUNT;
      trailCursor++;
      trailPositions[idx * 3] = pos.x + (Math.random() - 0.5) * 0.14;
      trailPositions[idx * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.14;
      trailPositions[idx * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.14;
      trailAges[idx] = 0;
      // Opalescent white-gold/cyan shimmer during boost
      if (boostGlow > 0.35) {
        trailColors[idx * 3] = 0.85 + Math.random() * 0.15;
        trailColors[idx * 3 + 1] = 0.88 + Math.random() * 0.12;
        trailColors[idx * 3 + 2] = 1.0;
      } else {
        trailColors[idx * 3] = 0.86;
        trailColors[idx * 3 + 1] = 0.92;
        trailColors[idx * 3 + 2] = 1.0;
      }
    }

    function update(dt, params) {
      const speedNorm = params.speedNorm || 0.45; // 0 (glide) .. 1 (boost/hoop)
      const isGliding = Boolean(params.isGliding);
      const turnRate = params.turnRate || 0;
      const pitchRate = params.pitchRate || 0;
      const boostBurst = params.boostBurst || 0;
      const effectsIntensity = params.effectsIntensity !== undefined ? params.effectsIntensity : 0.75;
      const onFlap = params.onFlap;

      // Smoothly blend into serene soaring when gliding
      const targetGlide = isGliding ? 1.0 : 0.0;
      glideBlend += (targetGlide - glideBlend) * Math.min(1, dt * 6.0);

      // Wingbeat speed and stroke depth increase markedly with speed
      const flapFreq = (2.8 + speedNorm * 4.9 + boostBurst * 2.1) * (1 - glideBlend * 0.78);
      const targetAmp = (0.46 + speedNorm * 0.52 + boostBurst * 0.24) * (1 - glideBlend * 0.88);
      currentFlapAmp += (targetAmp - currentFlapAmp) * Math.min(1, dt * 7.5);

      flapPhase += dt * flapFreq * Math.PI * 2;
      const s = Math.sin(flapPhase);
      const c = Math.cos(flapPhase);

      // Trigger subtle wingbeat whoosh on strong downstrokes
      if (!isGliding && prevSin >= 0 && s < 0 && onFlap) {
        onFlap(Math.min(1, speedNorm + boostBurst * 0.5));
      }
      prevSin = s;

      // Shoulder flap + gentle upward soaring dihedral when gliding
      const dihedral = 0.14 * glideBlend;
      const shoulderAngle = s * currentFlapAmp + dihedral;
      // Wrist trails shoulder phase by ~55 degrees for fluid bird-wing whip
      const wristAngle = Math.sin(flapPhase - 0.95) * (currentFlapAmp * 0.72) - 0.08 * glideBlend;

      leftWing.shoulder.rotation.z = -shoulderAngle;
      leftWing.wrist.rotation.z = -wristAngle;
      rightWing.shoulder.rotation.z = shoulderAngle;
      rightWing.wrist.rotation.z = wristAngle;

      // Subtle vertical bob opposite wing downstroke
      bodyGroup.position.y = -s * currentFlapAmp * 0.11;

      // Bank naturally into turns!
      const targetBank = Math.max(-0.82, Math.min(0.82, -turnRate * 0.72));
      currentBank += (targetBank - currentBank) * Math.min(1, dt * 7.0);
      bodyGroup.rotation.z = currentBank;

      // Subtle pitch expression + tail fan
      const targetPitchVis = Math.max(-0.28, Math.min(0.28, pitchRate * 0.22));
      currentPitchVis += (targetPitchVis - currentPitchVis) * Math.min(1, dt * 7.0);
      bodyGroup.rotation.x = currentPitchVis;
      tailPivot.rotation.x = -currentPitchVis * 0.85 - s * 0.06;
      const tailSpread = 1.0 + glideBlend * 0.24;
      tailPivot.scale.set(tailSpread, 1, 1);

      // Gentle glow intensification during speed bursts
      innerGlowMat.opacity = 0.44 + boostBurst * 0.35 + speedNorm * 0.12;
      bodyMat.emissiveIntensity = 0.38 + boostBurst * 0.35;

      // Wingtip luminous trail
      trailMat.opacity = (0.28 + effectsIntensity * 0.42) * (0.8 + boostBurst * 0.4);
      trailSpawnAccum += dt * (18 + speedNorm * 24 + boostBurst * 20);
      if (trailSpawnAccum >= 1) {
        trailSpawnAccum = 0;
        leftWing.tipMarker.getWorldPosition(tmpL);
        rightWing.tipMarker.getWorldPosition(tmpR);
        spawnTrailPoint(tmpL, boostBurst);
        spawnTrailPoint(tmpR, boostBurst);
      }

      // Fade trail particles gently
      for (let i = 0; i < TRAIL_COUNT; i++) {
        if (trailAges[i] < 1.6) {
          trailAges[i] += dt;
          const fade = Math.max(0, 1 - trailAges[i] / 1.55);
          trailColors[i * 3] *= 0.965;
          trailColors[i * 3 + 1] *= 0.968;
          trailColors[i * 3 + 2] *= 0.975;
          if (fade <= 0.02) {
            trailPositions[i * 3 + 1] = -9999;
          }
        }
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.color.needsUpdate = true;
    }

    scene.add(root);

    return {
      root,
      bodyGroup,
      update,
      resetTrail
    };
  }

  window.MirrorsBird = { createBird };
})();
