(function (G) {
  const { mulberry32, clamp, lerp, smoothstep, damp } = G;

  function mergeLocalGeometries(geos) {
    const nonIdx = geos.map((g) => (g.index ? g.toNonIndexed() : g));
    let totalVerts = 0;
    let hasColor = true;
    for (let i = 0; i < nonIdx.length; i++) {
      totalVerts += nonIdx[i].attributes.position.count;
      if (!nonIdx[i].attributes.color) hasColor = false;
    }
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    const col = hasColor ? new Float32Array(totalVerts * 3) : null;

    let offset = 0;
    for (let i = 0; i < nonIdx.length; i++) {
      const g = nonIdx[i];
      if (!g.attributes.normal) g.computeVertexNormals();
      const count = g.attributes.position.count;
      pos.set(g.attributes.position.array, offset * 3);
      norm.set(g.attributes.normal.array, offset * 3);
      if (g.attributes.uv) {
        uv.set(g.attributes.uv.array, offset * 2);
      }
      if (col && g.attributes.color) {
        col.set(g.attributes.color.array, offset * 3);
      }
      offset += count;
      g.dispose();
      if (geos[i] !== g) geos[i].dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }

  function createBarkTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c4334';
    ctx.fillRect(0, 0, 128, 256);
    for (let x = 0; x < 128; x += 4) {
      const shade = 68 + ((x * 29) % 34);
      ctx.fillStyle = `rgb(${shade + 18}, ${shade}, ${shade - 14})`;
      ctx.fillRect(x, 0, 3, 256);
    }
    ctx.strokeStyle = 'rgba(28, 18, 12, 0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 42; i++) {
      const sx = (i * 19) % 128;
      const sy = (i * 37) % 256;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + ((i % 3) - 1) * 4, sy + 24, sx + ((i % 2) ? 2 : -2), sy + 52);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createLeafCanopyTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#cfcfcf';
    ctx.fillRect(0, 0, 256, 256);
    const rand = mulberry32(8421);
    for (let i = 0; i < 460; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const rx = 5 + rand() * 9;
      const ry = 3 + rand() * 5;
      const rot = rand() * Math.PI;
      const v = Math.floor(170 + rand() * 82);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = `rgba(${v}, ${Math.min(255, v + 8)}, ${Math.max(120, v - 14)}, 0.55)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createMushroomCapTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Neutral silvery-alabaster base with richer crown & brighter luminous margin
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#c6bed8');
    grad.addColorStop(0.32, '#e2ddf0');
    grad.addColorStop(0.75, '#f2eeff');
    grad.addColorStop(1.0, '#ded6f2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle organic mottled skin texture
    const rand = mulberry32(4177);
    for (let i = 0; i < 160; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 6 + rand() * 18;
      const v = Math.floor(196 + rand() * 52);
      ctx.fillStyle = `rgba(${v}, ${v - 4}, ${Math.min(255, v + 6)}, 0.14)`;
      [-256, 0, 256].forEach((ox) => {
        ctx.beginPath();
        ctx.arc(x + ox, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Fine radial striations along outer cap margin (bottom of UV space)
    for (let i = 0; i < 64; i++) {
      const x = (i / 64) * 256;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(90, 72, 118, 0.22)' : 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, 184 + (i % 3) * 8);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }

    // Raised organic fungal spots / luminous warts (larger near crown, smaller near rim)
    for (let i = 0; i < 68; i++) {
      const x = rand() * 256;
      const y = 20 + rand() * 195;
      const sizeFactor = 1.0 - (y / 256) * 0.52;
      const rx = (4.5 + rand() * 8.5) * sizeFactor;
      const ry = (3.5 + rand() * 6.5) * sizeFactor;
      const rot = (rand() - 0.5) * 0.6;
      [-256, 0, 256].forEach((ox) => {
        ctx.save();
        ctx.translate(x + ox, y);
        ctx.rotate(rot);
        // Subtle recessed shadow halo under each raised fungal wart
        ctx.fillStyle = 'rgba(72, 54, 96, 0.28)';
        ctx.beginPath();
        ctx.ellipse(0.8, 1.4, rx * 1.16, ry * 1.16, 0, 0, Math.PI * 2);
        ctx.fill();
        // Creamy luminous raised veil patch
        ctx.fillStyle = 'rgba(255, 252, 255, 0.88)';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createMushroomGillTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');

    // Creamy underside fading gently deeper toward central stipe attachment (top of UV)
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, '#b9a6d4');
    grad.addColorStop(0.35, '#e8ddf8');
    grad.addColorStop(0.82, '#fff9ff');
    grad.addColorStop(1.0, '#dfd4f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // 64 primary radiating gills (lamellae) + 64 shorter intermediate lamellulae near rim
    const gillCount = 64;
    for (let i = 0; i < gillCount; i++) {
      const x = (i / gillCount) * 256;
      ctx.strokeStyle = 'rgba(74, 52, 108, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 128);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(x + 1.3, 0);
      ctx.lineTo(x + 1.3, 128);
      ctx.stroke();

      const midX = ((i + 0.5) / gillCount) * 256;
      ctx.strokeStyle = 'rgba(88, 66, 122, 0.36)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(midX, 54);
      ctx.lineTo(midX, 128);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createMushroomStemTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#f3ecff');
    grad.addColorStop(0.65, '#e8ddf5');
    grad.addColorStop(1.0, '#b9a6ce');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);

    // Silky longitudinal mycelial fibers
    for (let x = 0; x < 128; x += 3) {
      ctx.strokeStyle = x % 6 === 0 ? 'rgba(255, 255, 255, 0.35)' : 'rgba(116, 94, 148, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 1.8, 85, x - 1.8, 170, x, 256);
      ctx.stroke();
    }

    // Powdery fungal scales near swollen volva base
    const rand = mulberry32(9311);
    for (let i = 0; i < 48; i++) {
      const x = rand() * 128;
      const y = 135 + rand() * 115;
      ctx.fillStyle = 'rgba(98, 76, 130, 0.18)';
      ctx.beginPath();
      ctx.ellipse(x, y, 2.5 + rand() * 4, 1.2 + rand() * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createCrystalFacetTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Clear mineral apex fading toward frosted crystalline root
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.45, '#e2f4ff');
    grad.addColorStop(0.82, '#bfd8f0');
    grad.addColorStop(1.0, '#9eb6d4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Natural horizontal quartz growth striations
    const rand = mulberry32(6053);
    for (let y = 16; y < 252; y += 5) {
      const alpha = 0.08 + rand() * 0.16;
      ctx.strokeStyle = rand() > 0.45 ? `rgba(255, 255, 255, ${alpha})` : `rgba(80, 115, 165, ${alpha * 0.85})`;
      ctx.lineWidth = 1 + rand() * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + (rand() - 0.5) * 3);
      ctx.stroke();
    }

    // Subtle internal cleavage veins
    for (let i = 0; i < 18; i++) {
      const x0 = rand() * 256;
      const y0 = 30 + rand() * 195;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + (rand() - 0.5) * 75, y0 + 20 + rand() * 45);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createVolcanicRockTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#5c4b4d';
    ctx.fillRect(0, 0, 256, 256);

    // Vertical columnar basalt fractures & craggy ridges
    const rand = mulberry32(5519);
    for (let x = 0; x < 256; x += 6) {
      const v = Math.floor(68 + rand() * 42);
      ctx.fillStyle = `rgb(${v + 8}, ${v}, ${v + 2})`;
      ctx.fillRect(x, 0, 5, 256);
    }

    // Horizontal cooling-joint cracks across basalt columns
    for (let i = 0; i < 36; i++) {
      const y = rand() * 256;
      ctx.strokeStyle = 'rgba(22, 12, 14, 0.45)';
      ctx.lineWidth = 1.2 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(128, y + (rand() - 0.5) * 14, 256, y + (rand() - 0.5) * 8);
      ctx.stroke();
    }

    // Pitted vesicular volcanic stone pores
    for (let i = 0; i < 240; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 1 + rand() * 2.6;
      ctx.fillStyle = rand() > 0.35 ? 'rgba(26, 16, 18, 0.35)' : 'rgba(135, 108, 102, 0.24)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createMarbleTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Warm honed alabaster ivory base
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0.0, '#fbf8f2');
    grad.addColorStop(0.5, '#f2ede6');
    grad.addColorStop(1.0, '#f9f5ec');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Soft cloudy mineral depth
    const rand = mulberry32(7207);
    for (let i = 0; i < 40; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 16 + rand() * 34;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(218, 210, 224, 0.16)' : 'rgba(240, 226, 198, 0.14)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Delicate organic marble mineral veining (pearlescent grey & antique gold)
    for (let v = 0; v < 14; v++) {
      const isGold = v % 4 === 0;
      ctx.strokeStyle = isGold ? 'rgba(214, 180, 108, 0.28)' : 'rgba(166, 162, 182, 0.24)';
      ctx.lineWidth = isGold ? 1.1 : 1.5;
      let px = rand() * 256;
      let py = 0;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let s = 1; s <= 12; s++) {
        px += (rand() - 0.35) * 26;
        py = (s / 12) * 256;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createBuddhaHairTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(0, 0, 256, 256);
    // High-detail sculpted Dakshinavarta snail-shell spiral curls
    const step = 24;
    for (let row = 0; row < 12; row++) {
      const ox = (row % 2) * (step * 0.5);
      for (let col = -1; col < 12; col++) {
        const cx = col * step + ox + 12;
        const cy = row * step + 12;
        const g = ctx.createRadialGradient(cx - 2.5, cy - 2.5, 1.2, cx, cy, 10.6);
        g.addColorStop(0.0, '#f4f4f4');
        g.addColorStop(0.55, '#9c9c9c');
        g.addColorStop(0.88, '#424242');
        g.addColorStop(1.0, '#1e1e1e');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, 10.6, 0, Math.PI * 2);
        ctx.fill();

        // Fine carved concentric spiral whorl inside each curl
        ctx.strokeStyle = 'rgba(26, 26, 26, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 3.2; a += 0.35) {
          const r = 1.2 + a * 0.72;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createBuddhaPatinaTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e6e2da';
    ctx.fillRect(0, 0, 256, 256);
    const rand = mulberry32(3191);
    // Subtle carved temple stone / aged bronze hammered patina & mineral mottling
    for (let i = 0; i < 240; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 4 + rand() * 18;
      const v = Math.floor(204 + rand() * 44);
      ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 6}, 0.14)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 180; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const len = 8 + rand() * 22;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 252, 244, 0.16)' : 'rgba(92, 82, 70, 0.12)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (rand() - 0.5) * 4);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createBuddhaAuraTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
    g.addColorStop(0.0, 'rgba(255, 252, 232, 0.92)');
    g.addColorStop(0.26, 'rgba(255, 234, 174, 0.52)');
    g.addColorStop(0.58, 'rgba(255, 212, 124, 0.16)');
    g.addColorStop(1.0, 'rgba(255, 200, 100, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Soft subtle 16-ray lotus sunburst glow
    ctx.save();
    ctx.translate(128, 128);
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16);
      const rg = ctx.createLinearGradient(0, 18, 0, 118);
      rg.addColorStop(0.0, 'rgba(255, 248, 218, 0.24)');
      rg.addColorStop(1.0, 'rgba(255, 230, 150, 0.0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(-4, 18);
      ctx.lineTo(4, 18);
      ctx.lineTo(0, 118);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* ============================================================================
     AUTHENTIC 3D MUSEUM PHOTOGRAMMETRY BUDDHA LOADER (CC0-1.0, Ming Dynasty)
     Chinese Amoghasiddhi Buddha, 1403-1424 CE · Minneapolis Institute of Art
     ============================================================================ */
  let _museumBuddhaCache = null;
  let _museumBuddhaLoading = false;
  let _museumBuddhaFailed = false;
  const _museumBuddhaWaiters = [];

  function loadMuseumBuddhaScan(onReady) {
    if (_museumBuddhaCache) {
      onReady(_museumBuddhaCache);
      return;
    }
    if (_museumBuddhaFailed) return;
    _museumBuddhaWaiters.push(onReady);
    if (_museumBuddhaLoading) return;
    if (!G.GLTFLoader) {
      _museumBuddhaFailed = true;
      _museumBuddhaWaiters.length = 0;
      return;
    }

    _museumBuddhaLoading = true;
    const loader = new G.GLTFLoader();
    loader.load(
      './buddha-statue.glb',
      (gltf) => {
        gltf.scene.updateMatrixWorld(true);
        let bestMesh = null;
        let bestCount = 0;
        gltf.scene.traverse((child) => {
          if (child.isMesh && child.geometry && child.geometry.attributes.position) {
            const cnt = child.geometry.attributes.position.count;
            if (cnt > bestCount) {
              bestCount = cnt;
              bestMesh = child;
            }
          }
        });
        if (!bestMesh || bestCount < 100) {
          _museumBuddhaFailed = true;
          _museumBuddhaWaiters.length = 0;
          return;
        }

        // Bake world transform, center X/Z, ground base flush at Y = 0, normalize to 16.4 monument units tall
        const geom = bestMesh.geometry.clone();
        geom.applyMatrix4(bestMesh.matrixWorld);
        if (!geom.attributes.normal) geom.computeVertexNormals();
        geom.computeBoundingBox();
        const box = geom.boundingBox;
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        geom.translate(-center.x, -box.min.y, -center.z);
        const normScale = 16.4 / Math.max(0.0001, size.y);
        geom.scale(normScale, normScale, normScale);
        geom.computeBoundingBox();
        geom.computeBoundingSphere();
        geom.userData = { keepAlive: true };

        const origMat = Array.isArray(bestMesh.material) ? bestMesh.material[0] : bestMesh.material;
        const colorTex = origMat && origMat.map ? origMat.map : null;
        const mrTex = origMat && origMat.roughnessMap ? origMat.roughnessMap : null;
        if (colorTex) colorTex.userData = { keepAlive: true };
        if (mrTex) mrTex.userData = { keepAlive: true };

        // Derive a crisp carved-stone monochrome relief texture (preserving glTF flipY = false!)
        let stoneTex = null;
        if (colorTex && colorTex.image) {
          try {
            const srcImg = colorTex.image;
            const sz = 1024;
            const cv = document.createElement('canvas');
            cv.width = sz;
            cv.height = sz;
            const c2 = cv.getContext('2d');
            c2.drawImage(srcImg, 0, 0, sz, sz);
            const imgData = c2.getImageData(0, 0, sz, sz);
            const px = imgData.data;
            for (let i = 0; i < px.length; i += 4) {
              const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
              // Lift into clean sculptural stone/alabaster relief range while keeping crisp dark crevice detail
              const carved = clamp(68 + lum * 0.82, 46, 250);
              px[i] = carved;
              px[i + 1] = carved;
              px[i + 2] = carved;
            }
            c2.putImageData(imgData, 0, 0);
            stoneTex = new THREE.CanvasTexture(cv);
            stoneTex.flipY = false;
            stoneTex.colorSpace = THREE.SRGBColorSpace;
            stoneTex.wrapS = colorTex.wrapS;
            stoneTex.wrapT = colorTex.wrapT;
            stoneTex.userData = { keepAlive: true };
          } catch {
            stoneTex = colorTex;
          }
        }

        _museumBuddhaCache = { geom, colorTex, stoneTex: stoneTex || colorTex, mrTex };
        _museumBuddhaLoading = false;
        while (_museumBuddhaWaiters.length > 0) {
          const cb = _museumBuddhaWaiters.shift();
          try { cb(_museumBuddhaCache); } catch {}
        }
      },
      undefined,
      () => {
        _museumBuddhaLoading = false;
        _museumBuddhaFailed = true;
        _museumBuddhaWaiters.length = 0;
      }
    );
  }

  function createBalloonFabricTexture(pal) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // 16 vibrant alternating vertical ripstop nylon gores
    const gores = 16;
    const gw = 256 / gores;
    for (let i = 0; i < gores; i++) {
      ctx.fillStyle = i % 2 === 0 ? pal.a : pal.b;
      ctx.fillRect(i * gw, 0, gw + 0.5, 256);
    }

    // Upper crown medallion band (canvas y = 0 is top crown, y = 256 is bottom throat)
    ctx.fillStyle = pal.c;
    ctx.fillRect(0, 44, 256, 16);
    ctx.fillStyle = pal.d;
    ctx.fillRect(0, 60, 256, 6);

    // Bold decorative equatorial chevron / diamond band across the belly
    ctx.fillStyle = pal.d;
    ctx.fillRect(0, 102, 256, 46);
    ctx.fillStyle = pal.c;
    for (let i = 0; i < gores; i++) {
      const cx = (i + 0.5) * gw;
      ctx.beginPath();
      ctx.moveTo(cx, 106);
      ctx.lineTo(cx + gw * 0.48, 125);
      ctx.lineTo(cx, 144);
      ctx.lineTo(cx - gw * 0.48, 125);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? pal.a : pal.b;
      ctx.beginPath();
      ctx.arc(cx, 125, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.c;
    }

    // Lower accent stripes framing the tapered throat
    ctx.fillStyle = pal.c;
    ctx.fillRect(0, 182, 256, 11);
    ctx.fillStyle = pal.d;
    ctx.fillRect(0, 196, 256, 7);

    // Subtle vertical load-tape seams & horizontal fabric panel stitching
    ctx.strokeStyle = 'rgba(24, 18, 14, 0.28)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i <= gores; i++) {
      ctx.beginPath();
      ctx.moveTo(i * gw, 0);
      ctx.lineTo(i * gw, 256);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.16)';
    ctx.lineWidth = 1;
    for (let y = 24; y < 248; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createWickerTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8d6239';
    ctx.fillRect(0, 0, 128, 128);
    // Woven rattan basket crosshatch
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 16) {
        const ox = ((y / 8) % 2) * 8;
        ctx.fillStyle = '#b4824d';
        ctx.fillRect((x + ox) % 128, y + 1, 13, 6);
        ctx.strokeStyle = 'rgba(54, 32, 14, 0.45)';
        ctx.strokeRect((x + ox) % 128, y + 1, 13, 6);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createIslandCliffTexture(skyType) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const rand = mulberry32(4177 + (skyType ? skyType.length * 37 : 0));

    ctx.fillStyle = '#dcd9d2';
    ctx.fillRect(0, 0, 256, 256);

    // Layered horizontal sedimentary rock strata with organic wave undulation
    for (let s = 0; s < 26; s++) {
      const y0 = (s / 26) * 256;
      const bandH = 6 + rand() * 11;
      const lum = Math.floor(194 + rand() * 54);
      const warm = skyType === 'volcanic' ? 8 : skyType === 'golden' ? 6 : 0;
      ctx.fillStyle = `rgba(${Math.min(255, lum + warm)}, ${lum}, ${Math.max(150, lum - 6)}, 0.42)`;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 0; x <= 256; x += 16) {
        const wy = y0 + Math.sin((x / 256) * Math.PI * 2 * (1 + (s % 2)) + s) * 3.2;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(256, y0 + bandH);
      ctx.lineTo(0, y0 + bandH);
      ctx.closePath();
      ctx.fill();

      // Crisp shadowed crevice line between strata
      ctx.strokeStyle = 'rgba(72, 64, 58, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const wy = y0 + Math.sin((x / 256) * Math.PI * 2 * (1 + (s % 2)) + s) * 3.2;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Vertical cliff fractures, columnar basalt joints & weathered rock grain
    const crackCount = skyType === 'volcanic' || skyType === 'bleak' ? 44 : 28;
    for (let i = 0; i < crackCount; i++) {
      let cx = rand() * 256;
      let cy = rand() * 256;
      const steps = 4 + Math.floor(rand() * 5);
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 250, 240, 0.24)' : 'rgba(62, 54, 48, 0.28)';
      ctx.lineWidth = 0.9 + rand() * 1.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let k = 0; k < steps; k++) {
        cx += (rand() - 0.5) * 9;
        cy += 8 + rand() * 14;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Painterly rock mineral flecks
    for (let i = 0; i < 320; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 1.5 + rand() * 5.5;
      const v = Math.floor(178 + rand() * 72);
      ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.14)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2.5);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createGrassTurfTexture(skyType) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const rand = mulberry32(5283 + (skyType ? skyType.length * 19 : 0));

    ctx.fillStyle = '#e5e8df';
    ctx.fillRect(0, 0, 256, 256);

    // Painterly dappled sunlight patches across meadow / moss / alabaster terrain
    for (let i = 0; i < 150; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 6 + rand() * 22;
      const v = Math.floor(204 + rand() * 48);
      ctx.fillStyle = `rgba(${v}, ${Math.min(255, v + 4)}, ${Math.max(185, v - 4)}, 0.18)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine organic meadow grass strokes / moss tufts / surface patina
    const strokeCount = skyType === 'astral' ? 280 : 620;
    for (let i = 0; i < strokeCount; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const len = 4 + rand() * 9;
      const ang = -Math.PI * 0.5 + (rand() - 0.5) * 1.1;
      const bright = rand() > 0.45;
      ctx.strokeStyle = bright ? 'rgba(255, 255, 245, 0.28)' : 'rgba(110, 118, 102, 0.20)';
      ctx.lineWidth = 1.0 + rand() * 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createAsteroidRegolithTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const rand = mulberry32(7321);

    ctx.fillStyle = '#cfccd6';
    ctx.fillRect(0, 0, 256, 256);

    // Fine cosmic dust mottling
    for (let i = 0; i < 280; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 2 + rand() * 12;
      const v = Math.floor(175 + rand() * 72);
      ctx.fillStyle = `rgba(${v}, ${v}, ${Math.min(255, v + 8)}, 0.16)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp multi-scale lunar impact micro-craters with sunlit rim & shadowed floor
    for (let i = 0; i < 42; i++) {
      const cx = rand() * 256;
      const cy = rand() * 256;
      const r = 3.5 + rand() * 14;
      const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
      g.addColorStop(0.0, 'rgba(95, 92, 110, 0.48)');
      g.addColorStop(0.72, 'rgba(130, 128, 146, 0.22)');
      g.addColorStop(0.92, 'rgba(248, 248, 255, 0.42)');
      g.addColorStop(1.0, 'rgba(205, 204, 214, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createArchStoneTexture(archStyle) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const rand = mulberry32(8419 + (archStyle ? archStyle.length * 29 : 0));

    ctx.fillStyle = '#e2ddd4';
    ctx.fillRect(0, 0, 256, 256);

    if (archStyle === 'warpGate') {
      // Brushed aerospace alloy panels & etched astrolabe seams
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = y % 64 === 0 ? 'rgba(245, 252, 255, 0.18)' : 'rgba(140, 165, 190, 0.14)';
        ctx.fillRect(0, y, 256, 30);
        ctx.strokeStyle = 'rgba(70, 95, 125, 0.42)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
      for (let x = 0; x < 256; x += 64) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
    } else if (archStyle === 'marble') {
      // Veined white celestial marble with delicate golden mineral rivers
      for (let i = 0; i < 24; i++) {
        let mx = rand() * 256;
        let my = rand() * 256;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(218, 188, 122, 0.34)' : 'rgba(165, 170, 195, 0.24)';
        ctx.lineWidth = 0.8 + rand() * 2.0;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        for (let s = 0; s < 8; s++) {
          mx += 14 + rand() * 22;
          my += (rand() - 0.5) * 26;
          ctx.lineTo(mx, my);
        }
        ctx.stroke();
      }
    } else {
      // Carved ancient temple ashlar stone blocks with mortar lines & chisel weathering
      const rows = 8;
      const rowH = 256 / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const offset = (r % 2) * 32;
        for (let b = -1; b < 5; b++) {
          const x = b * 64 + offset;
          const tone = Math.floor(202 + rand() * 44);
          ctx.fillStyle = `rgb(${tone}, ${tone - 3}, ${tone - 8})`;
          ctx.fillRect(x + 2, y + 2, 60, rowH - 4);
          ctx.strokeStyle = 'rgba(255, 250, 242, 0.24)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 3, y + 3, 58, rowH - 6);
        }
        ctx.strokeStyle = 'rgba(60, 52, 46, 0.34)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
      // Weathered stone pitting & chisel flecks
      for (let i = 0; i < 220; i++) {
        const x = rand() * 256;
        const y = rand() * 256;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 252, 245, 0.16)' : 'rgba(65, 58, 52, 0.16)';
        ctx.fillRect(x, y, 2 + rand() * 4, 1.5 + rand() * 3);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

function createSkyShaderMaterial(levelCfg) {
  const modeMap = {
    golden: 0,
    psychedelic: 1,
    bleak: 2,
    interplanetary: 3,
    volcanic: 4,
    astral: 5,
    undersea: 6
  };
  const modeId = modeMap[levelCfg.skyType] ?? 0;

  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: levelCfg.sunDir.clone() },
      uMode: { value: modeId },
      uLightning: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uMode;
      uniform float uLightning;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float hash31(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sun = normalize(uSunDir);
        float y = dir.y;
        float sunDot = max(dot(dir, sun), 0.0);
        vec3 col = vec3(0.0);

        if (uMode < 0.5) {
          // 0: GOLDEN-HOUR VALLEY
          vec3 belowCol   = vec3(0.83, 0.56, 0.44);
          vec3 horizonCol = vec3(0.96, 0.73, 0.54);
          vec3 peachCol   = vec3(0.95, 0.68, 0.55);
          vec3 midSkyCol  = vec3(0.45, 0.67, 0.78);
          vec3 zenithCol  = vec3(0.14, 0.34, 0.56);

          if (y < 0.0) {
            col = mix(horizonCol, belowCol, 1.0 - smoothstep(-0.35, 0.0, y));
          } else {
            col = mix(horizonCol, peachCol, smoothstep(0.0, 0.14, y));
            col = mix(col, midSkyCol, smoothstep(0.10, 0.42, y));
            col = mix(col, zenithCol, smoothstep(0.36, 0.92, y));
          }

          col += vec3(1.0, 0.76, 0.46) * pow(sunDot, 2.8) * 0.36 * smoothstep(-0.18, 0.15, y);
          col += vec3(1.0, 0.87, 0.64) * (pow(sunDot, 18.0) * 0.52 + smoothstep(0.985, 0.999, sunDot) * 0.42);
          col = mix(col, vec3(1.0, 0.98, 0.91), smoothstep(0.9984, 0.99945, sunDot));

          if (y > 0.03) {
            vec2 uv = dir.xz / (y + 0.18) * 1.45 + vec2(uTime * 0.0085, uTime * 0.004);
            float n = fbm(uv * vec2(1.0, 1.5));
            float wisps = smoothstep(0.54, 0.82, n) * smoothstep(0.03, 0.22, y) * (1.0 - smoothstep(0.45, 0.95, y));
            vec3 wispCol = mix(vec3(1.0, 0.88, 0.75), vec3(1.0, 0.96, 0.86), pow(sunDot, 2.0));
            col = mix(col, wispCol, wisps * 0.32);
          }
          col = mix(col, vec3(0.94, 0.74, 0.57), exp(-abs(y) * 9.5) * 0.42);

        } else if (uMode < 1.5) {
          // 1: PSYCHEDELIC PRISM DREAMSCAPE
          float az = atan(dir.z, dir.x);
          float swirl = fbm(vec2(az * 2.2 + uTime * 0.09, y * 4.0 - uTime * 0.07));
          float bands = sin(az * 5.0 + y * 10.0 + swirl * 6.5 - uTime * 0.85) * 0.5 + 0.5;
          float wave2 = cos(az * 3.0 - y * 8.0 + uTime * 0.55 + swirl * 4.2) * 0.5 + 0.5;

          vec3 deepViolet = vec3(0.16, 0.06, 0.34);
          vec3 magenta    = vec3(0.92, 0.24, 0.76);
          vec3 aqua       = vec3(0.14, 0.94, 0.90);
          vec3 gold       = vec3(1.0, 0.86, 0.36);

          col = mix(deepViolet, magenta, smoothstep(0.0, 0.72, bands));
          col = mix(col, aqua, smoothstep(0.28, 0.92, wave2) * 0.72);
          col = mix(col, gold, smoothstep(0.68, 0.98, swirl * bands) * 0.55);

          // Kaleidoscopic aurora ribbons overhead
          float aurora = smoothstep(0.42, 0.88, sin(az * 9.0 + swirl * 9.0 + uTime * 0.9) * 0.5 + 0.5);
          aurora *= smoothstep(0.05, 0.38, y) * (1.0 - smoothstep(0.6, 0.98, y));
          vec3 rainbow = 0.55 + 0.45 * cos(az * 2.0 + uTime * 0.6 + vec3(0.0, 2.094, 4.188));
          col += rainbow * aurora * 0.48;

          // Radiant prism sun with concentric psychedelic rings
          float prismRings = sin(acos(clamp(sunDot, 0.0, 1.0)) * 34.0 - uTime * 2.6) * 0.5 + 0.5;
          col += mix(aqua, gold, prismRings) * pow(sunDot, 6.0) * 0.65;
          col = mix(col, vec3(1.0, 0.98, 0.92), smoothstep(0.997, 0.9994, sunDot));
          col = mix(col, vec3(0.42, 0.21, 0.56), exp(-abs(y) * 6.5) * 0.48);

        } else if (uMode < 2.5) {
          // 2: BLEAK ASHEN STORM SKY
          vec3 lowFog   = vec3(0.30, 0.34, 0.39);
          vec3 midSlate = vec3(0.22, 0.26, 0.31);
          vec3 stormTop = vec3(0.11, 0.14, 0.18);

          col = mix(lowFog, midSlate, smoothstep(-0.15, 0.28, y));
          col = mix(col, stormTop, smoothstep(0.25, 0.92, y));

          // Brooding drifting overcast storm cloud ceiling
          vec2 uv = dir.xz / (abs(y) + 0.26) * 1.9 + vec2(uTime * 0.024, uTime * 0.011);
          float storm = fbm(uv);
          col = mix(col, vec3(0.46, 0.51, 0.56), smoothstep(0.35, 0.82, storm) * 0.38);

          // Dim pale silver sun struggling behind thick cloud veil
          col += vec3(0.76, 0.84, 0.90) * pow(sunDot, 10.0) * 0.34;
          col += vec3(0.92, 0.96, 1.0) * smoothstep(0.995, 0.9995, sunDot) * 0.45;

          // Distant sheet lightning glow illuminating storm clouds!
          float flashMask = smoothstep(0.35, 0.82, storm) * smoothstep(-0.05, 0.45, y);
          col += vec3(0.72, 0.86, 1.0) * uLightning * (0.25 + flashMask * 0.95);
          col = mix(col, lowFog, exp(-abs(y) * 7.5) * 0.55);

        } else if (uMode < 3.5) {
          // 3: INTERPLANETARY COSMIC STARFIELD & NEBULA
          vec3 spaceDeep = vec3(0.02, 0.03, 0.08);
          vec3 spaceMid  = vec3(0.05, 0.08, 0.18);
          col = mix(spaceMid, spaceDeep, smoothstep(-0.3, 0.7, abs(y)));

          // Sweeping galactic nebula band across the cosmos
          float tilt = dir.y * 0.76 + dir.x * 0.55 - dir.z * 0.32;
          float bandMask = exp(-abs(tilt) * 4.2);
          float az = atan(dir.z, dir.x);
          float neb1 = fbm(vec2(az * 2.6 + dir.y * 2.0, tilt * 4.5 + 1.3));
          float neb2 = fbm(vec2(az * 4.8 - 2.1, tilt * 6.5 - dir.x * 2.0));

          vec3 nebCyan   = vec3(0.16, 0.62, 0.88);
          vec3 nebViolet = vec3(0.54, 0.22, 0.78);
          vec3 nebAmber  = vec3(0.94, 0.54, 0.36);

          col += nebViolet * bandMask * smoothstep(0.28, 0.82, neb1) * 0.58;
          col += nebCyan   * bandMask * smoothstep(0.38, 0.88, neb2) * 0.54;
          col += nebAmber  * bandMask * smoothstep(0.55, 0.92, neb1 * neb2 * 1.6) * 0.42;

          // Multi-layer crisp twinkling procedural starfield!
          vec3 starGrid1 = floor(dir * 260.0);
          float s1 = hash31(starGrid1);
          if (s1 > 0.992) {
            float twinkle = 0.68 + 0.32 * sin(uTime * 3.5 + s1 * 120.0);
            vec3 starCol = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.92, 0.74), fract(s1 * 73.1));
            col += starCol * smoothstep(0.992, 0.9995, s1) * 1.45 * twinkle;
          }
          vec3 starGrid2 = floor(dir * 130.0 + 17.3);
          float s2 = hash31(starGrid2);
          if (s2 > 0.9955) {
            col += vec3(0.95, 0.98, 1.0) * smoothstep(0.9955, 0.9998, s2) * 1.8;
          }

          // Blazing distant white-gold star / sun with crisp corona
          col += vec3(0.55, 0.82, 1.0) * pow(sunDot, 8.0) * 0.38;
          col += vec3(1.0, 0.92, 0.74) * pow(sunDot, 46.0) * 0.85;
          col = mix(col, vec3(1.0, 0.99, 0.95), smoothstep(0.9986, 0.9996, sunDot));

        } else if (uMode < 4.5) {
          // 4: VOLCANIC CRIMSON CALDERA TWILIGHT
          vec3 lavaGlow  = vec3(0.88, 0.30, 0.14);
          vec3 crimson   = vec3(0.58, 0.18, 0.16);
          vec3 ashPurple = vec3(0.24, 0.11, 0.17);
          vec3 zenith    = vec3(0.09, 0.05, 0.10);

          if (y < 0.0) {
            col = mix(lavaGlow, vec3(0.32, 0.08, 0.06), 1.0 - smoothstep(-0.35, 0.0, y));
          } else {
            col = mix(lavaGlow, crimson, smoothstep(0.0, 0.18, y));
            col = mix(col, ashPurple, smoothstep(0.14, 0.48, y));
            col = mix(col, zenith, smoothstep(0.45, 0.92, y));
          }

          vec2 uv = dir.xz / (abs(y) + 0.24) * 1.6 + vec2(uTime * 0.014, -uTime * 0.008);
          float smoke = fbm(uv);
          col = mix(col, vec3(0.95, 0.42, 0.18), smoothstep(0.46, 0.84, smoke) * (1.0 - smoothstep(0.1, 0.65, abs(y))) * 0.42);
          col += vec3(1.0, 0.62, 0.24) * pow(sunDot, 5.0) * 0.55;
          col = mix(col, vec3(1.0, 0.92, 0.72), smoothstep(0.9975, 0.9994, sunDot));
          col = mix(col, vec3(0.48, 0.20, 0.15), exp(-abs(y) * 8.0) * 0.45);

        } else if (uMode < 5.5) {
          // 5: ASTRAL INFINITE CELESTIAL FINALE
          vec3 pearlHor  = vec3(0.96, 0.91, 0.98);
          vec3 lavender  = vec3(0.70, 0.74, 0.94);
          vec3 aquaSky   = vec3(0.44, 0.76, 0.92);
          vec3 deepIndig = vec3(0.18, 0.24, 0.52);

          col = mix(pearlHor, lavender, smoothstep(0.0, 0.22, abs(y)));
          col = mix(col, aquaSky, smoothstep(0.18, 0.52, max(0.0, y)));
          col = mix(col, deepIndig, smoothstep(0.48, 0.95, max(0.0, y)));

          float az = atan(dir.z, dir.x);
          float ribbon = smoothstep(0.45, 0.9, sin(az * 4.0 + y * 9.0 + uTime * 0.45) * 0.5 + 0.5);
          ribbon *= smoothstep(0.05, 0.35, y) * (1.0 - smoothstep(0.55, 0.92, y));
          col += mix(vec3(1.0, 0.92, 0.64), vec3(0.62, 0.96, 1.0), sin(az * 2.0 + uTime * 0.3) * 0.5 + 0.5) * ribbon * 0.32;

          // Twin celestial suns!
          vec3 sun2 = normalize(vec3(-sun.x * 0.8, sun.y * 1.15, sun.z));
          float sun2Dot = max(dot(dir, sun2), 0.0);
          col += vec3(1.0, 0.92, 0.68) * (pow(sunDot, 8.0) * 0.48 + smoothstep(0.998, 0.9995, sunDot));
          col += vec3(0.72, 0.96, 1.0) * (pow(sun2Dot, 12.0) * 0.42 + smoothstep(0.9984, 0.9996, sun2Dot) * 0.9);
          col = mix(col, vec3(0.88, 0.85, 0.96), exp(-abs(y) * 8.5) * 0.42);
        } else {
          // 6: UNDERSEA ABYSSAL DEEP — sunlit turquoise ocean ceiling, Snell's window ripples & midnight abyss!
          vec3 abyssBot  = vec3(0.015, 0.06, 0.14);
          vec3 deepTeal  = vec3(0.035, 0.21, 0.32);
          vec3 midAqua   = vec3(0.07, 0.44, 0.56);
          vec3 surfLight = vec3(0.48, 0.94, 0.96);

          if (y < 0.0) {
            col = mix(deepTeal, abyssBot, 1.0 - smoothstep(-0.55, 0.0, y));
          } else {
            col = mix(deepTeal, midAqua, smoothstep(0.0, 0.34, y));
            col = mix(col, surfLight, smoothstep(0.32, 0.94, y));
          }

          // Overhead sunlit ocean surface waves (Snell's window shimmer)
          if (y > 0.12) {
            vec2 wUv = dir.xz / (y + 0.14) * 1.85;
            float r1 = fbm(wUv + vec2(uTime * 0.18, -uTime * 0.12));
            float r2 = fbm(wUv * 1.9 - vec2(uTime * 0.14, uTime * 0.16) + r1 * 0.9);
            float caustic = pow(smoothstep(0.36, 0.88, r2), 2.2);
            float snell = smoothstep(0.28, 0.72, y);
            col += vec3(0.62, 0.98, 0.98) * caustic * snell * 0.62;
            col += vec3(0.95, 1.0, 0.92) * pow(sunDot, 10.0) * (0.42 + caustic * 0.55);
          }

          // Volumetric descending sun-shafts streaming diagonally down through the sea
          float az = atan(dir.z, dir.x);
          float rayBand = pow(0.5 + 0.5 * sin(az * 11.0 + sin(az * 3.0 + uTime * 0.35) * 1.6 + uTime * 0.42), 5.0);
          float rayBand2 = pow(0.5 + 0.5 * cos(az * 7.0 - uTime * 0.28), 6.0);
          float rayMask = smoothstep(-0.22, 0.38, y) * (1.0 - smoothstep(0.62, 0.96, y));
          col += vec3(0.36, 0.90, 0.94) * (rayBand * 0.26 + rayBand2 * 0.18) * rayMask;
          col = mix(col, deepTeal * 1.12, exp(-abs(y) * 5.2) * 0.45);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

class LevelWorld {
  constructor(scene) {
    this.scene = scene;
    this.root = null;
    this.levelCfg = null;

    this.islandSpecs = [];
    this.islandColliders = [];
    this.floatingRocks = [];
    this.waterfalls = [];
    this.ancientArches = [];
    this.windRings = [];
    this.clouds = [];
    this.rotatingProps = [];
    this.thermals = [];
    this.emissivePulses = [];
    this.balloons = [];
    this.giantFlowers = [];
    this.angels = [];
    this.rainbowUniforms = [];
    this.floatingCandies = [];
    this.ghosts = [];
    this.ghostUniforms = null;
    this.ravens = [];
    this.wispLights = [];
    this.lightningBolts = [];
    this.comets = [];
    this.wormhole = null;
    this.ufoBeams = [];
    this.whales = [];
    this.anglerfish = [];
    this.mantaRays = [];
    this.fishSchools = [];
    this.jellyfish = [];
    this.mermaids = [];
    this.whirlpools = [];
    this.seaCave = null;
    this.underseaShafts = [];
    this.buddhaLandmark = null;
    this.skyDome = null;

    this.skyMat = null;
    this.seaUniforms = null;
    this.cloudUniforms = null;
    this.windRibbonUniforms = null;
    this.weatherUniforms = null;
    this.thermalUniforms = null;

    // Bleak lightning & living storm wind state
    this.lightningIntensity = 0;
    this.nextLightningIn = 5;
    this.stormGustStrength = 0;
    this.stormGustDir = new THREE.Vector3(1, 0, 0.35).normalize();
    this._cloudSortTick = 0;
  }

  dispose() {
    if (!this.root) return;
    const disposedTextures = new Set();
    const disposeMat = (m) => {
      if (!m) return;
      ['map', 'bumpMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'normalMap'].forEach((k) => {
        if (m[k] && !(m[k].userData && m[k].userData.keepAlive) && !disposedTextures.has(m[k])) {
          disposedTextures.add(m[k]);
          m[k].dispose();
        }
      });
      m.dispose();
    };
    this.root.traverse((obj) => {
      if (obj.geometry && !(obj.geometry.userData && obj.geometry.userData.keepAlive)) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(disposeMat);
        else disposeMat(obj.material);
      }
    });
    this.scene.remove(this.root);
    this.root = null;
    this.islandSpecs = [];
    this.islandColliders = [];
    this.floatingRocks = [];
    this.waterfalls = [];
    this.ancientArches = [];
    this.windRings = [];
    this.clouds = [];
    this.rotatingProps = [];
    this.thermals = [];
    this.emissivePulses = [];
    this.balloons = [];
    this.giantFlowers = [];
    this.angels = [];
    this.rainbowUniforms = [];
    this.floatingCandies = [];
    this.ghosts = [];
    this.ghostUniforms = null;
    this.ravens = [];
    this.wispLights = [];
    this.lightningBolts = [];
    this.comets = [];
    this.wormhole = null;
    this.ufoBeams = [];
    this.whales = [];
    this.anglerfish = [];
    this.mantaRays = [];
    this.fishSchools = [];
    this.jellyfish = [];
    this.mermaids = [];
    this.whirlpools = [];
    this.seaCave = null;
    this.underseaShafts = [];
    this.buddhaLandmark = null;
    this.skyDome = null;
    this.skyMat = null;
    this.seaUniforms = null;
    this.cloudUniforms = null;
    this.windRibbonUniforms = null;
    this.weatherUniforms = null;
    this.thermalUniforms = null;
    this.stormGustStrength = 0;
  }

  loadLevel(levelCfg, lights, renderer) {
    this.dispose();
    this.levelCfg = levelCfg;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    // Update Renderer, Fog & Lighting to match this realm
    renderer.toneMappingExposure = levelCfg.exposure;
    this.scene.fog = new THREE.FogExp2(levelCfg.fogColor, levelCfg.fogDensity);

    lights.hemi.color.setHex(levelCfg.lights.hemiSky);
    lights.hemi.groundColor.setHex(levelCfg.lights.hemiGround);
    lights.hemi.intensity = levelCfg.lights.hemiInt;

    lights.sun.color.setHex(levelCfg.lights.sunColor);
    lights.sun.intensity = levelCfg.lights.sunInt;

    lights.rim.color.setHex(levelCfg.lights.rimColor);
    lights.rim.intensity = levelCfg.lights.rimInt;
    lights.rim.position.set(-levelCfg.sunDir.x * 260, 120, -levelCfg.sunDir.z * 260);

    lights.bounce.color.setHex(levelCfg.lights.bounceColor);
    lights.bounce.intensity = levelCfg.lights.bounceInt;

    const rand = mulberry32(levelCfg.seed);

    // 1. Custom Sky Dome
    this.skyMat = createSkyShaderMaterial(levelCfg);
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2200, 48, 32), this.skyMat);
    skyDome.renderOrder = -100;
    this.skyDome = skyDome;
    this.root.add(skyDome);

    // Special Endless Forward-Flowing Phantasmagorical Wormhole Realm!
    if (levelCfg.isWormhole) {
      this._buildWormholeWorld(levelCfg, rand);
      this._buildWeatherParticles(levelCfg, rand);
      this.lightningIntensity = 0;
      this.nextLightningIn = 999;
      return;
    }

    // 2. Horizon Sea / Lava / Nebula Abyss
    this._buildHorizonSea(levelCfg);

    // 3. Distant 3D Sculpted Mountain Ranges OR Celestial Ringed Planets & Moons
    if (levelCfg.mountains && levelCfg.mountains.enabled) {
      const midColA = new THREE.Color(levelCfg.mountains.inner[0]).lerp(new THREE.Color(levelCfg.mountains.outer[0]), 0.45).getHex();
      const midColB = new THREE.Color(levelCfg.mountains.inner[1]).lerp(new THREE.Color(levelCfg.mountains.outer[1]), 0.45).getHex();
      this._buildMountainRing(740, -34, 152, 144, levelCfg.mountains.inner[0], levelCfg.mountains.inner[1], 1.3 + levelCfg.index, levelCfg, 0.22);
      this._buildMountainRing(1060, -8, 246, 168, midColA, midColB, 3.1 + levelCfg.index * 1.2, levelCfg, 0.48);
      this._buildMountainRing(1440, 26, 360, 184, levelCfg.mountains.outer[0], levelCfg.mountains.outer[1], 5.9 + levelCfg.index * 1.7, levelCfg, 0.72);
    }
    if (levelCfg.celestial && levelCfg.celestial.enabled) {
      this._buildCelestialBodies(levelCfg);
    }

    // 4. Procedural Islands / Asteroids + Flora + Waterfalls + Landscape Buddha Statue
    const floraPlacements = [];
    const candyPlacements = [];
    const spookyPlacements = [];
    this._buildAllIslands(levelCfg, rand, floraPlacements, candyPlacements, spookyPlacements);
    this._buildFloraInstances(levelCfg, floraPlacements);
    this._buildLandscapeBuddha(levelCfg);

    // 4B. Painterly Floating Hot Air Balloons (Sunlit Sanctuary)
    if (levelCfg.hasBalloons) {
      this._buildHotAirBalloons(levelCfg, rand);
    }

    // 4C. Spooky Gothic Scenery, Spectral Ghosts & Forked Storm Lightning (Ashen Bastion)
    if (levelCfg.hasSpookyScenery) {
      this._buildSpookyScenery(levelCfg, spookyPlacements, rand);
    }
    if (levelCfg.audio && levelCfg.audio.lightning) {
      this._buildStormLightning(levelCfg);
    }

    // 4D. Occasional Streaking Cosmic Comets (Saturnine Drift)
    if (levelCfg.hasComets) {
      this._buildCosmicComets(levelCfg, rand);
    }

    // 4E. Celestial Finale Wonders: Giant Candy, Sweeping Rainbows & Radiant Angels (Astral Infinite)
    if (levelCfg.hasGiantCandy) {
      this._buildGiantCandy(levelCfg, candyPlacements, rand);
    }
    if (levelCfg.hasRainbows) {
      this._buildRainbows(levelCfg, rand);
    }
    if (levelCfg.hasAngels) {
      this._buildCelestialAngels(levelCfg, rand);
    }

    // 4F. Undersea Realm Wonders: Sea Cave, Whales, Deep-Sea Fish, Mermaids & Whirlpools (Abyssal Deep)
    if (levelCfg.isUndersea) {
      this._buildUnderseaWorld(levelCfg, rand);
    }

    // 5. Themed Ancient Arches / Crystal Gates / Sci-Fi Warp Gates
    this._buildAllArches(levelCfg);

    // 5B. Giant Sculpted Floating Blossoms (Prism Dreamscape)
    if (levelCfg.hasGiantFlowers) {
      this._buildGiantFlowers(levelCfg, rand);
    }

    // 6. Clouds / Nebula Wisps
    if (levelCfg.cloudStyle && levelCfg.cloudStyle.enabled) {
      this._buildClouds(levelCfg, rand);
    }

    // 7. Ambient Wind/Ion Current Ribbons & Swirling Wind-Ring Boost Gates
    this._buildWindRibbons(levelCfg, rand);
    if (!levelCfg.disableWindRings) {
      this._buildWindRings(levelCfg);
    }

    // 8. Realm-Specific Weather Particle Field & Thermal Updraft Columns
    this._buildWeatherParticles(levelCfg, rand);
    if (levelCfg.mechanics && (levelCfg.mechanics.type === 'thermals' || levelCfg.mechanics.type === 'magmaThermals')) {
      this._buildThermalColumns(levelCfg);
    }

    this.lightningIntensity = 0;
    this.nextLightningIn = 1.6 + Math.random() * 1.4;
  }

  _buildHorizonSea(cfg) {
    const cA = new THREE.Color(cfg.seaColors[0]);
    const cB = new THREE.Color(cfg.seaColors[1]);
    const styleMap = {
      cloudSea: 0,
      lavaSea: 1,
      prismSea: 2,
      nebulaVoid: 3,
      stormSea: 4,
      mirrorSea: 5,
      underseaFloor: 6
    };
    const styleVal = styleMap[cfg.seaType] !== undefined ? styleMap[cfg.seaType] : 0;
    const isVoid = cfg.seaType === 'nebulaVoid';

    this.seaUniforms = {
      uTime: { value: 0 },
      uColA: { value: cA },
      uColB: { value: cB },
      uSunDir: { value: cfg.sunDir.clone().normalize() },
      uSunCol: { value: new THREE.Color(cfg.lights.sunColor) },
      uFogColor: { value: new THREE.Color(cfg.fogColor) },
      uFogDensity: { value: cfg.fogDensity * 0.9 },
      uStyle: { value: styleVal }
    };

    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(3800, 3800, 96, 96),
      new THREE.ShaderMaterial({
        transparent: isVoid,
        depthWrite: !isVoid,
        uniforms: this.seaUniforms,
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uStyle;
          varying vec3 vWorldPos;
          varying float vWave;
          varying float vFogDepth;
          void main() {
            vec3 p = position;
            float w1 = sin(p.x * 0.0085 + uTime * 0.36) * cos(p.y * 0.0075 - uTime * 0.28) * 11.5;
            float w2 = sin(p.x * 0.019 - p.y * 0.015 + uTime * 0.62) * 4.8;
            float w3 = cos(p.x * 0.031 + p.y * 0.024 - uTime * 0.85) * 2.1;
            float amp = uStyle > 4.5 ? 0.32 : (uStyle > 3.5 ? 1.25 : 1.0);
            float w = (w1 + w2 + w3) * amp;
            p.z += w;
            vWave = w;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWorldPos = wp.xyz;
            vec4 mv = viewMatrix * wp;
            vFogDepth = -mv.z;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColA;
          uniform vec3 uColB;
          uniform vec3 uSunDir;
          uniform vec3 uSunCol;
          uniform vec3 uFogColor;
          uniform float uFogDensity;
          uniform float uStyle;
          varying vec3 vWorldPos;
          varying float vWave;
          varying float vFogDepth;

          float hash21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = hash21(i);
            float b = hash21(i + vec2(1.0, 0.0));
            float c = hash21(i + vec2(0.0, 1.0));
            float d = hash21(i + vec2(1.0, 1.0));
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
          }

          float fbm(vec2 p) {
            float v = 0.0;
            float a = 0.5;
            mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
            for (int i = 0; i < 4; i++) {
              v += a * vnoise(p);
              p = rot * p * 2.04 + vec2(17.1, 31.7);
              a *= 0.5;
            }
            return v;
          }

          void main() {
            vec2 xz = vWorldPos.xz;
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 L = normalize(uSunDir);
            vec3 H = normalize(V + L);
            float t = clamp(vWave * 0.035 + 0.5, 0.0, 1.0);
            vec3 base = mix(uColA, uColB, t);

            if (uStyle < 0.5) {
              // Lush sunlit golden-hour sea of billowing clouds
              vec2 uv = xz * 0.0042 + vec2(uTime * 0.018, -uTime * 0.011);
              float q = fbm(uv * 1.45);
              float billow = fbm(uv * 2.3 + vec2(q * 1.15, -q * 0.85));
              float ridge = smoothstep(0.28, 0.84, billow);
              vec3 troughCol = uColA * 0.86;
              vec3 crestCol = mix(uColB, vec3(1.0, 0.97, 0.90), 0.52);
              base = mix(troughCol, crestCol, ridge * 0.78 + t * 0.22);
              // Warm golden sun-path sheen across high cloud billows
              vec3 cloudN = normalize(vec3((billow - 0.5) * 0.35, 1.0, (q - 0.5) * 0.35));
              float spec = pow(max(0.0, dot(cloudN, H)), 14.0) * smoothstep(0.42, 0.82, billow);
              base += uSunCol * spec * 0.42;
            } else if (uStyle < 1.5) {
              // Volcanic Caldera: fractured dark obsidian crust plates over molten glowing magma rivers
              vec2 uv = xz * 0.0095;
              float warp = fbm(uv * 1.4 + vec2(uTime * 0.04, -uTime * 0.03));
              float cracks = abs(fbm(uv * 2.6 + vec2(warp * 2.1, -warp * 1.7)) - 0.5) * 2.0;
              float lavaRiver = 1.0 - smoothstep(0.03, 0.24, cracks);
              float hotCore = 1.0 - smoothstep(0.0, 0.07, cracks);
              float pulse = 0.85 + 0.15 * sin(uTime * 2.1 + warp * 8.0);
              vec3 crust = uColA * (0.78 + warp * 0.42);
              base = mix(crust, uColB * 1.15, lavaRiver * pulse);
              base += vec3(1.0, 0.88, 0.42) * hotCore * 0.95 * pulse;
            } else if (uStyle < 2.5) {
              // Prism Dreamscape: liquid iridescent aurora ocean with caustic ripples
              vec2 uv = xz * 0.0065;
              float flow = fbm(uv * 1.8 + vec2(uTime * 0.05, uTime * 0.03));
              float rip = sin(length(xz) * 0.016 - uTime * 0.95 + flow * 4.5) * 0.5 + 0.5;
              vec3 irid = 0.5 + 0.5 * cos(rip * 5.2 + flow * 3.8 + uTime * 0.35 + vec3(0.0, 2.094, 4.188));
              base = mix(base, irid, 0.56);
              float caustic = pow(smoothstep(0.55, 0.98, fbm(uv * 4.2 - uTime * 0.12)), 2.0);
              base += vec3(0.75, 0.98, 1.0) * caustic * 0.38;
            } else if (uStyle < 3.5) {
              // Saturnine Drift: swirling deep cosmic nebula current
              vec2 uv = xz * 0.0038;
              float neb1 = fbm(uv * 1.8 + vec2(uTime * 0.015, 0.0));
              float neb2 = fbm(uv * 3.6 - vec2(0.0, uTime * 0.012) + neb1);
              base = mix(uColA, uColB, smoothstep(0.28, 0.78, neb2));
              base += vec3(0.45, 0.75, 1.0) * pow(smoothstep(0.62, 0.95, neb1 * neb2 * 2.2), 2.0) * 0.55;
            } else if (uStyle < 4.5) {
              // Ashen Bastion: moody storm-whipped ocean swells with silver-grey seafoam crests
              vec2 uv = xz * 0.011 + vec2(uTime * 0.08, uTime * 0.03);
              float swell = fbm(uv * 2.1);
              float chop = fbm(uv * 5.2 + vec2(swell * 1.6, -uTime * 0.15));
              base = mix(uColA * 0.8, uColB, smoothstep(0.25, 0.85, swell * 0.65 + t * 0.35));
              float foam = smoothstep(0.68, 0.88, chop * 0.6 + t * 0.45);
              base = mix(base, vec3(0.72, 0.78, 0.84), foam * 0.55);
              vec3 waveN = normalize(vec3((chop - 0.5) * 0.55, 1.0, (swell - 0.5) * 0.55));
              float spec = pow(max(0.0, dot(waveN, H)), 24.0);
              base += uSunCol * spec * 0.35;
            } else if (uStyle < 5.5) {
              // Astral Infinite: serene golden-pearl celestial mirror sea with concentric lotus ripples
              vec2 uv = xz * 0.005;
              float mist = fbm(uv * 1.6 + vec2(uTime * 0.02, -uTime * 0.015));
              float ring = sin(length(xz) * 0.022 - uTime * 0.85) * 0.5 + 0.5;
              base = mix(uColA, uColB, smoothstep(0.25, 0.85, mist * 0.65 + ring * 0.35));
              vec3 mirN = normalize(vec3((mist - 0.5) * 0.18, 1.0, (ring - 0.5) * 0.14));
              float spec = pow(max(0.0, dot(mirN, H)), 32.0);
              float fres = pow(1.0 - max(0.0, dot(vec3(0.0, 1.0, 0.0), V)), 3.0);
              base = mix(base, vec3(1.0, 0.96, 0.86), fres * 0.42) + uSunCol * spec * 0.72;
            } else {
              // Abyssal Deep: sculpted sunlit sandy seabed rippling with glowing underwater caustics!
              vec2 uv = xz * 0.012;
              float dune = sin(xz.x * 0.045 + fbm(uv * 1.3) * 3.0) * 0.5 + 0.5;
              vec3 sandDark = vec3(0.05, 0.21, 0.30);
              vec3 sandLit  = vec3(0.16, 0.47, 0.54);
              base = mix(sandDark, sandLit, dune * 0.55 + t * 0.45);
              float c1 = abs(fbm(uv * 3.2 + vec2(uTime * 0.16, -uTime * 0.11)) - 0.5);
              float c2 = abs(fbm(uv * 4.4 - vec2(uTime * 0.13, uTime * 0.17)) - 0.5);
              float causticWeb = (1.0 - smoothstep(0.02, 0.14, c1)) + (1.0 - smoothstep(0.02, 0.14, c2));
              base += vec3(0.38, 0.96, 0.96) * clamp(causticWeb, 0.0, 1.4) * 0.38;
            }

            float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
            vec3 col = mix(base, uFogColor, clamp(fogFactor, 0.0, 1.0));
            float alpha = (uStyle > 2.5 && uStyle < 3.5) ? (0.42 * (1.0 - clamp(fogFactor, 0.0, 1.0))) : 1.0;
            gl_FragColor = vec4(col, alpha);
          }
        `
      })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = cfg.seaType === 'underseaFloor' ? -86 : -114;
    if (isVoid) sea.renderOrder = -5;
    this.root.add(sea);
  }

  /* Volumetric 3D Sculpted Mountain Massif Range with Directional Sunlight & Atmospheric Depth */
  _buildMountainRing(radius, baseHeight, peakScale, segments, colorBase, colorPeak, seedOffset, cfg, hazeAmt) {
    const radialSteps = 4; // 5 radial rings: inner foot -> inner shoulder -> summit ridge -> outer shoulder -> outer foot
    const bandWidth = radius * 0.28;
    const positions = [];
    const elevs = [];
    const indices = [];

    const ridgeHeightAt = (theta, seed) => {
      const r1 = 1.0 - Math.abs(Math.sin(theta * 4.0 + seed));
      const r2 = 1.0 - Math.abs(Math.sin(theta * 9.0 - seed * 1.6));
      const r3 = 1.0 - Math.abs(Math.cos(theta * 17.0 + seed * 0.8));
      const r4 = Math.sin(theta * 29.0 - seed * 2.3) * 0.5 + 0.5;
      const mountain = Math.pow(r1, 1.35) * 0.52 + Math.pow(r2, 1.45) * 0.34 + r3 * 0.19 + r4 * 0.09;
      // Carve sweeping valley passes between towering massifs
      const massifMask = 0.42 + 0.58 * (Math.sin(theta * 3.0 + seed * 0.7) * 0.5 + 0.5);
      return clamp(mountain * massifMask, 0.05, 1.25);
    };

    const profileWeights = [0.0, 0.46, 1.0, 0.52, 0.0];
    const radialOffsets = [-0.52, -0.22, 0.0, 0.24, 0.54];

    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      const mainRidge = ridgeHeightAt(theta, seedOffset);
      const spurL = ridgeHeightAt(theta + 0.14, seedOffset + 2.7);
      const spurR = ridgeHeightAt(theta - 0.12, seedOffset + 5.1);
      const rMeander = Math.sin(theta * 7.0 + seedOffset) * 34 + Math.cos(theta * 13.0 - seedOffset) * 18;

      for (let r = 0; r <= radialSteps; r++) {
        const w = profileWeights[r];
        let hNorm = mainRidge * w;
        if (r === 1) hNorm = Math.max(hNorm, spurL * 0.62);
        if (r === 3) hNorm = Math.max(hNorm, spurR * 0.58);

        const curR = radius + rMeander + radialOffsets[r] * bandWidth;
        const y = r === 0 || r === radialSteps ? -175 : baseHeight + hNorm * peakScale;
        positions.push(Math.cos(theta) * curR, y, Math.sin(theta) * curR);
        elevs.push(r === 0 || r === radialSteps ? 0.0 : clamp(hNorm, 0.0, 1.0));
      }
    }

    const rowLen = radialSteps + 1;
    for (let i = 0; i < segments; i++) {
      for (let r = 0; r < radialSteps; r++) {
        const a = i * rowLen + r;
        const b = (i + 1) * rowLen + r;
        const c = a + 1;
        const d = b + 1;
        indices.push(a, b, c, c, b, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('aElev', new THREE.Float32BufferAttribute(elevs, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const peakCrownColor =
      cfg.skyType === 'golden'
        ? new THREE.Color(0xfff1dc)
        : cfg.skyType === 'volcanic'
        ? new THREE.Color(0xff7836)
        : cfg.skyType === 'psychedelic'
        ? new THREE.Color(0x9cfaff)
        : cfg.skyType === 'astral'
        ? new THREE.Color(0xffffff)
        : new THREE.Color(0xc8d4de);

    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uColBase: { value: new THREE.Color(colorBase) },
        uColPeak: { value: new THREE.Color(colorPeak) },
        uColCrown: { value: peakCrownColor },
        uSunDir: { value: cfg.sunDir.clone().normalize() },
        uSunCol: { value: new THREE.Color(cfg.lights.sunColor) },
        uFogColor: { value: new THREE.Color(cfg.fogColor) },
        uFogDensity: { value: cfg.fogDensity * 0.85 },
        uHazeAmt: { value: hazeAmt || 0.35 }
      },
      vertexShader: /* glsl */ `
        attribute float aElev;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vElev;
        varying float vFogDepth;
        void main() {
          vElev = aElev;
          vNormal = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vec4 mv = viewMatrix * wp;
          vFogDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColBase;
        uniform vec3 uColPeak;
        uniform vec3 uColCrown;
        uniform vec3 uSunDir;
        uniform vec3 uSunCol;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uHazeAmt;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vElev;
        varying float vFogDepth;

        void main() {
          vec3 N = normalize(gl_FrontFacing ? vNormal : -vNormal);
          vec3 L = normalize(uSunDir);
          float ndl = clamp(dot(N, L) * 0.65 + 0.35, 0.0, 1.0);

          // Layered alpine geology: shadowed foothills -> rocky cliffs -> snow/sunlit peak crests
          vec3 shadowSide = uColBase * 0.78;
          vec3 litSide = mix(uColBase, uColPeak, smoothstep(0.12, 0.82, vElev));
          vec3 col = mix(shadowSide, litSide, smoothstep(0.18, 0.88, ndl));

          // Snowline / sunlit summit rim caught on high upward-sloping ridges
          float snowMask = smoothstep(0.62, 0.94, vElev) * smoothstep(0.28, 0.78, N.y + ndl * 0.35);
          col = mix(col, uColCrown, snowMask * 0.56);

          // Golden-hour / atmospheric sunlight rim kiss on peaks facing the sun
          float sunRim = smoothstep(0.55, 0.95, ndl) * smoothstep(0.35, 0.95, vElev);
          col += uSunCol * sunRim * 0.16;

          // Soft valley floor mist & layered horizon aerial perspective
          float valleyMist = (1.0 - smoothstep(0.0, 0.42, vElev)) * 0.48;
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          float totalMist = clamp(max(fogFactor, valleyMist) * 0.88 + uHazeAmt * 0.32, 0.0, 0.94);
          col = mix(col, uFogColor, totalMist);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const mesh = new THREE.Mesh(geo, mat);
    this.root.add(mesh);
  }

  _buildCelestialBodies(cfg) {
    const cel = cfg.celestial;
    const isAstral = cfg.skyType === 'astral';

    // Colossal Ringed Gas Giant Planet with Turbulent Atmospheric Bands & Ring Shadows!
    const planetGroup = new THREE.Group();
    planetGroup.position.set(cel.planetPos[0], cel.planetPos[1], cel.planetPos[2]);

    const planetMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: cfg.sunDir.clone().normalize() },
        uAstral: { value: isAstral ? 1.0 : 0.0 }
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        void main() {
          vLocalPos = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform float uAstral;
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          float lon = atan(vLocalPos.z, vLocalPos.x);
          float lat = vLocalPos.y;
          float eddy = sin(lon * 4.0 + lat * 9.0) * 0.045 + cos(lon * 7.0 - lat * 15.0) * 0.025;
          float band1 = sin((lat + eddy) * 20.0) * 0.5 + 0.5;
          float band2 = cos((lat - eddy * 1.4) * 38.0 + sin(lon * 3.0) * 0.8) * 0.5 + 0.5;
          // Great atmospheric storm oval
          float stormD = length(vec2((lon - 0.6) * 1.6, (lat + 0.18) * 4.2));
          float storm = exp(-stormD * stormD * 2.8);

          vec3 colA = uAstral > 0.5 ? vec3(0.96, 0.88, 0.70) : vec3(0.18, 0.30, 0.58);
          vec3 colB = uAstral > 0.5 ? vec3(0.70, 0.86, 0.99) : vec3(0.84, 0.58, 0.44);
          vec3 colC = uAstral > 0.5 ? vec3(1.0, 0.97, 0.92) : vec3(0.32, 0.74, 0.86);
          vec3 stormCol = uAstral > 0.5 ? vec3(1.0, 0.92, 0.62) : vec3(0.94, 0.62, 0.48);

          vec3 albedo = mix(colA, colB, band1);
          albedo = mix(albedo, colC, band2 * 0.45);
          albedo = mix(albedo, stormCol, storm * 0.65);

          // Subtle equatorial ring shadow band across the planet's mid-latitudes
          float ringShadow = 1.0 - (1.0 - smoothstep(0.0, 0.08, abs(lat - 0.06))) * 0.35;
          float diff = smoothstep(-0.22, 0.82, dot(N, L)) * ringShadow;
          float fresnel = pow(max(0.0, 1.0 - abs(dot(N, V))), 2.8);
          vec3 rimCol = uAstral > 0.5 ? vec3(1.0, 0.95, 0.78) : vec3(0.42, 0.90, 1.0);

          vec3 col = albedo * (0.12 + diff * 0.98) + rimCol * fresnel * (0.32 + diff * 0.72);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const planet = new THREE.Mesh(new THREE.SphereGeometry(cel.planetRadius, 56, 40), planetMat);
    planetGroup.add(planet);

    // Translucent multi-band planetary ring system with Cassini division & planetary eclipse shadow
    const ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uInner: { value: cel.ringInner },
        uOuter: { value: cel.ringOuter },
        uPlanetR: { value: cel.planetRadius },
        uPlanetPos: { value: new THREE.Vector3(cel.planetPos[0], cel.planetPos[1], cel.planetPos[2]) },
        uSunDir: { value: cfg.sunDir.clone().normalize() },
        uAstral: { value: isAstral ? 1.0 : 0.0 }
      },
      vertexShader: /* glsl */ `
        varying float vDist;
        varying vec3 vWorldPos;
        void main() {
          vDist = length(position.xy);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uInner;
        uniform float uOuter;
        uniform float uPlanetR;
        uniform vec3 uPlanetPos;
        uniform vec3 uSunDir;
        uniform float uAstral;
        varying float vDist;
        varying vec3 vWorldPos;
        void main() {
          float t = clamp((vDist - uInner) / (uOuter - uInner), 0.0, 1.0);
          float stripes = 0.5 + 0.35 * sin(t * 58.0) + 0.15 * cos(t * 145.0);
          float cassiniGap = 1.0 - smoothstep(0.54, 0.58, t) * (1.0 - smoothstep(0.63, 0.67, t)) * 0.88;
          float enckeGap = 1.0 - smoothstep(0.81, 0.825, t) * (1.0 - smoothstep(0.835, 0.85, t)) * 0.65;
          float edgeFade = smoothstep(0.0, 0.07, t) * (1.0 - smoothstep(0.89, 1.0, t));

          // Cast realistic soft planet shadow across the back of the rings
          vec3 rel = vWorldPos - uPlanetPos;
          float proj = dot(rel, uSunDir);
          float perpDist = length(rel - uSunDir * proj);
          float shadow = proj < 0.0 ? smoothstep(uPlanetR * 0.88, uPlanetR * 1.05, perpDist) : 1.0;

          vec3 colA = uAstral > 0.5 ? vec3(1.0, 0.94, 0.74) : vec3(0.56, 0.86, 0.99);
          vec3 colB = uAstral > 0.5 ? vec3(0.86, 0.93, 1.0) : vec3(0.96, 0.76, 0.60);
          vec3 col = mix(colA, colB, t) * (0.28 + 0.72 * shadow);
          gl_FragColor = vec4(col, edgeFade * cassiniGap * enckeGap * (0.26 + stripes * 0.48));
        }
      `
    });

    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(cel.ringInner, cel.ringOuter, 128), ringMat);
    ringMesh.rotation.set(Math.PI * 0.42, 0.25, -0.35);
    ringMesh.renderOrder = -2;
    planetGroup.add(ringMesh);

    // Soft atmospheric planet glow halo
    const planetAura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createBuddhaAuraTexture(),
        color: isAstral ? 0xfff2cc : 0x56c6ff,
        transparent: true,
        opacity: isAstral ? 0.34 : 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      })
    );
    planetAura.scale.set(cel.planetRadius * 3.1, cel.planetRadius * 3.1, 1);
    planetAura.renderOrder = -3;
    planetGroup.add(planetAura);

    this.root.add(planetGroup);
    this.rotatingProps.push({ obj: planet, speedY: 0.014 });

    // Distant Cratered Crescent Moon with Smooth Lunar Mare & Crater Shader
    const moonMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: cfg.sunDir.clone().normalize() },
        uAstral: { value: isAstral ? 1.0 : 0.0 }
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vLocal;
        varying vec3 vWorldPos;
        void main() {
          vLocal = normalize(position);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform float uAstral;
        varying vec3 vNormal;
        varying vec3 vLocal;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          // Lunar maria (dark basalt plains) + sculpted impact craters
          float mare = sin(vLocal.x * 4.2 + vLocal.z * 2.5) * cos(vLocal.y * 3.6 - vLocal.x * 1.8) * 0.5 + 0.5;
          float c1 = abs(sin(vLocal.x * 13.0) * cos(vLocal.y * 11.0 + vLocal.z * 9.0));
          float c2 = abs(sin(vLocal.z * 23.0 - vLocal.x * 19.0) * cos(vLocal.y * 21.0));
          float craterShade = 0.84 + 0.16 * smoothstep(0.15, 0.72, c1) + 0.08 * smoothstep(0.25, 0.8, c2);

          vec3 highland = uAstral > 0.5 ? vec3(0.98, 0.95, 0.90) : vec3(0.80, 0.85, 0.94);
          vec3 mariaCol = uAstral > 0.5 ? vec3(0.76, 0.78, 0.88) : vec3(0.46, 0.52, 0.64);
          vec3 albedo = mix(mariaCol, highland, smoothstep(0.32, 0.72, mare)) * craterShade;

          float diff = smoothstep(-0.14, 0.78, dot(N, L));
          float earthshine = 0.09 + 0.16 * pow(max(0.0, 1.0 - abs(dot(N, V))), 2.2);
          vec3 col = albedo * (earthshine + diff * 0.96);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const moon = new THREE.Mesh(new THREE.SphereGeometry(cel.moonRadius, 40, 32), moonMat);
    moon.position.set(cel.moonPos[0], cel.moonPos[1], cel.moonPos[2]);
    this.root.add(moon);
    this.rotatingProps.push({ obj: moon, speedY: -0.02 });
  }

  _buildAllIslands(cfg, rand, floraPlacements, candyPlacements = [], spookyPlacements = []) {
    // Distinct island layout gently varied by level seed while keeping central orbit clear & scenic!
    const baseSpecs = [
      { x: 0, y: 10, z: 0, r: 44, d: 46 },
      { x: 132, y: 34, z: -64, r: 30, d: 38 },
      { x: -128, y: 48, z: -78, r: 34, d: 42 },
      { x: -152, y: 18, z: 86, r: 28, d: 34 },
      { x: 122, y: 62, z: 112, r: 32, d: 44 },
      { x: 12, y: 78, z: -176, r: 36, d: 48 },
      { x: -16, y: 24, z: 168, r: 29, d: 35 },
      { x: 188, y: 12, z: 18, r: 24, d: 30 },
      { x: -195, y: 72, z: -4, r: 26, d: 36 },
      { x: 268, y: 92, z: -165, r: 40, d: 56 },
      { x: -274, y: 112, z: -182, r: 42, d: 60 },
      { x: -292, y: 42, z: 168, r: 36, d: 48 },
      { x: 264, y: 48, z: 215, r: 38, d: 52 },
      { x: 45, y: 136, z: -315, r: 44, d: 64 },
      { x: -62, y: 98, z: 305, r: 38, d: 50 },
      { x: 348, y: 64, z: 42, r: 34, d: 46 },
      { x: -358, y: 84, z: 32, r: 36, d: 54 },
      { x: 82, y: -12, z: -96, r: 20, d: 28 },
      { x: -86, y: -8, z: 96, r: 22, d: 28 },
      { x: 182, y: 128, z: -22, r: 24, d: 42 },
      { x: -175, y: 132, z: 124, r: 26, d: 44 },
      { x: 145, y: 148, z: 196, r: 25, d: 46 },
      { x: -158, y: 144, z: -206, r: 28, d: 48 },
      { x: 318, y: 15, z: -248, r: 28, d: 38 },
      { x: -310, y: 24, z: 268, r: 30, d: 40 },
      { x: 22, y: 158, z: 94, r: 22, d: 40 }
    ];

    const rotAngle = cfg.index * 0.72;
    const cosR = Math.cos(rotAngle);
    const sinR = Math.sin(rotAngle);

    this.islandSpecs = baseSpecs
      .map((s, idx) => {
        if (idx === 0) return { ...s };
        const rx = s.x * cosR - s.z * sinR;
        const rz = s.x * sinR + s.z * cosR;
        const yOff = (rand() - 0.5) * 16;
        return { x: rx, y: s.y + yOff, z: rz, r: s.r, d: s.d };
      })
      .filter((s, idx) => {
        // Keep the monumental fly-through Sea Cave corridor in Abyssal Deep completely unobstructed!
        if (cfg.hasSeaCave && idx !== (cfg.buddhaStyle ? cfg.buddhaStyle.islandIdx : -1)) {
          if (Math.abs(s.x) < 92 && s.z < -68 && s.z > -278) return false;
        }
        return true;
      });

    // Shared high-craft terrain textures & materials created once per realm for silky performance
    const cliffTex = createIslandCliffTexture(cfg.skyType);
    const turfTex = createGrassTurfTexture(cfg.skyType);
    const regolithTex = cfg.islandShape === 'asteroid' ? createAsteroidRegolithTexture() : null;
    const auraTex = createBuddhaAuraTexture();

    const mats = {
      cliffTex,
      turfTex,
      auraTex,
      cliffMat: new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: cliffTex,
        bumpMap: cliffTex,
        bumpScale: cfg.islandShape === 'jagged' ? 0.55 : 0.38,
        roughness: cfg.skyType === 'astral' ? 0.62 : 0.88,
        metalness: cfg.skyType === 'astral' ? 0.14 : 0.04
      }),
      turfMat: new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: turfTex,
        bumpMap: turfTex,
        bumpScale: 0.18,
        roughness: cfg.skyType === 'psychedelic' ? 0.58 : cfg.skyType === 'astral' ? 0.48 : 0.84,
        metalness: cfg.skyType === 'astral' ? 0.12 : 0.02
      }),
      asteroidMat: regolithTex
        ? new THREE.MeshStandardMaterial({
            vertexColors: true,
            map: regolithTex,
            bumpMap: regolithTex,
            bumpScale: 0.58,
            roughness: 0.86,
            metalness: 0.18
          })
        : null,
      vineMat: new THREE.MeshStandardMaterial({
        color:
          cfg.skyType === 'golden'
            ? 0x3b7a4c
            : cfg.skyType === 'psychedelic'
            ? 0x45f5dc
            : cfg.skyType === 'bleak'
            ? 0x323940
            : cfg.skyType === 'volcanic'
            ? 0x2b1818
            : cfg.skyType === 'undersea'
            ? 0x24b898
            : 0xf4dc96,
        emissive:
          cfg.skyType === 'psychedelic'
            ? 0x168078
            : cfg.skyType === 'undersea'
            ? 0x12665e
            : cfg.skyType === 'volcanic'
            ? 0x8f2908
            : cfg.skyType === 'astral'
            ? 0x8c6f28
            : 0x000000,
        emissiveIntensity: cfg.skyType === 'psychedelic' || cfg.skyType === 'astral' ? 0.65 : cfg.skyType === 'undersea' ? 0.5 : cfg.skyType === 'volcanic' ? 0.45 : 0,
        roughness: cfg.skyType === 'astral' ? 0.3 : 0.78,
        metalness: cfg.skyType === 'astral' ? 0.68 : 0.05
      }),
      satRockMat: new THREE.MeshStandardMaterial({
        color: cfg.islandPalette.cliffA,
        map: regolithTex || cliffTex,
        bumpMap: regolithTex || cliffTex,
        bumpScale: 0.35,
        roughness: 0.88,
        metalness: cfg.islandShape === 'asteroid' ? 0.16 : 0.05
      }),
      satCapMat: new THREE.MeshStandardMaterial({
        color: cfg.islandPalette.tops[0],
        map: turfTex,
        roughness: 0.82,
        metalness: 0.04
      })
    };

    const boulderPlacements = [];
    const detailPlacements = [];

    this.islandSpecs.forEach((spec, idx) => {
      this._buildSingleIsland(
        spec.x, spec.y, spec.z, spec.r, spec.d, idx, cfg, rand,
        floraPlacements, boulderPlacements, detailPlacements, mats, candyPlacements, spookyPlacements
      );
    });

    this._buildIslandGroundDetails(cfg, boulderPlacements, detailPlacements, mats, rand);
  }

  _buildSingleIsland(cx, cy, cz, radius, depth, idx, cfg, rand, floraPlacements, boulderPlacements, detailPlacements, mats, candyPlacements = [], spookyPlacements = []) {
    const group = new THREE.Group();
    group.position.set(cx, cy, cz);

    const pal = cfg.islandPalette;
    const topBase = new THREE.Color(pal.tops[idx % pal.tops.length]);
    const topSun = new THREE.Color(pal.topSun);
    const cliffA = new THREE.Color(pal.cliffA);
    const cliffB = new THREE.Color(pal.cliffB);
    const cliffC = new THREE.Color(pal.cliffC);
    const cTmp = new THREE.Color();

    const isBuddhaIsland = Boolean(cfg.buddhaStyle && cfg.buddhaStyle.islandIdx === idx);
    const isJagged = cfg.islandShape === 'jagged';
    const isAsteroid = cfg.islandShape === 'asteroid';
    const p1 = rand() * Math.PI * 2;
    const p2 = rand() * Math.PI * 2;
    const p3 = rand() * Math.PI * 2;

    // Decide sky-pool & connected cliffside waterfall placement BEFORE sculpting so terrain carves a real basin!
    const hasIslandPool = !isBuddhaIsland && !isAsteroid && pal.hasPools && radius >= 28 && rand() < 0.62;
    const wfAngle = rand() * Math.PI * 2;
    const poolDist = radius * 0.28;
    const poolX = Math.cos(wfAngle) * poolDist;
    const poolZ = Math.sin(wfAngle) * poolDist;
    const poolRadius = radius * 0.30;

    // Shared deterministic organic silhouette radius factor
    const lobeAt = (angle) =>
      1.0 +
      (isJagged ? 0.24 : 0.17) * Math.sin(angle * 3 + p1) +
      (isJagged ? 0.14 : 0.10) * Math.cos(angle * 5 - p2) +
      0.06 * Math.sin(angle * 7 + p3);

    // Shared exact island top-surface height (relative to cy) so flora, Buddha, pools & boulders sit 100% grounded!
    const getSurfaceY = (tx, tz) => {
      const ang = Math.atan2(tz, tx);
      const maxR = Math.max(1.0, radius * lobeAt(ang));
      const rNorm = Math.hypot(tx, tz) / maxR;
      if (isAsteroid) {
        const plateau = isBuddhaIsland ? radius * 0.14 : radius * 0.13 * (1 - smoothstep(0.15, 0.92, rNorm));
        return plateau;
      }
      let mound = (1.0 - smoothstep(0.14, 0.96, rNorm)) * (radius * (isJagged ? 0.16 : 0.135));
      let undul =
        Math.sin(tx * 0.13 + p1) * Math.cos(tz * 0.13 - p2) * (1.0 - smoothstep(0.55, 1.0, rNorm)) * (isJagged ? 1.15 : 0.82);
      if (isBuddhaIsland) {
        // Serene flat sanctuary hilltop plateau right under the monumental Buddha plinth
        const flatBlend = 1.0 - smoothstep(0.28, 0.54, rNorm);
        mound = lerp(mound, radius * 0.135, flatBlend);
        undul *= 1.0 - flatBlend;
      }
      let y = mound + undul;
      if (hasIslandPool) {
        const dp = Math.hypot(tx - poolX, tz - poolZ) / poolRadius;
        if (dp < 1.35) {
          y -= (1.0 - smoothstep(0.25, 1.35, dp)) * (radius * 0.085);
        }
        // Subtle carved spillway groove leading straight from the pool to the waterfall cliff lip!
        const angDiff = Math.abs(Math.atan2(Math.sin(ang - wfAngle), Math.cos(ang - wfAngle)));
        if (angDiff < 0.24 && rNorm > 0.22) {
          const chMask = (1.0 - smoothstep(0.06, 0.24, angDiff)) * smoothstep(0.22, 0.45, rNorm);
          y -= chMask * 1.45;
        }
      }
      return y;
    };

    if (isAsteroid) {
      // HIGH-RESOLUTION MULTI-CRATERED COSMIC ASTEROID (Saturnine Drift)
      const geo = new THREE.IcosahedronGeometry(radius * 0.82, 4);
      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const dir = new THREE.Vector3();

      // Deterministic 3D impact craters with bowls & raised ejecta rims
      const craters = [];
      const cCount = 6 + Math.floor(rand() * 3);
      for (let c = 0; c < cCount; c++) {
        const ca = rand() * Math.PI * 2;
        const ce = (rand() - 0.5) * 1.6;
        craters.push({
          nx: Math.cos(ca) * Math.cos(ce),
          ny: Math.sin(ce),
          nz: Math.sin(ca) * Math.cos(ce),
          rad: 0.22 + rand() * 0.24,
          depth: 0.07 + rand() * 0.08
        });
      }
      const veinGlow = new THREE.Color(0x4be8ff);

      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        dir.set(vx, vy, vz).normalize();

        // Organic craggy rock macro-shape
        let disp =
          1.0 +
          0.18 * Math.sin(dir.x * 3.6 + p1) * Math.cos(dir.z * 3.8 - p2) +
          0.11 * Math.cos(dir.y * 5.2 + p3) +
          0.06 * Math.sin((dir.x + dir.z) * 8.5 + p2);

        // Parabolic impact craters + raised bright ejecta rims
        let craterAO = 0;
        let rimLight = 0;
        for (let c = 0; c < craters.length; c++) {
          const cr = craters[c];
          const dot = clamp(dir.x * cr.nx + dir.y * cr.ny + dir.z * cr.nz, -1, 1);
          const angDist = Math.acos(dot);
          if (angDist < cr.rad * 1.45) {
            const u = angDist / cr.rad;
            if (u < 1.0) {
              const bowl = (1.0 - u * u) * cr.depth;
              disp -= bowl;
              craterAO = Math.max(craterAO, (1.0 - u * u) * 0.32);
            }
            // Raised circular rim around u ~ 1.05
            const rim = Math.exp(-Math.pow((u - 1.04) / 0.22, 2)) * cr.depth * 0.42;
            disp += rim;
            rimLight = Math.max(rimLight, rim * 3.2);
          }
        }

        // Smooth upper crown for crystal spires & Buddha sanctuary
        const yScale = dir.y > 0.15 ? 0.62 : 0.88;
        vx *= disp;
        vy *= disp * yScale;
        vz *= disp;
        if (isBuddhaIsland && dir.y > 0.68) {
          const flatW = smoothstep(0.68, 0.88, dir.y);
          vy = lerp(vy, radius * 0.49, flatW);
        }
        pos.setXYZ(i, vx, vy, vz);

        if (dir.y > 0.28) {
          cTmp.copy(topBase).lerp(topSun, clamp(dir.y * 0.68 + rimLight, 0, 1));
        } else if (dir.y > -0.25) {
          cTmp.copy(cliffA).lerp(cliffB, clamp(0.5 - dir.y, 0, 1));
        } else {
          cTmp.copy(cliffB).lerp(cliffC, clamp((-dir.y - 0.25) / 0.75, 0, 1));
        }
        // Subtle luminescent mineral vein in deep tectonic seams
        const seam = Math.exp(-Math.pow(Math.sin(dir.x * 9.0 + dir.y * 7.0 + p1) / 0.08, 2));
        if (seam > 0.25 && dir.y < 0.3) cTmp.lerp(veinGlow, seam * 0.42);
        const shade = clamp(1.0 - craterAO + rimLight * 0.22, 0.64, 1.18);
        colors[i * 3] = Math.min(1.15, cTmp.r * shade);
        colors[i * 3 + 1] = Math.min(1.15, cTmp.g * shade);
        colors[i * 3 + 2] = Math.min(1.15, cTmp.b * shade);
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      const astMesh = new THREE.Mesh(geo, mats.asteroidMat);
      astMesh.position.y = -radius * 0.35;
      astMesh.castShadow = true;
      astMesh.receiveShadow = true;
      group.add(astMesh);
    } else {
      // 1. SCULPTED STRATIFIED FLOATING CLIFF BODY (32 radial × 14 vertical rings, smooth rock texture!)
      const radialSegs = isJagged ? 26 : 32;
      const heightSegs = 14;
      const cliffGeo = new THREE.CylinderGeometry(radius, 0.65, depth, radialSegs, heightSegs, false);
      const pos = cliffGeo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const lavaGlow = new THREE.Color(0xff6b1a);
      const prismVein = new THREE.Color(0x52fff0);

      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const normY = clamp((vy + depth * 0.5) / depth, 0, 1);
        const r = Math.hypot(vx, vz);
        const angle = Math.atan2(vz, vx);
        const lobe = lobeAt(angle);

        // Stratified geological shelf profile + bold vertical rock buttresses + organic curved root spire
        let profile;
        if (normY > 0.90) {
          profile = 0.96 - (normY - 0.90) * 0.25;
        } else if (normY > 0.68) {
          const u = (normY - 0.68) / 0.22;
          profile = 0.80 + smoothstep(0, 1, u) * 0.18;
        } else {
          profile = Math.pow(normY / 0.68, isJagged ? 1.48 : 1.24) * 0.80;
        }

        // Horizontal sedimentary rock ledges & vertical fluted cliff ribs
        const strata = Math.sin(normY * Math.PI * 10 + Math.sin(angle * 3 + p1) * 1.2) * (isJagged ? 0.048 : 0.032) * (1 - normY * 0.35);
        const rib =
          Math.sin(angle * (isJagged ? 9 : 11) + p2 + normY * 2.1) *
          (isJagged ? 0.095 : 0.056) *
          smoothstep(0.06, 0.80, normY) *
          (1.0 - smoothstep(0.86, 1.0, normY));
        const crag = Math.cos(angle * 15 - normY * 8 + p3) * 0.028 * (1 - normY * 0.5);

        const radMult = Math.max(0.04, (profile + strata + rib + crag) * lobe);
        // Subtle organic lower-spire lean so every island has a unique natural tail
        const leanX = Math.cos(p1) * Math.pow(1.0 - normY, 2.2) * radius * 0.18;
        const leanZ = Math.sin(p1) * Math.pow(1.0 - normY, 2.2) * radius * 0.18;

        if (r > 0.001) {
          const rRatio = r / Math.max(0.001, radius);
          const targetR = rRatio * radius * radMult;
          const factor = targetR / r;
          vx = vx * factor + leanX;
          vz = vz * factor + leanZ;
        } else {
          vx += leanX;
          vz += leanZ;
        }

        if (normY > 0.985) {
          // Tuck top of cliff gently underneath the overhanging turf mantle
          vy = depth * 0.5 + getSurfaceY(vx, vz) - 0.85;
        } else if (normY < 0.84) {
          vy += (Math.sin(angle * 4 + normY * 10 + p2) * (isJagged ? 2.2 : 1.3) + Math.cos(angle * 7 - normY * 7) * 0.75) * (1 - normY);
        }

        pos.setXYZ(i, vx, vy, vz);

        // Rich geological vertex shading: cliff strata + overhang shadow AO + sunlight gradient
        if (normY > 0.72) {
          cTmp.copy(cliffA).lerp(cliffB, (1.0 - normY) / 0.28);
        } else {
          cTmp.copy(cliffB).lerp(cliffC, clamp(1.0 - normY / 0.72, 0, 1));
        }

        const bandShade = 0.88 + 0.16 * (0.5 + 0.5 * Math.sin(normY * 28.0 + Math.sin(angle * 3) * 1.4));
        const overhangAO = 1.0 - smoothstep(0.82, 0.97, normY) * 0.24;
        const ribAO = 1.0 + rib * 1.35;
        const sunMix = clamp(0.5 + (vx * cfg.sunDir.x + vz * cfg.sunDir.z) / (radius * 1.8), 0, 1);
        const litBoost = 0.84 + sunMix * 0.28;

        // Realm-specific glowing cliff mineral / magma fissures
        if (cfg.skyType === 'volcanic' && rib < -0.045 && normY > 0.15 && normY < 0.82) {
          cTmp.lerp(lavaGlow, clamp((-rib - 0.045) * 14, 0, 0.82));
        } else if (cfg.skyType === 'psychedelic' && Math.abs(strata) > 0.025 && normY > 0.25 && normY < 0.85) {
          cTmp.lerp(prismVein, 0.34);
        }

        const finalS = clamp(bandShade * overhangAO * ribAO * litBoost, 0.52, 1.24);
        colors[i * 3] = Math.min(1.18, cTmp.r * finalS);
        colors[i * 3 + 1] = Math.min(1.18, cTmp.g * finalS);
        colors[i * 3 + 2] = Math.min(1.18, cTmp.b * finalS);
      }

      cliffGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      cliffGeo.computeVertexNormals();
      const cliffMesh = new THREE.Mesh(cliffGeo, mats.cliffMat);
      cliffMesh.position.y = -depth * 0.5;
      cliffMesh.castShadow = true;
      cliffMesh.receiveShadow = true;
      group.add(cliffMesh);

      // 2. SCULPTED OVERHANGING TURF / MEADOW / MOSS / ALABASTER MANTLE CAP
      // Smooth polar grid with scalloped overhanging grassy cliff-lip skirt!
      const capRadSegs = 36;
      const topRings = 8;
      const skirtRings = 4;
      const totalRings = topRings + skirtRings;
      const capPos = [];
      const capUvs = [];
      const capCols = [];
      const capIdx = [];
      const rimThickness = 2.6 + radius * 0.058;
      const mossShadow = topBase.clone().multiplyScalar(0.55);

      // Center vertex (index 0)
      const cy0 = getSurfaceY(0, 0);
      capPos.push(0, cy0, 0);
      capUvs.push(0.5, 0.5);
      cTmp.copy(topBase).lerp(topSun, 0.38);
      capCols.push(cTmp.r, cTmp.g, cTmp.b);

      for (let ring = 1; ring <= totalRings; ring++) {
        for (let s = 0; s <= capRadSegs; s++) {
          const angle = (s / capRadSegs) * Math.PI * 2;
          const lobe = lobeAt(angle);
          const scallop = 1.0 + 0.038 * Math.sin(angle * 13 + p2) + 0.022 * Math.cos(angle * 19 - p3);
          const edgeR = radius * lobe;
          let px, py, pz, shadeMult = 1.0, sunWeight = 0.0;

          if (ring <= topRings) {
            const frac = ring / topRings; // 0..1 across island top
            const rCur = edgeR * frac * (1.0 + 0.058 * smoothstep(0.75, 1.0, frac) * scallop);
            px = Math.cos(angle) * rCur;
            pz = Math.sin(angle) * rCur;
            py = getSurfaceY(px, pz) - smoothstep(0.84, 1.0, frac) * 0.45;
            sunWeight = clamp(0.42 + (px * cfg.sunDir.x + pz * cfg.sunDir.z) / (radius * 1.6), 0, 1);
            // Warm grassy edge highlights + lush sunlit center
            shadeMult = 0.94 + (1.0 - frac) * 0.1 + Math.sin(px * 0.22 + pz * 0.19) * 0.05;
          } else {
            // Overhanging turf lip curling organically down & tucking cleanly into the cliff face
            const k = (ring - topRings) / skirtRings; // 0.25, 0.5, 0.75, 1.0
            const lipBulge = k < 0.75 ? 1.058 - (k / 0.75) * 0.065 : lerp(0.993, 0.85, (k - 0.75) / 0.25);
            const rCur = edgeR * lipBulge * (k < 0.85 ? scallop : 1.0);
            px = Math.cos(angle) * rCur;
            pz = Math.sin(angle) * rCur;
            const rimBaseY = getSurfaceY(Math.cos(angle) * edgeR, Math.sin(angle) * edgeR) - 0.45;
            const drip = (0.72 + 0.28 * Math.sin(angle * 9 + p1) + 0.18 * Math.cos(angle * 15 - p2)) * rimThickness;
            py = rimBaseY - Math.pow(Math.min(1.0, k / 0.85), 1.1) * drip;
            sunWeight = clamp(0.35 + (px * cfg.sunDir.x + pz * cfg.sunDir.z) / (radius * 1.9), 0, 1) * (1 - k * 0.72);
            shadeMult = lerp(0.95, 0.62, k);
          }

          capPos.push(px, py, pz);
          capUvs.push(0.5 + (px / (radius * 2.2)), 0.5 + (pz / (radius * 2.2)));

          cTmp.copy(topBase).lerp(topSun, sunWeight * 0.58);
          if (ring > topRings) {
            cTmp.lerp(mossShadow, ((ring - topRings) / skirtRings) * 0.42);
          }
          // Slightly richer wet mossy shore color right around sky pools
          if (hasIslandPool && ring <= topRings) {
            const dp = Math.hypot(px - poolX, pz - poolZ) / poolRadius;
            if (dp < 1.3) {
              cTmp.lerp(cliffA, (1.0 - smoothstep(0.6, 1.3, dp)) * 0.45);
            }
          }
          capCols.push(
            Math.min(1.16, cTmp.r * shadeMult),
            Math.min(1.16, cTmp.g * shadeMult),
            Math.min(1.16, cTmp.b * shadeMult)
          );
        }
      }

      const ringStride = capRadSegs + 1;
      // Inner fan connecting center vertex (0) to ring 1
      for (let s = 0; s < capRadSegs; s++) {
        capIdx.push(0, 1 + s + 1, 1 + s);
      }
      // Quads between consecutive rings
      for (let ring = 1; ring < totalRings; ring++) {
        const rowA = 1 + (ring - 1) * ringStride;
        const rowB = 1 + ring * ringStride;
        for (let s = 0; s < capRadSegs; s++) {
          const a = rowA + s;
          const b = rowA + s + 1;
          const c = rowB + s;
          const d = rowB + s + 1;
          capIdx.push(a, b, c, c, b, d);
        }
      }

      const capGeo = new THREE.BufferGeometry();
      capGeo.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
      capGeo.setAttribute('uv', new THREE.Float32BufferAttribute(capUvs, 2));
      capGeo.setAttribute('color', new THREE.Float32BufferAttribute(capCols, 3));
      capGeo.setIndex(capIdx);
      capGeo.computeVertexNormals();

      const capMesh = new THREE.Mesh(capGeo, mats.turfMat);
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      group.add(capMesh);

      // 3. HANGING CLIFF VINES / BIOLUMINESCENT ROOTS / STALACTITES / CELESTIAL CHAINS
      if (radius >= 24) {
        const vineCount = Math.min(6, 3 + Math.floor(radius / 14));
        for (let v = 0; v < vineCount; v++) {
          const va = (v / vineCount) * Math.PI * 2 + rand() * 0.7;
          const vRad = radius * lobeAt(va) * (0.72 + rand() * 0.22);
          const vx0 = Math.cos(va) * vRad;
          const vz0 = Math.sin(va) * vRad;
          const vy0 = -depth * (0.14 + rand() * 0.18);
          const vLen = 10 + rand() * (depth * 0.42);
          const swayX = (rand() - 0.5) * 3.2;
          const swayZ = (rand() - 0.5) * 3.2;
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(vx0, vy0, vz0),
            new THREE.Vector3(vx0 + swayX * 0.45, vy0 - vLen * 0.35, vz0 + swayZ * 0.45),
            new THREE.Vector3(vx0 - swayX * 0.25, vy0 - vLen * 0.72, vz0 + swayZ * 0.75),
            new THREE.Vector3(vx0 + swayX * 0.2, vy0 - vLen, vz0 + swayZ * 0.35)
          ]);
          const vineGeo = new THREE.TubeGeometry(curve, 8, 0.22 + rand() * 0.22, 5, false);
          const vp = vineGeo.attributes.position;
          // Taper gracefully to a delicate hanging tip
          const ringS = 6;
          const ptC = new THREE.Vector3();
          for (let ti = 0; ti <= 8; ti++) {
            const frac = ti / 8;
            curve.getPointAt(frac, ptC);
            const tScale = 1.0 - frac * 0.78;
            for (let ri = 0; ri < ringS; ri++) {
              const vi = ti * ringS + ri;
              vp.setXYZ(
                vi,
                ptC.x + (vp.getX(vi) - ptC.x) * tScale,
                ptC.y + (vp.getY(vi) - ptC.y) * tScale,
                ptC.z + (vp.getZ(vi) - ptC.z) * tScale
              );
            }
          }
          vineGeo.computeVertexNormals();
          group.add(new THREE.Mesh(vineGeo, mats.vineMat));
        }
      }
    }

    // 4. CONNECTED NATURAL BASIN SKY-POOL, SHORELINE BOULDERS, PARABOLIC WATERFALL & MIST PLUME
    if (hasIslandPool) {
      const poolY = getSurfaceY(poolX, poolZ) + radius * 0.048;
      const isLavaPool = cfg.skyType === 'volcanic';
      const poolUniforms = {
        uTime: { value: 0 },
        uColA: { value: new THREE.Color(pal.poolColor) },
        uColB: { value: new THREE.Color(pal.poolEmissive) },
        uSunDir: { value: cfg.sunDir.clone().normalize() },
        uIsLava: { value: isLavaPool ? 1.0 : 0.0 }
      };

      // Organic scalloped pool surface geometry
      const poolGeo = new THREE.CircleGeometry(poolRadius * 1.06, 28);
      const pp = poolGeo.attributes.position;
      for (let i = 1; i < pp.count; i++) {
        const px = pp.getX(i), py = pp.getY(i);
        const a = Math.atan2(py, px);
        const sc = 0.88 + 0.14 * Math.sin(a * 3 + p2) + 0.08 * Math.cos(a * 5 - p1);
        pp.setXYZ(i, px * sc, py * sc, 0);
      }
      poolGeo.computeVertexNormals();

      const poolMat = new THREE.ShaderMaterial({
        transparent: !isLavaPool,
        uniforms: poolUniforms,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColA;
          uniform vec3 uColB;
          uniform vec3 uSunDir;
          uniform float uIsLava;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float rip1 = sin(r * 16.0 - uTime * 2.6 + sin(p.x * 6.0) * 0.8) * 0.5 + 0.5;
            float rip2 = cos((p.x * 9.0 + p.y * 7.0) + uTime * 2.0) * 0.5 + 0.5;
            float caustic = smoothstep(0.55, 0.96, rip1 * 0.6 + rip2 * 0.4);
            float shore = smoothstep(0.68, 0.98, r);
            vec3 col = mix(uColB * 1.15, uColA, 0.45 + (1.0 - r) * 0.45 + rip1 * 0.18);
            if (uIsLava > 0.5) {
              col += vec3(1.0, 0.86, 0.35) * caustic * 0.85;
              col = mix(col, vec3(0.22, 0.08, 0.06), shore * 0.72);
              gl_FragColor = vec4(col, 1.0);
            } else {
              vec3 V = normalize(cameraPosition - vWorldPos);
              vec3 H = normalize(V + normalize(uSunDir));
              float spec = pow(max(0.0, H.y), 24.0) * (0.45 + caustic * 0.55);
              col += vec3(1.0, 0.98, 0.92) * (caustic * 0.22 + spec * 0.72 + shore * 0.36);
              gl_FragColor = vec4(col, 0.88 - shore * 0.28);
            }
          }
        `
      });
      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(poolX, poolY, poolZ);
      group.add(pool);
      this.waterfalls.push(poolUniforms);

      // Ring of natural shoreline boulders framing the sky-pool (leaving spillway notch open toward wfAngle!)
      const rimRocks = 8;
      for (let k = 0; k < rimRocks; k++) {
        const ra = (k / rimRocks) * Math.PI * 2 + rand() * 0.25;
        const angDiff = Math.abs(Math.atan2(Math.sin(ra - wfAngle), Math.cos(ra - wfAngle)));
        if (angDiff < 0.38) continue;
        const bx = poolX + Math.cos(ra) * poolRadius * (0.94 + rand() * 0.14);
        const bz = poolZ + Math.sin(ra) * poolRadius * (0.94 + rand() * 0.14);
        boulderPlacements.push({
          x: cx + bx,
          y: cy + getSurfaceY(bx, bz) + 0.1,
          z: cz + bz,
          sx: 1.4 + rand() * 1.6,
          sy: 0.75 + rand() * 0.9,
          sz: 1.3 + rand() * 1.5,
          rotY: rand() * Math.PI * 2
        });
      }

      // Parabolic Curved Waterfall pouring cleanly off the cliff lip directly from the pool!
      const lipEdgeR = radius * lobeAt(wfAngle) * 0.94;
      const lipX = Math.cos(wfAngle) * lipEdgeR;
      const lipZ = Math.sin(wfAngle) * lipEdgeR;
      const lipY = getSurfaceY(lipX, lipZ) + 0.35;
      const wfHeight = depth * 1.58 + 26;
      const wfWidth = radius * 0.19;

      const wfGeo = new THREE.PlaneGeometry(wfWidth, wfHeight, 6, 20);
      const wfp = wfGeo.attributes.position;
      const wfUv = wfGeo.attributes.uv;
      for (let i = 0; i < wfp.count; i++) {
        const u = wfUv.getX(i);
        const v = wfUv.getY(i); // 1.0 = top cliff lip, 0.0 = misty plunge bottom
        const fall = 1.0 - v; // 0 at top -> 1 at bottom
        // Graceful outward parabolic plunge arc from cliff rim into open sky + wider aerated plume below
        const archOut = Math.sin(Math.min(1.0, fall * 4.5) * Math.PI * 0.5) * 4.6 + fall * 2.2;
        const widthFan = 1.0 + Math.pow(fall, 1.3) * 0.65;
        const crestCurve = Math.cos((u - 0.5) * Math.PI) * 0.65;
        wfp.setXYZ(i, wfp.getX(i) * widthFan, -fall * wfHeight, archOut + crestCurve);
      }
      wfGeo.computeVertexNormals();

      const wfUniforms = {
        uTime: { value: 0 },
        uOffset: { value: rand() * 10 },
        uColA: { value: new THREE.Vector3(...pal.wfColorA) },
        uColB: { value: new THREE.Vector3(...pal.wfColorB) }
      };
      const wfMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: wfUniforms,
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uOffset;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            float fall = 1.0 - uv.y;
            p.z += sin(uv.y * 12.0 + uTime * 4.2 + uOffset) * 0.72 * fall;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOffset;
          uniform vec3 uColA;
          uniform vec3 uColB;
          varying vec2 vUv;
          void main() {
            float s1 = sin(vUv.x * 22.0 + sin(vUv.y * 10.0 + uTime * 3.8 + uOffset)) * 0.5 + 0.5;
            float s2 = sin(vUv.x * 38.0 - uTime * 1.4 + vUv.y * 14.0) * 0.5 + 0.5;
            float flow = sin(vUv.y * 26.0 + uTime * 8.2 + uOffset) * 0.5 + 0.5;
            float foamTop = smoothstep(0.84, 0.99, vUv.y);
            float edgeFade = smoothstep(0.0, 0.24, vUv.x) * (1.0 - smoothstep(0.76, 1.0, vUv.x));
            float bottomFade = smoothstep(0.0, 0.34, vUv.y);
            float topFade = 1.0 - smoothstep(0.95, 1.0, vUv.y);
            vec3 col = mix(uColA, uColB, clamp(flow * 0.45 + s1 * 0.32 + s2 * 0.18 + foamTop * 0.55, 0.0, 1.0));
            float alpha = edgeFade * bottomFade * topFade * (0.56 + flow * 0.28 + foamTop * 0.25);
            gl_FragColor = vec4(col, alpha);
          }
        `
      });
      const wf = new THREE.Mesh(wfGeo, wfMat);
      wf.position.set(lipX, lipY, lipZ);
      wf.rotation.y = -wfAngle + Math.PI * 0.5;
      group.add(wf);
      this.waterfalls.push(wfUniforms);

      // Soft glowing mist / steam spray cloud hovering around the cliff spillover & plunge
      const mistCol = new THREE.Color(pal.wfColorB[0], pal.wfColorB[1], pal.wfColorB[2]);
      const mistMat = new THREE.SpriteMaterial({
        map: mats.auraTex,
        color: mistCol,
        transparent: true,
        opacity: isLavaPool ? 0.34 : 0.42,
        depthWrite: false
      });
      const mistTop = new THREE.Sprite(mistMat);
      mistTop.position.set(lipX + Math.cos(wfAngle) * 3.2, lipY - 2.2, lipZ + Math.sin(wfAngle) * 3.2);
      mistTop.scale.set(wfWidth * 2.2, wfWidth * 1.7, 1);
      const mistMid = new THREE.Sprite(mistMat);
      mistMid.position.set(lipX + Math.cos(wfAngle) * 6.2, lipY - wfHeight * 0.62, lipZ + Math.sin(wfAngle) * 6.2);
      mistMid.scale.set(wfWidth * 3.4, wfWidth * 2.8, 1);
      group.add(mistTop, mistMid);
    }

    // 5. SCULPTED FLOATING SATELLITE ISLETS (Tapered mini cliff spires with matching turf caps!)
    const rockCount = 3 + Math.floor(rand() * 3);
    for (let rIdx = 0; rIdx < rockCount; rIdx++) {
      const ra = (rIdx / rockCount) * Math.PI * 2 + rand() * 0.85;
      const rDist = radius * (0.68 + rand() * 0.52);
      const rSize = 2.1 + rand() * (radius * 0.13);
      const satGroup = new THREE.Group();

      const satCliffGeo = new THREE.CylinderGeometry(rSize, rSize * 0.14, rSize * 2.35, 10, 4);
      const sp = satCliffGeo.attributes.position;
      const spPhase = rand() * 6.28;
      for (let i = 0; i < sp.count; i++) {
        const sx = sp.getX(i), sy = sp.getY(i), sz = sp.getZ(i);
        const sa = Math.atan2(sz, sx);
        const l = 1.0 + 0.22 * Math.sin(sa * 3 + spPhase) + 0.12 * Math.cos(sa * 5 - spPhase);
        sp.setXYZ(i, sx * l, sy, sz * l);
      }
      satCliffGeo.computeVertexNormals();
      const satCliff = new THREE.Mesh(satCliffGeo, mats.satRockMat);
      satGroup.add(satCliff);

      if (!isAsteroid) {
        const satCap = new THREE.Mesh(new THREE.SphereGeometry(rSize * 1.06, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.satCapMat);
        satCap.scale.set(1.06, 0.38, 1.06);
        satCap.position.y = rSize * 1.04;
        satGroup.add(satCap);
      }

      const baseRy = -depth * (0.34 + rand() * 0.64);
      satGroup.position.set(Math.cos(ra) * rDist, baseRy, Math.sin(ra) * rDist);
      satGroup.rotation.y = rand() * Math.PI * 2;
      group.add(satGroup);
      this.floatingRocks.push({
        mesh: satGroup,
        baseY: baseRy,
        phase: rand() * Math.PI * 2,
        amp: 0.9 + rand() * 1.5,
        speed: 0.45 + rand() * 0.45
      });
    }

    // 6. QUEUE GROUNDED GIANT CANDY (Astral Infinite), FLORA, BOULDERS & MICRO-LANDSCAPE DETAILS ON THE ISLAND TOP!
    const localCandies = [];
    if (cfg.hasGiantCandy) {
      const candyTarget = isBuddhaIsland ? 2 : Math.max(2, Math.min(4, Math.floor(radius * 0.1)));
      for (let c = 0; c < candyTarget; c++) {
        for (let attempt = 0; attempt < 16; attempt++) {
          const ca = (c / candyTarget) * Math.PI * 2 + rand() * 1.15;
          const cd = isBuddhaIsland
            ? radius * (0.62 + rand() * 0.14)
            : radius * (0.14 + Math.sqrt(rand()) * 0.56);
          const lx = Math.cos(ca) * cd;
          const lz = Math.sin(ca) * cd;
          if (hasIslandPool && Math.hypot(lx - poolX, lz - poolZ) < poolRadius * 1.24) continue;
          let tooClose = false;
          for (let k = 0; k < localCandies.length; k++) {
            if (Math.hypot(lx - localCandies[k].lx, lz - localCandies[k].lz) < 11.5) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) continue;
          const surfY = getSurfaceY(lx, lz);
          localCandies.push({ lx, lz });
          candyPlacements.push({
            x: cx + lx,
            y: cy + surfY - 0.25,
            z: cz + lz,
            scale: 0.92 + rand() * 0.52,
            rotY: Math.atan2(-(cx + lx), -(cz + lz)) + (rand() - 0.5) * 1.4,
            kind: (idx * 3 + c) % 5,
            variant: Math.floor(rand() * 100),
            islandIdx: idx
          });
          break;
        }
      }
    }

    const localSpooky = [];
    if (cfg.hasSpookyScenery) {
      const spookyTarget = isBuddhaIsland ? 2 : Math.max(2, Math.min(4, Math.floor(radius * 0.1)));
      for (let s = 0; s < spookyTarget; s++) {
        for (let attempt = 0; attempt < 16; attempt++) {
          const sa = (s / spookyTarget) * Math.PI * 2 + rand() * 1.1;
          const sd = isBuddhaIsland
            ? radius * (0.62 + rand() * 0.14)
            : radius * (0.14 + Math.sqrt(rand()) * 0.56);
          const lx = Math.cos(sa) * sd;
          const lz = Math.sin(sa) * sd;
          let tooClose = false;
          for (let k = 0; k < localSpooky.length; k++) {
            if (Math.hypot(lx - localSpooky[k].lx, lz - localSpooky[k].lz) < 10.5) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) continue;
          const surfY = getSurfaceY(lx, lz);
          localSpooky.push({ lx, lz });
          // First slot on select large non-Buddha islands gets a towering Ruined Bell-Spire or Crypt!
          const kind =
            !isBuddhaIsland && s === 0 && radius >= 32 && idx % 3 === 0
              ? 'tower'
              : !isBuddhaIsland && s === 0 && radius >= 26
                ? 'crypt'
                : (idx + s) % 3 === 0
                  ? 'graveyard'
                  : (idx + s) % 3 === 1
                    ? 'brazier'
                    : 'lanterns';
          spookyPlacements.push({
            x: cx + lx,
            y: cy + surfY - 0.25,
            z: cz + lz,
            scale: 0.9 + rand() * 0.45,
            rotY: Math.atan2(-(cx + lx), -(cz + lz)) + (rand() - 0.5) * 1.1,
            kind,
            islandIdx: idx
          });
          break;
        }
      }
    }

    const propDensity = cfg.hasGiantCandy ? 0.22 : cfg.floraType === 'deadTrees' ? 0.24 : 0.44;
    const propCount = Math.floor(radius * propDensity);
    for (let t = 0; t < propCount; t++) {
      const ta = rand() * Math.PI * 2;
      const td = Math.sqrt(rand()) * radius * 0.74;
      const tx = Math.cos(ta) * td;
      const tz = Math.sin(ta) * td;
      if (isBuddhaIsland && td < radius * 0.56) continue;
      if (hasIslandPool && Math.hypot(tx - poolX, tz - poolZ) < poolRadius * 1.18) continue;
      if (localCandies.some((lc) => Math.hypot(tx - lc.lx, tz - lc.lz) < 9.5)) continue;
      if (localSpooky.some((ls) => Math.hypot(tx - ls.lx, tz - ls.lz) < 8.5)) continue;
      const surfY = getSurfaceY(tx, tz);

      floraPlacements.push({
        x: cx + tx,
        y: cy + surfY - 0.35,
        z: cz + tz,
        scale: 0.8 + rand() * 1.2,
        rotY: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.22,
        variant: rand(),
        colorIdx: Math.floor(rand() * cfg.floraColors.length)
      });
    }

    // Natural weathered cliff-edge boulders & rock outcrops
    const bCount = Math.max(3, Math.floor(radius * 0.22));
    for (let b = 0; b < bCount; b++) {
      const ba = rand() * Math.PI * 2;
      const bd = radius * (0.35 + rand() * 0.48);
      const bx = Math.cos(ba) * bd;
      const bz = Math.sin(ba) * bd;
      if (isBuddhaIsland && bd < radius * 0.52) continue;
      if (hasIslandPool && Math.hypot(bx - poolX, bz - poolZ) < poolRadius * 1.05) continue;
      boulderPlacements.push({
        x: cx + bx,
        y: cy + getSurfaceY(bx, bz) - 0.25,
        z: cz + bz,
        sx: 1.1 + rand() * 2.2,
        sy: 0.65 + rand() * 1.25,
        sz: 1.0 + rand() * 2.0,
        rotY: rand() * Math.PI * 2
      });
    }

    // Lush micro-landscape ground cover (meadow tufts/wildflowers, glowing ferns, shards, basalt columns, lotus lanterns)
    const dCount = Math.floor(radius * 0.52);
    for (let d = 0; d < dCount; d++) {
      const da = rand() * Math.PI * 2;
      const dd = Math.sqrt(rand()) * radius * 0.80;
      const dx = Math.cos(da) * dd;
      const dz = Math.sin(da) * dd;
      if (isBuddhaIsland && dd < radius * 0.48) continue;
      if (hasIslandPool && Math.hypot(dx - poolX, dz - poolZ) < poolRadius * 1.06) continue;
      detailPlacements.push({
        x: cx + dx,
        y: cy + getSurfaceY(dx, dz) - 0.08,
        z: cz + dz,
        scale: 0.7 + rand() * 0.95,
        rotY: rand() * Math.PI * 2,
        variant: rand()
      });
    }

    this.root.add(group);
    this.islandColliders.push({
      x: cx,
      y: isAsteroid ? cy - radius * 0.35 : cy - depth * 0.36,
      z: cz,
      rx: radius * (isAsteroid ? 0.88 : 0.98),
      ry: isAsteroid ? radius * 0.7 : depth * 0.52 + 2.5,
      rz: radius * (isAsteroid ? 0.88 : 0.98)
    });
  }

  /* Instanced Weathered Boulders & Realm-Specific Micro-Landscape Surface Details (only 2-3 draw calls!) */
  _buildIslandGroundDetails(cfg, boulders, details, mats, rand) {
    const dummy = new THREE.Object3D();
    const colTmp = new THREE.Color();

    // 1. Sculpted Smooth-Faceted Mossy / Volcanic / Cosmic Boulders
    if (boulders.length > 0) {
      const bGeo = new THREE.IcosahedronGeometry(1.0, 2);
      const bp = bGeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const vx = bp.getX(i), vy = bp.getY(i), vz = bp.getZ(i);
        const n = 0.84 + 0.16 * Math.sin(vx * 3.8 + vz * 2.9) + 0.1 * Math.cos(vy * 4.4 - vx * 2.2);
        bp.setXYZ(i, vx * n, vy * (vy < 0 ? 0.55 : 0.92) * n, vz * n);
      }
      bGeo.computeVertexNormals();

      const bMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: mats.cliffTex,
        bumpMap: mats.cliffTex,
        bumpScale: 0.28,
        roughness: 0.88,
        metalness: cfg.islandShape === 'asteroid' ? 0.18 : 0.06
      });
      const bInst = new THREE.InstancedMesh(bGeo, bMat, boulders.length);
      bInst.castShadow = true;
      bInst.receiveShadow = true;

      const cA = new THREE.Color(cfg.islandPalette.cliffA);
      const cB = new THREE.Color(cfg.islandPalette.cliffB);
      const cTop = new THREE.Color(cfg.islandPalette.tops[0]);

      boulders.forEach((b, i) => {
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set((rand() - 0.5) * 0.25, b.rotY, (rand() - 0.5) * 0.25);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        bInst.setMatrixAt(i, dummy.matrix);
        colTmp.copy(cA).lerp(cB, rand() * 0.65);
        if (cfg.skyType === 'golden' && rand() < 0.4) colTmp.lerp(cTop, 0.28); // subtle mossy boulder patina
        bInst.setColorAt(i, colTmp);
      });
      bInst.instanceMatrix.needsUpdate = true;
      if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
      this.root.add(bInst);
    }

    // 2. Realm-Specific Ground Cover Details (Meadow Tufts & Wildflowers, Glowing Ferns, Crystals, Basalt Columns, Lotus Lanterns)
    if (details.length === 0) return;

    if (cfg.skyType === 'golden' || cfg.skyType === 'psychedelic') {
      // Lush crossed meadow grass / glowing bioluminescent fern fronds + delicate wildflower / spore blooms
      const isPrism = cfg.skyType === 'psychedelic';
      const tuftGeo = new THREE.BufferGeometry();
      const tPos = [];
      const tIdx = [];
      let vOff = 0;
      const blades = 5;
      for (let b = 0; b < blades; b++) {
        const a = (b / blades) * Math.PI * 2 + 0.3;
        const dx = Math.cos(a), dz = Math.sin(a);
        const px = -dz * 0.22, pz = dx * 0.22;
        const lean = 0.52 + (b % 2) * 0.22;
        const h = 1.15 + (b % 3) * 0.34;
        tPos.push(
          dx * 0.12 - px, 0, dz * 0.12 - pz,
          dx * 0.12 + px, 0, dz * 0.12 + pz,
          dx * lean, h, dz * lean
        );
        tIdx.push(vOff, vOff + 1, vOff + 2);
        vOff += 3;
      }
      tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
      tuftGeo.setIndex(tIdx);
      tuftGeo.computeVertexNormals();

      const tuftMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: isPrism ? 0x166866 : 0x000000,
        emissiveIntensity: isPrism ? 0.55 : 0,
        roughness: isPrism ? 0.42 : 0.78,
        side: THREE.DoubleSide
      });
      const grassList = details.filter((d) => d.variant < 0.74);
      const bloomList = details.filter((d) => d.variant >= 0.74);

      if (grassList.length > 0) {
        const gInst = new THREE.InstancedMesh(tuftGeo, tuftMat, grassList.length);
        const palG = isPrism
          ? [0x38ffdd, 0xb85cff, 0x4da6ff, 0xff5ce1]
          : [0x58a352, 0x7cb84b, 0x3f8f5c, 0xa8c64e];
        grassList.forEach((d, i) => {
          dummy.position.set(d.x, d.y, d.z);
          dummy.rotation.set(0, d.rotY, 0);
          dummy.scale.set(d.scale * 1.15, d.scale * (0.85 + rand() * 0.45), d.scale * 1.15);
          dummy.updateMatrix();
          gInst.setMatrixAt(i, dummy.matrix);
          gInst.setColorAt(i, colTmp.setHex(palG[i % palG.length]));
        });
        gInst.instanceMatrix.needsUpdate = true;
        if (gInst.instanceColor) gInst.instanceColor.needsUpdate = true;
        this.root.add(gInst);
      }

      if (bloomList.length > 0) {
        const bloomGeo = new THREE.OctahedronGeometry(0.42, 1);
        const bloomMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: isPrism ? 0x552266 : 0x332208,
          emissiveIntensity: isPrism ? 0.72 : 0.16,
          roughness: 0.42
        });
        const blInst = new THREE.InstancedMesh(bloomGeo, bloomMat, bloomList.length);
        const palB = isPrism
          ? [0xff6ef0, 0x4dffef, 0xfff07a, 0xa68cff]
          : [0xffdf6b, 0xff8a7a, 0xfff7e6, 0xc9a8ff];
        bloomList.forEach((d, i) => {
          dummy.position.set(d.x, d.y + 0.52 * d.scale, d.z);
          dummy.rotation.set(0, d.rotY, 0);
          dummy.scale.set(d.scale * 1.1, d.scale * 0.58, d.scale * 1.1);
          dummy.updateMatrix();
          blInst.setMatrixAt(i, dummy.matrix);
          blInst.setColorAt(i, colTmp.setHex(palB[i % palB.length]));
        });
        blInst.instanceMatrix.needsUpdate = true;
        if (blInst.instanceColor) blInst.instanceColor.needsUpdate = true;
        this.root.add(blInst);
      }
    } else if (cfg.skyType === 'volcanic') {
      // Hexagonal Basalt Pillar Clusters & Glowing Ember Fissure Rocks
      const colGeo = new THREE.CylinderGeometry(0.68, 0.74, 2.8, 6);
      colGeo.translate(0, 1.2, 0);
      const colMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: mats.cliffTex,
        emissive: 0x3b1006,
        emissiveIntensity: 0.45,
        roughness: 0.76,
        metalness: 0.16
      });
      const cInst = new THREE.InstancedMesh(colGeo, colMat, details.length);
      details.forEach((d, i) => {
        dummy.position.set(d.x, d.y - 0.3, d.z);
        dummy.rotation.set((rand() - 0.5) * 0.16, d.rotY, (rand() - 0.5) * 0.16);
        dummy.scale.set(d.scale * 0.85, d.scale * (0.6 + rand() * 1.4), d.scale * 0.85);
        dummy.updateMatrix();
        cInst.setMatrixAt(i, dummy.matrix);
        colTmp.setHex(i % 4 === 0 ? 0x5c2b22 : 0x2c1d1f);
        cInst.setColorAt(i, colTmp);
      });
      cInst.instanceMatrix.needsUpdate = true;
      if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
      this.root.add(cInst);
    } else if (cfg.skyType === 'interplanetary') {
      // Glowing miniature quartz/cyan crystal shards jutting from crater edges
      const shardGeo = new THREE.ConeGeometry(0.55, 2.8, 6);
      shardGeo.translate(0, 1.3, 0);
      const shardMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x1e6688,
        emissiveIntensity: 0.72,
        roughness: 0.22,
        metalness: 0.38
      });
      const sInst = new THREE.InstancedMesh(shardGeo, shardMat, details.length);
      const sCols = [0x4ef0ff, 0x9b82ff, 0xff70d8, 0x82ffe8];
      details.forEach((d, i) => {
        dummy.position.set(d.x, d.y - 0.2, d.z);
        dummy.rotation.set((rand() - 0.5) * 0.45, d.rotY, (rand() - 0.5) * 0.45);
        dummy.scale.set(d.scale * 0.75, d.scale * (0.65 + rand() * 1.1), d.scale * 0.75);
        dummy.updateMatrix();
        sInst.setMatrixAt(i, dummy.matrix);
        sInst.setColorAt(i, colTmp.setHex(sCols[i % sCols.length]));
      });
      sInst.instanceMatrix.needsUpdate = true;
      if (sInst.instanceColor) sInst.instanceColor.needsUpdate = true;
      this.root.add(sInst);
    } else if (cfg.skyType === 'astral') {
      // Radiant gilded celestial lotus-stone starlight lanterns dotting the white marble lawns
      const lantGeo = new THREE.OctahedronGeometry(0.58, 0);
      lantGeo.translate(0, 1.0, 0);
      const lantMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffe296,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.52
      });
      const lInst = new THREE.InstancedMesh(lantGeo, lantMat, Math.min(details.length, 160));
      for (let i = 0; i < lInst.count; i++) {
        const d = details[i];
        dummy.position.set(d.x, d.y + 0.15, d.z);
        dummy.rotation.set(0, d.rotY, 0);
        dummy.scale.set(d.scale * 0.85, d.scale * 1.2, d.scale * 0.85);
        dummy.updateMatrix();
        lInst.setMatrixAt(i, dummy.matrix);
        lInst.setColorAt(i, colTmp.setHex(i % 2 === 0 ? 0xfff3cc : 0x9cf7ff));
      }
      lInst.instanceMatrix.needsUpdate = true;
      if (lInst.instanceColor) lInst.instanceColor.needsUpdate = true;
      this.root.add(lInst);
    } else {
      // Ashen Bastion: weathered ancient slate slabs & wind-carved cairn stones
      const slabGeo = new THREE.BoxGeometry(0.75, 2.2, 0.38);
      slabGeo.translate(0, 0.95, 0);
      const slabMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: mats.cliffTex,
        roughness: 0.92,
        metalness: 0.06
      });
      const slInst = new THREE.InstancedMesh(slabGeo, slabMat, Math.min(details.length, 180));
      for (let i = 0; i < slInst.count; i++) {
        const d = details[i];
        dummy.position.set(d.x, d.y - 0.15, d.z);
        dummy.rotation.set((rand() - 0.5) * 0.35, d.rotY, (rand() - 0.5) * 0.35);
        dummy.scale.set(d.scale, d.scale * (0.65 + rand() * 0.85), d.scale);
        dummy.updateMatrix();
        slInst.setMatrixAt(i, dummy.matrix);
        slInst.setColorAt(i, colTmp.setHex(i % 2 === 0 ? 0x4b535c : 0x353c43));
      }
      slInst.instanceMatrix.needsUpdate = true;
      if (slInst.instanceColor) slInst.instanceColor.needsUpdate = true;
      this.root.add(slInst);
    }
  }

  _buildFloraInstances(cfg, placements) {
    if (placements.length === 0) return;
    const dummy = new THREE.Object3D();
    const cols = cfg.floraColors.map((h) => new THREE.Color(h));

    if (cfg.floraType === 'trees') {
      // Sunlit Sanctuary: Realistic Layered Pine/Cedar Conifers + Branching Broadleaf Canopy Trees
      const cyp = placements.filter((p) => p.variant < 0.52);
      const can = placements.filter((p) => p.variant >= 0.52);

      const barkTex = createBarkTexture();
      const leafTex = createLeafCanopyTexture();

      const barkMat = new THREE.MeshStandardMaterial({
        color: 0x7b5c49,
        map: barkTex,
        roughness: 0.92,
        metalness: 0.02
      });

      const foliageMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: leafTex,
        bumpMap: leafTex,
        bumpScale: 0.14,
        roughness: 0.84,
        metalness: 0.02
      });

      // Helper: color vertices darker at bottom/interior and sunlit warm on upper outer crown
      const paintFoliageAO = (geo, yMin, yMax) => {
        const p = geo.attributes.position;
        const cArr = new Float32Array(p.count * 3);
        const span = Math.max(0.01, yMax - yMin);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i);
          const y = p.getY(i);
          const z = p.getZ(i);
          const hT = clamp((y - yMin) / span, 0, 1);
          const rT = clamp(Math.hypot(x, z) / 3.4, 0, 1);
          const shade = 0.56 + hT * 0.44 + rT * 0.12;
          cArr[i * 3] = Math.min(1.12, shade * (0.98 + hT * 0.08));
          cArr[i * 3 + 1] = Math.min(1.12, shade * (1.0 + hT * 0.05));
          cArr[i * 3 + 2] = Math.min(1.06, shade * 0.92);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
        return geo;
      };

      // A) Realistic Pine / Cedar Conifer: flared tapered trunk + 5 overlapping scalloped drooping frond tiers
      const pineTrunkParts = [];
      const ptBase = new THREE.CylinderGeometry(0.2, 0.56, 5.2, 8, 5);
      ptBase.translate(0, 2.5, 0);
      const ptPos = ptBase.attributes.position;
      for (let i = 0; i < ptPos.count; i++) {
        const y = ptPos.getY(i);
        const rootFlare = y < 0.9 ? 1.0 + (0.9 - y) * 0.45 : 1.0;
        ptPos.setX(i, ptPos.getX(i) * rootFlare + Math.sin(y * 0.65) * 0.12);
        ptPos.setZ(i, ptPos.getZ(i) * rootFlare + Math.cos(y * 0.52) * 0.09);
      }
      ptBase.computeVertexNormals();
      pineTrunkParts.push(ptBase);
      const pineTrunkGeo = mergeLocalGeometries(pineTrunkParts);

      const pineCanopyParts = [];
      const tierSpecs = [
        { y: 2.8, r: 2.55, h: 2.35, lobes: 7 },
        { y: 4.3, r: 2.25, h: 2.25, lobes: 7 },
        { y: 5.7, r: 1.85, h: 2.1,  lobes: 6 },
        { y: 7.0, r: 1.4,  h: 1.9,  lobes: 6 },
        { y: 8.2, r: 0.88, h: 1.75, lobes: 5 }
      ];
      tierSpecs.forEach((ts, tIdx) => {
        const cone = new THREE.ConeGeometry(ts.r, ts.h, 14, 3);
        const cp = cone.attributes.position;
        for (let i = 0; i < cp.count; i++) {
          const x = cp.getX(i);
          const y = cp.getY(i);
          const z = cp.getZ(i);
          const ang = Math.atan2(z, x);
          const rad = Math.hypot(x, z);
          const fracDown = clamp(0.5 - y / ts.h, 0, 1);
          const scallop = 1.0 + Math.sin(ang * ts.lobes + tIdx * 1.4) * 0.2 * fracDown;
          const droop = -Math.pow(fracDown, 1.5) * 0.48 * (rad / Math.max(0.1, ts.r));
          cp.setXYZ(i, x * scallop, y + droop + ts.y, z * scallop);
        }
        cone.computeVertexNormals();
        paintFoliageAO(cone, 1.6, 9.4);
        pineCanopyParts.push(cone);
      });
      const cypGeo = mergeLocalGeometries(pineCanopyParts);

      // B) Realistic Broadleaf Oak / Blossom Tree: flared trunk + 4 forked primary boughs + 8 organic leaf clusters
      const oakTrunkParts = [];
      const otMain = new THREE.CylinderGeometry(0.32, 0.68, 4.2, 8, 5);
      otMain.translate(0, 2.0, 0);
      const otPos = otMain.attributes.position;
      for (let i = 0; i < otPos.count; i++) {
        const y = otPos.getY(i);
        const flare = y < 1.0 ? 1.0 + (1.0 - y) * 0.55 : 1.0;
        otPos.setX(i, otPos.getX(i) * flare + Math.sin(y * 0.7) * 0.18);
        otPos.setZ(i, otPos.getZ(i) * flare + Math.cos(y * 0.6) * 0.14);
      }
      otMain.computeVertexNormals();
      oakTrunkParts.push(otMain);

      const boughAngles = [0.2, 1.75, 3.35, 4.9];
      boughAngles.forEach((ba, bi) => {
        const bough = new THREE.CylinderGeometry(0.11, 0.25, 2.7, 6, 2);
        bough.translate(0, 1.35, 0);
        bough.rotateZ(0.58 + (bi % 2) * 0.14);
        bough.rotateY(ba);
        bough.translate(0, 3.25 + (bi % 2) * 0.35, 0);
        oakTrunkParts.push(bough);
      });
      const oakTrunkGeo = mergeLocalGeometries(oakTrunkParts);

      const oakCanopyParts = [];
      const clusterSpecs = [
        [0.0,   6.4,  0.0,  2.15, 1.48, 2.05],
        [1.75,  5.35, 0.55, 1.72, 1.24, 1.68],
        [-1.65, 5.5,  0.75, 1.68, 1.28, 1.62],
        [0.45,  5.45,-1.7,  1.65, 1.22, 1.65],
        [-0.85, 5.15,-1.45, 1.5,  1.15, 1.55],
        [1.15,  6.25,-0.9,  1.45, 1.12, 1.48],
        [-1.1,  6.3, -0.45, 1.48, 1.18, 1.42],
        [0.2,   5.0,  1.75, 1.58, 1.15, 1.52]
      ];
      clusterSpecs.forEach(([cx, cy, cz, sx, sy, sz], ci) => {
        const puff = new THREE.IcosahedronGeometry(1, 2);
        const pp = puff.attributes.position;
        for (let i = 0; i < pp.count; i++) {
          const x = pp.getX(i);
          const y = pp.getY(i);
          const z = pp.getZ(i);
          const bump = 1.0 + 0.18 * Math.sin(x * 4.2 + ci) * Math.cos(z * 4.0 - ci * 0.7) + 0.1 * Math.sin(y * 5.0 + x * 3.0);
          // Slightly flatter leafy underside
          const yMod = y < 0 ? y * 0.76 : y;
          pp.setXYZ(i, x * sx * bump + cx, yMod * sy * bump + cy, z * sz * bump + cz);
        }
        puff.computeVertexNormals();
        paintFoliageAO(puff, 3.8, 7.9);
        oakCanopyParts.push(puff);
      });
      const canGeo = mergeLocalGeometries(oakCanopyParts);

      const cypTrunkInst = new THREE.InstancedMesh(pineTrunkGeo, barkMat, Math.max(1, cyp.length));
      const cypInst = new THREE.InstancedMesh(cypGeo, foliageMat, Math.max(1, cyp.length));
      const oakTrunkInst = new THREE.InstancedMesh(oakTrunkGeo, barkMat, Math.max(1, can.length));
      const canInst = new THREE.InstancedMesh(canGeo, foliageMat, Math.max(1, can.length));
      cypTrunkInst.castShadow = true;
      cypInst.castShadow = true;
      oakTrunkInst.castShadow = true;
      canInst.castShadow = true;

      let ci = 0, ki = 0;
      placements.forEach((p) => {
        dummy.position.set(p.x, p.y - 0.15, p.z);
        dummy.rotation.set(p.tilt * 0.35, p.rotY, p.tilt * 0.25);
        dummy.scale.set(p.scale, p.scale * (0.9 + (p.variant % 0.25)), p.scale);
        dummy.updateMatrix();
        const col = cols[p.colorIdx % cols.length];
        if (p.variant < 0.52) {
          cypTrunkInst.setMatrixAt(ci, dummy.matrix);
          cypInst.setMatrixAt(ci, dummy.matrix);
          cypInst.setColorAt(ci, col);
          ci++;
        } else {
          oakTrunkInst.setMatrixAt(ki, dummy.matrix);
          canInst.setMatrixAt(ki, dummy.matrix);
          canInst.setColorAt(ki, col);
          ki++;
        }
      });
      cypTrunkInst.instanceMatrix.needsUpdate = true;
      cypInst.instanceMatrix.needsUpdate = true;
      if (cypInst.instanceColor) cypInst.instanceColor.needsUpdate = true;
      oakTrunkInst.instanceMatrix.needsUpdate = true;
      canInst.instanceMatrix.needsUpdate = true;
      if (canInst.instanceColor) canInst.instanceColor.needsUpdate = true;
      if (cyp.length) this.root.add(cypTrunkInst, cypInst);
      if (can.length) this.root.add(oakTrunkInst, canInst);

    } else if (cfg.floraType === 'mushrooms') {
      // Realm II · Prism Dreamscape: Realistic Sculpted Bioluminescent Mushroom Clusters
      // (Curved bulbous fibrous stipes, ruffled annulus skirts, spotted undulating caps, radial underside gills & satellite babies)
      const capTex = createMushroomCapTexture();
      const gillTex = createMushroomGillTexture();
      const stemTex = createMushroomStemTexture();

      const stemMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: stemTex,
        bumpMap: stemTex,
        bumpScale: 0.06,
        emissive: 0x351b5c,
        emissiveIntensity: 0.24,
        roughness: 0.62,
        metalness: 0.02,
        side: THREE.DoubleSide
      });

      const capMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: capTex,
        bumpMap: capTex,
        bumpScale: 0.16,
        emissive: 0x3a1454,
        emissiveIntensity: 0.34,
        roughness: 0.44,
        metalness: 0.04
      });

      const gillMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: gillTex,
        bumpMap: gillTex,
        bumpScale: 0.12,
        emissive: 0x7c54b8,
        emissiveIntensity: 0.56,
        roughness: 0.48,
        metalness: 0.02,
        side: THREE.DoubleSide
      });
      this.emissivePulses.push({ mat: gillMat, base: 0.54, amp: 0.14, speed: 1.4, phase: 0.4 });

      const addMushroomPart = (stemList, capList, gillList, spec) => {
        const {
          bx, bz, h, baseR, neckR, leanX, leanZ, bowX, bowZ,
          capR, capH, style, hasRing, phase
        } = spec;
        const by = -0.38;
        const isBell = style === 'bell';

        const stipeCenter = (t) => ({
          x: bx + leanX * Math.pow(t, 1.35) + Math.sin(t * Math.PI) * bowX,
          y: by + t * h,
          z: bz + leanZ * Math.pow(t, 1.35) + Math.sin(t * Math.PI) * bowZ
        });

        // 1) Organic S-curved bulbous stipe with mycelial root flutes & upper neck flare
        const stipe = new THREE.CylinderGeometry(1, 1, h, 12, 10, false);
        const sp = stipe.attributes.position;
        const sc = new Float32Array(sp.count * 3);
        for (let i = 0; i < sp.count; i++) {
          const ux = sp.getX(i);
          const uy = sp.getY(i);
          const uz = sp.getZ(i);
          const t = clamp((uy + h * 0.5) / h, 0, 1);
          const ang = Math.atan2(uz, ux);
          const c = stipeCenter(t);

          const bulb = Math.exp(-Math.pow((t - 0.11) / 0.12, 2)) * (baseR * 0.52);
          const stalk = baseR * (1 - t * 0.48) + neckR * (t * 0.48);
          const topFlare = smoothstep(0.84, 1.0, t) * neckR * 0.34;
          const rootFlute = 1.0 + 0.13 * (1 - smoothstep(0.0, 0.24, t)) * Math.sin(ang * 5 + phase);
          const fiberRib = 1.0 + 0.045 * Math.sin(ang * 9 + t * 2.2 + phase);
          const r = (stalk + bulb + topFlare) * rootFlute * fiberRib;

          sp.setXYZ(i, ux * r + c.x, c.y, uz * r + c.z);

          // Ground shadow + gill-cavity under-shadow AO
          const ao = 0.72 + 0.32 * Math.sin(t * Math.PI * 0.88 + 0.15) - 0.2 * smoothstep(0.82, 1.0, t);
          sc[i * 3] = ao;
          sc[i * 3 + 1] = ao * 0.98;
          sc[i * 3 + 2] = Math.min(1.08, ao * 1.03);
        }
        stipe.setAttribute('color', new THREE.BufferAttribute(sc, 3));
        stipe.computeVertexNormals();
        stemList.push(stipe);

        // 2) Delicate ruffled partial-veil annulus skirt around upper stipe
        if (hasRing) {
          const tRing = 0.7;
          const rc = stipeCenter(tRing);
          const rcNext = stipeCenter(Math.min(1, tRing + 0.05));
          const ringH = Math.max(0.36, h * 0.125);
          const skirt = new THREE.CylinderGeometry(neckR * 1.04, neckR * 2.25, ringH, 16, 3, true);
          const rp = skirt.attributes.position;
          const rCol = new Float32Array(rp.count * 3);
          for (let i = 0; i < rp.count; i++) {
            const x = rp.getX(i);
            const y = rp.getY(i);
            const z = rp.getZ(i);
            const uDown = clamp(0.5 - y / ringH, 0, 1);
            const ang = Math.atan2(z, x);
            const ruffle = 1.0 + uDown * (0.17 * Math.sin(ang * 7 + phase) + 0.08 * Math.cos(ang * 11 - phase));
            const droopY = Math.sin(ang * 7 + phase) * 0.07 * uDown;
            rp.setXYZ(i, x * ruffle, y + droopY, z * ruffle);
            const shade = 0.84 + 0.2 * uDown;
            rCol[i * 3] = shade;
            rCol[i * 3 + 1] = shade * 0.98;
            rCol[i * 3 + 2] = Math.min(1.08, shade * 1.04);
          }
          skirt.setAttribute('color', new THREE.BufferAttribute(rCol, 3));
          const rTiltZ = clamp(-((rcNext.x - rc.x) / (h * 0.05)) * 0.45, -0.3, 0.3);
          const rTiltX = clamp(((rcNext.z - rc.z) / (h * 0.05)) * 0.45, -0.3, 0.3);
          skirt.rotateZ(rTiltZ);
          skirt.rotateX(rTiltX);
          skirt.translate(rc.x, rc.y, rc.z);
          skirt.computeVertexNormals();
          stemList.push(skirt);
        }

        // Compute natural cap tilt following the top tangent of the arched stipe
        const topC = stipeCenter(1.0);
        const dxTop = 1.35 * leanX - Math.PI * bowX;
        const dzTop = 1.35 * leanZ - Math.PI * bowZ;
        const capTiltZ = clamp(-(dxTop / h) * 0.42, -0.34, 0.34);
        const capTiltX = clamp((dzTop / h) * 0.42, -0.34, 0.34);
        const capY = topC.y - capH * (isBell ? 0.12 : 0.14);

        const segU = capR > 1.35 ? 24 : 16;
        const segV = capR > 1.35 ? 12 : 9;
        const maxTheta = isBell ? Math.PI * 0.64 : Math.PI * 0.56;

        // Shared organic margin contour function so cap & gills join seamlessly
        const rimProfile = (ang) => {
          if (isBell) {
            const pleat = 0.055 * Math.sin(ang * 14 + phase);
            const wave = Math.sin(ang * 5 + phase) * 0.055 + Math.cos(ang * 8 - phase) * 0.025;
            return {
              r: Math.pow(Math.sin(maxTheta), 0.88) * capR * 1.22 * (1.0 + pleat + wave),
              y: Math.cos(maxTheta) * 0.88 * capH + wave * capH * 0.35
            };
          }
          const wave = Math.sin(ang * 5 + phase) * 0.11 + Math.cos(ang * 9 - phase) * 0.045;
          return {
            r: Math.sin(maxTheta) * capR * (1.0 + wave * 0.65),
            y: Math.cos(maxTheta) * capH + wave * capH * 0.62
          };
        };

        // 3) Sculpted fleshy organic mushroom cap with undulating margin & subsurface vertex shading
        const cap = new THREE.SphereGeometry(1, segU, segV, 0, Math.PI * 2, 0, maxTheta);
        const cp = cap.attributes.position;
        const cc = new Float32Array(cp.count * 3);
        for (let i = 0; i < cp.count; i++) {
          const x = cp.getX(i);
          const y = cp.getY(i);
          const z = cp.getZ(i);
          const theta = Math.acos(clamp(y, -1, 1));
          const frac = theta / maxTheta;
          const sinT = Math.sin(theta);
          const cosT = Math.cos(theta);
          const ang = Math.atan2(z, x);

          let nr, ny;
          if (isBell) {
            const pleat = 0.055 * Math.sin(ang * 14 + phase) * Math.pow(frac, 1.8);
            const wave = (Math.sin(ang * 5 + phase) * 0.055 + Math.cos(ang * 8 - phase) * 0.025) * Math.pow(frac, 2.2);
            const flare = 1.0 + 0.22 * smoothstep(0.55, 1.0, frac);
            nr = (sinT > 1e-6 ? Math.pow(sinT, 0.88) : 0) * capR * flare * (1.0 + pleat + wave);
            ny = (cosT * 0.88 + 0.16 * Math.exp(-theta * theta * 3.8)) * capH + wave * capH * 0.35;
          } else {
            const wave = (Math.sin(ang * 5 + phase) * 0.11 + Math.cos(ang * 9 - phase) * 0.045) * Math.pow(frac, 2.1);
            const dimple = 0.032 * Math.sin(ang * 3 + frac * 4.5 + phase) * sinT * (1 - frac * 0.7);
            nr = sinT * capR * (1.0 + wave * 0.65 + dimple);
            ny = (cosT + 0.16 * Math.exp(-theta * theta * 4.6)) * capH + wave * capH * 0.62;
          }
          cp.setXYZ(i, Math.cos(ang) * nr, ny, Math.sin(ang) * nr);

          // Richer deeper crown pigment -> luminous translucent backlit cap rim
          const lum = 0.82 + 0.26 * smoothstep(0.18, 0.86, frac) - 0.1 * smoothstep(0.9, 1.0, frac);
          cc[i * 3] = lum;
          cc[i * 3 + 1] = lum;
          cc[i * 3 + 2] = Math.min(1.12, lum * 1.03);
        }
        cap.setAttribute('color', new THREE.BufferAttribute(cc, 3));
        cap.rotateZ(capTiltZ);
        cap.rotateX(capTiltX);
        cap.translate(topC.x, capY, topC.z);
        cap.computeVertexNormals();
        capList.push(cap);

        // 4) Concave recessed radial underside gills (lamellae) hugging the wavy margin
        const gill = new THREE.ConeGeometry(1, 1, segU, 3, true);
        const gp = gill.attributes.position;
        const centerY = isBell ? capH * 0.11 : capH * 0.13;
        for (let i = 0; i < gp.count; i++) {
          const x = gp.getX(i);
          const y = gp.getY(i);
          const z = gp.getZ(i);
          const uOut = clamp(0.5 - y, 0, 1);
          const ang = Math.atan2(z, x);
          const rim = rimProfile(ang);
          const gr = uOut * rim.r * 0.965;
          const arch = Math.sin(uOut * Math.PI) * capH * 0.12;
          const gy = centerY + (rim.y - centerY) * uOut + arch;
          gp.setXYZ(i, Math.cos(ang) * gr, gy, Math.sin(ang) * gr);
        }
        gill.rotateZ(capTiltZ);
        gill.rotateX(capTiltX);
        gill.translate(topC.x, capY, topC.z);
        gill.computeVertexNormals();
        gillList.push(gill);
      };

      // Variant A (~56%): Giant Spotted Umbrella Toadstool + 2 Satellite Baby Mushrooms
      const stemPartsA = [], capPartsA = [], gillPartsA = [];
      addMushroomPart(stemPartsA, capPartsA, gillPartsA, {
        bx: 0, bz: 0, h: 5.5, baseR: 0.62, neckR: 0.34,
        leanX: 0.32, leanZ: 0.18, bowX: -0.28, bowZ: 0.16,
        capR: 2.95, capH: 1.52, style: 'umbrella', hasRing: true, phase: 0.4
      });
      addMushroomPart(stemPartsA, capPartsA, gillPartsA, {
        bx: 0.96, bz: 0.56, h: 2.45, baseR: 0.34, neckR: 0.19,
        leanX: 0.72, leanZ: 0.42, bowX: 0.12, bowZ: 0.08,
        capR: 1.22, capH: 0.88, style: 'umbrella', hasRing: false, phase: 2.1
      });
      addMushroomPart(stemPartsA, capPartsA, gillPartsA, {
        bx: -0.84, bz: -0.62, h: 1.72, baseR: 0.26, neckR: 0.15,
        leanX: -0.58, leanZ: -0.44, bowX: -0.06, bowZ: -0.08,
        capR: 0.82, capH: 0.74, style: 'bell', hasRing: false, phase: 4.0
      });

      // Variant B (~44%): Tall Graceful Bioluminescent Fairy-Bell (Mycena) Trio
      const stemPartsB = [], capPartsB = [], gillPartsB = [];
      addMushroomPart(stemPartsB, capPartsB, gillPartsB, {
        bx: -0.18, bz: -0.1, h: 6.3, baseR: 0.46, neckR: 0.24,
        leanX: -0.55, leanZ: -0.25, bowX: 0.36, bowZ: 0.22,
        capR: 1.92, capH: 2.02, style: 'bell', hasRing: true, phase: 1.2
      });
      addMushroomPart(stemPartsB, capPartsB, gillPartsB, {
        bx: 0.62, bz: 0.24, h: 4.55, baseR: 0.36, neckR: 0.19,
        leanX: 1.18, leanZ: 0.44, bowX: 0.18, bowZ: -0.1,
        capR: 1.46, capH: 1.52, style: 'bell', hasRing: false, phase: 3.1
      });
      addMushroomPart(stemPartsB, capPartsB, gillPartsB, {
        bx: -0.52, bz: 0.56, h: 3.05, baseR: 0.28, neckR: 0.15,
        leanX: -0.78, leanZ: 0.82, bowX: -0.1, bowZ: 0.12,
        capR: 1.02, capH: 1.12, style: 'bell', hasRing: false, phase: 5.0
      });

      const varA = placements.filter((p) => p.variant < 0.56);
      const varB = placements.filter((p) => p.variant >= 0.56);
      const stemGeoA = mergeLocalGeometries(stemPartsA);
      const capGeoA = mergeLocalGeometries(capPartsA);
      const gillGeoA = mergeLocalGeometries(gillPartsA);
      const stemGeoB = mergeLocalGeometries(stemPartsB);
      const capGeoB = mergeLocalGeometries(capPartsB);
      const gillGeoB = mergeLocalGeometries(gillPartsB);

      const sInstA = new THREE.InstancedMesh(stemGeoA, stemMat, Math.max(1, varA.length));
      const cInstA = new THREE.InstancedMesh(capGeoA, capMat, Math.max(1, varA.length));
      const gInstA = new THREE.InstancedMesh(gillGeoA, gillMat, Math.max(1, varA.length));
      const sInstB = new THREE.InstancedMesh(stemGeoB, stemMat, Math.max(1, varB.length));
      const cInstB = new THREE.InstancedMesh(capGeoB, capMat, Math.max(1, varB.length));
      const gInstB = new THREE.InstancedMesh(gillGeoB, gillMat, Math.max(1, varB.length));
      sInstA.castShadow = true; cInstA.castShadow = true;
      sInstB.castShadow = true; cInstB.castShadow = true;

      const paleStemBase = new THREE.Color(0xf2e9ff);
      const paleGillBase = new THREE.Color(0xfff4ea);
      const tmpStemCol = new THREE.Color();
      const tmpGillCol = new THREE.Color();

      let ai = 0, bi = 0;
      placements.forEach((p) => {
        dummy.position.set(p.x, p.y - 0.15, p.z);
        dummy.rotation.set(p.tilt * 0.45, p.rotY, p.tilt * 0.35);
        dummy.scale.set(p.scale * 1.1, p.scale * (1.02 + (p.variant % 0.24)), p.scale * 1.1);
        dummy.updateMatrix();
        const col = cols[p.colorIdx % cols.length];
        tmpStemCol.copy(paleStemBase).lerp(col, 0.16);
        tmpGillCol.copy(paleGillBase).lerp(col, 0.36);
        if (p.variant < 0.56) {
          sInstA.setMatrixAt(ai, dummy.matrix); sInstA.setColorAt(ai, tmpStemCol);
          cInstA.setMatrixAt(ai, dummy.matrix); cInstA.setColorAt(ai, col);
          gInstA.setMatrixAt(ai, dummy.matrix); gInstA.setColorAt(ai, tmpGillCol);
          ai++;
        } else {
          sInstB.setMatrixAt(bi, dummy.matrix); sInstB.setColorAt(bi, tmpStemCol);
          cInstB.setMatrixAt(bi, dummy.matrix); cInstB.setColorAt(bi, col);
          gInstB.setMatrixAt(bi, dummy.matrix); gInstB.setColorAt(bi, tmpGillCol);
          bi++;
        }
      });
      [sInstA, cInstA, gInstA, sInstB, cInstB, gInstB].forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
      if (varA.length) this.root.add(sInstA, cInstA, gInstA);
      if (varB.length) this.root.add(sInstB, cInstB, gInstB);

    } else if (cfg.floraType === 'deadTrees') {
      // Realm III · Ashen Bastion: Realistic Windswept Gnarled Deadwood Snags with Grasping Roots & Forked Twigs
      const barkTex = createBarkTexture();
      const UP = new THREE.Vector3(0, 1, 0);
      const qTmp = new THREE.Quaternion();
      const vDir = new THREE.Vector3();
      const vMid = new THREE.Vector3();

      const addLimbSeg = (list, p0, p1, r0, r1, segs) => {
        vDir.subVectors(p1, p0);
        const len = vDir.length();
        if (len < 0.05) return;
        vDir.divideScalar(len);
        const g = new THREE.CylinderGeometry(r1, r0, len, segs, 2);
        qTmp.setFromUnitVectors(UP, vDir);
        g.applyQuaternion(qTmp);
        vMid.addVectors(p0, p1).multiplyScalar(0.5);
        g.translate(vMid.x, vMid.y, vMid.z);
        g.computeVertexNormals();
        list.push(g);
      };

      const buildGnarledTree = (isStunted) => {
        const parts = [];
        const h = isStunted ? 5.2 : 6.8;
        const leanX = isStunted ? 0.95 : 0.42;
        const leanZ = isStunted ? 0.35 : -0.25;
        const trunkPt = (t) => new THREE.Vector3(
          leanX * t * t + Math.sin(t * 5.2) * (isStunted ? 0.42 : 0.34),
          -0.35 + t * h,
          leanZ * t * t + Math.cos(t * 4.4) * (isStunted ? 0.28 : 0.24)
        );

        // Twisted root-flared main trunk
        const trunk = new THREE.CylinderGeometry(isStunted ? 0.14 : 0.16, isStunted ? 0.56 : 0.62, h, 8, 7);
        const tp = trunk.attributes.position;
        for (let i = 0; i < tp.count; i++) {
          const x = tp.getX(i);
          const y = tp.getY(i);
          const z = tp.getZ(i);
          const t = clamp((y + h * 0.5) / h, 0, 1);
          const ang = Math.atan2(z, x);
          const c = trunkPt(t);
          const rootFlare = t < 0.22 ? 1.0 + (0.22 - t) * 2.8 * (1 + 0.24 * Math.sin(ang * 5)) : 1.0;
          const gnarl = 1.0 + 0.1 * Math.sin(ang * 3 + t * 8.0);
          tp.setXYZ(i, x * rootFlare * gnarl + c.x, c.y, z * rootFlare * gnarl + c.z);
        }
        trunk.computeVertexNormals();
        parts.push(trunk);

        // 4 exposed gnarled roots clutching the rocky island surface
        for (let r = 0; r < 4; r++) {
          const ra = r * 1.57 + (isStunted ? 0.4 : 0.15);
          const p0 = trunkPt(0.11);
          const pKnee = new THREE.Vector3(Math.cos(ra) * 0.85, 0.12, Math.sin(ra) * 0.85);
          const pTip = new THREE.Vector3(Math.cos(ra + 0.18) * 1.55, -0.42, Math.sin(ra + 0.18) * 1.55);
          addLimbSeg(parts, p0, pKnee, 0.24, 0.14, 5);
          addLimbSeg(parts, pKnee, pTip, 0.14, 0.05, 5);
        }

        // Primary crooked limbs + secondary forked twigs connected cleanly at every joint
        const limbs = isStunted
          ? [
              { t: 0.48, d1: [1.55, 0.7, 0.55],   d2: [1.3, 0.45, 0.2],   fork: [0.65, 1.05, 0.7],   r: 0.21 },
              { t: 0.58, d1: [-1.15, 0.95, 1.05], d2: [-0.85, 0.85, 0.8], fork: [-0.95, 0.35, 0.95], r: 0.18 },
              { t: 0.70, d1: [1.25, 1.15, -1.1],  d2: [1.0, 0.75, -0.7],  fork: [0.4, 1.1, -0.9],    r: 0.16 },
              { t: 0.84, d1: [-0.85, 1.25, -0.8], d2: [-0.5, 0.9, -0.55], fork: [0.55, 0.95, -0.3],  r: 0.13 },
              { t: 0.94, d1: [0.95, 1.05, 0.35],  d2: [0.7, 0.65, 0.25],  fork: [-0.25, 0.85, 0.55], r: 0.10 }
            ]
          : [
              { t: 0.52, d1: [1.45, 1.15, 0.65],  d2: [1.25, 0.95, 0.45], fork: [0.75, 1.2, -0.35],  r: 0.22 },
              { t: 0.60, d1: [-1.4, 1.1, 0.95],   d2: [-1.1, 1.05, 0.65], fork: [-0.7, 1.15, 0.9],   r: 0.20 },
              { t: 0.70, d1: [0.45, 1.35, -1.55], d2: [0.35, 1.15, -1.0], fork: [-0.55, 0.95, -0.9], r: 0.17 },
              { t: 0.80, d1: [-1.15, 1.3, -0.9],  d2: [-0.75, 1.0, -0.6], fork: [-0.35, 1.15, 0.45], r: 0.14 },
              { t: 0.92, d1: [0.85, 1.25, 0.55],  d2: [0.55, 0.9, 0.25],  fork: [-0.45, 1.0, -0.3],  r: 0.11 }
            ];

        limbs.forEach((lb) => {
          const p0 = trunkPt(lb.t);
          const pMid = p0.clone().add(new THREE.Vector3(...lb.d1));
          const pEnd = pMid.clone().add(new THREE.Vector3(...lb.d2));
          const pFork = pMid.clone().add(new THREE.Vector3(...lb.fork));
          addLimbSeg(parts, p0, pMid, lb.r, lb.r * 0.58, 6);
          addLimbSeg(parts, pMid, pEnd, lb.r * 0.58, 0.025, 5);
          addLimbSeg(parts, pMid, pFork, lb.r * 0.48, 0.02, 4);
        });

        return mergeLocalGeometries(parts);
      };

      const tallGeo = buildGnarledTree(false);
      const stuntGeo = buildGnarledTree(true);
      const varA = placements.filter((p) => p.variant < 0.54);
      const varB = placements.filter((p) => p.variant >= 0.54);

      const darkWood = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: barkTex,
        bumpMap: barkTex,
        bumpScale: 0.12,
        roughness: 0.94,
        metalness: 0.02
      });
      const instA = new THREE.InstancedMesh(tallGeo, darkWood, Math.max(1, varA.length));
      const instB = new THREE.InstancedMesh(stuntGeo, darkWood, Math.max(1, varB.length));
      instA.castShadow = true;
      instB.castShadow = true;

      let ai = 0, bi = 0;
      placements.forEach((p) => {
        dummy.position.set(p.x, p.y - 0.15, p.z);
        dummy.rotation.set(p.tilt * 0.7, p.rotY, p.tilt * 0.65);
        dummy.scale.setScalar(p.scale * 1.12);
        dummy.updateMatrix();
        const col = cols[p.colorIdx % cols.length];
        if (p.variant < 0.54) {
          instA.setMatrixAt(ai, dummy.matrix);
          instA.setColorAt(ai, col);
          ai++;
        } else {
          instB.setMatrixAt(bi, dummy.matrix);
          instB.setColorAt(bi, col);
          bi++;
        }
      });
      [instA, instB].forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
      if (varA.length) this.root.add(instA);
      if (varB.length) this.root.add(instB);

    } else if (cfg.floraType === 'crystals') {
      // Realm IV · Saturnine Drift: Realistic Hexagonal Quartz / Geode Crystal Clusters erupting from Asteroid Mineral Matrices
      const crysTex = createCrystalFacetTexture();
      const rockTex = createVolcanicRockTexture();

      const rockMat = new THREE.MeshStandardMaterial({
        color: 0x3b3554,
        map: rockTex,
        bumpMap: rockTex,
        bumpScale: 0.14,
        roughness: 0.88,
        metalness: 0.12,
        flatShading: true
      });

      const crysMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: crysTex,
        bumpMap: crysTex,
        bumpScale: 0.08,
        emissive: 0x22688c,
        emissiveIntensity: 0.56,
        roughness: 0.14,
        metalness: 0.28,
        flatShading: true
      });
      this.emissivePulses.push({ mat: crysMat, base: 0.56, amp: 0.13, speed: 1.55, phase: 1.1 });

      const addHexCrystal = (list, radius, shaftH, tipH, tiltX, tiltZ, rotY, ox, oy, oz) => {
        const totalH = shaftH + tipH;
        const paintCrys = (geo) => {
          const p = geo.attributes.position;
          const cArr = new Float32Array(p.count * 3);
          for (let i = 0; i < p.count; i++) {
            const t = clamp(p.getY(i) / totalH, 0, 1);
            // Deep shadowy mineral root -> translucent prism -> incandescent glowing apex
            cArr[i * 3] = 0.42 + t * 0.8;
            cArr[i * 3 + 1] = 0.48 + t * 0.76;
            cArr[i * 3 + 2] = 0.64 + t * 0.64;
          }
          geo.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
        };

        const shaft = new THREE.CylinderGeometry(radius * 0.88, radius * 1.06, shaftH, 6, 2, false);
        shaft.translate(0, shaftH * 0.5, 0);
        paintCrys(shaft);

        const tip = new THREE.ConeGeometry(radius * 0.88, tipH, 6, 1, false);
        tip.translate(0, shaftH + tipH * 0.5, 0);
        // Natural slight asymmetry on the rhombohedral crystal apex
        const tp = tip.attributes.position;
        for (let i = 0; i < tp.count; i++) {
          if (tp.getY(i) > shaftH + tipH * 0.85) {
            tp.setX(i, tp.getX(i) + radius * 0.12);
            tp.setZ(i, tp.getZ(i) - radius * 0.08);
          }
        }
        paintCrys(tip);

        [shaft, tip].forEach((raw) => {
          raw.rotateY(rotY);
          raw.rotateZ(tiltZ);
          raw.rotateX(tiltX);
          raw.translate(ox, oy, oz);
          const flat = raw.index ? raw.toNonIndexed() : raw;
          if (flat !== raw) raw.dispose();
          flat.computeVertexNormals();
          list.push(flat);
        });
      };

      const buildMineralBed = (spread) => {
        const rockParts = [];
        const specs = [
          [0, 0.15, 0, spread * 1.15, 0.72, spread * 1.05, 0.3],
          [spread * 0.58, -0.02, spread * 0.35, spread * 0.72, 0.52, spread * 0.68, 1.4],
          [-spread * 0.52, 0.02, -spread * 0.38, spread * 0.68, 0.48, spread * 0.75, 2.7]
        ];
        specs.forEach(([x, y, z, sx, sy, sz, ry]) => {
          const r = new THREE.DodecahedronGeometry(1, 0);
          r.scale(sx, sy, sz);
          r.rotateY(ry);
          r.translate(x, y, z);
          const flat = r.index ? r.toNonIndexed() : r;
          if (flat !== r) r.dispose();
          flat.computeVertexNormals();
          rockParts.push(flat);
        });
        return mergeLocalGeometries(rockParts);
      };

      // Variant A (~54%): Cathedral Quartz Spire Cluster (1 tall hero + 6 flanking hexagonal prisms)
      const crysA = [];
      addHexCrystal(crysA, 0.74, 6.2, 2.35, 0.04, -0.05, 0.2,  0.0,  0.05,  0.0);
      addHexCrystal(crysA, 0.54, 4.3, 1.75, 0.18, -0.26, 0.8,  0.82, 0.0,   0.38);
      addHexCrystal(crysA, 0.50, 3.8, 1.55,-0.22,  0.24, 1.9, -0.78, 0.0,  -0.36);
      addHexCrystal(crysA, 0.46, 3.3, 1.45, 0.28,  0.18, 3.1, -0.42, 0.0,   0.78);
      addHexCrystal(crysA, 0.38, 2.4, 1.15,-0.46, -0.32, 0.5,  0.76, -0.08,-0.68);
      addHexCrystal(crysA, 0.34, 2.0, 0.95, 0.54, -0.44, 2.4,  1.15, -0.1,  0.85);
      addHexCrystal(crysA, 0.32, 1.85,0.9, -0.35,  0.56, 4.2, -1.12, -0.1,  0.28);

      // Variant B (~46%): Radiating Crystal Geode Druse (twin spires + 6 splayed prisms)
      const crysB = [];
      addHexCrystal(crysB, 0.62, 4.8, 1.9,  0.1,  -0.16, 0.4,  0.42, 0.05,  0.15);
      addHexCrystal(crysB, 0.56, 4.1, 1.7, -0.14,  0.2,  1.6, -0.48, 0.05, -0.22);
      addHexCrystal(crysB, 0.44, 3.1, 1.35, 0.38, -0.35, 2.3,  0.98, -0.02, 0.65);
      addHexCrystal(crysB, 0.42, 2.9, 1.25,-0.36, -0.34, 3.8,  0.88, -0.04,-0.78);
      addHexCrystal(crysB, 0.40, 2.7, 1.2,  0.42,  0.34, 0.9, -0.82, -0.04, 0.82);
      addHexCrystal(crysB, 0.38, 2.4, 1.1, -0.44,  0.38, 5.1, -0.96, -0.06,-0.62);
      addHexCrystal(crysB, 0.30, 1.75,0.85, 0.66,  0.08, 1.2, -0.15, -0.1,  1.25);
      addHexCrystal(crysB, 0.28, 1.6, 0.8, -0.62, -0.12, 2.9,  0.22, -0.1, -1.2);

      const varA = placements.filter((p) => p.variant < 0.54);
      const varB = placements.filter((p) => p.variant >= 0.54);
      const rockGeoA = buildMineralBed(1.65);
      const rockGeoB = buildMineralBed(1.95);
      const crysGeoA = mergeLocalGeometries(crysA);
      const crysGeoB = mergeLocalGeometries(crysB);

      const rInstA = new THREE.InstancedMesh(rockGeoA, rockMat, Math.max(1, varA.length));
      const cInstA = new THREE.InstancedMesh(crysGeoA, crysMat, Math.max(1, varA.length));
      const rInstB = new THREE.InstancedMesh(rockGeoB, rockMat, Math.max(1, varB.length));
      const cInstB = new THREE.InstancedMesh(crysGeoB, crysMat, Math.max(1, varB.length));
      cInstA.castShadow = true;
      cInstB.castShadow = true;

      let ai = 0, bi = 0;
      placements.forEach((p) => {
        dummy.position.set(p.x, p.y - 0.15, p.z);
        dummy.rotation.set(p.tilt * 0.9, p.rotY, p.tilt * 0.85);
        dummy.scale.set(p.scale * 1.05, p.scale * (0.9 + (p.variant % 0.45)), p.scale * 1.05);
        dummy.updateMatrix();
        const col = cols[p.colorIdx % cols.length];
        if (p.variant < 0.54) {
          rInstA.setMatrixAt(ai, dummy.matrix);
          cInstA.setMatrixAt(ai, dummy.matrix);
          cInstA.setColorAt(ai, col);
          ai++;
        } else {
          rInstB.setMatrixAt(bi, dummy.matrix);
          cInstB.setMatrixAt(bi, dummy.matrix);
          cInstB.setColorAt(bi, col);
          bi++;
        }
      });
      [rInstA, cInstA, rInstB, cInstB].forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
      if (varA.length) this.root.add(rInstA, cInstA);
      if (varB.length) this.root.add(rInstB, cInstB);

    } else if (cfg.floraType === 'spires') {
      // Realm V · Crimson Caldera: Realistic Fractured Columnar Basalt Spires & Pulsing Molten Magma Fissures
      const volcTex = createVolcanicRockTexture();
      const basaltMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: volcTex,
        bumpMap: volcTex,
        bumpScale: 0.22,
        roughness: 0.86,
        metalness: 0.1,
        flatShading: true
      });
      const magmaMat = new THREE.MeshStandardMaterial({
        color: 0xffaa44,
        vertexColors: true,
        emissive: 0xff4b0e,
        emissiveIntensity: 1.48,
        roughness: 0.28,
        metalness: 0.05,
        flatShading: true
      });
      this.emissivePulses.push({ mat: magmaMat, base: 1.45, amp: 0.34, speed: 2.1, phase: 0.2 });

      const addBasaltColumn = (list, radius, height, sides, shearX, shearZ, tiltX, tiltZ, ox, oy, oz) => {
        const g = new THREE.CylinderGeometry(radius * 0.78, radius * 1.08, height, sides, 5, false);
        g.translate(0, height * 0.5, 0);
        const p = g.attributes.position;
        const cArr = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          let x = p.getX(i);
          let y = p.getY(i);
          let z = p.getZ(i);
          const t = clamp(y / height, 0, 1);
          const crag = 1.0 + 0.075 * Math.sin(t * 9.5 + ox * 2.1 + oz);
          x *= crag;
          z *= crag;
          // Crisp volcanic cleavage shear plane across upper fractured top
          if (t > 0.65) {
            y += (x * shearX + z * shearZ) * smoothstep(0.65, 1.0, t);
          }
          p.setXYZ(i, x, y, z);

          // Hot subterranean magma underglow at base -> dark obsidian shaft -> ash-caught crag top
          const heat = 1.0 - smoothstep(0.0, 2.1, y);
          const ashRim = smoothstep(0.82, 1.0, t) * 0.14;
          cArr[i * 3] = 0.28 + heat * 0.55 + ashRim;
          cArr[i * 3 + 1] = 0.22 + heat * 0.16 + ashRim * 0.8;
          cArr[i * 3 + 2] = 0.24 + heat * 0.04 + ashRim * 0.75;
        }
        g.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
        g.rotateZ(tiltZ);
        g.rotateX(tiltX);
        g.translate(ox, oy, oz);
        const flat = g.index ? g.toNonIndexed() : g;
        if (flat !== g) g.dispose();
        flat.computeVertexNormals();
        list.push(flat);
      };

      const addMagmaVein = (list, rTop, rBot, h, tiltX, tiltZ, ox, oy, oz) => {
        const g = new THREE.CylinderGeometry(rTop, rBot, h, 6, 2, false);
        g.translate(0, h * 0.5, 0);
        const p = g.attributes.position;
        const cArr = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          const t = clamp(p.getY(i) / Math.max(0.1, h), 0, 1);
          // Brightest incandescent gold-orange core -> deep glowing lava rim
          cArr[i * 3] = 1.15 - t * 0.15;
          cArr[i * 3 + 1] = 0.76 - t * 0.36;
          cArr[i * 3 + 2] = 0.24 - t * 0.16;
        }
        g.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
        g.rotateZ(tiltZ);
        g.rotateX(tiltX);
        g.translate(ox, oy, oz);
        const flat = g.index ? g.toNonIndexed() : g;
        if (flat !== g) g.dispose();
        flat.computeVertexNormals();
        list.push(flat);
      };

      // Variant A (~55%): Jagged Obsidian Spire Crag buttressed by 6 stepped hexagonal basalt pillars + central magma fissure
      const rockA = [], magmaA = [];
      addBasaltColumn(rockA, 0.92, 9.2, 6,  0.85,  0.35, 0.04, -0.06,  0.0,  -0.35,  0.0);
      addBasaltColumn(rockA, 0.76, 6.2, 6, -0.65,  0.45, 0.08, -0.14,  1.05, -0.35,  0.45);
      addBasaltColumn(rockA, 0.72, 5.4, 5,  0.55, -0.7, -0.1,   0.14, -1.02, -0.35, -0.38);
      addBasaltColumn(rockA, 0.66, 4.4, 6, -0.45, -0.55, 0.12,  0.1,  -0.45, -0.35,  1.05);
      addBasaltColumn(rockA, 0.62, 3.8, 5,  0.7,   0.4, -0.12, -0.1,   0.52, -0.35, -1.02);
      addBasaltColumn(rockA, 0.56, 2.7, 6, -0.5,   0.5,  0.14, -0.18,  1.45, -0.35, -0.52);
      addBasaltColumn(rockA, 0.54, 2.4, 6,  0.4,  -0.6, -0.14,  0.18, -1.38, -0.35,  0.65);
      // Glowing molten lava crevices peeking between columns & pooling at base
      addMagmaVein(magmaA, 0.16, 0.58, 3.4,  0.06, -0.1,  0.52, -0.25,  0.22);
      addMagmaVein(magmaA, 0.14, 0.52, 2.8, -0.08,  0.1, -0.5,  -0.25, -0.22);
      addMagmaVein(magmaA, 0.12, 0.45, 2.2,  0.1,   0.06,-0.22, -0.25,  0.54);
      addMagmaVein(magmaA, 1.38, 1.65, 0.52, 0.0,   0.0,  0.0,  -0.28,  0.0);

      // Variant B (~45%): Stepped Columnar Basalt Organ-Pipe Outcrop & Glowing Magma Vent (Hornito)
      const rockB = [], magmaB = [];
      const pipeHeights = [6.4, 5.1, 4.2, 5.8, 3.5, 4.7, 3.0, 2.5];
      for (let k = 0; k < pipeHeights.length; k++) {
        const a = (k / pipeHeights.length) * Math.PI * 2 + 0.25;
        const dist = k < 6 ? 1.05 : 1.72;
        const h = pipeHeights[k];
        const r = k < 6 ? 0.64 : 0.52;
        addBasaltColumn(
          rockB, r, h, 6,
          Math.cos(a) * 0.55, Math.sin(a) * 0.55,
          Math.sin(a) * 0.08, -Math.cos(a) * 0.08,
          Math.cos(a) * dist, -0.35, Math.sin(a) * dist
        );
      }
      // Incandescent molten throat nestled inside the basalt ring + glowing vent cracks
      addMagmaVein(magmaB, 0.72, 1.15, 2.8, 0, 0, 0, -0.25, 0);
      addMagmaVein(magmaB, 0.18, 0.42, 2.1, 0.14, -0.12, 0.72, -0.25, 0.52);
      addMagmaVein(magmaB, 0.16, 0.38, 1.8, -0.12, 0.14, -0.74, -0.25, -0.45);

      const varA = placements.filter((p) => p.variant < 0.55);
      const varB = placements.filter((p) => p.variant >= 0.55);
      const rockGeoA = mergeLocalGeometries(rockA);
      const magmaGeoA = mergeLocalGeometries(magmaA);
      const rockGeoB = mergeLocalGeometries(rockB);
      const magmaGeoB = mergeLocalGeometries(magmaB);

      const rInstA = new THREE.InstancedMesh(rockGeoA, basaltMat, Math.max(1, varA.length));
      const mInstA = new THREE.InstancedMesh(magmaGeoA, magmaMat, Math.max(1, varA.length));
      const rInstB = new THREE.InstancedMesh(rockGeoB, basaltMat, Math.max(1, varB.length));
      const mInstB = new THREE.InstancedMesh(magmaGeoB, magmaMat, Math.max(1, varB.length));
      rInstA.castShadow = true;
      rInstB.castShadow = true;

      // Authentic dark obsidian/basalt variations (instead of solid orange cones!)
      const basaltTints = [
        new THREE.Color(0x9a888a),
        new THREE.Color(0x827072),
        new THREE.Color(0xb09288),
        new THREE.Color(0x75666c)
      ];

      let ai = 0, bi = 0;
      placements.forEach((p) => {
        dummy.position.set(p.x, p.y - 0.15, p.z);
        dummy.rotation.set(p.tilt * 0.55, p.rotY, p.tilt * 0.55);
        dummy.scale.set(p.scale * 1.05, p.scale * (0.9 + (p.variant % 0.48)), p.scale * 1.05);
        dummy.updateMatrix();
        const bTint = basaltTints[p.colorIdx % basaltTints.length];
        if (p.variant < 0.55) {
          rInstA.setMatrixAt(ai, dummy.matrix); rInstA.setColorAt(ai, bTint);
          mInstA.setMatrixAt(ai, dummy.matrix);
          ai++;
        } else {
          rInstB.setMatrixAt(bi, dummy.matrix); rInstB.setColorAt(bi, bTint);
          mInstB.setMatrixAt(bi, dummy.matrix);
          bi++;
        }
      });
      [rInstA, mInstA, rInstB, mInstB].forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
      if (varA.length) this.root.add(rInstA, mInstA);
      if (varB.length) this.root.add(rInstB, mInstB);

    } else if (cfg.floraType === 'celestial') {
      // Realm VI · Astral Infinite: Sculpted Fluted Alabaster Sanctuary Columns & Stepped Sacred Celestial Obelisks
      const marbleTex = createMarbleTexture();
      const marbleMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: marbleTex,
        bumpMap: marbleTex,
        bumpScale: 0.05,
        roughness: 0.34,
        metalness: 0.08
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x9e7d2c,
        emissiveIntensity: 0.52,
        roughness: 0.22,
        metalness: 0.72
      });
      this.emissivePulses.push({ mat: goldMat, base: 0.5, amp: 0.16, speed: 1.25, phase: 0.7 });

      const paintMarbleAO = (geo, yMin, yMax) => {
        const p = geo.attributes.position;
        const cArr = new Float32Array(p.count * 3);
        const span = Math.max(0.01, yMax - yMin);
        for (let i = 0; i < p.count; i++) {
          const t = clamp((p.getY(i) - yMin) / span, 0, 1);
          const shade = 0.78 + t * 0.25;
          cArr[i * 3] = Math.min(1.06, shade * 1.02);
          cArr[i * 3 + 1] = Math.min(1.05, shade);
          cArr[i * 3 + 2] = Math.min(1.04, shade * 0.98);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
        return geo;
      };

      const pushSharp = (list, geo, paintAO) => {
        const flat = geo.index ? geo.toNonIndexed() : geo;
        if (flat !== geo) geo.dispose();
        flat.computeVertexNormals();
        if (paintAO) paintMarbleAO(flat, -0.4, 8.8);
        list.push(flat);
      };

      const pushSmooth = (list, geo, paintAO) => {
        geo.computeVertexNormals();
        if (paintAO) paintMarbleAO(geo, -0.4, 8.8);
        list.push(geo);
      };

      // Variant A (~54%): Classical Fluted Alabaster Temple Column + Floating Golden Halo & Starlight Crystal
      const marbleA = [], goldA = [];

      // 2-tier stepped octagonal sanctuary plinth (embedded into ground to y = -0.4)
      const plinth1 = new THREE.CylinderGeometry(1.42, 1.56, 0.85, 8);
      plinth1.translate(0, 0.02, 0);
      pushSharp(marbleA, plinth1, true);

      const plinth2 = new THREE.CylinderGeometry(1.08, 1.18, 0.45, 8);
      plinth2.translate(0, 0.67, 0);
      pushSharp(marbleA, plinth2, true);

      // Classical attic double-torus base moldings
      const torusBot = new THREE.TorusGeometry(0.76, 0.16, 8, 20);
      torusBot.rotateX(Math.PI * 0.5);
      torusBot.translate(0, 1.0, 0);
      pushSmooth(marbleA, torusBot, true);

      const torusTop = new THREE.TorusGeometry(0.64, 0.11, 8, 20);
      torusTop.rotateX(Math.PI * 0.5);
      torusTop.translate(0, 1.24, 0);
      pushSmooth(marbleA, torusTop, true);

      // True 12-flute classical column shaft with subtle Greek entasis
      const shaft = new THREE.CylinderGeometry(0.46, 0.58, 6.1, 24, 8, false);
      shaft.translate(0, 4.35, 0);
      const shp = shaft.attributes.position;
      for (let i = 0; i < shp.count; i++) {
        const x = shp.getX(i);
        const y = shp.getY(i);
        const z = shp.getZ(i);
        const t = clamp((y - 1.3) / 6.1, 0, 1);
        const ang = Math.atan2(z, x);
        const entasis = 1.0 + 0.055 * Math.sin(t * Math.PI);
        // Smooth concave flutes fading gently into the top & bottom fillets
        const fluteFade = Math.sin(t * Math.PI);
        const flute = 1.0 - 0.088 * Math.max(0, Math.cos(ang * 12)) * smoothstep(0.0, 0.15, fluteFade);
        shp.setXYZ(i, x * entasis * flute, y, z * entasis * flute);
      }
      pushSmooth(marbleA, shaft, true);

      // Sculpted flared lotus / echinus capital + square marble abacus
      const echinus = new THREE.CylinderGeometry(0.92, 0.46, 0.85, 16, 4, false);
      echinus.translate(0, 7.82, 0);
      const ep = echinus.attributes.position;
      for (let i = 0; i < ep.count; i++) {
        const x = ep.getX(i);
        const y = ep.getY(i);
        const z = ep.getZ(i);
        const t = clamp((y - 7.4) / 0.85, 0, 1);
        const ang = Math.atan2(z, x);
        const lotus = 1.0 + 0.06 * Math.sin(ang * 8) * t;
        const curve = 0.86 + 0.14 * Math.pow(t, 1.6);
        ep.setXYZ(i, x * lotus * curve, y, z * lotus * curve);
      }
      pushSmooth(marbleA, echinus, true);

      const abacus = new THREE.BoxGeometry(1.72, 0.34, 1.72);
      abacus.translate(0, 8.42, 0);
      pushSharp(marbleA, abacus, true);

      // Gilded astragal collars + hovering golden halo ring + suspended faceted starlight crystal
      const ringNeck = new THREE.TorusGeometry(0.5, 0.065, 8, 20);
      ringNeck.rotateX(Math.PI * 0.5);
      ringNeck.translate(0, 7.38, 0);
      pushSmooth(goldA, ringNeck, false);

      const haloRing = new THREE.TorusGeometry(1.18, 0.085, 8, 28);
      haloRing.translate(0, 9.95, 0);
      pushSmooth(goldA, haloRing, false);

      const crownCrystal = new THREE.OctahedronGeometry(0.46, 0);
      crownCrystal.scale(0.85, 1.68, 0.85);
      crownCrystal.translate(0, 9.95, 0);
      pushSharp(goldA, crownCrystal, false);

      // Variant B (~46%): Sacred Stepped Celestial Obelisk + Golden Pyramidion & Meridian Rings
      const marbleB = [], goldB = [];

      const dais1 = new THREE.CylinderGeometry(1.55, 1.72, 0.85, 8);
      dais1.translate(0, 0.02, 0);
      pushSharp(marbleB, dais1, true);

      const dais2 = new THREE.CylinderGeometry(1.16, 1.28, 0.45, 8);
      dais2.translate(0, 0.67, 0);
      pushSharp(marbleB, dais2, true);

      const pedestal = new THREE.CylinderGeometry(0.82, 0.94, 1.25, 8);
      pedestal.translate(0, 1.52, 0);
      pushSharp(marbleB, pedestal, true);

      const cornice = new THREE.CylinderGeometry(0.96, 0.82, 0.28, 8);
      cornice.translate(0, 2.28, 0);
      pushSharp(marbleB, cornice, true);

      const obeliskShaft = new THREE.CylinderGeometry(0.4, 0.72, 5.85, 8);
      obeliskShaft.translate(0, 5.34, 0);
      pushSharp(marbleB, obeliskShaft, true);

      // Gilded pyramidion capstone + twin intersecting celestial meridian rings + golden pedestal band
      const pyramidion = new THREE.ConeGeometry(0.42, 1.52, 8);
      pyramidion.translate(0, 9.02, 0);
      pushSharp(goldB, pyramidion, false);

      const pedBand = new THREE.TorusGeometry(0.88, 0.06, 8, 20);
      pedBand.rotateX(Math.PI * 0.5);
      pedBand.translate(0, 2.26, 0);
      pushSmooth(goldB, pedBand, false);

      const merid1 = new THREE.TorusGeometry(0.98, 0.055, 6, 26);
      merid1.rotateX(0.68);
      merid1.rotateY(0.35);
      merid1.translate(0, 7.65, 0);
      pushSmooth(goldB, merid1, false);

      const merid2 = new THREE.TorusGeometry(0.98, 0.055, 6, 26);
      merid2.rotateX(-0.68);
      merid2.rotateY(-0.35);
      merid2.translate(0, 7.65, 0);
      pushSmooth(goldB, merid2, false);

      const varA = placements.filter((p) => p.variant < 0.54);
      const varB = placements.filter((p) => p.variant >= 0.54);
      const mGeoA = mergeLocalGeometries(marbleA);
      const gGeoA = mergeLocalGeometries(goldA);
      const mGeoB = mergeLocalGeometries(marbleB);
      const gGeoB = mergeLocalGeometries(goldB);

      const mInstA = new THREE.InstancedMesh(mGeoA, marbleMat, Math.max(1, varA.length));
      const gInstA = new THREE.InstancedMesh(gGeoA, goldMat, Math.max(1, varA.length));
      const mInstB = new THREE.InstancedMesh(mGeoB, marbleMat, Math.max(1, varB.length));
      const gInstB = new THREE.InstancedMesh(gGeoB, goldMat, Math.max(1, varB.length));
      mInstA.castShadow = true;
      mInstB.castShadow = true;

      const alabasterBase = new THREE.Color(0xfaf6ee);
      const goldBase = new THREE.Color(0xffe084);
      const tmpMarble = new THREE.Color();
      const tmpGold = new THREE.Color();

      let ai = 0, bi = 0;
      placements.forEach((p) => {
        dummy.position.set(p.x, p.y - 0.12, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.set(p.scale * 0.96, p.scale * (0.88 + (p.variant % 0.42)), p.scale * 0.96);
        dummy.updateMatrix();
        const col = cols[p.colorIdx % cols.length];
        tmpMarble.copy(alabasterBase).lerp(col, 0.18);
        tmpGold.copy(goldBase).lerp(col, 0.36);
        if (p.variant < 0.54) {
          mInstA.setMatrixAt(ai, dummy.matrix); mInstA.setColorAt(ai, tmpMarble);
          gInstA.setMatrixAt(ai, dummy.matrix); gInstA.setColorAt(ai, tmpGold);
          ai++;
        } else {
          mInstB.setMatrixAt(bi, dummy.matrix); mInstB.setColorAt(bi, tmpMarble);
          gInstB.setMatrixAt(bi, dummy.matrix); gInstB.setColorAt(bi, tmpGold);
          bi++;
        }
      });
      [mInstA, gInstA, mInstB, gInstB].forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
      if (varA.length) this.root.add(mInstA, gInstA);
      if (varB.length) this.root.add(mInstB, gInstB);
    } else if (cfg.floraType === 'coral') {
      // Realm VII · Abyssal Deep: Branching Bioluminescent Staghorn Coral Reefs & Swaying Giant Ocean Kelp!
      const coralMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x16525e,
        emissiveIntensity: 0.42,
        roughness: 0.48,
        metalness: 0.08
      });
      const kelpMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x0d5c4c,
        emissiveIntensity: 0.32,
        roughness: 0.55,
        metalness: 0.04,
        side: THREE.DoubleSide
      });

      // Variant A: Multi-branched vibrant staghorn coral antler cluster
      const coralParts = [];
      const baseMound = new THREE.SphereGeometry(1.15, 10, 7);
      baseMound.scale(1.1, 0.55, 1.1);
      baseMound.translate(0, 0.35, 0);
      coralParts.push(baseMound);

      const branchDefs = [
        [0, 0.4, 0, 0.14, 0.34, 3.6, 0.12, 0.0, 0.08],
        [0.42, 0.45, 0.25, 0.11, 0.26, 3.1, 0.42, 0.5, -0.32],
        [-0.44, 0.45, 0.18, 0.11, 0.26, 3.0, -0.35, -0.4, 0.38],
        [0.12, 0.45, -0.45, 0.10, 0.24, 2.8, -0.45, 0.2, -0.18],
        [-0.22, 0.45, -0.36, 0.10, 0.22, 2.6, 0.32, -0.3, 0.42],
        [0.65, 1.65, 0.32, 0.08, 0.14, 1.7, 0.58, 0.3, -0.52],
        [-0.62, 1.58, 0.24, 0.08, 0.14, 1.65, -0.48, -0.2, 0.55]
      ];
      branchDefs.forEach(([bx, by, bz, rt, rb, h, rx, ry, rz]) => {
        const b = new THREE.CylinderGeometry(rt, rb, h, 7, 1);
        b.translate(0, h * 0.5, 0);
        b.rotateX(rx);
        b.rotateY(ry);
        b.rotateZ(rz);
        b.translate(bx, by, bz);
        coralParts.push(b);
        const tip = new THREE.SphereGeometry(rt * 1.45, 6, 5);
        const vTip = new THREE.Vector3(0, h, 0).applyEuler(new THREE.Euler(rx, ry, rz));
        tip.translate(bx + vTip.x, by + vTip.y, bz + vTip.z);
        coralParts.push(tip);
      });
      const coralGeo = mergeLocalGeometries(coralParts);

      // Variant B: Tall sinuous giant kelp stalk with billowing ribbon fronds
      const kelpParts = [];
      for (let s = 0; s < 3; s++) {
        const sa = (s / 3) * Math.PI * 2;
        const ox = Math.cos(sa) * 0.45;
        const oz = Math.sin(sa) * 0.45;
        const kh = 5.4 + s * 1.3;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(ox, 0, oz),
          new THREE.Vector3(ox + Math.cos(sa) * 0.55, kh * 0.35, oz + Math.sin(sa) * 0.45),
          new THREE.Vector3(ox - Math.cos(sa) * 0.35, kh * 0.7, oz + Math.sin(sa) * 0.65),
          new THREE.Vector3(ox + Math.cos(sa) * 0.4, kh, oz - Math.sin(sa) * 0.3)
        ]);
        const stem = new THREE.TubeGeometry(curve, 8, 0.12, 5, false);
        kelpParts.push(stem);
        for (let lf = 1; lf <= 4; lf++) {
          const pt = curve.getPointAt(lf / 4.5);
          const leaf = new THREE.PlaneGeometry(0.95, 2.2);
          leaf.rotateY(sa + lf * 1.2);
          leaf.rotateZ(0.45 * (lf % 2 === 0 ? 1 : -1));
          leaf.translate(pt.x, pt.y, pt.z);
          kelpParts.push(leaf);
        }
      }
      const kelpGeo = mergeLocalGeometries(kelpParts);

      const varA = placements.filter((p) => p.variant < 0.58);
      const varB = placements.filter((p) => p.variant >= 0.58);
      const coralInst = new THREE.InstancedMesh(coralGeo, coralMat, Math.max(1, varA.length));
      const kelpInst = new THREE.InstancedMesh(kelpGeo, kelpMat, Math.max(1, varB.length));
      const kelpPalette = [new THREE.Color(0x1db88a), new THREE.Color(0x28d6a8), new THREE.Color(0x168f78)];

      let ai = 0, bi = 0;
      placements.forEach((p) => {
        dummy.position.set(p.x, p.y - 0.15, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        if (p.variant < 0.58) {
          dummy.scale.setScalar(p.scale * (0.95 + (p.variant % 0.4)));
          dummy.updateMatrix();
          coralInst.setMatrixAt(ai, dummy.matrix);
          coralInst.setColorAt(ai, cols[p.colorIdx % cols.length]);
          ai++;
        } else {
          dummy.scale.set(p.scale * 0.9, p.scale * (1.05 + (p.variant % 0.55)), p.scale * 0.9);
          dummy.updateMatrix();
          kelpInst.setMatrixAt(bi, dummy.matrix);
          kelpInst.setColorAt(bi, kelpPalette[bi % kelpPalette.length]);
          bi++;
        }
      });
      [coralInst, kelpInst].forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
      if (varA.length) this.root.add(coralInst);
      if (varB.length) this.root.add(kelpInst);
    }
  }

  _buildAllArches(cfg) {
    const archTex = createArchStoneTexture(cfg.archStyle);
    const cliffTex = createIslandCliffTexture(cfg.skyType);

    const stoneMat = new THREE.MeshStandardMaterial({
      color: cfg.archColors.main,
      map: archTex,
      bumpMap: archTex,
      bumpScale: cfg.archStyle === 'warpGate' ? 0.16 : 0.34,
      roughness: cfg.archStyle === 'warpGate' ? 0.28 : cfg.archStyle === 'marble' ? 0.36 : 0.78,
      metalness: cfg.archStyle === 'warpGate' ? 0.56 : cfg.archStyle === 'marble' ? 0.22 : 0.08
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: cfg.archColors.trim,
      map: archTex,
      bumpMap: archTex,
      bumpScale: 0.24,
      roughness: cfg.archStyle === 'prism' || cfg.archStyle === 'warpGate' ? 0.22 : cfg.archStyle === 'marble' ? 0.28 : 0.74,
      metalness: cfg.archStyle === 'warpGate' || cfg.archStyle === 'marble' ? 0.58 : 0.16
    });
    const rootCliffMat = new THREE.MeshStandardMaterial({
      color: cfg.islandPalette.cliffA,
      map: cliffTex,
      bumpMap: cliffTex,
      bumpScale: 0.36,
      roughness: 0.9,
      metalness: 0.05
    });

    const archPlacements = cfg.archPlacements || [
      // Central Sanctuary Hero Arch + Floating Sky Portals
      [0, 14, 0, 0.35, 22, 16, false],
      [76, 48, 22, 1.38, 24, 15, true],
      [-84, 54, -18, 1.48, 24, 15, true],
      [6, 56, 94, 0.05, 25, 16, true],
      [-4, 64, -98, 0.08, 25, 16, true],
      [195, 76, -98, -0.52, 26, 16, true],
      [-202, 82, 92, 0.58, 26, 16, true],
      [98, 112, -238, -0.35, 28, 18, true],
      [-112, 108, 226, 0.42, 28, 18, true],
      [165, 58, 155, -0.78, 25, 15, true],
      [-168, 66, -152, 0.72, 25, 15, true],
      [252, 96, -24, 1.45, 26, 16, true],
      [-255, 92, 26, -1.45, 26, 16, true]
    ];

    const rotAngle = cfg.index * 0.72;
    const cosR = Math.cos(rotAngle);
    const sinR = Math.sin(rotAngle);

    // Helper: sculpted fluted temple column with subtle classical entasis
    const makeFlutedPillarGeo = (topR, botR, h) => {
      const g = new THREE.CylinderGeometry(topR, botR, h, 24, 6);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        const a = Math.atan2(vz, vx);
        const nt = (vy + h * 0.5) / h;
        const flute = 1.0 - 0.065 * Math.pow(Math.abs(Math.sin(a * 6)), 0.7) * Math.sin(nt * Math.PI);
        const entasis = 1.0 + 0.045 * Math.sin(nt * Math.PI);
        p.setXYZ(i, vx * flute * entasis, vy, vz * flute * entasis);
      }
      g.computeVertexNormals();
      return g;
    };

    // Helper: sculpted organic rock spire base under floating sky-arches
    const makeFloatingRootGeo = (r, h) => {
      const g = new THREE.CylinderGeometry(r * 1.15, r * 0.14, h, 14, 5);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        const a = Math.atan2(vz, vx);
        const nt = (vy + h * 0.5) / h;
        const crag = 1.0 + 0.18 * Math.sin(a * 3 + nt * 3.0) + 0.11 * Math.cos(a * 5 - nt * 4.0);
        p.setXYZ(i, vx * crag, vy, vz * crag);
      }
      g.computeVertexNormals();
      return g;
    };

    archPlacements.forEach(([ox, y, oz, origRotY, spanRadius, pillarHeight, isFloating], aIdx) => {
      const x = isFloating ? ox * cosR - oz * sinR : ox;
      const z = isFloating ? ox * sinR + oz * cosR : oz;
      if (cfg.hasSeaCave && Math.abs(x) < 92 && z < -68 && z > -278) return;
      const rotY = isFloating ? origRotY - rotAngle : origRotY;
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.rotation.y = rotY;

      const runeMat = new THREE.MeshStandardMaterial({
        color: cfg.archColors.rune,
        emissive: cfg.archColors.rune,
        emissiveIntensity: 0.92,
        roughness: 0.2,
        metalness: 0.18
      });

      let portalCenterY;

      if (cfg.archStyle === 'warpGate' || cfg.archStyle === 'prism') {
        // Multi-Ring Celestial Astrolabe Warp Gate / Faceted Iridescent Crystal Portal!
        const gateR = spanRadius * 1.05;
        const isWarp = cfg.archStyle === 'warpGate';
        portalCenterY = pillarHeight + gateR * 0.2;
        const gateGroup = new THREE.Group();
        gateGroup.position.y = portalCenterY;

        const segs = isWarp ? 32 : 12;
        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(gateR, 1.75, 10, segs), stoneMat);
        const bevelTrim = new THREE.Mesh(new THREE.TorusGeometry(gateR * 1.06, 0.52, 8, segs), trimMat);
        const innerRune = new THREE.Mesh(new THREE.TorusGeometry(gateR * 0.87, 0.42, 8, segs * 2), runeMat);
        gateGroup.add(outerRing, bevelTrim, innerRune);

        // Counter-rotating inner telemetry / crystal filigree ring
        const innerGroup = new THREE.Group();
        const midRing = new THREE.Mesh(new THREE.TorusGeometry(gateR * 0.94, 0.26, 8, 24), trimMat);
        innerGroup.add(midRing);

        const spokeCount = isWarp ? 8 : 6;
        for (let k = 0; k < spokeCount; k++) {
          const a = (k / spokeCount) * Math.PI * 2 + Math.PI * 0.25;
          const pylon = new THREE.Mesh(new THREE.OctahedronGeometry(k % 2 === 0 ? 3.2 : 2.1, 0), k % 2 === 0 ? trimMat : runeMat);
          pylon.scale.set(0.55, k % 2 === 0 ? 2.15 : 1.4, 0.55);
          pylon.position.set(Math.cos(a) * (gateR + (k % 2 === 0 ? 3.8 : 2.5)), Math.sin(a) * (gateR + (k % 2 === 0 ? 3.8 : 2.5)), 0);
          pylon.rotation.z = a - Math.PI * 0.5;
          gateGroup.add(pylon);

          // Inner radiant chevron markers
          const chev = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 0), runeMat);
          chev.scale.set(0.5, 1.45, 0.5);
          chev.position.set(Math.cos(a) * (gateR * 0.90), Math.sin(a) * (gateR * 0.90), 0);
          chev.rotation.z = a - Math.PI * 0.5;
          innerGroup.add(chev);
        }
        gateGroup.add(innerGroup);
        group.add(gateGroup);
        this.rotatingProps.push({ obj: gateGroup, speedZ: isWarp ? 0.11 : 0.2 });
        this.rotatingProps.push({ obj: innerGroup, speedZ: isWarp ? -0.24 : -0.34 });
      } else {
        // Hand-Sculpted Sanctuary Sandstone / Gothic Cathedral / Obsidian Forge / Celestial Marble Archway
        const thickness = clamp(spanRadius * 0.145, 2.2, 4.0);
        const isGothic = cfg.archStyle === 'gothic';
        const isMarble = cfg.archStyle === 'marble';
        portalCenterY = pillarHeight + spanRadius * 0.25;

        const pillarGeo = makeFlutedPillarGeo(thickness * 0.78, thickness * 1.02, pillarHeight);
        const rootGeo = isFloating ? makeFloatingRootGeo(thickness * 1.48, thickness * 3.8) : null;

        [-1, 1].forEach((side) => {
          const px = side * spanRadius;
          const pillar = new THREE.Mesh(pillarGeo, stoneMat);
          pillar.position.set(px, pillarHeight * 0.5, 0);
          pillar.castShadow = true;
          pillar.receiveShadow = true;
          group.add(pillar);

          // Two-tier stepped temple plinth (rooted cleanly into island terrain for grounded Hero Arches)
          const baseLowH = isFloating ? thickness * 0.72 : thickness * 1.45;
          const baseLow = new THREE.Mesh(new THREE.CylinderGeometry(thickness * 1.42, thickness * 1.66, baseLowH, 12), trimMat);
          baseLow.position.set(px, isFloating ? thickness * 0.36 : thickness * 0.72 - baseLowH * 0.5, 0);
          const baseHi = new THREE.Mesh(new THREE.CylinderGeometry(thickness * 1.14, thickness * 1.34, thickness * 0.62, 12), stoneMat);
          baseHi.position.set(px, thickness * 1.0, 0);
          group.add(baseLow, baseHi);

          // Carved sculpted lotus/architrave capital at pillar crown + glowing sanctuary finial ring
          const capNeck = new THREE.Mesh(new THREE.TorusGeometry(thickness * 0.86, thickness * 0.14, 8, 20), isMarble ? runeMat : trimMat);
          capNeck.rotation.x = Math.PI * 0.5;
          capNeck.position.set(px, pillarHeight - thickness * 0.55, 0);
          const capBell = new THREE.Mesh(new THREE.CylinderGeometry(thickness * 1.24, thickness * 0.82, thickness * 0.9, 12), trimMat);
          capBell.position.set(px, pillarHeight - thickness * 0.08, 0);
          const capSlab = new THREE.Mesh(new THREE.BoxGeometry(thickness * 2.55, thickness * 0.42, thickness * 2.55), stoneMat);
          capSlab.position.set(px, pillarHeight + thickness * 0.48, 0);
          group.add(capNeck, capBell, capSlab);

          // Subtle luminous pillar sconce gem facing into the portal opening
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(thickness * 0.24, 0), runeMat);
          gem.position.set(px - side * thickness * 0.96, pillarHeight * 0.62, 0);
          group.add(gem);

          if (isFloating && rootGeo) {
            const root = new THREE.Mesh(rootGeo, rootCliffMat);
            root.position.set(px, -thickness * 1.85, 0);
            root.rotation.y = aIdx + side;
            group.add(root);
          }
        });

        // Continuous sculpted structural arch vault rib beneath beveled masonry voussoirs
        const archHeightScale = isGothic ? 1.24 : 0.94;
        const vaultRib = new THREE.Mesh(
          new THREE.TorusGeometry(spanRadius, thickness * 0.62, 10, 32, Math.PI),
          stoneMat
        );
        vaultRib.position.set(0, pillarHeight, 0);
        vaultRib.scale.set(1, archHeightScale, 1.18);
        vaultRib.castShadow = true;
        group.add(vaultRib);

        // 15 overlapping carved masonry voussoirs + grand ornamental temple keystone with inset rune jewel
        const segments = 15;
        for (let i = 0; i < segments; i++) {
          const t = (i + 0.5) / segments;
          const angle = t * Math.PI;
          const ax = Math.cos(angle) * spanRadius;
          const archHeightMult = isGothic ? 1.18 + Math.sin(angle) * 0.20 : 0.94;
          const ay = pillarHeight + Math.sin(angle) * spanRadius * archHeightMult;
          const isKeystone = i === Math.floor(segments / 2);
          const isAccent = isKeystone || i % 3 === 0;

          const blockW = ((Math.PI * spanRadius) / segments) * (isKeystone ? 1.22 : 0.92);
          const blockH = thickness * (isKeystone ? 2.25 : isAccent ? 1.62 : 1.42);
          const blockD = thickness * (isKeystone ? 1.88 : isAccent ? 1.62 : 1.48);

          const block = new THREE.Mesh(new THREE.BoxGeometry(blockW, blockH, blockD), isAccent ? trimMat : stoneMat);
          block.position.set(ax, ay, 0);
          block.rotation.z = angle - Math.PI * 0.5;
          block.castShadow = true;
          group.add(block);

          if (isKeystone) {
            const crownJewel = new THREE.Mesh(new THREE.OctahedronGeometry(thickness * 0.44, 0), runeMat);
            crownJewel.scale.set(0.75, 1.35, 0.75);
            crownJewel.position.set(ax, ay + thickness * 1.45, 0);
            group.add(crownJewel);
          }
        }

        // Double inset luminous runic arch filigree
        const runeArc = new THREE.Mesh(
          new THREE.TorusGeometry(spanRadius * 0.89, thickness * 0.13, 8, 32, Math.PI),
          runeMat
        );
        runeArc.position.set(0, pillarHeight, 0);
        runeArc.scale.set(1, archHeightScale, 1);
        group.add(runeArc);

        const outerTrimArc = new THREE.Mesh(
          new THREE.TorusGeometry(spanRadius * 1.07, thickness * 0.11, 8, 32, Math.PI),
          trimMat
        );
        outerTrimArc.position.set(0, pillarHeight, 0);
        outerTrimArc.scale.set(1, archHeightScale, 1);
        group.add(outerTrimArc);
      }

      this.root.add(group);
      const portalCenter = new THREE.Vector3(0, portalCenterY, 0)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY)
        .add(new THREE.Vector3(x, y, z));
      const portalNormal = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);

      this.ancientArches.push({
        group,
        runeMat,
        center: portalCenter,
        normal: portalNormal,
        radius: spanRadius * 0.96,
        cooldown: 0,
        glowBoost: 0
      });
    });
  }

  _buildClouds(cfg, rand) {
    const cs = cfg.cloudStyle;
    this.cloudUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: cfg.sunDir.clone() },
      uFogColor: { value: new THREE.Color(cfg.fogColor) },
      uFogDensity: { value: cfg.fogDensity * 0.85 },
      uShadowCol: { value: new THREE.Vector3(...cs.shadowCol) },
      uMidCol: { value: new THREE.Vector3(...cs.midCol) },
      uLitCol: { value: new THREE.Vector3(...cs.litCol) },
      uRimCol: { value: new THREE.Vector3(...cs.rimCol) },
      uOpacity: { value: cs.opacity }
    };

    const cloudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.cloudUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying float vFogDepth;
        void main() {
          vLocalPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vec4 mv = viewMatrix * wp;
          vFogDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec3 uShadowCol;
        uniform vec3 uMidCol;
        uniform vec3 uLitCol;
        uniform vec3 uRimCol;
        uniform float uOpacity;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying float vFogDepth;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        float vnoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          vec3 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(
              mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), u.x),
              mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), u.x),
              u.y
            ),
            mix(
              mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), u.x),
              mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), u.x),
              u.y
            ),
            u.z
          );
        }

        float cloudFbm(vec3 p) {
          float v = 0.0;
          float a = 0.54;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.06 + vec3(13.1, 7.4, 5.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          // Procedural volumetric 3D FBM cloud billowing & wispy silhouette erosion
          vec3 np = vWorldPos * 0.032 + vec3(uTime * 0.045, uTime * 0.014, -uTime * 0.02);
          float billow = cloudFbm(np);
          float detail = cloudFbm(np * 2.3 + vec3(0.0, 4.1, 0.0));
          float nDotV = abs(dot(N, V));

          // Soft convective cloud density: dense heart, feathery wispy edges (zero hard sphere edges!)
          float softSilhouette = smoothstep(0.08, 0.72, nDotV + (billow - 0.5) * 0.62 + (detail - 0.5) * 0.24);
          if (softSilhouette < 0.02) discard;

          // Realistic cumulus lighting: cool shaded flat underside -> sunlit warm cauliflower domes
          float heightGrad = clamp((vLocalPos.y + 0.55) * 0.75 + (billow - 0.5) * 0.35, 0.0, 1.0);
          float wrapSun = clamp(dot(N, L) * 0.52 + 0.52 + (billow - 0.45) * 0.38, 0.0, 1.0);
          vec3 col = mix(uShadowCol, uMidCol, smoothstep(0.08, 0.78, heightGrad));
          col = mix(col, uLitCol, smoothstep(0.32, 0.92, wrapSun * (0.58 + 0.42 * heightGrad)));

          // Authentic Henyey-Greenstein forward scattering silver-lining around sun-facing cloud rims
          float sunForward = pow(clamp(dot(-V, L), 0.0, 1.0), 6.0);
          float rim = pow(max(0.0, 1.0 - nDotV), 1.8) * (0.55 + 0.45 * billow);
          col += uRimCol * (sunForward * (0.42 + rim * 0.55) + rim * 0.14);

          float nearFade = smoothstep(14.0, 52.0, vFogDepth);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          float alpha = softSilhouette * (0.72 + billow * 0.28) * uOpacity * nearFade * (1.0 - fogFactor * 0.56);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
        }
      `
    });

    // Sculpted flat-bottomed billowing cumulus lobe geometry (not raw smooth spheres!)
    const puffGeo = new THREE.SphereGeometry(1, 22, 14);
    const pp = puffGeo.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      let x = pp.getX(i);
      let y = pp.getY(i);
      let z = pp.getZ(i);
      // Real cumulus clouds have flat condensation bases & billowing cauliflower domes
      if (y < 0) y *= 0.42;
      const dome = 1.0 + 0.16 * Math.sin(x * 3.4 + z * 2.8) * Math.cos(y * 3.1) + 0.08 * Math.sin(z * 5.2 - x * 4.1);
      pp.setXYZ(i, x * dome, y * dome, z * dome);
    }
    puffGeo.computeVertexNormals();

    for (let i = 0; i < cs.count; i++) {
      const group = new THREE.Group();
      const layer = i < cs.count * 0.35 ? 'low' : i < cs.count * 0.72 ? 'mid' : 'high';
      const angle = rand() * Math.PI * 2;
      const dist = 135 + rand() * 540;
      const y = layer === 'low' ? -54 + rand() * 44 : layer === 'mid' ? 44 + rand() * 110 : 175 + rand() * 95;
      group.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);

      // Build layered realistic cumulus bank: flat wide base + central cauliflower towers + soft flanking wisps
      const puffCount = 9 + Math.floor(rand() * 5);
      const baseScale = layer === 'high' ? 19 + rand() * 18 : 13 + rand() * 14;
      for (let p = 0; p < puffCount; p++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        const t = p / (puffCount - 1) - 0.5; // -0.5 .. +0.5
        const isTower = p < 3;
        const spreadX = isTower ? (rand() - 0.5) * baseScale * 1.15 : t * baseScale * 3.8 + (rand() - 0.5) * baseScale * 0.6;
        const spreadZ = (rand() - 0.5) * baseScale * (isTower ? 0.95 : 1.7);
        const liftY = isTower
          ? baseScale * (0.34 + rand() * 0.42)
          : (0.45 - Math.abs(t)) * baseScale * 0.45 + (rand() - 0.5) * baseScale * 0.14;
        const sMult = isTower ? 0.92 + rand() * 0.45 : 0.62 + (0.5 - Math.abs(t)) * 0.65 + rand() * 0.28;

        puff.position.set(spreadX, liftY, spreadZ);
        puff.rotation.y = rand() * Math.PI * 2;
        puff.scale.set(
          baseScale * sMult * (1.05 + rand() * 0.35),
          baseScale * sMult * (isTower ? 0.78 + rand() * 0.25 : 0.44 + rand() * 0.22),
          baseScale * sMult * (0.95 + rand() * 0.35)
        );
        group.add(puff);
      }
      group.rotation.y = rand() * Math.PI * 2;
      this.root.add(group);
      this.clouds.push({ group, speed: (1.5 + rand() * 2.6) * cs.speedMult });
    }
  }

  _buildWindRibbons(cfg, rand) {
    this.windRibbonUniforms = {
      uTime: { value: 0 },
      uColA: { value: new THREE.Vector3(...cfg.windRingColors.a) },
      uColB: { value: new THREE.Vector3(...cfg.windRingColors.b) }
    };
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.windRibbonUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute float aSeed;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          vUv = uv;
          vSeed = aSeed;
          vec3 p = position;
          p.y += sin(uv.x * 7.5 - uTime * 2.4 + aSeed * 12.0) * 1.9;
          p.z += cos(uv.x * 5.2 - uTime * 1.8 + aSeed * 9.0) * 1.4;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColA;
        uniform vec3 uColB;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          float phase = fract(vUv.x - uTime * 0.22 + vSeed);
          float pulse = smoothstep(0.0, 0.22, phase) * (1.0 - smoothstep(0.28, 0.75, phase));
          float ends = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
          float across = sin(vUv.y * 3.14159);
          vec3 col = mix(uColA, uColB, vUv.x);
          gl_FragColor = vec4(col, pulse * ends * across * 0.22);
        }
      `
    });

    for (let i = 0; i < 12; i++) {
      const geo = new THREE.PlaneGeometry(55 + rand() * 65, 1.35 + rand() * 0.9, 24, 1);
      geo.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(rand()), 1));
      const mesh = new THREE.Mesh(geo, mat);
      const a = rand() * Math.PI * 2;
      const d = 45 + rand() * 340;
      mesh.position.set(Math.cos(a) * d, 12 + rand() * 145, Math.sin(a) * d);
      mesh.rotation.y = rand() * Math.PI * 2;
      mesh.rotation.x = (rand() - 0.5) * 0.35;
      this.root.add(mesh);
    }
  }

  _buildWindRings(cfg) {
    // 6 curated, serene skyway boost rings (keeps the sky spacious and uncluttered)
    const specs = [
      [78, 42, -88, 0.62, 0.08],
      [-94, 46, -64, -0.68, 0.08],
      [-86, 38, 92, 0.88, -0.04],
      [96, 48, 86, -0.82, 0.06],
      [168, 72, -24, 1.48, 0.1],
      [-172, 74, 28, -1.42, 0.1]
    ];

    const wispGeo = new THREE.ConeGeometry(0.6, 2.8, 4);
    const wispMat = new THREE.MeshBasicMaterial({
      color: cfg.windRingColors.wisp,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const rotAngle = cfg.index * 0.72;
    const cosR = Math.cos(rotAngle);
    const sinR = Math.sin(rotAngle);

    specs.forEach(([ox, y, oz, origRotY, pitchX]) => {
      const x = ox * cosR - oz * sinR;
      const z = ox * sinR + oz * cosR;
      const rotY = origRotY - rotAngle;
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.rotation.set(pitchX, rotY, 0, 'YXZ');

      const ringRadius = 14.5;
      const uniforms = {
        uTime: { value: 0 },
        uBoostGlow: { value: 0 },
        uColA: { value: new THREE.Vector3(...cfg.windRingColors.a) },
        uColB: { value: new THREE.Vector3(...cfg.windRingColors.b) }
      };
      const swirlMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uBoostGlow;
          uniform vec3 uColA;
          uniform vec3 uColB;
          varying vec2 vUv;
          void main() {
            float swirl1 = sin(vUv.x * 25.1327 - uTime * 5.2 + vUv.y * 6.2831) * 0.5 + 0.5;
            float swirl2 = sin(vUv.x * 12.566 + uTime * 3.4 - vUv.y * 12.566) * 0.5 + 0.5;
            float band = smoothstep(0.18, 0.9, swirl1 * 0.7 + swirl2 * 0.45);
            vec3 col = mix(uColA, uColB, swirl2) + vec3(0.45) * uBoostGlow;
            gl_FragColor = vec4(col, 0.16 + band * 0.34 + uBoostGlow * 0.4);
          }
        `
      });

      const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, 0.68, 8, 40), swirlMat);
      const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(ringRadius * 0.84, 0.34, 6, 34), swirlMat);
      innerTorus.position.z = 1.6;

      const wisps = new THREE.Group();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const w = new THREE.Mesh(wispGeo, wispMat);
        w.position.set(Math.cos(a) * (ringRadius + 1.4), Math.sin(a) * (ringRadius + 1.4), 0);
        w.rotation.z = a;
        wisps.add(w);
      }

      group.add(outerTorus, innerTorus, wisps);
      this.root.add(group);
      this.windRings.push({
        group,
        wisps,
        uniforms,
        position: new THREE.Vector3(x, y, z),
        radius: ringRadius,
        cooldown: 0
      });
    });
  }

  _buildWeatherParticles(cfg, rand) {
    const isRain = cfg.weatherType === 'ashRain';
    const isEmber = cfg.weatherType === 'embers';
    const isPrism = cfg.weatherType === 'prismSparks';
    const isUndersea = cfg.weatherType === 'underseaBubbles';
    const count = isRain ? 720 : isUndersea ? 620 : 480;
    const box = 260;

    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * box;
      positions[i * 3 + 1] = (rand() - 0.5) * box * 0.7;
      positions[i * 3 + 2] = (rand() - 0.5) * box;
      seeds[i] = rand() * 6.2831;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    this.weatherUniforms = {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Vector3(...cfg.weatherColor) },
      uMode: { value: isRain ? 1 : isEmber ? 2 : isPrism ? 3 : isUndersea ? 4 : 0 }
    };

    const points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: this.weatherUniforms,
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uCenter;
          uniform float uMode;
          attribute float aSeed;
          varying float vAlpha;
          varying float vSeed;
          void main() {
            vSeed = aSeed;
            vec3 offset = position;
            if (uMode > 0.5 && uMode < 1.5) {
              // Bleak falling silver rain & drifting ash!
              offset.y -= uTime * 36.0;
              offset.x += uTime * 11.0;
            } else if (uMode > 1.5 && uMode < 2.5) {
              // Volcanic rising glowing embers!
              offset.y += uTime * 16.0;
              offset.x += sin(uTime * 1.4 + aSeed) * 8.0;
            } else if (uMode > 3.5) {
              // Undersea rising air bubbles & drifting bioluminescent plankton!
              offset.y += uTime * (6.5 + fract(aSeed * 3.7) * 8.0);
              offset.x += sin(uTime * 1.25 + aSeed * 2.0) * 5.2;
              offset.z += cos(uTime * 0.95 + aSeed * 1.7) * 5.2;
            } else {
              // Gentle floating pollen / prism sparks / starlight dust
              offset.x += sin(uTime * 0.4 + aSeed) * 6.5;
              offset.y += cos(uTime * 0.32 + aSeed * 1.4) * 4.5;
            }
            vec3 box = vec3(260.0, 180.0, 260.0);
            vec3 rel = mod(offset - uCenter + box * 0.5, box) - box * 0.5;
            vec3 wp = uCenter + rel;
            float distFade = 1.0 - smoothstep(75.0, 128.0, length(rel));
            vAlpha = distFade * (0.45 + 0.55 * sin(uTime * 2.4 + aSeed * 3.0));
            vec4 mv = modelViewMatrix * vec4(wp, 1.0);
            gl_PointSize = clamp((uMode > 3.5 ? 290.0 : uMode > 0.5 && uMode < 1.5 ? 210.0 : 250.0) / max(10.0, -mv.z), 2.2, 9.0);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uMode;
          varying float vAlpha;
          varying float vSeed;
          void main() {
            vec2 p = gl_PointCoord - vec2(0.5);
            float soft;
            vec3 col = uColor;
            if (uMode > 0.5 && uMode < 1.5) {
              // Slanted raindrop streak
              float streak = length(vec2(p.x * 3.4 - p.y * 0.9, p.y));
              soft = 1.0 - smoothstep(0.1, 0.52, streak);
            } else if (uMode > 3.5) {
              // Crisp translucent rising air-bubble ring + sunlit specular dot OR soft glowing plankton!
              float r = length(p);
              float ring = smoothstep(0.5, 0.36, r) * smoothstep(0.18, 0.34, r);
              float spec = smoothstep(0.15, 0.02, length(p - vec2(-0.14, -0.14)));
              float isPlankton = step(0.58, fract(vSeed * 4.3));
              float dotGlow = 1.0 - smoothstep(0.06, 0.45, r);
              soft = mix(ring * 0.85 + spec * 0.9, dotGlow, isPlankton);
              col = mix(vec3(0.76, 0.98, 1.0), vec3(0.32, 1.0, 0.86), isPlankton);
            } else {
              soft = 1.0 - smoothstep(0.08, 0.5, length(p));
              if (uMode > 2.5) {
                // Multicolor iridescent psychedelic sparks!
                col = 0.55 + 0.45 * cos(vSeed * 3.0 + vec3(0.0, 2.094, 4.188));
              }
            }
            gl_FragColor = vec4(col, soft * vAlpha * 0.68);
          }
        `
      })
    );
    points.frustumCulled = false;
    this.root.add(points);
  }

  _buildThermalColumns(cfg) {
    const isMagma = cfg.mechanics.type === 'magmaThermals';
    this.thermalUniforms = {
      uTime: { value: 0 },
      uColA: { value: new THREE.Vector3(...(isMagma ? [1.0, 0.44, 0.14] : [1.0, 0.94, 0.72])) },
      uColB: { value: new THREE.Vector3(...(isMagma ? [1.0, 0.86, 0.36] : [0.68, 0.96, 0.95])) }
    };

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.thermalUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColA;
        uniform vec3 uColB;
        varying vec2 vUv;
        void main() {
          float spiral1 = sin(vUv.x * 18.8495 - vUv.y * 16.0 - uTime * 3.8) * 0.5 + 0.5;
          float spiral2 = sin(vUv.x * 12.566 + vUv.y * 10.0 - uTime * 2.6) * 0.5 + 0.5;
          float ribbons = smoothstep(0.58, 0.94, spiral1 * 0.65 + spiral2 * 0.45);
          float vFade = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
          vec3 col = mix(uColA, uColB, vUv.y);
          gl_FragColor = vec4(col, ribbons * vFade * 0.19);
        }
      `
    });

    const rotAngle = cfg.index * 0.72;
    const cosR = Math.cos(rotAngle);
    const sinR = Math.sin(rotAngle);
    // 3 spacious thermal updraft columns so the sky stays open and serene
    const spots = [
      [112, -35, 148, 22, 74],
      [-124, -35, 150, 22, -68],
      [16, -35, 158, 24, -158]
    ];

    const colGeo = new THREE.CylinderGeometry(1.0, 0.72, 1.0, 18, 1, true);
    spots.forEach(([ox, yMin, yMax, radius, oz]) => {
      const x = ox * cosR - oz * sinR;
      const z = ox * sinR + oz * cosR;
      const h = yMax - yMin;
      const mesh = new THREE.Mesh(colGeo, mat);
      mesh.position.set(x, yMin + h * 0.5, z);
      mesh.scale.set(radius, h, radius);
      this.root.add(mesh);
      this.thermals.push({ x, z, yMin, yMax, radius, lift: isMagma ? 46 : 34 });
    });
  }

  /* Master-Sculpted Monumental Seated Meditating Buddha Statue placed in every realm's landscape */
  _buildLandscapeBuddha(cfg) {
    const bs = cfg.buddhaStyle;
    if (!bs || !this.islandSpecs || !this.islandSpecs[bs.islandIdx]) return;
    const spec = this.islandSpecs[bs.islandIdx];

    const moundY = cfg.islandShape === 'asteroid' ? spec.r * 0.14 : spec.r * 0.135;
    const basePos = new THREE.Vector3(spec.x, spec.y + moundY - 0.35, spec.z);

    const statue = new THREE.Group();
    statue.position.copy(basePos);
    // Face peacefully toward the open central sky valley
    statue.rotation.y = Math.atan2(-spec.x, -spec.z);
    const statScale = 1.44;
    statue.scale.setScalar(statScale);

    const patinaTex = createBuddhaPatinaTexture();
    const hairTex = createBuddhaHairTexture();
    const auraTex = createBuddhaAuraTexture();

    const colBody = new THREE.Color(bs.body);
    const colRobe = new THREE.Color(bs.robe);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: bs.body,
      map: patinaTex,
      bumpMap: patinaTex,
      bumpScale: 0.05,
      roughness: bs.roughness,
      metalness: bs.metalness
    });
    const sculptedFaceMat = new THREE.MeshStandardMaterial({
      color: bs.body,
      vertexColors: true,
      map: patinaTex,
      bumpMap: patinaTex,
      bumpScale: 0.03,
      roughness: Math.max(0.22, bs.roughness - 0.06),
      metalness: bs.metalness
    });
    const sculptedTorsoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: patinaTex,
      bumpMap: patinaTex,
      bumpScale: 0.07,
      roughness: bs.roughness + 0.04,
      metalness: bs.metalness * 0.88
    });
    const robeMat = new THREE.MeshStandardMaterial({
      color: bs.robe,
      map: patinaTex,
      bumpMap: patinaTex,
      bumpScale: 0.09,
      roughness: Math.min(0.86, bs.roughness + 0.1),
      metalness: bs.metalness * 0.72,
      side: THREE.DoubleSide
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: bs.hair,
      map: hairTex,
      bumpMap: hairTex,
      bumpScale: 0.24,
      roughness: 0.72,
      metalness: bs.metalness * 0.45
    });
    const pedMat = new THREE.MeshStandardMaterial({
      color: bs.pedestal,
      map: patinaTex,
      bumpMap: patinaTex,
      bumpScale: 0.12,
      roughness: 0.76,
      metalness: 0.12
    });
    const petalMat = new THREE.MeshStandardMaterial({
      color: bs.pedestal,
      vertexColors: true,
      map: patinaTex,
      roughness: 0.62,
      metalness: 0.2,
      side: THREE.DoubleSide
    });
    const haloMat = new THREE.MeshStandardMaterial({
      color: bs.halo,
      emissive: bs.emissive,
      emissiveIntensity: 0.94,
      roughness: 0.22,
      metalness: 0.68
    });
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: bs.halo,
      emissiveIntensity: 1.55,
      roughness: 0.1,
      metalness: 0.12
    });
    this.emissivePulses.push({ mat: haloMat, base: 0.92, amp: 0.24, speed: 1.35, phase: cfg.index * 0.9 });
    this.emissivePulses.push({ mat: orbMat, base: 1.5, amp: 0.42, speed: 1.9, phase: 0.4 });

    // Helper: smooth continuously tapered organic spline limb/drapery (zero seam joints!)
    const buildTaperedTube = (pts, rFn, tubularSegs, radialSegs, closed = false, foldAmp = 0) => {
      const curve = new THREE.CatmullRomCurve3(pts, closed);
      const geo = new THREE.TubeGeometry(curve, tubularSegs, 1.0, radialSegs, closed);
      const p = geo.attributes.position;
      const ringSize = radialSegs + 1;
      const center = new THREE.Vector3();
      const off = new THREE.Vector3();
      for (let ti = 0; ti <= tubularSegs; ti++) {
        const t = ti / tubularSegs;
        curve.getPointAt(closed ? (t % 1) : t, center);
        const rad = rFn(t);
        for (let ri = 0; ri < ringSize; ri++) {
          const idx = ti * ringSize + ri;
          const phi = (ri / radialSegs) * Math.PI * 2;
          const fold = foldAmp > 0 ? 1.0 + foldAmp * Math.sin(phi * 5 + t * 14) : 1.0;
          off.set(p.getX(idx) - center.x, p.getY(idx) - center.y, p.getZ(idx) - center.z);
          p.setXYZ(idx, center.x + off.x * rad * fold, center.y + off.y * rad * fold, center.z + off.z * rad * fold);
        }
      }
      geo.computeVertexNormals();
      return geo;
    };

    // Helper: sculpted concave pointed temple lotus petal with raised center midrib & AO gradient
    const buildLotusPetalGeo = (width, length, cupDepth) => {
      const g = new THREE.PlaneGeometry(width, length, 8, 10);
      const p = g.attributes.position;
      const cArr = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const u = clamp((x / (width * 0.5)), -1, 1); // -1..+1 across width
        const v = clamp((y + length * 0.5) / length, 0, 1); // 0 = base, 1 = pointed tip
        // Classic broad lotus silhouette tapering to a delicate recurved acuminate tip
        const widthProfile = Math.sin(Math.pow(v, 0.66) * Math.PI) * (1.0 - 0.18 * smoothstep(0.75, 1.0, v));
        const nx = x * widthProfile;
        const ny = v * length;
        // Concave cupped belly + raised central lotus midrib + gentle outward recurved tip
        const cup = (1.0 - u * u) * Math.sin(v * Math.PI) * cupDepth;
        const midrib = Math.exp(-u * u * 16.0) * 0.1 * Math.sin(v * Math.PI);
        const curlTip = -Math.pow(smoothstep(0.68, 1.0, v), 1.8) * 0.36;
        p.setXYZ(i, nx, ny, cup + midrib + curlTip);

        const ao = 0.72 + v * 0.36 + (1.0 - Math.abs(u)) * 0.08;
        cArr[i * 3] = Math.min(1.16, ao * 1.04);
        cArr[i * 3 + 1] = Math.min(1.14, ao * 1.01);
        cArr[i * 3 + 2] = Math.min(1.08, ao * 0.94);
      }
      g.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
      g.computeVertexNormals();
      return g;
    };

    // 1. TIERED OCTAGONAL SANCTUARY PLINTH & 20-PETAL DOUBLE-LOTUS THRONE (PADMASANA)
    const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(8.1, 8.9, 2.3, 8), pedMat);
    plinthBase.position.y = -0.85;
    plinthBase.receiveShadow = true;
    statue.add(plinthBase);

    const plinthMid = new THREE.Mesh(new THREE.CylinderGeometry(6.7, 7.4, 0.95, 16), pedMat);
    plinthMid.position.y = 0.72;
    plinthMid.receiveShadow = true;
    statue.add(plinthMid);

    const goldMolding = new THREE.Mesh(new THREE.TorusGeometry(6.55, 0.16, 8, 36), haloMat);
    goldMolding.rotation.x = Math.PI * 0.5;
    goldMolding.position.y = 1.24;
    statue.add(goldMolding);

    // 4 serene glowing sanctuary lotus lanterns framing the four diagonal corners of the plinth
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      const lx = Math.cos(a) * 7.25;
      const lz = Math.sin(a) * 7.25;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 2.1, 8), pedMat);
      post.position.set(lx, 1.15, lz);
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), orbMat);
      lamp.position.set(lx, 2.48, lz);
      statue.add(post, lamp);
    }

    // Dedicated container for procedural fallback statue (hidden automatically once authentic museum GLB mounts!)
    const fallbackGroup = new THREE.Group();
    statue.add(fallbackGroup);

    const seatDrum = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.65, 1.35, 28), pedMat);
    seatDrum.position.y = 1.82;
    seatDrum.receiveShadow = true;
    fallbackGroup.add(seatDrum);

    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 5.05, 0.52, 28), robeMat);
    cushion.position.y = 2.58;
    fallbackGroup.add(cushion);

    // Double-ring carved concave lotus petals (20 lower downturned + 18 upper cradling petals)
    const lowerPetalGeo = buildLotusPetalGeo(1.75, 2.15, 0.36);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const pet = new THREE.Mesh(lowerPetalGeo, petalMat);
      pet.position.set(Math.cos(a) * 5.62, 1.82, Math.sin(a) * 5.62);
      pet.rotation.order = 'YXZ';
      pet.rotation.y = -a + Math.PI * 0.5;
      pet.rotation.x = 2.28; // graceful downturned lotus skirt
      fallbackGroup.add(pet);
    }
    const upperPetalGeo = buildLotusPetalGeo(1.68, 2.25, 0.42);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + Math.PI / 18;
      const pet = new THREE.Mesh(upperPetalGeo, i % 3 === 0 ? haloMat : petalMat);
      pet.position.set(Math.cos(a) * 5.15, 1.48, Math.sin(a) * 5.15);
      pet.rotation.order = 'YXZ';
      pet.rotation.y = -a + Math.PI * 0.5;
      pet.rotation.x = 0.44; // cradling upturned lotus crown
      fallbackGroup.add(pet);
    }

    // 2. UNIFIED SCULPTED PADMASANA (FULL LOTUS) BASE & WATERFALL ROBE DRAPERY
    const lapBaseGeo = new THREE.CylinderGeometry(2.9, 4.6, 2.2, 32, 8);
    const lbp = lapBaseGeo.attributes.position;
    for (let i = 0; i < lbp.count; i++) {
      const x = lbp.getX(i), y = lbp.getY(i), z = lbp.getZ(i);
      const t = clamp((y + 1.1) / 2.2, 0, 1);
      const ang = Math.atan2(z, x);
      // Natural broad seated hip & folded drapery pleats
      const broad = 1.0 + 0.14 * Math.pow(Math.cos(ang), 2) * (1 - t * 0.5);
      const pleat = 1.0 + 0.042 * Math.sin(ang * 14 + t * 3.5);
      lbp.setXYZ(i, x * broad * pleat, y, z * 0.86 * pleat);
    }
    lapBaseGeo.computeVertexNormals();
    const lapBase = new THREE.Mesh(lapBaseGeo, robeMat);
    lapBase.position.set(0, 3.65, 0.05);
    lapBase.castShadow = true;
    fallbackGroup.add(lapBase);

    // Smooth continuous Catmull-Rom crossed lotus legs (hips -> broad grounded knees -> tucked ankles)
    [-1, 1].forEach((side) => {
      const legGeo = buildTaperedTube(
        [
          new THREE.Vector3(side * 1.48, 3.95, -0.35),
          new THREE.Vector3(side * 4.05, 3.62, 0.65),
          new THREE.Vector3(side * 4.65, 3.28, 1.85),
          new THREE.Vector3(side * 2.25, 3.22, 3.15),
          new THREE.Vector3(-side * 0.92, 3.45, 2.38)
        ],
        (t) => 1.26 - t * 0.34 + Math.sin(t * Math.PI) * 0.14,
        28, 14, false, 0.032
      );
      const leg = new THREE.Mesh(legGeo, robeMat);
      leg.castShadow = true;
      leg.receiveShadow = true;
      fallbackGroup.add(leg);

      // Sculpted serene upturned foot resting on the opposite thigh (classic Padmasana posture)
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), bodyMat);
      foot.scale.set(1.42, 0.46, 0.88);
      foot.position.set(-side * 1.18, 3.84, 2.24);
      foot.rotation.set(0.28, side * 0.36, -side * 0.18);
      fallbackGroup.add(foot);
    });

    // Iconic carved Gandharan cascading waterfall robe fold draping cleanly over the front lotus rim
    const cascadeGeo = new THREE.PlaneGeometry(4.6, 2.7, 22, 12);
    const csp = cascadeGeo.attributes.position;
    for (let i = 0; i < csp.count; i++) {
      const x = csp.getX(i), y = csp.getY(i);
      const u = x / 2.3; // -1..+1
      const v = clamp((y + 1.35) / 2.7, 0, 1); // 0 = scalloped lower hem, 1 = lap tuck
      const fanW = 1.0 + (1.0 - v) * 0.14;
      const waveFold = Math.cos(u * Math.PI * 3.5) * 0.24 * (1.0 - v * 0.45);
      // Curves smoothly forward from lap (z ~ 3.9) out over the cushion & lotus petals (z ~ 5.95)
      const drapeSweep = (1.0 - v) * 1.42 - Math.pow(v, 1.5) * 0.85;
      const archCurve = Math.cos(u * Math.PI * 0.5) * 0.68;
      const scallopedHem = v < 0.28 ? Math.cos(u * Math.PI * 3.5) * 0.2 * (1 - v / 0.28) : 0;
      csp.setXYZ(i, x * fanW, y + scallopedHem, drapeSweep + archCurve + waveFold);
    }
    cascadeGeo.computeVertexNormals();
    const cascadeMesh = new THREE.Mesh(cascadeGeo, robeMat);
    cascadeMesh.position.set(0, 2.25, 4.18);
    fallbackGroup.add(cascadeMesh);

    // 3. CONTINUOUS SCULPTED TORSO WITH CARVED DIAGONAL GANDHARAN ROBE FOLDS (ZERO FLOATING TORUS!)
    const torsoGeo = new THREE.CylinderGeometry(1, 1, 7.1, 36, 26, false);
    const tp = torsoGeo.attributes.position;
    const tc = new Float32Array(tp.count * 3);
    const tmpC = new THREE.Color();
    for (let i = 0; i < tp.count; i++) {
      const ux = tp.getX(i), uy = tp.getY(i), uz = tp.getZ(i);
      const t = clamp((uy + 3.55) / 7.1, 0, 1); // 0 = seated hips, 1 = neck base
      const ang = Math.atan2(uz, ux);

      // Classical tranquil seated Buddha proportions (graceful waist -> noble broad shoulders -> slender neck)
      let rx, rz;
      if (t < 0.34) {
        const u = t / 0.34;
        rx = lerp(2.75, 2.08, smoothstep(0, 1, u));
        rz = lerp(2.05, 1.66, smoothstep(0, 1, u));
      } else if (t < 0.80) {
        const u = (t - 0.34) / 0.46;
        rx = lerp(2.08, 3.26, smoothstep(0, 1, u));
        rz = 1.66 + Math.sin(u * Math.PI) * 0.42;
      } else {
        const u = (t - 0.80) / 0.20;
        rx = lerp(3.26, 0.94, Math.pow(u, 0.82));
        rz = lerp(1.66, 0.92, Math.pow(u, 0.85));
      }

      // Authentic ekamsam Kasaya robe: drapes Buddha's anatomical LEFT shoulder (+X) down across chest to RIGHT waist (-X)
      const diag = t * 1.05 - ux * 0.42;
      const robeMask = 1.0 - smoothstep(0.68, 0.77, diag);
      const borderRidge = Math.exp(-Math.pow((diag - 0.72) / 0.042, 2)) * 0.15;
      const drapeFolds =
        robeMask * (0.072 * Math.pow(Math.sin(diag * 25.0 + Math.sin(ang * 2) * 0.5) * 0.5 + 0.5, 1.4));
      const chestContour = (1 - robeMask) * smoothstep(0.2, 0.85, uz) * Math.sin(clamp((t - 0.48) / 0.32, 0, 1) * Math.PI) * 0.12;

      const radBoost = 1.0 + (borderRidge + drapeFolds + chestContour) / Math.max(1.0, rx);
      tp.setXYZ(i, ux * rx * radBoost, uy + 7.9, uz * rz * radBoost);

      // Seamless vertex-color transition between bare sculpted right shoulder/chest (-X) & draped robe (+X) + crease AO
      tmpC.copy(colBody).lerp(colRobe, robeMask);
      const foldShade = 0.84 + 0.18 * t - 0.08 * robeMask * (1.0 - Math.sin(diag * 25.0) * 0.5) + borderRidge * 0.55;
      tc[i * 3] = Math.min(1.15, tmpC.r * foldShade);
      tc[i * 3 + 1] = Math.min(1.15, tmpC.g * foldShade);
      tc[i * 3 + 2] = Math.min(1.15, tmpC.b * foldShade);
    }
    torsoGeo.setAttribute('color', new THREE.BufferAttribute(tc, 3));
    torsoGeo.computeVertexNormals();
    const torsoMesh = new THREE.Mesh(torsoGeo, sculptedTorsoMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    fallbackGroup.add(torsoMesh);

    // Sculpted flush Sanghati folded cloth lapel hugging Buddha's draped LEFT shoulder (+X) into the lap
    const lapelGeo = buildTaperedTube(
      [
        new THREE.Vector3(1.88, 9.85, -1.25),
        new THREE.Vector3(1.98, 10.56, 0.04),
        new THREE.Vector3(1.78, 9.25, 1.62),
        new THREE.Vector3(1.32, 7.15, 1.46),
        new THREE.Vector3(1.12, 5.25, 1.74)
      ],
      (t) => 0.36 * (0.76 + 0.24 * Math.sin(t * Math.PI)),
      20, 10, false, 0.04
    );
    const lapel = new THREE.Mesh(lapelGeo, robeMat);
    fallbackGroup.add(lapel);

    // 4. SEAMLESS CONTINUOUS CURVED DRAPED ARMS & SERENE DHYANA MUDRA HANDS
    // Buddha's anatomical left arm (+X) wears the draped Kasaya sleeve; right arm (-X) is smoothly sculpted bare
    [-1, 1].forEach((side) => {
      const isDrapedArm = side > 0;
      const armGeo = buildTaperedTube(
        [
          new THREE.Vector3(side * 2.65, 10.15, -0.15),
          new THREE.Vector3(side * 3.22, 8.25, 0.08),
          new THREE.Vector3(side * 3.12, 6.28, 0.62),
          new THREE.Vector3(side * 2.12, 5.42, 1.72),
          new THREE.Vector3(side * 0.92, 5.22, 2.38)
        ],
        (t) => {
          // Gentle fuller draped sleeve on left arm (+X), tapering gracefully to calm wrists
          const base = lerp(0.96, 0.54, t);
          const sleeve = isDrapedArm ? Math.sin(t * Math.PI) * 0.22 : Math.sin(smoothstep(0.3, 0.9, t) * Math.PI) * 0.12;
          return base + sleeve;
        },
        26, 14, false, isDrapedArm ? 0.045 : 0.022
      );
      const arm = new THREE.Mesh(armGeo, isDrapedArm ? robeMat : bodyMat);
      arm.castShadow = true;
      fallbackGroup.add(arm);
    });

    // Serene overlapping upturned Dhyana Mudra palms, tapered fingers & arched thumbs
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.96, 16, 12), bodyMat);
    handL.scale.set(1.42, 0.34, 0.96);
    handL.position.set(0, 5.04, 2.55);
    fallbackGroup.add(handL);

    const handR = new THREE.Mesh(new THREE.SphereGeometry(0.86, 16, 12), bodyMat);
    handR.scale.set(1.28, 0.3, 0.86);
    handR.position.set(0, 5.28, 2.58);
    fallbackGroup.add(handR);

    // Gently arched meditation thumbs meeting softly above the palms
    const thumbArch = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.14, 8, 16, Math.PI), bodyMat);
    thumbArch.position.set(0, 5.36, 2.26);
    thumbArch.rotation.x = 0.35;
    fallbackGroup.add(thumbArch);

    // Luminous floating meditation orb nestled gently above the Buddha's hands + soft glow sprite
    const orbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 16), orbMat);
    orbMesh.position.set(0, 6.08, 2.58);
    statue.add(orbMesh);

    const orbAura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: auraTex,
        color: bs.halo,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    orbAura.position.copy(orbMesh.position);
    orbAura.scale.set(3.8, 3.8, 1);
    statue.add(orbAura);

    // 5. GRACEFUL THREE-FOLD NECK & TRUE VERTEX-SCULPTED CLASSICAL PEACEFUL BUDDHA FACE
    const neckGeo = new THREE.CylinderGeometry(0.82, 1.06, 1.75, 22, 8);
    const np = neckGeo.attributes.position;
    for (let i = 0; i < np.count; i++) {
      const x = np.getX(i), y = np.getY(i), z = np.getZ(i);
      const t = (y + 0.875) / 1.75;
      // Auspicious classical triple neck folds (trivali) on the front throat
      const fold = 1.0 + 0.032 * Math.sin(t * Math.PI * 6) * smoothstep(0.0, 0.6, z);
      np.setXYZ(i, x * fold, y, z * fold);
    }
    neckGeo.computeVertexNormals();
    const neck = new THREE.Mesh(neckGeo, bodyMat);
    neck.position.set(0, 11.75, -0.04);
    fallbackGroup.add(neck);

    // True high-resolution vertex-sculpted head & serene meditative facial relief (ZERO glued cones/toruses!)
    const headGeo = new THREE.SphereGeometry(1.0, 44, 34);
    const hp = headGeo.attributes.position;
    const hc = new Float32Array(hp.count * 3);
    const headR = 1.68;
    for (let i = 0; i < hp.count; i++) {
      const ux = hp.getX(i), uy = hp.getY(i), uz = hp.getZ(i);
      const absX = Math.abs(ux);
      const front = smoothstep(0.22, 0.72, uz);

      // Noble classical oval cranium tapering smoothly toward a soft rounded chin
      const jawTaper = 1.0 - 0.16 * (1.0 - smoothstep(-0.88, -0.08, uy));
      let sx = ux * jawTaper;
      let sy = uy * 1.24;
      let sz = uz * (1.03 - 0.08 * (1.0 - smoothstep(-0.88, -0.18, uy)));

      let relief = 0;
      let shade = 0.96 + uy * 0.08;

      if (front > 0.001) {
        // Arched calm brow ridge sweeping cleanly above each eye into the nose bridge
        const browArcY = 0.21 - 0.3 * Math.pow(absX - 0.26, 2);
        const brow = Math.exp(-Math.pow((uy - browArcY) / 0.052, 2)) * (1 - smoothstep(0.14, 0.56, absX));
        relief += brow * 0.046;

        // Soft recessed orbital eye hollows
        const socket = Math.exp(-(Math.pow((absX - 0.30) / 0.155, 2) + Math.pow((uy - 0.065) / 0.095, 2)));
        relief -= socket * 0.072;
        shade -= socket * 0.14;

        // Smooth downcast half-closed lotus-petal eyelids + gentle lash crease
        const lidY = 0.072 - 0.18 * Math.pow(absX - 0.30, 2);
        const eyelid = Math.exp(-(Math.pow((absX - 0.30) / 0.115, 2) + Math.pow((uy - lidY) / 0.048, 2)));
        const lidCrease = Math.exp(-(Math.pow((absX - 0.30) / 0.105, 2) + Math.pow((uy - (lidY - 0.042)) / 0.016, 2)));
        relief += eyelid * 0.06 - lidCrease * 0.026;
        shade += eyelid * 0.06 - lidCrease * 0.14;

        // Integrated straight noble nose bridge widening gently to a softly contoured tip & nostrils
        const noseYMask = (1.0 - smoothstep(0.14, 0.24, uy)) * smoothstep(-0.22, -0.10, uy);
        const noseW = 0.072 + (1.0 - smoothstep(-0.15, 0.16, uy)) * 0.052;
        const noseRidge = Math.exp(-Math.pow(ux / noseW, 2)) * noseYMask;
        const noseElev = 0.088 + (1.0 - smoothstep(-0.13, 0.18, uy)) * 0.125;
        const nostril = Math.exp(-(Math.pow((absX - 0.102) / 0.048, 2) + Math.pow((uy + 0.145) / 0.036, 2)));
        const underNoseShadow = Math.exp(-(Math.pow(ux / 0.11, 2) + Math.pow((uy + 0.21) / 0.032, 2)));
        relief += noseRidge * noseElev + nostril * 0.042 - underNoseShadow * 0.02;
        shade += noseRidge * 0.07 - underNoseShadow * 0.14;

        // Full serene cheekbones
        const cheek = Math.exp(-(Math.pow((absX - 0.42) / 0.18, 2) + Math.pow((uy + 0.08) / 0.16, 2)));
        relief += cheek * 0.046;
        shade += cheek * 0.04;

        // Calm full meditative lips with a faint peaceful upward corner smile
        const smileY = -0.335 + 0.28 * ux * ux;
        const lipSpan = 1.0 - smoothstep(0.08, 0.26, absX);
        const upperLip = Math.exp(-Math.pow((uy - (smileY + 0.03)) / 0.024, 2)) * lipSpan;
        const lowerLip = Math.exp(-Math.pow((uy - (smileY - 0.034)) / 0.03, 2)) * lipSpan;
        const lipLine = Math.exp(-Math.pow((uy - smileY) / 0.011, 2)) * lipSpan;
        const chinCleft = Math.exp(-(Math.pow(ux / 0.14, 2) + Math.pow((uy + 0.445) / 0.035, 2)));
        relief += upperLip * 0.052 + lowerLip * 0.062 - lipLine * 0.026 - chinCleft * 0.024;
        shade += (upperLip + lowerLip) * 0.05 - lipLine * 0.15 - chinCleft * 0.09;

        // Soft rounded chin
        const chin = Math.exp(-(Math.pow(ux / 0.24, 2) + Math.pow((uy + 0.56) / 0.16, 2)));
        relief += chin * 0.044;
      }

      // Subtle under-jaw shading for sculptural depth
      shade -= (1.0 - smoothstep(-0.95, -0.55, uy)) * 0.16;
      sz += relief * front;
      hp.setXYZ(i, sx * headR, sy * headR, sz * headR);

      const cl = clamp(shade, 0.66, 1.12);
      hc[i * 3] = cl;
      hc[i * 3 + 1] = cl * 0.99;
      hc[i * 3 + 2] = cl * 0.97;
    }
    headGeo.setAttribute('color', new THREE.BufferAttribute(hc, 3));
    headGeo.computeVertexNormals();
    const headMesh = new THREE.Mesh(headGeo, sculptedFaceMat);
    headMesh.position.set(0, 13.55, 0.04);
    headMesh.castShadow = true;
    fallbackGroup.add(headMesh);

    // Delicate recessed golden Urna jewel between the brows
    const urna = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), haloMat);
    urna.position.set(0, 14.08, 1.72);
    fallbackGroup.add(urna);

    // Sculpted classical curved ears with gracefully tapered elongated earlobes
    [-1, 1].forEach((side) => {
      const earGeo = buildTaperedTube(
        [
          new THREE.Vector3(side * 1.54, 14.05, -0.08),
          new THREE.Vector3(side * 1.82, 13.62, -0.18),
          new THREE.Vector3(side * 1.86, 12.88, -0.12),
          new THREE.Vector3(side * 1.74, 12.16, -0.02),
          new THREE.Vector3(side * 1.56, 12.02, 0.04)
        ],
        (t) => 0.18 + 0.12 * Math.sin(t * Math.PI) + (t > 0.72 ? 0.06 : 0),
        16, 10, false, 0
      );
      const ear = new THREE.Mesh(earGeo, bodyMat);
      fallbackGroup.add(ear);
    });

    // Ellipsoid-conformal classical hairline cap with snail-shell spiral curls + Ushnisha + gilded Ketumala finial
    // Remaps a unit hemisphere so the front forehead hairline stays cleanly above the Urna (y ~ 14.50)
    // while dipping around the temples and hugging down to the nape behind the head
    const hairGeo = new THREE.SphereGeometry(1.0, 36, 22, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const hrp = hairGeo.attributes.position;
    for (let i = 0; i < hrp.count; i++) {
      const ox = hrp.getX(i), oy = hrp.getY(i), oz = hrp.getZ(i);
      const rXZ = Math.hypot(ox, oz);
      const thetaRaw = Math.acos(clamp(oy, -1, 1)); // 0 (crown) .. PI/2 (hairline rim)
      const rimT = thetaRaw / (Math.PI * 0.5); // 0..1
      const azX = rXZ > 1e-4 ? ox / rXZ : 0;
      const azZ = rXZ > 1e-4 ? oz / rXZ : 1; // +1 = front forehead, 0 = sides, -1 = back nape

      // Target rim elevation uy_rim: +0.46 at front brow, +0.16 at temples, -0.34 at back nape
      const frontSide = smoothstep(-0.15, 1.0, azZ);
      const backSide = smoothstep(-0.15, 1.0, -azZ);
      // Slight gentle classical peak curve across temples
      const uyRim = 0.16 + frontSide * 0.30 - backSide * 0.50;
      const thetaMax = Math.acos(clamp(uyRim, -0.95, 0.95));
      const theta = rimT * thetaMax;

      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const nx = sinT * azX;
      const ny = cosT;
      const nz = sinT * azZ;

      const ang = Math.atan2(nz, nx);
      // Sculpted spiral curl relief that softly tapers flush into the skull right at the hairline rim
      const curlBump = 1.0 + 0.022 * Math.sin(ang * 18) * Math.cos(theta * 14) * (1.0 - smoothstep(0.86, 1.0, rimT));
      const rimTuck = 1.0 - 0.032 * smoothstep(0.85, 1.0, rimT);
      const hRx = headR * 1.055 * curlBump * rimTuck;
      const hRy = headR * 1.24 * 1.045 * curlBump * rimTuck;
      const hRz = headR * 1.03 * 1.052 * curlBump * rimTuck;

      hrp.setXYZ(i, nx * hRx, ny * hRy, nz * hRz);
    }
    hairGeo.computeVertexNormals();
    const hairCap = new THREE.Mesh(hairGeo, hairMat);
    hairCap.position.set(0, 13.55, 0.04); // exact same center as headMesh for zero forehead clipping
    fallbackGroup.add(hairCap);

    const ushnisha = new THREE.Mesh(new THREE.SphereGeometry(0.86, 22, 16), hairMat);
    ushnisha.scale.set(1.04, 0.84, 1.02);
    ushnisha.position.set(0, 15.72, -0.04);
    fallbackGroup.add(ushnisha);

    // Gilded Ketumala sacred lotus-bud / flame finial crowning the Ushnisha
    const ketuPts = [
      new THREE.Vector2(0.02, 0.0),
      new THREE.Vector2(0.32, 0.14),
      new THREE.Vector2(0.36, 0.42),
      new THREE.Vector2(0.24, 0.82),
      new THREE.Vector2(0.1,  1.22),
      new THREE.Vector2(0.015, 1.48)
    ];
    const ketumala = new THREE.Mesh(new THREE.LatheGeometry(ketuPts, 16), haloMat);
    ketumala.position.set(0, 16.38, -0.04);
    fallbackGroup.add(ketumala);

    // 6. MAJESTIC POINTED SACRED MANDORLA (BODY AUREOLE), FILIGREE HEAD HALO & GOLDEN RADIANCE
    const haloGroup = new THREE.Group();
    haloGroup.position.set(0, 13.85, -2.08);

    const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(3.65, 0.2, 10, 48), haloMat);
    const midHalo = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.09, 8, 40), haloMat);
    const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.07, 8, 34), haloMat);
    haloGroup.add(outerHalo, midHalo, innerHalo);

    // 16 delicate filigree lotus-petal spokes radiating across the head halo
    for (let r = 0; r < 16; r++) {
      const a = (r / 16) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.075, 1.48, 6), haloMat);
      ray.position.set(Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0);
      ray.rotation.z = a - Math.PI * 0.5;
      haloGroup.add(ray);

      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), haloMat);
      bead.position.set(Math.cos(a) * 3.88, Math.sin(a) * 3.88, 0);
      bead.rotation.z = a;
      haloGroup.add(bead);
    }
    statue.add(haloGroup);

    // Pointed sacred body Mandorla arch framing the entire seated monument
    const mandorlaPts = [
      new THREE.Vector3(0, 2.8, -2.55),
      new THREE.Vector3(4.2, 4.4, -2.55),
      new THREE.Vector3(5.35, 8.6, -2.55),
      new THREE.Vector3(4.55, 13.8, -2.55),
      new THREE.Vector3(2.35, 17.6, -2.55),
      new THREE.Vector3(0, 19.8, -2.55),
      new THREE.Vector3(-2.35, 17.6, -2.55),
      new THREE.Vector3(-4.55, 13.8, -2.55),
      new THREE.Vector3(-5.35, 8.6, -2.55),
      new THREE.Vector3(-4.2, 4.4, -2.55)
    ];
    const mandorlaOuter = new THREE.Mesh(
      buildTaperedTube(mandorlaPts, () => 0.24, 64, 10, true, 0),
      haloMat
    );
    const mandorlaInner = new THREE.Mesh(
      buildTaperedTube(
        mandorlaPts.map((v) => new THREE.Vector3(v.x * 0.89, 2.8 + (v.y - 2.8) * 0.91, -2.48)),
        () => 0.1,
        56, 8, true, 0
      ),
      haloMat
    );
    const mandorlaGroup = new THREE.Group();
    mandorlaGroup.add(mandorlaOuter, mandorlaInner);
    statue.add(mandorlaGroup);

    // Soft glowing volumetric golden aura behind the Buddha's head & mandorla
    const headAura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: auraTex,
        color: bs.halo,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    headAura.position.set(0, 13.6, -2.75);
    headAura.scale.set(16.5, 16.5, 1);
    statue.add(headAura);

    this.root.add(statue);

    // Smooth protective collider around the monument so the bird glides cleanly around it
    this.islandColliders.push({
      x: basePos.x,
      y: basePos.y + 9.2 * statScale,
      z: basePos.z,
      rx: 9.2 * statScale,
      ry: 12.4 * statScale,
      rz: 9.2 * statScale
    });

    const landmark = {
      group: statue,
      haloGroup,
      orbMesh,
      orbAura,
      orbBaseY: 6.08,
      pos: new THREE.Vector3(basePos.x, basePos.y + 11.2 * statScale, basePos.z),
      blessRadius: 44,
      blessed: false
    };
    this.buddhaLandmark = landmark;

    // Mount authentic Ming Dynasty 3D Museum Photogrammetry Scan (47k-vertex CC0 seated Amoghasiddhi Buddha!)
    const activeRoot = this.root;
    loadMuseumBuddhaScan((scan) => {
      if (!this.root || this.root !== activeRoot) return;

      // Per-realm museum-grade sculptural finishes preserving all 47,087 scanned vertices & real PBR relief
      const finishMap = {
        'sunlit-sanctuary': {
          useColor: true,
          color: 0xfff5e4,
          emissive: 0x6b4518,
          emissiveIntensity: 0.28,
          roughness: 0.54,
          metalness: 0.24,
          bumpScale: 0.04
        },
        'prism-dreamscape': {
          useColor: true,
          color: 0xebd8ff,
          emissive: 0x66389c,
          emissiveIntensity: 0.34,
          roughness: 0.44,
          metalness: 0.28,
          bumpScale: 0.04
        },
        'ashen-bastion': {
          useColor: false,
          color: 0x8f9aa6,
          emissive: 0x263a4c,
          emissiveIntensity: 0.24,
          roughness: 0.84,
          metalness: 0.12,
          bumpScale: 0.085
        },
        'saturnine-drift': {
          useColor: false,
          color: 0xaad8f5,
          emissive: 0x1d5d85,
          emissiveIntensity: 0.32,
          roughness: 0.42,
          metalness: 0.36,
          bumpScale: 0.05
        },
        'crimson-caldera': {
          useColor: true,
          color: 0xffd4aa,
          emissive: 0x94300e,
          emissiveIntensity: 0.36,
          roughness: 0.48,
          metalness: 0.32,
          bumpScale: 0.05
        },
        'astral-infinite': {
          useColor: false,
          color: 0xfff8ea,
          emissive: 0xa38540,
          emissiveIntensity: 0.32,
          roughness: 0.38,
          metalness: 0.22,
          bumpScale: 0.035
        }
      };
      const fin = finishMap[cfg.id] || finishMap['sunlit-sanctuary'];
      const mapTex = fin.useColor ? scan.colorTex : scan.stoneTex;

      const scanMat = new THREE.MeshStandardMaterial({
        color: fin.color,
        map: mapTex,
        emissive: fin.emissive,
        emissiveMap: mapTex,
        emissiveIntensity: fin.emissiveIntensity,
        roughness: fin.roughness,
        metalness: fin.metalness,
        roughnessMap: scan.mrTex || null,
        bumpMap: scan.stoneTex || null,
        bumpScale: fin.bumpScale,
        side: THREE.DoubleSide
      });

      const museumMesh = new THREE.Mesh(scan.geom, scanMat);
      museumMesh.position.set(0, 1.18, 0.25);
      museumMesh.castShadow = true;
      museumMesh.receiveShadow = true;
      statue.add(museumMesh);

      // Hide fallback procedural body and align halo, Mandorla & meditation orb cleanly to the museum statue!
      fallbackGroup.visible = false;
      haloGroup.position.set(0, 14.35, -3.15);
      mandorlaGroup.position.z = -1.05;
      headAura.position.set(0, 14.2, -3.75);
      landmark.orbBaseY = 8.15;
      orbMesh.position.set(0, 8.15, 3.35);
      orbAura.position.set(0, 8.15, 3.35);
    });
  }

  /* Painterly Floating Hot Air Balloons (Sunlit Sanctuary) — bouncy elastic flight obstacles! */
  _buildHotAirBalloons(cfg, rand) {
    const palettes = [
      { a: '#f29b38', b: '#c93b2b', c: '#fff3d8', d: '#2c5873' }, // Saffron & Vermilion
      { a: '#26a69a', b: '#f5c249', c: '#fff7e0', d: '#1e4d5e' }, // Turquoise & Marigold
      { a: '#e65f72', b: '#fff2d8', c: '#f2ab4c', d: '#783862' }, // Coral Rose & Cream
      { a: '#3262ad', b: '#f5c84c', c: '#f9ebd2', d: '#c94c38' }, // Royal Cobalt & Gold
      { a: '#308f6a', b: '#d9643c', c: '#fff2d6', d: '#f2ba49' }  // Emerald & Terracotta
    ];

    // Sculpted classic teardrop envelope profile (LatheGeometry bottom throat -> full belly -> crown)
    const lathePts = [];
    const profile = [
      [1.65, 0.0],  [1.82, 0.9],  [2.28, 2.0],  [3.05, 3.4],
      [4.05, 4.9],  [5.18, 6.5],  [6.18, 8.2],  [6.92, 9.8],
      [7.32, 11.3], [7.38, 12.7], [7.06, 14.1], [6.36, 15.3],
      [5.28, 16.4], [3.9,  17.25],[2.35, 17.85],[0.95, 18.18],
      [0.02, 18.28]
    ];
    profile.forEach(([r, y]) => lathePts.push(new THREE.Vector2(r, y)));

    const envGeo = new THREE.LatheGeometry(lathePts, 32);
    const ep = envGeo.attributes.position;
    const ec = new Float32Array(ep.count * 3);
    for (let i = 0; i < ep.count; i++) {
      const x = ep.getX(i), y = ep.getY(i), z = ep.getZ(i);
      const frac = clamp(y / 18.28, 0, 1);
      const ang = Math.atan2(z, x);
      // 16 authentic inflated ripstop fabric gores bulging gently between load tapes
      const goreEnv = smoothstep(0.04, 0.22, frac) * (1 - smoothstep(0.86, 0.99, frac));
      const puff = 1.0 + 0.046 * Math.abs(Math.sin(ang * 8)) * goreEnv;
      ep.setXYZ(i, x * puff, y, z * puff);

      // Warm internal burner glow illuminating the lower throat -> crisp sunlit upper fabric
      const warmThroat = 1.0 - smoothstep(0.0, 0.34, frac);
      ec[i * 3] = 0.98 + warmThroat * 0.2;
      ec[i * 3 + 1] = 0.96 + warmThroat * 0.08;
      ec[i * 3 + 2] = 0.95 - warmThroat * 0.16;
    }
    envGeo.setAttribute('color', new THREE.BufferAttribute(ec, 3));
    envGeo.computeVertexNormals();

    const wickerTex = createWickerTexture();
    const basketMat = new THREE.MeshStandardMaterial({
      color: 0xd9a86c,
      map: wickerTex,
      bumpMap: wickerTex,
      bumpScale: 0.14,
      roughness: 0.9,
      metalness: 0.02
    });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4e2d1a, roughness: 0.68, metalness: 0.08 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.85, metalness: 0.15 });
    const envMats = palettes.map((pal) => {
      const tex = createBalloonFabricTexture(pal);
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: tex,
        bumpMap: tex,
        bumpScale: 0.06,
        emissive: 0x52280a,
        emissiveIntensity: 0.14,
        roughness: 0.62,
        metalness: 0.04,
        side: THREE.DoubleSide
      });
    });

    const throatGeo = new THREE.TorusGeometry(1.66, 0.15, 8, 22);
    const cableGeo = new THREE.CylinderGeometry(0.045, 0.045, 4.05, 5);
    const basketGeo = new THREE.BoxGeometry(2.65, 2.35, 2.65);
    const rimGeo = new THREE.BoxGeometry(2.88, 0.34, 2.88);
    const bagGeo = new THREE.SphereGeometry(0.28, 8, 6);
    const flameGeo = new THREE.ConeGeometry(0.46, 1.55, 8);

    // Curated scenic floating hot air balloon coordinates across the golden sky valley
    const spots = [
      { x: 64,   y: 52,  z: 48,   s: 1.18 },
      { x: -72,  y: 66,  z: 56,   s: 1.06 },
      { x: 96,   y: 78,  z: -115, s: 1.24 },
      { x: -108, y: 88,  z: -135, s: 1.12 },
      { x: 162,  y: 58,  z: 74,   s: 1.04 },
      { x: -165, y: 48,  z: 36,   s: 1.2  },
      { x: 24,   y: 94,  z: 138,  s: 1.14 },
      { x: -38,  y: 44,  z: -104, s: 1.0  },
      { x: 205,  y: 102, z: -55,  s: 1.26 },
      { x: -210, y: 104, z: -64,  s: 1.16 },
      { x: 118,  y: 116, z: 164,  s: 1.08 }
    ];

    spots.forEach((sp, i) => {
      let bx = sp.x, by = sp.y, bz = sp.z;
      // Guarantee clean sky clearance from islands & landscape Buddha
      if (!this.isClearOfIslands(bx, by + 8 * sp.s, bz, 16)) {
        by += 28;
      }

      const bGroup = new THREE.Group();
      bGroup.position.set(bx, by, bz);
      bGroup.scale.setScalar(sp.s);

      const envMesh = new THREE.Mesh(envGeo, envMats[i % envMats.length]);
      envMesh.castShadow = true;
      envMesh.receiveShadow = true;
      bGroup.add(envMesh);

      const throat = new THREE.Mesh(throatGeo, leatherMat);
      throat.rotation.x = Math.PI * 0.5;
      bGroup.add(throat);

      // Living flickering propane burner flame inside the open throat
      const flameMat = new THREE.MeshBasicMaterial({
        color: 0xffb84d,
        transparent: true,
        opacity: 0.92
      });
      const flameMesh = new THREE.Mesh(flameGeo, flameMat);
      flameMesh.position.set(0, -0.35, 0);
      bGroup.add(flameMesh);

      // 4 suspension cables linking throat down to wicker gondola basket
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      corners.forEach(([sx, sz]) => {
        const cable = new THREE.Mesh(cableGeo, ropeMat);
        cable.position.set(sx * 1.18, -2.02, sz * 1.18);
        cable.rotation.z = sx * -0.05;
        cable.rotation.x = sz * 0.05;
        bGroup.add(cable);

        const bag = new THREE.Mesh(bagGeo, leatherMat);
        bag.scale.set(0.85, 1.3, 0.85);
        bag.position.set(sx * 1.48, -4.3, sz * 1.48);
        bGroup.add(bag);
      });

      const basket = new THREE.Mesh(basketGeo, basketMat);
      basket.position.set(0, -5.05, 0);
      basket.castShadow = true;
      bGroup.add(basket);

      const bolster = new THREE.Mesh(rimGeo, leatherMat);
      bolster.position.set(0, -3.85, 0);
      bGroup.add(bolster);

      this.root.add(bGroup);
      this.balloons.push({
        group: bGroup,
        envMesh,
        flameMesh,
        basePos: new THREE.Vector3(bx, by, bz),
        scale: sp.s,
        envOffsetY: 10.7 * sp.s,
        envRadius: 7.55 * sp.s,
        basketOffsetY: -4.8 * sp.s,
        basketRadius: 2.55 * sp.s,
        phase: rand() * Math.PI * 2,
        bobAmp: 3.4 + rand() * 3.2,
        bobSpeed: 0.34 + rand() * 0.18,
        driftRadius: 5 + rand() * 7,
        driftSpeed: 0.12 + rand() * 0.1,
        spinSpeed: (rand() - 0.5) * 0.14,
        wobble: 0,
        wobblePhase: 0,
        cooldown: 0
      });
    });
  }

  /* ==========================================================================
     REALM II PRISM DREAMSCAPE WONDERS: GIANT SCULPTED FLOATING FLOWERS
     ========================================================================== */

  _buildGiantFlowers(cfg, rand) {
    // 1. Procedural Velvety Botanical Petal Texture (v=0 base at canvas bottom -> v=1 luminous tip at top)
    const makePetalTex = (pal) => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      // Rich vertical botanical gradient: deep nectar throat -> vibrant body -> sunlit luminous edge
      const grad = ctx.createLinearGradient(0, size, 0, 0);
      grad.addColorStop(0.0, pal.base);
      grad.addColorStop(0.28, pal.mid);
      grad.addColorStop(0.72, pal.upper);
      grad.addColorStop(1.0, pal.tip);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Soft glowing central nectar flush rising from the throat
      const glow = ctx.createRadialGradient(size * 0.5, size * 0.94, 4, size * 0.5, size * 0.72, size * 0.56);
      glow.addColorStop(0.0, pal.throatGlow);
      glow.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
      glow.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);

      // Delicate radiating botanical petal veins fanning gracefully from the base claw
      ctx.lineCap = 'round';
      for (let v = -8; v <= 8; v++) {
        const frac = v / 8;
        ctx.beginPath();
        ctx.moveTo(size * (0.5 + frac * 0.06), size);
        ctx.quadraticCurveTo(
          size * (0.5 + frac * 0.36),
          size * 0.54,
          size * (0.5 + frac * 0.48),
          size * (0.04 + Math.abs(frac) * 0.14)
        );
        ctx.strokeStyle = v === 0 ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.17)';
        ctx.lineWidth = v === 0 ? 3.2 : 1.35;
        ctx.stroke();
      }

      // Subtle dark velvety micro-striations between veins for sculptural depth
      for (let v = -6; v <= 6; v++) {
        const frac = (v + 0.5) / 7;
        ctx.beginPath();
        ctx.moveTo(size * (0.5 + frac * 0.08), size);
        ctx.quadraticCurveTo(
          size * (0.5 + frac * 0.32),
          size * 0.62,
          size * (0.5 + frac * 0.44),
          size * 0.16
        );
        ctx.strokeStyle = 'rgba(28, 6, 42, 0.11)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Iridescent dewdrop / stardust shimmer near the sunlit petal crown
      for (let i = 0; i < 48; i++) {
        const sx = size * (0.14 + rand() * 0.72);
        const sy = size * (0.08 + rand() * 0.56);
        const sr = 0.8 + rand() * 1.9;
        ctx.fillStyle = `rgba(255, 252, 236, ${(0.18 + rand() * 0.32).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // 2. Procedural Bioluminescent Emerald-Teal Leaf & Sepal Texture
    const makeLeafTex = () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      const grad = ctx.createLinearGradient(0, size, 0, 0);
      grad.addColorStop(0.0, '#0a3d42');
      grad.addColorStop(0.45, '#17877c');
      grad.addColorStop(0.85, '#34d4b6');
      grad.addColorStop(1.0, '#96ffea');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Luminous central midrib + pinnate side veins
      ctx.strokeStyle = 'rgba(182, 255, 240, 0.52)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size);
      ctx.lineTo(size * 0.5, size * 0.05);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(150, 255, 236, 0.28)';
      ctx.lineWidth = 1.8;
      for (let k = 1; k <= 9; k++) {
        const y0 = size * (1 - k * 0.095);
        const y1 = Math.max(8, y0 - size * 0.14);
        const spread = size * (0.14 + Math.sin((k / 10) * Math.PI) * 0.34);
        [-1, 1].forEach((side) => {
          ctx.beginPath();
          ctx.moveTo(size * 0.5, y0);
          ctx.quadraticCurveTo(size * 0.5 + side * spread * 0.55, y0 - size * 0.04, size * 0.5 + side * spread, y1);
          ctx.stroke();
        });
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // 3. Custom Parametric 3D Sculpted Cupped Botanical Petal / Leaf BufferGeometry
    //    Starts at (0,0,0) receptacle attachment, extends along +Z with smooth upward cupping, arch & organic ruffles
    const buildPetalGeo = ({
      length = 8.5,
      maxWidth = 3.4,
      baseWidth = 0.42,
      cupDepth = 0.95,
      archLift = 1.45,
      tipCurl = 0.65,
      ruffleAmp = 0.22,
      ruffleFreq = 3.5,
      tipSharpness = 0.72,
      uSegs = 12,
      vSegs = 16
    }) => {
      const stride = uSegs + 1;
      const vertCount = (uSegs + 1) * (vSegs + 1);
      const pos = new Float32Array(vertCount * 3);
      const uv = new Float32Array(vertCount * 2);
      const col = new Float32Array(vertCount * 3);
      const idx = [];

      for (let j = 0; j <= vSegs; j++) {
        const t = j / vSegs; // 0 = base claw, 1 = petal tip
        // Organic botanical blade contour: slender claw -> broad belly -> graceful acuminate tip
        const belly = Math.pow(Math.sin(Math.pow(t, 0.76) * Math.PI), tipSharpness);
        const halfW = (baseWidth * (1 - t) * (1 - t) + maxWidth * belly) * 0.5;

        // Longitudinal arch rising smoothly then curling gracefully near the tip
        const zMain = t * length;
        const yArch = archLift * Math.sin(t * Math.PI * 0.82) - tipCurl * Math.pow(Math.max(0, t - 0.52) / 0.48, 2.05);
        // Subtle inward pull when tip curls strongly downward (recurved lily petals!)
        const zPull = Math.max(0, tipCurl) * 0.22 * Math.pow(Math.max(0, t - 0.65) / 0.35, 2.0);

        for (let i = 0; i <= uSegs; i++) {
          const u = i / uSegs;
          const s = u * 2 - 1; // -1..+1 across width
          const absS = Math.abs(s);

          const x = s * halfW;
          // Boat-like concave transverse cupping + subtle central midrib groove
          const yCup = cupDepth * Math.pow(absS, 1.55) * Math.sin(t * Math.PI);
          const midrib = -0.075 * maxWidth * Math.exp(-s * s * 20.0) * (1 - t * 0.55);
          // Delicate botanical margin wave
          const ruffle =
            ruffleAmp *
            Math.pow(absS, 1.75) *
            smoothstep(0.2, 0.94, t) *
            Math.sin(t * Math.PI * ruffleFreq + s * 1.9);

          const vi = j * stride + i;
          pos[vi * 3] = x;
          pos[vi * 3 + 1] = yArch + yCup + midrib + ruffle;
          pos[vi * 3 + 2] = zMain - zPull;

          uv[vi * 2] = u;
          uv[vi * 2 + 1] = t;

          // Rich botanical shading: cool occluded throat -> vibrant sunlit belly -> translucent glowing margin/tip
          const throatAO = 0.68 + 0.34 * smoothstep(0.0, 0.28, t);
          const marginGlow = 1.0 + 0.14 * Math.pow(absS, 2.0) * smoothstep(0.18, 0.85, t) + 0.1 * smoothstep(0.62, 1.0, t);
          const shade = throatAO * marginGlow;
          col[vi * 3] = Math.min(1.22, shade);
          col[vi * 3 + 1] = Math.min(1.2, shade * 0.99);
          col[vi * 3 + 2] = Math.min(1.22, shade * 1.01);
        }
      }

      for (let j = 0; j < vSegs; j++) {
        for (let i = 0; i < uSegs; i++) {
          const a = j * stride + i;
          const b = a + 1;
          const c = (j + 1) * stride + i;
          const d = c + 1;
          // Right-handed +Y upward-facing normals on the lush cupped upper face
          idx.push(a, c, b, b, c, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };

    // 4. Five Luminous Prism-Dreamscape Blossom Palettes (high contrast against violet-magenta aurora skies!)
    const palettes = [
      {
        // Vivid Coral-Crimson Sunset Lotus -> Warm Rose-Gold Tips
        base: '#8c0a46',
        mid: '#ff2e7a',
        upper: '#ff6e85',
        tip: '#ffde78',
        throatGlow: 'rgba(255, 224, 96, 0.78)',
        emissive: 0x94164c,
        heart: 0xffd54a,
        anther: 0xfff5a8,
        aura: 0xffb86e
      },
      {
        // Sunlit Marigold-Gold & Cream Blush
        base: '#bf3e10',
        mid: '#ffaa2b',
        upper: '#ffe46b',
        tip: '#fffdf0',
        throatGlow: 'rgba(255, 132, 206, 0.56)',
        emissive: 0x6b3208,
        heart: 0xff62b8,
        anther: 0xfff8c4,
        aura: 0xffe478
      },
      {
        // Electric Aquamarine-Pearl & Soft Lavender
        base: '#0e6985',
        mid: '#30ebd8',
        upper: '#9efcf4',
        tip: '#f6e6ff',
        throatGlow: 'rgba(255, 232, 118, 0.68)',
        emissive: 0x105868,
        heart: 0xffde54,
        anther: 0xfff4ad,
        aura: 0x68fff0
      },
      {
        // Velvet Sakura-Magenta & Pure Pearl Glow
        base: '#6c1078',
        mid: '#f054df',
        upper: '#ffa8f2',
        tip: '#fff8ff',
        throatGlow: 'rgba(92, 255, 238, 0.58)',
        emissive: 0x581466,
        heart: 0x52ffea,
        anther: 0xfff29c,
        aura: 0xff9ef6
      },
      {
        // Dreamy Royal Iris-Violet & Warm Apricot Gold
        base: '#3b1c8c',
        mid: '#8f62ff',
        upper: '#ff8cc8',
        tip: '#ffdf9e',
        throatGlow: 'rgba(255, 214, 94, 0.66)',
        emissive: 0x3b1875,
        heart: 0xffd94d,
        anther: 0xb8fff6,
        aura: 0xffc49c
      }
    ];

    const petalMats = palettes.map((pal) => {
      const tex = makePetalTex(pal);
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: tex,
        bumpMap: tex,
        bumpScale: 0.08,
        emissive: pal.emissive,
        emissiveIntensity: 0.42,
        roughness: 0.42,
        metalness: 0.05,
        side: THREE.DoubleSide
      });
    });

    const leafTex = makeLeafTex();
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: leafTex,
      bumpMap: leafTex,
      bumpScale: 0.1,
      emissive: 0x0e4f4c,
      emissiveIntensity: 0.3,
      roughness: 0.48,
      metalness: 0.04,
      side: THREE.DoubleSide
    });

    const tendrilMat = new THREE.MeshStandardMaterial({
      color: 0x45f5dc,
      emissive: 0x1e8f88,
      emissiveIntensity: 0.55,
      roughness: 0.36,
      metalness: 0.08
    });

    const filamentMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c8,
      emissive: 0xd99b26,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.06
    });

    const auraTex = createBuddhaAuraTexture();

    // 5. Shared Sculpted Botanical Geometries per Archetype (built once, reused cleanly across all flowers!)
    const lotusOuterGeo = buildPetalGeo({
      length: 9.8, maxWidth: 4.5, baseWidth: 0.85, cupDepth: 1.05,
      archLift: 1.45, tipCurl: 0.95, ruffleAmp: 0.24, ruffleFreq: 3.0, tipSharpness: 0.68
    });
    const lotusMidGeo = buildPetalGeo({
      length: 8.1, maxWidth: 3.85, baseWidth: 0.72, cupDepth: 1.15,
      archLift: 1.85, tipCurl: 0.38, ruffleAmp: 0.16, ruffleFreq: 2.5, tipSharpness: 0.64
    });
    const lotusInnerGeo = buildPetalGeo({
      length: 5.9, maxWidth: 2.85, baseWidth: 0.55, cupDepth: 1.05,
      archLift: 1.95, tipCurl: 0.08, ruffleAmp: 0.08, ruffleFreq: 2.0, tipSharpness: 0.58
    });

    const lilyOuterGeo = buildPetalGeo({
      length: 11.4, maxWidth: 4.3, baseWidth: 0.68, cupDepth: 0.72,
      archLift: 1.9, tipCurl: 2.35, ruffleAmp: 0.42, ruffleFreq: 4.5, tipSharpness: 0.82
    });
    const lilyInnerGeo = buildPetalGeo({
      length: 10.2, maxWidth: 4.85, baseWidth: 0.78, cupDepth: 0.88,
      archLift: 2.25, tipCurl: 1.85, ruffleAmp: 0.54, ruffleFreq: 5.0, tipSharpness: 0.74
    });

    const dahliaOuterGeo = buildPetalGeo({
      length: 8.6, maxWidth: 2.65, baseWidth: 0.52, cupDepth: 0.78,
      archLift: 1.15, tipCurl: 0.55, ruffleAmp: 0.14, ruffleFreq: 3.0, tipSharpness: 0.55, uSegs: 10, vSegs: 12
    });
    const dahliaMidGeo = buildPetalGeo({
      length: 6.9, maxWidth: 2.35, baseWidth: 0.46, cupDepth: 0.84,
      archLift: 1.42, tipCurl: 0.25, ruffleAmp: 0.1, ruffleFreq: 2.5, tipSharpness: 0.52, uSegs: 10, vSegs: 12
    });
    const dahliaInnerGeo = buildPetalGeo({
      length: 4.8, maxWidth: 1.78, baseWidth: 0.36, cupDepth: 0.72,
      archLift: 1.38, tipCurl: 0.04, ruffleAmp: 0.06, ruffleFreq: 2.0, tipSharpness: 0.48, uSegs: 8, vSegs: 10
    });

    const sepalGeo = buildPetalGeo({
      length: 6.4, maxWidth: 2.45, baseWidth: 0.9, cupDepth: 0.42,
      archLift: -0.35, tipCurl: 1.15, ruffleAmp: 0.12, ruffleFreq: 2.5, tipSharpness: 0.92, uSegs: 8, vSegs: 10
    });
    const floatingLeafGeo = buildPetalGeo({
      length: 9.8, maxWidth: 4.6, baseWidth: 0.58, cupDepth: 0.55,
      archLift: 0.65, tipCurl: 1.35, ruffleAmp: 0.26, ruffleFreq: 3.5, tipSharpness: 0.78, uSegs: 10, vSegs: 12
    });

    // Shared Calyx Bowl, Lotus Seedpod Receptacle, Anther & Dewdrop Bud Geometries
    const calyxCupGeo = new THREE.SphereGeometry(2.35, 16, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58);
    const seedpodGeo = new THREE.CylinderGeometry(1.78, 0.88, 1.55, 16, 4);
    const seedBumpGeo = new THREE.SphereGeometry(0.24, 8, 6);
    const dahliaDomeGeo = new THREE.SphereGeometry(2.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const antherGeo = new THREE.SphereGeometry(0.32, 8, 6);
    const moteGeo = new THREE.OctahedronGeometry(0.28, 0);
    const budGeo = new THREE.OctahedronGeometry(0.55, 1);

    // Pre-build merged filament spray geometry for Lotus & Lily (slender curved stalks)
    const buildFilamentSprayGeo = (count, baseR, spreadR, heightMin, heightMax) => {
      const parts = [];
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + (k % 2) * 0.14;
        const r0 = baseR * (0.78 + (k % 2) * 0.28);
        const h = heightMin + ((k * 0.37) % 1) * (heightMax - heightMin);
        const rTip = r0 + spreadR * (0.7 + (k % 3) * 0.2);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(ang) * r0, 0.25, Math.sin(ang) * r0),
          new THREE.Vector3(Math.cos(ang) * (r0 + (rTip - r0) * 0.42), h * 0.58, Math.sin(ang) * (r0 + (rTip - r0) * 0.42)),
          new THREE.Vector3(Math.cos(ang) * rTip, h, Math.sin(ang) * rTip)
        ]);
        parts.push(new THREE.TubeGeometry(curve, 8, 0.085, 5, false));
      }
      return {
        geo: mergeLocalGeometries(parts),
        tips: Array.from({ length: count }, (_, k) => {
          const ang = (k / count) * Math.PI * 2 + (k % 2) * 0.14;
          const r0 = baseR * (0.78 + (k % 2) * 0.28);
          const h = heightMin + ((k * 0.37) % 1) * (heightMax - heightMin);
          const rTip = r0 + spreadR * (0.7 + (k % 3) * 0.2);
          return new THREE.Vector3(Math.cos(ang) * rTip, h, Math.sin(ang) * rTip);
        })
      };
    };

    const lotusStamens = buildFilamentSprayGeo(22, 1.35, 1.45, 2.2, 3.6);
    const lilyStamens = buildFilamentSprayGeo(9, 0.65, 2.35, 4.2, 5.8);

    // Pre-build a graceful sculpted trailing sky-vine cluster (5 curving aerial tendrils hanging below the calyx)
    const buildTendrilCluster = (seedOff) => {
      const tubeGeos = [];
      const budTips = [];
      for (let t = 0; t < 5; t++) {
        const ang = (t / 5) * Math.PI * 2 + seedOff;
        const rStart = 0.65 + (t % 2) * 0.62;
        const len = 8.5 + ((t * 2.9 + seedOff) % 6.5);
        const swirl = (t % 2 === 0 ? 1 : -1) * 1.15;
        const pts = [];
        for (let s = 0; s <= 5; s++) {
          const f = s / 5;
          const a = ang + f * swirl;
          const r = rStart * (1 - f * 0.45) + Math.sin(f * Math.PI * 1.5) * 0.95;
          pts.push(new THREE.Vector3(Math.cos(a) * r, -1.6 - f * len, Math.sin(a) * r));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        tubeGeos.push(new THREE.TubeGeometry(curve, 14, 0.11 - t * 0.008, 5, false));
        budTips.push(pts[pts.length - 1]);
      }
      return { geo: mergeLocalGeometries(tubeGeos), budTips };
    };

    const tendrilVariants = [buildTendrilCluster(0.2), buildTendrilCluster(1.7)];

    // Helper: attach a concentric whorl of cupped petals around a center ring with smooth pitch
    const addPetalWhorl = (parent, petalGeo, mat, count, radius, baseY, pitchUpRad, angleOffset, scaleXZ = 1.0, scaleY = 1.0) => {
      const whorlPivots = [];
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + angleOffset;
        const holder = new THREE.Group();
        holder.rotation.y = ang;
        const petal = new THREE.Mesh(petalGeo, mat);
        petal.position.set(0, baseY, radius);
        // Negative X rotation lifts the +Z petal upward toward +Y
        petal.rotation.x = -pitchUpRad;
        petal.scale.set(scaleXZ, scaleY, scaleXZ);
        petal.userData.basePitchX = -pitchUpRad;
        holder.add(petal);
        parent.add(holder);
        whorlPivots.push(petal);
      }
      return whorlPivots;
    };

    // Curated scenic coordinates for 12 Giant Floating Blossoms across Prism Dreamscape
    // First 5 frame the opening valley orbit so the player sees glowing floating flowers immediately!
    const spots = [
      { kind: 'lotus',  x: 68,   y: 44,  z: 52,   s: 1.34, pal: 0, tiltX: 0.28,  tiltZ: -0.22 },
      { kind: 'lily',   x: -78,  y: 56,  z: 48,   s: 1.28, pal: 1, tiltX: 0.34,  tiltZ: 0.26  },
      { kind: 'dahlia', x: 96,   y: 66,  z: -38,  s: 1.24, pal: 2, tiltX: -0.24, tiltZ: -0.3  },
      { kind: 'lotus',  x: -84,  y: 38,  z: -68,  s: 1.42, pal: 3, tiltX: -0.26, tiltZ: 0.22  },
      { kind: 'lily',   x: 16,   y: 78,  z: 108,  s: 1.32, pal: 4, tiltX: 0.38,  tiltZ: -0.14 },
      { kind: 'dahlia', x: -26,  y: 96,  z: -124, s: 1.38, pal: 0, tiltX: -0.32, tiltZ: 0.18  },
      { kind: 'lotus',  x: 168,  y: 58,  z: 96,   s: 1.48, pal: 2, tiltX: 0.22,  tiltZ: -0.28 },
      { kind: 'lily',   x: -166, y: 74,  z: 94,   s: 1.36, pal: 3, tiltX: 0.3,   tiltZ: 0.32  },
      { kind: 'dahlia', x: 184,  y: 92,  z: -102, s: 1.3,  pal: 1, tiltX: -0.28, tiltZ: -0.24 },
      { kind: 'lotus',  x: -182, y: 98,  z: -116, s: 1.5,  pal: 4, tiltX: -0.24, tiltZ: 0.28  },
      { kind: 'lily',   x: 84,   y: 116, z: 178,  s: 1.44, pal: 0, tiltX: 0.36,  tiltZ: -0.2  },
      { kind: 'dahlia', x: -118, y: 114, z: 168,  s: 1.36, pal: 2, tiltX: 0.28,  tiltZ: 0.24  }
    ];

    spots.forEach((sp, idx) => {
      let bx = sp.x;
      let by = sp.y;
      let bz = sp.z;

      // Guarantee generous clearance from every floating island & landscape Buddha
      if (!this.isClearOfIslands(bx, by, bz, 22)) {
        by += 32;
      }
      // Also keep clear of the 2 spinning Prism Ring portals so flight lanes stay wide open!
      for (let a = 0; a < this.ancientArches.length; a++) {
        const ac = this.ancientArches[a].center;
        const dx = bx - ac.x;
        const dy = by - ac.y;
        const dz = bz - ac.z;
        const d = Math.hypot(dx, dy, dz);
        if (d < 48) {
          const push = (52 - d) / Math.max(0.01, Math.hypot(dx, dz));
          bx += (Math.abs(dx) + Math.abs(dz) > 0.1 ? dx : 28) * push;
          bz += (Math.abs(dx) + Math.abs(dz) > 0.1 ? dz : 28) * push;
        }
      }

      const pal = palettes[sp.pal % palettes.length];
      const pMat = petalMats[sp.pal % petalMats.length];

      const heartMat = new THREE.MeshStandardMaterial({
        color: pal.heart,
        emissive: pal.heart,
        emissiveIntensity: 0.62,
        roughness: 0.34,
        metalness: 0.08
      });
      const antherMat = new THREE.MeshStandardMaterial({
        color: pal.anther,
        emissive: pal.anther,
        emissiveIntensity: 1.05,
        roughness: 0.22,
        metalness: 0.06
      });

      const rootGroup = new THREE.Group();
      rootGroup.position.set(bx, by, bz);
      rootGroup.scale.setScalar(sp.s);

      // Inner tilt group keeps vertical bobbing clean while showcasing the luminous blossom face
      const flowerBody = new THREE.Group();
      flowerBody.rotation.set(sp.tiltX, rand() * Math.PI * 2, sp.tiltZ);
      rootGroup.add(flowerBody);

      // Sculpted emerald calyx cup + outer sepals beneath every blossom
      const calyxCup = new THREE.Mesh(calyxCupGeo, leafMat);
      calyxCup.position.y = -0.35;
      flowerBody.add(calyxCup);
      addPetalWhorl(flowerBody, sepalGeo, leafMat, 6, 1.4, -0.55, -0.18, 0.25, 0.96, 1.0);

      // Bioluminescent trailing aerial root-vines with glowing hanging flower buds!
      const tv = tendrilVariants[idx % tendrilVariants.length];
      const tendrils = new THREE.Mesh(tv.geo, tendrilMat);
      flowerBody.add(tendrils);
      tv.budTips.forEach((tip, bIdx) => {
        if (bIdx % 2 === 0) {
          const bud = new THREE.Mesh(budGeo, antherMat);
          bud.position.copy(tip);
          bud.scale.set(0.75, 1.45, 0.75);
          flowerBody.add(bud);
        }
      });

      const breathingWhorls = [];

      if (sp.kind === 'lotus') {
        // Colossal 3-Whorl Sacred Sky-Lotus (9 outer + 8 mid + 6 inner cupped petals)
        const wOuter = addPetalWhorl(flowerBody, lotusOuterGeo, pMat, 9, 1.55, 0.15, 0.22, 0.0, 1.0, 1.0);
        const wMid = addPetalWhorl(flowerBody, lotusMidGeo, pMat, 8, 1.38, 0.42, 0.56, Math.PI / 8, 0.98, 1.0);
        const wInner = addPetalWhorl(flowerBody, lotusInnerGeo, pMat, 6, 1.05, 0.68, 0.96, 0.22, 0.95, 1.0);
        breathingWhorls.push(
          { petals: wOuter, amp: 0.085, phaseOff: 0.0 },
          { petals: wMid, amp: 0.11, phaseOff: 0.55 },
          { petals: wInner, amp: 0.13, phaseOff: 1.1 }
        );

        // Sculpted golden lotus seedpod center studded with luminous pearl seeds
        const pod = new THREE.Mesh(seedpodGeo, heartMat);
        pod.position.y = 1.02;
        flowerBody.add(pod);
        for (let s = 0; s < 10; s++) {
          const sa = (s / 10) * Math.PI * 2;
          const sr = s < 3 ? 0.55 : 1.18;
          const seed = new THREE.Mesh(seedBumpGeo, antherMat);
          seed.position.set(Math.cos(sa) * sr, 1.82, Math.sin(sa) * sr);
          flowerBody.add(seed);
        }

        // Crown of 22 arched stamens tipped with glowing pollen anthers
        flowerBody.add(new THREE.Mesh(lotusStamens.geo, filamentMat));
        lotusStamens.tips.forEach((pt) => {
          const anth = new THREE.Mesh(antherGeo, antherMat);
          anth.position.copy(pt);
          anth.scale.set(0.9, 1.25, 0.9);
          flowerBody.add(anth);
        });
      } else if (sp.kind === 'lily') {
        // Giant Radiant 6-Petal Ruffled Star-Orchid / Sky-Lily + Emerald Floating Leaves
        addPetalWhorl(flowerBody, floatingLeafGeo, leafMat, 4, 1.55, -0.78, -0.24, Math.PI * 0.25, 1.08, 1.0);
        const wOuter = addPetalWhorl(flowerBody, lilyOuterGeo, pMat, 3, 1.1, 0.12, 0.34, 0.0, 1.0, 1.0);
        const wInner = addPetalWhorl(flowerBody, lilyInnerGeo, pMat, 3, 1.0, 0.38, 0.54, Math.PI / 3, 1.02, 1.0);
        breathingWhorls.push(
          { petals: wOuter, amp: 0.095, phaseOff: 0.0 },
          { petals: wInner, amp: 0.12, phaseOff: 0.65 }
        );

        // Dramatic sculpted arching central pistil & sweeping golden stamen spray
        const pistilCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.2, 0),
          new THREE.Vector3(0.45, 3.2, 0.25),
          new THREE.Vector3(1.15, 6.2, 0.62)
        ]);
        const pistil = new THREE.Mesh(new THREE.TubeGeometry(pistilCurve, 12, 0.24, 7, false), heartMat);
        flowerBody.add(pistil);
        const stigma = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), antherMat);
        stigma.position.set(1.15, 6.3, 0.62);
        stigma.scale.set(1.15, 0.82, 1.15);
        flowerBody.add(stigma);

        flowerBody.add(new THREE.Mesh(lilyStamens.geo, filamentMat));
        lilyStamens.tips.forEach((pt) => {
          const anth = new THREE.Mesh(antherGeo, antherMat);
          anth.position.copy(pt);
          anth.scale.set(1.35, 0.72, 0.85);
          flowerBody.add(anth);
        });
      } else {
        // Giant Psychedelic Mandala Sun-Dahlia (44 lush overlapping cupped petals across 4 whorls!)
        const w1 = addPetalWhorl(flowerBody, dahliaOuterGeo, pMat, 14, 1.65, 0.02, 0.08, 0.0, 1.02, 1.0);
        const w2 = addPetalWhorl(flowerBody, dahliaOuterGeo, pMat, 12, 1.5, 0.32, 0.34, Math.PI / 12, 0.9, 1.0);
        const w3 = addPetalWhorl(flowerBody, dahliaMidGeo, pMat, 10, 1.25, 0.62, 0.64, Math.PI / 10, 0.96, 1.0);
        const w4 = addPetalWhorl(flowerBody, dahliaInnerGeo, pMat, 8, 0.92, 0.92, 0.98, Math.PI / 8, 0.96, 1.0);
        breathingWhorls.push(
          { petals: w1, amp: 0.065, phaseOff: 0.0 },
          { petals: w2, amp: 0.085, phaseOff: 0.45 },
          { petals: w3, amp: 0.105, phaseOff: 0.9 },
          { petals: w4, amp: 0.125, phaseOff: 1.35 }
        );

        // Luminous domed golden sunburst pollen heart
        const dome = new THREE.Mesh(dahliaDomeGeo, heartMat);
        dome.position.y = 0.75;
        flowerBody.add(dome);
        for (let k = 0; k < 14; k++) {
          const ringR = k < 5 ? 0.78 : 1.52;
          const ka = (k / (k < 5 ? 5 : 9)) * Math.PI * 2;
          const stud = new THREE.Mesh(seedBumpGeo, antherMat);
          stud.position.set(Math.cos(ka) * ringR, k < 5 ? 2.65 : 2.1, Math.sin(ka) * ringR);
          stud.scale.setScalar(1.15);
          flowerBody.add(stud);
        }
      }

      // Soft bioluminescent nectar-heart halo sprite hovering above the stamen crown
      const auraMat = new THREE.SpriteMaterial({
        map: auraTex,
        color: pal.aura,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const auraSprite = new THREE.Sprite(auraMat);
      auraSprite.position.set(0, sp.kind === 'lily' ? 4.4 : 3.2, 0);
      auraSprite.scale.set(14.5, 14.5, 1);
      flowerBody.add(auraSprite);

      // Orbiting luminous pollen motes floating lazily above the blossom's heart
      const pollenGroup = new THREE.Group();
      pollenGroup.position.set(0, sp.kind === 'lily' ? 4.8 : 3.4, 0);
      const pollenMotes = [];
      for (let m = 0; m < 7; m++) {
        const mote = new THREE.Mesh(moteGeo, antherMat);
        const ma = (m / 7) * Math.PI * 2;
        const mr = 1.8 + (m % 3) * 1.45;
        const my = (m % 4) * 0.95;
        mote.position.set(Math.cos(ma) * mr, my, Math.sin(ma) * mr);
        mote.scale.setScalar(0.72 + (m % 3) * 0.28);
        pollenGroup.add(mote);
        pollenMotes.push({ mesh: mote, baseY: my, phase: m * 1.15 });
      }
      flowerBody.add(pollenGroup);

      this.root.add(rootGroup);
      this.giantFlowers.push({
        group: rootGroup,
        body: flowerBody,
        breathingWhorls,
        auraSprite,
        auraMat,
        pollenGroup,
        pollenMotes,
        basePos: new THREE.Vector3(bx, by, bz),
        baseTiltX: sp.tiltX,
        baseTiltZ: sp.tiltZ,
        phase: rand() * Math.PI * 2,
        bobAmp: 2.6 + rand() * 2.4,
        bobSpeed: 0.36 + rand() * 0.2,
        driftRadius: 3.5 + rand() * 4.5,
        driftSpeed: 0.1 + rand() * 0.09,
        spinY: (0.07 + rand() * 0.08) * (idx % 2 === 0 ? 1 : -1),
        breathSpeed: 0.65 + rand() * 0.35
      });
    });
  }

  /* ==========================================================================
     REALM VI CELESTIAL FINALE WONDERS: GIANT CANDY, SWEEPING RAINBOWS & ANGELS
     ========================================================================== */

  _buildGiantCandy(cfg, placements, rand) {
    // 1. Procedural High-Gloss Confection Textures (spiral lollipops, helical candy canes, fruit bonbons)
    const makeSwirlTex = (palette) => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const img = ctx.createImageData(size, size);
      const data = img.data;
      const cols = palette.map((hex) => [
        (hex >> 16) & 255,
        (hex >> 8) & 255,
        hex & 255
      ]);
      const n = cols.length;
      const half = size * 0.5;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = (x - half) / half;
          const dy = (y - half) / half;
          const r = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          // Crisp glossy Archimedean candy swirl
          const spiral = ((ang / (Math.PI * 2) + r * 2.75) % 1 + 1) % 1;
          const bandF = spiral * n;
          const idx0 = Math.floor(bandF) % n;
          const idx1 = (idx0 + 1) % n;
          const frac = bandF - Math.floor(bandF);
          const edge = smoothstep(0.86, 0.99, frac);
          const c0 = cols[idx0];
          const c1 = cols[idx1];
          // Subtle glossy radial candy highlight
          const sheen = 1.0 + Math.max(0, 1.0 - r * 1.15) * 0.14;
          const p = (y * size + x) * 4;
          data[p] = Math.min(255, (c0[0] + (c1[0] - c0[0]) * edge) * sheen);
          data[p + 1] = Math.min(255, (c0[1] + (c1[1] - c0[1]) * edge) * sheen);
          data[p + 2] = Math.min(255, (c0[2] + (c1[2] - c0[2]) * edge) * sheen);
          data[p + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const makeCaneTex = (mainHex, pinHex) => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fffaf4';
      ctx.fillRect(0, 0, size, size);
      const toCss = (h) => '#' + h.toString(16).padStart(6, '0');
      ctx.strokeStyle = toCss(mainHex);
      ctx.lineWidth = 46;
      for (let i = -size; i < size * 2; i += 128) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();
      }
      ctx.strokeStyle = toCss(pinHex);
      ctx.lineWidth = 11;
      for (let i = -size + 52; i < size * 2; i += 128) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(6.5, 1.0);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const makeBonbonTex = (hexA, hexB) => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const toCss = (h) => '#' + h.toString(16).padStart(6, '0');
      ctx.fillStyle = toCss(hexA);
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#fff9f2';
      for (let y = 0; y < size; y += 64) {
        ctx.fillRect(0, y, size, 18);
      }
      ctx.fillStyle = toCss(hexB);
      for (let y = 26; y < size; y += 64) {
        ctx.fillRect(0, y, size, 12);
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // Shared Glossy Confection Materials
    const swirlMats = [
      [0xff4c7c, 0xfff8f0, 0xffc83d, 0x45e3c2, 0x8b6eff],
      [0xff568f, 0xfff8f2, 0xff9f45, 0xfff8f2],
      [0x3be0c4, 0xfffbf0, 0xff69b4, 0xffe259]
    ].map((pal) =>
      new THREE.MeshStandardMaterial({
        map: makeSwirlTex(pal),
        roughness: 0.15,
        metalness: 0.06,
        emissive: pal[0],
        emissiveIntensity: 0.08
      })
    );

    const lolliRimMats = [0xff5284, 0xff8b4a, 0x3edfc4].map((hex) =>
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.16, metalness: 0.05 })
    );

    const caneMats = [
      makeCaneTex(0xe82545, 0x40d9a8),
      makeCaneTex(0xff52a1, 0x52e5ff),
      makeCaneTex(0x36cca8, 0xff7eb6)
    ].map((tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.16,
        metalness: 0.06,
        emissive: 0x301218,
        emissiveIntensity: 0.08
      })
    );

    const bonbonMats = [
      [0xff4a8d, 0xffd24a],
      [0x3adcc8, 0x846bff],
      [0xff853d, 0xff52a8],
      [0x9a6bff, 0x54f0d0]
    ].map(([a, b]) =>
      new THREE.MeshStandardMaterial({
        map: makeBonbonTex(a, b),
        roughness: 0.15,
        metalness: 0.08,
        emissive: a,
        emissiveIntensity: 0.1
      })
    );

    const stickMat = new THREE.MeshStandardMaterial({ color: 0xfff9f0, roughness: 0.42, metalness: 0.02 });
    const bowMat = new THREE.MeshStandardMaterial({
      color: 0xffd46b,
      emissive: 0xb87a1c,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.35
    });
    const wrapperMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffeef8,
      emissiveIntensity: 0.22,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide
    });
    const doughMat = new THREE.MeshStandardMaterial({ color: 0xe6a85c, roughness: 0.64, metalness: 0.02 });
    const icingMats = [0xff6cb4, 0x72e2ff, 0xc38cff, 0xfff078, 0x5ef0be].map((hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.08,
        roughness: 0.16,
        metalness: 0.06
      })
    );
    const sprinkleMats = [0xff3b72, 0xffe44d, 0x38e8ff, 0x5eff88, 0xffffff, 0xff8a38].map((hex) =>
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.22, metalness: 0.05 })
    );
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.52, metalness: 0.02 });
    const macaronMats = [0xff85b8, 0x73e8c4, 0xffe06e, 0xb896ff, 0xffaa70].map((hex) =>
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.34, metalness: 0.04 })
    );
    const gumdropMats = [0xff3d77, 0xffbf2e, 0x2de0a8, 0x5e9aff, 0xc966ff].map((hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.16,
        roughness: 0.28,
        metalness: 0.04
      })
    );

    // Shared Sculpted Candy Geometries
    const stickGeo = new THREE.CylinderGeometry(0.46, 0.54, 11.2, 12);
    const lolliDiscGeo = new THREE.CylinderGeometry(4.5, 4.5, 1.55, 36);
    lolliDiscGeo.rotateX(Math.PI * 0.5);
    const lolliRimGeo = new THREE.TorusGeometry(4.42, 0.78, 12, 36);
    const bowLoopGeo = new THREE.TorusGeometry(0.85, 0.24, 8, 18);

    const caneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 6.2, 0),
      new THREE.Vector3(0, 12.0, 0),
      new THREE.Vector3(0.95, 14.9, 0),
      new THREE.Vector3(3.35, 15.9, 0),
      new THREE.Vector3(5.45, 14.5, 0),
      new THREE.Vector3(5.85, 11.9, 0)
    ]);
    const caneGeo = new THREE.TubeGeometry(caneCurve, 44, 1.28, 16, false);
    const caneCapGeo = new THREE.SphereGeometry(1.28, 12, 10);

    const donutDoughGeo = new THREE.TorusGeometry(4.2, 1.62, 16, 36);
    const donutIcingGeo = new THREE.TorusGeometry(4.2, 1.58, 16, 36);
    const dip = donutIcingGeo.attributes.position;
    for (let i = 0; i < dip.count; i++) {
      const vx = dip.getX(i), vy = dip.getY(i), vz = dip.getZ(i);
      const ang = Math.atan2(vy, vx);
      const drip = 1.0 + 0.055 * Math.sin(ang * 9.0) + 0.035 * Math.cos(ang * 13.0);
      dip.setXYZ(i, vx * drip, vy * drip, vz * 0.92);
    }
    donutIcingGeo.computeVertexNormals();
    const sprinkleGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.78, 6);

    const bonbonBodyGeo = new THREE.SphereGeometry(2.65, 22, 16);
    bonbonBodyGeo.scale(1.52, 0.98, 0.98);
    const wrapperConeGeo = new THREE.ConeGeometry(2.35, 3.1, 14, 1, true);
    const wcp = wrapperConeGeo.attributes.position;
    for (let i = 0; i < wcp.count; i++) {
      const vx = wcp.getX(i), vy = wcp.getY(i), vz = wcp.getZ(i);
      if (vy < 0) {
        const ang = Math.atan2(vz, vx);
        const pleat = 1.0 + 0.18 * Math.sin(ang * 7.0);
        wcp.setXYZ(i, vx * pleat, vy, vz * pleat);
      }
    }
    wrapperConeGeo.computeVertexNormals();

    const macShellGeo = new THREE.SphereGeometry(3.2, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
    macShellGeo.scale(1, 0.44, 1);
    const macCreamGeo = new THREE.CylinderGeometry(3.05, 3.05, 0.95, 24);
    const macPiedGeo = new THREE.TorusGeometry(3.08, 0.24, 8, 26);
    macPiedGeo.rotateX(Math.PI * 0.5);

    const gumPts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const r = Math.max(0.02, Math.cos(t * Math.PI * 0.5) * 2.55 * (1.0 - 0.12 * t));
      const y = Math.pow(t, 0.85) * 3.8;
      gumPts.push(new THREE.Vector2(r, y));
    }
    const gumdropGeo = new THREE.LatheGeometry(gumPts, 20);

    // Builders for each giant confection type
    const makeLollipop = (vIdx) => {
      const g = new THREE.Group();
      const stick = new THREE.Mesh(stickGeo, stickMat);
      stick.position.y = 5.4;
      stick.castShadow = true;
      g.add(stick);

      const sMat = swirlMats[vIdx % swirlMats.length];
      const rMat = lolliRimMats[vIdx % lolliRimMats.length];
      const disc = new THREE.Mesh(lolliDiscGeo, [rMat, sMat, sMat]);
      disc.position.y = 14.8;
      disc.castShadow = true;
      g.add(disc);

      const rim = new THREE.Mesh(lolliRimGeo, rMat);
      rim.position.y = 14.8;
      g.add(rim);

      [-1, 1].forEach((side) => {
        const bow = new THREE.Mesh(bowLoopGeo, bowMat);
        bow.position.set(side * 0.95, 10.1, 0);
        bow.rotation.set(0.25, 0, side * 0.35);
        g.add(bow);
      });
      return g;
    };

    const makeCandyCane = (vIdx) => {
      const g = new THREE.Group();
      const mat = caneMats[vIdx % caneMats.length];
      const tube = new THREE.Mesh(caneGeo, mat);
      tube.castShadow = true;
      g.add(tube);
      const capStart = new THREE.Mesh(caneCapGeo, stickMat);
      capStart.position.set(0, 0, 0);
      const capEnd = new THREE.Mesh(caneCapGeo, stickMat);
      capEnd.position.set(5.85, 11.9, 0);
      g.add(capStart, capEnd);
      return g;
    };

    const makeFrostedDonut = (vIdx, doubleFrosted = false) => {
      const g = new THREE.Group();
      const dough = new THREE.Mesh(donutDoughGeo, doughMat);
      dough.castShadow = true;
      g.add(dough);

      const iMat = icingMats[vIdx % icingMats.length];
      const icingF = new THREE.Mesh(donutIcingGeo, iMat);
      icingF.position.z = 0.28;
      g.add(icingF);

      if (doubleFrosted) {
        const icingB = new THREE.Mesh(donutIcingGeo, iMat);
        icingB.position.z = -0.28;
        g.add(icingB);
      }

      const spCount = doubleFrosted ? 36 : 24;
      for (let s = 0; s < spCount; s++) {
        const a = (s / spCount) * Math.PI * 2 + (s % 3) * 0.14;
        const tubeOff = ((s % 5) - 2) * 0.34;
        const r = 4.2 + tubeOff;
        const zSide = doubleFrosted && s % 2 === 1 ? -1 : 1;
        const sp = new THREE.Mesh(sprinkleGeo, sprinkleMats[(s + vIdx) % sprinkleMats.length]);
        sp.position.set(Math.cos(a) * r, Math.sin(a) * r, zSide * (1.76 - Math.abs(tubeOff) * 0.22));
        sp.rotation.set(0.25 * zSide, 0.2, a + (s % 4) * 0.7);
        g.add(sp);
      }
      return g;
    };

    const makeBonbon = (vIdx) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bonbonBodyGeo, bonbonMats[vIdx % bonbonMats.length]);
      body.castShadow = true;
      g.add(body);
      [-1, 1].forEach((side) => {
        const wrap = new THREE.Mesh(wrapperConeGeo, wrapperMat);
        wrap.position.set(side * 4.85, 0, 0);
        wrap.rotation.z = side * Math.PI * 0.5;
        g.add(wrap);
      });
      return g;
    };

    const makeMacaronCluster = (vIdx) => {
      const g = new THREE.Group();
      // 3-tier stacked giant pastel macarons
      for (let tier = 0; tier < 3; tier++) {
        const sc = 1.0 - tier * 0.15;
        const yBase = tier * 3.1;
        const mMat = macaronMats[(vIdx + tier) % macaronMats.length];
        const tierG = new THREE.Group();
        tierG.position.set((tier === 1 ? 0.35 : -0.2) * tier, yBase + 1.35, (tier % 2 === 0 ? 0.2 : -0.25));
        tierG.rotation.y = tier * 0.85;
        tierG.scale.setScalar(sc);

        const botShell = new THREE.Mesh(macShellGeo, mMat);
        botShell.rotation.x = Math.PI;
        botShell.position.y = -0.35;
        const piedB = new THREE.Mesh(macPiedGeo, mMat);
        piedB.position.y = -0.45;
        const cream = new THREE.Mesh(macCreamGeo, creamMat);
        const piedT = new THREE.Mesh(macPiedGeo, mMat);
        piedT.position.y = 0.45;
        const topShell = new THREE.Mesh(macShellGeo, mMat);
        topShell.position.y = 0.35;
        topShell.castShadow = true;

        tierG.add(botShell, piedB, cream, piedT, topShell);
        g.add(tierG);
      }
      // Flanked by two jewel-bright sugar gumdrops
      [-1, 1].forEach((side, k) => {
        const gd = new THREE.Mesh(gumdropGeo, gumdropMats[(vIdx + k * 2) % gumdropMats.length]);
        gd.position.set(side * 4.6, -0.1, k === 0 ? 1.8 : -1.5);
        gd.scale.setScalar(0.85 + k * 0.25);
        gd.castShadow = true;
        g.add(gd);
      });
      return g;
    };

    // Plant grounded Giant Candies on the floating alabaster islands!
    placements.forEach((p) => {
      let meshGroup;
      if (p.kind === 0) {
        meshGroup = makeLollipop(p.variant);
        meshGroup.position.set(p.x, p.y, p.z);
        meshGroup.rotation.set((rand() - 0.5) * 0.14, p.rotY, (rand() - 0.5) * 0.14);
        meshGroup.scale.setScalar(p.scale * 1.08);
      } else if (p.kind === 1) {
        meshGroup = makeCandyCane(p.variant);
        meshGroup.position.set(p.x, p.y, p.z);
        meshGroup.rotation.set((rand() - 0.5) * 0.1, p.rotY, (rand() - 0.5) * 0.12);
        meshGroup.scale.setScalar(p.scale * 1.05);
      } else if (p.kind === 2) {
        meshGroup = makeFrostedDonut(p.variant, true);
        const sc = p.scale * 1.15;
        meshGroup.position.set(p.x, p.y + 4.9 * sc, p.z);
        meshGroup.rotation.set(-0.18, p.rotY, 0.12);
        meshGroup.scale.setScalar(sc);
      } else if (p.kind === 3) {
        meshGroup = makeBonbon(p.variant);
        const sc = p.scale * 1.05;
        meshGroup.position.set(p.x, p.y + 2.45 * sc, p.z);
        meshGroup.rotation.set(0.1, p.rotY, 0.18);
        meshGroup.scale.setScalar(sc);
      } else {
        meshGroup = makeMacaronCluster(p.variant);
        meshGroup.position.set(p.x, p.y, p.z);
        meshGroup.rotation.y = p.rotY;
        meshGroup.scale.setScalar(p.scale * 1.02);
      }
      this.root.add(meshGroup);
    });

    // Whimsical Floating Giant Sky Confections (including colossal fly-through Sky Donuts!)
    const skyTreats = [
      { kind: 'skyDonut', x: 138,  y: 86,  z: 24,   s: 3.1, v: 0 },
      { kind: 'skyDonut', x: -146, y: 94,  z: 18,   s: 3.2, v: 1 },
      { kind: 'skyDonut', x: 14,   y: 112, z: -142, s: 3.3, v: 2 },
      { kind: 'bonbon',   x: -88,  y: 76,  z: 122,  s: 2.2, v: 0 },
      { kind: 'bonbon',   x: 94,   y: 96,  z: -118, s: 2.1, v: 1 },
      { kind: 'bonbon',   x: -188, y: 122, z: -98,  s: 2.4, v: 2 },
      { kind: 'lollipop', x: 196,  y: 108, z: -92,  s: 1.55, v: 0 },
      { kind: 'lollipop', x: -58,  y: 126, z: 192,  s: 1.65, v: 2 }
    ];

    skyTreats.forEach((st) => {
      let bx = st.x, by = st.y, bz = st.z;
      if (!this.isClearOfIslands(bx, by, bz, 18)) by += 32;

      const g =
        st.kind === 'skyDonut'
          ? makeFrostedDonut(st.v, true)
          : st.kind === 'bonbon'
            ? makeBonbon(st.v)
            : makeLollipop(st.v);
      g.position.set(bx, by, bz);
      g.scale.setScalar(st.s);
      g.rotation.set(rand() * 0.4 - 0.2, rand() * Math.PI * 2, rand() * 0.4 - 0.2);
      this.root.add(g);

      this.floatingCandies.push({
        group: g,
        basePos: new THREE.Vector3(bx, by, bz),
        phase: rand() * Math.PI * 2,
        bobAmp: 2.8 + rand() * 2.4,
        bobSpeed: 0.42 + rand() * 0.25,
        spinY: (st.kind === 'skyDonut' ? 0.16 : 0.28) * (rand() < 0.5 ? 1 : -1),
        spinZ: st.kind === 'bonbon' ? 0.14 : 0.04
      });
    });
  }

  _buildRainbows(cfg, rand) {
    // Sweeping Luminous 3D Spectral Rainbows arching across Astral Infinite (including a Grand Double Rainbow!)
    const rainbowSpecs = [
      { cx: 0,    baseY: -6,  cz: -42,  radius: 252, width: 26, rotY: 0.22,  tiltZ: 0.03,  opacity: 0.80, reverse: 0.0, withClouds: true },
      // Authentic outer secondary double-rainbow bow (reversed spectrum, softer ethereal glow!)
      { cx: 0,    baseY: -6,  cz: -42,  radius: 290, width: 18, rotY: 0.22,  tiltZ: 0.03,  opacity: 0.36, reverse: 1.0, withClouds: false },
      { cx: 158,  baseY: 6,   cz: 74,   radius: 152, width: 18, rotY: -0.78, tiltZ: -0.04, opacity: 0.74, reverse: 0.0, withClouds: true },
      { cx: -168, baseY: 14,  cz: -82,  radius: 162, width: 19, rotY: 0.96,  tiltZ: 0.05,  opacity: 0.74, reverse: 0.0, withClouds: true },
      { cx: -22,  baseY: 18,  cz: -230, radius: 192, width: 22, rotY: -0.14, tiltZ: -0.02, opacity: 0.72, reverse: 0.0, withClouds: true },
      { cx: 52,   baseY: 2,   cz: 198,  radius: 146, width: 17, rotY: 2.38,  tiltZ: 0.04,  opacity: 0.70, reverse: 0.0, withClouds: true }
    ];

    const puffGeo = new THREE.SphereGeometry(1, 14, 10);
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff0d8,
      emissiveIntensity: 0.38,
      roughness: 0.78,
      metalness: 0.0,
      transparent: true,
      opacity: 0.86
    });

    const buildRainbowRibbonGeo = (radius, width) => {
      const segs = 72;
      const positions = [];
      const uvs = [];
      const indices = [];
      const rInner = radius - width * 0.5;
      const rOuter = radius + width * 0.5;

      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const ang = lerp(-0.04 * Math.PI, 1.04 * Math.PI, u);
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        positions.push(ca * rInner, sa * rInner, 0);
        uvs.push(u, 0);
        positions.push(ca * rOuter, sa * rOuter, 0);
        uvs.push(u, 1);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    rainbowSpecs.forEach((sp) => {
      const uniforms = {
        uTime: { value: 0 },
        uOpacity: { value: sp.opacity },
        uReverse: { value: sp.reverse },
        uFogColor: { value: new THREE.Color(cfg.fogColor) },
        uFogDensity: { value: cfg.fogDensity * 0.55 }
      };
      this.rainbowUniforms.push(uniforms);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying float vFogDepth;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vFogDepth = -mv.z;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uReverse;
          uniform vec3 uFogColor;
          uniform float uFogDensity;
          varying vec2 vUv;
          varying float vFogDepth;

          vec3 spectralColor(float t) {
            // Vivid luminous 7-band rainbow (Violet -> Indigo -> Blue -> Mint -> Yellow -> Orange -> Red)
            vec3 c0 = vec3(0.62, 0.24, 0.96); // Violet
            vec3 c1 = vec3(0.28, 0.42, 0.98); // Indigo-Blue
            vec3 c2 = vec3(0.14, 0.84, 0.98); // Sky Cyan
            vec3 c3 = vec3(0.22, 0.92, 0.46); // Vivid Emerald
            vec3 c4 = vec3(1.00, 0.92, 0.20); // Radiant Yellow
            vec3 c5 = vec3(1.00, 0.54, 0.16); // Warm Orange
            vec3 c6 = vec3(0.98, 0.20, 0.34); // Luminous Crimson Red
            float s = clamp(t, 0.0, 1.0) * 6.0;
            if (s < 1.0) return mix(c0, c1, s);
            if (s < 2.0) return mix(c1, c2, s - 1.0);
            if (s < 3.0) return mix(c2, c3, s - 2.0);
            if (s < 4.0) return mix(c3, c4, s - 3.0);
            if (s < 5.0) return mix(c4, c5, s - 4.0);
            return mix(c5, c6, s - 5.0);
          }

          void main() {
            float v = uReverse > 0.5 ? (1.0 - vUv.y) : vUv.y;
            float bandEdge = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
            float footFade = smoothstep(0.0, 0.11, vUv.x) * (1.0 - smoothstep(0.89, 1.0, vUv.x));
            float shimmer = 0.92 + 0.12 * sin(vUv.x * 22.0 - uTime * 1.2 + vUv.y * 5.0);

            vec3 col = spectralColor(v) * shimmer;
            // Delicate pearlescent center gleam
            col += vec3(0.14, 0.13, 0.10) * smoothstep(0.35, 0.65, sin(vUv.y * 3.14159));

            float fogF = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
            col = mix(col, uFogColor, clamp(fogF * 0.48, 0.0, 0.55));
            float alpha = bandEdge * footFade * uOpacity * (1.0 - fogF * 0.45);
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `
      });

      const archGroup = new THREE.Group();
      archGroup.position.set(sp.cx, sp.baseY, sp.cz);
      archGroup.rotation.y = sp.rotY;
      archGroup.rotation.z = sp.tiltZ;

      const archMesh = new THREE.Mesh(buildRainbowRibbonGeo(sp.radius, sp.width), mat);
      archMesh.renderOrder = -4;
      archGroup.add(archMesh);

      // Fluffy luminous cloud puffs cradling both feet of each rainbow
      if (sp.withClouds) {
        [-1, 1].forEach((side) => {
          const footGroup = new THREE.Group();
          footGroup.position.set(side * sp.radius, 0, 0);
          for (let p = 0; p < 5; p++) {
            const puff = new THREE.Mesh(puffGeo, puffMat);
            const pr = (sp.width * 0.46) * (0.65 + (p % 3) * 0.25);
            puff.scale.set(pr * 1.45, pr * 0.78, pr * 1.2);
            puff.position.set((p - 2) * (sp.width * 0.32), (p % 2) * 3.2 - 1.5, ((p * 7) % 5 - 2) * 3.6);
            footGroup.add(puff);
          }
          archGroup.add(footGroup);
        });
      }

      this.root.add(archGroup);
    });
  }

  _buildCelestialAngels(cfg, rand) {
    // 22 Radiant Angels across Astral Infinite:
    // 16 Soaring Sky Choir Angels gracefully gliding & beating feathered wings + 6 Monumental Sanctuary Herald Angels!
    const auraTex = createBuddhaAuraTexture();

    // Shared Sculpted Angel Geometries
    // 1. Flowing pleated celestial gown (LatheGeometry with sinusoidal drapery folds!)
    const gownPts = [
      new THREE.Vector2(1.58, -3.75),
      new THREE.Vector2(1.26, -2.55),
      new THREE.Vector2(0.88, -1.15),
      new THREE.Vector2(0.50,  0.15), // graceful waist
      new THREE.Vector2(0.58,  0.95), // chest
      new THREE.Vector2(0.62,  1.48), // shoulders
      new THREE.Vector2(0.24,  1.78)  // collar
    ];
    const gownGeo = new THREE.LatheGeometry(gownPts, 28);
    const gp = gownGeo.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const vx = gp.getX(i), vy = gp.getY(i), vz = gp.getZ(i);
      const ang = Math.atan2(vz, vx);
      const skirtFrac = clamp((0.35 - vy) / 4.1, 0, 1);
      const pleat = 1.0 + skirtFrac * (0.095 * Math.sin(ang * 10.0) + 0.04 * Math.cos(ang * 5.0));
      // Gentle flowing trailing skirt sweep behind the angel (-Z)
      const trailZ = -skirtFrac * skirtFrac * 0.55;
      gp.setXYZ(i, vx * pleat, vy, vz * pleat + trailZ);
    }
    gownGeo.computeVertexNormals();

    const sashBeltGeo = new THREE.TorusGeometry(0.53, 0.085, 8, 24);
    sashBeltGeo.rotateX(Math.PI * 0.5);
    const collarGeo = new THREE.TorusGeometry(0.32, 0.06, 8, 18);
    collarGeo.rotateX(Math.PI * 0.5);

    const neckGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.36, 12);
    const headGeo = new THREE.SphereGeometry(0.45, 18, 14);
    headGeo.scale(0.92, 1.04, 0.96);

    // Sweeping sculpted golden hair crown + cascading curls
    const hairCapGeo = new THREE.SphereGeometry(0.485, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const hairFlowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.38, -0.18),
      new THREE.Vector3(0, 1.95, -0.52),
      new THREE.Vector3(0, 1.25, -0.78),
      new THREE.Vector3(0, 0.45, -1.02)
    ]);
    const hairFlowGeo = new THREE.TubeGeometry(hairFlowCurve, 14, 0.28, 10, false);
    const hfp = hairFlowGeo.attributes.position;
    for (let i = 0; i < hfp.count; i++) {
      const y = hfp.getY(i);
      const t = clamp((2.38 - y) / 1.93, 0, 1);
      hfp.setX(i, hfp.getX(i) * (1.35 - t * 0.55));
    }
    hairFlowGeo.computeVertexNormals();

    const haloGeo = new THREE.TorusGeometry(0.72, 0.062, 10, 32);
    haloGeo.rotateX(Math.PI * 0.5 - 0.18);

    // Graceful curved sleeves + hands
    const makeSleeveGeo = (side, raised = false) => {
      const curve = raised
        ? new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.52, 1.38, 0.02),
            new THREE.Vector3(side * 1.12, 1.26, 0.38),
            new THREE.Vector3(side * 1.56, 1.52, 0.82)
          ])
        : new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.52, 1.38, 0.04),
            new THREE.Vector3(side * 0.88, 0.96, 0.46),
            new THREE.Vector3(side * 0.36, 0.86, 0.96)
          ]);
      return new THREE.TubeGeometry(curve, 12, 0.16, 8, false);
    };
    const sleeveOpenL = makeSleeveGeo(-1, true);
    const sleeveOpenR = makeSleeveGeo(1, true);
    const sleeveCradleL = makeSleeveGeo(-1, false);
    const sleeveCradleR = makeSleeveGeo(1, false);
    const handGeo = new THREE.SphereGeometry(0.14, 8, 8);

    // Sculpted Golden Celestial Harp (for musical choir & herald angels!)
    const harpPillarGeo = new THREE.CylinderGeometry(0.055, 0.075, 1.48, 8);
    const harpArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.72, 0),
      new THREE.Vector3(0, -0.35, 0.62),
      new THREE.Vector3(0, 0.38, 0.72),
      new THREE.Vector3(0, 0.76, 0.02)
    ]);
    const harpArchGeo = new THREE.TubeGeometry(harpArchCurve, 16, 0.06, 8, false);
    const harpStringGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.0, 4);
    const starOrbGeo = new THREE.OctahedronGeometry(0.32, 1);

    // Sculpted Feathered Angel Wing Geometry (arched covert + 8 sweeping outer primaries + 6 inner secondaries!)
    const buildAngelFeather = (side, width, length, archZ = 0.22) => {
      // Feather blade extending along side * +X from root (0,0,0) to tip (side * length, 0, -archZ) with consistent +Z normals
      const segs = 7;
      const pos = [];
      const idx = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const halfW = Math.max(0.018, width * 0.5 * Math.sin(Math.pow(t, 0.68) * Math.PI) * (1.0 - 0.14 * t));
        const x = side * t * length;
        const z = -Math.pow(t, 1.9) * archZ;
        pos.push(x, -halfW, z);
        pos.push(x, 0, z + 0.04 * (1 - t));
        pos.push(x, halfW, z);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 3;
        if (side > 0) {
          idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
          idx.push(a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
        } else {
          idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
          idx.push(a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };

    const buildAngelWingGeo = (side) => {
      // Sweeping seraphim arch wing merged into 1 single crisp BufferGeometry per side!
      const parts = [];
      // Upper feathered shoulder arch bone
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 1.1, 1.35, -0.18),
        new THREE.Vector3(side * 2.75, 1.85, -0.45),
        new THREE.Vector3(side * 4.2, 1.32, -0.82)
      ]);
      parts.push(new THREE.TubeGeometry(archCurve, 14, 0.19, 8, false));

      // 8 sweeping outer primary flight plumes radiating in a lush angel-wing fan
      for (let p = 0; p < 8; p++) {
        const frac = p / 7; // 0 = high outer wingtip, 1 = lower inner wing
        const pt = archCurve.getPoint(lerp(0.98, 0.22, frac));
        const fLen = lerp(3.45, 2.55, frac) + Math.sin(frac * Math.PI) * 0.72;
        const fWidth = lerp(0.54, 0.72, frac);
        const fGeo = buildAngelFeather(side, fWidth, fLen, 0.42);
        // Aim feather outward & sweeping gracefully downward along the wing silhouette
        const fanAngle = lerp(-0.18, -1.36, frac);
        fGeo.rotateZ(side > 0 ? fanAngle : -fanAngle);
        fGeo.rotateY(side * (0.18 + frac * 0.14));
        fGeo.translate(pt.x, pt.y, pt.z);
        parts.push(fGeo);
      }

      // 6 lush overlapping inner secondary covert plumes filling the upper/inner wing
      for (let s = 0; s < 6; s++) {
        const frac = s / 5;
        const pt = archCurve.getPoint(lerp(0.84, 0.12, frac));
        const fLen = lerp(2.15, 1.45, frac);
        const fGeo = buildAngelFeather(side, 0.62, fLen, 0.22);
        const fanAngle = lerp(-0.32, -1.42, frac);
        fGeo.rotateZ(side > 0 ? fanAngle : -fanAngle);
        fGeo.rotateY(side * 0.08);
        fGeo.translate(pt.x, pt.y - 0.1, pt.z + 0.12);
        parts.push(fGeo);
      }

      // Normalize all parts to non-indexed & merge cleanly
      const nonIdx = parts.map((g) => {
        const out = g.index ? g.toNonIndexed() : g;
        if (out !== g) g.dispose();
        out.computeVertexNormals();
        return out;
      });
      return mergeLocalGeometries(nonIdx);
    };

    const wingGeoRight = buildAngelWingGeo(1);
    const wingGeoLeft = buildAngelWingGeo(-1);

    // Shared Celestial Angel Materials
    const robePalettes = [
      { col: 0xfffcf5, em: 0xffeec4 }, // Pure Alabaster Pearl
      { col: 0xffe6f2, em: 0xffb8dc }, // Seraphim Rose Blush
      { col: 0xe3f6ff, em: 0x9ce2ff }, // Celestial Sky Azure
      { col: 0xf1e8ff, em: 0xcfb8ff }, // Astral Lavender Silk
      { col: 0xfff5db, em: 0xffd98a }  // Sunlit Golden Cream
    ];
    const robeMats = robePalettes.map((p) =>
      new THREE.MeshStandardMaterial({
        color: p.col,
        emissive: p.em,
        emissiveIntensity: 0.24,
        roughness: 0.36,
        metalness: 0.08,
        side: THREE.DoubleSide
      })
    );
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff0c6,
      emissiveIntensity: 0.48,
      roughness: 0.28,
      metalness: 0.06,
      side: THREE.DoubleSide
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xfff1e2,
      emissive: 0xffe2c4,
      emissiveIntensity: 0.16,
      roughness: 0.44,
      metalness: 0.04
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0xf5cc73,
      emissive: 0xd49b35,
      emissiveIntensity: 0.26,
      roughness: 0.34,
      metalness: 0.32
    });
    const goldHaloMat = new THREE.MeshStandardMaterial({
      color: 0xfff2b0,
      emissive: 0xffcf52,
      emissiveIntensity: 1.35,
      roughness: 0.16,
      metalness: 0.65
    });
    const harpStringMat = new THREE.MeshBasicMaterial({ color: 0xfff9de });
    const starOrbMat = new THREE.MeshBasicMaterial({ color: 0xdcfbff });
    const haloGlowMat = new THREE.SpriteMaterial({
      map: auraTex,
      color: 0xffe896,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const createAngelRig = (variantIdx, propKind) => {
      const rootG = new THREE.Group();
      const bodyTilt = new THREE.Group();
      rootG.add(bodyTilt);

      const rMat = robeMats[variantIdx % robeMats.length];
      const gown = new THREE.Mesh(gownGeo, rMat);
      gown.castShadow = true;
      bodyTilt.add(gown);

      const belt = new THREE.Mesh(sashBeltGeo, goldHaloMat);
      belt.position.y = 0.22;
      const collar = new THREE.Mesh(collarGeo, goldHaloMat);
      collar.position.y = 1.66;
      const neck = new THREE.Mesh(neckGeo, skinMat);
      neck.position.y = 1.92;
      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 2.38;
      const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
      hairCap.position.set(0, 2.42, -0.04);
      const hairFlow = new THREE.Mesh(hairFlowGeo, hairMat);
      bodyTilt.add(belt, collar, neck, head, hairCap, hairFlow);

      // Floating Golden Halo + Radiant Celestial Aura
      const halo = new THREE.Mesh(haloGeo, goldHaloMat);
      halo.position.set(0, 3.06, -0.08);
      const haloGlow = new THREE.Sprite(haloGlowMat);
      haloGlow.position.set(0, 2.95, -0.05);
      haloGlow.scale.set(4.2, 4.2, 1);
      bodyTilt.add(halo, haloGlow);

      // Arms + Celestial Harp or Glowing Starlight Orb
      const isCradle = propKind === 'harp' || propKind === 'orb';
      const sL = new THREE.Mesh(isCradle ? sleeveCradleL : sleeveOpenL, rMat);
      const sR = new THREE.Mesh(isCradle ? sleeveCradleR : sleeveOpenR, rMat);
      const hL = new THREE.Mesh(handGeo, skinMat);
      const hR = new THREE.Mesh(handGeo, skinMat);
      if (isCradle) {
        hL.position.set(-0.36, 0.86, 0.98);
        hR.position.set(0.36, 0.86, 0.98);
      } else {
        hL.position.set(-1.58, 1.54, 0.84);
        hR.position.set(1.58, 1.54, 0.84);
      }
      bodyTilt.add(sL, sR, hL, hR);

      if (propKind === 'harp') {
        const harp = new THREE.Group();
        harp.position.set(0, 1.05, 1.02);
        harp.rotation.y = 0.22;
        const pillar = new THREE.Mesh(harpPillarGeo, goldHaloMat);
        const arch = new THREE.Mesh(harpArchGeo, goldHaloMat);
        harp.add(pillar, arch);
        for (let st = 1; st <= 4; st++) {
          const str = new THREE.Mesh(harpStringGeo, harpStringMat);
          str.position.set(0, 0.04, st * 0.14);
          str.scale.y = 1.18 - st * 0.14;
          harp.add(str);
        }
        bodyTilt.add(harp);
      } else if (propKind === 'orb') {
        const orb = new THREE.Mesh(starOrbGeo, starOrbMat);
        orb.position.set(0, 0.96, 1.04);
        const orbGlow = new THREE.Sprite(haloGlowMat);
        orbGlow.position.copy(orb.position);
        orbGlow.scale.set(2.4, 2.4, 1);
        bodyTilt.add(orb, orbGlow);
      }

      // Articulated Left & Right Sweeping Feathered Wings!
      const leftWing = new THREE.Group();
      leftWing.position.set(-0.38, 1.24, -0.34);
      const lwMesh = new THREE.Mesh(wingGeoLeft, wingMat);
      leftWing.add(lwMesh);

      const rightWing = new THREE.Group();
      rightWing.position.set(0.38, 1.24, -0.34);
      const rwMesh = new THREE.Mesh(wingGeoRight, wingMat);
      rightWing.add(rwMesh);

      bodyTilt.add(leftWing, rightWing);
      return { rootG, bodyTilt, leftWing, rightWing, halo };
    };

    // A) 16 SOARING SKY CHOIR ANGELS gracefully gliding across the valley, rainbows & heavens!
    const soaringSpecs = [
      // Inner greeting choir near opening valley so you soar alongside radiant angels right away
      { cx: 0,    cy: 64,  cz: 0,    rx: 78,  rz: 72,  ampY: 10, spd: 0.20, dir:  1, s: 1.95, prop: 'open' },
      { cx: 0,    cy: 76,  cz: 0,    rx: 102, rz: 94,  ampY: 14, spd: 0.16, dir: -1, s: 2.05, prop: 'harp' },
      { cx: 18,   cy: 92,  cz: -18,  rx: 128, rz: 112, ampY: 15, spd: 0.15, dir:  1, s: 2.15, prop: 'orb'  },
      { cx: -24,  cy: 56,  cz: 20,   rx: 115, rz: 122, ampY: 12, spd: 0.18, dir: -1, s: 1.85, prop: 'open' },
      // Mid-valley angelic choir gliding under & around the colossal grand rainbow
      { cx: 65,   cy: 108, cz: -55,  rx: 148, rz: 105, ampY: 18, spd: 0.14, dir:  1, s: 2.25, prop: 'harp' },
      { cx: -75,  cy: 114, cz: -45,  rx: 136, rz: 118, ampY: 16, spd: 0.15, dir: -1, s: 2.15, prop: 'open' },
      { cx: 88,   cy: 68,  cz: 82,   rx: 92,  rz: 84,  ampY: 13, spd: 0.19, dir:  1, s: 1.90, prop: 'orb'  },
      { cx: -92,  cy: 74,  cz: 76,   rx: 96,  rz: 88,  ampY: 14, spd: 0.18, dir: -1, s: 1.95, prop: 'harp' },
      { cx: 0,    cy: 132, cz: -38,  rx: 172, rz: 142, ampY: 20, spd: 0.12, dir:  1, s: 2.40, prop: 'open' },
      { cx: 0,    cy: 144, cz: -38,  rx: 196, rz: 164, ampY: 18, spd: 0.11, dir: -1, s: 2.35, prop: 'harp' },
      // Outer celestial choirs & soaring pairs across distant sanctuaries
      { cx: 168,  cy: 98,  cz: -102, rx: 86,  rz: 78,  ampY: 15, spd: 0.17, dir:  1, s: 2.10, prop: 'open' },
      { cx: -175, cy: 106, cz: -108, rx: 94,  rz: 82,  ampY: 14, spd: 0.16, dir: -1, s: 2.15, prop: 'orb'  },
      { cx: 152,  cy: 84,  cz: 148,  rx: 88,  rz: 76,  ampY: 12, spd: 0.18, dir: -1, s: 2.00, prop: 'harp' },
      { cx: -158, cy: 88,  cz: 144,  rx: 92,  rz: 80,  ampY: 13, spd: 0.17, dir:  1, s: 2.00, prop: 'open' },
      // High heavenly choir circling directly above the golden Buddha Sanctuary
      { cx: 0,    cy: 118, cz: -180, rx: 110, rz: 96,  ampY: 14, spd: 0.16, dir:  1, s: 2.25, prop: 'harp' },
      { cx: 0,    cy: 102, cz: 172,  rx: 108, rz: 92,  ampY: 15, spd: 0.17, dir: -1, s: 2.10, prop: 'orb'  }
    ];

    soaringSpecs.forEach((sp, i) => {
      const rig = createAngelRig(i, sp.prop);
      rig.rootG.scale.setScalar(sp.s);
      rig.bodyTilt.rotation.x = 0.38; // Serene classic soaring lean
      const initPhase = (i / soaringSpecs.length) * Math.PI * 2 + rand() * 0.6;
      const fig8 = i % 3 === 1;
      const spd = sp.spd * sp.dir;
      const ix = fig8 ? sp.cx + Math.sin(initPhase) * sp.rx : sp.cx + Math.cos(initPhase) * sp.rx;
      const iz = fig8 ? sp.cz + Math.sin(initPhase * 2.0) * (sp.rz * 0.56) : sp.cz + Math.sin(initPhase) * sp.rz;
      const ivx = fig8 ? Math.cos(initPhase) * sp.rx * spd : -Math.sin(initPhase) * sp.rx * spd;
      const ivz = fig8 ? Math.cos(initPhase * 2.0) * 2.0 * (sp.rz * 0.56) * spd : Math.cos(initPhase) * sp.rz * spd;
      rig.rootG.position.set(ix, sp.cy + Math.sin(initPhase * 2.5) * sp.ampY, iz);
      rig.rootG.rotation.y = Math.atan2(ivx, ivz);
      this.root.add(rig.rootG);
      this.angels.push({
        mode: 'soar',
        ...rig,
        cx: sp.cx,
        cy: sp.cy,
        cz: sp.cz,
        rx: sp.rx,
        rz: sp.rz,
        ampY: sp.ampY,
        speed: spd,
        phase: initPhase,
        flapSpeed: 2.35 + rand() * 0.65,
        flapPhase: rand() * Math.PI * 2,
        fig8
      });
    });

    // B) 6 MONUMENTAL SANCTUARY HERALD ANGELS poised above major alabaster islands & flanking the Buddha!
    const buddhaIdx = cfg.buddhaStyle ? cfg.buddhaStyle.islandIdx : 4;
    const heraldIslands = [0, 1, 2, 5, 6].filter((id) => id < this.islandSpecs.length && id !== buddhaIdx);

    // 2 Radiant Guardian Angels hovering serenely on either side of the Landscape Buddha!
    if (this.islandSpecs[buddhaIdx]) {
      const bSpec = this.islandSpecs[buddhaIdx];
      const faceYaw = Math.atan2(-bSpec.x, -bSpec.z);
      const rightX = Math.cos(faceYaw);
      const rightZ = -Math.sin(faceYaw);
      [-1, 1].forEach((side, idx) => {
        const rig = createAngelRig(idx === 0 ? 0 : 4, 'harp');
        const bx = bSpec.x + rightX * side * (bSpec.r * 0.66);
        const by = bSpec.y + bSpec.r * 0.14 + 19.5;
        const bz = bSpec.z + rightZ * side * (bSpec.r * 0.66);
        rig.rootG.position.set(bx, by, bz);
        rig.rootG.rotation.y = faceYaw - side * 0.25;
        rig.rootG.scale.setScalar(2.65);
        this.root.add(rig.rootG);
        this.angels.push({
          mode: 'hover',
          ...rig,
          basePos: new THREE.Vector3(bx, by, bz),
          baseYaw: faceYaw - side * 0.25,
          ampY: 2.1,
          bobSpeed: 0.85,
          phase: side > 0 ? 0 : Math.PI,
          flapSpeed: 1.55,
          flapPhase: rand() * Math.PI * 2
        });
      });
    }

    // 4 Monumental Herald Angels hovering gracefully over major floating islands
    heraldIslands.slice(0, 4).forEach((islIdx, k) => {
      const spec = this.islandSpecs[islIdx];
      const rig = createAngelRig(k + 1, k % 2 === 0 ? 'orb' : 'harp');
      const bx = spec.x;
      const by = spec.y + spec.r * 0.14 + 24.5;
      const bz = spec.z;
      const baseYaw = Math.atan2(-bx, -bz);
      rig.rootG.position.set(bx, by, bz);
      rig.rootG.rotation.y = baseYaw;
      rig.rootG.scale.setScalar(2.45 + (k % 2) * 0.35);
      this.root.add(rig.rootG);
      this.angels.push({
        mode: 'hover',
        ...rig,
        basePos: new THREE.Vector3(bx, by, bz),
        baseYaw,
        ampY: 2.4,
        bobSpeed: 0.78 + k * 0.08,
        phase: rand() * Math.PI * 2,
        flapSpeed: 1.48 + k * 0.1,
        flapPhase: rand() * Math.PI * 2
      });
    });
  }

  /* ==========================================================================
     REALM III ASHEN BASTION: SPECTRAL GHOSTS, SPOOKY SCENERY & FORKED LIGHTNING
     ========================================================================== */

  _buildSpookyScenery(cfg, placements, rand) {
    const auraTex = createBuddhaAuraTexture();

    // Shared Dark Gothic Stone, Wrought Iron & Eerie Glow Materials
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x3b424a,
      roughness: 0.9,
      metalness: 0.08,
      flatShading: true
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: 0x262b31,
      roughness: 0.92,
      metalness: 0.1,
      flatShading: true
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x16191e,
      roughness: 0.55,
      metalness: 0.72
    });
    const voidBlackMat = new THREE.MeshBasicMaterial({ color: 0x05070a });
    const corpseFireMat = new THREE.MeshBasicMaterial({
      color: 0x6dffdb,
      transparent: true,
      opacity: 0.92
    });
    const pumpkinMat = new THREE.MeshStandardMaterial({
      color: 0xd96b1f,
      emissive: 0x6e2404,
      emissiveIntensity: 0.35,
      roughness: 0.62,
      metalness: 0.04
    });
    const pumpkinGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd266 });
    const wispAuraGreen = new THREE.SpriteMaterial({
      map: auraTex,
      color: 0x62ffd4,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const wispAuraAmber = new THREE.SpriteMaterial({
      map: auraTex,
      color: 0xffa63d,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Shared Spooky Scenery Geometries
    const slabGeo = new THREE.BoxGeometry(1.45, 2.5, 0.42);
    const slabTopGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.42, 12);
    slabTopGeo.rotateX(Math.PI * 0.5);
    const crossVertGeo = new THREE.BoxGeometry(0.42, 3.2, 0.36);
    const crossArmGeo = new THREE.BoxGeometry(1.75, 0.42, 0.36);
    const fencePostGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.3, 6);
    const fenceTipGeo = new THREE.ConeGeometry(0.14, 0.46, 5);
    const brazierPoleGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.4, 7);
    const brazierBowlGeo = new THREE.CylinderGeometry(1.05, 0.48, 0.85, 8);
    const flameConeGeo = new THREE.ConeGeometry(0.62, 1.85, 7);
    const wispOrbGeo = new THREE.SphereGeometry(0.32, 10, 8);
    const pumpkinGeo = new THREE.SphereGeometry(1.05, 14, 10);
    pumpkinGeo.scale(1.12, 0.86, 1.12);
    const pumpkinStemGeo = new THREE.CylinderGeometry(0.1, 0.18, 0.55, 6);
    const pumpkinEyeGeo = new THREE.ConeGeometry(0.16, 0.24, 3);
    const bellGeo = new THREE.CylinderGeometry(0.45, 0.92, 1.35, 10, 1, true);

    const makeTombstone = (isCross) => {
      const g = new THREE.Group();
      if (isCross) {
        const v = new THREE.Mesh(crossVertGeo, stoneMat);
        v.position.y = 1.5;
        const a = new THREE.Mesh(crossArmGeo, stoneMat);
        a.position.y = 2.25;
        v.castShadow = true;
        g.add(v, a);
      } else {
        const body = new THREE.Mesh(slabGeo, stoneMat);
        body.position.y = 1.15;
        const arch = new THREE.Mesh(slabTopGeo, stoneMat);
        arch.position.y = 2.4;
        body.castShadow = true;
        g.add(body, arch);
      }
      return g;
    };

    const makeGraveyard = () => {
      const g = new THREE.Group();
      const spots = [
        [-2.4, 0, -1.6, 0.14, -0.12, false],
        [0.0,  0, -2.2, -0.1, 0.08,  true],
        [2.5,  0, -1.3, 0.16, 0.14,  false],
        [-1.7, 0, 1.5, -0.14, -0.09, true],
        [1.9,  0, 1.8, 0.11, -0.15,  false]
      ];
      spots.forEach(([sx, sy, sz, rx, rz, isCross], k) => {
        const ts = makeTombstone(isCross);
        ts.position.set(sx, sy, sz);
        ts.rotation.set(rx, (k - 2) * 0.28, rz);
        ts.scale.setScalar(0.85 + (k % 3) * 0.18);
        g.add(ts);
      });
      // Eerie floating graveyard will-o'-the-wisp hovering between the stones
      const wisp = new THREE.Mesh(wispOrbGeo, corpseFireMat);
      wisp.position.set(0.2, 2.2, 0.1);
      const glow = new THREE.Sprite(wispAuraGreen);
      glow.position.copy(wisp.position);
      glow.scale.set(5.4, 5.4, 1);
      g.add(wisp, glow);
      this.wispLights.push({
        mesh: wisp,
        glow,
        baseY: 2.2,
        phase: rand() * Math.PI * 2,
        amp: 0.65,
        speed: 1.5 + rand() * 0.8,
        baseScale: 5.4
      });
      return g;
    };

    const makeCrypt = () => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.4, 6.4), darkStoneMat);
      base.position.y = 2.1;
      base.castShadow = true;
      g.add(base);

      // Pitched gothic gable roof
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 4.3, 2.6, 4), stoneMat);
      roof.rotation.y = Math.PI * 0.25;
      roof.scale.set(1.0, 1.0, 1.15);
      roof.position.y = 5.55;
      roof.castShadow = true;
      g.add(roof);

      // Recessed pitch-black arched crypt doorway
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.9, 0.35), voidBlackMat);
      door.position.set(0, 1.45, 3.12);
      g.add(door);

      // Flanking wrought-iron spiked fence posts + leaning gravestones
      [-3.4, -2.2, 2.2, 3.4].forEach((fx) => {
        const post = new THREE.Mesh(fencePostGeo, ironMat);
        post.position.set(fx, 1.15, 3.6);
        const tip = new THREE.Mesh(fenceTipGeo, ironMat);
        tip.position.set(fx, 2.45, 3.6);
        g.add(post, tip);
      });

      const ts = makeTombstone(true);
      ts.position.set(-4.2, 0, 1.4);
      ts.rotation.z = 0.14;
      g.add(ts);

      // Haunting cyan-green spirit lantern hovering in the crypt entrance
      const orb = new THREE.Mesh(wispOrbGeo, corpseFireMat);
      orb.position.set(0, 2.35, 3.65);
      const glow = new THREE.Sprite(wispAuraGreen);
      glow.position.copy(orb.position);
      glow.scale.set(6.8, 6.8, 1);
      g.add(orb, glow);
      this.wispLights.push({
        mesh: orb,
        glow,
        baseY: 2.35,
        phase: rand() * Math.PI * 2,
        amp: 0.38,
        speed: 1.8 + rand() * 0.7,
        baseScale: 6.8
      });
      return g;
    };

    const makeRuinedTower = () => {
      const g = new THREE.Group();
      // Crooked tapering gothic bell-spire turret (~20 units tall)
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.3, 12.5, 8), darkStoneMat);
      shaft.position.y = 6.1;
      shaft.rotation.z = 0.04;
      shaft.castShadow = true;
      g.add(shaft);

      // Belfry ledge + 4 corner stone pillars
      const ledge = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.45, 0.85, 8), stoneMat);
      ledge.position.set(0.25, 12.6, 0);
      g.add(ledge);

      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.2, 6), stoneMat);
        pil.position.set(0.25 + Math.cos(a) * 1.85, 15.0, Math.sin(a) * 1.85);
        g.add(pil);
      }

      // Hanging iron bell inside the belfry + eerie belfry spirit glow
      const bell = new THREE.Mesh(bellGeo, ironMat);
      bell.position.set(0.25, 15.3, 0);
      g.add(bell);
      const bGlow = new THREE.Sprite(wispAuraGreen);
      bGlow.position.set(0.25, 14.9, 0);
      bGlow.scale.set(8.5, 8.5, 1);
      g.add(bGlow);
      this.wispLights.push({
        mesh: bell,
        glow: bGlow,
        baseY: 15.3,
        phase: rand() * Math.PI * 2,
        amp: 0.15,
        speed: 2.2,
        baseScale: 8.5,
        isBell: true
      });

      // Steep pointed witches'-hat gothic spire roof + leaning iron lightning rod
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.9, 7.2, 8), darkStoneMat);
      spire.position.set(0.25, 20.6, 0);
      spire.rotation.z = -0.04;
      spire.castShadow = true;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 3.8, 6), ironMat);
      rod.position.set(0.12, 25.4, 0);
      rod.rotation.z = 0.08;
      g.add(spire, rod);
      return g;
    };

    const makeBrazier = () => {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(brazierPoleGeo, ironMat);
      pole.position.y = 2.2;
      const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
      bowl.position.y = 4.6;
      const flame = new THREE.Mesh(flameConeGeo, corpseFireMat);
      flame.position.y = 5.65;
      const glow = new THREE.Sprite(wispAuraGreen);
      glow.position.set(0, 5.75, 0);
      glow.scale.set(7.6, 7.6, 1);
      g.add(pole, bowl, flame, glow);
      this.wispLights.push({
        mesh: flame,
        glow,
        baseY: 5.65,
        phase: rand() * Math.PI * 2,
        amp: 0.18,
        speed: 5.5 + rand() * 3.0,
        baseScale: 7.6,
        isFlame: true
      });
      return g;
    };

    const makePumpkinLanterns = () => {
      const g = new THREE.Group();
      // Crooked wrought-iron graveyard lamppost + 3 eerie glowing jack-o'-lanterns!
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 6.2, 7), ironMat);
      post.position.y = 3.1;
      post.rotation.z = 0.08;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.18), ironMat);
      arm.position.set(0.9, 6.0, 0);
      const lamp = new THREE.Mesh(wispOrbGeo, pumpkinGlowMat);
      lamp.position.set(1.65, 5.45, 0);
      const lGlow = new THREE.Sprite(wispAuraAmber);
      lGlow.position.copy(lamp.position);
      lGlow.scale.set(6.5, 6.5, 1);
      g.add(post, arm, lamp, lGlow);
      this.wispLights.push({
        mesh: lamp,
        glow: lGlow,
        baseY: 5.45,
        phase: rand() * Math.PI * 2,
        amp: 0.12,
        speed: 4.0 + rand() * 2.5,
        baseScale: 6.5
      });

      [[-1.6, 0.8, 1.05], [1.4, 1.3, 0.85], [-0.2, -1.4, 0.92]].forEach(([px, pz, ps], k) => {
        const pg = new THREE.Group();
        pg.position.set(px, 0.82 * ps, pz);
        pg.rotation.y = (k - 1) * 0.9;
        pg.scale.setScalar(ps);
        const body = new THREE.Mesh(pumpkinGeo, pumpkinMat);
        const stem = new THREE.Mesh(pumpkinStemGeo, ironMat);
        stem.position.y = 0.96;
        stem.rotation.z = 0.22;
        const eyeL = new THREE.Mesh(pumpkinEyeGeo, pumpkinGlowMat);
        eyeL.position.set(-0.36, 0.18, 1.04);
        const eyeR = new THREE.Mesh(pumpkinEyeGeo, pumpkinGlowMat);
        eyeR.position.set(0.36, 0.18, 1.04);
        const grin = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.16, 0.12), pumpkinGlowMat);
        grin.position.set(0, -0.22, 1.05);
        pg.add(body, stem, eyeL, eyeR, grin);
        g.add(pg);
      });
      return g;
    };

    // Place grounded spooky monuments across the basalt islands!
    placements.forEach((p) => {
      let obj;
      if (p.kind === 'tower') obj = makeRuinedTower();
      else if (p.kind === 'crypt') obj = makeCrypt();
      else if (p.kind === 'graveyard') obj = makeGraveyard();
      else if (p.kind === 'brazier') obj = makeBrazier();
      else obj = makePumpkinLanterns();

      obj.position.set(p.x, p.y, p.z);
      obj.rotation.y = p.rotY;
      obj.scale.setScalar(p.kind === 'tower' ? p.scale * 0.95 : p.scale * 1.15);
      this.root.add(obj);
    });

    // =========================================================================
    // 16 FLOATING TRANSLUCENT SPECTRAL GHOSTS (Fresnel Phantom Shader!)
    // =========================================================================
    const ghostPts = [
      new THREE.Vector2(1.48, -3.5),
      new THREE.Vector2(1.22, -2.0),
      new THREE.Vector2(0.95, -0.6),
      new THREE.Vector2(0.78,  0.85),
      new THREE.Vector2(0.76,  1.65),
      new THREE.Vector2(0.58,  2.28),
      new THREE.Vector2(0.28,  2.62),
      new THREE.Vector2(0.01,  2.72)
    ];
    const ghostShroudGeo = new THREE.LatheGeometry(ghostPts, 28);
    const gsp = ghostShroudGeo.attributes.position;
    for (let i = 0; i < gsp.count; i++) {
      const vx = gsp.getX(i), vy = gsp.getY(i), vz = gsp.getZ(i);
      const ang = Math.atan2(vz, vx);
      const hemFrac = clamp((0.6 - vy) / 4.1, 0, 1);
      // Ragged pointed spectral tatters along the ghostly hem & eerie backward drift
      const tatter = hemFrac * (0.65 * Math.sin(ang * 7.0) + 0.3 * Math.cos(ang * 11.0));
      const billow = 1.0 + hemFrac * 0.14 * Math.cos(ang * 5.0);
      const trailZ = -hemFrac * hemFrac * 0.95;
      gsp.setXYZ(i, vx * billow, vy + tatter, vz * billow + trailZ);
    }
    ghostShroudGeo.computeVertexNormals();

    const ghostArmCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.62, 1.35, 0.05),
      new THREE.Vector3(-1.18, 1.15, 0.72),
      new THREE.Vector3(-0.88, 1.38, 1.55)
    ]);
    const ghostArmCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.62, 1.35, 0.05),
      new THREE.Vector3(1.18, 1.15, 0.72),
      new THREE.Vector3(0.88, 1.38, 1.55)
    ]);
    const ghostArmLGeo = new THREE.TubeGeometry(ghostArmCurveL, 12, 0.19, 8, false);
    const ghostArmRGeo = new THREE.TubeGeometry(ghostArmCurveR, 12, 0.19, 8, false);
    const hoodVoidGeo = new THREE.SphereGeometry(0.46, 12, 10);
    const ghostEyeGeo = new THREE.SphereGeometry(0.115, 8, 8);

    this.ghostUniforms = {
      uTime: { value: 0 },
      uFogColor: { value: new THREE.Color(cfg.fogColor) },
      uFogDensity: { value: cfg.fogDensity * 0.7 }
    };

    const ghostShroudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: this.ghostUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying float vLocalY;
        varying float vFogDepth;
        void main() {
          vLocalY = position.y;
          vec3 p = position;
          float waveAmp = smoothstep(1.2, -3.5, p.y);
          p.x += sin(uTime * 3.2 + p.y * 1.9 + p.z * 1.4) * 0.24 * waveAmp;
          p.z += cos(uTime * 2.6 + p.y * 1.6 + p.x * 1.3) * 0.28 * waveAmp;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vec4 mv = viewMatrix * wp;
          vFogDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying float vLocalY;
        varying float vFogDepth;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(max(0.0, 1.0 - abs(dot(N, V))), 1.75);
          float hemFade = smoothstep(-3.65, -0.9, vLocalY);
          float pulse = 0.86 + 0.14 * sin(uTime * 2.4 + vLocalY * 1.5);

          vec3 coreCol = vec3(0.58, 0.86, 0.94);
          vec3 edgeCol = vec3(0.84, 1.0, 0.98);
          vec3 col = mix(coreCol, edgeCol, fresnel) * (1.05 + fresnel * 0.55) * pulse;

          float fogF = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogF * 0.45, 0.0, 0.55));
          float alpha = (0.24 + fresnel * 0.66) * hemFade * (1.0 - fogF * 0.35);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const ghostEyeMat = new THREE.MeshBasicMaterial({ color: 0xb8fff5 });
    const ghostAuraMat = new THREE.SpriteMaterial({
      map: auraTex,
      color: 0x8ef2ff,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const createGhostRig = () => {
      const rootG = new THREE.Group();
      const bodyTilt = new THREE.Group();
      rootG.add(bodyTilt);

      const shroud = new THREE.Mesh(ghostShroudGeo, ghostShroudMat);
      const armL = new THREE.Mesh(ghostArmLGeo, ghostShroudMat);
      const armR = new THREE.Mesh(ghostArmRGeo, ghostShroudMat);
      const hoodVoid = new THREE.Mesh(hoodVoidGeo, voidBlackMat);
      hoodVoid.position.set(0, 1.95, 0.24);
      const eyeL = new THREE.Mesh(ghostEyeGeo, ghostEyeMat);
      eyeL.position.set(-0.17, 2.0, 0.66);
      const eyeR = new THREE.Mesh(ghostEyeGeo, ghostEyeMat);
      eyeR.position.set(0.17, 2.0, 0.66);
      const aura = new THREE.Sprite(ghostAuraMat);
      aura.position.set(0, 0.8, 0);
      aura.scale.set(6.5, 8.2, 1);

      bodyTilt.add(shroud, armL, armR, hoodVoid, eyeL, eyeR, aura);
      return { rootG, bodyTilt };
    };

    const ghostOrbits = [
      { cx: 0,    cy: 56,  cz: 0,    rx: 76,  rz: 72,  ampY: 11, spd: 0.16, dir:  1, s: 1.95 },
      { cx: 0,    cy: 72,  cz: -15,  rx: 108, rz: 96,  ampY: 14, spd: 0.13, dir: -1, s: 2.20 },
      { cx: 52,   cy: 64,  cz: -68,  rx: 94,  rz: 86,  ampY: 12, spd: 0.15, dir:  1, s: 2.05 },
      { cx: -64,  cy: 78,  cz: -56,  rx: 102, rz: 92,  ampY: 13, spd: 0.14, dir: -1, s: 2.15 },
      { cx: 88,   cy: 54,  cz: 74,   rx: 84,  rz: 78,  ampY: 10, spd: 0.17, dir:  1, s: 1.85 },
      { cx: -86,  cy: 60,  cz: 82,   rx: 88,  rz: 84,  ampY: 11, spd: 0.16, dir: -1, s: 1.90 },
      { cx: 0,    cy: 108, cz: -40,  rx: 155, rz: 132, ampY: 16, spd: 0.11, dir:  1, s: 2.45 },
      { cx: 145,  cy: 86,  cz: -110, rx: 88,  rz: 78,  ampY: 14, spd: 0.15, dir: -1, s: 2.10 },
      { cx: -152, cy: 96,  cz: -112, rx: 92,  rz: 84,  ampY: 15, spd: 0.14, dir:  1, s: 2.15 },
      { cx: 138,  cy: 72,  cz: 136,  rx: 82,  rz: 74,  ampY: 12, spd: 0.16, dir: -1, s: 1.95 },
      { cx: -146, cy: 76,  cz: 134,  rx: 86,  rz: 78,  ampY: 13, spd: 0.15, dir:  1, s: 2.00 },
      { cx: 0,    cy: 92,  cz: -185, rx: 104, rz: 88,  ampY: 14, spd: 0.14, dir: -1, s: 2.25 }
    ];

    ghostOrbits.forEach((sp, i) => {
      const rig = createGhostRig();
      rig.rootG.scale.setScalar(sp.s);
      const initPhase = (i / ghostOrbits.length) * Math.PI * 2 + rand() * 0.7;
      const fig8 = i % 3 === 1;
      const spd = sp.spd * sp.dir;
      const ix = fig8 ? sp.cx + Math.sin(initPhase) * sp.rx : sp.cx + Math.cos(initPhase) * sp.rx;
      const iz = fig8 ? sp.cz + Math.sin(initPhase * 2.0) * (sp.rz * 0.56) : sp.cz + Math.sin(initPhase) * sp.rz;
      const ivx = fig8 ? Math.cos(initPhase) * sp.rx * spd : -Math.sin(initPhase) * sp.rx * spd;
      const ivz = fig8 ? Math.cos(initPhase * 2.0) * 2.0 * (sp.rz * 0.56) * spd : Math.cos(initPhase) * sp.rz * spd;
      rig.rootG.position.set(ix, sp.cy + Math.sin(initPhase * 2.0) * sp.ampY, iz);
      rig.rootG.rotation.y = Math.atan2(ivx, ivz);
      this.root.add(rig.rootG);
      this.ghosts.push({
        mode: 'drift',
        ...rig,
        cx: sp.cx,
        cy: sp.cy,
        cz: sp.cz,
        rx: sp.rx,
        rz: sp.rz,
        ampY: sp.ampY,
        speed: spd,
        phase: initPhase,
        fig8
      });
    });

    // 4 Haunting Island Graveyard Wraiths hovering eerily over dark basalt monoliths
    const buddhaIdx = cfg.buddhaStyle ? cfg.buddhaStyle.islandIdx : 4;
    [0, 1, 2, 5].filter((id) => id < this.islandSpecs.length && id !== buddhaIdx).forEach((islIdx, k) => {
      const spec = this.islandSpecs[islIdx];
      const rig = createGhostRig();
      const bx = spec.x + (k % 2 === 0 ? 5 : -5);
      const by = spec.y + spec.r * 0.16 + 14.5;
      const bz = spec.z + (k % 2 === 0 ? -4 : 4);
      const baseYaw = Math.atan2(-bx, -bz);
      rig.rootG.position.set(bx, by, bz);
      rig.rootG.rotation.y = baseYaw;
      rig.rootG.scale.setScalar(2.35);
      this.root.add(rig.rootG);
      this.ghosts.push({
        mode: 'haunt',
        ...rig,
        basePos: new THREE.Vector3(bx, by, bz),
        baseYaw,
        ampY: 3.2,
        bobSpeed: 0.72 + k * 0.11,
        phase: rand() * Math.PI * 2
      });
    });

    // =========================================================================
    // 18 CIRCLING BLACK RAVENS WHEELING ABOVE THE STORMY MONOLITHS
    // =========================================================================
    const ravenMat = new THREE.MeshStandardMaterial({
      color: 0x0b0d12,
      roughness: 0.6,
      metalness: 0.15,
      side: THREE.DoubleSide
    });
    const ravenBodyGeo = new THREE.ConeGeometry(0.28, 1.45, 6);
    ravenBodyGeo.rotateX(Math.PI * 0.5);
    const ravenWingRGeo = new THREE.BufferGeometry();
    ravenWingRGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([
        0, 0, 0.25,   1.35, 0.1, -0.05,   0, 0, -0.35,
        1.35, 0.1, -0.05,   2.15, -0.08, -0.45,   0, 0, -0.35
      ], 3)
    );
    ravenWingRGeo.computeVertexNormals();
    const ravenWingLGeo = new THREE.BufferGeometry();
    ravenWingLGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([
        0, 0, 0.25,   0, 0, -0.35,   -1.35, 0.1, -0.05,
        -1.35, 0.1, -0.05,   0, 0, -0.35,   -2.15, -0.08, -0.45
      ], 3)
    );
    ravenWingLGeo.computeVertexNormals();

    const flockCenters = [
      { cx: 0,    cy: 42,  cz: 0,    r: 42 },
      { cx: 122,  cy: 78,  cz: -68,  r: 36 },
      { cx: -125, cy: 84,  cz: -72,  r: 38 }
    ];
    flockCenters.forEach((fc, fIdx) => {
      for (let k = 0; k < 6; k++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(ravenBodyGeo, ravenMat);
        const wR = new THREE.Mesh(ravenWingRGeo, ravenMat);
        const wL = new THREE.Mesh(ravenWingLGeo, ravenMat);
        g.add(body, wR, wL);
        g.scale.setScalar(1.05 + rand() * 0.45);
        this.root.add(g);
        this.ravens.push({
          group: g,
          wL,
          wR,
          cx: fc.cx + (rand() - 0.5) * 14,
          cy: fc.cy + (rand() - 0.5) * 18,
          cz: fc.cz + (rand() - 0.5) * 14,
          r: fc.r + (rand() - 0.5) * 16,
          speed: (0.48 + rand() * 0.26) * (fIdx % 2 === 0 ? 1 : -1),
          phase: (k / 6) * Math.PI * 2 + rand() * 0.6,
          flapSpeed: 6.8 + rand() * 2.8,
          flapPhase: rand() * Math.PI * 2
        });
      }
    });
  }

  _buildStormLightning(cfg) {
    // 2 Reusable 3D Jagged Forked Lightning Bolt Rigs (thick crossed additive ribbons + cloud-flash halo!)
    const auraTex = createBuddhaAuraTexture();
    const MAX_SEGS = 96; // main trunk + 5 jagged forked sub-branches
    // Each segment uses 2 crossed quads (4 triangles = 12 verts) so bolts stay visibly thick from every camera angle!
    const VERTS_PER_SEG = 12;

    for (let b = 0; b < 2; b++) {
      const group = new THREE.Group();
      group.visible = false;

      const coreGeo = new THREE.BufferGeometry();
      coreGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_SEGS * VERTS_PER_SEG * 3), 3));
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xf4fcff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.frustumCulled = false;

      const glowGeo = new THREE.BufferGeometry();
      glowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_SEGS * VERTS_PER_SEG * 3), 3));
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0x6cd8ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const glowMesh = new THREE.Mesh(glowGeo, glowMat);
      glowMesh.frustumCulled = false;

      const flashMat = new THREE.SpriteMaterial({
        map: auraTex,
        color: 0xc4eeff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const cloudFlash = new THREE.Sprite(flashMat);
      cloudFlash.scale.set(220, 145, 1);

      group.add(glowMesh, coreMesh, cloudFlash);
      this.root.add(group);
      this.lightningBolts.push({
        group,
        coreGeo,
        coreMat,
        glowGeo,
        glowMat,
        cloudFlash,
        flashMat,
        maxSegs: MAX_SEGS,
        age: 99,
        duration: 0.56,
        active: false
      });
    }
  }

  _triggerLightningBolt(bolt, originX, originZ) {
    const startY = 248 + Math.random() * 44;
    const endY = -36;
    const segs = [];

    // 1. Build jagged main cloud-to-abyss lightning trunk
    const trunkSteps = 22;
    let cx = originX;
    let cy = startY;
    let cz = originZ;
    const driftX = (Math.random() - 0.5) * 85;
    const driftZ = (Math.random() - 0.5) * 85;

    for (let i = 1; i <= trunkSteps; i++) {
      const t = i / trunkSteps;
      const nx = originX + driftX * t + (Math.random() - 0.5) * 24;
      const ny = lerp(startY, endY, t) + (Math.random() - 0.5) * 4;
      const nz = originZ + driftZ * t + (Math.random() - 0.5) * 24;
      const w = lerp(2.15, 0.72, t);
      segs.push([cx, cy, cz, nx, ny, nz, w]);

      // Spawn 5 dramatic jagged forked sub-branches along the mid/upper trunk
      if (i >= 3 && i <= 15 && i % 3 === 0) {
        let bx = nx, by = ny, bz = nz;
        const bAng = Math.random() * Math.PI * 2;
        const bStepX = Math.cos(bAng) * (10 + Math.random() * 11);
        const bStepZ = Math.sin(bAng) * (10 + Math.random() * 11);
        const bSteps = 5 + Math.floor(Math.random() * 4);
        for (let k = 1; k <= bSteps; k++) {
          const bt = k / bSteps;
          const nbx = bx + bStepX + (Math.random() - 0.5) * 14;
          const nby = by - (11 + Math.random() * 12);
          const nbz = bz + bStepZ + (Math.random() - 0.5) * 14;
          segs.push([bx, by, bz, nbx, nby, nbz, w * (0.58 - bt * 0.36)]);
          bx = nbx; by = nby; bz = nbz;
        }
      }
      cx = nx; cy = ny; cz = nz;
    }

    // Write crossed additive ribbons into both core & wide outer glow buffers
    const writeRibbons = (arr, widthMult) => {
      let ptr = 0;
      const count = Math.min(segs.length, bolt.maxSegs);
      for (let i = 0; i < count; i++) {
        const [x0, y0, z0, x1, y1, z1, baseW] = segs[i];
        const hw = baseW * widthMult;
        // Quad A (X-spread)
        arr[ptr++] = x0 - hw; arr[ptr++] = y0; arr[ptr++] = z0;
        arr[ptr++] = x0 + hw; arr[ptr++] = y0; arr[ptr++] = z0;
        arr[ptr++] = x1 + hw; arr[ptr++] = y1; arr[ptr++] = z1;
        arr[ptr++] = x0 - hw; arr[ptr++] = y0; arr[ptr++] = z0;
        arr[ptr++] = x1 + hw; arr[ptr++] = y1; arr[ptr++] = z1;
        arr[ptr++] = x1 - hw; arr[ptr++] = y1; arr[ptr++] = z1;
        // Quad B (Z-spread, orthogonal so bolt stays bright from every compass angle)
        arr[ptr++] = x0; arr[ptr++] = y0; arr[ptr++] = z0 - hw;
        arr[ptr++] = x0; arr[ptr++] = y0; arr[ptr++] = z0 + hw;
        arr[ptr++] = x1; arr[ptr++] = y1; arr[ptr++] = z1 + hw;
        arr[ptr++] = x0; arr[ptr++] = y0; arr[ptr++] = z0 - hw;
        arr[ptr++] = x1; arr[ptr++] = y1; arr[ptr++] = z1 + hw;
        arr[ptr++] = x1; arr[ptr++] = y1; arr[ptr++] = z1 - hw;
      }
      return count * 12;
    };

    const coreCount = writeRibbons(bolt.coreGeo.attributes.position.array, 0.72);
    const glowCount = writeRibbons(bolt.glowGeo.attributes.position.array, 2.35);
    bolt.coreGeo.setDrawRange(0, coreCount);
    bolt.glowGeo.setDrawRange(0, glowCount);
    bolt.coreGeo.attributes.position.needsUpdate = true;
    bolt.glowGeo.attributes.position.needsUpdate = true;

    bolt.cloudFlash.position.set(originX, startY - 6, originZ);
    bolt.age = 0;
    bolt.duration = 0.48 + Math.random() * 0.24;
    bolt.active = true;
    bolt.group.visible = true;
  }

  /* ==========================================================================
     REALM IV SATURNINE DRIFT: OCCASIONAL STREAKING COSMIC COMETS
     ========================================================================== */

  _buildCosmicComets(cfg, rand) {
    const auraTex = createBuddhaAuraTexture();
    const coreGeo = new THREE.IcosahedronGeometry(3.2, 1);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xf4fcff });
    const comaMat = new THREE.SpriteMaterial({
      map: auraTex,
      color: 0xa6f4ff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const moteGeo = new THREE.OctahedronGeometry(0.65, 0);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xdafaff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Tapered luminous comet-tail ribbon extending from z = 0 (head) to z = -length (tail tip)
    const buildTailRibbonGeo = (length, headW, tailW) => {
      const segs = 28;
      const pos = [];
      const uvs = [];
      const idx = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs; // 0 = bright head, 1 = dissolving tip
        const z = -t * length;
        const hw = lerp(headW, tailW, Math.pow(t, 0.72)) * 0.5;
        pos.push(-hw, 0, z, hw, 0, z);
        uvs.push(t, 0, t, 1);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      return g;
    };

    const ionGeoH = buildTailRibbonGeo(210, 5.2, 22.0);
    const ionGeoV = buildTailRibbonGeo(210, 5.2, 22.0);
    ionGeoV.rotateZ(Math.PI * 0.5);

    const dustGeoH = buildTailRibbonGeo(165, 7.5, 36.0);
    const dustGeoV = buildTailRibbonGeo(165, 7.5, 36.0);
    dustGeoV.rotateZ(Math.PI * 0.5);

    const makeTailMat = (colHead, colMid, maxAlpha) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uFade: { value: 1.0 },
          uColHead: { value: new THREE.Color(colHead) },
          uColMid: { value: new THREE.Color(colMid) },
          uMaxAlpha: { value: maxAlpha }
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uFade;
          uniform vec3 uColHead;
          uniform vec3 uColMid;
          uniform float uMaxAlpha;
          varying vec2 vUv;
          void main() {
            float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
            float coreBeam = pow(max(0.0, across), 1.75);
            float along = pow(max(0.0, 1.0 - vUv.x), 1.65) * smoothstep(0.0, 0.035, vUv.x);
            float stream = 0.84 + 0.16 * sin(vUv.x * 26.0 - uTime * 7.5 + vUv.y * 6.0);
            vec3 col = mix(uColHead, uColMid, smoothstep(0.0, 0.65, vUv.x));
            float alpha = coreBeam * along * stream * uMaxAlpha * uFade;
            if (alpha < 0.003) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `
      });

    for (let i = 0; i < 2; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const core = new THREE.Mesh(coreGeo, coreMat);
      const coma = new THREE.Sprite(comaMat.clone());
      coma.scale.set(36, 36, 1);

      const ionMat = makeTailMat(0xffffff, 0x45d8ff, 0.85);
      const dustMat = makeTailMat(0xfff5d6, 0x7acbff, 0.44);

      const ionH = new THREE.Mesh(ionGeoH, ionMat);
      const ionV = new THREE.Mesh(ionGeoV, ionMat);
      const dustGroup = new THREE.Group();
      dustGroup.rotation.y = 0.11; // Realistic subtle solar-wind angle between ion & dust tails!
      dustGroup.rotation.x = 0.04;
      dustGroup.add(new THREE.Mesh(dustGeoH, dustMat), new THREE.Mesh(dustGeoV, dustMat));

      // Sparkling trailing coma motes
      const motes = [];
      for (let m = 0; m < 16; m++) {
        const mt = new THREE.Mesh(moteGeo, moteMat);
        const frac = (m + 1) / 17;
        const spread = 2.0 + frac * 11.0;
        mt.position.set(
          (rand() - 0.5) * spread,
          (rand() - 0.5) * spread,
          -6 - frac * 145
        );
        mt.scale.setScalar((1.0 - frac * 0.65) * (0.7 + rand() * 0.7));
        group.add(mt);
        motes.push(mt);
      }

      group.add(core, coma, ionH, ionV, dustGroup);
      this.root.add(group);

      this.comets.push({
        group,
        coma,
        ionMat,
        dustMat,
        motes,
        startPos: new THREE.Vector3(),
        endPos: new THREE.Vector3(),
        active: false,
        age: 0,
        duration: 12,
        cooldown: i === 0 ? 2.2 : 11.5 + rand() * 6.5 // First comet graces the sky quickly, second staggered organically!
      });
    }
  }

  _launchComet(c, birdPos) {
    // Sweeping overhead diagonal trajectory across the deep-space sky dome
    const skyAngle = Math.random() * Math.PI * 2;
    const travelYaw = skyAngle + Math.PI * (0.55 + Math.random() * 0.35);
    const passDist = 175 + Math.random() * 240;
    const midX = (birdPos ? birdPos.x * 0.35 : 0) + Math.cos(skyAngle) * passDist;
    const midZ = (birdPos ? birdPos.z * 0.35 : 0) + Math.sin(skyAngle) * passDist;
    const midY = 165 + Math.random() * 145;

    const halfSpan = 560 + Math.random() * 180;
    const dx = Math.cos(travelYaw) * halfSpan;
    const dz = Math.sin(travelYaw) * halfSpan;
    const dy = (Math.random() - 0.5) * 140;

    c.startPos.set(midX - dx, midY - dy, midZ - dz);
    c.endPos.set(midX + dx, midY + dy, midZ + dz);
    c.duration = 10.5 + Math.random() * 5.5;
    c.age = 0;
    c.active = true;
    c.group.position.copy(c.startPos);
    c.group.lookAt(c.endPos);
    c.group.scale.setScalar(0.85 + Math.random() * 0.5);
    c.group.visible = true;
  }

  isClearOfIslands(x, y, z, pad) {
    for (let i = 0; i < this.islandColliders.length; i++) {
      const c = this.islandColliders[i];
      const dx = (x - c.x) / (c.rx + pad);
      const dy = (y - c.y) / (c.ry + pad);
      const dz = (z - c.z) / (c.rz + pad);
      if (dx * dx + dy * dy + dz * dz < 1.0) return false;
    }
    for (let i = 0; i < this.balloons.length; i++) {
      const b = this.balloons[i];
      const bx = b.basePos.x;
      const by = b.basePos.y + b.envOffsetY;
      const bz = b.basePos.z;
      const r = b.envRadius + pad + 4;
      const dx = x - bx, dy = y - by, dz = z - bz;
      if (dx * dx + dy * dy + dz * dz < r * r) return false;
    }
    return true;
  }

  update(dt, elapsed, birdPos, sunLight, sound, camera) {
    if (!this.levelCfg) return;
    if (this.skyMat) this.skyMat.uniforms.uTime.value = elapsed;
    if (this.seaUniforms) this.seaUniforms.uTime.value = elapsed;
    if (this.cloudUniforms) this.cloudUniforms.uTime.value = elapsed;
    if (this.windRibbonUniforms) this.windRibbonUniforms.uTime.value = elapsed;
    if (this.thermalUniforms) this.thermalUniforms.uTime.value = elapsed;
    if (this.weatherUniforms) {
      this.weatherUniforms.uTime.value = elapsed;
      this.weatherUniforms.uCenter.value.copy(birdPos);
    }

    for (let i = 0; i < this.waterfalls.length; i++) {
      this.waterfalls[i].uTime.value = elapsed;
    }

    for (let i = 0; i < this.floatingRocks.length; i++) {
      const fr = this.floatingRocks[i];
      fr.mesh.position.y = fr.baseY + Math.sin(elapsed * fr.speed + fr.phase) * fr.amp;
      fr.mesh.rotation.y += dt * 0.08;
    }

    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 720) c.group.position.x = -720;
    }

    // Clouds and bubbles share renderOrder = 0 so Three.js's built-in per-frame painter sort
    // accurately interleaves individual cloud puffs and spheres back-to-front by camera depth!

    for (let i = 0; i < this.rotatingProps.length; i++) {
      const rp = this.rotatingProps[i];
      if (rp.speedY) rp.obj.rotation.y += rp.speedY * dt;
      if (rp.speedZ) rp.obj.rotation.z += rp.speedZ * dt;
    }

    for (let i = 0; i < this.emissivePulses.length; i++) {
      const ep = this.emissivePulses[i];
      ep.mat.emissiveIntensity = ep.base + Math.sin(elapsed * ep.speed + ep.phase) * ep.amp;
    }

    // Serene subtle halo & meditation orb shimmer on each realm's landscape Buddha
    if (this.buddhaLandmark) {
      const bl = this.buddhaLandmark;
      bl.haloGroup.rotation.z = Math.sin(elapsed * 0.25) * 0.14;
      const orbY = (bl.orbBaseY || 6.08) + Math.sin(elapsed * 1.8) * 0.12;
      bl.orbMesh.position.y = orbY;
      if (bl.orbAura) bl.orbAura.position.y = orbY;
    }

    // Floating Hot Air Balloons: calm sky bobbing, burner flicker & elastic bounce wobble!
    for (let i = 0; i < this.balloons.length; i++) {
      const b = this.balloons[i];
      if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - dt);

      const bobPhase = elapsed * b.bobSpeed + b.phase;
      const driftPhase = elapsed * b.driftSpeed + b.phase * 1.3;
      b.group.position.set(
        b.basePos.x + Math.cos(driftPhase) * b.driftRadius,
        b.basePos.y + Math.sin(bobPhase) * b.bobAmp,
        b.basePos.z + Math.sin(driftPhase) * b.driftRadius
      );
      b.group.rotation.y += b.spinSpeed * dt;
      b.group.rotation.z = Math.sin(bobPhase * 0.7) * 0.032;
      b.group.rotation.x = Math.cos(bobPhase * 0.55) * 0.025;

      // Burner flame flares gently brighter while rising
      const climbFlare = 0.72 + Math.max(0, Math.cos(bobPhase)) * 0.52 + Math.sin(elapsed * 24 + i) * 0.12;
      b.flameMesh.scale.set(0.85 + climbFlare * 0.2, climbFlare, 0.85 + climbFlare * 0.2);

      // Elastic squash-and-stretch boing animation after the bird bounces off the balloon!
      if (b.wobble > 0.005) {
        b.wobblePhase += dt * 16.5;
        b.wobble *= Math.exp(-3.4 * dt);
        const sWave = Math.sin(b.wobblePhase) * b.wobble * 0.14;
        b.envMesh.scale.set(1 + sWave, 1 - sWave * 0.85, 1 + sWave);
      } else if (b.envMesh.scale.x !== 1) {
        b.envMesh.scale.set(1, 1, 1);
      }
    }

    // Realm II Prism Dreamscape: Giant Floating Blossoms gently bobbing, breathing & shimmering!
    for (let i = 0; i < this.giantFlowers.length; i++) {
      const fl = this.giantFlowers[i];
      const bobT = elapsed * fl.bobSpeed + fl.phase;
      const driftT = elapsed * fl.driftSpeed + fl.phase * 1.4;
      fl.group.position.set(
        fl.basePos.x + Math.cos(driftT) * fl.driftRadius,
        fl.basePos.y + Math.sin(bobT) * fl.bobAmp,
        fl.basePos.z + Math.sin(driftT) * fl.driftRadius
      );
      fl.body.rotation.y += fl.spinY * dt;
      fl.body.rotation.x = fl.baseTiltX + Math.sin(bobT * 0.72) * 0.055;
      fl.body.rotation.z = fl.baseTiltZ + Math.cos(bobT * 0.58) * 0.055;

      // Living organic petal bloom-breathing wave from outer petals inward
      const breathBase = elapsed * fl.breathSpeed + fl.phase;
      for (let w = 0; w < fl.breathingWhorls.length; w++) {
        const wh = fl.breathingWhorls[w];
        const deltaPitch = Math.sin(breathBase - wh.phaseOff) * wh.amp;
        for (let p = 0; p < wh.petals.length; p++) {
          const pet = wh.petals[p];
          pet.rotation.x = pet.userData.basePitchX + deltaPitch;
        }
      }

      // Soft pulsing nectar aura & gently rising/orbiting golden pollen motes
      const pulse = 0.88 + 0.14 * Math.sin(elapsed * 1.65 + fl.phase);
      fl.auraSprite.scale.set(14.5 * pulse, 14.5 * pulse, 1);
      fl.auraMat.opacity = 0.44 + 0.16 * Math.sin(elapsed * 1.65 + fl.phase);
      fl.pollenGroup.rotation.y -= dt * 0.42;
      for (let m = 0; m < fl.pollenMotes.length; m++) {
        const pm = fl.pollenMotes[m];
        pm.mesh.position.y = pm.baseY + Math.sin(elapsed * 1.35 + pm.phase + fl.phase) * 0.85;
        pm.mesh.rotation.y += dt * 1.4;
      }
    }

    // Realm VI: Shimmering Rainbows, Dreamy Floating Giant Candies & Soaring Celestial Angels!
    for (let i = 0; i < this.rainbowUniforms.length; i++) {
      this.rainbowUniforms[i].uTime.value = elapsed;
    }

    for (let i = 0; i < this.floatingCandies.length; i++) {
      const fc = this.floatingCandies[i];
      fc.group.position.y = fc.basePos.y + Math.sin(elapsed * fc.bobSpeed + fc.phase) * fc.bobAmp;
      fc.group.rotation.y += fc.spinY * dt;
      fc.group.rotation.z += fc.spinZ * dt;
    }

    for (let i = 0; i < this.angels.length; i++) {
      const a = this.angels[i];
      const flap = Math.sin(elapsed * a.flapSpeed + a.flapPhase);

      if (a.mode === 'soar') {
        const t = elapsed * a.speed + a.phase;
        let x, z, vx, vz;
        if (a.fig8) {
          x = a.cx + Math.sin(t) * a.rx;
          z = a.cz + Math.sin(t * 2.0) * (a.rz * 0.56);
          vx = Math.cos(t) * a.rx * a.speed;
          vz = Math.cos(t * 2.0) * 2.0 * (a.rz * 0.56) * a.speed;
        } else {
          x = a.cx + Math.cos(t) * a.rx;
          z = a.cz + Math.sin(t) * a.rz;
          vx = -Math.sin(t) * a.rx * a.speed;
          vz = Math.cos(t) * a.rz * a.speed;
        }
        const y = a.cy + Math.sin(t * 1.5 + a.phase) * a.ampY;
        a.rootG.position.set(x, y, z);
        a.rootG.rotation.y = Math.atan2(vx, vz);

        const bank = a.fig8 ? Math.sin(t * 2.0) * 0.24 : (a.speed > 0 ? -0.2 : 0.2);
        a.bodyTilt.rotation.z = bank;
        a.bodyTilt.rotation.x = 0.36 + Math.cos(t * 1.5 + a.phase) * 0.08;

        const sweep = 0.32 + flap * 0.34;
        a.rightWing.rotation.y = -sweep;
        a.leftWing.rotation.y = sweep;
        a.rightWing.rotation.z = flap * 0.25;
        a.leftWing.rotation.z = -flap * 0.25;
      } else {
        const bob = Math.sin(elapsed * a.bobSpeed + a.phase);
        a.rootG.position.y = a.basePos.y + bob * a.ampY;
        a.rootG.rotation.y = a.baseYaw + Math.sin(elapsed * 0.35 + a.phase) * 0.14;
        a.bodyTilt.rotation.x = 0.06 + bob * 0.04;

        const sweep = 0.26 + flap * 0.2;
        a.rightWing.rotation.y = -sweep;
        a.leftWing.rotation.y = sweep;
        a.rightWing.rotation.z = flap * 0.14;
        a.leftWing.rotation.z = -flap * 0.14;
      }

      if (a.halo) {
        a.halo.position.y = 3.06 + Math.sin(elapsed * 2.2 + a.phase) * 0.06;
      }
    }

    // Realm III Ashen Bastion: Drifting Spectral Ghosts, Circling Ravens & Flickering Spooky Lights!
    if (this.ghostUniforms) {
      this.ghostUniforms.uTime.value = elapsed;
    }

    for (let i = 0; i < this.ghosts.length; i++) {
      const gh = this.ghosts[i];
      if (gh.mode === 'drift') {
        const t = elapsed * gh.speed + gh.phase;
        let x, z, vx, vz;
        if (gh.fig8) {
          x = gh.cx + Math.sin(t) * gh.rx;
          z = gh.cz + Math.sin(t * 2.0) * (gh.rz * 0.56);
          vx = Math.cos(t) * gh.rx * gh.speed;
          vz = Math.cos(t * 2.0) * 2.0 * (gh.rz * 0.56) * gh.speed;
        } else {
          x = gh.cx + Math.cos(t) * gh.rx;
          z = gh.cz + Math.sin(t) * gh.rz;
          vx = -Math.sin(t) * gh.rx * gh.speed;
          vz = Math.cos(t) * gh.rz * gh.speed;
        }
        const y = gh.cy + Math.sin(t * 1.8 + gh.phase) * gh.ampY;
        gh.rootG.position.set(x, y, z);
        gh.rootG.rotation.y = Math.atan2(vx, vz);
        gh.bodyTilt.rotation.x = 0.28 + Math.sin(elapsed * 1.4 + gh.phase) * 0.1;
        gh.bodyTilt.rotation.z = Math.sin(elapsed * 1.1 + gh.phase) * 0.12;
      } else {
        const bob = Math.sin(elapsed * gh.bobSpeed + gh.phase);
        gh.rootG.position.y = gh.basePos.y + bob * gh.ampY;
        gh.rootG.rotation.y = gh.baseYaw + Math.sin(elapsed * 0.45 + gh.phase) * 0.35;
        gh.bodyTilt.rotation.x = 0.12 + bob * 0.08;
        gh.bodyTilt.rotation.z = Math.cos(elapsed * 0.9 + gh.phase) * 0.1;
      }
    }

    for (let i = 0; i < this.ravens.length; i++) {
      const rv = this.ravens[i];
      const t = elapsed * rv.speed + rv.phase;
      const x = rv.cx + Math.cos(t) * rv.r;
      const z = rv.cz + Math.sin(t) * rv.r;
      const y = rv.cy + Math.sin(t * 2.2 + rv.phase) * 4.5;
      const vx = -Math.sin(t) * rv.r * rv.speed;
      const vz = Math.cos(t) * rv.r * rv.speed;
      rv.group.position.set(x, y, z);
      rv.group.rotation.y = Math.atan2(vx, vz);
      rv.group.rotation.z = rv.speed > 0 ? -0.32 : 0.32;
      const flap = Math.sin(elapsed * rv.flapSpeed + rv.flapPhase) * 0.62;
      rv.wR.rotation.z = flap;
      rv.wL.rotation.z = -flap;
    }

    for (let i = 0; i < this.wispLights.length; i++) {
      const wl = this.wispLights[i];
      const wave = Math.sin(elapsed * wl.speed + wl.phase);
      if (wl.isBell) {
        wl.mesh.rotation.z = Math.sin(elapsed * 1.35 + wl.phase) * 0.24;
        const sc = wl.baseScale * (0.86 + 0.16 * wave);
        wl.glow.scale.set(sc, sc, 1);
      } else if (wl.isFlame) {
        const f = 0.82 + 0.28 * Math.sin(elapsed * wl.speed + wl.phase) + 0.12 * Math.sin(elapsed * 19.0 + wl.phase);
        wl.mesh.scale.set(0.85 + f * 0.2, f, 0.85 + f * 0.2);
        const sc = wl.baseScale * (0.85 + f * 0.24);
        wl.glow.scale.set(sc, sc, 1);
      } else {
        wl.mesh.position.y = wl.baseY + wave * wl.amp;
        wl.glow.position.y = wl.mesh.position.y;
        const sc = wl.baseScale * (0.88 + 0.15 * Math.cos(elapsed * wl.speed * 1.3 + wl.phase));
        wl.glow.scale.set(sc, sc, 1);
      }
    }

    // Realm IV Saturnine Drift: Occasional Luminous Cosmic Comets Streaking Overhead!
    for (let i = 0; i < this.comets.length; i++) {
      const c = this.comets[i];
      if (!c.active) {
        c.cooldown -= dt;
        if (c.cooldown <= 0) {
          this._launchComet(c, birdPos);
        }
      } else {
        c.age += dt;
        const t = c.age / c.duration;
        if (t >= 1.0) {
          c.active = false;
          c.group.visible = false;
          c.cooldown = 8.5 + Math.random() * 9.5;
        } else {
          c.group.position.lerpVectors(c.startPos, c.endPos, t);
          const fade = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.84, 1.0, t));
          c.ionMat.uniforms.uTime.value = elapsed;
          c.ionMat.uniforms.uFade.value = fade;
          c.dustMat.uniforms.uTime.value = elapsed;
          c.dustMat.uniforms.uFade.value = fade;
          c.coma.material.opacity = 0.95 * fade;
          for (let m = 0; m < c.motes.length; m++) {
            c.motes[m].rotation.z += dt * 2.2;
          }
        }
      }
    }

    // Bleak Storm Level: Living Crosswind Gusts & Dramatic 3D Forked Lightning + Rolling Thunder!
    if (this.levelCfg.mechanics && this.levelCfg.mechanics.type === 'stormWinds') {
      const wave = Math.sin(elapsed * 0.42) * 0.5 + 0.5;
      this.stormGustStrength = smoothstep(0.35, 0.95, wave);
      const windAngle = Math.sin(elapsed * 0.11) * 1.1;
      this.stormGustDir.set(Math.cos(windAngle), 0, Math.sin(windAngle)).normalize();
    } else {
      this.stormGustStrength = 0;
    }

    if (this.levelCfg.audio && this.levelCfg.audio.lightning && this.skyMat) {
      this.nextLightningIn -= dt;
      if (this.nextLightningIn <= 0) {
        this.lightningIntensity = 1.0;
        this.nextLightningIn = 3.6 + Math.random() * 4.4;

        // Spawn a jagged 3D lightning bolt across the storm sky (biased toward view hemisphere!)
        let struckDist = 260;
        if (this.lightningBolts.length > 0) {
          const camDir = new THREE.Vector3(0, 0, -1);
          if (camera) camera.getWorldDirection(camDir);
          const baseYaw = Math.atan2(camDir.x, camDir.z);
          const ang = Math.random() < 0.78 ? baseYaw + (Math.random() - 0.5) * 1.65 : Math.random() * Math.PI * 2;
          struckDist = 145 + Math.random() * 215;
          const ox = (birdPos ? birdPos.x : 0) + Math.sin(ang) * struckDist;
          const oz = (birdPos ? birdPos.z : 0) + Math.cos(ang) * struckDist;
          this._triggerLightningBolt(this.lightningBolts[0], ox, oz);

          // 35% chance of an accompanying twin distant bolt across the storm clouds!
          if (this.lightningBolts[1] && Math.random() < 0.35) {
            const ang2 = ang + (Math.random() < 0.5 ? 0.55 : -0.55);
            const dist2 = 220 + Math.random() * 190;
            this._triggerLightningBolt(
              this.lightningBolts[1],
              (birdPos ? birdPos.x : 0) + Math.sin(ang2) * dist2,
              (birdPos ? birdPos.z : 0) + Math.cos(ang2) * dist2
            );
          }
        }
        if (sound) sound.playDistantThunder(struckDist < 245);
      }

      // Animate active 3D lightning bolts with realistic double-restrike flicker!
      let boltFlashBoost = 0;
      for (let i = 0; i < this.lightningBolts.length; i++) {
        const lb = this.lightningBolts[i];
        if (!lb.active) continue;
        lb.age += dt;
        if (lb.age >= lb.duration) {
          lb.active = false;
          lb.group.visible = false;
          continue;
        }
        const t = lb.age / lb.duration;
        // Sharp primary strike -> dip -> bright secondary restrike -> fading afterglow
        const restrike = t < 0.16 ? 1.0 : t < 0.28 ? 0.22 : t < 0.44 ? 0.94 : Math.pow(Math.max(0, 1.0 - (t - 0.44) / 0.56), 1.8);
        const jitter = 0.85 + 0.15 * Math.sin(elapsed * 95 + i * 3);
        const vis = restrike * jitter;
        lb.coreMat.opacity = clamp(vis, 0, 1);
        lb.glowMat.opacity = clamp(vis * 0.62, 0, 0.72);
        lb.flashMat.opacity = clamp(vis * 0.88, 0, 0.92);
        boltFlashBoost = Math.max(boltFlashBoost, vis);
      }

    this.lightningIntensity = damp(this.lightningIntensity, 0, 4.4, dt);
      const flicker = Math.max(boltFlashBoost, this.lightningIntensity * (0.72 + 0.28 * Math.sin(elapsed * 58)));
      this.skyMat.uniforms.uLightning.value = flicker;
      sunLight.intensity = this.levelCfg.lights.sunInt + flicker * 3.4;
      sunLight.color.setHex(this.levelCfg.lights.sunColor).lerp(new THREE.Color(0xe0f5ff), flicker * 0.65);
    }

    if (this.wormhole) {
      this._updateWormhole(dt, elapsed, birdPos);
    }
    if (this.levelCfg.isUndersea) {
      this._updateUndersea(dt, elapsed, birdPos);
    }
  }

  /* ==========================================================================
     REALM VI: PHANTASMAGORICAL COSMIC WORMHOLE & FLYING SAUCER BEAMS
     ========================================================================== */

  _buildWormholeWorld(cfg, rand) {
    const auraTex = createBuddhaAuraTexture();
    const TUNNEL_RADIUS = 66;
    const TUNNEL_LEN = 1800;

    // 1. COLOSSAL ENDLESS KALEIDOSCOPIC SPACETIME VORTEX TUNNEL (World-Space Locked!)
    const wallUniforms = {
      uTime: { value: 0 },
      uBirdZ: { value: 0 },
      uFogColor: { value: new THREE.Color(cfg.fogColor) }
    };

    const outerGeo = new THREE.CylinderGeometry(TUNNEL_RADIUS, TUNNEL_RADIUS, TUNNEL_LEN, 64, 60, true);
    outerGeo.rotateX(Math.PI * 0.5);

    const outerMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: wallUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uBirdZ;
        varying vec3 vWorldPos;
        varying float vAngle;
        varying float vAhead;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float ahead = max(0.0, -(wp.z - uBirdZ));
          // Hypnotic distant spacetime curve so the infinite wormhole throat bends organically ahead!
          float bend = smoothstep(85.0, 960.0, ahead);
          wp.x += sin(wp.z * 0.0052 + uTime * 0.75) * 38.0 * bend;
          wp.y += cos(wp.z * 0.0046 - uTime * 0.62) * 30.0 * bend;
          vWorldPos = wp.xyz;
          vAngle = atan(position.y, position.x);
          vAhead = ahead;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uFogColor;
        varying vec3 vWorldPos;
        varying float vAngle;
        varying float vAhead;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void main() {
          float z = vWorldPos.z * 0.016;
          float a = vAngle;

          // Swirling counter-twisting hyperbolic spacetime vortex coordinates
          float twistA = a * 3.0 + z * 1.45 - uTime * 0.85;
          float twistB = a * 5.0 - z * 1.15 + uTime * 0.62;
          float nebula1 = 0.5 + 0.5 * sin(twistA + sin(z * 1.8 + a * 2.0) * 1.35);
          float nebula2 = 0.5 + 0.5 * cos(twistB + cos(z * 1.4 - a * 4.0) * 1.1);
          float plasma = smoothstep(0.18, 0.88, nebula1 * 0.62 + nebula2 * 0.58);

          // Phantasmagorical iridescent palette cycling across indigo, ultraviolet, magenta, hyper-cyan, emerald & gold!
          float huePhase = z * 0.32 + nebula1 * 2.4 + uTime * 0.28;
          vec3 irid = 0.52 + 0.48 * cos(huePhase + vec3(0.0, 2.094, 4.188));
          vec3 deepVoid = vec3(0.06, 0.02, 0.16);
          vec3 hotCyan = vec3(0.18, 0.92, 1.0);
          vec3 vividMag = vec3(0.98, 0.24, 0.84);
          vec3 aurGold = vec3(1.0, 0.82, 0.36);

          vec3 col = mix(deepVoid, irid * 0.56, plasma);
          // Soft organic swirling nebula filaments along the spacetime walls (clean, uncluttered)
          float strand1 = pow(max(0.0, sin(a * 5.0 + z * 2.1 - uTime * 1.05)), 9.0);
          float strand2 = pow(max(0.0, cos(a * 3.0 - z * 1.7 + uTime * 0.85)), 11.0);
          col += vividMag * strand1 * 0.44;
          col += hotCyan * strand2 * 0.38;

          // Sparkling deep-space starfields embedded in the darker cosmic pockets
          vec2 starCell = floor(vec2(a * 14.0, z * 18.0));
          float st = hash21(starCell);
          if (st > 0.962) {
            vec2 f = fract(vec2(a * 14.0, z * 18.0)) - 0.5;
            float starGlow = smoothstep(0.32, 0.02, length(f));
            float tw = 0.6 + 0.4 * sin(uTime * 5.0 + st * 90.0);
            col += vec3(1.0, 0.96, 0.88) * starGlow * tw * 1.25;
          }

          // Radiant far-horizon singularity beacon pulling your eyes forward into infinity!
          float farGlow = smoothstep(560.0, 1280.0, vAhead);
          vec3 singularityCol = mix(vec3(0.32, 0.78, 0.95), vec3(0.84, 0.56, 0.92), 0.5 + 0.5 * sin(uTime * 0.7));
          col = mix(col, singularityCol * 0.98, farGlow * 0.72);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const outerTube = new THREE.Mesh(outerGeo, outerMat);
    outerTube.position.set(0, 0, -620);
    outerTube.renderOrder = -20;
    outerTube.frustumCulled = false;
    this.root.add(outerTube);

    // 2. INNER ADDITIVE CHROMATIC PLASMA RIBBON HELIX SHELL (subtle silky energy wisps)
    const innerGeo = new THREE.CylinderGeometry(TUNNEL_RADIUS - 6.5, TUNNEL_RADIUS - 6.5, TUNNEL_LEN, 48, 48, true);
    innerGeo.rotateX(Math.PI * 0.5);
    const innerMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: wallUniforms,
      vertexShader: outerMat.vertexShader,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vAngle;
        varying float vAhead;
        void main() {
          float z = vWorldPos.z * 0.018;
          float h1 = pow(max(0.0, sin(vAngle * 4.0 - z * 2.5 + uTime * 1.25)), 14.0);
          float h2 = pow(max(0.0, sin(vAngle * 2.0 + z * 2.0 - uTime * 0.95)), 16.0);
          vec3 c1 = vec3(0.22, 0.86, 0.98);
          vec3 c2 = vec3(0.92, 0.30, 0.82);
          vec3 col = c1 * h1 + c2 * h2;
          float fade = smoothstep(20.0, 95.0, vAhead) * (1.0 - smoothstep(750.0, 1280.0, vAhead));
          float alpha = clamp((h1 + h2) * 0.18 * fade, 0.0, 0.26);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const innerTube = new THREE.Mesh(innerGeo, innerMat);
    innerTube.position.set(0, 0, -620);
    innerTube.frustumCulled = false;
    this.root.add(innerTube);

    // Radiant distant singularity orb floating far down the throat of the wormhole
    const singSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: auraTex,
        color: 0x8ae2ff,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    singSprite.scale.set(170, 170, 1);
    singSprite.position.set(0, 0, -1180);
    this.root.add(singSprite);

    // 3. SPARSE COSMIC RIM ARTIFACTS & ONLY 2 SUBTLE DISTANT ARCHES (clean, uncluttered tunnel!)
    const portalGeo = new THREE.TorusGeometry(58.5, 0.46, 8, 48);
    const hourglassConeGeo = new THREE.ConeGeometry(2.4, 4.4, 8);
    const astrolabeGeo = new THREE.TorusGeometry(4.2, 0.24, 8, 28);
    const jellyBellGeo = new THREE.SphereGeometry(3.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const jellyTentGeo = new THREE.CylinderGeometry(0.12, 0.04, 6.2, 5);
    const monolithGeo = new THREE.OctahedronGeometry(3.4, 0);
    monolithGeo.scale(0.8, 1.85, 0.8);

    const ringMats = [0x3894c8, 0x9e3db8, 0xc89a38, 0x30a888, 0x7652c8].map((hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.42,
        roughness: 0.24,
        metalness: 0.48
      })
    );
    const subtleArchMat = new THREE.MeshStandardMaterial({
      color: 0x5c42b8,
      emissive: 0x3b6ea8,
      emissiveIntensity: 0.34,
      roughness: 0.28,
      metalness: 0.55,
      transparent: true,
      opacity: 0.42
    });
    const glassSurrealMat = new THREE.MeshStandardMaterial({
      color: 0xbef0ff,
      emissive: 0x3aa8c8,
      emissiveIntensity: 0.48,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.72
    });

    const portalRings = [];
    const RING_SPACING = 250;
    for (let i = 0; i < 6; i++) {
      const rg = new THREE.Group();
      const matA = ringMats[i % ringMats.length];
      const matB = ringMats[(i + 2) % ringMats.length];

      // Only 2 sparse, slender translucent cosmic arches across the entire 1500-unit tunnel!
      if (i % 3 === 1) {
        const torus = new THREE.Mesh(portalGeo, subtleArchMat);
        rg.add(torus);
      }

      // 1 surreal phantasmagorical sculpture drifting peacefully along the outer rim (r = 49)
      const artifactSlots = [];
      const aa = (i * 1.65 + rand() * 0.8) % (Math.PI * 2);
      const ar = 49.0;
      const ag = new THREE.Group();
      ag.position.set(Math.cos(aa) * ar, Math.sin(aa) * ar, 0);
      const kind = i % 3;
      if (kind === 0) {
        const r1 = new THREE.Mesh(astrolabeGeo, ringMats[2]);
        const r2 = new THREE.Mesh(astrolabeGeo, matA);
        r2.rotation.x = Math.PI * 0.5;
        const topC = new THREE.Mesh(hourglassConeGeo, glassSurrealMat);
        topC.position.y = 2.2;
        topC.rotation.x = Math.PI;
        const botC = new THREE.Mesh(hourglassConeGeo, glassSurrealMat);
        botC.position.y = -2.2;
        ag.add(r1, r2, topC, botC);
      } else if (kind === 1) {
        const bell = new THREE.Mesh(jellyBellGeo, matB);
        ag.add(bell);
        for (let t = 0; t < 5; t++) {
          const ta = (t / 5) * Math.PI * 2;
          const tent = new THREE.Mesh(jellyTentGeo, glassSurrealMat);
          tent.position.set(Math.cos(ta) * 1.4, -3.1, Math.sin(ta) * 1.4);
          ag.add(tent);
        }
      } else {
        const mon = new THREE.Mesh(monolithGeo, matA);
        const orb = new THREE.Mesh(astrolabeGeo, matB);
        orb.rotation.x = 0.75;
        ag.add(mon, orb);
      }
      rg.add(ag);
      artifactSlots.push(ag);

      const zPos = -(i + 1) * RING_SPACING;
      rg.position.set(0, 0, zPos);
      this.root.add(rg);
      portalRings.push({
        group: rg,
        artifacts: artifactSlots,
        spinSpeed: (i % 2 === 0 ? 1 : -1) * 0.14
      });
    }

    // 4. 110 SUBTLE HYPERSPACE STAR-STREAKS DRIFTING PAST THE WINGS
    const streakCount = 110;
    const streakGeo = new THREE.BoxGeometry(0.13, 0.13, 15.0);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const streakInst = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
    streakInst.frustumCulled = false;
    const streakPalette = [0xffffff, 0x72f8ff, 0xff8af4, 0xffe678, 0x6effc8].map((h) => new THREE.Color(h));
    const streaks = [];
    const sDummy = new THREE.Object3D();
    for (let i = 0; i < streakCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = 24 + rand() * 34;
      const z = -rand() * 960;
      const lenScale = 0.7 + rand() * 1.6;
      streaks.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z, lenScale });
      sDummy.position.set(Math.cos(a) * r, Math.sin(a) * r, z);
      sDummy.scale.set(1, 1, lenScale);
      sDummy.updateMatrix();
      streakInst.setMatrixAt(i, sDummy.matrix);
      streakInst.setColorAt(i, streakPalette[i % streakPalette.length]);
    }
    streakInst.instanceMatrix.needsUpdate = true;
    if (streakInst.instanceColor) streakInst.instanceColor.needsUpdate = true;
    this.root.add(streakInst);

    // 5. 10 PATROLLING 3D FLYING SAUCERS (UFOs) CASTING SWEEPING VOLUMETRIC BEAMS!
    const saucerPts = [
      new THREE.Vector2(0.01, -2.1),
      new THREE.Vector2(3.6,  -1.85),
      new THREE.Vector2(7.6,  -0.95),
      new THREE.Vector2(10.6,  0.0),  // sharp classic UFO rim
      new THREE.Vector2(7.4,   1.05),
      new THREE.Vector2(4.5,   1.75),
      new THREE.Vector2(0.01,  1.85)
    ];
    const saucerHullGeo = new THREE.LatheGeometry(saucerPts, 28);
    const saucerDomeGeo = new THREE.SphereGeometry(4.2, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const saucerRimLightGeo = new THREE.SphereGeometry(0.62, 8, 6);
    const saucerEmitterGeo = new THREE.TorusGeometry(2.6, 0.36, 8, 22);
    saucerEmitterGeo.rotateX(Math.PI * 0.5);

    const saucerMetalMat = new THREE.MeshStandardMaterial({
      color: 0xd0dce8,
      emissive: 0x243448,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.82
    });
    const saucerDomeMat = new THREE.MeshStandardMaterial({
      color: 0x8efcff,
      emissive: 0x2ee8d6,
      emissiveIntensity: 0.85,
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.72
    });
    const rimBulbCols = [0x38ff8c, 0xff3b88, 0x5efcff, 0xffe44d];
    const rimBulbMats = rimBulbCols.map((h) => new THREE.MeshBasicMaterial({ color: h }));

    const BEAM_LEN = 66;
    const beamOuterGeo = new THREE.CylinderGeometry(1.55, 5.2, BEAM_LEN, 20, 1, true);
    beamOuterGeo.translate(0, -BEAM_LEN * 0.5, 0);
    const beamCoreGeo = new THREE.CylinderGeometry(0.46, 1.35, BEAM_LEN, 12, 1, true);
    beamCoreGeo.translate(0, -BEAM_LEN * 0.5, 0);
    const beamPulseRingGeo = new THREE.TorusGeometry(1.0, 0.14, 8, 24);
    beamPulseRingGeo.rotateX(Math.PI * 0.5);

    const beamShaderUniforms = [];
    const makeBeamShaderMat = (hexCol) => {
      const u = {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(hexCol) }
      };
      beamShaderUniforms.push(u);
      return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: u,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(cameraPosition - vWorldPos);
            float edge = pow(max(0.0, abs(dot(N, V))), 0.65);
            // Rapid pulsing alien tractor-beam waves racing downward from saucer emitter!
            float bands = 0.68 + 0.32 * sin(vUv.y * 28.0 + uTime * 11.0);
            float tipFade = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.95, 1.0, vUv.y));
            vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), 0.25 * bands);
            float alpha = edge * bands * tipFade * 0.66;
            gl_FragColor = vec4(col, alpha);
          }
        `
      });
    };

    const beamOuterGreen = makeBeamShaderMat(0x28ff78);
    const beamOuterCrimson = makeBeamShaderMat(0xff2674);
    const beamCoreGreen = new THREE.MeshBasicMaterial({
      color: 0xd4ffe4,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const beamCoreCrimson = new THREE.MeshBasicMaterial({
      color: 0xffd2e6,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const UFO_SPACING = 148;
    const wallAngles = [
      Math.PI * 0.5,          // Top
      Math.PI * 0.22,         // Upper Right
      Math.PI * 0.78,         // Upper Left
      -Math.PI * 0.12,        // Lower Right
      Math.PI * 1.12,         // Lower Left
      Math.PI * 0.38,         // Top-Right
      Math.PI * 0.62,         // Top-Left
      0.0,                    // Right
      Math.PI,                // Left
      -Math.PI * 0.5          // Bottom (shooting beam UP!)
    ];

    for (let i = 0; i < 10; i++) {
      const isGreen = i % 2 === 0;
      const saucerGroup = new THREE.Group();
      const bodySpin = new THREE.Group();

      const hull = new THREE.Mesh(saucerHullGeo, saucerMetalMat);
      const dome = new THREE.Mesh(saucerDomeGeo, saucerDomeMat);
      dome.position.y = 1.25;
      const emitter = new THREE.Mesh(saucerEmitterGeo, isGreen ? beamCoreGreen : beamCoreCrimson);
      emitter.position.y = -1.95;
      bodySpin.add(hull, dome, emitter);

      // 10 blinking colorful rim lights spinning around the flying saucer equator!
      for (let l = 0; l < 10; l++) {
        const la = (l / 10) * Math.PI * 2;
        const bulb = new THREE.Mesh(saucerRimLightGeo, rimBulbMats[(l + i) % rimBulbMats.length]);
        bulb.position.set(Math.cos(la) * 9.8, 0.18, Math.sin(la) * 9.8);
        bodySpin.add(bulb);
      }
      saucerGroup.add(bodySpin);

      // Sweeping Volumetric Tractor / Plasma Beam Pivot underneath emitter
      const beamPivot = new THREE.Group();
      beamPivot.position.set(0, -1.9, 0);
      const bOuter = new THREE.Mesh(beamOuterGeo, isGreen ? beamOuterGreen : beamOuterCrimson);
      const bCore = new THREE.Mesh(beamCoreGeo, isGreen ? beamCoreGreen : beamCoreCrimson);
      beamPivot.add(bOuter, bCore);

      const pulseRings = [];
      for (let pr = 0; pr < 3; pr++) {
        const ring = new THREE.Mesh(beamPulseRingGeo, isGreen ? beamCoreGreen : beamCoreCrimson);
        beamPivot.add(ring);
        pulseRings.push(ring);
      }
      saucerGroup.add(beamPivot);

      const wallAng = wallAngles[i % wallAngles.length];
      const wallDist = 42.5;
      const zPos = -255 - i * UFO_SPACING;
      saucerGroup.position.set(Math.cos(wallAng) * wallDist, Math.sin(wallAng) * wallDist, zPos);
      // Orient saucer's underside (-Y) pointing straight inward across the wormhole toward (0,0,z)!
      saucerGroup.rotation.z = wallAng - Math.PI * 0.5;
      this.root.add(saucerGroup);
      saucerGroup.updateMatrixWorld(true);
      const initStart = new THREE.Vector3(0, 0, 0).applyMatrix4(beamPivot.matrixWorld);
      const initEnd = new THREE.Vector3(0, -BEAM_LEN, 0).applyMatrix4(beamPivot.matrixWorld);

      this.ufoBeams.push({
        saucerGroup,
        bodySpin,
        beamPivot,
        pulseRings,
        wallAng,
        wallDist,
        baseZ: zPos,
        sweepSpeed: 0.72 + (i % 4) * 0.22,
        sweepAmp: 0.28 + (i % 3) * 0.12,
        phase: rand() * Math.PI * 2,
        beamLen: BEAM_LEN,
        beamColor: isGreen ? 0x32ff7e : 0xff2a7a,
        beamStart: initStart,
        beamEnd: initEnd,
        rStart: 1.8,
        rEnd: 5.0
      });
    }

    // 6. FLOATING GOLDEN WORMHOLE BUDDHA SANCTUARY (our real 3D Ming Dynasty museum Buddha meditating serenely!)
    const shrineGroup = new THREE.Group();
    shrineGroup.position.set(0, 29, -460);
    const shrineHaloMat = new THREE.MeshStandardMaterial({
      color: 0x62fcff,
      emissive: 0x38d8ff,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.55
    });
    const shrinePed = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.6, 1.4, 16), shrineHaloMat);
    shrinePed.position.y = 0.6;
    const shrineHalo = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.22, 8, 36), shrineHaloMat);
    shrineHalo.position.set(0, 12.2, -2.5);
    const shrineAura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: auraTex,
        color: 0x72f8ff,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    shrineAura.position.set(0, 10.5, -2.8);
    shrineAura.scale.set(22, 22, 1);
    shrineGroup.add(shrinePed, shrineHalo, shrineAura);
    shrineGroup.scale.setScalar(0.88);
    this.root.add(shrineGroup);

    const activeRoot = this.root;
    loadMuseumBuddhaScan((scan) => {
      if (!this.root || this.root !== activeRoot) return;
      const mat = new THREE.MeshStandardMaterial({
        color: 0xdcf8ff,
        map: scan.stoneTex,
        emissive: 0x3664c8,
        emissiveMap: scan.stoneTex,
        emissiveIntensity: 0.42,
        roughness: 0.34,
        metalness: 0.38,
        roughnessMap: scan.mrTex || null,
        bumpMap: scan.stoneTex || null,
        bumpScale: 0.04,
        side: THREE.DoubleSide
      });
      const bMesh = new THREE.Mesh(scan.geom, mat);
      bMesh.position.set(0, 1.25, 0);
      shrineGroup.add(bMesh);
    });

    this.wormhole = {
      wallUniforms,
      outerTube,
      innerTube,
      singSprite,
      portalRings,
      ringSpacing: RING_SPACING,
      streakInst,
      streaks,
      streakDummy: sDummy,
      beamShaderUniforms,
      ufoSpacing: UFO_SPACING,
      shrineGroup,
      shrineHalo,
      tmpStart: new THREE.Vector3(),
      tmpEnd: new THREE.Vector3()
    };
  }

  _updateWormhole(dt, elapsed, birdPos) {
    const wh = this.wormhole;
    const bz = birdPos ? birdPos.z : 0;

    // Keep infinite spacetime tunnel, sky dome & distant singularity centered seamlessly ahead of the bird
    if (this.skyDome) this.skyDome.position.set(0, 0, bz);
    wh.wallUniforms.uTime.value = elapsed;
    wh.wallUniforms.uBirdZ.value = bz;
    wh.outerTube.position.z = bz - 620;
    wh.innerTube.position.z = bz - 620;
    wh.singSprite.position.set(
      Math.sin((bz - 1180) * 0.0052 + elapsed * 0.75) * 34,
      Math.cos((bz - 1180) * 0.0046 - elapsed * 0.62) * 26,
      bz - 1180
    );

    // Recycle & spin phantasmagorical portal rings + surreal wall sculptures continuously ahead!
    let minRingZ = Infinity;
    for (let i = 0; i < wh.portalRings.length; i++) {
      if (wh.portalRings[i].group.position.z < minRingZ) minRingZ = wh.portalRings[i].group.position.z;
    }
    for (let i = 0; i < wh.portalRings.length; i++) {
      const pr = wh.portalRings[i];
      pr.group.rotation.z += pr.spinSpeed * dt;
      for (let a = 0; a < pr.artifacts.length; a++) {
        pr.artifacts[a].rotation.y += dt * 0.85;
        pr.artifacts[a].rotation.x += dt * 0.42;
      }
      if (pr.group.position.z > bz + 95) {
        minRingZ -= wh.ringSpacing;
        pr.group.position.z = minRingZ;
      }
    }

    // Wrap 320 hyperspace star-streaks continuously ahead of the bird
    const d = wh.streakDummy;
    for (let i = 0; i < wh.streaks.length; i++) {
      const s = wh.streaks[i];
      s.z += dt * 28; // extra parallax warp rush!
      if (s.z > bz + 40) {
        s.z = bz - 860 - Math.random() * 140;
      }
      d.position.set(s.x, s.y, s.z);
      d.scale.set(1, 1, s.lenScale);
      d.updateMatrix();
      wh.streakInst.setMatrixAt(i, d.matrix);
    }
    wh.streakInst.instanceMatrix.needsUpdate = true;

    // Update pulsing beam shaders + 10 patrolling flying saucers & sweeping volumetric beams!
    for (let i = 0; i < wh.beamShaderUniforms.length; i++) {
      wh.beamShaderUniforms[i].uTime.value = elapsed;
    }

    let minUfoZ = Infinity;
    for (let i = 0; i < this.ufoBeams.length; i++) {
      if (this.ufoBeams[i].baseZ < minUfoZ) minUfoZ = this.ufoBeams[i].baseZ;
    }

    for (let i = 0; i < this.ufoBeams.length; i++) {
      const u = this.ufoBeams[i];
      if (u.baseZ > bz + 95) {
        minUfoZ -= wh.ufoSpacing;
        u.baseZ = minUfoZ;
        u.wallAng = (u.wallAng + 1.85 + Math.random() * 1.1) % (Math.PI * 2);
      }

      // Gentle eerie UFO hover & angular drift along the wormhole wall + spinning rim lights
      const driftAng = u.wallAng + Math.sin(elapsed * 0.48 + u.phase) * 0.16;
      const hoverR = u.wallDist + Math.sin(elapsed * 1.4 + u.phase) * 2.2;
      u.saucerGroup.position.set(Math.cos(driftAng) * hoverR, Math.sin(driftAng) * hoverR, u.baseZ);
      u.saucerGroup.rotation.z = driftAng - Math.PI * 0.5;
      u.bodySpin.rotation.y += dt * 2.4;

      // Sweeping volumetric tractor beam oscillating across part of the wormhole corridor
      u.beamPivot.rotation.z = Math.sin(elapsed * u.sweepSpeed + u.phase) * u.sweepAmp;
      u.beamPivot.rotation.x = Math.cos(elapsed * u.sweepSpeed * 0.65 + u.phase) * 0.1;

      // Animated energy rings sliding rapidly down the tractor beam
      for (let pr = 0; pr < u.pulseRings.length; pr++) {
        const frac = ((elapsed * 0.95 + pr / u.pulseRings.length + u.phase) % 1 + 1) % 1;
        u.pulseRings[pr].position.y = -frac * u.beamLen;
        u.pulseRings[pr].scale.setScalar(lerp(1.5, 4.9, frac));
      }

      // Compute exact world-space beam segment (beamStart -> beamEnd) for collision in main.js!
      u.saucerGroup.updateMatrixWorld(true);
      u.beamStart.set(0, 0, 0).applyMatrix4(u.beamPivot.matrixWorld);
      u.beamEnd.set(0, -u.beamLen, 0).applyMatrix4(u.beamPivot.matrixWorld);
    }

    // Recycle floating golden Buddha Sanctuary gracefully down the wormhole vista
    if (wh.shrineGroup) {
      wh.shrineHalo.rotation.z = elapsed * 0.35;
      wh.shrineGroup.position.y = 28.5 + Math.sin(elapsed * 1.2) * 1.8;
      if (wh.shrineGroup.position.z > bz + 120) {
        wh.shrineGroup.position.z = bz - 920;
      }
    }
  }

  /* ==========================================================================
     REALM VII: UNDERSEA ABYSSAL DEEP
     Sunbeams, Fly-Through Sea Cave, Whales, Deep-Sea Fish, Mermaids & Whirlpools
     ========================================================================== */

  _buildUnderseaWorld(cfg, rand) {
    const auraTex = createBuddhaAuraTexture();
    this._buildUnderseaSunbeams(rand);
    if (cfg.hasSeaCave) this._buildSeaCave(cfg, rand, auraTex);
    if (cfg.hasWhales) this._buildWhales(rand, auraTex);
    if (cfg.hasDeepSeaFish) this._buildDeepSeaFish(rand, auraTex);
    if (cfg.hasMermaids) this._buildMermaids(rand, auraTex);
    if (cfg.hasWhirlpools) this._buildWhirlpools(rand);
  }

  _buildUnderseaSunbeams(rand) {
    // 14 Shimmering Tilted Volumetric Sun-Shafts streaming down from the sunlit ocean waves!
    const shaftGeo = new THREE.CylinderGeometry(7, 28, 300, 14, 1, true);
    const shaftMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float soft = pow(max(0.0, abs(dot(N, V))), 1.35);
          float vFade = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
          float shimmer = 0.72 + 0.28 * sin(vUv.x * 18.0 + uTime * 1.15 + vWorldPos.x * 0.02);
          vec3 col = mix(vec3(0.24, 0.86, 0.94), vec3(0.74, 1.0, 0.96), vUv.y);
          float alpha = soft * vFade * shimmer * 0.13;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    this.underseaShafts.push({ uniforms: shaftMat.uniforms, meshes: [] });

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rand() * 0.35;
      const d = 55 + rand() * 255;
      const m = new THREE.Mesh(shaftGeo, shaftMat);
      m.position.set(Math.cos(a) * d, 76, Math.sin(a) * d);
      m.rotation.set(0.14 + (rand() - 0.5) * 0.08, 0, -0.18 + (rand() - 0.5) * 0.08);
      m.scale.set(0.75 + rand() * 0.85, 1, 0.75 + rand() * 0.85);
      this.root.add(m);
      this.underseaShafts[0].meshes.push({ mesh: m, baseX: m.position.x, phase: rand() * Math.PI * 2 });
    }
  }

  _buildSeaCave(cfg, rand, auraTex) {
    // MONUMENTAL FLY-THROUGH UNDERSEA GROTTO (center: 0, 18, -172; open tunnel from z = -102 to z = -242!)
    const cx = 0;
    const cy = 18;
    const cz = -172;
    const caveLen = 140;
    const caveGroup = new THREE.Group();
    caveGroup.position.set(cx, cy, cz);

    const cliffTex = createIslandCliffTexture('undersea');
    const rockMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: cliffTex,
      bumpMap: cliffTex,
      bumpScale: 0.52,
      roughness: 0.86,
      metalness: 0.08,
      side: THREE.DoubleSide
    });

    // Build organic vaulted double-walled cavern tube (outer rocky mountain arch + spacious hollow interior!)
    const buildVaultShell = (rx, ry, len, radSegs, lenSegs, isInner) => {
      const geo = new THREE.CylinderGeometry(1, 1, len, radSegs, lenSegs, true);
      geo.rotateX(Math.PI * 0.5);
      const pos = geo.attributes.position;
      const cols = new Float32Array(pos.count * 3);
      const cDeep = new THREE.Color(isInner ? 0x0b2d42 : 0x10384e);
      const cLit = new THREE.Color(isInner ? 0x1c6375 : 0x1e5c6b);
      const cMoss = new THREE.Color(0x1f877e);
      const cGlow = new THREE.Color(0x36e6dc);
      const cTmp = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const ux = pos.getX(i);
        const uy = pos.getY(i);
        const uz = pos.getZ(i);
        const ang = Math.atan2(uy, ux);
        const zFrac = (uz + len * 0.5) / len; // 0..1 along cave length
        // Flare entrances outward gracefully like a natural cathedral sea arch!
        const mouthFlare = 1.0 + 0.24 * Math.pow(Math.abs(zFrac - 0.5) * 2.0, 2.4);
        // Subtle organic cavern rock cragginess (kept smooth on the inner floor so flight is clear)
        const crag =
          1.0 +
          (isInner ? 0.08 : 0.16) * Math.sin(ang * 5.0 + zFrac * 10.0) +
          (isInner ? 0.05 : 0.11) * Math.cos(ang * 8.0 - zFrac * 14.0);

        let vx = ux * rx * mouthFlare * crag;
        // Flatten bottom slightly into a natural sandy cavern floor; arch the roof high!
        let vy = uy * ry * mouthFlare * crag;
        if (uy < -0.25) {
          vy = lerp(vy, -ry * (isInner ? 0.72 : 0.96), smoothstep(-0.25, -0.88, uy));
        }
        // Outer mountain crown rises higher above the grotto roof
        if (!isInner && uy > 0.2) {
          vy += Math.sin(zFrac * Math.PI) * 14.0 * Math.pow(uy, 1.2);
        }
        pos.setXYZ(i, vx, vy, uz);

        const topness = clamp(uy * 0.5 + 0.5, 0, 1);
        cTmp.copy(cDeep).lerp(cLit, topness);
        if (Math.sin(ang * 4 + zFrac * 12) > 0.35) cTmp.lerp(cMoss, 0.36);
        if (isInner && Math.abs(Math.sin(ang * 9 - zFrac * 16)) > 0.88) cTmp.lerp(cGlow, 0.34);
        cols[i * 3] = cTmp.r;
        cols[i * 3 + 1] = cTmp.g;
        cols[i * 3 + 2] = cTmp.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      return geo;
    };

    const outerVault = new THREE.Mesh(buildVaultShell(42, 31, caveLen, 32, 20, false), rockMat);
    const innerVault = new THREE.Mesh(buildVaultShell(27, 21, caveLen + 2, 32, 20, true), rockMat);
    caveGroup.add(outerVault, innerVault);

    // Sculpted thick rock archway collars bridging inner & outer shells cleanly at both cave mouths!
    const mouthCollarGeo = new THREE.TorusGeometry(33.5, 8.6, 12, 32);
    mouthCollarGeo.scale(1.06, 0.82, 0.92);
    const frontCollar = new THREE.Mesh(mouthCollarGeo, rockMat);
    frontCollar.position.set(0, 1, caveLen * 0.5 - 2);
    const backCollar = new THREE.Mesh(mouthCollarGeo, rockMat);
    backCollar.position.set(0, 1, -caveLen * 0.5 + 2);
    caveGroup.add(frontCollar, backCollar);

    // Stalactites hanging from the upper vault ceiling & stalagmites lining the lower cavern edges
    const spikeGeo = new THREE.ConeGeometry(1.8, 9.5, 7);
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0x154659,
      roughness: 0.85,
      metalness: 0.08,
      flatShading: true
    });
    for (let i = 0; i < 24; i++) {
      const zOff = (rand() - 0.5) * (caveLen - 18);
      const xOff = (rand() - 0.5) * 28;
      const sc = 0.65 + rand() * 0.75;
      const st = new THREE.Mesh(spikeGeo, spikeMat);
      st.position.set(xOff, 19.5 - (xOff * xOff) * 0.015, zOff);
      st.rotation.x = Math.PI;
      st.scale.set(sc * 0.8, sc * 0.95, sc * 0.8);
      caveGroup.add(st);
    }
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const zOff = (rand() - 0.5) * (caveLen - 16);
      const xOff = side * (17 + rand() * 7.5);
      const sc = 0.7 + rand() * 0.85;
      const sm = new THREE.Mesh(spikeGeo, spikeMat);
      sm.position.set(xOff, -14.2, zOff);
      sm.scale.set(sc * 0.9, sc * 1.1, sc * 0.9);
      caveGroup.add(sm);
    }

    // Glowing Bioluminescent Cave Crystal Clusters & Sea Anemones illuminating the cavern interior!
    const crysGeo = new THREE.OctahedronGeometry(1.6, 0);
    crysGeo.scale(0.55, 2.35, 0.55);
    const caveGlowCols = [0x42ffe8, 0xff70d4, 0x52c8ff, 0xffe066, 0x72ffb8];
    const caveGlowMats = caveGlowCols.map((hex) => {
      const m = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.05,
        roughness: 0.16,
        metalness: 0.25,
        flatShading: true
      });
      this.emissivePulses.push({ mat: m, base: 1.0, amp: 0.35, speed: 1.6 + rand() * 1.1, phase: rand() * 6.28 });
      return m;
    });

    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const zOff = (rand() - 0.5) * (caveLen - 8);
      const ang = side > 0 ? (-0.42 + rand() * 0.95) : (Math.PI - 0.53 + rand() * 0.95);
      const cl = new THREE.Group();
      const mat = caveGlowMats[i % caveGlowMats.length];
      for (let k = 0; k < 3; k++) {
        const sp = new THREE.Mesh(crysGeo, mat);
        sp.rotation.set((rand() - 0.5) * 0.6, rand() * 3.14, (rand() - 0.5) * 0.7);
        sp.scale.setScalar(0.65 + rand() * 0.9);
        cl.add(sp);
      }
      cl.position.set(Math.cos(ang) * 24.5, Math.sin(ang) * 16.0 - 2.0, zOff);
      cl.rotation.z = ang + Math.PI * 0.5;
      caveGroup.add(cl);
    }

    // Inviting luminous coral-aqua glow beacons hovering softly in both Sea Cave mouths!
    const mouthBeaconMat = new THREE.SpriteMaterial({
      map: auraTex,
      color: 0x5effea,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const frontBeacon = new THREE.Sprite(mouthBeaconMat);
    frontBeacon.position.set(0, 2, caveLen * 0.5 - 4);
    frontBeacon.scale.set(58, 44, 1);
    const backBeacon = new THREE.Sprite(mouthBeaconMat);
    backBeacon.position.set(0, 2, -caveLen * 0.5 + 4);
    backBeacon.scale.set(58, 44, 1);
    caveGroup.add(frontBeacon, backBeacon);

    // Subtle rocky sea-cave support pillars descending cleanly toward the seabed
    const legGeo = new THREE.CylinderGeometry(14, 24, 92, 12, 4);
    for (let side of [-1, 1]) {
      for (let zl of [-38, 38]) {
        const leg = new THREE.Mesh(legGeo, spikeMat);
        leg.position.set(side * 34, -56, zl);
        caveGroup.add(leg);
      }
    }

    this.root.add(caveGroup);

    // Safe perimeter rock colliders on left/right walls & roof ridge ONLY — interior tunnel stays 100% open!
    for (let k = -2; k <= 2; k++) {
      const wz = cz + k * 28;
      this.islandColliders.push({ x: cx - 37, y: cy, z: wz, rx: 11, ry: 26, rz: 19 });
      this.islandColliders.push({ x: cx + 37, y: cy, z: wz, rx: 11, ry: 26, rz: 19 });
      this.islandColliders.push({ x: cx, y: cy + 32, z: wz, rx: 32, ry: 10, rz: 19 });
    }

    // Expose 5 guaranteed glowing Abyssal Pearl coordinates right inside the Sea Cave tunnel!
    this.seaCave = {
      center: new THREE.Vector3(cx, cy, cz),
      orbSpots: [
        new THREE.Vector3(cx + 0, cy + 1, cz + 56),  // Front sunlit mouth
        new THREE.Vector3(cx - 8, cy + 4, cz + 28),  // Left bioluminescent crystal alcove
        new THREE.Vector3(cx + 2, cy - 1, cz + 0),   // Heart of the Sea Cave grotto
        new THREE.Vector3(cx + 8, cy + 3, cz - 28),  // Right glowing anemone curve
        new THREE.Vector3(cx + 0, cy + 1, cz - 56)   // Far glowing cavern arch exit
      ]
    };
  }

  /* Reusable Smooth Organic Cross-Sectional Loft & Hydrofoil Builders for Realistic Marine Life */
  _loftBodyZ(stations, radialSegs = 20, shapeMod = null) {
    const ringStride = radialSegs + 1;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      const v = i / Math.max(1, stations.length - 1);
      const cx = s.cx || 0;
      const cy = s.cy || 0;
      for (let r = 0; r <= radialSegs; r++) {
        const u = r / radialSegs;
        const ang = u * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        let rx = s.rx;
        let ry = s.ry;
        if (s.topFlat && sa > 0) ry *= 1 - s.topFlat * sa * sa;
        if (s.botFlat && sa < 0) ry *= 1 - s.botFlat * sa * sa;
        if (s.topPinch && sa > 0) rx *= 1 - s.topPinch * sa;
        if (s.botPinch && sa < 0) rx *= 1 - s.botPinch * (-sa);
        let x = cx + ca * rx;
        let y = cy + sa * ry;
        let z = s.z;
        if (shapeMod) {
          const m = shapeMod(x, y, z, ang, v, s);
          if (m) {
            x = m[0];
            y = m[1];
            z = m[2];
          }
        }
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }

    for (let i = 0; i < stations.length - 1; i++) {
      const row0 = i * ringStride;
      const row1 = (i + 1) * ringStride;
      for (let r = 0; r < radialSegs; r++) {
        const a = row0 + r;
        const b = row0 + r + 1;
        const c = row1 + r;
        const d = row1 + r + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    // Smooth watertight back (-Z) & front (+Z) nose caps
    const first = stations[0];
    const backIdx = positions.length / 3;
    positions.push(first.cx || 0, first.cy || 0, first.z - (first.capBack || 0.08));
    uvs.push(0.5, 0);
    for (let r = 0; r < radialSegs; r++) indices.push(backIdx, r + 1, r);

    const last = stations[stations.length - 1];
    const lastRow = (stations.length - 1) * ringStride;
    const frontIdx = positions.length / 3;
    positions.push(last.cx || 0, last.cy || 0, last.z + (last.capFront || 0.08));
    uvs.push(0.5, 1);
    for (let r = 0; r < radialSegs; r++) indices.push(lastRow + r, lastRow + r + 1, frontIdx);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _loftBodyY(stations, radialSegs = 18) {
    const ringStride = radialSegs + 1;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      const v = i / Math.max(1, stations.length - 1);
      const cx = s.cx || 0;
      const cz = s.cz || 0;
      for (let r = 0; r <= radialSegs; r++) {
        const u = r / radialSegs;
        const ang = u * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        let rx = s.rx;
        let rz = s.rz;
        if (s.frontBulge && sa > 0) rz *= 1 + s.frontBulge * sa;
        if (s.backIndent && sa < 0) rz *= 1 - s.backIndent * (-sa);
        positions.push(cx + ca * rx, s.y, cz + sa * rz);
        uvs.push(u, v);
      }
    }

    for (let i = 0; i < stations.length - 1; i++) {
      const row0 = i * ringStride;
      const row1 = (i + 1) * ringStride;
      for (let r = 0; r < radialSegs; r++) {
        const a = row0 + r;
        const b = row0 + r + 1;
        const c = row1 + r;
        const d = row1 + r + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const first = stations[0];
    const botIdx = positions.length / 3;
    positions.push(first.cx || 0, first.y - 0.03, first.cz || 0);
    uvs.push(0.5, 0);
    for (let r = 0; r < radialSegs; r++) indices.push(botIdx, r, r + 1);

    const last = stations[stations.length - 1];
    const lastRow = (stations.length - 1) * ringStride;
    const topIdx = positions.length / 3;
    positions.push(last.cx || 0, last.y + 0.03, last.cz || 0);
    uvs.push(0.5, 1);
    for (let r = 0; r < radialSegs; r++) indices.push(lastRow + r, topIdx, lastRow + r + 1);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _buildHydrofoilBlade(spanStations, profileSegs = 14) {
    // Cambered 3D hydrofoil wing/flipper/fluke extending along +X (leading edge +Z, trailing edge -Z)
    const ringStride = profileSegs + 1;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i < spanStations.length; i++) {
      const st = spanStations[i];
      const uSpan = i / Math.max(1, spanStations.length - 1);
      const twist = st.twist || 0;
      const ct = Math.cos(twist);
      const stw = Math.sin(twist);
      const yc = st.y || 0;
      const zc = st.z || 0;
      for (let r = 0; r <= profileSegs; r++) {
        const vProf = r / profileSegs;
        const ang = vProf * Math.PI * 2;
        const zl0 = 0.5 * st.chord * Math.cos(ang);
        // Rounded hydrofoil leading edge tapering gracefully to sharp trailing edge
        const camber = 0.72 + 0.28 * Math.cos(ang * 0.5);
        const yl0 = 0.5 * st.thick * Math.sin(ang) * camber;
        const yl = yc + yl0 * ct - zl0 * stw;
        const zl = zc + yl0 * stw + zl0 * ct;
        positions.push(st.x, yl, zl);
        uvs.push(uSpan, vProf);
      }
    }

    for (let i = 0; i < spanStations.length - 1; i++) {
      const row0 = i * ringStride;
      const row1 = (i + 1) * ringStride;
      for (let r = 0; r < profileSegs; r++) {
        const a = row0 + r;
        const b = row0 + r + 1;
        const c = row1 + r;
        const d = row1 + r + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const last = spanStations[spanStations.length - 1];
    const lastRow = (spanStations.length - 1) * ringStride;
    const tipIdx = positions.length / 3;
    positions.push(last.x + 0.08, last.y || 0, last.z || 0);
    uvs.push(1, 0.5);
    for (let r = 0; r < profileSegs; r++) indices.push(lastRow + r, tipIdx, lastRow + r + 1);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _createWhaleSkinTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const rand = mulberry32(9103);

    // U wraps around circumference: 0 = right flank, 0.25 = dorsal back, 0.5 = left flank, 0.75 = ventral belly!
    // V runs from tail (0) to snout (1)
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      const sinA = Math.sin(u * Math.PI * 2); // +1 on dorsal back, -1 on ventral belly
      const belly = smoothstep(0.08, -0.68, sinA);
      const dorsal = smoothstep(-0.15, 0.72, sinA);
      const r = Math.round(lerp(lerp(36, 18, dorsal), 196, belly));
      const g = Math.round(lerp(lerp(66, 42, dorsal), 214, belly));
      const b = Math.round(lerp(lerp(94, 68, dorsal), 224, belly));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, 0, 1, 512);
    }

    // Mottled natural blue-whale/humpback dappled patches along dorsal & flanks
    for (let i = 0; i < 420; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const rx = 5 + rand() * 18;
      const ry = 8 + rand() * 28;
      const light = rand() < 0.55;
      ctx.fillStyle = light ? 'rgba(135, 178, 204, 0.10)' : 'rgba(10, 24, 42, 0.14)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp parallel ventral rorqual throat grooves along the belly (u ~ 0.60..0.90, front half v ~ 0.48..0.95)
    ctx.strokeStyle = 'rgba(22, 46, 68, 0.42)';
    ctx.lineWidth = 2.0;
    for (let g = 0; g < 26; g++) {
      const gx = (0.61 + (g / 25) * 0.28) * 512;
      ctx.beginPath();
      ctx.moveTo(gx, 22);
      ctx.lineTo(gx, 295);
      ctx.stroke();
    }

    // Subtle pale rake scars & white barnacle encrustations near chin/jaw
    ctx.strokeStyle = 'rgba(218, 232, 240, 0.22)';
    ctx.lineWidth = 1.2;
    for (let s = 0; s < 35; s++) {
      const sx = rand() * 512;
      const sy = rand() * 512;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rand() - 0.5) * 34, sy + (rand() - 0.5) * 44);
      ctx.stroke();
    }
    for (let bn = 0; bn < 55; bn++) {
      const bx = (0.55 + rand() * 0.4) * 512;
      const by = 14 + rand() * 90;
      ctx.fillStyle = 'rgba(232, 236, 228, 0.65)';
      ctx.beginPath();
      ctx.arc(bx, by, 1.5 + rand() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createAnglerSkinTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const rand = mulberry32(6619);

    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#16111c');
    grad.addColorStop(0.5, '#251a22');
    grad.addColorStop(1, '#120f1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Mottled wet abyssal leathery skin & sensory lateral-line pores
    for (let i = 0; i < 380; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 2 + rand() * 9;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(58, 38, 46, 0.24)' : 'rgba(8, 6, 12, 0.34)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let p = 0; p < 90; p++) {
      ctx.fillStyle = 'rgba(130, 165, 185, 0.35)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createMantaSkinTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const rand = mulberry32(7411);

    // U wraps airfoil: 0..0.5 top dorsal back, 0.5..1.0 ventral creamy belly!
    for (let y = 0; y < 512; y++) {
      const v = y / 512;
      const isBelly = v > 0.5;
      if (!isBelly) {
        const edge = Math.abs(v - 0.25) * 4.0;
        const r = Math.round(lerp(18, 30, edge));
        const g = Math.round(lerp(28, 48, edge));
        const b = Math.round(lerp(42, 68, edge));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
      } else {
        const edge = Math.abs(v - 0.75) * 4.0;
        const darkTrim = smoothstep(0.62, 1.0, edge);
        const r = Math.round(lerp(222, 46, darkTrim));
        const g = Math.round(lerp(236, 66, darkTrim));
        const b = Math.round(lerp(240, 86, darkTrim));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
      }
      ctx.fillRect(0, y, 512, 1);
    }

    // Iconic pale oceanic manta ray white shoulder chevron patch near the inner leading dorsal surface
    const chevGrad = ctx.createRadialGradient(90, 118, 12, 115, 124, 105);
    chevGrad.addColorStop(0, 'rgba(218, 236, 242, 0.72)');
    chevGrad.addColorStop(0.6, 'rgba(182, 212, 224, 0.28)');
    chevGrad.addColorStop(1, 'rgba(182, 212, 224, 0)');
    ctx.fillStyle = chevGrad;
    ctx.beginPath();
    ctx.ellipse(105, 118, 95, 58, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Subtle dark ventral spots & 5 gill-slit markings near inner underbelly
    ctx.strokeStyle = 'rgba(42, 62, 78, 0.58)';
    ctx.lineWidth = 3;
    for (let g = 0; g < 5; g++) {
      ctx.beginPath();
      ctx.moveTo(18 + g * 14, 342);
      ctx.lineTo(28 + g * 14, 386);
      ctx.stroke();
    }
    for (let s = 0; s < 50; s++) {
      ctx.fillStyle = 'rgba(42, 62, 78, 0.24)';
      ctx.beginPath();
      ctx.arc(30 + rand() * 240, 320 + rand() * 140, 2 + rand() * 5, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createFishScaleTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Countershaded silvery-iridescent fish body (dorsal slightly deeper, ventral silver-white)
    for (let x = 0; x < 256; x++) {
      const sinA = Math.sin((x / 256) * Math.PI * 2);
      const belly = smoothstep(0.1, -0.7, sinA);
      const dorsal = smoothstep(-0.1, 0.8, sinA);
      const v = Math.round(lerp(lerp(220, 145, dorsal), 252, belly));
      ctx.fillStyle = `rgb(${v},${Math.min(255, v + 6)},${Math.min(255, v + 10)})`;
      ctx.fillRect(x, 0, 1, 256);
    }

    // Crisp shimmering overlapping fish scales
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 1.0;
    const step = 12;
    for (let row = 0; row < 24; row++) {
      const y = row * (step * 0.85);
      const xOff = (row % 2) * (step * 0.5);
      for (let col = -1; col < 24; col++) {
        ctx.beginPath();
        ctx.arc(col * step + xOff, y, step * 0.56, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }

    // Subtle organic reef bars & dark curved operculum gill line near front (v ~ 0.72 -> y ~ 72)
    for (let b = 0; b < 4; b++) {
      ctx.fillStyle = 'rgba(20, 40, 62, 0.16)';
      ctx.fillRect(0, 75 + b * 36, 256, 14);
    }
    ctx.strokeStyle = 'rgba(12, 24, 38, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(256, 64);
    ctx.stroke();

    // Realistic glossy dark eye with golden iris ring on left & right flanks (u = 0 & u = 0.5, near snout y ~ 36)
    [0, 128, 256].forEach((ex) => {
      ctx.fillStyle = '#ffe082';
      ctx.beginPath();
      ctx.arc(ex, 38, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#071019';
      ctx.beginPath();
      ctx.arc(ex, 38, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 2, 36, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createMermaidScaleTexture(baseHex, finHex) {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = size;
    b.height = size;
    const bctx = b.getContext('2d');

    const cA = new THREE.Color(baseHex);
    const cB = new THREE.Color(finHex);
    const cGold = new THREE.Color(0xfff4cf);

    const bg = ctx.createLinearGradient(0, 0, 0, size);
    bg.addColorStop(0, '#' + cB.getHexString());
    bg.addColorStop(0.45, '#' + cA.getHexString());
    bg.addColorStop(1, '#' + cA.clone().multiplyScalar(0.55).getHexString());
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    bctx.fillStyle = '#404040';
    bctx.fillRect(0, 0, size, size);

    const step = 24;
    for (let row = -1; row < 32; row++) {
      const y = row * 17;
      const xOff = (row % 2) * (step * 0.5);
      for (let col = -1; col < 24; col++) {
        const cx = col * step + xOff;
        // Soft shadow tucked beneath each overlapping iridescent scale
        ctx.fillStyle = 'rgba(4, 14, 28, 0.36)';
        ctx.beginPath();
        ctx.ellipse(cx, y + 3, step * 0.54, step * 0.62, 0, 0, Math.PI);
        ctx.fill();

        // Jewel-like opalescent scale sheen (subtle iridescent shift per scale!)
        const shimmer = ((row * 7 + col * 13) % 5) / 4;
        const mixCol = cA.clone().lerp(cB, 0.25 + shimmer * 0.45).lerp(cGold, shimmer * 0.16);
        const g = ctx.createRadialGradient(cx - 2, y + 2, 1, cx, y + 4, step * 0.66);
        g.addColorStop(0.0, 'rgba(255, 255, 255, 0.52)');
        g.addColorStop(0.42, '#' + mixCol.getHexString());
        g.addColorStop(0.86, '#' + cA.clone().multiplyScalar(0.62).getHexString());
        g.addColorStop(1.0, 'rgba(220, 255, 252, 0.68)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, y, step * 0.52, step * 0.60, 0, 0, Math.PI);
        ctx.fill();

        ctx.strokeStyle = 'rgba(240, 255, 252, 0.62)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(cx, y, step * 0.52, step * 0.60, 0, 0.08 * Math.PI, 0.92 * Math.PI);
        ctx.stroke();

        // Matching sculpted scale bump relief
        const bg2 = bctx.createRadialGradient(cx, y + 2, 1, cx, y + 3, step * 0.6);
        bg2.addColorStop(0, '#f2f2f2');
        bg2.addColorStop(0.78, '#969696');
        bg2.addColorStop(1, '#262626');
        bctx.fillStyle = bg2;
        bctx.beginPath();
        bctx.ellipse(cx, y, step * 0.52, step * 0.60, 0, 0, Math.PI);
        bctx.fill();
      }
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;

    const bumpMap = new THREE.CanvasTexture(b);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    return { map, bumpMap };
  }

  _createMermaidFaceTexture(skinHex, eyeHex, lipHex, browHex) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const skin = new THREE.Color(skinHex);
    const skinDark = skin.clone().multiplyScalar(0.84);
    const skinLit = skin.clone().lerp(new THREE.Color(0xfff5ec), 0.28);

    // Warm sunlit complexion base with gentle vertical face shading
    const bg = ctx.createLinearGradient(0, 0, 0, size);
    bg.addColorStop(0.0, '#' + skinDark.getHexString());
    bg.addColorStop(0.45, '#' + skin.getHexString());
    bg.addColorStop(0.85, '#' + skinLit.getHexString());
    bg.addColorStop(1.0, '#' + skinDark.getHexString());
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Front of face sits cleanly at u = 0.25 -> x = 64 on _loftBodyY!
    const fx = 64;

    // Soft rosy warm cheek blush aligned on cheekbones (v ~ 0.38 -> y_canvas ~ 158)
    [-16, 16].forEach((dx) => {
      const ch = ctx.createRadialGradient(fx + dx, 158, 2, fx + dx, 158, 14);
      ch.addColorStop(0, 'rgba(228, 128, 122, 0.32)');
      ch.addColorStop(1, 'rgba(228, 128, 122, 0)');
      ctx.fillStyle = ch;
      ctx.beginPath();
      ctx.arc(fx + dx, 158, 14, 0, Math.PI * 2);
      ctx.fill();
    });

    // Subtle sculpted sunlit nose bridge highlight & soft under-tip shadow
    const noseGrad = ctx.createLinearGradient(fx, 130, fx, 168);
    noseGrad.addColorStop(0, 'rgba(255, 248, 240, 0)');
    noseGrad.addColorStop(0.55, 'rgba(255, 248, 240, 0.34)');
    noseGrad.addColorStop(1, 'rgba(130, 82, 68, 0.24)');
    ctx.fillStyle = noseGrad;
    ctx.beginPath();
    ctx.ellipse(fx, 150, 3.2, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive almond eyes at vertical midpoint of head (v ~ 0.47 -> ey = 136)
    const eyeCol = '#' + new THREE.Color(eyeHex).getHexString();
    const browCol = '#' + new THREE.Color(browHex).getHexString();
    [-12.0, 12.0].forEach((dx) => {
      const ex = fx + dx;
      const ey = 136;
      const s = dx < 0 ? -1 : 1;

      // Soft orbital eye shadow
      ctx.fillStyle = 'rgba(72, 95, 118, 0.16)';
      ctx.beginPath();
      ctx.ellipse(ex, ey - 1, 9.5, 6.2, s * -0.06, 0, Math.PI * 2);
      ctx.fill();

      // Delicate arched eyebrow
      ctx.strokeStyle = browCol;
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - s * 7.5, ey - 11.5);
      ctx.quadraticCurveTo(ex + s * 0.5, ey - 15.5, ex + s * 8.5, ey - 10.5);
      ctx.stroke();

      // Almond sclera
      ctx.fillStyle = '#f8fbff';
      ctx.beginPath();
      ctx.moveTo(ex - 7.5, ey);
      ctx.quadraticCurveTo(ex, ey - 5.2, ex + 7.5, ey);
      ctx.quadraticCurveTo(ex, ey + 4.4, ex - 7.5, ey);
      ctx.closePath();
      ctx.fill();

      // Luminous jewel iris + limbal ring + deep pupil + twin catchlights
      ctx.save();
      ctx.clip();
      ctx.fillStyle = eyeCol;
      ctx.beginPath();
      ctx.arc(ex, ey - 0.3, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 22, 34, 0.65)';
      ctx.lineWidth = 1.0;
      ctx.stroke();
      ctx.fillStyle = '#070c14';
      ctx.beginPath();
      ctx.arc(ex, ey - 0.3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.4, ey - 1.5, 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 1.5, ey + 0.9, 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Crisp dark sweeping upper lashline
      ctx.strokeStyle = '#1b151a';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(ex - s * 7.2, ey + 0.4);
      ctx.quadraticCurveTo(ex, ey - 5.8, ex + s * 8.8, ey - 1.4);
      ctx.stroke();
    });

    // Soft sculpted rose lips with subtle Cupid's bow & glossy lower-lip glint (v ~ 0.25 -> ly = 192)
    const ly = 192;
    ctx.fillStyle = '#' + new THREE.Color(lipHex).getHexString();
    ctx.beginPath();
    ctx.moveTo(fx - 9.5, ly);
    ctx.quadraticCurveTo(fx - 4.0, ly - 4.4, fx, ly - 2.0);
    ctx.quadraticCurveTo(fx + 4.0, ly - 4.4, fx + 9.5, ly);
    ctx.quadraticCurveTo(fx, ly + 6.4, fx - 9.5, ly);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(110, 42, 46, 0.42)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(fx - 8.5, ly + 0.3);
    ctx.quadraticCurveTo(fx, ly + 1.5, fx + 8.5, ly + 0.3);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 232, 230, 0.55)';
    ctx.beginPath();
    ctx.ellipse(fx, ly + 2.8, 3.6, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createMermaidHairTexture(baseHex, hiHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const cBase = new THREE.Color(baseHex);
    const cHi = new THREE.Color(hiHex);
    const cDark = cBase.clone().multiplyScalar(0.52);

    const bg = ctx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0.0, '#' + cDark.getHexString());
    bg.addColorStop(0.35, '#' + cBase.getHexString());
    bg.addColorStop(0.75, '#' + cHi.getHexString());
    bg.addColorStop(1.0, '#' + cBase.getHexString());
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);

    // Fine lustrous silk hair strands catching sunlit specular ribbons
    const rand = mulberry32(8317);
    for (let i = 0; i < 160; i++) {
      const x = rand() * 256;
      const bright = rand() < 0.45;
      ctx.strokeStyle = bright
        ? `rgba(255, 246, 230, ${0.14 + rand() * 0.22})`
        : `rgba(18, 12, 16, ${0.12 + rand() * 0.22})`;
      ctx.lineWidth = 1.0 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + (rand() - 0.5) * 18, 85, x + (rand() - 0.5) * 18, 170, x + (rand() - 0.5) * 12, 256);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createMermaidFinTexture(baseHex, edgeHex) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const cA = new THREE.Color(baseHex);
    const cB = new THREE.Color(edgeHex);

    // U = 0 (fin root) -> U = 1 (gossamer scalloped outer fin veil)
    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0.0, `rgba(${Math.round(cA.r * 255)}, ${Math.round(cA.g * 255)}, ${Math.round(cA.b * 255)}, 0.94)`);
    grad.addColorStop(0.52, `rgba(${Math.round(cB.r * 255)}, ${Math.round(cB.g * 255)}, ${Math.round(cB.b * 255)}, 0.78)`);
    grad.addColorStop(0.84, `rgba(${Math.round(lerp(cB.r, 1, 0.45) * 255)}, ${Math.round(lerp(cB.g, 1, 0.45) * 255)}, ${Math.round(lerp(cB.b, 1, 0.45) * 255)}, 0.48)`);
    grad.addColorStop(1.0, 'rgba(255, 252, 245, 0.14)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Delicate branching luminous fin rays streaming lengthwise along the silk veil
    for (let r = 0; r < 24; r++) {
      const y = (r / 23) * size;
      const gRay = ctx.createLinearGradient(0, y, size, y);
      gRay.addColorStop(0.0, 'rgba(255, 255, 255, 0.65)');
      gRay.addColorStop(0.7, 'rgba(230, 255, 252, 0.34)');
      gRay.addColorStop(1.0, 'rgba(255, 255, 255, 0.05)');
      ctx.strokeStyle = gRay;
      ctx.lineWidth = r % 3 === 0 ? 2.2 : 1.1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(size * 0.5, y + Math.sin(r * 1.4) * 6, size, y + Math.sin(r * 0.9) * 10);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildWhales(rand) {
    // 5 REALISTIC ARTICULATED 3D HUMPBACK & BLUE WHALES WITH SCULPTED ANATOMY & RORQUAL PLEATS!
    const whaleSkinTex = this._createWhaleSkinTexture();
    const whaleMat = new THREE.MeshStandardMaterial({
      map: whaleSkinTex,
      bumpMap: whaleSkinTex,
      bumpScale: 0.08,
      roughness: 0.28,
      metalness: 0.12
    });
    const finDarkMat = new THREE.MeshStandardMaterial({
      color: 0x1e4a6b,
      map: whaleSkinTex,
      roughness: 0.3,
      metalness: 0.12
    });
    const flukeMat = new THREE.MeshStandardMaterial({
      color: 0x265476,
      map: whaleSkinTex,
      roughness: 0.28,
      metalness: 0.14
    });
    const whaleEyeMat = new THREE.MeshStandardMaterial({ color: 0x050d16, roughness: 0.06, metalness: 0.3 });
    const tubercleMat = new THREE.MeshStandardMaterial({ color: 0x2b5572, roughness: 0.45 });

    // Main sculpted whale torso from tail-peduncle joint (-11.6) forward to broad arched rostrum (+15.4)
    const whaleBodyStations = [
      { z: -11.6, cy:  0.15, rx: 1.05, ry: 1.65, topPinch: 0.22, botPinch: 0.22 }, // laterally compressed caudal peduncle!
      { z:  -9.0, cy:  0.22, rx: 1.75, ry: 2.35, topPinch: 0.18, botPinch: 0.18 },
      { z:  -5.6, cy:  0.28, rx: 2.85, ry: 3.15, topPinch: 0.12, botPinch: 0.10 },
      { z:  -1.8, cy:  0.22, rx: 3.85, ry: 3.78, topPinch: 0.06 },
      { z:   2.4, cy:  0.08, rx: 4.45, ry: 4.18, topFlat: 0.06 },                  // broad muscular thorax
      { z:   6.4, cy: -0.08, rx: 4.55, ry: 4.05, topFlat: 0.12 },                  // deep pleated throat pouch
      { z:   9.8, cy: -0.14, rx: 4.05, ry: 3.25, topFlat: 0.22 },                  // eye & brow region
      { z:  12.6, cy: -0.06, rx: 3.10, ry: 2.15, topFlat: 0.30, botFlat: 0.10 },   // flat broad upper rostrum
      { z:  14.6, cy:  0.04, rx: 1.85, ry: 1.15, topFlat: 0.35 },
      { z:  15.5, cy:  0.08, rx: 0.72, ry: 0.48, capFront: 0.38 }
    ];
    const whaleBodyGeo = this._loftBodyZ(whaleBodyStations, 26, (x, y, z, ang, v) => {
      // Sculpt realistic subtle mouthline crease along the jawsides & blowhole splashguard bump!
      let ny = y;
      let nx = x;
      if (v > 0.62 && v < 0.96 && Math.abs(Math.sin(ang) + 0.08) < 0.14) {
        nx *= 0.965; // curved baleen mouth-seam indentation
      }
      if (v > 0.64 && v < 0.74 && Math.sin(ang) > 0.88) {
        ny += 0.28 * Math.sin(((v - 0.64) / 0.1) * Math.PI); // twin blowhole splashguard ridge
      }
      return [nx, ny, z];
    });

    // Sculpted falcate (curved) dorsal hump & fin
    const dorsalGeo = this._buildHydrofoilBlade([
      { x: 0.0, y: 0.0, z:  0.0, chord: 3.8, thick: 0.85 },
      { x: 0.7, y: 0.0, z: -0.5, chord: 2.4, thick: 0.46 },
      { x: 1.5, y: 0.0, z: -1.35, chord: 1.35, thick: 0.24 },
      { x: 2.1, y: 0.0, z: -2.1, chord: 0.45, thick: 0.09 }
    ], 12);
    dorsalGeo.rotateZ(Math.PI * 0.5); // Stand vertically upward (+Y)

    // Sculpted 2-segment muscular laterally-compressed caudal peduncle (tail stock)
    const ped1Geo = this._loftBodyZ([
      { z: -5.4, cy: 0.0, rx: 0.68, ry: 1.28, topPinch: 0.24, botPinch: 0.24 },
      { z: -2.8, cy: 0.0, rx: 0.92, ry: 1.55, topPinch: 0.22, botPinch: 0.22 },
      { z:  0.4, cy: 0.0, rx: 1.15, ry: 1.72, topPinch: 0.20, botPinch: 0.20 }
    ], 16);
    const ped2Geo = this._loftBodyZ([
      { z: -4.4, cy: 0.0, rx: 0.46, ry: 0.72, topPinch: 0.22, botPinch: 0.22 },
      { z: -2.2, cy: 0.0, rx: 0.60, ry: 1.02, topPinch: 0.22, botPinch: 0.22 },
      { z:  0.4, cy: 0.0, rx: 0.74, ry: 1.30, topPinch: 0.22, botPinch: 0.22 }
    ], 14);

    // Authentic sweeping 3D hydrofoil half-fluke (mirrored cleanly on both sides with central V-notch!)
    const halfFlukeGeo = this._buildHydrofoilBlade([
      { x: 0.15, y: 0.0, z:  0.5, chord: 2.2, thick: 0.62 },
      { x: 1.6,  y: 0.0, z:  0.15, chord: 3.1, thick: 0.48 },
      { x: 3.6,  y: 0.0, z: -0.65, chord: 2.8, thick: 0.34 },
      { x: 5.8,  y: 0.0, z: -1.65, chord: 2.0, thick: 0.22 },
      { x: 7.7,  y: 0.0, z: -2.75, chord: 0.95, thick: 0.12 },
      { x: 8.6,  y: 0.0, z: -3.45, chord: 0.28, thick: 0.06 }
    ], 14);

    // Realistic long cambered Humpback pectoral flipper with scalloped leading-edge tubercles!
    const humpFlipperGeo = this._buildHydrofoilBlade([
      { x:  0.0, y:  0.0, z:  0.2, chord: 2.9, thick: 0.82, twist: 0.05 },
      { x:  2.4, y: -0.2, z:  0.55, chord: 3.2, thick: 0.64, twist: 0.02 },
      { x:  5.2, y: -0.45, z: -0.15, chord: 2.65, thick: 0.46, twist: -0.04 },
      { x:  8.0, y: -0.65, z: -1.15, chord: 1.95, thick: 0.30, twist: -0.08 },
      { x: 10.6, y: -0.78, z: -2.25, chord: 1.15, thick: 0.18, twist: -0.10 },
      { x: 12.0, y: -0.82, z: -3.05, chord: 0.38, thick: 0.08, twist: -0.12 }
    ], 14);
    const knobGeo = new THREE.SphereGeometry(0.28, 7, 6);

    const whaleOrbits = [
      { cx: 18,  cy: 76, cz: 35,  rx: 215, rz: 175, speed: 0.082, scale: 1.85, fig8: false, ampY: 16 },
      { cx: -24, cy: 112, cz: 14, rx: 245, rz: 195, speed: -0.070, scale: 2.15, fig8: true,  ampY: 18 },
      { cx: 40,  cy: 34, cz: 110, rx: 175, rz: 145, speed: 0.092, scale: 1.58, fig8: false, ampY: 12 },
      { cx: -45, cy: 52, cz: 45,  rx: 265, rz: 225, speed: 0.066, scale: 1.98, fig8: false, ampY: 20 },
      { cx: 10,  cy: 92, cz: -40, rx: 295, rz: 255, speed: -0.060, scale: 2.28, fig8: false, ampY: 15 }
    ];

    whaleOrbits.forEach((orb, idx) => {
      const rootG = new THREE.Group();
      const bodyTilt = new THREE.Group();

      bodyTilt.add(new THREE.Mesh(whaleBodyGeo, whaleMat));

      // Humpback sensory tubercle bumps along top of rostrum & chin
      for (let t = 0; t < 5; t++) {
        const tz = 10.6 + t * 0.95;
        const tx = 2.6 - t * 0.42;
        for (const side of [-1, 1]) {
          const kn = new THREE.Mesh(knobGeo, tubercleMat);
          kn.position.set(side * tx, 1.38 - t * 0.22, tz);
          kn.scale.set(1.0, 0.55, 1.1);
          bodyTilt.add(kn);
        }
      }

      const dorsal = new THREE.Mesh(dorsalGeo, finDarkMat);
      dorsal.position.set(0, 3.1, -3.4);
      bodyTilt.add(dorsal);

      // Glossy realistic whale eyes set just above the jaw corner
      const eyeGeo = new THREE.SphereGeometry(0.32, 10, 8);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eyeGeo, whaleEyeMat);
        eye.position.set(side * 3.85, -0.08, 9.6);
        bodyTilt.add(eye);
      }

      // Sculpted scalloped left & right pectoral flippers
      const flipL = new THREE.Group();
      flipL.position.set(4.05, -1.25, 4.6);
      flipL.add(new THREE.Mesh(humpFlipperGeo, finDarkMat));
      for (let k = 0; k < 5; k++) {
        const tk = new THREE.Mesh(knobGeo, tubercleMat);
        tk.position.set(2.2 + k * 1.95, -0.25 - k * 0.12, 1.85 - k * 0.62);
        flipL.add(tk);
      }

      const flipR = new THREE.Group();
      flipR.position.set(-4.05, -1.25, 4.6);
      const flipRInner = new THREE.Group();
      flipRInner.scale.x = -1;
      flipRInner.add(new THREE.Mesh(humpFlipperGeo, finDarkMat));
      for (let k = 0; k < 5; k++) {
        const tk = new THREE.Mesh(knobGeo, tubercleMat);
        tk.position.set(2.2 + k * 1.95, -0.25 - k * 0.12, 1.85 - k * 0.62);
        flipRInner.add(tk);
      }
      flipR.add(flipRInner);
      bodyTilt.add(flipL, flipR);

      // Articulated 3-segment smooth cetacean tail wave: ped1 -> ped2 -> twin hydrofoil fluke!
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.15, -11.2);
      tailPivot.add(new THREE.Mesh(ped1Geo, whaleMat));

      const tailMidPivot = new THREE.Group();
      tailMidPivot.position.set(0, 0, -5.0);
      tailMidPivot.add(new THREE.Mesh(ped2Geo, whaleMat));

      const flukePivot = new THREE.Group();
      flukePivot.position.set(0, 0, -4.1);
      const flukeL = new THREE.Mesh(halfFlukeGeo, flukeMat);
      const flukeR = new THREE.Mesh(halfFlukeGeo, flukeMat);
      flukeR.scale.x = -1;
      flukePivot.add(flukeL, flukeR);
      tailMidPivot.add(flukePivot);
      tailPivot.add(tailMidPivot);
      bodyTilt.add(tailPivot);

      rootG.add(bodyTilt);
      rootG.scale.setScalar(orb.scale);
      this.root.add(rootG);

      this.whales.push({
        rootG,
        bodyTilt,
        tailPivot,
        tailMidPivot,
        flukePivot,
        flipL,
        flipR,
        ...orb,
        phase: (idx / whaleOrbits.length) * Math.PI * 2 + rand() * 0.8,
        swimSpeed: 1.38 + rand() * 0.32
      });
    });
  }

  _buildDeepSeaFish(rand, auraTex) {
    // 1. 8 REALISTIC ABYSSAL HUMPBACK ANGLERFISH (Melanocetus — cavernous jaws, 22 curved fangs, rayed fins & pulsing esca!)
    const anglerSkinTex = this._createAnglerSkinTexture();
    const angMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: anglerSkinTex,
      bumpMap: anglerSkinTex,
      bumpScale: 0.12,
      roughness: 0.24,
      metalness: 0.15
    });
    const angMouthMat = new THREE.MeshStandardMaterial({
      color: 0x3b0c18,
      roughness: 0.2,
      side: THREE.DoubleSide
    });
    const angFinWebMat = new THREE.MeshStandardMaterial({
      color: 0x384d5e,
      emissive: 0x0e2a38,
      emissiveIntensity: 0.28,
      roughness: 0.25,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide
    });
    const angRayMat = new THREE.MeshStandardMaterial({ color: 0x222c38, roughness: 0.4 });
    const fangMat = new THREE.MeshStandardMaterial({
      color: 0xdff4f8,
      emissive: 0x2a6678,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      transparent: true,
      opacity: 0.92
    });
    const angEyeIrisMat = new THREE.MeshStandardMaterial({ color: 0x8cc2d4, emissive: 0x265e70, emissiveIntensity: 0.4, roughness: 0.08 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x05080f });

    // Sculpted asymmetric bulbous abyssal anglerfish body
    const angBodyGeo = this._loftBodyZ([
      { z: -3.2, cy: -0.1, rx: 0.35, ry: 0.62 },
      { z: -2.0, cy: -0.05, rx: 0.95, ry: 1.35 },
      { z: -0.6, cy:  0.1, rx: 1.85, ry: 2.25 },
      { z:  0.8, cy:  0.22, rx: 2.38, ry: 2.55, topPinch: 0.12 },
      { z:  2.0, cy:  0.42, rx: 2.15, ry: 1.95, botFlat: 0.45 },
      { z:  2.95, cy: 0.68, rx: 1.45, ry: 0.85, botFlat: 0.55, capFront: 0.25 }
    ], 22);

    // Sculpted upturned underbite mandible jaw
    const angJawGeo = this._loftBodyZ([
      { z:  0.0, cy: 0.0, rx: 2.05, ry: 0.95, topFlat: 0.55 },
      { z:  1.1, cy: 0.12, rx: 1.92, ry: 0.78, topFlat: 0.65 },
      { z:  2.2, cy: 0.38, rx: 1.52, ry: 0.52, topFlat: 0.72 },
      { z:  2.75, cy: 0.62, rx: 0.88, ry: 0.30, capFront: 0.18 }
    ], 18);

    // Curved inward-pointing translucent needle fang
    const makeCurvedFang = (len, rad) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, len * 0.55, -len * 0.08),
        new THREE.Vector3(0, len, -len * 0.28)
      ]);
      const g = new THREE.TubeGeometry(curve, 6, rad, 5, false);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = clamp(p.getY(i) / Math.max(0.01, len), 0, 1);
        const pt = curve.getPointAt(t);
        const s = Math.max(0.06, 1.0 - t * 0.94);
        p.setXYZ(i, pt.x + (p.getX(i) - pt.x) * s, p.getY(i), pt.z + (p.getZ(i) - pt.z) * s);
      }
      g.computeVertexNormals();
      return g;
    };
    const fangLongGeo = makeCurvedFang(1.18, 0.11);
    const fangShortGeo = makeCurvedFang(0.68, 0.08);

    // Helper: realistic translucent webbed rayed fin fan
    const buildRayedFin = (rayCount, len, spreadRad) => {
      const fg = new THREE.Group();
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      for (let k = 0; k <= rayCount; k++) {
        const a = -spreadRad * 0.5 + (k / rayCount) * spreadRad;
        const r = len * (0.86 + 0.14 * Math.sin((k / rayCount) * Math.PI));
        shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      shape.closePath();
      const web = new THREE.Mesh(new THREE.ShapeGeometry(shape), angFinWebMat);
      fg.add(web);
      const rayGeo = new THREE.CylinderGeometry(0.03, 0.055, 1, 4);
      rayGeo.rotateZ(-Math.PI * 0.5);
      rayGeo.translate(0.5, 0, 0);
      for (let k = 0; k <= rayCount; k++) {
        const a = -spreadRad * 0.5 + (k / rayCount) * spreadRad;
        const r = len * (0.88 + 0.12 * Math.sin((k / rayCount) * Math.PI));
        const ray = new THREE.Mesh(rayGeo, angRayMat);
        ray.scale.x = r;
        ray.rotation.z = a;
        fg.add(ray);
      }
      return fg;
    };

    const stalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.85, 1.55),
      new THREE.Vector3(0, 3.65, 2.75),
      new THREE.Vector3(0, 3.55, 4.55),
      new THREE.Vector3(0, 2.15, 5.25)
    ]);
    const stalkGeo = new THREE.TubeGeometry(stalkCurve, 12, 0.08, 6, false);
    const escaGeo = new THREE.SphereGeometry(0.46, 12, 10);
    escaGeo.scale(0.82, 1.25, 0.82);

    for (let i = 0; i < 8; i++) {
      const rootG = new THREE.Group();
      const lureHex = i % 2 === 0 ? 0x5effea : 0xffe45c;
      const lureMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: lureHex,
        emissiveIntensity: 1.6,
        roughness: 0.15,
        transparent: true,
        opacity: 0.92
      });

      rootG.add(new THREE.Mesh(angBodyGeo, angMat));

      // Dark cavernous mouth interior
      const cavity = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 10), angMouthMat);
      cavity.position.set(0, 0.05, 1.55);
      cavity.scale.set(0.95, 0.72, 0.85);
      rootG.add(cavity);

      // Upper jaw irregular translucent fangs pointing downward & inward
      for (let f = -4; f <= 4; f++) {
        const fa = f * 0.24;
        const fg = Math.abs(f) % 2 === 0 ? fangLongGeo : fangShortGeo;
        const fang = new THREE.Mesh(fg, fangMat);
        fang.position.set(Math.sin(fa) * 1.48, 0.36, 1.65 + Math.cos(fa) * 1.38);
        fang.rotation.set(Math.PI + 0.18, fa * 0.5, 0);
        rootG.add(fang);
      }

      // Articulated hinged lower mandible jaw with 11 long asymmetrical fangs!
      const jawPivot = new THREE.Group();
      jawPivot.position.set(0, -1.05, 0.65);
      jawPivot.add(new THREE.Mesh(angJawGeo, angMat));
      for (let f = -5; f <= 5; f++) {
        const fa = f * 0.22;
        const fg = Math.abs(f) % 2 === 1 ? fangLongGeo : fangShortGeo;
        const fang = new THREE.Mesh(fg, fangMat);
        fang.position.set(Math.sin(fa) * 1.52, 0.42 + Math.cos(fa) * 0.18, 0.95 + Math.cos(fa) * 1.45);
        fang.rotation.set(-0.22, fa * 0.4, 0);
        jawPivot.add(fang);
      }
      rootG.add(jawPivot);

      // Small glassy deep-sea eyes with dark pupils
      for (const side of [-1, 1]) {
        const eyeG = new THREE.Group();
        eyeG.position.set(side * 1.58, 1.12, 2.02);
        eyeG.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), angEyeIrisMat));
        const pup = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), pupilMat);
        pup.position.set(side * 0.16, 0.02, 0.16);
        eyeG.add(pup);
        rootG.add(eyeG);
      }

      // Translucent rayed dorsal, anal, caudal & fluttering pectoral fins!
      const dorsalFin = buildRayedFin(5, 1.9, 0.9);
      dorsalFin.rotation.set(0, Math.PI * 0.5, 0.55);
      dorsalFin.position.set(0, 1.35, -1.65);
      rootG.add(dorsalFin);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, -0.08, -3.05);
      const caudal = buildRayedFin(7, 2.9, 1.15);
      caudal.rotation.y = Math.PI * 0.5;
      tailPivot.add(caudal);
      rootG.add(tailPivot);

      const pecL = new THREE.Group();
      pecL.position.set(1.85, -0.35, -0.35);
      const pFinL = buildRayedFin(5, 1.75, 0.85);
      pFinL.rotation.y = 0.85;
      pecL.add(pFinL);
      const pecR = new THREE.Group();
      pecR.position.set(-1.85, -0.35, -0.35);
      const pFinR = buildRayedFin(5, 1.75, 0.85);
      pFinR.rotation.y = Math.PI - 0.85;
      pecR.add(pFinR);
      rootG.add(pecL, pecR);

      // Arching dorsal illicium spine & glowing bioluminescent esca lantern with dangling tendrils
      const stalk = new THREE.Mesh(stalkGeo, angRayMat);
      const lure = new THREE.Mesh(escaGeo, lureMat);
      lure.position.set(0, 2.15, 5.25);
      const lureGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: auraTex,
          color: lureHex,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      lureGlow.position.copy(lure.position);
      lureGlow.scale.set(5.8, 5.8, 1);
      rootG.add(stalk, lure, lureGlow);

      const sc = 1.55 + rand() * 0.72;
      rootG.scale.setScalar(sc);
      this.root.add(rootG);

      const a = (i / 8) * Math.PI * 2 + 0.4;
      const rad = 115 + rand() * 145;
      this.anglerfish.push({
        rootG,
        jawPivot,
        tailPivot,
        pecL,
        pecR,
        lureGlow,
        cx: Math.cos(a) * rad,
        cy: -14 + rand() * 52,
        cz: Math.sin(a) * rad,
        rx: 26 + rand() * 24,
        rz: 24 + rand() * 26,
        speed: (i % 2 === 0 ? 1 : -1) * (0.20 + rand() * 0.12),
        phase: rand() * Math.PI * 2
      });
    }

    // 2. 6 REALISTIC GIANT OCEANIC MANTA RAYS (3-segment hydrofoil waving wings, white chevrons & cephalic lobes!)
    const mantaTex = this._createMantaSkinTexture();
    const mantaMat = new THREE.MeshStandardMaterial({
      map: mantaTex,
      roughness: 0.24,
      metalness: 0.14
    });
    const mantaDarkMat = new THREE.MeshStandardMaterial({ color: 0x152232, roughness: 0.26, metalness: 0.16 });
    const mantaEyeMat = new THREE.MeshBasicMaterial({ color: 0x050a12 });

    // Sculpted central hydrodynamic manta disc with countershaded dorsal/ventral vertex colors
    const mantaDiscGeo = this._loftBodyZ([
      { z: -4.2, cy: 0.0, rx: 0.42, ry: 0.26 },
      { z: -2.4, cy: 0.0, rx: 1.55, ry: 0.56, botFlat: 0.35 },
      { z:  0.0, cy: 0.04, rx: 2.35, ry: 0.78, botFlat: 0.38 },
      { z:  2.2, cy: 0.02, rx: 2.15, ry: 0.68, botFlat: 0.45 },
      { z:  3.3, cy: -0.02, rx: 1.48, ry: 0.42, topFlat: 0.35, botFlat: 0.45 }
    ], 22);
    const mdp = mantaDiscGeo.attributes.position;
    const mdCols = new Float32Array(mdp.count * 3);
    const mdTop = new THREE.Color(0x162436);
    const mdBot = new THREE.Color(0xdcf0f4);
    const mdTmp = new THREE.Color();
    for (let i = 0; i < mdp.count; i++) {
      const mBelly = smoothstep(0.08, -0.26, mdp.getY(i));
      mdTmp.copy(mdTop).lerp(mdBot, mBelly);
      mdCols[i * 3] = mdTmp.r;
      mdCols[i * 3 + 1] = mdTmp.g;
      mdCols[i * 3 + 2] = mdTmp.b;
    }
    mantaDiscGeo.setAttribute('color', new THREE.BufferAttribute(mdCols, 3));
    const mantaBodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.14 });

    // 3-Segment articulated cambered manta pectoral wing (inner -> mid -> swept pointed tip!)
    const mWingInGeo = this._buildHydrofoilBlade([
      { x: 0.0, y: 0.0, z:  0.1, chord: 5.8, thick: 0.92 },
      { x: 1.6, y: 0.0, z: -0.1, chord: 5.1, thick: 0.68 },
      { x: 3.2, y: 0.0, z: -0.35, chord: 4.15, thick: 0.46 }
    ], 16);
    const mWingMidGeo = this._buildHydrofoilBlade([
      { x: 0.0, y: 0.0, z:  0.0, chord: 4.15, thick: 0.46 },
      { x: 1.6, y: 0.0, z: -0.35, chord: 3.15, thick: 0.30 },
      { x: 3.2, y: 0.0, z: -0.78, chord: 2.15, thick: 0.18 }
    ], 16);
    const mWingTipGeo = this._buildHydrofoilBlade([
      { x: 0.0, y: 0.0, z:  0.0, chord: 2.15, thick: 0.18 },
      { x: 1.5, y: 0.0, z: -0.55, chord: 1.15, thick: 0.10 },
      { x: 2.9, y: 0.0, z: -1.25, chord: 0.25, thick: 0.04 }
    ], 14);

    // Forward-curled cephalic feeding lobes flanking the wide terminal mouth
    const cephGeo = this._loftBodyZ([
      { z: 0.0, cy: 0.0, rx: 0.36, ry: 0.28 },
      { z: 1.1, cy: -0.04, rx: 0.28, ry: 0.34 },
      { z: 2.1, cy: -0.12, rx: 0.16, ry: 0.22 },
      { z: 2.55, cy: -0.15, rx: 0.08, ry: 0.10 }
    ], 10);
    const mantaTailGeo = new THREE.CylinderGeometry(0.14, 0.025, 10.8, 7);
    mantaTailGeo.rotateX(Math.PI * 0.5);
    mantaTailGeo.translate(0, 0, -9.2);
    const mantaDorsalGeo = this._buildHydrofoilBlade([
      { x: 0.0, y: 0.0, z: 0.0, chord: 1.2, thick: 0.28 },
      { x: 0.72, y: 0.0, z: -0.45, chord: 0.35, thick: 0.08 }
    ], 10);
    mantaDorsalGeo.rotateZ(Math.PI * 0.5);

    for (let i = 0; i < 6; i++) {
      const rootG = new THREE.Group();
      rootG.add(new THREE.Mesh(mantaDiscGeo, mantaBodyMat));
      rootG.add(new THREE.Mesh(mantaTailGeo, mantaDarkMat));
      const dFin = new THREE.Mesh(mantaDorsalGeo, mantaDarkMat);
      dFin.position.set(0, 0.22, -3.5);
      rootG.add(dFin);

      for (const side of [-1, 1]) {
        const lobe = new THREE.Mesh(cephGeo, mantaDarkMat);
        lobe.position.set(side * 1.42, -0.02, 2.85);
        lobe.rotation.y = -side * 0.16;
        lobe.rotation.z = side * 0.35;
        rootG.add(lobe);

        const mEye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), mantaEyeMat);
        mEye.position.set(side * 1.62, 0.08, 3.02);
        rootG.add(mEye);
      }

      // 3-Segment Left & Right Articulated Waving Wings!
      const buildMantaWing = (side) => {
        const wIn = new THREE.Group();
        wIn.position.set(side * 1.45, 0.02, 0.25);
        const m1 = new THREE.Mesh(mWingInGeo, mantaMat);
        if (side < 0) m1.scale.x = -1;
        wIn.add(m1);

        const wMid = new THREE.Group();
        wMid.position.set(side * 3.1, 0, -0.34);
        const m2 = new THREE.Mesh(mWingMidGeo, mantaMat);
        if (side < 0) m2.scale.x = -1;
        wMid.add(m2);

        const wTip = new THREE.Group();
        wTip.position.set(side * 3.1, 0, -0.76);
        const m3 = new THREE.Mesh(mWingTipGeo, mantaMat);
        if (side < 0) m3.scale.x = -1;
        wTip.add(m3);

        wMid.add(wTip);
        wIn.add(wMid);
        rootG.add(wIn);
        return { wIn, wMid, wTip };
      };
      const wingL = buildMantaWing(1);
      const wingR = buildMantaWing(-1);

      rootG.scale.setScalar(1.32 + rand() * 0.55);
      this.root.add(rootG);

      this.mantaRays.push({
        rootG,
        wingL,
        wingR,
        cx: (rand() - 0.5) * 140,
        cy: 34 + rand() * 72,
        cz: 40 + (rand() - 0.5) * 160,
        rx: 95 + rand() * 75,
        rz: 85 + rand() * 75,
        speed: (i % 2 === 0 ? 1 : -1) * (0.15 + rand() * 0.08),
        phase: rand() * Math.PI * 2,
        ampY: 9 + rand() * 8
      });
    }

    // 3. 180 REALISTIC SCULPTED SCHOOLING REEF & LANTERNFISH (fusiform body, dorsal/pectoral fins & forked crescent tail!)
    const fishScaleTex = this._createFishScaleTexture();
    const fishBodyGeo = this._loftBodyZ([
      { z: -1.45, cy: 0.0, rx: 0.06, ry: 0.14 },
      { z: -0.95, cy: 0.0, rx: 0.15, ry: 0.34 },
      { z: -0.35, cy: 0.02, rx: 0.28, ry: 0.56 },
      { z:  0.25, cy: 0.03, rx: 0.34, ry: 0.64 },
      { z:  0.85, cy: 0.01, rx: 0.27, ry: 0.48 },
      { z:  1.35, cy: -0.02, rx: 0.14, ry: 0.22 },
      { z:  1.58, cy: -0.03, rx: 0.05, ry: 0.09, capFront: 0.06 }
    ], 12);

    const makeFlatFin = (pts) => {
      const sh = new THREE.Shape();
      sh.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) sh.lineTo(pts[k][0], pts[k][1]);
      sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false });
      g.translate(0, 0, -0.015);
      return g;
    };
    // Deeply forked crescent caudal tail fin in YZ plane
    const fTailGeo = makeFlatFin([
      [0, 0.14], [-0.95, 0.68], [-0.52, 0.0], [-0.95, -0.68], [0, -0.14]
    ]);
    fTailGeo.rotateY(-Math.PI * 0.5);
    fTailGeo.translate(0, 0, -1.38);

    // Swept dorsal & anal fins
    const fDorsalGeo = makeFlatFin([[0.55, 0.56], [-0.25, 0.92], [-0.85, 0.42], [-0.65, 0.28]]);
    fDorsalGeo.rotateY(-Math.PI * 0.5);
    const fAnalGeo = makeFlatFin([[-0.2, -0.46], [-0.75, -0.76], [-0.95, -0.22]]);
    fAnalGeo.rotateY(-Math.PI * 0.5);

    // Paired swept pectoral fins
    const fPecL = makeFlatFin([[0, 0], [0.55, -0.12], [0.35, -0.34], [0, -0.2]]);
    fPecL.rotateY(0.55);
    fPecL.translate(0.28, -0.12, 0.42);
    const fPecR = makeFlatFin([[0, 0], [-0.55, -0.12], [-0.35, -0.34], [0, -0.2]]);
    fPecR.rotateY(-0.55);
    fPecR.translate(-0.28, -0.12, 0.42);

    const fishGeo = mergeLocalGeometries([fishBodyGeo, fTailGeo, fDorsalGeo, fAnalGeo, fPecL, fPecR]);
    const fishMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: fishScaleTex,
      emissive: 0x164a5e,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.52
    });

    const totalFish = 180;
    const fishInst = new THREE.InstancedMesh(fishGeo, fishMat, totalFish);
    fishInst.frustumCulled = false;
    const fishCols = [0x4cfaff, 0xff924c, 0xffe65c, 0xff78d8, 0x52ffb8].map((h) => new THREE.Color(h));
    const schoolSpecs = [
      { cx: 52, cy: 26, cz: -45, r: 44, speed: 0.48 },
      { cx: -64, cy: 48, cz: 58, r: 52, speed: -0.44 },
      { cx: 120, cy: 62, cz: 32, r: 58, speed: 0.42 },
      { cx: -22, cy: 20, cz: -84, r: 38, speed: 0.54 }, // Dancing right outside the Sea Cave mouth!
      { cx: 14, cy: 74, cz: 126, r: 62, speed: -0.38 }
    ];
    const fishMeta = [];
    for (let i = 0; i < totalFish; i++) {
      const sIdx = i % schoolSpecs.length;
      fishInst.setColorAt(i, fishCols[sIdx]);
      fishMeta.push({
        schoolIdx: sIdx,
        angOff: (Math.floor(i / schoolSpecs.length) / 36) * Math.PI * 2 + (rand() - 0.5) * 0.42,
        radOff: (rand() - 0.5) * 18,
        yOff: (rand() - 0.5) * 14,
        scale: 0.92 + rand() * 0.68,
        wobblePhase: rand() * Math.PI * 2
      });
    }
    if (fishInst.instanceColor) fishInst.instanceColor.needsUpdate = true;
    this.root.add(fishInst);
    this.fishSchools.push({ inst: fishInst, specs: schoolSpecs, meta: fishMeta, dummy: new THREE.Object3D() });

    // 4. 14 REALISTIC SCALLOPED SEA-NETTLE JELLYFISH (translucent umbrella bell, inner gonads, frilled oral arms & 12 silky tentacles!)
    const jBellGeo = new THREE.SphereGeometry(2.65, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const jPos = jBellGeo.attributes.position;
    for (let i = 0; i < jPos.count; i++) {
      const vx = jPos.getX(i), vy = jPos.getY(i), vz = jPos.getZ(i);
      const a = Math.atan2(vz, vx);
      const rimMask = smoothstep(0.9, -0.3, vy);
      const scallop = 1.0 + 0.08 * Math.sin(a * 12) * rimMask;
      jPos.setXYZ(i, vx * scallop, vy * 0.88 - 0.16 * Math.abs(Math.sin(a * 6)) * rimMask, vz * scallop);
    }
    jBellGeo.computeVertexNormals();

    // Frilled ribbon oral arm
    const oralGeo = new THREE.PlaneGeometry(0.85, 6.2, 2, 16);
    const op = oralGeo.attributes.position;
    for (let i = 0; i < op.count; i++) {
      const ox = op.getX(i), oy = op.getY(i);
      const t = (oy + 3.1) / 6.2;
      const taper = 0.25 + t * 0.85;
      const ruffle = Math.sin(oy * 3.4) * 0.34;
      op.setXYZ(i, ox * taper + ruffle, oy - 3.1, Math.cos(oy * 2.8) * 0.28);
    }
    oralGeo.computeVertexNormals();

    // Hair-thin sinuous marginal tentacle
    const makeTentacleGeo = (seed) => {
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const f = k / 6;
        pts.push(new THREE.Vector3(Math.sin(f * 4.5 + seed) * 0.45 * f, -f * 8.2, Math.cos(f * 3.8 + seed) * 0.45 * f));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.045, 4, false);
    };
    const tentGeos = [makeTentacleGeo(0.2), makeTentacleGeo(2.1), makeTentacleGeo(4.3)];

    const jCols = [0x4cfaff, 0xff62d8, 0x9e7aff, 0x62ffbe, 0xffa65c];
    for (let i = 0; i < 14; i++) {
      const hex = jCols[i % jCols.length];
      const jGroup = new THREE.Group();
      const jBellMat = new THREE.MeshPhysicalMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.55,
        roughness: 0.12,
        transparent: true,
        opacity: 0.46,
        side: THREE.DoubleSide
      });
      const jCoreMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: hex,
        emissiveIntensity: 1.15,
        roughness: 0.2,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide
      });

      const bell = new THREE.Mesh(jBellGeo, jBellMat);
      jGroup.add(bell);

      // Glowing clover-shaped inner medusa core inside translucent umbrella
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), jCoreMat);
      core.position.y = 0.72;
      core.scale.set(1.1, 0.65, 1.1);
      bell.add(core);

      // 4 flowing ruffled central oral arms
      const tentGroup = new THREE.Group();
      for (let o = 0; o < 4; o++) {
        const oa = (o / 4) * Math.PI * 2;
        const arm = new THREE.Mesh(oralGeo, jCoreMat);
        arm.position.set(Math.cos(oa) * 0.42, 0.2, Math.sin(oa) * 0.42);
        arm.rotation.y = oa;
        tentGroup.add(arm);
      }
      // 12 delicate sinuous marginal tentacles ringing the scalloped bell rim
      for (let t = 0; t < 12; t++) {
        const ta = (t / 12) * Math.PI * 2;
        const tent = new THREE.Mesh(tentGeos[t % tentGeos.length], jBellMat);
        tent.position.set(Math.cos(ta) * 2.15, -0.25, Math.sin(ta) * 2.15);
        tentGroup.add(tent);
      }
      jGroup.add(tentGroup);

      const ja = (i / 14) * Math.PI * 2 + rand() * 0.4;
      const jd = 68 + rand() * 195;
      const jy = 14 + rand() * 98;
      jGroup.position.set(Math.cos(ja) * jd, jy, Math.sin(ja) * jd);
      jGroup.scale.setScalar(0.85 + rand() * 0.82);
      this.root.add(jGroup);
      this.jellyfish.push({
        group: jGroup,
        bell,
        tentGroup,
        baseY: jy,
        phase: rand() * Math.PI * 2,
        speed: 1.15 + rand() * 0.65
      });
    }
  }

  _buildMermaids(rand) {
    // 7 ETHEREAL, CLASSICALLY SCULPTED 3D MERMAIDS WITH PAINTED PORTRAIT FACES,
    // LUSH SILK UNDERWATER HAIR, MOTHER-OF-PEARL BODICES, SHIMMERING SCALES & GOSSAMER VEIL FLUKES!

    // Helper: graceful sculpted silky hair ribbon curving freely in 3D space (replaces tube hair!)
    const buildFlowingHairRibbon = (ctrlPts, rootW, tipW, segsL = 14) => {
      const curve = new THREE.CatmullRomCurve3(ctrlPts);
      const pos = [];
      const uvs = [];
      const idx = [];
      const upRef = new THREE.Vector3(0, 0, 1);
      const tan = new THREE.Vector3();
      const side = new THREE.Vector3();
      const pt = new THREE.Vector3();
      for (let i = 0; i <= segsL; i++) {
        const t = i / segsL;
        curve.getPointAt(t, pt);
        curve.getTangentAt(t, tan).normalize();
        side.crossVectors(tan, upRef);
        if (side.lengthSq() < 0.01) side.set(1, 0, 0);
        else side.normalize();
        const w = lerp(rootW, tipW, Math.pow(t, 0.85)) * (0.85 + 0.15 * Math.sin(t * Math.PI));
        const curlZ = Math.sin(t * Math.PI * 2.0) * 0.08;
        pos.push(
          pt.x - side.x * w * 0.5, pt.y - side.y * w * 0.5, pt.z - side.z * w * 0.5 + curlZ,
          pt.x,                    pt.y,                    pt.z + 0.04 + curlZ,
          pt.x + side.x * w * 0.5, pt.y + side.y * w * 0.5, pt.z + side.z * w * 0.5 + curlZ
        );
        uvs.push(0, t, 0.5, t, 1, t);
      }
      for (let i = 0; i < segsL; i++) {
        const r0 = i * 3;
        const r1 = (i + 1) * 3;
        idx.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
        idx.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };

    // Helper: gracefully arched feminine classical torso with natural underwater lumbar S-curve!
    const torsoGeo = this._loftBodyY([
      { y: 0.00, rx: 0.54, rz: 0.39, cz: -0.05 },                  // sculpted hips meeting pearled waist
      { y: 0.24, rx: 0.45, rz: 0.34, cz: -0.01 },                  // lower hip curve
      { y: 0.56, rx: 0.35, rz: 0.27, cz:  0.04, backIndent: 0.14 },// slender arched waist
      { y: 0.92, rx: 0.43, rz: 0.32, cz:  0.07, backIndent: 0.10 },// ribcage
      { y: 1.28, rx: 0.49, rz: 0.38, cz:  0.09, frontBulge: 0.26 },// sculpted feminine bust & shoulder blades
      { y: 1.62, rx: 0.58, rz: 0.29, cz:  0.03 },                  // delicate collarbones & rounded shoulders
      { y: 1.84, rx: 0.22, rz: 0.20, cz:  0.03 },                  // base of graceful neck
      { y: 2.22, rx: 0.16, rz: 0.17, cz:  0.06 }                   // slender arched neck supporting head
    ], 26);

    // Classical 1:7.5 proportioned sculpted oval head (delicate chin, smooth brow, whisper-subtle 3D nose bridge!)
    const headGeo = this._loftBodyY([
      { y: -0.34, rx: 0.14, rz: 0.16, cz:  0.05 }, // delicate chin
      { y: -0.20, rx: 0.28, rz: 0.32, cz:  0.04 }, // sculpted jawline
      { y: -0.04, rx: 0.33, rz: 0.38, cz:  0.03, frontBulge: 0.08 }, // cheekbones & soft nose tip contour
      { y:  0.12, rx: 0.34, rz: 0.39, cz:  0.00 }, // brow & temples
      { y:  0.30, rx: 0.33, rz: 0.38, cz: -0.02 }, // upper cranium
      { y:  0.44, rx: 0.22, rz: 0.26, cz: -0.03 },
      { y:  0.50, rx: 0.08, rz: 0.10, cz: -0.03 }
    ], 26);

    // Smooth rounded deltoid shoulder cap + slender 2-joint sculpted arms & graceful splayed hands
    const deltoidGeo = new THREE.SphereGeometry(0.18, 12, 10);
    deltoidGeo.scale(1.15, 0.95, 0.95);
    const upperArmGeo = this._loftBodyY([
      { y: -1.06, rx: 0.10, rz: 0.10 },
      { y: -0.52, rx: 0.125, rz: 0.125 },
      { y:  0.04, rx: 0.155, rz: 0.145 }
    ], 14);
    const foreArmGeo = this._loftBodyY([
      { y: -1.34, rx: 0.035, rz: 0.095 }, // slender tapered fingertips
      { y: -1.16, rx: 0.065, rz: 0.105 }, // graceful palm
      { y: -0.96, rx: 0.068, rz: 0.078 }, // delicate wrist
      { y: -0.48, rx: 0.098, rz: 0.098 },
      { y:  0.04, rx: 0.102, rz: 0.102 }
    ], 14);

    // Fluted mother-of-pearl scallop shell cup (sculpted radial ridges hugging the chest!)
    const scallopGeo = new THREE.SphereGeometry(0.27, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const spPos = scallopGeo.attributes.position;
    for (let i = 0; i < spPos.count; i++) {
      const x = spPos.getX(i), y = spPos.getY(i), z = spPos.getZ(i);
      const a = Math.atan2(z, x);
      const flute = 1.0 + 0.075 * Math.sin(a * 9.0) * smoothstep(0.08, 0.25, Math.hypot(x, z));
      spPos.setXYZ(i, x * flute * 1.12, y * 0.42, z * flute * 0.94);
    }
    scallopGeo.rotateX(Math.PI * 0.5);
    scallopGeo.computeVertexNormals();

    // Seamless overlapping 3-segment sculpted sinuous scaly mermaid tail (graceful long aquatic silhouette!)
    const tailSeg1Geo = this._loftBodyY([
      { y: -1.92, rx: 0.39, rz: 0.33, cz:  0.02 },
      { y: -1.00, rx: 0.50, rz: 0.40, cz: -0.02 },
      { y: -0.22, rx: 0.57, rz: 0.43, cz: -0.05 },
      { y:  0.14, rx: 0.55, rz: 0.40, cz: -0.05 } // tucks seamlessly inside waist/hip contour!
    ], 26);
    const tailSeg2Geo = this._loftBodyY([
      { y: -1.86, rx: 0.23, rz: 0.20 },
      { y: -0.94, rx: 0.32, rz: 0.27 },
      { y:  0.16, rx: 0.41, rz: 0.34 } // overlaps cleanly inside tailSeg1
    ], 22);
    const tailSeg3Geo = this._loftBodyY([
      { y: -1.68, rx: 0.11, rz: 0.10 },
      { y: -0.82, rx: 0.18, rz: 0.16 },
      { y:  0.14, rx: 0.25, rz: 0.21 } // overlaps cleanly inside tailSeg2
    ], 18);

    // Sweeping wide lyre-shaped gossamer hydrofoil caudal fluke (graceful Betta/Siren silhouette!)
    const mHalfFlukeGeo = this._buildHydrofoilBlade([
      { x: 0.02, y: 0.0, z:  0.22, chord: 0.85, thick: 0.13 },
      { x: 0.55, y: 0.0, z: -0.25, chord: 1.75, thick: 0.10 },
      { x: 1.35, y: 0.0, z: -1.05, chord: 2.35, thick: 0.075 },
      { x: 2.25, y: 0.0, z: -2.05, chord: 2.10, thick: 0.05 },
      { x: 3.10, y: 0.0, z: -3.15, chord: 1.15, thick: 0.03 },
      { x: 3.65, y: 0.0, z: -3.95, chord: 0.28, thick: 0.015 }
    ], 14);
    mHalfFlukeGeo.rotateX(-Math.PI * 0.5); // Sweeps gracefully downward & outward behind her tail!

    // Inner gossamer silk ribbon trailers flanking the fluke center notch!
    const innerVeilGeo = this._buildHydrofoilBlade([
      { x: 0.02, y: 0.0, z:  0.0,  chord: 0.65, thick: 0.06 },
      { x: 0.52, y: 0.0, z: -0.95, chord: 0.95, thick: 0.04 },
      { x: 0.92, y: 0.0, z: -2.25, chord: 0.42, thick: 0.02 }
    ], 10);
    innerVeilGeo.rotateX(-Math.PI * 0.5);

    // Translucent flowing hip-peplum fin veils & delicate dorsal tail-spine veil
    const hipVeilGeo = this._buildHydrofoilBlade([
      { x: 0.0,  y: 0.0, z:  0.08, chord: 1.15, thick: 0.06 },
      { x: 0.55, y: 0.0, z: -0.35, chord: 1.10, thick: 0.04 },
      { x: 1.15, y: 0.0, z: -0.92, chord: 0.65, thick: 0.025 },
      { x: 1.55, y: 0.0, z: -1.42, chord: 0.18, thick: 0.012 }
    ], 12);
    hipVeilGeo.rotateX(-Math.PI * 0.5);

    const dorsalVeilGeo = this._buildHydrofoilBlade([
      { x: 0.0,  y: 0.0, z:  0.0, chord: 1.65, thick: 0.05 },
      { x: 0.35, y: 0.0, z: -0.2, chord: 1.35, thick: 0.03 },
      { x: 0.68, y: 0.0, z: -0.5, chord: 0.35, thick: 0.015 }
    ], 10);
    dorsalVeilGeo.rotateX(-Math.PI * 0.5);
    dorsalVeilGeo.rotateY(Math.PI * 0.5);

    const earFinGeo = this._buildHydrofoilBlade([
      { x: 0.0,  y: 0.0, z:  0.0,  chord: 0.24, thick: 0.03 },
      { x: 0.18, y: 0.0, z: -0.10, chord: 0.18, thick: 0.015 },
      { x: 0.34, y: 0.0, z: -0.22, chord: 0.06, thick: 0.008 }
    ], 8);
    earFinGeo.rotateX(-Math.PI * 0.5);

    // Pre-built lush silky layered hair ribbons: primary crown cascade + secondary billowing tips!
    const primaryHairRibbons = [
      buildFlowingHairRibbon([new THREE.Vector3( 0.00, 0.20, -0.26), new THREE.Vector3( 0.02, -0.65, -0.52), new THREE.Vector3(-0.04, -1.65, -0.64), new THREE.Vector3( 0.02, -2.55, -0.56)], 0.38, 0.12),
      buildFlowingHairRibbon([new THREE.Vector3( 0.20, 0.18, -0.20), new THREE.Vector3( 0.34, -0.60, -0.45), new THREE.Vector3( 0.44, -1.55, -0.58), new THREE.Vector3( 0.38, -2.42, -0.46)], 0.34, 0.10),
      buildFlowingHairRibbon([new THREE.Vector3(-0.20, 0.18, -0.20), new THREE.Vector3(-0.34, -0.60, -0.45), new THREE.Vector3(-0.44, -1.55, -0.58), new THREE.Vector3(-0.38, -2.42, -0.46)], 0.34, 0.10),
      buildFlowingHairRibbon([new THREE.Vector3( 0.30, 0.12, -0.02), new THREE.Vector3( 0.48, -0.52, -0.22), new THREE.Vector3( 0.62, -1.35, -0.42), new THREE.Vector3( 0.58, -2.18, -0.35)], 0.28, 0.08),
      buildFlowingHairRibbon([new THREE.Vector3(-0.30, 0.12, -0.02), new THREE.Vector3(-0.48, -0.52, -0.22), new THREE.Vector3(-0.62, -1.35, -0.42), new THREE.Vector3(-0.58, -2.18, -0.35)], 0.28, 0.08),
      // Delicate face-framing temple wisps sweeping gracefully past her cheeks
      buildFlowingHairRibbon([new THREE.Vector3( 0.26, 0.22,  0.16), new THREE.Vector3( 0.38, -0.18,  0.10), new THREE.Vector3( 0.46, -0.78, -0.16), new THREE.Vector3( 0.42, -1.42, -0.32)], 0.20, 0.05),
      buildFlowingHairRibbon([new THREE.Vector3(-0.26, 0.22,  0.16), new THREE.Vector3(-0.38, -0.18,  0.10), new THREE.Vector3(-0.46, -0.78, -0.16), new THREE.Vector3(-0.42, -1.42, -0.32)], 0.20, 0.05)
    ];
    const trailingHairRibbons = [
      buildFlowingHairRibbon([new THREE.Vector3( 0.00, 0.0, 0.0), new THREE.Vector3( 0.14, -0.75, -0.16), new THREE.Vector3(-0.08, -1.65, -0.08), new THREE.Vector3( 0.06, -2.35, -0.18)], 0.28, 0.04),
      buildFlowingHairRibbon([new THREE.Vector3( 0.28, 0.0, 0.0), new THREE.Vector3( 0.42, -0.70, -0.14), new THREE.Vector3( 0.34, -1.55, -0.22), new THREE.Vector3( 0.48, -2.25, -0.10)], 0.24, 0.04),
      buildFlowingHairRibbon([new THREE.Vector3(-0.28, 0.0, 0.0), new THREE.Vector3(-0.42, -0.70, -0.14), new THREE.Vector3(-0.34, -1.55, -0.22), new THREE.Vector3(-0.48, -2.25, -0.10)], 0.24, 0.04),
      buildFlowingHairRibbon([new THREE.Vector3( 0.48, 0.05, 0.10), new THREE.Vector3( 0.65, -0.62, -0.08), new THREE.Vector3( 0.56, -1.38, -0.18), new THREE.Vector3( 0.68, -1.95, -0.05)], 0.20, 0.03),
      buildFlowingHairRibbon([new THREE.Vector3(-0.48, 0.05, 0.10), new THREE.Vector3(-0.65, -0.62, -0.08), new THREE.Vector3(-0.56, -1.38, -0.18), new THREE.Vector3(-0.68, -1.95, -0.05)], 0.20, 0.03)
    ];

    const crownHairGeo = new THREE.SphereGeometry(0.40, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    crownHairGeo.scale(1.00, 1.18, 1.14);
    const bangGeos = [-1, 1].map((side) => buildFlowingHairRibbon([
      new THREE.Vector3(side * 0.02, 0.30, 0.34),
      new THREE.Vector3(side * 0.22, 0.24, 0.30),
      new THREE.Vector3(side * 0.35, 0.08, 0.14),
      new THREE.Vector3(side * 0.38, -0.18, -0.06)
    ], 0.18, 0.12, 8));

    const pearlGeo = new THREE.SphereGeometry(0.052, 8, 6);
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffaf0,
      emissive: 0x99d6d0,
      emissiveIntensity: 0.22,
      roughness: 0.12,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08
    });

    const mermaidThemes = [
      { skin: 0xf0cbb2, eye: 0x1aa89c, lip: 0xd46e6c, brow: 0x6b2824, tail: 0x129e92, fin: 0x62ffea, hair: 0x9e322b, hairHi: 0xe67c52, shell: 0xf7e4ba }, // Venetian Auburn & Sea-Emerald
      { skin: 0xf4d5be, eye: 0x2682d6, lip: 0xd97d82, brow: 0x9e7d4a, tail: 0x1e66c4, fin: 0x7ef0ff, hair: 0xd6b064, hairHi: 0xfff0ba, shell: 0xf7c8e0 }, // Golden-Haired Sapphire Siren
      { skin: 0xc99374, eye: 0x8e5ce6, lip: 0xb85862, brow: 0x1a1e30, tail: 0x6438b8, fin: 0xd4a4ff, hair: 0x182238, hairHi: 0x4c6ea8, shell: 0xffe4a0 }, // Moonlit Raven & Amethyst Nymph
      { skin: 0xe8bea2, eye: 0x22a88c, lip: 0xcf6a7a, brow: 0x8f827c, tail: 0xc43c7a, fin: 0xffa8d8, hair: 0xd8dce6, hairHi: 0xffffff, shell: 0x8cfce8 }, // Moon-Silver & Coral-Pearl Siren
      { skin: 0xdba98c, eye: 0x1fa684, lip: 0xc96c6a, brow: 0x4a261e, tail: 0x168f7a, fin: 0x82ffe2, hair: 0x5c2b20, hairHi: 0xb86646, shell: 0xffe8a6 }  // Chestnut & Jade Reef Siren
    ];

    const mermaidRoutes = [
      { cx: -26, cy: 30, cz: -72, rx: 32, rz: 24, speed: 0.28, scale: 2.75 },  // Greeting gracefully near the Sea Cave mouth!
      { cx: 36,  cy: 34, cz: -82, rx: 28, rz: 26, speed: -0.26, scale: 2.65 }, // Right coral garden beside Sea Cave
      { cx: 74,  cy: 50, cz: 14,  rx: 42, rz: 36, speed: 0.24, scale: 2.85 },  // Right along the opening swim orbit!
      { cx: -88, cy: 44, cz: 46,  rx: 46, rz: 38, speed: -0.22, scale: 2.75 },
      { cx: 14,  cy: 42, cz: 102, rx: 46, rz: 38, speed: 0.25, scale: 2.85 },  // Gliding serenely near the Sunken Buddha!
      { cx: 120, cy: 56, cz: -98, rx: 40, rz: 36, speed: -0.24, scale: 2.7 },
      { cx: -112, cy: 60, cz: -114, rx: 44, rz: 34, speed: 0.23, scale: 2.75 }
    ];

    mermaidRoutes.forEach((rt, idx) => {
      const th = mermaidThemes[idx % mermaidThemes.length];
      const { map: scaleMap, bumpMap: scaleBump } = this._createMermaidScaleTexture(th.tail, th.fin);
      const faceTex = this._createMermaidFaceTexture(th.skin, th.eye, th.lip, th.brow);
      const hairTex = this._createMermaidHairTexture(th.hair, th.hairHi);
      const finTex = this._createMermaidFinTexture(th.tail, th.fin);

      const skinMat = new THREE.MeshPhysicalMaterial({
        color: th.skin,
        emissive: 0x22120e,
        emissiveIntensity: 0.12,
        roughness: 0.34,
        metalness: 0.02,
        sheen: 0.38,
        sheenColor: new THREE.Color(0xffe8d6)
      });
      const faceMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: faceTex,
        emissive: 0x1e100d,
        emissiveIntensity: 0.1,
        roughness: 0.32,
        metalness: 0.02,
        sheen: 0.35,
        sheenColor: new THREE.Color(0xffe8d8)
      });
      const tailMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: scaleMap,
        bumpMap: scaleBump,
        bumpScale: 0.065,
        emissive: th.tail,
        emissiveIntensity: 0.18,
        roughness: 0.18,
        metalness: 0.42,
        clearcoat: 0.78,
        clearcoatRoughness: 0.14,
        sheen: 0.55,
        sheenColor: new THREE.Color(th.fin)
      });
      const finMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: finTex,
        emissive: th.fin,
        emissiveIntensity: 0.28,
        roughness: 0.14,
        metalness: 0.14,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const hairMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: hairTex,
        roughness: 0.30,
        metalness: 0.14,
        sheen: 0.75,
        sheenColor: new THREE.Color(th.hairHi),
        side: THREE.DoubleSide
      });
      const shellMat = new THREE.MeshPhysicalMaterial({
        color: th.shell,
        emissive: th.shell,
        emissiveIntensity: 0.16,
        roughness: 0.18,
        metalness: 0.32,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12
      });

      const rootG = new THREE.Group();
      const swimBody = new THREE.Group();
      swimBody.rotation.x = Math.PI * 0.44;

      // 1. Gracefully arched classical torso + fluted mother-of-pearl scallop bodice & pearl jewelry!
      swimBody.add(new THREE.Mesh(torsoGeo, skinMat));

      for (const side of [-1, 1]) {
        const sc = new THREE.Mesh(scallopGeo, shellMat);
        sc.position.set(side * 0.21, 1.29, 0.34);
        sc.rotation.set(-0.08, side * 0.24, side * -0.1);
        swimBody.add(sc);
      }

      // Delicate draping pearl necklace & pearled waist-girdle crowning the scale line!
      for (let p = -4; p <= 4; p++) {
        const a = p * 0.24;
        const np = new THREE.Mesh(pearlGeo, pearlMat);
        np.position.set(Math.sin(a) * 0.24, 1.76 - Math.cos(a) * 0.10, 0.12 + Math.cos(a) * 0.16);
        np.scale.setScalar(0.62);
        swimBody.add(np);
      }
      for (let p = 0; p < 14; p++) {
        const a = (p / 14) * Math.PI * 2;
        const wp = new THREE.Mesh(pearlGeo, pearlMat);
        const vDip = Math.max(0, Math.sin(a)) * 0.14; // graceful V-dip at front of waist!
        wp.position.set(Math.cos(a) * 0.55, 0.04 - vDip, -0.04 + Math.sin(a) * 0.41);
        wp.scale.setScalar(0.75);
        swimBody.add(wp);
      }

      // 2. Classically proportioned head with painterly portrait face, pearl circlet, ear-fins & lush underwater silk hair!
      const headG = new THREE.Group();
      headG.position.set(0, 2.52, 0.07);
      headG.rotation.x = -0.76; // Serene forward-looking underwater swimmer's gaze!
      headG.add(new THREE.Mesh(headGeo, faceMat));

      // Delicate translucent aquatic ear-fins swept backward behind her temples
      for (const side of [-1, 1]) {
        const ef = new THREE.Mesh(earFinGeo, finMat);
        ef.position.set(side * 0.31, 0.04, -0.02);
        if (side < 0) ef.scale.x = -1;
        ef.rotation.y = side * 0.45;
        ef.rotation.z = side * 0.18;
        headG.add(ef);
      }

      // Soft full-volume scalp hair cap + Botticelli parted hairline waves framing her forehead
      const crownHair = new THREE.Mesh(crownHairGeo, hairMat);
      crownHair.position.set(0, 0.12, -0.06);
      crownHair.rotation.x = -0.34;
      headG.add(crownHair);

      bangGeos.forEach((bg) => headG.add(new THREE.Mesh(bg, hairMat)));

      // Delicate luminous ocean-pearl tiara circlet resting across her hairline
      for (let p = -3; p <= 3; p++) {
        const a = p * 0.34;
        const tp = new THREE.Mesh(pearlGeo, pearlMat);
        tp.position.set(Math.sin(a) * 0.35, 0.27 - Math.abs(p) * 0.022, 0.07 + Math.cos(a) * 0.33);
        tp.scale.setScalar(p === 0 ? 0.95 : 0.62);
        headG.add(tp);
      }

      // 2-Stage Articulated Billowing Silk Hair Cascade (primary crown flow -> undulating trailing ends!)
      const hairWave1 = new THREE.Group();
      hairWave1.position.set(0, 0.10, -0.04);
      primaryHairRibbons.forEach((hg) => hairWave1.add(new THREE.Mesh(hg, hairMat)));

      const hairWave2 = new THREE.Group();
      hairWave2.position.set(0, -2.18, -0.46);
      trailingHairRibbons.forEach((hg) => hairWave2.add(new THREE.Mesh(hg, hairMat)));
      hairWave1.add(hairWave2);
      headG.add(hairWave1);
      swimBody.add(headG);

      // 3. Sculpted Deltoid Shoulders & Graceful 2-Joint Articulated Swimming Arms
      const buildArm = (side) => {
        const sh = new THREE.Group();
        sh.position.set(side * 0.58, 1.62, 0.03);
        sh.rotation.set(0.38, 0, side * 0.42);
        sh.add(new THREE.Mesh(deltoidGeo, skinMat));
        sh.add(new THREE.Mesh(upperArmGeo, skinMat));
        const el = new THREE.Group();
        el.position.set(0, -1.02, 0);
        el.rotation.set(0.42, 0, -side * 0.22);
        el.add(new THREE.Mesh(foreArmGeo, skinMat));
        sh.add(el);
        swimBody.add(sh);
        return { sh, el };
      };
      const armL = buildArm(1);
      const armR = buildArm(-1);

      // 4. Gossamer Translucent Hip-Peplum Veils draping gracefully over her iridescent hips!
      for (const side of [-1, 1]) {
        const hv = new THREE.Mesh(hipVeilGeo, finMat);
        hv.position.set(side * 0.46, 0.0, -0.04);
        if (side < 0) hv.scale.x = -1;
        hv.rotation.z = side * 0.16;
        hv.rotation.y = side * 0.22;
        swimBody.add(hv);
      }

      // 5. Seamless 3-Segment Iridescent Scaled Tail + Gossamer Dorsal Veil + Wide Lyre Caudal Fluke!
      const tailUpper = new THREE.Group();
      tailUpper.position.set(0, 0.0, 0);
      tailUpper.add(new THREE.Mesh(tailSeg1Geo, tailMat));

      const tailMid = new THREE.Group();
      tailMid.position.set(0, -1.86, 0.01);
      tailMid.add(new THREE.Mesh(tailSeg2Geo, tailMat));
      const dVeil = new THREE.Mesh(dorsalVeilGeo, finMat);
      dVeil.position.set(0, -0.95, -0.26);
      tailMid.add(dVeil);

      const tailLower = new THREE.Group();
      tailLower.position.set(0, -1.80, 0);
      tailLower.add(new THREE.Mesh(tailSeg3Geo, tailMat));

      const tailFin = new THREE.Group();
      tailFin.position.set(0, -1.62, 0);
      const flL = new THREE.Mesh(mHalfFlukeGeo, finMat);
      const flR = new THREE.Mesh(mHalfFlukeGeo, finMat);
      flR.scale.x = -1;
      const ivL = new THREE.Mesh(innerVeilGeo, finMat);
      ivL.position.set(0.06, -0.15, 0.02);
      const ivR = new THREE.Mesh(innerVeilGeo, finMat);
      ivR.position.set(-0.06, -0.15, 0.02);
      ivR.scale.x = -1;
      tailFin.add(flL, flR, ivL, ivR);

      tailLower.add(tailFin);
      tailMid.add(tailLower);
      tailUpper.add(tailMid);
      swimBody.add(tailUpper);

      rootG.add(swimBody);
      rootG.scale.setScalar(rt.scale);
      this.root.add(rootG);

      this.mermaids.push({
        rootG,
        swimBody,
        headG,
        tailUpper,
        tailMid,
        tailLower,
        tailFin,
        hairWave1,
        hairWave2,
        armL,
        armR,
        ...rt,
        phase: rand() * Math.PI * 2,
        ampY: 6 + rand() * 5,
        kickSpeed: 2.05 + rand() * 0.45
      });
    });
  }

  _buildWhirlpools(rand) {
    // 4 COLOSSAL SPINNING 3D UNDERWATER WHIRLPOOLS WITH INTERACTIVE SWIRLING CURRENTS!
    const candidates = [
      { x: -170, z: 96,  dir: 1 },
      { x: 178,  z: -68, dir: -1 },
      { x: 136,  z: 172, dir: 1 },
      { x: -186, z: -48, dir: -1 }
    ];

    const funnelH = 148;
    const funnelGeo = new THREE.CylinderGeometry(36, 7.5, funnelH, 36, 20, true);
    const ringGeo = new THREE.TorusGeometry(1.0, 0.055, 8, 36);
    ringGeo.rotateX(Math.PI * 0.5);
    const bubbleOrbGeo = new THREE.SphereGeometry(0.95, 8, 6);
    const foamBubbleMat = new THREE.MeshBasicMaterial({
      color: 0xbefeff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    candidates.forEach((cand, idx) => {
      let wx = cand.x;
      let wz = cand.z;
      // Nudge gently outward if an island sits nearby so every whirlpool spins in clear open water
      for (let attempt = 0; attempt < 8; attempt++) {
        if (this.isClearOfIslands(wx, 38, wz, 34)) break;
        const a = Math.atan2(wz, wx) + 0.35;
        const d = Math.hypot(wx, wz) + 22;
        wx = Math.cos(a) * d;
        wz = Math.sin(a) * d;
      }

      const baseY = 18;
      const group = new THREE.Group();
      group.position.set(wx, baseY, wz);

      const uniforms = {
        uTime: { value: 0 },
        uDir: { value: cand.dir }
      };
      const funnelMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms,
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uDir;
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec3 p = position;
            // Subtle organic swirling wobble along the vortex funnel
            float wave = sin(uv.y * 12.0 - uTime * 3.4) * 1.4;
            p.x += wave * (0.4 + uv.y * 0.6);
            p.z += cos(uv.y * 11.0 - uTime * 3.1) * 1.4 * (0.4 + uv.y * 0.6);
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWorldPos = wp.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uDir;
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            float angle = vUv.x * 6.28318;
            float spiral1 = pow(0.5 + 0.5 * sin(angle * 4.0 + vUv.y * 18.0 * uDir - uTime * 5.2 * uDir), 3.0);
            float spiral2 = pow(0.5 + 0.5 * cos(angle * 7.0 + vUv.y * 26.0 * uDir - uTime * 7.4 * uDir), 4.0);
            float vFade = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
            vec3 tealCol = vec3(0.18, 0.88, 0.96);
            vec3 foamCol = vec3(0.84, 1.0, 1.0);
            vec3 col = mix(tealCol, foamCol, clamp(spiral1 * 0.6 + spiral2 * 0.7, 0.0, 1.0));
            float alpha = (0.14 + spiral1 * 0.34 + spiral2 * 0.32) * vFade;
            gl_FragColor = vec4(col, alpha);
          }
        `
      });

      const funnel = new THREE.Mesh(funnelGeo, funnelMat);
      group.add(funnel);

      // 6 luminous spinning foam vortex rings descending down the whirlpool throat
      const rings = [];
      for (let r = 0; r < 6; r++) {
        const frac = r / 5;
        const rad = lerp(9.5, 34.5, frac);
        const rm = new THREE.Mesh(ringGeo, foamBubbleMat);
        rm.position.y = lerp(-funnelH * 0.42, funnelH * 0.42, frac);
        rm.scale.setScalar(rad);
        group.add(rm);
        rings.push({ mesh: rm, baseY: rm.position.y, speed: (2.8 - frac * 1.4) * cand.dir, phase: r * 1.1 });
      }

      // 22 churning bubble droplets whipping around the whirlpool helix!
      const wBubbles = [];
      for (let b = 0; b < 22; b++) {
        const frac = rand();
        const bm = new THREE.Mesh(bubbleOrbGeo, foamBubbleMat);
        bm.scale.setScalar(0.55 + rand() * 0.9);
        group.add(bm);
        wBubbles.push({
          mesh: bm,
          frac,
          ang: rand() * Math.PI * 2,
          speed: (1.8 + (1 - frac) * 2.4) * cand.dir
        });
      }

      this.root.add(group);
      this.whirlpools.push({
        x: wx,
        z: wz,
        baseY,
        yMin: baseY - funnelH * 0.48,
        yMax: baseY + funnelH * 0.5,
        pullRadius: 48,
        dir: cand.dir,
        group,
        uniforms,
        rings,
        bubbles: wBubbles,
        funnelH
      });
    });
  }

  _updateUndersea(dt, elapsed, birdPos) {
    // 1. Gently sway volumetric sunbeams
    for (let i = 0; i < this.underseaShafts.length; i++) {
      const sh = this.underseaShafts[i];
      sh.uniforms.uTime.value = elapsed;
      for (let j = 0; j < sh.meshes.length; j++) {
        const item = sh.meshes[j];
        item.mesh.position.x = item.baseX + Math.sin(elapsed * 0.35 + item.phase) * 5.5;
      }
    }

    // 2. Animate 5 realistic articulated Whales (3-joint travelling cetacean tail wave!)
    for (let i = 0; i < this.whales.length; i++) {
      const w = this.whales[i];
      const t = elapsed * w.speed + w.phase;
      let x, z, vx, vz;
      if (w.fig8) {
        x = w.cx + Math.sin(t) * w.rx;
        z = w.cz + Math.sin(t * 2.0) * (w.rz * 0.58);
        vx = Math.cos(t) * w.rx * w.speed;
        vz = Math.cos(t * 2.0) * 2.0 * (w.rz * 0.58) * w.speed;
      } else {
        x = w.cx + Math.cos(t) * w.rx;
        z = w.cz + Math.sin(t) * w.rz;
        vx = -Math.sin(t) * w.rx * w.speed;
        vz = Math.cos(t) * w.rz * w.speed;
      }
      const y = w.cy + Math.sin(t * 1.4 + w.phase) * w.ampY;
      const vy = Math.cos(t * 1.4 + w.phase) * w.ampY * 1.4 * Math.abs(w.speed);
      w.rootG.position.set(x, y, z);
      w.rootG.rotation.y = Math.atan2(vx, vz);
      w.bodyTilt.rotation.x = clamp(-vy * 0.045, -0.24, 0.24);
      w.bodyTilt.rotation.z = w.speed > 0 ? -0.12 : 0.12;

      const s1 = Math.sin(elapsed * w.swimSpeed + w.phase);
      const s2 = Math.sin(elapsed * w.swimSpeed + w.phase - 0.72);
      const s3 = Math.sin(elapsed * w.swimSpeed + w.phase - 1.42);
      w.tailPivot.rotation.x = s1 * 0.20;
      if (w.tailMidPivot) w.tailMidPivot.rotation.x = s2 * 0.26;
      w.flukePivot.rotation.x = s3 * 0.34;
      w.flipL.rotation.z = -0.16 + s1 * 0.12;
      w.flipR.rotation.z = 0.16 - s1 * 0.12;
      w.flipL.rotation.x = s2 * 0.08;
      w.flipR.rotation.x = s2 * 0.08;
    }

    // 3. Animate Realistic Deep-Sea Anglerfish (breathing jaws, fluttering rayed fins & pulsing esca!)
    for (let i = 0; i < this.anglerfish.length; i++) {
      const a = this.anglerfish[i];
      const t = elapsed * a.speed + a.phase;
      const x = a.cx + Math.cos(t) * a.rx;
      const z = a.cz + Math.sin(t) * a.rz;
      const y = a.cy + Math.sin(t * 2.1 + a.phase) * 5.2;
      const vx = -Math.sin(t) * a.rx * a.speed;
      const vz = Math.cos(t) * a.rz * a.speed;
      a.rootG.position.set(x, y, z);
      a.rootG.rotation.y = Math.atan2(vx, vz);
      a.tailPivot.rotation.y = Math.sin(elapsed * 4.4 + a.phase) * 0.38;
      if (a.jawPivot) a.jawPivot.rotation.x = 0.16 + Math.sin(elapsed * 1.9 + a.phase) * 0.14;
      if (a.pecL) a.pecL.rotation.y = Math.sin(elapsed * 5.5 + a.phase) * 0.32;
      if (a.pecR) a.pecR.rotation.y = -Math.sin(elapsed * 5.5 + a.phase) * 0.32;
      const pulse = 5.4 + Math.sin(elapsed * 4.8 + a.phase) * 1.6;
      a.lureGlow.scale.set(pulse, pulse, 1);
    }

    // 4. Animate Giant Oceanic Manta Rays (travelling 3-segment fluid hydrofoil wing ripple!)
    for (let i = 0; i < this.mantaRays.length; i++) {
      const m = this.mantaRays[i];
      const t = elapsed * m.speed + m.phase;
      const x = m.cx + Math.cos(t) * m.rx;
      const z = m.cz + Math.sin(t) * m.rz;
      const y = m.cy + Math.sin(t * 1.6 + m.phase) * m.ampY;
      const vx = -Math.sin(t) * m.rx * m.speed;
      const vz = Math.cos(t) * m.rz * m.speed;
      m.rootG.position.set(x, y, z);
      m.rootG.rotation.y = Math.atan2(vx, vz);

      const w1 = Math.sin(elapsed * 2.05 + m.phase) * 0.26;
      const w2 = Math.sin(elapsed * 2.05 + m.phase - 0.75) * 0.32;
      const w3 = Math.sin(elapsed * 2.05 + m.phase - 1.45) * 0.38;
      m.wingL.wIn.rotation.z = w1;
      m.wingL.wMid.rotation.z = w2;
      m.wingL.wTip.rotation.z = w3;
      m.wingR.wIn.rotation.z = -w1;
      m.wingR.wMid.rotation.z = -w2;
      m.wingR.wTip.rotation.z = -w3;
    }

    // 5. Animate 180 Schooling Fish
    for (let s = 0; s < this.fishSchools.length; s++) {
      const fs = this.fishSchools[s];
      const d = fs.dummy;
      for (let i = 0; i < fs.meta.length; i++) {
        const fm = fs.meta[i];
        const sp = fs.specs[fm.schoolIdx];
        const t = elapsed * sp.speed + fm.angOff;
        const r = sp.r + fm.radOff + Math.sin(elapsed * 1.5 + fm.wobblePhase) * 3.0;
        const x = sp.cx + Math.cos(t) * r;
        const z = sp.cz + Math.sin(t) * r;
        const y = sp.cy + fm.yOff + Math.sin(t * 2.0 + fm.wobblePhase) * 3.6;
        const vx = -Math.sin(t) * r * sp.speed;
        const vz = Math.cos(t) * r * sp.speed;
        d.position.set(x, y, z);
        d.rotation.set(0, Math.atan2(vx, vz) + Math.sin(elapsed * 8.5 + fm.wobblePhase) * 0.14, 0);
        d.scale.setScalar(fm.scale);
        d.updateMatrix();
        fs.inst.setMatrixAt(i, d.matrix);
      }
      fs.inst.instanceMatrix.needsUpdate = true;
    }

    // 6. Animate Realistic Abyssal Sea-Nettle Jellyfish
    for (let i = 0; i < this.jellyfish.length; i++) {
      const j = this.jellyfish[i];
      const pulse = Math.sin(elapsed * j.speed + j.phase);
      const trail = Math.sin(elapsed * j.speed + j.phase - 1.0);
      j.group.position.y = j.baseY + Math.sin(elapsed * j.speed * 0.5 + j.phase) * 4.5;
      j.bell.scale.set(1.0 + pulse * 0.16, 1.0 - pulse * 0.14, 1.0 + pulse * 0.16);
      if (j.tentGroup) {
        j.tentGroup.scale.set(1.0 + trail * 0.08, 1.0 - trail * 0.06, 1.0 + trail * 0.08);
        j.tentGroup.rotation.z = trail * 0.08;
      }
      j.group.rotation.y += dt * 0.18;
    }

    // 7. Animate 7 Realistic Ethereal Mermaids (4-stage S-wave dolphin tail, graceful gliding arms & billowing 2-stage silk hair!)
    for (let i = 0; i < this.mermaids.length; i++) {
      const mm = this.mermaids[i];
      const t = elapsed * mm.speed + mm.phase;
      const x = mm.cx + Math.cos(t) * mm.rx;
      const z = mm.cz + Math.sin(t) * mm.rz;
      const y = mm.cy + Math.sin(t * 1.8 + mm.phase) * mm.ampY;
      const vx = -Math.sin(t) * mm.rx * mm.speed;
      const vz = Math.cos(t) * mm.rz * mm.speed;
      mm.rootG.position.set(x, y, z);
      mm.rootG.rotation.y = Math.atan2(vx, vz);

      const k1 = Math.sin(elapsed * mm.kickSpeed + mm.phase);
      const k2 = Math.sin(elapsed * mm.kickSpeed + mm.phase - 0.65);
      const k3 = Math.sin(elapsed * mm.kickSpeed + mm.phase - 1.28);
      const k4 = Math.sin(elapsed * mm.kickSpeed + mm.phase - 1.92);
      mm.swimBody.rotation.x = Math.PI * 0.44 + k1 * 0.055;
      mm.swimBody.rotation.z = (mm.speed > 0 ? -0.14 : 0.14) + Math.sin(elapsed * 0.7 + mm.phase) * 0.06;
      if (mm.headG) {
        mm.headG.rotation.x = -0.76 - k1 * 0.06;
        mm.headG.rotation.y = Math.sin(elapsed * 0.85 + mm.phase) * 0.14;
      }
      mm.tailUpper.rotation.x = k1 * 0.21;
      if (mm.tailMid) mm.tailMid.rotation.x = k2 * 0.27;
      mm.tailLower.rotation.x = k3 * 0.33;
      mm.tailFin.rotation.x = k4 * 0.44;
      if (mm.hairWave1) {
        mm.hairWave1.rotation.x = -0.10 + k2 * 0.14;
        mm.hairWave1.rotation.z = Math.sin(elapsed * 1.1 + mm.phase) * 0.08;
      }
      if (mm.hairWave2) {
        mm.hairWave2.rotation.x = k3 * 0.24;
        mm.hairWave2.rotation.z = Math.cos(elapsed * 1.25 + mm.phase) * 0.12;
      }
      // Serene graceful underwater breaststroke/glide arm flow
      mm.armL.sh.rotation.z = 0.38 + k1 * 0.20;
      mm.armL.sh.rotation.x = 0.36 + k2 * 0.18;
      mm.armL.el.rotation.x = 0.40 + k3 * 0.22;
      mm.armR.sh.rotation.z = -0.38 - k1 * 0.20;
      mm.armR.sh.rotation.x = 0.36 + k2 * 0.18;
      mm.armR.el.rotation.x = 0.40 + k3 * 0.22;
    }

    // 8. Animate 4 Spinning Volumetric Whirlpools
    for (let i = 0; i < this.whirlpools.length; i++) {
      const wp = this.whirlpools[i];
      wp.uniforms.uTime.value = elapsed;
      for (let r = 0; r < wp.rings.length; r++) {
        const rg = wp.rings[r];
        rg.mesh.rotation.y += rg.speed * dt;
        rg.mesh.position.y = rg.baseY + Math.sin(elapsed * 2.2 + rg.phase) * 1.8;
      }
      for (let b = 0; b < wp.bubbles.length; b++) {
        const bb = wp.bubbles[b];
        bb.ang += bb.speed * dt;
        bb.frac = (bb.frac - dt * 0.14 + 1) % 1;
        const rad = lerp(8.5, 35.0, bb.frac);
        bb.mesh.position.set(
          Math.cos(bb.ang) * rad,
          lerp(-wp.funnelH * 0.46, wp.funnelH * 0.46, bb.frac),
          Math.sin(bb.ang) * rad
        );
      }
    }
  }
}

  G.LevelWorld = LevelWorld;
})(window.GaleGame = window.GaleGame || {});
