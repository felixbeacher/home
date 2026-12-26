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

    // High-fidelity miniature translucent white bird circling softly overhead inside the mirrored hall
    const hallBird = window.MirrorsBird.createMiniBird(THREE);
    scene.add(hallBird.group);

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

    const galleryHolder = new THREE.Group();
    scene.add(galleryHolder);

    let activeDiorama = null;
    let activeFloorEcho = null;
    let activeImpression = null;
    let galleryMode = false;
    let currentStyle = 'now';
    let localTime = 0;
    let skyTime = 0;

    // Orbit camera state
    let orbitYaw = 0.3;
    let orbitPitch = 0.32;
    let orbitDist = 6.9;
    let userHasDragged = false;

    // Live 3D Hall of Mirrors Gallery state (9 arched mirrors with visible cards!)
    const GALLERY_RING_R = 10.4;
    let galleryOffset = 2.45;
    let targetGalleryYaw = null;
    let galleryMirrors = [];
    let galleryHitMeshes = [];
    let galleryTextures = [];
    let galleryStageSignature = '';
    let galleryChandelierRing = null;
    let galleryChandelierOrb = null;
    let hoveredMirrorIdx = -1;
    let selectedMirrorIdx = -1;
    const snapshotImgCache = new Map();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const tmpWorldPos = new THREE.Vector3();

    const CAT_META = {
      past: { label: 'PAST', bg: '#6e573e', border: '#e3c79e', text: '#fff5e6', hex: 0xc9ae87 },
      now: { label: 'PRESENT', bg: '#8a6210', border: '#ffd866', text: '#fff9df', hex: 0xffd566 },
      future: { label: 'FUTURE', bg: '#155c78', border: '#7eeaff', text: '#e8fbff', hex: 0x76e8ff },
      dream: { label: 'DREAM', bg: '#672c85', border: '#e39cff', text: '#fcebff', hex: 0xd98cff }
    };

    function drawRoundedRectPath(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }

    function wrapCanvasLines(ctx, text, maxWidth, maxLines) {
      if (!text) return [];
      const words = String(text).split(/\s+/);
      const lines = [];
      let line = '';
      for (let i = 0; i < words.length; i++) {
        const test = line ? `${line} ${words[i]}` : words[i];
        if (ctx.measureText(test).width > maxWidth && line) {
          lines.push(line);
          line = words[i];
          if (lines.length >= maxLines) {
            const last = lines[maxLines - 1];
            lines[maxLines - 1] = last.length > 3 ? `${last.replace(/[.,;:\s]+$/, '')}…` : `${last}…`;
            return lines;
          }
        } else {
          line = test;
        }
      }
      if (line && lines.length < maxLines) lines.push(line);
      return lines;
    }

    function paintMirrorCardCanvas(entry, opts) {
      const { canvas, tex, index } = entry;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = canvas.width;
      const H = canvas.height;
      const { imp, collected, locked, sortCat, snapshotUrl, showCheatAnswers } = opts;
      const catInfo = sortCat && CAT_META[sortCat] ? CAT_META[sortCat] : null;

      ctx.clearRect(0, 0, W, H);

      if (!imp || !collected) {
        // Misty uncollected mirror glass
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#22184a');
        bg.addColorStop(0.5, '#150e33');
        bg.addColorStop(1, '#261852');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Soft diagonal mirror reflection bands
        ctx.save();
        ctx.fillStyle = 'rgba(182, 210, 255, 0.06)';
        ctx.beginPath();
        ctx.moveTo(W * 0.08, 0);
        ctx.lineTo(W * 0.34, 0);
        ctx.lineTo(W * 0.02, H * 0.55);
        ctx.lineTo(0, H * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(W * 0.58, 0);
        ctx.lineTo(W * 0.72, 0);
        ctx.lineTo(W * 0.25, H);
        ctx.lineTo(W * 0.12, H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Subtle double inner frame
        drawRoundedRectPath(ctx, 16, 16, W - 32, H - 32, 22);
        ctx.strokeStyle = 'rgba(190, 174, 245, 0.28)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Center misty emblem
        ctx.strokeStyle = 'rgba(176, 198, 255, 0.26)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(W * 0.5, H * 0.41, 66, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(W * 0.5, H * 0.41, 40, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(218, 210, 255, 0.62)';
        ctx.font = '600 28px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`Memory #${index + 1}`, W * 0.5, H * 0.57);

        ctx.fillStyle = 'rgba(186, 180, 228, 0.54)';
        ctx.font = 'italic 22px Georgia, serif';
        ctx.fillText('Still drifting in the void…', W * 0.5, H * 0.63);

        tex.needsUpdate = true;
        return;
      }

      // Collected Memory Card rendered brightly & crisply inside the 3D Mirror!
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      if (locked) {
        bg.addColorStop(0, '#443012');
        bg.addColorStop(0.55, '#261b26');
        bg.addColorStop(1, '#1d142c');
      } else {
        bg.addColorStop(0, '#271c54');
        bg.addColorStop(0.55, '#19123a');
        bg.addColorStop(1, '#120d2c');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle mirror sheen
      ctx.save();
      ctx.fillStyle = locked ? 'rgba(255, 226, 130, 0.08)' : 'rgba(185, 225, 255, 0.06)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W * 0.42, 0);
      ctx.lineTo(0, H * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Ornate inner hairline border
      drawRoundedRectPath(ctx, 14, 14, W - 28, H - 28, 22);
      ctx.strokeStyle = locked ? '#ffd863' : catInfo ? catInfo.border : 'rgba(182, 222, 255, 0.52)';
      ctx.lineWidth = locked ? 5 : 3;
      ctx.stroke();

      // Top Header Bar: Memory Number + Status/Gold Pill
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = locked ? '#ffe694' : 'rgba(220, 214, 255, 0.85)';
      ctx.font = '700 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(`#${index + 1}`, 32, 48);

      const badgeText = locked
        ? '✦ LOCKED IN GOLD'
        : catInfo
          ? catInfo.label
          : 'UNSORTED';
      ctx.font = '700 19px system-ui, -apple-system, sans-serif';
      const badgeW = Math.max(132, ctx.measureText(badgeText).width + 32);
      const badgeX = W - 30 - badgeW;
      drawRoundedRectPath(ctx, badgeX, 29, badgeW, 38, 19);
      ctx.fillStyle = locked ? '#f5c74c' : catInfo ? catInfo.bg : 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
      ctx.strokeStyle = locked ? '#fff2b2' : catInfo ? catInfo.border : 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = locked ? '#1e1203' : catInfo ? catInfo.text : '#eef2ff';
      ctx.fillText(badgeText, badgeX + badgeW * 0.5, 49);

      // Snapshot Painting Window (16:10)
      const imgX = 28;
      const imgY = 82;
      const imgW = W - 56;
      const imgH = 284;

      ctx.save();
      drawRoundedRectPath(ctx, imgX, imgY, imgW, imgH, 16);
      ctx.clip();

      // Rich fallback backdrop inside snapshot window
      const sGrad = ctx.createRadialGradient(
        imgX + imgW * 0.5,
        imgY + imgH * 0.45,
        18,
        imgX + imgW * 0.5,
        imgY + imgH * 0.5,
        imgW * 0.65
      );
      sGrad.addColorStop(0, imp.style === 'past' ? '#6c5844' : imp.style === 'future' ? '#245882' : '#532d9c');
      sGrad.addColorStop(1, '#140d29');
      ctx.fillStyle = sGrad;
      ctx.fillRect(imgX, imgY, imgW, imgH);

      if (snapshotUrl) {
        let cached = snapshotImgCache.get(snapshotUrl);
        if (!cached) {
          cached = { img: new Image(), loaded: false };
          snapshotImgCache.set(snapshotUrl, cached);
          cached.img.onload = () => {
            cached.loaded = true;
            if (galleryMode && galleryMirrors.includes(entry) && entry.lastOpts && entry.lastOpts.snapshotUrl === snapshotUrl) {
              paintMirrorCardCanvas(entry, entry.lastOpts);
            }
          };
          cached.img.src = snapshotUrl;
        }
        if (cached.loaded && cached.img.naturalWidth > 0) {
          ctx.drawImage(cached.img, imgX, imgY, imgW, imgH);
        }
      }

      // Subtle vignette at bottom of snapshot
      const vig = ctx.createLinearGradient(0, imgY + imgH - 60, 0, imgY + imgH);
      vig.addColorStop(0, 'rgba(14, 10, 32, 0)');
      vig.addColorStop(1, 'rgba(14, 10, 32, 0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(imgX, imgY + imgH - 60, imgW, 60);

      // Optional DEV badge when Cheat Show Answers is active
      if (showCheatAnswers) {
        const devLabel = `DEV: ${(CAT_META[imp.category] ? CAT_META[imp.category].label : imp.category)}`;
        ctx.font = '700 17px system-ui, sans-serif';
        const dw = ctx.measureText(devLabel).width + 20;
        drawRoundedRectPath(ctx, imgX + 10, imgY + 10, dw, 30, 8);
        ctx.fillStyle = 'rgba(205, 52, 168, 0.88)';
        ctx.fill();
        ctx.fillStyle = '#fff0fb';
        ctx.textAlign = 'left';
        ctx.fillText(devLabel, imgX + 20, imgY + 26);
      }
      ctx.restore();

      // Snapshot frame border
      drawRoundedRectPath(ctx, imgX, imgY, imgW, imgH, 16);
      ctx.strokeStyle = locked ? 'rgba(255, 224, 118, 0.85)' : 'rgba(218, 210, 255, 0.42)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Card Title (Crisp Serif)
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = locked ? '#fff6d6' : '#ffffff';
      ctx.font = '700 32px Georgia, "Times New Roman", serif';
      const titleLines = wrapCanvasLines(ctx, imp.title, W - 64, 2);
      let cursorY = imgY + imgH + 20;
      for (const tl of titleLines) {
        ctx.fillText(tl, 32, cursorY);
        cursorY += 38;
      }

      // Clue Text Preview (Readable snippet inviting click to read full card)
      cursorY += 6;
      ctx.fillStyle = 'rgba(232, 226, 255, 0.88)';
      ctx.font = '400 22px system-ui, -apple-system, sans-serif';
      const maxClueLines = titleLines.length > 1 ? 4 : 5;
      const clueLines = wrapCanvasLines(ctx, imp.text, W - 64, maxClueLines);
      for (const cl of clueLines) {
        ctx.fillText(cl, 32, cursorY);
        cursorY += 30;
      }

      // Bottom Click Callout Pill
      const btnY = H - 78;
      drawRoundedRectPath(ctx, 32, btnY, W - 64, 48, 24);
      ctx.fillStyle = locked ? 'rgba(247, 206, 104, 0.24)' : 'rgba(130, 222, 255, 0.18)';
      ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(255, 224, 120, 0.78)' : 'rgba(155, 228, 255, 0.62)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = locked ? '#ffedb0' : '#dcf7ff';
      ctx.font = '700 21px system-ui, -apple-system, sans-serif';
      ctx.fillText('Open Card ↗', W * 0.5, btnY + 24);

      tex.needsUpdate = true;
    }

    function clearDiorama() {
      while (dioramaHolder.children.length > 0) dioramaHolder.remove(dioramaHolder.children[0]);
      while (floorReflectionHolder.children.length > 0)
        floorReflectionHolder.remove(floorReflectionHolder.children[0]);
      while (wallEchoesHolder.children.length > 0)
        wallEchoesHolder.remove(wallEchoesHolder.children[0]);
      while (galleryHolder.children.length > 0)
        galleryHolder.remove(galleryHolder.children[0]);
      for (const t of galleryTextures) {
        if (t && t.dispose) t.dispose();
      }
      galleryTextures = [];
      galleryMirrors = [];
      galleryHitMeshes = [];
      galleryStageSignature = '';
      galleryChandelierRing = null;
      galleryChandelierOrb = null;
      hoveredMirrorIdx = -1;
      selectedMirrorIdx = -1;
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
      galleryMode = false;
      centerPlinth.visible = true;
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

      camera.fov = 52;
      camera.updateProjectionMatrix();
      updateCameraTransform();
    }

    function applyGalleryFov() {
      const targetFov = camera.aspect < 0.75 ? 64 : 55;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }

    function updateGalleryState(impressions, collectedIdsSet, userSorts, lockedIdsSet, minToAnswer, snapshots, showCheatAnswers) {
      if (!galleryMode || galleryMirrors.length === 0) return;
      const list = impressions || [];
      const collectedCount = collectedIdsSet ? collectedIdsSet.size : 0;
      const isReady = collectedCount >= (minToAnswer || 7);

      if (galleryChandelierRing) {
        galleryChandelierRing.material.color.setHex(isReady ? 0xffdf6e : 0x7beeff);
        galleryChandelierRing.material.opacity = isReady ? 0.92 : 0.48;
      }
      if (galleryChandelierOrb) {
        galleryChandelierOrb.material.color.setHex(isReady ? 0xffe68c : 0xa6e8ff);
        galleryChandelierOrb.material.emissive.setHex(isReady ? 0xd99b26 : 0x3482cc);
        galleryChandelierOrb.material.emissiveIntensity = isReady ? 0.95 : 0.45;
      }

      galleryMirrors.forEach((entry, i) => {
        const imp = list[i] || null;
        const collected = Boolean(imp && collectedIdsSet && collectedIdsSet.has(imp.id));
        const locked = Boolean(imp && lockedIdsSet && lockedIdsSet.has(imp.id));
        const sortCat = imp && userSorts ? userSorts[imp.id] : null;
        const snapshotUrl = imp && snapshots ? snapshots[imp.id] || '' : '';

        entry.impression = imp;
        entry.collected = collected;
        entry.locked = locked;
        entry.sortCat = sortCat;
        entry.hitMesh.userData = { index: i, impression: imp, collected, locked };

        const catHex = sortCat && CAT_META[sortCat] ? CAT_META[sortCat].hex : 0x8be2ff;
        const frameColor = locked ? 0xffdb5e : collected ? 0xd0ad68 : 0x5c4c86;
        const frameEmissive = locked ? 0xb57a14 : collected ? 0x422d10 : 0x1b1236;
        entry.baseEmissive = locked ? 0.92 : collected ? 0.42 : 0.2;
        entry.frameMat.color.setHex(frameColor);
        entry.frameMat.emissive.setHex(frameEmissive);
        entry.frameMat.emissiveIntensity = entry.baseEmissive;

        entry.archGlassMat.color.setHex(locked ? 0xffe384 : collected ? catHex : 0x1f1640);
        entry.archGlassMat.opacity = locked ? 0.52 : collected ? 0.34 : 0.22;

        if (entry.reflMat) {
          entry.reflMat.color.setHex(locked ? 0xffd966 : collected ? catHex : 0x261a4a);
          entry.reflMat.opacity = locked ? 0.24 : collected ? 0.14 : 0.08;
        }
        if (entry.crown) {
          entry.crown.visible = locked;
        }

        const opts = {
          imp,
          collected,
          locked,
          sortCat,
          snapshotUrl,
          showCheatAnswers: Boolean(showCheatAnswers)
        };
        entry.lastOpts = opts;
        paintMirrorCardCanvas(entry, opts);
      });
    }

    // Build the Grand Circular Hall of Mirrors Gallery behind the Front Door (9 arched mirrors showing visible cards!)
    function loadGallery(impressions, collectedIdsSet, userSorts, lockedIdsSet, minToAnswer, snapshots, showCheatAnswers) {
      const list = impressions || [];
      const sig = list.map((x) => x.id).join('|');
      if (galleryMode && galleryStageSignature === sig && galleryMirrors.length === Math.max(9, list.length)) {
        updateGalleryState(impressions, collectedIdsSet, userSorts, lockedIdsSet, minToAnswer, snapshots, showCheatAnswers);
        return;
      }

      clearDiorama();
      galleryMode = true;
      galleryStageSignature = sig;
      activeImpression = null;
      centerPlinth.visible = false;
      applyStyleLighting('now');
      nowWaveGroup.visible = false;
      // Keep the entire 360-degree mirror colonnade crystal clear without fog washout
      scene.fog.near = 24;
      scene.fog.far = 78;

      orbitPitch = 0.04;
      galleryOffset = 2.45;
      userHasDragged = true; // Steady panorama so cards never drift away while you read/click them!

      // Aim camera initially toward the first collected impression (or mirror #1)
      let firstIdx = 0;
      if (collectedIdsSet && collectedIdsSet.size > 0) {
        const found = list.findIndex((imp) => collectedIdsSet.has(imp.id));
        if (found >= 0) firstIdx = found;
      }
      const totalSlots = Math.max(9, list.length);
      orbitYaw = -(firstIdx / totalSlots) * Math.PI * 2;
      targetGalleryYaw = null;

      // Polished circular glass floor medallion + radial gold spokes pointing to each mirror
      const isAdaRealm = hallSkyUniforms.uRealm && hallSkyUniforms.uRealm.value > 0.5;
      const floorDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(GALLERY_RING_R + 2.3, GALLERY_RING_R + 2.5, 0.22, 36),
        new THREE.MeshPhysicalMaterial({
          color: isAdaRealm ? 0x0b3642 : 0x261550,
          emissive: isAdaRealm ? 0x051c24 : 0x12082e,
          emissiveIntensity: 0.48,
          roughness: 0.12,
          metalness: 0.42,
          transparent: true,
          opacity: 0.74
        })
      );
      floorDisc.position.y = -0.14;
      galleryHolder.add(floorDisc);

      const floorOuterRing = new THREE.Mesh(
        new THREE.RingGeometry(GALLERY_RING_R - 0.15, GALLERY_RING_R + 0.08, 64),
        new THREE.MeshBasicMaterial({
          color: 0xffd86b,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide
        })
      );
      floorOuterRing.rotation.x = -Math.PI / 2;
      floorOuterRing.position.y = 0.01;
      galleryHolder.add(floorOuterRing);

      const floorCenterRing = new THREE.Mesh(
        new THREE.RingGeometry(2.1, 2.32, 48),
        new THREE.MeshBasicMaterial({
          color: 0xa4dcff,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide
        })
      );
      floorCenterRing.rotation.x = -Math.PI / 2;
      floorCenterRing.position.y = 0.01;
      galleryHolder.add(floorCenterRing);

      // Suspended high overhead Threshold Crystal Chandelier (above eye level so mirrors are never blocked!)
      galleryChandelierRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.3, 0.09, 10, 40),
        new THREE.MeshBasicMaterial({
          color: 0x7beeff,
          transparent: true,
          opacity: 0.55
        })
      );
      galleryChandelierRing.rotation.x = Math.PI / 2;
      galleryChandelierRing.position.y = 8.4;
      galleryHolder.add(galleryChandelierRing);

      galleryChandelierOrb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.75, 1),
        new THREE.MeshPhysicalMaterial({
          color: 0xa6e8ff,
          emissive: 0x3482cc,
          emissiveIntensity: 0.5,
          roughness: 0.14,
          metalness: 0.55
        })
      );
      galleryChandelierOrb.position.y = 8.45;
      galleryChandelierOrb.name = 'galleryOrb';
      galleryHolder.add(galleryChandelierOrb);

      // 9 Tall Ornate Gilded Arched Mirrors standing around the Hall, each displaying its live Memory Card!
      const spokeMat = new THREE.MeshBasicMaterial({
        color: 0xffd86b,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide
      });

      for (let i = 0; i < totalSlots; i++) {
        const ang = -(i / totalSlots) * Math.PI * 2;
        const mGroup = new THREE.Group();
        mGroup.position.set(Math.sin(ang) * GALLERY_RING_R, 0, Math.cos(ang) * GALLERY_RING_R);
        mGroup.lookAt(0, 0, 0);

        // Subtle inlaid floor ray leading from center to this mirror
        const spoke = new THREE.Mesh(new THREE.PlaneGeometry(0.08, GALLERY_RING_R - 2.4), spokeMat);
        spoke.rotation.x = -Math.PI / 2;
        spoke.position.set(0, 0.012, (GALLERY_RING_R - 2.4) * 0.5 + 0.15);
        mGroup.add(spoke);

        const frameMat = new THREE.MeshStandardMaterial({
          color: 0xc2a162,
          emissive: 0x3a2810,
          emissiveIntensity: 0.42,
          metalness: 0.8,
          roughness: 0.22
        });

        // Ornate gilded mirror frame (pillars, molded base, transom bar, semicircular arch)
        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.45, 0.3), frameMat);
        pL.position.set(-1.92, 2.86, 0);
        const pR = pL.clone();
        pR.position.x = 1.92;
        const base = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.34, 0.46), frameMat);
        base.position.set(0, 0.17, 0.04);
        const transom = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.16, 0.22), frameMat);
        transom.position.set(0, 5.52, 0.02);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.16, 10, 28, Math.PI), frameMat);
        arch.position.set(0, 5.52, 0);
        mGroup.add(pL, pR, base, transom, arch);

        // Dark backing behind the mirror card so it's crisp against the swirling kaleidoscope sky
        const backPlate = new THREE.Mesh(
          new THREE.PlaneGeometry(3.68, 5.28),
          new THREE.MeshBasicMaterial({ color: 0x0f0a22, side: THREE.DoubleSide })
        );
        backPlate.position.set(0, 2.88, -0.02);
        mGroup.add(backPlate);

        // Arched upper transom glass cap
        const archGlassMat = new THREE.MeshBasicMaterial({
          color: 0x7fdcff,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide
        });
        const archGlass = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24, 0, Math.PI), archGlassMat);
        archGlass.position.set(0, 5.52, 0.04);
        mGroup.add(archGlass);

        // High-res CanvasTexture displaying the actual Memory Card directly inside the 3D Mirror!
        const cardCanvas = document.createElement('canvas');
        cardCanvas.width = 512;
        cardCanvas.height = 744;
        const cardTex = new THREE.CanvasTexture(cardCanvas);
        cardTex.anisotropy = 4;
        if ('SRGBColorSpace' in THREE) {
          cardTex.colorSpace = THREE.SRGBColorSpace;
        }
        galleryTextures.push(cardTex);

        const cardMat = new THREE.MeshBasicMaterial({
          map: cardTex,
          side: THREE.FrontSide
        });
        const cardPane = new THREE.Mesh(new THREE.PlaneGeometry(3.56, 5.16), cardMat);
        cardPane.position.set(0, 2.88, 0.08);
        mGroup.add(cardPane);

        // Subtle mirror reflection glow beneath the glossy floor
        const reflMat = new THREE.MeshBasicMaterial({
          color: 0x7fdcff,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const reflPane = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.4), reflMat);
        reflPane.position.set(0, -1.35, 0.06);
        mGroup.add(reflPane);

        // Floating golden crystal crown above locked mirrors
        const crown = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.36, 0),
          new THREE.MeshBasicMaterial({ color: 0xffe57a })
        );
        crown.position.set(0, 7.95, 0);
        crown.visible = false;
        mGroup.add(crown);

        galleryHolder.add(mGroup);
        galleryHitMeshes.push(cardPane);
        galleryMirrors.push({
          index: i,
          angle: ang,
          group: mGroup,
          frameMat,
          archGlassMat,
          reflMat,
          crown,
          canvas: cardCanvas,
          tex: cardTex,
          hitMesh: cardPane,
          baseEmissive: 0.42,
          scaleCur: 1.0,
          impression: null,
          collected: false,
          locked: false,
          sortCat: null,
          lastOpts: null
        });
      }

      updateGalleryState(impressions, collectedIdsSet, userSorts, lockedIdsSet, minToAnswer, snapshots, showCheatAnswers);
      applyGalleryFov();
      updateCameraTransform();
    }

    function focusMirror(indexOrId) {
      if (!galleryMode || galleryMirrors.length === 0) return -1;
      let idx = -1;
      if (typeof indexOrId === 'number') {
        idx = ((indexOrId % galleryMirrors.length) + galleryMirrors.length) % galleryMirrors.length;
      } else {
        idx = galleryMirrors.findIndex((m) => m.impression && m.impression.id === indexOrId);
      }
      if (idx < 0) return -1;
      const desired = galleryMirrors[idx].angle;
      const diff = Math.atan2(Math.sin(desired - orbitYaw), Math.cos(desired - orbitYaw));
      targetGalleryYaw = orbitYaw + diff;
      return idx;
    }

    function stepGalleryMirror(dir) {
      if (!galleryMode || galleryMirrors.length === 0) return -1;
      const count = galleryMirrors.length;
      const step = (Math.PI * 2) / count;
      const curBase = targetGalleryYaw !== null ? targetGalleryYaw : orbitYaw;
      const curIdx = Math.round(-curBase / step);
      const nextIdx = (((curIdx + (dir >= 0 ? 1 : -1)) % count) + count) % count;
      return focusMirror(nextIdx);
    }

    function setHoveredMirror(idx) {
      hoveredMirrorIdx = typeof idx === 'number' ? idx : -1;
    }

    function setSelectedMirror(indexOrId) {
      if (indexOrId === null || indexOrId === undefined || indexOrId === -1) {
        selectedMirrorIdx = -1;
        return;
      }
      if (typeof indexOrId === 'number') {
        selectedMirrorIdx = indexOrId;
      } else {
        selectedMirrorIdx = galleryMirrors.findIndex((m) => m.impression && m.impression.id === indexOrId);
      }
    }

    function pickMirrorAt(clientX, clientY, domElement) {
      if (!galleryMode || galleryHitMeshes.length === 0 || !domElement) return null;
      const rect = domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      camera.updateMatrixWorld();
      galleryHolder.updateMatrixWorld(true);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(galleryHitMeshes, false);
      if (hits.length === 0) return null;
      return hits[0].object.userData || null;
    }

    function getMirrorScreenPoint(indexOrId, domElement) {
      if (!galleryMode || galleryMirrors.length === 0 || !domElement) return null;
      const idx =
        typeof indexOrId === 'number'
          ? indexOrId
          : galleryMirrors.findIndex((m) => m.impression && m.impression.id === indexOrId);
      if (idx < 0 || idx >= galleryMirrors.length) return null;
      const rect = domElement.getBoundingClientRect();
      camera.updateMatrixWorld();
      galleryHolder.updateMatrixWorld(true);
      tmpWorldPos.set(0, 2.88, 0.1);
      galleryMirrors[idx].group.localToWorld(tmpWorldPos);
      tmpWorldPos.project(camera);
      return {
        index: idx,
        x: rect.left + (tmpWorldPos.x * 0.5 + 0.5) * rect.width,
        y: rect.top + (-tmpWorldPos.y * 0.5 + 0.5) * rect.height,
        inFront: tmpWorldPos.z > -1 && tmpWorldPos.z < 1
      };
    }

    function updateCameraTransform() {
      if (galleryMode) {
        const lx = Math.sin(orbitYaw);
        const lz = Math.cos(orbitYaw);
        const camY = 3.05 + orbitPitch * 2.1;
        camera.position.set(-lx * galleryOffset, Math.max(1.2, camY), -lz * galleryOffset);
        camera.lookAt(lx * GALLERY_RING_R, 3.15 - orbitPitch * 1.4, lz * GALLERY_RING_R);
        hallSky.position.copy(camera.position);
        return;
      }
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
      if (galleryMode) {
        targetGalleryYaw = null;
        orbitYaw += dx * 0.0052 * sens;
        orbitPitch = Math.max(-0.24, Math.min(0.32, orbitPitch + dy * 0.0038 * sens));
        updateCameraTransform();
        return;
      }
      orbitYaw -= dx * 0.0075 * sens;
      orbitPitch = Math.max(0.08, Math.min(1.12, orbitPitch + dy * 0.0062 * sens));
      updateCameraTransform();
    }

    function zoomBy(delta) {
      if (galleryMode) {
        galleryOffset = Math.max(-1.4, Math.min(4.6, galleryOffset + delta * 0.7));
        updateCameraTransform();
        return;
      }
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

      if (galleryMode) {
        if (galleryChandelierOrb) {
          galleryChandelierOrb.rotation.y = localTime * 0.65;
          galleryChandelierOrb.rotation.x = Math.sin(localTime * 0.4) * 0.25;
          galleryChandelierOrb.position.y = 8.45 + Math.sin(localTime * 1.2) * 0.14;
        }
        if (targetGalleryYaw !== null) {
          const rem = targetGalleryYaw - orbitYaw;
          if (Math.abs(rem) < 0.0015) {
            orbitYaw = targetGalleryYaw;
            targetGalleryYaw = null;
          } else {
            orbitYaw += rem * Math.min(1, dt * 7.5);
          }
        }
        // Gentle hover & selection lift + subtle Time Code breathing cues on 3D mirror cards (no rapid flashing)
        for (const m of galleryMirrors) {
          const isHot = (m.index === hoveredMirrorIdx && m.collected) || m.index === selectedMirrorIdx;
          const targetScale = isHot ? 1.045 : 1.0;
          m.scaleCur += (targetScale - m.scaleCur) * Math.min(1, dt * 10);
          m.group.scale.setScalar(m.scaleCur);
          m.frameMat.emissiveIntensity = isHot ? Math.max(m.baseEmissive + 0.45, 0.95) : m.baseEmissive;
          if (m.collected && m.impression && m.archGlassMat) {
            const baseArchOp = m.locked ? 0.52 : 0.34;
            if (m.impression.style === 'future') {
              // Gentle slow mirage shimmer on Future mirrors (~0.4 Hz)
              m.archGlassMat.opacity = baseArchOp * (0.62 + 0.52 * (0.5 + 0.5 * Math.sin(localTime * 2.5 + m.index)));
            } else if (m.impression.style === 'now') {
              m.archGlassMat.opacity = baseArchOp + 0.08 * (0.5 + 0.5 * Math.sin(localTime * 1.6 + m.index));
            } else {
              m.archGlassMat.opacity = baseArchOp * 0.78;
            }
          }
          if (m.crown && m.crown.visible) {
            m.crown.rotation.y = localTime * 1.2 + m.index * 0.7;
          }
        }
      }

      // Gentle orbiting bird soaring high above the mirrors in gallery mode (or overhead in single miniworld)
      const birdY = galleryMode ? 7.6 + Math.sin(localTime) * 0.25 : 3.6 + Math.sin(localTime) * 0.28;
      const birdR = galleryMode ? 5.6 : 4.4;
      hallBird.group.position.set(
        Math.cos(localTime * 0.5) * birdR,
        birdY,
        Math.sin(localTime * 0.5) * birdR
      );
      hallBird.group.rotation.set(0, -localTime * 0.5, 0);
      hallBird.update(localTime);

      // Very gentle showcase drift ONLY in single miniworld mode until the player drags
      if (!galleryMode && !userHasDragged) {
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
      if (galleryMode) return 'none';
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
      camera.aspect = 640 / 400;
      camera.updateProjectionMatrix();

      renderer.render(scene, camera);

      let dataUrl = '';
      try {
        const snapCanvas = document.createElement('canvas');
        snapCanvas.width = 640;
        snapCanvas.height = 400;
        const ctx = snapCanvas.getContext('2d');
        ctx.filter = getCanvasCssFilter();
        ctx.drawImage(renderer.domElement, 0, 0, 640, 400);
        ctx.filter = 'none';

        if (currentStyle === 'past') {
          ctx.fillStyle = 'rgba(218, 198, 168, 0.16)';
          ctx.fillRect(0, 0, 640, 400);
        } else if (currentStyle === 'future') {
          ctx.fillStyle = 'rgba(130, 226, 255, 0.1)';
          ctx.fillRect(0, 0, 640, 400);
        }
        dataUrl = snapCanvas.toDataURL('image/jpeg', 0.88);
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

    function setRealm(realmVal) {
      if (hallSkyUniforms.uRealm) {
        hallSkyUniforms.uRealm.value = realmVal ? 1.0 : 0.0;
      }
      galleryStageSignature = '';
    }

    function setAspect(aspect) {
      camera.aspect = aspect;
      if (galleryMode) applyGalleryFov();
      camera.updateProjectionMatrix();
    }

    return {
      scene,
      camera,
      loadImpression,
      loadGallery,
      updateGalleryState,
      focusMirror,
      stepGalleryMirror,
      setHoveredMirror,
      setSelectedMirror,
      pickMirrorAt,
      getMirrorScreenPoint,
      getGalleryMirrors: () => galleryMirrors,
      update,
      rotateBy,
      zoomBy,
      setRealm,
      setAspect,
      getCanvasCssFilter,
      captureSnapshot,
      isGalleryMode: () => galleryMode,
      getCurrentStyle: () => currentStyle
    };
  }

  window.MirrorsHall = { createHallOfMirrors };
})();
