(function () {
  'use strict';

  // High-resolution procedural Canvas2D textures so plaques, dates, scores,
  // newspapers, playbills, and clock faces are crystal-clear when rotating in 3D.
  function makeCardTexture(THREE, lines, opts) {
    const o = opts || {};
    const w = o.width || 512;
    const h = o.height || 320;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = o.bg || '#f6ecd7';
    ctx.fillRect(0, 0, w, h);

    // Decorative border
    ctx.strokeStyle = o.border || '#7a5730';
    ctx.lineWidth = o.borderWidth || 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    if (o.innerBorder !== false) {
      ctx.strokeStyle = o.border || '#7a5730';
      ctx.lineWidth = 2;
      ctx.strokeRect(26, 26, w - 52, h - 52);
    }

    // Optional musical staves
    if (o.musicStaves) {
      ctx.strokeStyle = 'rgba(40,30,20,0.55)';
      ctx.lineWidth = 2;
      for (let group = 0; group < 3; group++) {
        const y0 = 64 + group * 76;
        for (let l = 0; l < 5; l++) {
          ctx.beginPath();
          ctx.moveTo(48, y0 + l * 9);
          ctx.lineTo(w - 48, y0 + l * 9);
          ctx.stroke();
        }
        // Notes along staff
        ctx.fillStyle = '#201810';
        for (let n = 0; n < 7; n++) {
          const nx = 78 + n * 58;
          const ny = y0 + ((n * 13 + group * 7) % 34);
          ctx.beginPath();
          ctx.ellipse(nx, ny, 7, 5, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(nx + 5, ny - 26, 2.5, 26);
        }
      }
    }

    // Optional wax seal
    if (o.waxSeal) {
      ctx.fillStyle = '#a81c24';
      ctx.beginPath();
      ctx.arc(w - 76, h - 72, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6e0d12';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Text lines
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const count = lines.length;
    const startY = o.musicStaves ? h - 56 : h * 0.5 - ((count - 1) * (o.lineGap || 54)) / 2;
    lines.forEach((line, i) => {
      const isObj = typeof line === 'object';
      const text = isObj ? line.text : line;
      const size = isObj && line.size ? line.size : i === 0 ? 46 : 34;
      const color = isObj && line.color ? line.color : o.color || '#24180f';
      const weight = isObj && line.weight ? line.weight : i === 0 ? 'bold' : '600';
      ctx.fillStyle = color;
      ctx.font = `${weight} ${size}px Georgia, "Times New Roman", serif`;
      ctx.fillText(text, w / 2, startY + i * (o.lineGap || 54), w - 76);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function makeClockFaceTexture(THREE, impossible15) {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;

    ctx.fillStyle = '#faf1dc';
    ctx.beginPath();
    ctx.arc(c, c, c - 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#8b6523';
    ctx.lineWidth = 14;
    ctx.stroke();

    const maxNum = impossible15 ? 15 : 12;
    ctx.fillStyle = impossible15 ? '#7c1230' : '#1f160d';
    ctx.font = impossible15 ? 'bold 34px Georgia, serif' : 'bold 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let n = 1; n <= maxNum; n++) {
      const ang = (n / maxNum) * Math.PI * 2 - Math.PI / 2;
      const r = c - 58;
      ctx.fillText(String(n), c + Math.cos(ang) * r, c + Math.sin(ang) * r);
    }

    if (impossible15) {
      ctx.fillStyle = '#8d243f';
      ctx.font = 'bold 22px Georgia, serif';
      ctx.fillText('15 HOURS', c, c + 68);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeTiledRoofTexture(THREE) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#2d5c48';
    ctx.fillRect(0, 0, 256, 256);
    const colors = ['#d9a236', '#c63b2b', '#f2e8d0', '#204538'];
    const step = 32;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const idx = ((x / step) + (y / step)) % colors.length;
        ctx.fillStyle = colors[idx];
        ctx.beginPath();
        ctx.moveTo(x + step / 2, y);
        ctx.lineTo(x + step, y + step / 2);
        ctx.lineTo(x + step / 2, y + step);
        ctx.lineTo(x, y + step / 2);
        ctx.closePath();
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makePunchCardTexture(THREE) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f2e3c2';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#9c7d4d';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 244, 148);
    ctx.fillStyle = '#1b1410';
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 10; c++) {
        if ((r * 3 + c * 5) % 2 === 0 || (r + c) % 3 === 0) {
          ctx.fillRect(22 + c * 22, 24 + r * 24, 11, 12);
        }
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Reusable material helper
  function mat(THREE, color, opts) {
    return new THREE.MeshStandardMaterial(
      Object.assign({ color, roughness: 0.45, metalness: 0.1 }, opts || {})
    );
  }

  // --- ICONIC 3D PROP BUILDERS ---

  function buildDesk(THREE, w, d, h, woodColor) {
    const g = new THREE.Group();
    const wood = mat(THREE, woodColor || 0x5c361e, { roughness: 0.42 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), wood);
    top.position.y = h;
    g.add(top);
    const legGeo = new THREE.CylinderGeometry(0.06, 0.045, h, 8);
    [
      [-w / 2 + 0.14, -d / 2 + 0.14],
      [w / 2 - 0.14, -d / 2 + 0.14],
      [-w / 2 + 0.14, d / 2 - 0.14],
      [w / 2 - 0.14, d / 2 - 0.14]
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, wood);
      leg.position.set(lx, h / 2, lz);
      g.add(leg);
    });
    return g;
  }

  function buildCandle(THREE, height, animList) {
    const g = new THREE.Group();
    const brass = mat(THREE, 0xd8ae48, { metalness: 0.72, roughness: 0.25 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.08, 12), brass);
    base.position.y = 0.04;
    g.add(base);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.16, 10), brass);
    stem.position.y = 0.15;
    g.add(stem);
    const h = height || 0.46;
    const wax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.06, h, 10),
      mat(THREE, 0xfff5e0, { roughness: 0.6 })
    );
    wax.position.y = 0.23 + h / 2;
    g.add(wax);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.17, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd15c })
    );
    flame.position.y = 0.23 + h + 0.09;
    g.add(flame);
    if (animList) {
      animList.push((t) => {
        flame.scale.y = 0.92 + Math.sin(t * 5.2 + height * 10) * 0.12;
        flame.rotation.z = Math.sin(t * 3.4) * 0.09;
      });
    }
    return g;
  }

  function buildTeacup(THREE, color) {
    const g = new THREE.Group();
    const china = mat(THREE, color || 0xfaf7f0, { roughness: 0.18, metalness: 0.05 });
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.16, 0.04, 16), china);
    saucer.position.y = 0.02;
    g.add(saucer);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.11, 0.2, 16), china);
    cup.position.y = 0.14;
    g.add(cup);
    const tea = new THREE.Mesh(
      new THREE.CircleGeometry(0.15, 14),
      mat(THREE, 0x8b4a1f, { roughness: 0.15 })
    );
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.22;
    g.add(tea);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 14), china);
    handle.position.set(0.18, 0.14, 0);
    g.add(handle);
    return g;
  }

  function buildWeddingRings(THREE, cushion) {
    const g = new THREE.Group();
    if (cushion) {
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.16, 0.54),
        mat(THREE, 0x9c1830, { roughness: 0.8 })
      );
      pillow.position.y = 0.08;
      g.add(pillow);
    }
    const gold = mat(THREE, 0xffd557, {
      emissive: 0x6b4700,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.18
    });
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 12, 24), gold);
    r1.position.set(-0.08, cushion ? 0.25 : 0.12, 0);
    r1.rotation.set(0.55, 0.35, 0);
    g.add(r1);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 12, 24), gold);
    r2.position.set(0.08, cushion ? 0.25 : 0.12, 0.04);
    r2.rotation.set(0.55, -0.45, 0.3);
    g.add(r2);
    return g;
  }

  function buildRose(THREE, color, wilted) {
    const g = new THREE.Group();
    const stemMat = mat(THREE, wilted ? 0x5c614c : 0x267339, { roughness: 0.65 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8), stemMat);
    stem.rotation.z = wilted ? 0.55 : 0.12;
    stem.position.y = 0.3;
    g.add(stem);
    const bloom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.16, 0),
      mat(THREE, color || (wilted ? 0x9e7d82 : 0xd61e3c), { roughness: 0.5 })
    );
    bloom.position.set(wilted ? -0.18 : -0.04, wilted ? 0.52 : 0.64, 0);
    g.add(bloom);
    return g;
  }

  function buildViolin(THREE, scale) {
    const g = new THREE.Group();
    const wood = mat(THREE, 0x8f3f16, { roughness: 0.28, metalness: 0.1 });
    const dark = mat(THREE, 0x1e1410, { roughness: 0.4 });
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 16), wood);
    lower.rotation.x = Math.PI / 2;
    lower.position.y = -0.18;
    g.add(lower);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 16), wood);
    upper.rotation.x = Math.PI / 2;
    upper.position.y = 0.22;
    g.add(upper);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.07), dark);
    neck.position.set(0, 0.72, 0.02);
    g.add(neck);
    const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.025, 8, 12), wood);
    scroll.position.set(0, 1.08, 0.02);
    g.add(scroll);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.08), mat(THREE, 0xe8d4a8));
    bridge.position.set(0, -0.04, 0.08);
    g.add(bridge);
    const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.45, 6), mat(THREE, 0x5c2c10));
    bow.position.set(0.22, 0.24, 0.12);
    bow.rotation.z = -0.35;
    g.add(bow);
    if (scale) g.scale.setScalar(scale);
    return g;
  }

  function buildQuillAndInk(THREE) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.13, 0.16, 12),
      mat(THREE, 0x262630, { metalness: 0.6, roughness: 0.25 })
    );
    pot.position.y = 0.08;
    g.add(pot);
    const quillShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.018, 0.75, 6),
      mat(THREE, 0xfaf6ec)
    );
    quillShaft.position.set(0.08, 0.44, 0);
    quillShaft.rotation.z = -0.32;
    g.add(quillShaft);
    const feather = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.52, 5),
      mat(THREE, 0xffffff, { emissive: 0x333344, emissiveIntensity: 0.2 })
    );
    feather.scale.z = 0.22;
    feather.position.set(0.16, 0.62, 0);
    feather.rotation.z = -0.32;
    g.add(feather);
    return g;
  }

  function buildSignBoard(THREE, lines, w, h, opts) {
    const tex = makeCardTexture(THREE, lines, opts);
    const g = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.08),
      mat(THREE, (opts && opts.frameColor) || 0x4b2f19, { roughness: 0.45 })
    );
    g.add(frame);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 })
    );
    face.position.z = 0.045;
    g.add(face);
    const backFace = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 })
    );
    backFace.rotation.y = Math.PI;
    backFace.position.z = -0.045;
    g.add(backFace);
    return g;
  }

  function buildOpenBook(THREE, leftLines, rightLines, coverColor, opts) {
    const g = new THREE.Group();
    const cover = mat(THREE, coverColor || 0x6e1b26, { roughness: 0.55 });
    const leftTex = makeCardTexture(THREE, leftLines, Object.assign({ width: 320, height: 420 }, opts));
    const rightTex = makeCardTexture(THREE, rightLines, Object.assign({ width: 320, height: 420 }, opts));

    const lPage = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.06, 0.96),
      [
        cover,
        cover,
        new THREE.MeshStandardMaterial({ map: leftTex, roughness: 0.5 }),
        cover,
        cover,
        cover
      ]
    );
    lPage.position.set(-0.37, 0.06, 0);
    lPage.rotation.z = -0.14;
    g.add(lPage);

    const rPage = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.06, 0.96),
      [
        cover,
        cover,
        new THREE.MeshStandardMaterial({ map: rightTex, roughness: 0.5 }),
        cover,
        cover,
        cover
      ]
    );
    rPage.position.set(0.37, 0.06, 0);
    rPage.rotation.z = 0.14;
    g.add(rPage);
    return g;
  }

  function buildFortepiano(THREE, animList) {
    const g = new THREE.Group();
    const wood = mat(THREE, 0x4f2412, { roughness: 0.25, metalness: 0.1 });
    const gold = mat(THREE, 0xd9ad42, { metalness: 0.7, roughness: 0.25 });

    // Body + wing tail
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 1.3), wood);
    body.position.set(0, 1.28, 0);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.42, 16), wood);
    tail.position.set(0.55, 1.28, -0.78);
    g.add(tail);

    // Tapered legs
    const legGeo = new THREE.CylinderGeometry(0.075, 0.045, 1.12, 8);
    [
      [-0.95, 0.5],
      [0.95, 0.5],
      [-0.85, -0.55],
      [0.65, -1.15]
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, wood);
      leg.position.set(lx, 0.56, lz);
      g.add(leg);
    });

    // Raised lid + prop stick
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.07, 1.35), wood);
    lid.position.set(-0.08, 1.98, -0.25);
    lid.rotation.z = 0.42;
    g.add(lid);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.96, 6), gold);
    stick.position.set(0.82, 1.84, -0.15);
    stick.rotation.z = -0.12;
    g.add(stick);

    // Keyboard bed + crisp white & black keys
    const keyBed = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.12, 0.42), wood);
    keyBed.position.set(0, 1.18, 0.72);
    g.add(keyBed);

    const keys = [];
    const whiteMat = mat(THREE, 0xfbf8f0, { roughness: 0.2 });
    const blackMat = mat(THREE, 0x16141a, { roughness: 0.25 });
    for (let k = 0; k < 14; k++) {
      const wk = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.05, 0.34), whiteMat);
      wk.position.set(-0.84 + k * 0.13, 1.26, 0.74);
      g.add(wk);
      keys.push(wk);
      if (k % 7 !== 2 && k % 7 !== 6 && k < 13) {
        const bk = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.2), blackMat);
        bk.position.set(-0.775 + k * 0.13, 1.29, 0.67);
        g.add(bk);
      }
    }

    // Open musical score on stand
    const score = buildSignBoard(THREE, ['SYMPHONY', 'IN PROGRESS'], 1.1, 0.78, {
      musicStaves: true,
      bg: '#fbf2dc',
      lineGap: 36
    });
    score.position.set(0, 1.84, 0.34);
    score.rotation.x = -0.2;
    g.add(score);

    // Floating musical notes animation
    const notes = [];
    const noteMat = new THREE.MeshBasicMaterial({ color: 0xffdc70 });
    for (let n = 0; n < 5; n++) {
      const ng = new THREE.Group();
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), noteMat);
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.28, 0.025), noteMat);
      stem.position.set(0.06, 0.14, 0);
      ng.add(head, stem);
      ng.position.set(-0.6 + n * 0.32, 2.2 + n * 0.22, 0.4);
      g.add(ng);
      notes.push(ng);
    }

    if (animList) {
      animList.push((t) => {
        keys.forEach((wk, i) => {
          const pressed = Math.sin(t * 4.5 + i * 1.1) > 0.72 ? -0.025 : 0;
          wk.position.y = 1.26 + pressed;
        });
        notes.forEach((ng, i) => {
          ng.position.y = 2.0 + ((t * 0.55 + i * 0.45) % 1.45);
          ng.position.x = -0.7 + i * 0.35 + Math.sin(t * 2 + i) * 0.12;
        });
      });
    }
    return g;
  }

  function buildGrandfatherClock(THREE, impossible15, animList) {
    const g = new THREE.Group();
    const wood = mat(THREE, 0x4b2414, { roughness: 0.38 });
    const brass = mat(THREE, 0xdfb245, { metalness: 0.78, roughness: 0.2 });

    const caseBody = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.75, 0.52), wood);
    caseBody.position.y = 1.38;
    g.add(caseBody);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.85, 0.58), wood);
    hood.position.y = 2.95;
    g.add(hood);
    const pediment = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.45, 4), wood);
    pediment.rotation.y = Math.PI / 4;
    pediment.position.y = 3.58;
    g.add(pediment);

    // Clock dial
    const dialTex = makeClockFaceTexture(THREE, impossible15);
    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 28),
      new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.3 })
    );
    dial.position.set(0, 2.96, 0.3);
    g.add(dial);

    // Hands
    const handPivot = new THREE.Group();
    handPivot.position.set(0, 2.96, 0.315);
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.02), mat(THREE, 0x111111));
    minHand.position.y = 0.11;
    const hrPivot = new THREE.Group();
    const hrHand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.02), mat(THREE, 0x111111));
    hrHand.position.y = 0.07;
    hrPivot.add(hrHand);
    handPivot.add(minHand);
    g.add(handPivot);
    hrPivot.position.copy(handPivot.position);
    g.add(hrPivot);

    // Swinging pendulum visible on front
    const pendPivot = new THREE.Group();
    pendPivot.position.set(0, 2.2, 0.29);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.25, 6), brass);
    rod.position.y = -0.62;
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 16), brass);
    bob.rotation.x = Math.PI / 2;
    bob.position.y = -1.25;
    pendPivot.add(rod, bob);
    g.add(pendPivot);

    if (animList) {
      animList.push((t) => {
        const dir = impossible15 ? 1 : -1; // +Z rotation is counter-clockwise (backwards!)
        handPivot.rotation.z = dir * t * (impossible15 ? 1.8 : 0.4);
        hrPivot.rotation.z = dir * t * (impossible15 ? 0.45 : 0.08);
        pendPivot.rotation.z = Math.sin(t * 2.8) * 0.22;
      });
    }
    return g;
  }

  function buildSkyFish(THREE, color, animList, orbitRadius, heightY) {
    const g = new THREE.Group();
    const bodyMat = mat(THREE, color || 0x4ae0ff, {
      emissive: color || 0x2299cc,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.88,
      roughness: 0.2
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), bodyMat);
    body.scale.set(0.55, 0.8, 1.8);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 4), bodyMat);
    tail.scale.x = 0.25;
    tail.rotation.x = Math.PI / 2;
    tail.position.z = 0.68;
    g.add(tail);
    const finL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), bodyMat);
    finL.rotation.z = 1.1;
    finL.position.set(-0.24, -0.05, 0);
    const finR = finL.clone();
    finR.rotation.z = -1.1;
    finR.position.x = 0.24;
    g.add(finL, finR);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
    eL.position.set(-0.14, 0.08, -0.38);
    const eR = eL.clone();
    eR.position.x = 0.14;
    g.add(eL, eR);

    if (animList) {
      animList.push((t) => {
        const ang = t * 0.85;
        g.position.set(
          Math.cos(ang) * (orbitRadius || 1.7),
          (heightY || 2.1) + Math.sin(t * 2.2) * 0.22,
          Math.sin(ang) * (orbitRadius || 1.7)
        );
        g.rotation.y = -ang;
        tail.rotation.y = Math.sin(t * 7.5) * 0.38;
      });
    }
    return g;
  }

  function buildUpwardParticles(THREE, color, count, radius, maxY, animList) {
    const n = count || 42;
    const pos = new Float32Array(n * 3);
    const speeds = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * (radius || 2.2);
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * (maxY || 3.6);
      pos[i * 3 + 2] = Math.sin(a) * r;
      speeds[i] = 0.75 + Math.random() * 0.75;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: color || 0xd6f4ff,
        size: 0.17,
        transparent: true,
        opacity: 0.92
      })
    );
    if (animList) {
      animList.push((t, dt) => {
        for (let i = 0; i < n; i++) {
          pos[i * 3 + 1] += dt * speeds[i]; // RISING STRAIGHT UPWARD!
          if (pos[i * 3 + 1] > (maxY || 3.6)) {
            pos[i * 3 + 1] = 0.08;
          }
        }
        geo.attributes.position.needsUpdate = true;
      });
    }
    return pts;
  }

  function buildChandelier(THREE) {
    const g = new THREE.Group();
    const gold = mat(THREE, 0xe8be4e, { metalness: 0.82, roughness: 0.2 });
    const crystal = mat(THREE, 0xe6f8ff, {
      emissive: 0x99d6ff,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.8
    });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), gold);
    rod.position.y = 0.55;
    g.add(rod);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 8, 24), gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.25;
    g.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cx = Math.cos(a) * 0.68;
      const cz = Math.sin(a) * 0.68;
      const cdl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8), mat(THREE, 0xfff8e6));
      cdl.position.set(cx, 0.38, cz);
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffda6b })
      );
      fl.position.set(cx, 0.52, cz);
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), crystal);
      drop.position.set(cx, 0.1, cz);
      g.add(cdl, fl, drop);
    }
    return g;
  }

  function buildAnalyticalEngine(THREE, animList) {
    const g = new THREE.Group();
    const brass = mat(THREE, 0xdca93c, { metalness: 0.78, roughness: 0.22 });
    const steel = mat(THREE, 0x8e99a8, { metalness: 0.72, roughness: 0.28 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 1.35), mat(THREE, 0x3b2416));
    plinth.position.y = 0.1;
    g.add(plinth);

    // 3 vertical gear columns
    const gearStacks = [];
    [-0.62, 0, 0.62].forEach((cx, colIdx) => {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.05, 10), steel);
      shaft.position.set(cx, 1.15, 0);
      g.add(shaft);

      const stack = new THREE.Group();
      stack.position.set(cx, 0.45, 0);
      for (let tier = 0; tier < 5; tier++) {
        const y = tier * 0.34;
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.1, 16), brass);
        wheel.position.y = y;
        stack.add(wheel);
        // Gear teeth
        for (let t = 0; t < 10; t++) {
          const ang = (t / 10) * Math.PI * 2;
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.08), brass);
          tooth.position.set(Math.cos(ang) * 0.29, y, Math.sin(ang) * 0.29);
          tooth.rotation.y = -ang;
          stack.add(tooth);
        }
      }
      g.add(stack);
      gearStacks.push({ stack, dir: colIdx % 2 === 0 ? 1 : -1 });
    });

    // Top crossbeam
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.32), steel);
    beam.position.y = 2.15;
    g.add(beam);

    // Threaded punched cards draping alongside
    const punchTex = makePunchCardTexture(THREE);
    const cardMat = new THREE.MeshStandardMaterial({ map: punchTex, roughness: 0.55, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.38), cardMat);
      card.position.set(0.95 + i * 0.08, 1.3 - i * 0.42, 0.45);
      card.rotation.y = -0.35;
      card.rotation.x = 0.15;
      g.add(card);
    }

    if (animList) {
      animList.push((t) => {
        gearStacks.forEach((gs) => {
          gs.stack.rotation.y = t * 1.15 * gs.dir;
        });
      });
    }
    return g;
  }

  function buildStStephensCathedral(THREE) {
    const g = new THREE.Group();
    const stone = mat(THREE, 0xd9cfb8, { roughness: 0.72 });
    const roofTex = makeTiledRoofTexture(THREE);
    const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.42 });

    // Nave body
    const nave = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 2.2), stone);
    nave.position.set(-0.2, 0.5, 0);
    g.add(nave);

    // Steep pitched chevron-tiled roof (unmistakable Vienna landmark!)
    const roofGeo = new THREE.CylinderGeometry(0.02, 1.15, 2.25, 3);
    roofGeo.rotateX(Math.PI / 2);
    roofGeo.scale(0.85, 1.35, 1.0);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(-0.2, 1.48, 0);
    g.add(roof);

    // Iconic tall Gothic south spire (Steffl)
    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.85, 0.68), stone);
    towerBase.position.set(0.75, 0.92, 0.25);
    g.add(towerBase);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.2, 8), stone);
    spire.position.set(0.75, 2.95, 0.25);
    g.add(spire);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mat(THREE, 0xffd557, { metalness: 0.8 }));
    finial.position.set(0.75, 4.08, 0.25);
    g.add(finial);
    return g;
  }

  function buildStPaulsDome(THREE) {
    const g = new THREE.Group();
    const stone = mat(THREE, 0xeae5d9, { roughness: 0.55 });
    const domeMat = mat(THREE, 0x8ea0b2, { roughness: 0.35, metalness: 0.25 });
    const gold = mat(THREE, 0xffd452, { metalness: 0.85, roughness: 0.2 });

    // Classical base
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.7), stone);
    base.position.y = 0.45;
    g.add(base);

    // Colonnade drum
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.82, 0.72, 24), stone);
    drum.position.y = 1.24;
    g.add(drum);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.68, 8), stone);
      col.position.set(Math.cos(a) * 0.84, 1.24, Math.sin(a) * 0.84);
      g.add(col);
    }

    // Monumental dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.84, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      domeMat
    );
    dome.position.y = 1.56;
    g.add(dome);

    // Lantern & golden cross
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.45, 12), stone);
    lantern.position.y = 2.55;
    g.add(lantern);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), gold);
    orb.position.y = 2.86;
    g.add(orb);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.04), gold);
    crossV.position.y = 3.08;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.04), gold);
    crossH.position.y = 3.12;
    g.add(crossV, crossH);
    return g;
  }

  function buildGasLamp(THREE) {
    const g = new THREE.Group();
    const iron = mat(THREE, 0x1b2028, { metalness: 0.75, roughness: 0.35 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.1, 2.35, 10), iron);
    post.position.y = 1.18;
    g.add(post);
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.045), iron);
    crossBar.position.y = 2.02;
    g.add(crossBar);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.14, 0.46, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe69c, transparent: true, opacity: 0.9 })
    );
    glass.position.y = 2.56;
    g.add(glass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 6), iron);
    cap.position.y = 2.91;
    g.add(cap);
    return g;
  }

  function buildStoneBridge(THREE, withStatues, riverColor) {
    const g = new THREE.Group();
    const water = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.12, 1.7),
      mat(THREE, riverColor || 0x2675a8, { roughness: 0.14, metalness: 0.2 })
    );
    water.position.y = 0.06;
    g.add(water);

    const stone = mat(THREE, 0xb8ae9c, { roughness: 0.78 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 0.78), stone);
    deck.position.y = 0.72;
    g.add(deck);

    // Bridge piers
    [-1.4, -0.45, 0.45, 1.4].forEach((px) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.82), stone);
      pier.position.set(px, 0.36, 0);
      g.add(pier);
      if (withStatues) {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.56, 8), mat(THREE, 0x353238));
        st.position.set(px, 1.08, 0.34);
        const hd = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), mat(THREE, 0x353238));
        hd.position.set(px, 1.42, 0.34);
        g.add(st, hd);
      }
    });

    // Parapets
    const pFront = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 0.08), stone);
    pFront.position.set(0, 0.88, 0.36);
    const pBack = pFront.clone();
    pBack.position.z = -0.36;
    g.add(pFront, pBack);
    return g;
  }

  function buildCoins(THREE, yearText) {
    const g = new THREE.Group();
    const silver = mat(THREE, 0xe8edf5, { metalness: 0.86, roughness: 0.18 });
    const coinTex = makeCardTexture(THREE, [yearText], {
      width: 256,
      height: 256,
      bg: '#dde4ef',
      border: '#8996aa',
      color: '#222833',
      lineGap: 36
    });
    const topMat = new THREE.MeshStandardMaterial({ map: coinTex, metalness: 0.65, roughness: 0.25 });
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 20), [silver, topMat, silver]);
      c.position.set(i * 0.04, 0.03 + i * 0.065, 0);
      g.add(c);
    }
    const leaning = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 20), [silver, topMat, silver]);
    leaning.position.set(0.45, 0.26, 0.12);
    leaning.rotation.set(1.25, 0, -0.35);
    g.add(leaning);
    return g;
  }

  function buildSteamship(THREE) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.55, 0.88),
      mat(THREE, 0x2c3442, { metalness: 0.55, roughness: 0.4 })
    );
    hull.position.y = 0.28;
    g.add(hull);
    const prow = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 0.72, 4),
      mat(THREE, 0x2c3442, { metalness: 0.55 })
    );
    prow.rotation.z = -Math.PI / 2;
    prow.rotation.x = Math.PI / 4;
    prow.position.set(1.62, 0.3, 0);
    g.add(prow);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 0.72), mat(THREE, 0x8f562e));
    deck.position.y = 0.68;
    g.add(deck);
    const brass = mat(THREE, 0xdca83c, { metalness: 0.78, roughness: 0.22 });
    [-0.35, 0.35].forEach((sx) => {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.05, 12), mat(THREE, 0x1e2028));
      stack.position.set(sx, 1.24, 0);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.18, 12), brass);
      band.position.set(sx, 1.5, 0);
      g.add(stack, band);
    });
    // Paddle wheel
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.08, 12), mat(THREE, 0xa82e24));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(0, 0.36, 0);
    g.add(wheel);
    return g;
  }

  function buildLocomotive(THREE) {
    const g = new THREE.Group();
    const brass = mat(THREE, 0xdfad3f, { metalness: 0.78, roughness: 0.22 });
    const iron = mat(THREE, 0x1f232c, { metalness: 0.65, roughness: 0.35 });
    const red = mat(THREE, 0xa8242c, { roughness: 0.35 });

    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.35, 16), brass);
    boiler.rotation.z = Math.PI / 2;
    boiler.position.set(0.18, 0.62, 0);
    g.add(boiler);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.85, 0.74), red);
    cab.position.set(-0.68, 0.78, 0);
    g.add(cab);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.64, 10), iron);
    chimney.position.set(0.68, 1.05, 0);
    g.add(chimney);
    [-0.55, 0.05, 0.58].forEach((wx) => {
      [-0.36, 0.36].forEach((wz) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 14), red);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.22, wz);
        g.add(w);
      });
    });
    return g;
  }

  // --- ALL 36 UNIQUE DIORAMA SCENE BUILDERS ---

  function buildDiorama(THREE, dioramaKey) {
    const group = new THREE.Group();
    const anims = [];

    // Helper for placing objects cleanly
    function add(obj, x, y, z, ry) {
      obj.position.set(x || 0, y || 0, z || 0);
      if (ry) obj.rotation.y = ry;
      group.add(obj);
      return obj;
    }

    switch (dioramaKey) {
      // ==================== MOZART STAGE 1 ====================
      case 'mozart_fortepiano': {
        add(buildFortepiano(THREE, anims), -0.3, 0, -0.15, 0.22);
        add(buildCandle(THREE, 0.45, anims), -1.15, 1.5, 0.22);
        add(buildCandle(THREE, 0.45, anims), 0.55, 1.5, 0.25);
        add(buildWeddingRings(THREE, true), 1.45, 0, 0.85, -0.3);
        const note = buildSignBoard(
          THREE,
          ['To my heart —', 'CONSTANZE'],
          1.3,
          0.72,
          { waxSeal: true, bg: '#fff5e0', color: '#4d1422', lineGap: 48 }
        );
        note.position.set(1.35, 0.56, -0.15);
        note.rotation.y = -0.45;
        group.add(note);
        break;
      }

      case 'mozart_candle_desk': {
        add(buildDesk(THREE, 2.9, 1.6, 1.05, 0x62351b), 0, 0, 0);
        add(
          buildOpenBook(THREE, ['ORCHESTRA', 'ALLEGRO'], ['MELODY', 'FOR STRINGS'], 0x2d1f44, {
            musicStaves: true
          }),
          -0.45,
          1.12,
          0.1
        );
        add(buildQuillAndInk(THREE), 0.52, 1.12, 0.35);
        add(buildTeacup(THREE, 0xfdf8ef), 0.96, 1.12, -0.25);
        add(buildTeacup(THREE, 0xfdf8ef), -1.06, 1.12, -0.25);
        add(buildCandle(THREE, 0.5, anims), 0.05, 1.12, -0.45);
        add(buildRose(THREE, 0xd91b3a, false), -1.1, 1.12, 0.32);
        const locket = buildSignBoard(
          THREE,
          ['MY BELOVED', 'CONSTANZE'],
          1.12,
          0.62,
          { bg: '#f6d87d', border: '#8c6112', color: '#3b1d08', lineGap: 44 }
        );
        locket.position.set(1.02, 1.5, 0.28);
        locket.rotation.y = -0.35;
        group.add(locket);
        break;
      }

      case 'mozart_hearth': {
        // Austrian tiled ceramic stove/hearth
        const hearth = new THREE.Group();
        const tileMat = mat(THREE, 0xd8eadf, { roughness: 0.3 });
        const stove = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.35, 0.92), tileMat);
        stove.position.y = 1.18;
        hearth.add(stove);
        const firebox = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.52, 0.14),
          new THREE.MeshBasicMaterial({ color: 0xff7824 })
        );
        firebox.position.set(0, 0.48, 0.45);
        hearth.add(firebox);
        anims.push((t) => {
          firebox.scale.y = 0.92 + Math.sin(t * 4.5) * 0.09;
        });
        add(hearth, -1.05, 0, -0.75, 0.35);

        const violin = buildViolin(THREE, 1.05);
        violin.position.set(0.35, 0.85, -0.4);
        violin.rotation.z = -0.2;
        group.add(violin);

        const cello = buildViolin(THREE, 1.55);
        cello.position.set(1.15, 1.18, -0.55);
        cello.rotation.z = 0.15;
        group.add(cello);

        add(buildWeddingRings(THREE, true), 0.1, 0, 0.95);
        const folio = buildSignBoard(
          THREE,
          ['OPERA SCORE', 'For My Wife,', 'CONSTANZE'],
          1.5,
          1.05,
          { bg: '#8a182b', border: '#e8c05b', color: '#fff2cc', lineGap: 48 }
        );
        folio.position.set(-0.35, 0.82, 0.45);
        folio.rotation.y = 0.24;
        group.add(folio);
        break;
      }

      case 'mozart_aloysia': {
        // Dusty vanity mirror, wilted rose, opera fan, suitcase, aria "For Aloysia"
        add(buildDesk(THREE, 2.2, 1.15, 0.96, 0x5c4a3a), -0.25, 0, -0.2);
        const mirrorFrame = new THREE.Mesh(
          new THREE.TorusGeometry(0.55, 0.06, 10, 24),
          mat(THREE, 0x8f7a58, { metalness: 0.4 })
        );
        mirrorFrame.position.set(-0.45, 1.65, -0.42);
        const mirrorGlass = new THREE.Mesh(
          new THREE.CircleGeometry(0.51, 24),
          mat(THREE, 0x9aa3ad, { metalness: 0.65, roughness: 0.32 })
        );
        mirrorGlass.position.set(-0.45, 1.65, -0.4);
        group.add(mirrorFrame, mirrorGlass);

        add(buildRose(THREE, 0x9e7d82, true), 0.32, 1.04, 0.08);
        // Packed leather suitcase
        const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 0.72), mat(THREE, 0x5b3f2b));
        trunk.position.set(1.2, 0.33, 0.35);
        trunk.rotation.y = -0.35;
        group.add(trunk);

        const aria = buildSignBoard(
          THREE,
          ['UNSENT ARIA', 'For Aloysia', '(Long Ago)'],
          1.38,
          0.88,
          { bg: '#dfd3bc', border: '#6b5c47', color: '#3b3024', lineGap: 48 }
        );
        aria.position.set(0.32, 1.5, 0.35);
        aria.rotation.y = -0.25;
        group.add(aria);
        break;
      }

      case 'mozart_haydn': {
        // Music stand surrounded by 4 violins & calling card "Friend: Joseph Haydn"
        const standPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.45, 8), mat(THREE, 0x593d26));
        standPost.position.y = 0.72;
        group.add(standPost);
        const card = buildSignBoard(
          THREE,
          ['STRING QUARTET', 'Dear Friend:', 'JOSEPH HAYDN'],
          1.55,
          1.0,
          { bg: '#e5dac3', border: '#6e5a40', color: '#2b2016', lineGap: 48 }
        );
        card.position.set(0, 1.68, 0);
        card.rotation.x = -0.18;
        group.add(card);

        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + 0.4;
          const v = buildViolin(THREE, 0.9);
          v.position.set(Math.cos(ang) * 1.4, 0.78, Math.sin(ang) * 1.4);
          v.rotation.y = -ang + Math.PI / 2;
          v.rotation.x = -0.15;
          group.add(v);
        }
        break;
      }

      case 'mozart_schikaneder': {
        // Theatrical crimson stage curtains, golden masks, plumed actor hat, playbill
        const stageFloor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 2.0), mat(THREE, 0x542c1c));
        stageFloor.position.y = 0.12;
        group.add(stageFloor);
        const curtainMat = mat(THREE, 0x9e1932, { roughness: 0.7 });
        [-1.32, 1.32].forEach((cx) => {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 2.45, 12), curtainMat);
          pillar.position.set(cx, 1.42, -0.45);
          group.add(pillar);
        });
        const valance = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.45, 0.42), curtainMat);
        valance.position.set(0, 2.55, -0.45);
        group.add(valance);

        // Comedy/Tragedy masks
        const maskGold = mat(THREE, 0xf0c954, { metalness: 0.7, roughness: 0.25 });
        const m1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), maskGold);
        m1.scale.set(0.85, 1.15, 0.4);
        m1.position.set(-0.75, 1.3, 0.2);
        const m2 = m1.clone();
        m2.position.set(0.75, 1.3, 0.2);
        group.add(m1, m2);

        // Plumed stage actor hat
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 16), mat(THREE, 0x271e38));
        brim.position.set(0.85, 0.32, 0.65);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.32, 14), mat(THREE, 0x271e38));
        crown.position.set(0.85, 0.5, 0.65);
        const plume = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.72, 6), mat(THREE, 0xffe485));
        plume.position.set(1.05, 0.74, 0.65);
        plume.rotation.z = -0.55;
        group.add(brim, crown, plume);

        const bill = buildSignBoard(
          THREE,
          ['THEATRE FRIEND', 'Actor & Director:', 'E. SCHIKANEDER'],
          1.62,
          1.02,
          { bg: '#fff3d6', border: '#9c2038', color: '#2b1318', lineGap: 46 }
        );
        bill.position.set(-0.1, 1.25, -0.1);
        group.add(bill);
        break;
      }

      case 'mozart_bust': {
        const marble = mat(THREE, 0xf2f0eb, { roughness: 0.28 });
        const ped = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 1.05), marble);
        ped.position.y = 0.68;
        group.add(ped);
        const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.34, 0.48, 16), marble);
        shoulders.position.y = 1.62;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), marble);
        head.scale.set(0.88, 1.12, 0.94);
        head.position.y = 2.15;
        const laurel = new THREE.Mesh(
          new THREE.TorusGeometry(0.31, 0.045, 8, 24),
          mat(THREE, 0xf0c954, { metalness: 0.85, roughness: 0.2 })
        );
        laurel.rotation.x = Math.PI / 2 - 0.15;
        laurel.position.y = 2.28;
        group.add(shoulders, head, laurel);

        const plaque = buildSignBoard(
          THREE,
          ['MASTER OF', 'SYMPHONIES'],
          1.36,
          0.74,
          { bg: '#2c251d', border: '#e6c35c', color: '#f7de8b', lineGap: 48 }
        );
        plaque.position.set(0, 0.72, 0.56);
        group.add(plaque);
        break;
      }

      case 'mozart_dream_clockmaker': {
        // IMPOSSIBLE DREAM (vivid Now style!):
        // Upside-down floating grandfather clock + 15-hour backward dial + upside-down desk + rising water!
        const clock = buildGrandfatherClock(THREE, true, anims);
        clock.rotation.z = Math.PI; // COMPLETELY UPSIDE-DOWN!
        clock.position.set(-0.8, 3.65, -0.35);
        group.add(clock);

        const desk = buildDesk(THREE, 2.2, 1.2, 1.0, 0x6b3a1c);
        desk.rotation.z = Math.PI; // Floating upside-down!
        desk.position.set(0.85, 2.45, 0.25);
        group.add(desk);
        anims.push((t) => {
          desk.position.y = 2.45 + Math.sin(t * 1.4) * 0.18;
          clock.position.y = 3.65 + Math.cos(t * 1.2) * 0.16;
        });

        // Inverted chandelier resting upside down on floor
        const ch = buildChandelier(THREE);
        ch.rotation.z = Math.PI;
        ch.position.set(0.85, 0.85, 0.25);
        group.add(ch);

        // Portrait of Countess Aurelia
        const portrait = buildSignBoard(
          THREE,
          ['CLOCKMAKER', 'For Countess', 'AURELIA'],
          1.45,
          1.05,
          { bg: '#ffeef6', border: '#d4a135', color: '#451238', lineGap: 46 }
        );
        portrait.position.set(0.35, 1.02, -0.85);
        group.add(portrait);

        // Water droplets rising straight upward!
        group.add(buildUpwardParticles(THREE, 0x70e5ff, 48, 2.1, 3.8, anims));
        break;
      }

      case 'mozart_dream_atelier': {
        // IMPOSSIBLE DREAM (faded Past style!):
        // Giant glowing fish swimming in circles around easel + chair floating sideways + hovering moon!
        const wood = mat(THREE, 0x6e4b30);
        const easel = new THREE.Group();
        [-0.45, 0.45].forEach((ex) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8), wood);
          leg.position.set(ex, 1.15, 0);
          leg.rotation.z = ex > 0 ? 0.14 : -0.14;
          easel.add(leg);
        });
        const canvas = buildSignBoard(
          THREE,
          ['PORTRAIT PAINTER', '& ASTRONOMER'],
          1.45,
          1.05,
          { bg: '#202642', border: '#bfa065', color: '#f5e8c8', lineGap: 52 }
        );
        canvas.position.set(0, 1.55, 0.12);
        easel.add(canvas);
        add(easel, -0.45, 0, -0.35, 0.25);

        // Brass telescope
        const scope = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.16, 1.35, 14),
          mat(THREE, 0xd4aa42, { metalness: 0.72, roughness: 0.25 })
        );
        scope.position.set(1.05, 1.25, 0.15);
        scope.rotation.z = 0.6;
        group.add(scope);

        // IMPOSSIBILITY 1: Painter's chair floating sideways in mid-air!
        const chair = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.65), wood);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.75, 0.08), wood);
        back.position.set(0, 0.38, -0.29);
        chair.add(seat, back);
        [
          [-0.26, -0.26],
          [0.26, -0.26],
          [-0.26, 0.26],
          [0.26, 0.26]
        ].forEach(([lx, lz]) => {
          const l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 6), wood);
          l.position.set(lx, -0.32, lz);
          chair.add(l);
        });
        chair.position.set(1.1, 2.35, -0.65);
        chair.rotation.set(0.3, 0.4, Math.PI / 2); // SIDEWAYS IN MID-AIR!
        group.add(chair);

        // IMPOSSIBILITY 2: Hovering glowing moon + orbiting giant sky-fish!
        const moon = new THREE.Mesh(
          new THREE.SphereGeometry(0.35, 16, 14),
          mat(THREE, 0xf2ecda, { emissive: 0xb5ab8a, emissiveIntensity: 0.45 })
        );
        moon.position.set(0, 2.85, 0);
        group.add(moon);
        group.add(buildSkyFish(THREE, 0x52dcff, anims, 1.65, 2.05));
        anims.push((t) => {
          chair.rotation.y = t * 0.55;
          chair.position.y = 2.35 + Math.sin(t * 1.5) * 0.22;
        });
        break;
      }

      // ==================== MOZART STAGE 2 ====================
      case 'mozart_vienna_spire': {
        add(buildStStephensCathedral(THREE), -0.3, 0, -0.35, 0.25);
        const sign = buildSignBoard(
          THREE,
          ['VIENNA', '1791'],
          1.35,
          0.88,
          { bg: '#fff5dd', border: '#9c2424', color: '#261410', lineGap: 56 }
        );
        sign.position.set(1.15, 1.1, 0.72);
        sign.rotation.y = -0.4;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8), mat(THREE, 0x262630));
        post.position.set(1.15, 0.5, 0.72);
        group.add(sign, post);
        break;
      }

      case 'mozart_vienna_playbill': {
        // Theater poster board + golden flute on velvet + 1791 coins
        const poster = buildSignBoard(
          THREE,
          ['VIENNA THEATRE', 'OPERA PREMIERE', '1791'],
          1.85,
          1.45,
          { bg: '#fff4d4', border: '#9c1e2e', color: '#2a1216', lineGap: 52 }
        );
        poster.position.set(-0.35, 1.38, -0.25);
        poster.rotation.y = 0.16;
        group.add(poster);

        // Velvet pillow + gleaming golden flute
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.65), mat(THREE, 0x8f1830));
        pillow.position.set(0.35, 0.09, 0.85);
        const flute = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 1.45, 12),
          mat(THREE, 0xffd75e, { metalness: 0.88, roughness: 0.18 })
        );
        flute.rotation.z = Math.PI / 2;
        flute.position.set(0.35, 0.24, 0.85);
        group.add(pillow, flute);

        add(buildCoins(THREE, '1791'), 1.25, 0, 0.22);
        add(buildGasLamp(THREE), -1.55, 0, 0.3);
        break;
      }

      case 'mozart_vienna_postmark': {
        add(buildStoneBridge(THREE, false, 0x2878b5), 0, 0, -0.95);
        add(buildDesk(THREE, 2.4, 1.2, 0.92, 0x5c341d), 0, 0, 0.65);
        const letter = buildSignBoard(
          THREE,
          ['POSTMARK:', 'VIENNA', '1791'],
          1.25,
          0.92,
          { waxSeal: true, bg: '#fff6e2', border: '#7e3026', color: '#2b1512', lineGap: 48 }
        );
        letter.position.set(-0.48, 1.44, 0.68);
        letter.rotation.y = 0.18;
        group.add(letter);

        add(buildOpenBook(THREE, ['LEDGER', '1791'], ['VIENNA', 'AUTUMN'], 0x3b2418), 0.55, 1.0, 0.68);
        add(buildQuillAndInk(THREE), 0.95, 1.0, 1.02);
        break;
      }

      case 'mozart_salzburg': {
        // White cliff fortress (Hohensalzburg) + worn leather travel trunk "SALZBURG 1779"
        const cliff = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.7, 7), mat(THREE, 0x73766c));
        cliff.position.set(-0.45, 0.85, -0.55);
        const fort = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.82), mat(THREE, 0xe8e2d2));
        fort.position.set(-0.45, 1.88, -0.55);
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.92, 10), mat(THREE, 0xe8e2d2));
        tower.position.set(-0.85, 2.25, -0.55);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 10), mat(THREE, 0x8f4c3a));
        roof.position.set(-0.85, 2.88, -0.55);
        group.add(cliff, fort, tower, roof);

        const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.78, 0.88), mat(THREE, 0x5c3e2a));
        trunk.position.set(0.85, 0.39, 0.55);
        trunk.rotation.y = -0.35;
        group.add(trunk);

        const tag = buildSignBoard(
          THREE,
          ['TRAVEL PASS', 'SALZBURG', '1779'],
          1.35,
          0.95,
          { bg: '#dfd3b8', border: '#6e583b', color: '#382a1a', lineGap: 48 }
        );
        tag.position.set(0.85, 1.28, 0.65);
        tag.rotation.y = -0.35;
        group.add(tag);
        break;
      }

      case 'mozart_prague': {
        // Statue-lined stone bridge (Charles Bridge) + opera ticket stub "PRAGUE 1787"
        add(buildStoneBridge(THREE, true, 0x3b6375), 0, 0, -0.45);
        const ticket = buildSignBoard(
          THREE,
          ['OPERA TICKET', 'PRAGUE', '1787'],
          1.55,
          0.98,
          { bg: '#e3d5b8', border: '#694e32', color: '#2b1e12', lineGap: 48 }
        );
        ticket.position.set(0.2, 1.05, 0.88);
        ticket.rotation.y = -0.15;
        group.add(ticket);
        break;
      }

      case 'mozart_vienna_1891': {
        // Centenary statue + tall lamps + bronze plaque "VIENNA — 1891 / 100 YEARS"
        const ped = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.4, 1.25), mat(THREE, 0xd8d8e2));
        ped.position.y = 0.7;
        const statue = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.25, 12), mat(THREE, 0xe8e8f0));
        statue.position.y = 2.0;
        const hd = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), mat(THREE, 0xe8e8f0));
        hd.position.y = 2.78;
        group.add(ped, statue, hd);
        add(buildGasLamp(THREE), -1.45, 0, 0.35);
        add(buildGasLamp(THREE), 1.45, 0, 0.35);

        const plaque = buildSignBoard(
          THREE,
          ['CENTENARY', 'VIENNA · 1891', '100 YEARS'],
          1.55,
          1.05,
          { bg: '#26303d', border: '#7de0ff', color: '#dcf8ff', lineGap: 46 }
        );
        plaque.position.set(0, 0.85, 0.75);
        group.add(plaque);
        break;
      }

      case 'mozart_gramophone': {
        // Wooden box + spinning black disc + flared brass gramophone horn + 1891 label
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.65, 1.2), mat(THREE, 0x5c3620));
        box.position.y = 0.33;
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 0.04, 24),
          mat(THREE, 0x16161e, { roughness: 0.15, metalness: 0.5 })
        );
        disc.position.y = 0.68;
        const label = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16), mat(THREE, 0xc93a4a));
        label.position.y = 0.69;
        const horn = new THREE.Mesh(
          new THREE.ConeGeometry(0.72, 1.45, 16, 1, true),
          mat(THREE, 0xe8bd48, { metalness: 0.82, roughness: 0.2, side: THREE.DoubleSide })
        );
        horn.position.set(0.28, 1.58, -0.15);
        horn.rotation.z = 0.72;
        horn.rotation.x = 0.35;
        group.add(box, disc, label, horn);
        anims.push((t) => {
          disc.rotation.y = t * 2.2;
        });

        const sign = buildSignBoard(
          THREE,
          ['RECORDED SOUND', 'CENTENARY · 1891'],
          1.55,
          0.86,
          { bg: '#242b3d', border: '#8ce6ff', color: '#e6f9ff', lineGap: 48 }
        );
        sign.position.set(-0.95, 1.25, 0.62);
        sign.rotation.y = 0.38;
        group.add(sign);
        break;
      }

      case 'mozart_dream_venice': {
        // IMPOSSIBLE DREAM (vivid Now style!):
        // Upside-down arching blue canal overhead + inverted Venetian gondola floating in mid-air!
        const archCanal = new THREE.Mesh(
          new THREE.TorusGeometry(1.9, 0.45, 10, 28, Math.PI),
          mat(THREE, 0x20a4e8, { emissive: 0x0b4c80, emissiveIntensity: 0.45, roughness: 0.12 })
        );
        archCanal.position.set(0, 1.45, -0.2);
        group.add(archCanal);

        // Inverted Venetian gondola sailing upside-down along the sky-canal!
        const gondola = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.26, 0.48), mat(THREE, 0x16161f));
        const prow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 6), mat(THREE, 0xe8c456, { metalness: 0.8 }));
        prow.position.set(0.98, 0.22, 0);
        gondola.add(hull, prow);
        gondola.rotation.z = Math.PI; // COMPLETELY UPSIDE DOWN!
        gondola.position.set(0, 2.72, 0.15);
        group.add(gondola);

        // Detached marble columns hovering mid-air
        [-1.35, 1.35].forEach((px) => {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.35, 12), mat(THREE, 0xf2eae0));
          col.position.set(px, 1.45, 0.55);
          col.rotation.z = px > 0 ? 0.22 : -0.22;
          group.add(col);
        });

        anims.push((t) => {
          gondola.position.x = Math.sin(t * 0.9) * 0.65;
          gondola.position.y = 2.75 + Math.cos(t * 1.4) * 0.14;
        });

        const banner = buildSignBoard(
          THREE,
          ['CARNIVAL', 'VENICE · 1791'],
          1.55,
          0.95,
          { bg: '#fff3d6', border: '#d98f24', color: '#5c1428', lineGap: 50 }
        );
        banner.position.set(0, 0.82, 0.72);
        group.add(banner);
        break;
      }

      case 'mozart_dream_paris': {
        // IMPOSSIBLE DREAM (flickering Future style!):
        // Parisian stone arch + snow falling UPWARD + upside-down floating lamppost + sideways 15-hour clock!
        const stone = mat(THREE, 0xded6c8);
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.95, 0.65), stone);
        legL.position.set(-0.78, 0.98, -0.5);
        const legR = legL.clone();
        legR.position.x = 0.78;
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.62, 0.68), stone);
        top.position.set(0, 2.15, -0.5);
        group.add(legL, legR, top);

        // Upside-down floating streetlamp!
        const lamp = buildGasLamp(THREE);
        lamp.rotation.z = Math.PI;
        lamp.position.set(1.38, 3.25, 0.45);
        group.add(lamp);

        // Sideways hovering 15-hour clock spinning backwards!
        const clock = buildGrandfatherClock(THREE, true, anims);
        clock.scale.setScalar(0.68);
        clock.rotation.z = Math.PI / 2;
        clock.position.set(-0.3, 2.95, 0.55);
        group.add(clock);

        anims.push((t) => {
          lamp.position.y = 3.25 + Math.sin(t * 1.2) * 0.18;
        });

        // Upward-rising snowflakes!
        group.add(buildUpwardParticles(THREE, 0xffffff, 55, 2.2, 3.9, anims));

        const sign = buildSignBoard(
          THREE,
          ['BOULEVARD', 'PARIS · 1795'],
          1.48,
          0.92,
          { bg: '#eef5ff', border: '#6e8ec4', color: '#1b2640', lineGap: 50 }
        );
        sign.position.set(0, 0.78, 0.85);
        group.add(sign);
        break;
      }

      // ==================== ADA STAGE 1 ====================
      case 'ada_engine': {
        add(buildAnalyticalEngine(THREE, anims), -0.45, 0, -0.25, 0.25);
        add(buildWeddingRings(THREE, true), 1.32, 0, 0.72);
        const letter = buildSignBoard(
          THREE,
          ['MATHEMATICS', 'My Dearest —', 'WILLIAM'],
          1.38,
          0.95,
          { waxSeal: true, bg: '#fff5e0', border: '#a87d2e', color: '#2b1a0c', lineGap: 44 }
        );
        letter.position.set(1.25, 1.05, -0.28);
        letter.rotation.y = -0.42;
        group.add(letter);
        break;
      }

      case 'ada_slate': {
        add(buildDesk(THREE, 2.6, 1.35, 0.96, 0x5c341d), 0, 0, 0.25);
        const slate = buildSignBoard(
          THREE,
          ['ALGORITHM LOOP', 'B_n = f(x, k)', 'MATHEMATICIAN'],
          1.78,
          1.15,
          { bg: '#1e282e', border: '#875c32', color: '#eef7f2', lineGap: 48 }
        );
        slate.position.set(-0.22, 1.72, -0.35);
        group.add(slate);
        add(buildTeacup(THREE, 0xfdf9f2), -0.92, 1.04, 0.45);
        add(buildRose(THREE, 0xfaf7ee, false), -0.45, 1.04, 0.58);
        const mini = buildSignBoard(
          THREE,
          ['MY LOVE', 'WILLIAM'],
          1.12,
          0.68,
          { bg: '#f6df96', border: '#8c6112', color: '#3b1e08', lineGap: 44 }
        );
        mini.position.set(0.88, 1.44, 0.42);
        mini.rotation.y = -0.35;
        group.add(mini);
        break;
      }

      case 'ada_folio': {
        add(buildDesk(THREE, 2.7, 1.45, 0.98, 0x542c1a), 0, 0, 0);
        add(
          buildOpenBook(
            THREE,
            ['NOTE G', 'ALGORITHM', 'TABLE'],
            ['MY HUSBAND', 'WILLIAM', 'AT DUSK'],
            0x2a3d66
          ),
          -0.2,
          1.06,
          0.08
        );
        add(buildQuillAndInk(THREE), 0.95, 1.06, 0.35);
        add(buildWeddingRings(THREE, true), -0.95, 1.06, 0.42);
        // Rotating brass gear paperweight
        const gear = new THREE.Mesh(
          new THREE.TorusGeometry(0.24, 0.07, 8, 14),
          mat(THREE, 0xe0b245, { metalness: 0.8, roughness: 0.2 })
        );
        gear.rotation.x = Math.PI / 2;
        gear.position.set(0.82, 1.12, -0.35);
        group.add(gear);
        anims.push((t) => {
          gear.rotation.z = t * 1.1;
        });
        break;
      }

      case 'ada_julian': {
        // Wooden harp + faded cedar box ajar + faded youthful letter "Julian" + dried violets
        const harp = new THREE.Group();
        const hWood = mat(THREE, 0x8f6b42);
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.05, 10), hWood);
        pillar.position.set(-0.52, 1.05, 0);
        const soundbox = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 1.95, 10), hWood);
        soundbox.position.set(0.25, 0.95, 0);
        soundbox.rotation.z = 0.42;
        const neck = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.1), hWood);
        neck.position.set(-0.08, 1.95, 0);
        neck.rotation.z = -0.18;
        harp.add(pillar, soundbox, neck);
        for (let s = 0; s < 6; s++) {
          const str = new THREE.Mesh(
            new THREE.CylinderGeometry(0.009, 0.009, 1.45 - s * 0.14, 4),
            mat(THREE, 0xd8cba8)
          );
          str.position.set(-0.4 + s * 0.14, 1.1 + s * 0.05, 0);
          harp.add(str);
        }
        add(harp, -0.95, 0, -0.35, 0.35);

        const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 0.72), mat(THREE, 0x5c4230));
        box.position.set(0.7, 0.23, 0.35);
        group.add(box);
        add(buildRose(THREE, 0x7b638a, true), 1.15, 0.46, 0.35);

        const letter = buildSignBoard(
          THREE,
          ['SECRET NOTE', 'From Youth:', 'JULIAN'],
          1.35,
          0.92,
          { bg: '#dfd4be', border: '#6e5c48', color: '#3b2e22', lineGap: 46 }
        );
        letter.position.set(0.65, 1.05, 0.35);
        letter.rotation.y = -0.3;
        group.add(letter);
        break;
      }

      case 'ada_mary': {
        add(buildDesk(THREE, 2.3, 1.35, 0.96, 0x5c4636), 0, 0, 0);
        // Brass celestial globe
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 0.45, 12), mat(THREE, 0x8f713c));
        stand.position.set(-0.55, 1.24, -0.15);
        const globe = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 18, 16),
          mat(THREE, 0x355070, { roughness: 0.4 })
        );
        globe.position.set(-0.55, 1.72, -0.15);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.52, 0.03, 8, 24),
          mat(THREE, 0xb8964c, { metalness: 0.65 })
        );
        ring.position.copy(globe.position);
        group.add(stand, globe, ring);
        anims.push((t) => {
          globe.rotation.y = t * 0.35;
        });

        add(buildTeacup(THREE, 0xeae4d6), 0.32, 1.04, 0.36);
        add(buildTeacup(THREE, 0xeae4d6), 0.88, 1.04, 0.22);

        const card = buildSignBoard(
          THREE,
          ['MENTOR & FRIEND', 'MARY SOMERVILLE'],
          1.45,
          0.84,
          { bg: '#e3d9c6', border: '#6b5a42', color: '#2b2016', lineGap: 48 }
        );
        card.position.set(0.62, 1.56, -0.32);
        card.rotation.y = -0.25;
        group.add(card);
        break;
      }

      case 'ada_babbage': {
        add(buildAnalyticalEngine(THREE, anims), -0.55, 0, -0.2, 0.25);
        // Victorian top hat
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 16), mat(THREE, 0x1c1c26));
        brim.position.set(1.15, 0.08, 0.72);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.56, 16), mat(THREE, 0x1c1c26));
        crown.position.set(1.15, 0.38, 0.72);
        group.add(brim, crown);

        const plate = buildSignBoard(
          THREE,
          ['PARTNER IN IDEAS', 'Friend & Inventor:', 'CHARLES BABBAGE'],
          1.62,
          1.05,
          { bg: '#202b3d', border: '#7cdfff', color: '#e6f8ff', lineGap: 44 }
        );
        plate.position.set(1.1, 1.32, -0.08);
        plate.rotation.y = -0.4;
        group.add(plate);
        break;
      }

      case 'ada_future_light': {
        // Shimmering glowing binary light streams rising from punched cards + plaque "FIRST PROGRAMMER"
        const lattice = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.92, 1),
          mat(THREE, 0x72e6ff, {
            emissive: 0x3ba8ff,
            emissiveIntensity: 0.7,
            wireframe: true
          })
        );
        lattice.position.set(0, 1.95, -0.2);
        group.add(lattice);
        anims.push((t) => {
          lattice.rotation.y = t * 0.65;
          lattice.rotation.x = Math.sin(t * 0.5) * 0.25;
        });

        const plaque = buildSignBoard(
          THREE,
          ['01001000 01001001', 'FIRST PROGRAMMER', 'PURE MATHEMATICS'],
          1.72,
          1.08,
          { bg: '#16243a', border: '#8beeff', color: '#e6fbff', lineGap: 46 }
        );
        plaque.position.set(0, 0.78, 0.72);
        group.add(plaque);
        break;
      }

      case 'ada_dream_botanist': {
        // IMPOSSIBLE DREAM (vivid Now style!):
        // Chandelier upside-down on the floor + sideways floating marble columns + orbiting teacups!
        const ch = buildChandelier(THREE);
        ch.rotation.z = Math.PI; // UPSIDE-DOWN ON THE FLOOR!
        ch.position.set(-0.2, 1.05, 0.2);
        group.add(ch);

        // Hovering stone arch + sideways columns
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(1.45, 0.16, 10, 24, Math.PI),
          mat(THREE, 0xf2ece2)
        );
        arch.position.set(0, 1.75, -0.55);
        group.add(arch);

        [-1.35, 1.35].forEach((cx) => {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.3, 12), mat(THREE, 0xf2ece2));
          col.rotation.z = Math.PI / 2; // FLOATING SIDEWAYS!
          col.position.set(cx, 2.25, 0.15);
          group.add(col);
        });

        // Orbiting floating teacups!
        const cups = [];
        for (let i = 0; i < 4; i++) {
          const cup = buildTeacup(THREE, 0xffd6ec);
          group.add(cup);
          cups.push(cup);
        }
        anims.push((t) => {
          cups.forEach((c, idx) => {
            const ang = -t * 1.15 + (idx / 4) * Math.PI * 2;
            c.position.set(Math.cos(ang) * 1.45, 2.1 + Math.sin(t * 2 + idx) * 0.25, Math.sin(ang) * 1.45);
            c.rotation.z = Math.sin(t + idx) * 0.4;
          });
        });

        const card = buildSignBoard(
          THREE,
          ['ROYAL BOTANIST', 'Ballroom Waltz:', 'VISCOUNT ORION'],
          1.55,
          1.0,
          { bg: '#fff0fa', border: '#cf68a8', color: '#451238', lineGap: 46 }
        );
        card.position.set(0.95, 0.92, 0.72);
        card.rotation.y = -0.35;
        group.add(card);
        break;
      }

      case 'ada_dream_ship': {
        // IMPOSSIBLE DREAM (flickering Future style!):
        // Steamship sailing UPSIDE-DOWN through violet clouds + upward anchor chains + sky fish!
        const ship = buildSteamship(THREE);
        ship.rotation.z = Math.PI; // COMPLETELY UPSIDE-DOWN IN THE SKY!
        ship.position.set(0, 2.75, -0.15);
        group.add(ship);

        // Violet floating clouds beneath it
        const cloudMat = mat(THREE, 0xb896ff, { transparent: true, opacity: 0.7 });
        [-1.1, 0, 1.15].forEach((cx, i) => {
          const cl = new THREE.Mesh(new THREE.SphereGeometry(0.55 + (i % 2) * 0.15, 12, 10), cloudMat);
          cl.scale.set(1.4, 0.6, 1.0);
          cl.position.set(cx, 0.75 + (i % 2) * 0.25, -0.3 + i * 0.2);
          group.add(cl);
        });

        // Brass ship helm
        const helm = new THREE.Mesh(
          new THREE.TorusGeometry(0.52, 0.06, 8, 16),
          mat(THREE, 0xdca83c, { metalness: 0.8 })
        );
        helm.position.set(-1.1, 1.1, 0.85);
        group.add(helm);

        group.add(buildSkyFish(THREE, 0x72f0ff, anims, 1.68, 1.8));
        group.add(buildUpwardParticles(THREE, 0xffd56e, 36, 1.9, 3.6, anims));

        anims.push((t) => {
          ship.position.y = 2.75 + Math.sin(t * 1.1) * 0.16;
          helm.rotation.z = t * 0.75;
        });

        const sign = buildSignBoard(
          THREE,
          ['STEAMSHIP', 'CAPTAIN'],
          1.32,
          0.78,
          { bg: '#202a40', border: '#8ce6ff', color: '#e6f9ff', lineGap: 48 }
        );
        sign.position.set(0.95, 0.85, 0.85);
        sign.rotation.y = -0.35;
        group.add(sign);
        break;
      }

      // ==================== ADA STAGE 2 ====================
      case 'ada_london_dome': {
        add(buildStPaulsDome(THREE), -0.35, 0, -0.55, 0.15);
        add(buildStoneBridge(THREE, false, 0x26658c), 0.15, 0, 0.85);
        add(buildGasLamp(THREE), 1.48, 0, 0.25);
        const paper = buildSignBoard(
          THREE,
          ['LONDON GAZETTE', 'EVENING EDITION', '1843'],
          1.55,
          1.05,
          { bg: '#faf4e6', border: '#24242c', color: '#18181f', lineGap: 48 }
        );
        paper.position.set(1.15, 1.25, 0.95);
        paper.rotation.y = -0.45;
        group.add(paper);
        break;
      }

      case 'ada_london_memoirs': {
        add(buildDesk(THREE, 2.7, 1.4, 0.96, 0x542c1c), 0, 0, 0);
        add(
          buildOpenBook(
            THREE,
            ['SCIENTIFIC', 'MEMOIRS'],
            ['LONDON', '1843'],
            0x6e2028
          ),
          -0.35,
          1.04,
          0.08
        );
        // Brass magnifying glass
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.04, 8, 20),
          mat(THREE, 0xdca93c, { metalness: 0.82 })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.set(0.62, 1.12, 0.35);
        const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.48, 8), mat(THREE, 0x2e1a10));
        hdl.rotation.z = Math.PI / 2;
        hdl.position.set(1.06, 1.1, 0.35);
        group.add(rim, hdl);

        add(buildCoins(THREE, '1843'), 0.82, 1.04, -0.25);
        const plaque = buildSignBoard(
          THREE,
          ['PUBLISHED IN', 'LONDON · 1843'],
          1.45,
          0.86,
          { bg: '#fff5df', border: '#8c2832', color: '#261414', lineGap: 48 }
        );
        plaque.position.set(0.1, 1.72, -0.52);
        group.add(plaque);
        break;
      }

      case 'ada_london_townhouse': {
        // Red-brick London townhouse stoop + black iron railings + spoked carriage wheel + almanac
        const brick = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.55, 0.85), mat(THREE, 0x8f3328, { roughness: 0.72 }));
        brick.position.set(-0.25, 1.28, -0.65);
        group.add(brick);
        // Crisp white Georgian sash windows
        const winMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
        [-0.78, 0.28].forEach((wx) => {
          [0.95, 1.92].forEach((wy) => {
            const w = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.62), winMat);
            w.position.set(wx, wy, -0.21);
            group.add(w);
          });
        });
        // Black wrought-iron railings
        const iron = mat(THREE, 0x161820, { metalness: 0.7 });
        for (let r = 0; r < 8; r++) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.82, 6), iron);
          bar.position.set(-1.2 + r * 0.28, 0.41, 0.25);
          group.add(bar);
        }
        // Carriage wheel
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 8, 24), mat(THREE, 0x3b2214));
        wheel.position.set(1.22, 0.56, 0.35);
        wheel.rotation.y = -0.38;
        group.add(wheel);

        const almanac = buildSignBoard(
          THREE,
          ["ST. JAMES'S", 'LONDON', 'ALMANAC · 1843'],
          1.45,
          1.05,
          { bg: '#8a1c28', border: '#e8c45e', color: '#fff3d4', lineGap: 44 }
        );
        almanac.position.set(0.35, 0.95, 0.92);
        almanac.rotation.y = -0.15;
        group.add(almanac);
        break;
      }

      case 'ada_nottingham': {
        // Ivy-draped stone abbey arch + child's desk + feathered wing drawing + "NOTTINGHAM 1828"
        const stone = mat(THREE, 0x9c9688, { roughness: 0.85 });
        const archL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.45), stone);
        archL.position.set(-0.95, 1.1, -0.65);
        const archR = archL.clone();
        archR.position.x = 0.95;
        const archTop = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.22, 8, 20, Math.PI), stone);
        archTop.position.set(0, 2.1, -0.65);
        group.add(archL, archR, archTop);

        add(buildDesk(THREE, 1.9, 1.05, 0.85, 0x6b513a), 0, 0, 0.38);
        const sketch = buildSignBoard(
          THREE,
          ['FLYING MACHINE', 'NOTTINGHAM', '1828'],
          1.45,
          0.98,
          { bg: '#e2d7be', border: '#6c5a42', color: '#382c1e', lineGap: 48 }
        );
        sketch.position.set(0, 1.45, 0.38);
        group.add(sketch);
        break;
      }

      case 'ada_edinburgh': {
        // Dark craggy volcanic rock + stone castle + leather valise + "EDINBURGH 1835"
        const crag = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.65, 7), mat(THREE, 0x454a52));
        crag.position.set(-0.4, 0.82, -0.55);
        const keep = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.72, 0.85), mat(THREE, 0x8d8e94));
        keep.position.set(-0.4, 1.85, -0.55);
        group.add(crag, keep);

        const valise = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.65, 0.65), mat(THREE, 0x5c3c28));
        valise.position.set(0.85, 0.33, 0.55);
        valise.rotation.y = -0.3;
        group.add(valise);

        const ticket = buildSignBoard(
          THREE,
          ['COACH TICKET', 'EDINBURGH', '1835'],
          1.45,
          0.96,
          { bg: '#dfd5c0', border: '#5c4b3a', color: '#2e241b', lineGap: 48 }
        );
        ticket.position.set(0.82, 1.22, 0.62);
        ticket.rotation.y = -0.3;
        group.add(ticket);
        break;
      }

      case 'ada_london_1943': {
        // Electronic vacuum-tube relay cabinet + warm glowing glass tubes + "LONDON — 1943"
        const cab = new THREE.Mesh(
          new THREE.BoxGeometry(1.85, 2.35, 0.88),
          mat(THREE, 0x354254, { metalness: 0.65, roughness: 0.32 })
        );
        cab.position.set(0, 1.18, -0.35);
        group.add(cab);

        const tubes = [];
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 4; c++) {
            const bulb = new THREE.Mesh(
              new THREE.CylinderGeometry(0.08, 0.08, 0.32, 10),
              new THREE.MeshBasicMaterial({ color: 0xffc66e })
            );
            bulb.position.set(-0.6 + c * 0.4, 1.45 + r * 0.52, 0.14);
            group.add(bulb);
            tubes.push(bulb);
          }
        }
        anims.push((t) => {
          tubes.forEach((b, i) => {
            const glow = 0.72 + 0.28 * Math.sin(t * 1.1 + i * 0.9);
            b.material.color.setRGB(glow, glow * 0.78, glow * 0.45);
          });
        });

        const plaque = buildSignBoard(
          THREE,
          ['ELECTRONIC RELAY', 'LONDON · 1943', '100 YEARS'],
          1.62,
          1.05,
          { bg: '#182436', border: '#82e4ff', color: '#e4faff', lineGap: 46 }
        );
        plaque.position.set(0, 0.68, 0.65);
        group.add(plaque);
        break;
      }

      case 'ada_cambridge_1943': {
        // Gothic college arch + glowing green oscilloscope + "CAMBRIDGE 1943"
        const stone = mat(THREE, 0xcac3b5);
        const colL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.3, 0.5), stone);
        colL.position.set(-1.1, 1.15, -0.55);
        const colR = colL.clone();
        colR.position.x = 1.1;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.42, 0.52), stone);
        lintel.position.set(0, 2.35, -0.55);
        group.add(colL, colR, lintel);

        const scopeBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.72), mat(THREE, 0x2c3642, { metalness: 0.6 }));
        scopeBox.position.set(-0.35, 0.52, 0.42);
        const crt = new THREE.Mesh(
          new THREE.CircleGeometry(0.32, 20),
          new THREE.MeshBasicMaterial({ color: 0x3ef095 })
        );
        crt.position.set(-0.35, 0.54, 0.8);
        group.add(scopeBox, crt);

        const marker = buildSignBoard(
          THREE,
          ['UNIVERSITY LAB', 'CAMBRIDGE', '1943'],
          1.45,
          0.98,
          { bg: '#1b2638', border: '#7ee6ff', color: '#e2f9ff', lineGap: 46 }
        );
        marker.position.set(0.88, 1.1, 0.58);
        marker.rotation.y = -0.35;
        group.add(marker);
        break;
      }

      case 'ada_dream_paris': {
        // IMPOSSIBLE DREAM (vivid Now style!):
        // Brass locomotive orbiting UPSIDE-DOWN around an inverted chandelier + sideways tables!
        const ch = buildChandelier(THREE);
        ch.rotation.z = Math.PI; // Inverted on pedestal!
        ch.position.set(0, 1.22, -0.1);
        group.add(ch);

        const loco = buildLocomotive(THREE);
        loco.rotation.z = Math.PI; // UPSIDE-DOWN ORBITING LOCOMOTIVE!
        group.add(loco);

        const sideTable = buildDesk(THREE, 1.1, 0.7, 0.8, 0x8f5b38);
        sideTable.rotation.z = Math.PI / 2; // SIDEWAYS IN MID-AIR!
        sideTable.position.set(-1.35, 2.15, 0.25);
        group.add(sideTable);

        anims.push((t) => {
          const ang = t * 0.95;
          loco.position.set(Math.cos(ang) * 1.48, 2.55 + Math.sin(t * 2) * 0.14, Math.sin(ang) * 1.48);
          loco.rotation.y = -ang + Math.PI / 2;
        });

        const invite = buildSignBoard(
          THREE,
          ['SALON INVITATION', 'PARIS · 1843'],
          1.55,
          0.95,
          { bg: '#fff5de', border: '#d9a432', color: '#451822', lineGap: 50 }
        );
        invite.position.set(0.35, 0.85, 0.95);
        invite.rotation.y = -0.18;
        group.add(invite);
        break;
      }

      case 'ada_dream_glasshouse': {
        // IMPOSSIBLE DREAM (faded Past style!):
        // Glass dome + snow rising UPWARD + upside-down potted ferns + 15-hour backward clock!
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(1.95, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
          mat(THREE, 0xa8d4dc, { wireframe: true, transparent: true, opacity: 0.62 })
        );
        dome.position.y = 0.95;
        group.add(dome);

        // 15-hour backward grandfather clock
        const clock = buildGrandfatherClock(THREE, true, anims);
        clock.scale.setScalar(0.8);
        clock.position.set(-0.92, 0, -0.25);
        clock.rotation.y = 0.35;
        group.add(clock);

        // Upside-down floating stone slab with ferns growing DOWNWARD from its ceiling!
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 0.95), mat(THREE, 0x8e8d84));
        slab.position.set(0.85, 2.55, -0.15);
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.36, 10), mat(THREE, 0x9c4e2e));
        pot.position.set(0.85, 2.28, -0.15);
        const fern = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.72, 7), mat(THREE, 0x3b7a48));
        fern.rotation.z = Math.PI; // GROWING UPSIDE-DOWN!
        fern.position.set(0.85, 1.75, -0.15);
        group.add(slab, pot, fern);

        // Upward-rising snow!
        group.add(buildUpwardParticles(THREE, 0xffffff, 52, 2.1, 3.8, anims));

        const plaque = buildSignBoard(
          THREE,
          ['CONSERVATORY', 'LONDON · 1860'],
          1.48,
          0.92,
          { bg: '#dcd3bc', border: '#6b5e46', color: '#2b2418', lineGap: 48 }
        );
        plaque.position.set(0.62, 0.72, 0.85);
        plaque.rotation.y = -0.32;
        group.add(plaque);
        break;
      }

      default: {
        const fallback = buildSignBoard(THREE, ['MEMORY', dioramaKey || 'MIRROR'], 1.6, 1.0);
        fallback.position.y = 1.2;
        group.add(fallback);
        break;
      }
    }

    return {
      group,
      update(t, dt) {
        for (let i = 0; i < anims.length; i++) {
          anims[i](t, dt);
        }
      }
    };
  }

  window.MirrorsDioramas = { buildDiorama };
})();
