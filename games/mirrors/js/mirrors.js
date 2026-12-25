(function () {
  'use strict';

  function createHallOfMirrors(THREE, Dioramas) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x130c24);
    scene.fog = new THREE.Fog(0x130c24, 9, 26);

    const camera = new THREE.PerspectiveCamera(46, 1.6, 0.1, 80);

    // Lighting rig tuned dynamically per Time Code style
    const ambientLight = new THREE.AmbientLight(0xd9d6f2, 0.85);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0x7bc6ff, 1.1, 22);
    fillLight.position.set(-5, 4, -4);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xf08cff, 1.0, 22);
    rimLight.position.set(4, 3.5, -5);
    scene.add(rimLight);

    // --- MIRRORED OCTAGONAL CHAMBER ---
    const chamber = new THREE.Group();
    scene.add(chamber);

    // Translucent dark-mirror glass plinth floor (shows the real inverted reflection underneath!)
    const floorGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x161228,
      roughness: 0.08,
      metalness: 0.35,
      transparent: true,
      opacity: 0.68
    });
    const floorGlass = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.3, 0.16, 48), floorGlassMat);
    floorGlass.position.y = -0.08;
    chamber.add(floorGlass);

    // Ornate golden rim around the circular plinth
    const plinthRim = new THREE.Mesh(
      new THREE.TorusGeometry(4.15, 0.09, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0xdfb962,
        emissive: 0x5c3e0c,
        emissiveIntensity: 0.35,
        metalness: 0.82,
        roughness: 0.22
      })
    );
    plinthRim.rotation.x = Math.PI / 2;
    plinthRim.position.y = 0.01;
    chamber.add(plinthRim);

    // 8 Tall arched mirror panels surrounding the chamber
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xc9a455,
      metalness: 0.78,
      roughness: 0.26
    });
    const glassPanelMat = new THREE.MeshPhysicalMaterial({
      color: 0x262044,
      emissive: 0x1e1840,
      emissiveIntensity: 0.35,
      metalness: 0.88,
      roughness: 0.1,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide
    });

    const mirrorPanels = [];
    const wallRadius = 7.2;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const panelGroup = new THREE.Group();
      panelGroup.position.set(Math.sin(ang) * wallRadius, 2.5, Math.cos(ang) * wallRadius);
      panelGroup.lookAt(0, 2.5, 0);

      // Left & right golden fluted mirror pillars + top arch bar
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.2, 0.22), frameMat);
      pL.position.x = -2.65;
      const pR = pL.clone();
      pR.position.x = 2.65;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.22, 0.24), frameMat);
      topBar.position.y = 3.05;
      const botBar = topBar.clone();
      botBar.position.y = -3.05;
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 5.9), glassPanelMat);
      panelGroup.add(pL, pR, topBar, botBar, pane);

      chamber.add(panelGroup);
      mirrorPanels.push(panelGroup);
    }

    // Subtle domed kaleidoscope ceiling ring overhead
    const ceilingRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.4, 0.14, 10, 48),
      frameMat
    );
    ceilingRing.rotation.x = Math.PI / 2;
    ceilingRing.position.y = 5.65;
    chamber.add(ceilingRing);

    // Visual sound-wave rings for "Now" (vivid & loud!)
    const nowWaveGroup = new THREE.Group();
    const nowRings = [];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xffd269,
        transparent: true,
        opacity: 0.55,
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

    // Subtle floating atmosphere dust motes inside the chamber
    const moteCount = 90;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.2 + Math.random() * 5.2;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.3 + Math.random() * 4.6;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.09,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // Holders for active diorama + inverted floor reflection + radial mirror echoes
    const dioramaHolder = new THREE.Group();
    scene.add(dioramaHolder);

    const floorReflectionHolder = new THREE.Group();
    floorReflectionHolder.scale.set(1, -1, 1);
    floorReflectionHolder.position.y = -0.14;
    scene.add(floorReflectionHolder);

    const wallEchoesHolder = new THREE.Group();
    scene.add(wallEchoesHolder);

    let activeDiorama = null;
    let activeFloorEcho = null;
    let activeImpression = null;
    let currentStyle = 'now';
    let localTime = 0;

    // Orbit camera state
    let orbitYaw = 0.32;
    let orbitPitch = 0.34;
    let orbitDist = 6.3;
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
        scene.background.setHex(0x282320);
        scene.fog.color.setHex(0x282320);
        scene.fog.near = 6.5;
        scene.fog.far = 18.5;
        ambientLight.color.setHex(0xcabca8);
        ambientLight.intensity = 0.78;
        keyLight.color.setHex(0xe5cfa8);
        keyLight.intensity = 0.95;
        fillLight.color.setHex(0xa89b8a);
        fillLight.intensity = 0.55;
        rimLight.color.setHex(0x968572);
        rimLight.intensity = 0.45;
        glassPanelMat.color.setHex(0x3a322c);
        glassPanelMat.emissive.setHex(0x241f1a);
        moteMat.color.setHex(0xd6c7ae);
        moteMat.opacity = 0.42;
      } else if (style === 'now') {
        scene.background.setHex(0x130b26);
        scene.fog.color.setHex(0x130b26);
        scene.fog.near = 10.5;
        scene.fog.far = 28;
        ambientLight.color.setHex(0xf2e9ff);
        ambientLight.intensity = 1.05;
        keyLight.color.setHex(0xfff4d6);
        keyLight.intensity = 1.85;
        fillLight.color.setHex(0x64d2ff);
        fillLight.intensity = 1.25;
        rimLight.color.setHex(0xff7ed4);
        rimLight.intensity = 1.25;
        glassPanelMat.color.setHex(0x271d4d);
        glassPanelMat.emissive.setHex(0x2b1b59);
        moteMat.color.setHex(0xffe79c);
        moteMat.opacity = 0.75;
      } else {
        // Future: cool ethereal cyan/violet gentle shimmer
        scene.background.setHex(0x0b1629);
        scene.fog.color.setHex(0x0b1629);
        scene.fog.near = 8.5;
        scene.fog.far = 24;
        ambientLight.color.setHex(0xbbe8ff);
        ambientLight.intensity = 0.92;
        keyLight.color.setHex(0xdbf6ff);
        keyLight.intensity = 1.35;
        fillLight.color.setHex(0x52d6ff);
        fillLight.intensity = 1.35;
        rimLight.color.setHex(0xb68eff);
        rimLight.intensity = 1.3;
        glassPanelMat.color.setHex(0x172b45);
        glassPanelMat.emissive.setHex(0x18385c);
        moteMat.color.setHex(0x8cf0ff);
        moteMat.opacity = 0.62;
      }
    }

    function loadImpression(impression) {
      clearDiorama();
      activeImpression = impression;
      localTime = 0;
      orbitYaw = 0.28;
      orbitPitch = 0.34;
      orbitDist = 6.35;
      userHasDragged = false;

      applyStyleLighting(impression.style);

      // Build primary animated 3D miniworld
      activeDiorama = Dioramas.buildDiorama(THREE, impression.diorama);
      dioramaHolder.add(activeDiorama.group);

      // Build real mirrored reflection beneath the glass plinth
      activeFloorEcho = Dioramas.buildDiorama(THREE, impression.diorama);
      floorReflectionHolder.add(activeFloorEcho.group);

      // Build 4 framed mirror-depth echoes behind alternating mirror walls
      const echoRadius = 11.2;
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const echo = Dioramas.buildDiorama(THREE, impression.diorama);
        echo.group.position.set(Math.sin(ang) * echoRadius, 0, Math.cos(ang) * echoRadius);
        echo.group.rotation.y = ang + Math.PI;
        echo.group.scale.set(-0.92, 0.92, 0.92); // laterally inverted like a real mirror!
        wallEchoesHolder.add(echo.group);
      }

      updateCameraTransform();
    }

    function updateCameraTransform() {
      const targetY = 1.32;
      const horizontal = Math.cos(orbitPitch) * orbitDist;
      const y = targetY + Math.sin(orbitPitch) * orbitDist;
      const x = Math.sin(orbitYaw) * horizontal;
      const z = Math.cos(orbitYaw) * horizontal;
      camera.position.set(x, Math.max(0.45, y), z);
      camera.lookAt(0, targetY, 0);
    }

    function rotateBy(dx, dy, sensitivity) {
      const sens = sensitivity || 1.0;
      userHasDragged = true;
      orbitYaw -= dx * 0.0075 * sens;
      orbitPitch = Math.max(0.08, Math.min(1.15, orbitPitch + dy * 0.0062 * sens));
      updateCameraTransform();
    }

    function zoomBy(delta) {
      orbitDist = Math.max(4.1, Math.min(9.2, orbitDist + delta));
      updateCameraTransform();
    }

    function update(dt, effectsIntensity) {
      const eff = effectsIntensity !== undefined ? effectsIntensity : 0.75;
      const tempo = currentStyle === 'past' ? 0.55 : currentStyle === 'now' ? 1.12 : 0.85;
      localTime += dt * tempo;

      if (activeDiorama) activeDiorama.update(localTime, dt * tempo);
      if (activeFloorEcho) activeFloorEcho.update(localTime, dt * tempo);

      // Very gentle showcase drift until the player drags to inspect
      if (!userHasDragged) {
        orbitYaw += dt * 0.14;
      }
      updateCameraTransform();

      // Gentle Time Code animations (ZERO rapid flashing)
      if (currentStyle === 'now') {
        // Vivid expanding golden sound-wave ripples on the plinth
        for (const nr of nowRings) {
          const p = (localTime * 0.42 + nr.phase) % 1.0;
          const s = 0.7 + p * 3.4;
          nr.mesh.scale.set(s, s, 1);
          nr.mat.opacity = Math.sin(p * Math.PI) * (0.32 + eff * 0.36);
        }
        keyLight.intensity = 1.75 + Math.sin(localTime * 2.2) * 0.14;
      } else if (currentStyle === 'future') {
        // Gentle slow breathing shimmer (~0.65 Hz — soothing, never rapid flashing!)
        const shimmer = 0.5 + 0.5 * Math.sin(localTime * 3.6);
        const subtleWave = 0.5 + 0.5 * Math.cos(localTime * 2.1);
        const mod = 0.72 + (shimmer * 0.18 + subtleWave * 0.1);
        keyLight.intensity = 1.15 * mod;
        fillLight.intensity = 1.15 + shimmer * 0.55;
        rimLight.intensity = 1.0 + subtleWave * 0.65;
        dioramaHolder.position.y = Math.sin(localTime * 1.4) * 0.04;
      } else {
        dioramaHolder.position.y = 0;
      }

      motes.rotation.y = localTime * 0.08;
    }

    function getCanvasCssFilter() {
      if (currentStyle === 'past') {
        return 'saturate(0.32) sepia(0.36) contrast(0.84) brightness(0.92)';
      }
      if (currentStyle === 'now') {
        return 'saturate(1.32) contrast(1.1) brightness(1.06)';
      }
      if (currentStyle === 'future') {
        return 'saturate(1.08) hue-rotate(8deg) brightness(1.02)';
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
      // Establish hero thumbnail framing
      orbitYaw = 0.34;
      orbitPitch = 0.34;
      orbitDist = 6.1;
      updateCameraTransform();
      update(0.016, 0.75);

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

        // Subtle style-accurate vignette & atmosphere polish on the thumbnail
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

      // Restore previous impression if we temporarily swapped to capture another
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
