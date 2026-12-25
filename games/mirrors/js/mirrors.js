(function () {
  'use strict';

  function createHallOfMirrors(THREE, Dioramas) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x160a34);
    scene.fog = new THREE.Fog(0x1b0d46, 11, 40);

    const camera = new THREE.PerspectiveCamera(52, 1.6, 0.1, 420);

    // Living fractal kaleidoscope sky dome surrounding the Hall of Mirrors!
    const skyPack = window.MirrorsWorld.createKaleidoscopeSkyMaterial(THREE, 12.0);
    const hallSkyUniforms = skyPack.uniforms;
    const hallSky = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 24), skyPack.material);
    scene.add(hallSky);

    // Lighting rig tuned dynamically per Time Code style
    const ambientLight = new THREE.HemisphereLight(0xf2e9ff, 0x3a2080, 1.05);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff4dd, 1.55);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0x2ff3e0, 1.15, 28);
    fillLight.position.set(-5.5, 4.5, -4);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xff5fb8, 1.1, 28);
    rimLight.position.set(5, 4, -5);
    scene.add(rimLight);

    // --- HEXAGONAL GOLD-TRIMMED MIRROR PLINTH ---
    const plinthGeo = new THREE.CylinderGeometry(3.85, 3.85, 0.2, 6);
    const plinthMat = new THREE.MeshPhysicalMaterial({
      color: 0x3f247a,
      emissive: 0x1b0d40,
      emissiveIntensity: 0.4,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.72
    });
    const goldEdgeMat = new THREE.LineBasicMaterial({
      color: 0xffd84d,
      transparent: true,
      opacity: 0.9
    });
    const plinthEdgesGeo = new THREE.EdgesGeometry(plinthGeo);

    function makeHexPlinth() {
      const mesh = new THREE.Mesh(plinthGeo, plinthMat);
      mesh.position.y = -0.11;
      mesh.add(new THREE.LineSegments(plinthEdgesGeo, goldEdgeMat));
      return mesh;
    }

    const centerPlinth = makeHexPlinth();
    scene.add(centerPlinth);

    // Miniature translucent white bird circling softly overhead inside the mirrored hall
    const hallBird = new THREE.Group();
    const hbMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide
    });
    const hbBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), hbMat);
    hbBody.scale.set(0.85, 0.75, 2.0);
    hallBird.add(hbBody);
    const hbWings = [-1, 1].map((side) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.16, 0.04, 0);
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 4), hbMat);
      blade.scale.z = 0.12;
      blade.rotation.z = side * -Math.PI * 0.5;
      blade.position.x = side * 0.45;
      wg.add(blade);
      hallBird.add(wg);
      return { wg, side };
    });
    scene.add(hallBird);

    // Visual sound-wave rings for "Now" (vivid & loud!)
    const nowWaveGroup = new THREE.Group();
    const nowRings = [];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xffd84d,
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 48), rMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      nowWaveGroup.add(ring);
      nowRings.push({ mesh: ring, mat: rMat, phase: i / 3 });
    }
    nowWaveGroup.visible = false;
    scene.add(nowWaveGroup);

    // Subtle floating atmosphere dust motes inside the mirrored hall
    const moteCount = 96;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.4 + Math.random() * 8.5;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.3 + Math.random() * 5.2;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.11,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // Holders for active diorama + inverted floor reflection + double concentric reflection rings
    const dioramaHolder = new THREE.Group();
    scene.add(dioramaHolder);

    const floorReflectionHolder = new THREE.Group();
    floorReflectionHolder.scale.set(1, -1, 1);
    floorReflectionHolder.position.y = -0.22;
    scene.add(floorReflectionHolder);

    const wallEchoesHolder = new THREE.Group();
    scene.add(wallEchoesHolder);

    let activeDiorama = null;
    let activeFloorEcho = null;
    let activeImpression = null;
    let currentStyle = 'now';
    let localTime = 0;
    let skyTime = 0;

    // Orbit camera state
    let orbitYaw = 0.3;
    let orbitPitch = 0.32;
    let orbitDist = 6.9;
    let userHasDragged = false;

    function clearDiorama() {
      while (dioramaHolder.children.length > 0) dioramaHolder.remove(dioramaHolder.children[0]);
      while (floorReflectionHolder.children.length > 0)
        floorReflectionHolder.remove(floorReflectionHolder.children[0]);
      while (wallEchoesHolder.children.length > 0)
        wallEchoesHolder.remove(wallEchoesHolder.children[0]);
      activeDiorama = null;
      activeFloorEcho = null;
    }

    function applyStyleLighting(style) {
      currentStyle = style;
      nowWaveGroup.visible = style === 'now';

      if (style === 'past') {
        scene.background.setHex(0x28211d);
        scene.fog.color.setHex(0x2c2420);
        scene.fog.near = 8.5;
        scene.fog.far = 28;
        ambientLight.color.setHex(0xd4c3ab);
        ambientLight.groundColor.setHex(0x4a3c2f);
        ambientLight.intensity = 0.85;
        keyLight.color.setHex(0xe8d4b0);
        keyLight.intensity = 0.98;
        fillLight.color.setHex(0xb09f89);
        fillLight.intensity = 0.55;
        rimLight.color.setHex(0x9a8874);
        rimLight.intensity = 0.45;
        plinthMat.color.setHex(0x4a3e36);
        plinthMat.emissive.setHex(0x241d18);
        moteMat.color.setHex(0xdccbb2);
        moteMat.opacity = 0.42;
      } else if (style === 'now') {
        scene.background.setHex(0x160a34);
        scene.fog.color.setHex(0x1b0d46);
        scene.fog.near = 11.5;
        scene.fog.far = 40;
        ambientLight.color.setHex(0xf8f2ff);
        ambientLight.groundColor.setHex(0x3f2288);
        ambientLight.intensity = 1.15;
        keyLight.color.setHex(0xfff5d8);
        keyLight.intensity = 1.85;
        fillLight.color.setHex(0x2ff3e0);
        fillLight.intensity = 1.35;
        rimLight.color.setHex(0xff5fb8);
        rimLight.intensity = 1.3;
        plinthMat.color.setHex(0x4b2f8f);
        plinthMat.emissive.setHex(0x251259);
        moteMat.color.setHex(0xffe79c);
        moteMat.opacity = 0.78;
      } else {
        // Future: cool ethereal cyan/violet gentle shimmer
        scene.background.setHex(0x0b1630);
        scene.fog.color.setHex(0x102046);
        scene.fog.near = 10.0;
        scene.fog.far = 36;
        ambientLight.color.setHex(0xc4eeff);
        ambientLight.groundColor.setHex(0x223878);
        ambientLight.intensity = 1.0;
        keyLight.color.setHex(0xdff7ff);
        keyLight.intensity = 1.38;
        fillLight.color.setHex(0x2ff3e0);
        fillLight.intensity = 1.4;
        rimLight.color.setHex(0xa882ff);
        rimLight.intensity = 1.35;
        plinthMat.color.setHex(0x22366b);
        plinthMat.emissive.setHex(0x162d5c);
        moteMat.color.setHex(0x8cf0ff);
        moteMat.opacity = 0.65;
      }
    }

    function loadImpression(impression) {
      clearDiorama();
      activeImpression = impression;
      localTime = 0;
      orbitYaw = 0.28;
      orbitPitch = 0.3;
      orbitDist = 6.9;
      userHasDragged = false;

      applyStyleLighting(impression.style);

      // Primary animated 3D miniworld
      activeDiorama = Dioramas.buildDiorama(THREE, impression.diorama);
      dioramaHolder.add(activeDiorama.group);

      // Real inverted reflection beneath the hexagonal mirror plinth
      activeFloorEcho = Dioramas.buildDiorama(THREE, impression.diorama);
      floorReflectionHolder.add(activeFloorEcho.group);

      // Double concentric rings of kaleidoscopic mirrored reflections (6 inner + 12 outer = 18!)
      const rings = [
        [6, 10.6],
        [12, 19.2]
      ];
      rings.forEach(([count, radius], ringIdx) => {
        for (let j = 0; j < count; j++) {
          const ang = (j / count) * Math.PI * 2 + ringIdx * 0.26;
          const copy = activeDiorama.group.clone(true);
          copy.position.set(Math.cos(ang) * radius, 0, Math.sin(ang) * radius);
          copy.rotation.y = -ang * 2;
          copy.scale.x = (j + ringIdx) % 2 ? -1 : 1; // Alternating mirror flips!

          const p = makeHexPlinth();
          p.position.set(copy.position.x, -0.11, copy.position.z);
          wallEchoesHolder.add(copy, p);
        }
      });

      updateCameraTransform();
    }

    function updateCameraTransform() {
      const targetY = 1.1;
      const horizontal = Math.cos(orbitPitch) * orbitDist;
      const y = targetY + Math.sin(orbitPitch) * orbitDist;
      const x = Math.sin(orbitYaw) * horizontal;
      const z = Math.cos(orbitYaw) * horizontal;
      camera.position.set(x, Math.max(0.5, y), z);
      camera.lookAt(0, targetY, 0);
      hallSky.position.copy(camera.position);
    }

    function rotateBy(dx, dy, sensitivity) {
      const sens = sensitivity || 1.0;
      userHasDragged = true;
      orbitYaw -= dx * 0.0075 * sens;
      orbitPitch = Math.max(0.08, Math.min(1.12, orbitPitch + dy * 0.0062 * sens));
      updateCameraTransform();
    }

    function zoomBy(delta) {
      orbitDist = Math.max(4.4, Math.min(10.2, orbitDist + delta));
      updateCameraTransform();
    }

    function update(dt, effectsIntensity) {
      const eff = effectsIntensity !== undefined ? effectsIntensity : 0.75;
      const tempo = currentStyle === 'past' ? 0.55 : currentStyle === 'now' ? 1.12 : 0.85;
      localTime += dt * tempo;
      skyTime += dt * (0.35 + 0.65 * eff);

      // Drive the surrounding fractal kaleidoscope sky dome smoothly
      hallSkyUniforms.uTime.value = skyTime;
      hallSkyUniforms.uIntensity.value =
        currentStyle === 'past' ? eff * 0.45 : currentStyle === 'now' ? Math.min(1.0, eff * 1.1) : eff * 0.85;
      hallSkyUniforms.uBloom.value = currentStyle === 'now' ? 0.14 : 0.0;

      if (activeDiorama) activeDiorama.update(localTime, dt * tempo);
      if (activeFloorEcho) activeFloorEcho.update(localTime, dt * tempo);

      // Gentle orbiting translucent bird overhead
      hallBird.position.set(Math.cos(localTime * 0.5) * 4.4, 3.6 + Math.sin(localTime) * 0.28, Math.sin(localTime * 0.5) * 4.4);
      hallBird.rotation.set(0, -localTime * 0.5, 0);
      hbWings.forEach(({ wg, side }) => {
        wg.rotation.z = side * Math.sin(localTime * 6.0) * 0.52;
      });

      // Very gentle showcase drift until the player drags to inspect
      if (!userHasDragged) {
        orbitYaw += dt * 0.15;
      }
      updateCameraTransform();

      // Gentle Time Code animations (ZERO rapid flashing)
      if (currentStyle === 'now') {
        for (const nr of nowRings) {
          const p = (localTime * 0.42 + nr.phase) % 1.0;
          const s = 0.75 + p * 3.5;
          nr.mesh.scale.set(s, s, 1);
          nr.mat.opacity = Math.sin(p * Math.PI) * (0.34 + eff * 0.36);
        }
        keyLight.intensity = 1.75 + Math.sin(localTime * 2.2) * 0.14;
      } else if (currentStyle === 'future') {
        // Gentle slow breathing shimmer (~0.65 Hz — soothing, never rapid flashing!)
        const shimmer = 0.5 + 0.5 * Math.sin(localTime * 3.6);
        const subtleWave = 0.5 + 0.5 * Math.cos(localTime * 2.1);
        const mod = 0.72 + (shimmer * 0.18 + subtleWave * 0.1);
        keyLight.intensity = 1.18 * mod;
        fillLight.intensity = 1.2 + shimmer * 0.55;
        rimLight.intensity = 1.05 + subtleWave * 0.65;
        dioramaHolder.position.y = Math.sin(localTime * 1.4) * 0.04;
      } else {
        dioramaHolder.position.y = 0;
      }

      motes.rotation.y = localTime * 0.08;
    }

    function getCanvasCssFilter() {
      if (currentStyle === 'past') {
        return 'sepia(0.75) saturate(0.45) contrast(0.86) brightness(0.94)';
      }
      if (currentStyle === 'now') {
        return 'saturate(1.36) contrast(1.12) brightness(1.05)';
      }
      if (currentStyle === 'future') {
        return 'saturate(1.1) hue-rotate(8deg) brightness(1.02)';
      }
      return 'none';
    }

    // Capture a crisp 3D snapshot of the currently loaded (or specified) impression for the Journal
    function captureSnapshot(renderer, impressionToCapture) {
      const prevImpression = activeImpression;
      const prevYaw = orbitYaw;
      const prevPitch = orbitPitch;
      const prevDist = orbitDist;

      if (impressionToCapture && (!activeImpression || activeImpression.id !== impressionToCapture.id)) {
        loadImpression(impressionToCapture);
      }
      orbitYaw = 0.32;
      orbitPitch = 0.32;
      orbitDist = 6.5;
      updateCameraTransform();
      update(0.016, 0.8);

      const oldAspect = camera.aspect;
      camera.aspect = 320 / 200;
      camera.updateProjectionMatrix();

      renderer.render(scene, camera);

      let dataUrl = '';
      try {
        const snapCanvas = document.createElement('canvas');
        snapCanvas.width = 320;
        snapCanvas.height = 200;
        const ctx = snapCanvas.getContext('2d');
        ctx.filter = getCanvasCssFilter();
        ctx.drawImage(renderer.domElement, 0, 0, 320, 200);
        ctx.filter = 'none';

        if (currentStyle === 'past') {
          ctx.fillStyle = 'rgba(218, 198, 168, 0.16)';
          ctx.fillRect(0, 0, 320, 200);
        } else if (currentStyle === 'future') {
          ctx.fillStyle = 'rgba(130, 226, 255, 0.1)';
          ctx.fillRect(0, 0, 320, 200);
        }
        dataUrl = snapCanvas.toDataURL('image/jpeg', 0.84);
      } catch (err) {
        console.warn('Snapshot capture skipped:', err);
      }

      camera.aspect = oldAspect;
      camera.updateProjectionMatrix();

      if (impressionToCapture && prevImpression && prevImpression.id !== impressionToCapture.id) {
        loadImpression(prevImpression);
        orbitYaw = prevYaw;
        orbitPitch = prevPitch;
        orbitDist = prevDist;
        updateCameraTransform();
      }

      return dataUrl;
    }

    function setAspect(aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }

    return {
      scene,
      camera,
      loadImpression,
      update,
      rotateBy,
      zoomBy,
      setAspect,
      getCanvasCssFilter,
      captureSnapshot,
      getCurrentStyle: () => currentStyle
    };
  }

  window.MirrorsHall = { createHallOfMirrors };
})();
