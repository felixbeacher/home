(function (G) {
  const { clamp, lerp } = G;

  /**
   * Builds all equippable 3D Hats, Outfits (with animated wind-fluttering capes & scarves!),
   * Eyewear, and Species Crests attached cleanly to Tristan's headPivot & bodyGroup.
   */
  function buildWardrobeRig(THREE, headPivot, bodyGroup) {
    const hats = {};
    const outfits = {};
    const eyewear = {};
    const speciesCrests = {};
    const flutterParts = []; // { mesh, baseX, baseY, amp, freq, phase }

    const mat = (opts) => new THREE.MeshPhysicalMaterial(opts);

    /* ======================================================================
       A) SPECIES CRESTS (Snowy Owl ear tufts, Blue Jay crest, Phoenix crown)
       ====================================================================== */
    const crestContainer = new THREE.Group();
    headPivot.add(crestContainer);

    const crestMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.08,
      sheen: 0.6,
      side: THREE.DoubleSide
    });

    // Owl ear-tufts
    const owlCrest = new THREE.Group();
    owlCrest.visible = false;
    [-1, 1].forEach((side) => {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 7), crestMat);
      tuft.position.set(side * 0.20, 0.28, -0.04);
      tuft.rotation.set(-0.22, 0, side * -0.42);
      owlCrest.add(tuft);
    });
    crestContainer.add(owlCrest);
    speciesCrests.owl = owlCrest;

    // Blue Jay swept triangular crest
    const jayCrest = new THREE.Group();
    jayCrest.visible = false;
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.085 - i * 0.012, 0.46 - i * 0.05, 6), crestMat);
      blade.position.set(0, 0.27 - i * 0.02, -0.04 + i * 0.10);
      blade.rotation.x = -0.62 - i * 0.14;
      jayCrest.add(blade);
    }
    crestContainer.add(jayCrest);
    speciesCrests.jay = jayCrest;

    // Golden Eagle / Macaw nape hackle plumes
    const napeCrest = new THREE.Group();
    napeCrest.visible = false;
    for (let i = -2; i <= 2; i++) {
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.42 - Math.abs(i) * 0.04, 6), crestMat);
      plume.position.set(i * 0.065, 0.24 - Math.abs(i) * 0.02, 0.12);
      plume.rotation.set(-1.12, i * 0.16, i * -0.14);
      napeCrest.add(plume);
    }
    crestContainer.add(napeCrest);
    speciesCrests.nape = napeCrest;
    speciesCrests.plume = napeCrest;

    // Solar Phoenix / Celestial blazing crown plumes
    const phoenixCrest = new THREE.Group();
    phoenixCrest.visible = false;
    for (let i = -2; i <= 2; i++) {
      const len = 0.62 - Math.abs(i) * 0.09;
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.065, len, 6), crestMat);
      f.position.set(i * 0.075, 0.30 - Math.abs(i) * 0.02, 0.06 + Math.abs(i) * 0.04);
      f.rotation.set(-0.92 - Math.abs(i) * 0.12, i * 0.22, i * -0.2);
      phoenixCrest.add(f);
    }
    crestContainer.add(phoenixCrest);
    speciesCrests.phoenix = phoenixCrest;

    /* ======================================================================
       B) 3D HATS / HEADGEAR (mounted cleanly atop headPivot)
       ====================================================================== */
    const hatMount = new THREE.Group();
    hatMount.position.set(0, 0.24, -0.06);
    headPivot.add(hatMount);

    // 1. Aviator Leather Cap
    {
      const g = new THREE.Group();
      const leather = mat({ color: 0x6b3e22, roughness: 0.58, metalness: 0.08 });
      const shearling = mat({ color: 0xe8d9be, roughness: 0.88, metalness: 0.0 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), leather);
      dome.scale.set(1.04, 0.88, 1.18);
      dome.position.set(0, -0.10, 0.02);
      g.add(dome);
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.048, 8, 22), shearling);
      brim.rotation.x = Math.PI * 0.5;
      brim.scale.set(1.02, 1.14, 1);
      brim.position.set(0, -0.04, 0.02);
      g.add(brim);
      [-1, 1].forEach((side) => {
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.16), leather);
        flap.position.set(side * 0.34, -0.18, 0.04);
        flap.rotation.z = side * 0.18;
        g.add(flap);
      });
      g.visible = false;
      hatMount.add(g);
      hats['aviator-cap'] = g;
    }

    // 2. Sky Explorer Fedora
    {
      const g = new THREE.Group();
      const felt = mat({ color: 0x85552d, roughness: 0.72, metalness: 0.04 });
      const band = mat({ color: 0xf2be42, roughness: 0.32, metalness: 0.45 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.036, 24), felt);
      brim.scale.set(1.0, 1.0, 1.16);
      brim.position.set(0, 0.02, 0.0);
      g.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.30, 18), felt);
      crown.position.set(0, 0.18, 0.02);
      g.add(crown);
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.322, 0.065, 18), band);
      ribbon.position.set(0, 0.07, 0.02);
      g.add(ribbon);
      g.visible = false;
      hatMount.add(g);
      hats['explorer-hat'] = g;
    }

    // 3. Sky-Pirate Tricorne with Crimson Plume
    {
      const g = new THREE.Group();
      const velvet = mat({ color: 0x1c1a24, roughness: 0.62, metalness: 0.12 });
      const gold = mat({ color: 0xf2c144, roughness: 0.25, metalness: 0.72 });
      const plumeMat = mat({ color: 0xd92b3a, emissive: 0x3b080d, emissiveIntensity: 0.25, roughness: 0.48 });
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.25, 16), velvet);
      crown.position.set(0, 0.15, 0.02);
      g.add(crown);
      const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.52, 0.09, 3), velvet);
      tri.position.set(0, 0.06, 0.0);
      tri.rotation.y = Math.PI;
      g.add(tri);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 6, 3), gold);
      trim.rotation.set(Math.PI * 0.5, 0, Math.PI / 6);
      trim.position.set(0, 0.11, 0.0);
      g.add(trim);
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.62, 7), plumeMat);
      feather.position.set(0.24, 0.30, 0.18);
      feather.rotation.set(-0.78, 0.18, -0.35);
      g.add(feather);
      flutterParts.push({ mesh: feather, baseX: -0.78, baseY: 0.18, amp: 0.11, freq: 7.2, phase: 0.4 });
      g.visible = false;
      hatMount.add(g);
      hats['pirate-hat'] = g;
    }

    // 4. Starlight Wizard Hat
    {
      const g = new THREE.Group();
      const indigo = mat({ color: 0x1f2873, emissive: 0x0b1038, emissiveIntensity: 0.3, roughness: 0.52, metalness: 0.15 });
      const starGold = mat({ color: 0xffe066, emissive: 0xffc633, emissiveIntensity: 0.75, roughness: 0.22, metalness: 0.6 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.62, 0.036, 24), indigo);
      brim.position.set(0, 0.02, 0.02);
      g.add(brim);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.88, 18), indigo);
      cone.position.set(0, 0.44, 0.10);
      cone.rotation.x = -0.22;
      g.add(cone);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.034, 8, 22), starGold);
      band.rotation.x = Math.PI * 0.5;
      band.position.set(0, 0.07, 0.03);
      g.add(band);
      for (let i = 0; i < 4; i++) {
        const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), starGold);
        const a = (i / 4) * Math.PI * 2 + 0.5;
        st.position.set(Math.cos(a) * (0.20 - i * 0.025), 0.25 + i * 0.13, 0.08 + Math.sin(a) * (0.20 - i * 0.025));
        g.add(st);
      }
      g.visible = false;
      hatMount.add(g);
      hats['wizard-hat'] = g;
    }

    // 5. Gilded Knight Helm
    {
      const g = new THREE.Group();
      const steel = mat({ color: 0xc29e54, roughness: 0.24, metalness: 0.82, clearcoat: 0.5 });
      const crimson = mat({ color: 0xd92626, emissive: 0x3d0606, emissiveIntensity: 0.22, roughness: 0.48 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), steel);
      dome.scale.set(1.02, 0.94, 1.18);
      dome.position.set(0, -0.08, 0.02);
      g.add(dome);
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.58), steel);
      ridge.position.set(0, 0.25, 0.08);
      g.add(ridge);
      const crestPlume = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.72), crimson);
      crestPlume.position.set(0, 0.34, 0.22);
      crestPlume.rotation.x = -0.18;
      g.add(crestPlume);
      flutterParts.push({ mesh: crestPlume, baseX: -0.18, baseY: 0, amp: 0.07, freq: 8.5, phase: 1.1 });
      g.visible = false;
      hatMount.add(g);
      hats['knight-helm'] = g;
    }

    // 6. Admiral's Sea Cap
    {
      const g = new THREE.Group();
      const white = mat({ color: 0xf5f8fc, roughness: 0.46, metalness: 0.04 });
      const navy = mat({ color: 0x13294b, roughness: 0.44, metalness: 0.12 });
      const gold = mat({ color: 0xffd24d, roughness: 0.22, metalness: 0.8 });
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.31, 0.16, 20), white);
      top.position.set(0, 0.14, 0.02);
      g.add(top);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.32, 0.10, 20), navy);
      band.position.set(0, 0.04, 0.02);
      g.add(band);
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.032, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84), navy);
      visor.position.set(0, 0.01, -0.18);
      visor.rotation.y = Math.PI;
      g.add(visor);
      const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), gold);
      badge.scale.set(1.2, 1.0, 0.5);
      badge.position.set(0, 0.11, -0.32);
      g.add(badge);
      g.visible = false;
      hatMount.add(g);
      hats['captain-hat'] = g;
    }

    // 7. Crown of the Sun-Wind (7-pointed radiant golden crown!)
    {
      const g = new THREE.Group();
      const gold = mat({ color: 0xffd84d, emissive: 0xc28412, emissiveIntensity: 0.45, roughness: 0.18, metalness: 0.88, clearcoat: 0.7 });
      const gem = mat({ color: 0x7ef7ff, emissive: 0x38d8ff, emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.2 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 10, 24), gold);
      band.rotation.x = Math.PI * 0.5;
      band.position.set(0, 0.06, 0.0);
      g.add(band);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 - Math.PI * 0.5;
        const isFront = i === 0;
        const h = isFront ? 0.28 : 0.20;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.052, h, 5), gold);
        spire.position.set(Math.cos(a) * 0.27, 0.08 + h * 0.48, Math.sin(a) * 0.27);
        g.add(spire);
        const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(isFront ? 0.044 : 0.028, 0), gem);
        jewel.position.set(Math.cos(a) * 0.28, 0.07, Math.sin(a) * 0.28);
        g.add(jewel);
      }
      g.visible = false;
      hatMount.add(g);
      hats['sunwind-crown'] = g;
    }

    /* ======================================================================
       C) 3D EYEWEAR / FACE ACCESSORIES (mounted over the eagle's brow/eyes)
       ====================================================================== */
    const eyeMount = new THREE.Group();
    eyeMount.position.set(0, 0.11, -0.34);
    headPivot.add(eyeMount);

    // 1. Brass Aviator Goggles
    {
      const g = new THREE.Group();
      const brass = mat({ color: 0xd4a043, roughness: 0.26, metalness: 0.82 });
      const lens = mat({ color: 0x70ecff, emissive: 0x1a7899, emissiveIntensity: 0.4, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.82 });
      const strap = mat({ color: 0x4a2c16, roughness: 0.7 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 6, 22), strap);
      band.rotation.x = Math.PI * 0.5;
      band.position.set(0, 0.0, 0.22);
      g.add(band);
      [-1, 1].forEach((side) => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 8, 18), brass);
        rim.position.set(side * 0.27, 0.0, 0.02);
        rim.rotation.y = side * 1.15;
        g.add(rim);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.105, 16), lens);
        glass.position.set(side * 0.28, 0.0, 0.02);
        glass.rotation.y = side * 1.15;
        g.add(glass);
      });
      g.visible = false;
      eyeMount.add(g);
      eyewear['aviator-goggles'] = g;
    }

    // 2. Sky-Racer Cool Shades
    {
      const g = new THREE.Group();
      const frame = mat({ color: 0xe6b43c, roughness: 0.24, metalness: 0.8 });
      const darkGlass = mat({ color: 0x0b0e17, emissive: 0x14223b, emissiveIntensity: 0.35, roughness: 0.06, metalness: 0.6, clearcoat: 1.0 });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.026, 0.026), frame);
      bridge.position.set(0, 0.02, -0.16);
      g.add(bridge);
      [-1, 1].forEach((side) => {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.24), darkGlass);
        l.position.set(side * 0.285, -0.01, -0.01);
        l.rotation.y = side * 0.24;
        g.add(l);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.024, 0.38), frame);
        arm.position.set(side * 0.32, 0.02, 0.19);
        g.add(arm);
      });
      g.visible = false;
      eyeMount.add(g);
      eyewear['cool-shades'] = g;
    }

    // 3. Golden Monocle
    {
      const g = new THREE.Group();
      const gold = mat({ color: 0xffd252, roughness: 0.2, metalness: 0.88 });
      const glass = mat({ color: 0xd8f8ff, roughness: 0.05, transparent: true, opacity: 0.45 });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 8, 20), gold);
      rim.position.set(0.285, -0.01, 0.02);
      rim.rotation.y = 1.18;
      g.add(rim);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.105, 16), glass);
      lens.position.set(0.292, -0.01, 0.02);
      lens.rotation.y = 1.18;
      g.add(lens);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 6), gold);
      chain.position.set(0.28, -0.18, 0.12);
      chain.rotation.x = 0.55;
      g.add(chain);
      g.visible = false;
      eyeMount.add(g);
      eyewear['golden-monocle'] = g;
    }

    // 4. Starlight HUD Visor
    {
      const g = new THREE.Group();
      const visorMat = mat({
        color: 0x52f2ff,
        emissive: 0x22c8ff,
        emissiveIntensity: 0.95,
        roughness: 0.08,
        metalness: 0.25,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide
      });
      const arc = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.34, 0.14, 24, 1, true, -Math.PI * 0.65, Math.PI * 1.3), visorMat);
      arc.position.set(0, 0.0, 0.14);
      arc.rotation.y = Math.PI;
      g.add(arc);
      g.visible = false;
      eyeMount.add(g);
      eyewear['star-visor'] = g;
    }

    // 5. Solar Laurel Circlet
    {
      const g = new THREE.Group();
      const gold = mat({ color: 0xffd95c, emissive: 0xff8224, emissiveIntensity: 0.65, roughness: 0.2, metalness: 0.82 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.022, 8, 28), gold);
      ring.rotation.x = Math.PI * 0.45;
      ring.position.set(0, 0.16, 0.18);
      g.add(ring);
      for (let i = -3; i <= 3; i++) {
        const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), gold);
        const a = i * 0.35;
        leaf.scale.set(0.6, 1.5, 0.4);
        leaf.position.set(Math.sin(a) * 0.36, 0.19, 0.18 - Math.cos(a) * 0.36);
        leaf.rotation.z = -a;
        g.add(leaf);
      }
      g.visible = false;
      eyeMount.add(g);
      eyewear['solar-circlet'] = g;
    }

    /* ======================================================================
       D) 3D BODY OUTFITS (Scarves, Cloaks, Capes, Jackets, Armor — with wind flutter!)
       ====================================================================== */
    const outfitMount = new THREE.Group();
    bodyGroup.add(outfitMount);

    // Helper to build a sleek flowing dorsal cape (two articulated fluttering segments!)
    function buildFlowingCape(mainColor, trimColor, collarColor, emissiveHex = 0x000000, emissiveInt = 0) {
      const g = new THREE.Group();
      const clothMat = mat({
        color: mainColor,
        emissive: emissiveHex,
        emissiveIntensity: emissiveInt,
        roughness: 0.56,
        metalness: 0.12,
        sheen: 0.65,
        side: THREE.DoubleSide
      });
      const trimMat = mat({
        color: trimColor,
        emissive: emissiveHex,
        emissiveIntensity: emissiveInt * 0.8,
        roughness: 0.28,
        metalness: 0.72
      });
      const colMat = mat({ color: collarColor, roughness: 0.72 });

      // Neck collar ring around the eagle's upper shoulders
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.09, 10, 22), colMat);
      collar.position.set(0, 0.22, -1.62);
      collar.rotation.x = Math.PI * 0.36;
      g.add(collar);

      // Golden front clasp jewel
      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), trimMat);
      clasp.position.set(0, -0.14, -1.80);
      g.add(clasp);

      // Upper cape segment draped smoothly along the upper back (between the wings)
      const seg1Pivot = new THREE.Group();
      seg1Pivot.position.set(0, 0.58, -1.30);
      const upperShape = new THREE.PlaneGeometry(0.92, 1.48, 6, 4);
      upperShape.rotateX(-Math.PI * 0.5);
      upperShape.translate(0, 0, 0.74);
      // Curve gently over the dorsal arch
      const pos1 = upperShape.attributes.position;
      for (let i = 0; i < pos1.count; i++) {
        const x = pos1.getX(i);
        const z = pos1.getZ(i);
        pos1.setY(i, 0.08 - (x * x) * 0.28 + Math.sin((z / 1.48) * Math.PI) * 0.06);
      }
      upperShape.computeVertexNormals();
      const seg1Mesh = new THREE.Mesh(upperShape, clothMat);
      seg1Mesh.castShadow = true;
      seg1Pivot.add(seg1Mesh);

      // Lower fluttering cape tail flowing past the rump
      const seg2Pivot = new THREE.Group();
      seg2Pivot.position.set(0, 0.02, 1.42);
      const lowerShape = new THREE.PlaneGeometry(1.06, 1.45, 6, 4);
      lowerShape.rotateX(-Math.PI * 0.5);
      lowerShape.translate(0, 0, 0.72);
      const pos2 = lowerShape.attributes.position;
      for (let i = 0; i < pos2.count; i++) {
        const x = pos2.getX(i);
        pos2.setY(i, -(x * x) * 0.16);
      }
      lowerShape.computeVertexNormals();
      const seg2Mesh = new THREE.Mesh(lowerShape, clothMat);
      seg2Pivot.add(seg2Mesh);

      // Gold hem border along trailing edge
      const hem = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.026, 0.10), trimMat);
      hem.position.set(0, -0.02, 1.40);
      seg2Pivot.add(hem);

      seg1Pivot.add(seg2Pivot);
      g.add(seg1Pivot);

      flutterParts.push({ mesh: seg1Pivot, baseX: 0.02, baseY: 0, amp: 0.055, freq: 6.4, phase: 0.0 });
      flutterParts.push({ mesh: seg2Pivot, baseX: 0.04, baseY: 0, amp: 0.14, freq: 7.4, phase: -1.1 });
      return g;
    }

    // 1. Crimson Aviator Scarf (collar + twin fluttering wind-tails!)
    {
      const g = new THREE.Group();
      const scarfMat = mat({ color: 0xd92638, roughness: 0.62, sheen: 0.55, side: THREE.DoubleSide });
      const stripeMat = mat({ color: 0xffe4a0, roughness: 0.45 });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.105, 10, 22), scarfMat);
      collar.position.set(0, 0.24, -1.68);
      collar.rotation.x = Math.PI * 0.34;
      g.add(collar);

      [-1, 1].forEach((side, idx) => {
        const tail1 = new THREE.Group();
        tail1.position.set(side * 0.26, 0.40, -1.46);
        const strip1 = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.028, 1.38), scarfMat);
        strip1.position.set(0, 0, 0.69);
        tail1.add(strip1);

        const tail2 = new THREE.Group();
        tail2.position.set(0, 0, 1.34);
        const strip2 = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.024, 1.18), scarfMat);
        strip2.position.set(0, 0, 0.59);
        tail2.add(strip2);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.12), stripeMat);
        stripe.position.set(0, 0, 1.02);
        tail2.add(stripe);

        tail1.add(tail2);
        tail1.rotation.y = side * 0.16;
        g.add(tail1);

        flutterParts.push({ mesh: tail1, baseX: 0.05, baseY: side * 0.16, amp: 0.11, freq: 8.6 + idx, phase: idx * 1.4 });
        flutterParts.push({ mesh: tail2, baseX: 0.03, baseY: 0, amp: 0.22, freq: 9.8 + idx, phase: idx * 1.4 - 1.2 });
      });
      g.visible = false;
      outfitMount.add(g);
      outfits['red-scarf'] = g;
    }

    // 2. Emerald Ranger Cloak
    {
      const g = buildFlowingCape(0x1f6e4a, 0xe8c05a, 0x164d34);
      g.visible = false;
      outfitMount.add(g);
      outfits['ranger-cloak'] = g;
    }

    // 3. Royal Velvet Cape
    {
      const g = buildFlowingCape(0x6e1848, 0xf5cb5c, 0xf5f0e6, 0x240518, 0.14);
      g.visible = false;
      outfitMount.add(g);
      outfits['royal-cape'] = g;
    }

    // 4. Starlight Flight Vest / Harness
    {
      const g = new THREE.Group();
      const vestMat = mat({ color: 0x1e2d4d, roughness: 0.42, metalness: 0.25 });
      const glowTrim = mat({ color: 0x7ef2ff, emissive: 0x2ec8ff, emissiveIntensity: 0.85, roughness: 0.18 });
      // Fitted torso harness straps wrapping cleanly around the eagle chest & back
      const chestBand = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.075, 10, 26), vestMat);
      chestBand.position.set(0, 0.04, -0.78);
      chestBand.scale.set(1.03, 0.84, 1.0);
      g.add(chestBand);
      const rearBand = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.068, 10, 26), vestMat);
      rearBand.position.set(0, 0.04, -0.04);
      rearBand.scale.set(1.02, 0.84, 1.0);
      g.add(rearBand);
      const dorsalPack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.96), vestMat);
      dorsalPack.position.set(0, 0.56, -0.42);
      g.add(dorsalPack);
      const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 12), glowTrim);
      coreGlow.position.set(0, 0.58, -0.42);
      g.add(coreGlow);
      [-1, 1].forEach((side) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.92), glowTrim);
        rail.position.set(side * 0.25, 0.62, -0.42);
        g.add(rail);
      });
      g.visible = false;
      outfitMount.add(g);
      outfits['flight-jacket'] = g;
    }

    // 5. Obsidian Flame Armor (chestplate + shoulder pauldrons + ember cape!)
    {
      const g = buildFlowingCape(0x211b1e, 0xff8224, 0x3b2c24, 0x6b1e04, 0.32);
      const armorMat = mat({ color: 0x262024, roughness: 0.24, metalness: 0.84 });
      const goldTrim = mat({ color: 0xffb83d, emissive: 0xff6214, emissiveIntensity: 0.45, roughness: 0.22, metalness: 0.86 });
      const breastplate = new THREE.Mesh(new THREE.SphereGeometry(0.79, 16, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.42), armorMat);
      breastplate.scale.set(0.96, 0.88, 1.25);
      breastplate.position.set(0, 0.02, -0.68);
      g.add(breastplate);
      [-1, 1].forEach((side) => {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), armorMat);
        pauldron.position.set(side * 0.62, 0.34, -0.64);
        pauldron.rotation.z = side * -0.42;
        g.add(pauldron);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.032, 6, 16), goldTrim);
        rim.position.set(side * 0.62, 0.32, -0.64);
        rim.rotation.set(Math.PI * 0.5, side * -0.42, 0);
        g.add(rim);
      });
      g.visible = false;
      outfitMount.add(g);
      outfits['flame-armor'] = g;
    }

    // 6. Ocean Admiral Mantle
    {
      const g = buildFlowingCape(0x132b4f, 0xffd257, 0xf2f7fc, 0x071b36, 0.12);
      const gold = mat({ color: 0xffd257, roughness: 0.22, metalness: 0.85 });
      [-1, 1].forEach((side) => {
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.08, 0.22), gold);
        ep.position.set(side * 0.52, 0.48, -1.04);
        ep.rotation.z = side * -0.28;
        g.add(ep);
      });
      g.visible = false;
      outfitMount.add(g);
      outfits['admiral-coat'] = g;
    }

    // 7. Celestial Starlight Mantle
    {
      const g = buildFlowingCape(0xfffaf0, 0xffe07d, 0xfff5d6, 0x6b5324, 0.34);
      g.visible = false;
      outfitMount.add(g);
      outfits['celestial-mantle'] = g;
    }

    function applyClothing(loadout) {
      const hatId = (loadout && loadout.hat) || 'none';
      const outfitId = (loadout && loadout.outfit) || 'none';
      const eyeId = (loadout && loadout.eyewear) || 'none';

      Object.keys(hats).forEach((k) => { hats[k].visible = k === hatId; });
      Object.keys(outfits).forEach((k) => { outfits[k].visible = k === outfitId; });
      Object.keys(eyewear).forEach((k) => { eyewear[k].visible = k === eyeId; });
    }

    function applySpeciesCrest(crestStyle, colorHex, emissiveHex = 0x000000, emissiveInt = 0) {
      crestMat.color.setHex(colorHex);
      crestMat.emissive.setHex(emissiveHex);
      crestMat.emissiveIntensity = emissiveInt;
      Object.keys(speciesCrests).forEach((k) => {
        speciesCrests[k].visible = false;
      });
      if (crestStyle && speciesCrests[crestStyle]) {
        speciesCrests[crestStyle].visible = true;
      }
    }

    function updateFlutter(elapsed, speedNorm, yawVel, boostBlend = 0) {
      const windMult = clamp(speedNorm + boostBlend * 0.9, 0.6, 2.8);
      for (let i = 0; i < flutterParts.length; i++) {
        const fp = flutterParts[i];
        fp.mesh.rotation.x = fp.baseX + Math.sin(elapsed * fp.freq * (0.7 + windMult * 0.35) + fp.phase) * fp.amp * windMult;
        fp.mesh.rotation.y = fp.baseY - clamp(yawVel * 0.14, -0.35, 0.35);
      }
    }

    return {
      applyClothing,
      applySpeciesCrest,
      updateFlutter
    };
  }

  /**
   * Lightweight, realistic articulated 3D NPC Bird builder for Rival Racers, Side-Quest Birds & Shopkeeper!
   */
  function createNpcBird(THREE, scene, skinDef, options = {}) {
    const p = (skinDef && skinDef.palette) || {
      back: 0x364d66, shoulder: 0x4b6987, chest: 0xedece6, hood: 0x243345,
      wingTop: 0x2f445c, primaryTint: 0x58718c, tailTint: 0x7b95b0, beak: 0xf2b830, eye: 0xffd43b
    };
    const scale = options.scale || 1.25;

    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: p.shoulder,
      roughness: 0.48,
      metalness: p.metallic || 0.08,
      emissive: p.emissive || 0x000000,
      emissiveIntensity: p.emissiveInt || 0.06,
      sheen: 0.55
    });
    const headMat = new THREE.MeshPhysicalMaterial({
      color: p.headTint || p.hood,
      roughness: 0.44,
      metalness: 0.06,
      sheen: 0.6
    });
    const wingMat = new THREE.MeshPhysicalMaterial({
      color: p.wingTop,
      roughness: 0.46,
      metalness: p.metallic || 0.1,
      emissive: p.emissive || 0x000000,
      emissiveIntensity: (p.emissiveInt || 0.05) * 0.8,
      side: THREE.DoubleSide
    });
    const tipMat = new THREE.MeshPhysicalMaterial({
      color: p.primaryTint || p.wingEdge || p.wingTop,
      roughness: 0.44,
      metalness: 0.1,
      side: THREE.DoubleSide
    });
    const tailMat = new THREE.MeshPhysicalMaterial({
      color: p.tailTint || p.hood,
      roughness: 0.46,
      side: THREE.DoubleSide
    });
    const beakMat = new THREE.MeshPhysicalMaterial({
      color: p.beak || 0xf5b828,
      roughness: 0.22,
      metalness: 0.14,
      clearcoat: 0.7
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: p.eye || 0xffd84a });

    // Streamlined avian torso
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), bodyMat);
    torso.scale.set(0.94, 0.74, 2.15);
    bodyGroup.add(torso);

    // Contrasting breast keel
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 10), new THREE.MeshPhysicalMaterial({ color: p.chest || p.shoulder, roughness: 0.54 }));
    chest.scale.set(0.90, 0.65, 1.55);
    chest.position.set(0, -0.14, -0.35);
    bodyGroup.add(chest);

    // Head & hooked beak
    const head = new THREE.Group();
    head.position.set(0, 0.30, -1.48);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), headMat);
    skull.scale.set(0.92, 0.88, 1.16);
    head.add(skull);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 8), beakMat);
    beak.rotation.x = -Math.PI * 0.52;
    beak.position.set(0, -0.02, -0.52);
    head.add(beak);

    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), eyeMat);
      eye.position.set(side * 0.25, 0.08, -0.22);
      head.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), new THREE.MeshBasicMaterial({ color: 0x050608 }));
      pupil.position.set(side * 0.285, 0.08, -0.24);
      head.add(pupil);
    });
    bodyGroup.add(head);

    // Optional mini scarf or hat for character flair!
    if (options.accentScarfHex) {
      const scMat = new THREE.MeshPhysicalMaterial({ color: options.accentScarfHex, roughness: 0.55 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 8, 16), scMat);
      ring.position.set(0, 0.16, -1.16);
      ring.rotation.x = Math.PI * 0.35;
      bodyGroup.add(ring);
    }

    // Fanned tail
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.04, 1.24);
    for (let i = -3; i <= 3; i++) {
      const tf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 1.55 - Math.abs(i) * 0.10), tailMat);
      tf.position.set(i * 0.09, 0, 0.72);
      tf.rotation.y = i * 0.11;
      tailGroup.add(tf);
    }
    bodyGroup.add(tailGroup);

    // Articulated 2-segment wings with fanned primary tips
    const wings = [];
    [-1, 1].forEach((side) => {
      const sh = new THREE.Group();
      sh.position.set(side * 0.48, 0.14, -0.30);

      const inner = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.11, 1.18), wingMat);
      inner.position.set(side * 0.88, 0, 0.14);
      sh.add(inner);

      const outer = new THREE.Group();
      outer.position.set(side * 1.72, 0, 0.12);
      const outerMesh = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.075, 0.86), tipMat);
      outerMesh.position.set(side * 0.71, 0, 0.14);
      outer.add(outerMesh);

      for (let f = 0; f < 5; f++) {
        const pf = new THREE.Mesh(new THREE.BoxGeometry(0.95 - f * 0.10, 0.032, 0.17), tipMat);
        pf.position.set(side * (1.42 + (4 - f) * 0.10), 0.02, -0.14 + f * 0.19);
        pf.rotation.y = side * (-0.18 + f * 0.13);
        outer.add(pf);
      }

      sh.add(outer);
      bodyGroup.add(sh);
      wings.push({ sh, outer, side });
    });

    root.scale.setScalar(scale);
    scene.add(root);

    function updateFlap(elapsed, phaseOffset = 0, flapSpeed = 5.4, boostAmt = 0) {
      const t = elapsed * flapSpeed + phaseOffset;
      const s = Math.sin(t);
      const outerS = Math.sin(t - 0.65);
      const amp = lerp(0.46, 0.24, boostAmt);
      for (let i = 0; i < wings.length; i++) {
        const w = wings[i];
        w.sh.rotation.z = w.side * (s * amp + 0.08);
        w.sh.rotation.y = -w.side * (boostAmt * 0.35);
        w.outer.rotation.z = w.side * (outerS * amp * 0.85 + 0.1);
      }
      bodyGroup.position.y = -s * 0.16;
      tailGroup.rotation.x = s * 0.08;
    }

    function dispose() {
      scene.remove(root);
    }

    return { root, bodyGroup, head, wings, updateFlap, dispose };
  }

  G.buildWardrobeRig = buildWardrobeRig;
  G.createNpcBird = createNpcBird;
})(window.GaleGame = window.GaleGame || {});
