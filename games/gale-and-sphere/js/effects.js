(function (G) {
  const { lerp, smoothstep } = G;

  class EffectsManager {
  constructor(scene) {
    this.scene = scene;
    this.zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    this._dummy = new THREE.Object3D();

    // 1. Pooled Sparkling Droplets
    this.MAX_DROPLETS = 750;
    const dropletGeo = new THREE.OctahedronGeometry(0.45, 0);
    const dropletMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.dropletInst = new THREE.InstancedMesh(dropletGeo, dropletMat, this.MAX_DROPLETS);
    this.dropletInst.frustumCulled = false;
    scene.add(this.dropletInst);

    this.droplets = Array.from({ length: this.MAX_DROPLETS }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 1,
      size: 1,
      rot: new THREE.Euler(),
      color: new THREE.Color(0xffffff)
    }));
    this.dropletCursor = 0;

    // 2. Pooled Tumbling Crystal Shards
    this.MAX_SHARDS = 260;
    const shardGeo = new THREE.TetrahedronGeometry(1.1, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x8beeff,
      emissiveIntensity: 0.85,
      roughness: 0.1,
      metalness: 0.35,
      flatShading: true
    });
    this.shardInst = new THREE.InstancedMesh(shardGeo, shardMat, this.MAX_SHARDS);
    this.shardInst.frustumCulled = false;
    scene.add(this.shardInst);

    this.shards = Array.from({ length: this.MAX_SHARDS }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      rotVel: new THREE.Vector3(),
      life: 0,
      maxLife: 1.4,
      size: 1
    }));
    this.shardCursor = 0;

    for (let i = 0; i < this.MAX_DROPLETS; i++) {
      this.dropletInst.setMatrixAt(i, this.zeroMatrix);
      this.dropletInst.setColorAt(i, new THREE.Color(0xffffff));
    }
    for (let i = 0; i < this.MAX_SHARDS; i++) {
      this.shardInst.setMatrixAt(i, this.zeroMatrix);
      this.shardInst.setColorAt(i, new THREE.Color(0xd8f8ff));
    }

    // 3. Pooled Expanding Shockwave / Wind Gust / Sonic Boom Rings
    this.MAX_RINGS = 46;
    const ringGeo = new THREE.RingGeometry(0.68, 1.0, 44);
    this.shockRings = [];
    for (let i = 0; i < this.MAX_RINGS; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(0xfff1c4) },
          uAlpha: { value: 0 }
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uAlpha;
          varying vec2 vUv;
          void main() {
            float r = length(vUv - vec2(0.5)) * 2.0;
            float ring = smoothstep(0.69, 0.88, r) * (1.0 - smoothstep(0.90, 1.0, r));
            gl_FragColor = vec4(uColor, ring * uAlpha);
          }
        `
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.shockRings.push({
        mesh,
        mat,
        active: false,
        age: 0,
        duration: 0.5,
        startRadius: 2,
        endRadius: 12,
        maxOpacity: 0.85,
        faceCamera: true
      });
    }
    this.shockCursor = 0;

    // 4. Pooled Chromatic Echo / Harmonic Resonance Light Arcs
    this.MAX_ARCS = 14;
    this.ARC_PTS = 18;
    this.lightArcs = [];
    for (let i = 0; i < this.MAX_ARCS; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.ARC_PTS * 3), 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this.lightArcs.push({ line, geo, mat, active: false, age: 0, duration: 0.9 });
    }
    this.arcCursor = 0;

    // 5. Pooled Sculpted Tumbling Feathers (for earned metamorphosis & gust bursts)
    this.MAX_FEATHERS = 160;
    const fGeo = new THREE.PlaneGeometry(0.46, 1.65, 2, 6);
    const fp = fGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i);
      const y = fp.getY(i);
      const t = (y + 0.825) / 1.65; // 0 = quill base, 1 = feather tip
      const widthEnv = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const archZ = Math.sin(t * Math.PI) * 0.16 + Math.abs(x) * 0.18;
      fp.setXYZ(i, x * widthEnv, y, archZ);
    }
    fGeo.computeVertexNormals();
    const fMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe4a8,
      emissiveIntensity: 0.65,
      roughness: 0.32,
      metalness: 0.14,
      side: THREE.DoubleSide
    });
    this.featherInst = new THREE.InstancedMesh(fGeo, fMat, this.MAX_FEATHERS);
    this.featherInst.frustumCulled = false;
    scene.add(this.featherInst);

    this.feathers = Array.from({ length: this.MAX_FEATHERS }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      rotVel: new THREE.Vector3(),
      life: 0,
      maxLife: 2.2,
      size: 1,
      swayPhase: 0,
      color: new THREE.Color(0xfff4d4)
    }));
    this.featherCursor = 0;
    for (let i = 0; i < this.MAX_FEATHERS; i++) {
      this.featherInst.setMatrixAt(i, this.zeroMatrix);
      this.featherInst.setColorAt(i, new THREE.Color(0xfff4d4));
    }
  }

  clearAll() {
    for (let i = 0; i < this.MAX_DROPLETS; i++) {
      this.droplets[i].active = false;
      this.dropletInst.setMatrixAt(i, this.zeroMatrix);
    }
    this.dropletInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.MAX_SHARDS; i++) {
      this.shards[i].active = false;
      this.shardInst.setMatrixAt(i, this.zeroMatrix);
    }
    this.shardInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.MAX_RINGS; i++) {
      this.shockRings[i].active = false;
      this.shockRings[i].mesh.visible = false;
    }

    for (let i = 0; i < this.MAX_ARCS; i++) {
      this.lightArcs[i].active = false;
      this.lightArcs[i].line.visible = false;
    }

    for (let i = 0; i < this.MAX_FEATHERS; i++) {
      this.feathers[i].active = false;
      this.featherInst.setMatrixAt(i, this.zeroMatrix);
    }
    this.featherInst.instanceMatrix.needsUpdate = true;
  }

  emitFeatherBurst(origin, count, colorA, colorB, sizeScale = 1, forwardVel = null) {
    for (let i = 0; i < count; i++) {
      const idx = this.featherCursor;
      const f = this.feathers[idx];
      this.featherCursor = (this.featherCursor + 1) % this.MAX_FEATHERS;
      f.active = true;

      const u = Math.random() * 2 - 1;
      const phi = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const spreadR = (1.5 + Math.random() * 3.8) * sizeScale;
      f.pos.set(
        origin.x + s * Math.cos(phi) * spreadR,
        origin.y + u * spreadR * 0.65,
        origin.z + s * Math.sin(phi) * spreadR
      );

      const spd = (14 + Math.random() * 28) * Math.sqrt(sizeScale);
      f.vel.set(s * Math.cos(phi) * spd, u * spd * 0.65 + 6.5, s * Math.sin(phi) * spd);
      if (forwardVel) f.vel.addScaledVector(forwardVel, 0.32);

      f.rot.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      f.rotVel.set((Math.random() - 0.5) * 4.2, (Math.random() - 0.5) * 3.6, (Math.random() - 0.5) * 4.8);
      f.maxLife = 1.65 + Math.random() * 1.25;
      f.life = f.maxLife;
      f.size = (0.78 + Math.random() * 0.85) * Math.sqrt(sizeScale);
      f.swayPhase = Math.random() * Math.PI * 2;
      f.color.copy(colorA).lerp(colorB, Math.random());
      this.featherInst.setColorAt(idx, f.color);
    }
    if (this.featherInst.instanceColor) this.featherInst.instanceColor.needsUpdate = true;
  }

  spawnLightArc(fromPos, toPos, color, duration = 1.05) {
    const a = this.lightArcs[this.arcCursor];
    this.arcCursor = (this.arcCursor + 1) % this.MAX_ARCS;
    a.active = true;
    a.age = 0;
    a.duration = duration;
    a.mat.color.copy(color);
    a.mat.opacity = 0.9;
    a.line.visible = true;

    const mid = fromPos.clone().lerp(toPos, 0.5);
    const span = fromPos.distanceTo(toPos);
    mid.y += Math.min(22, span * 0.2);

    const arr = a.geo.attributes.position.array;
    for (let i = 0; i < this.ARC_PTS; i++) {
      const t = i / (this.ARC_PTS - 1);
      const omt = 1 - t;
      arr[i * 3] = omt * omt * fromPos.x + 2 * omt * t * mid.x + t * t * toPos.x;
      arr[i * 3 + 1] = omt * omt * fromPos.y + 2 * omt * t * mid.y + t * t * toPos.y;
      arr[i * 3 + 2] = omt * omt * fromPos.z + 2 * omt * t * mid.z + t * t * toPos.z;
    }
    a.geo.attributes.position.needsUpdate = true;
  }

  emitDroplets(origin, count, color, speedMin, speedMax, sizeScale = 1, inheritVel = null) {
    for (let i = 0; i < count; i++) {
      const idx = this.dropletCursor;
      const d = this.droplets[idx];
      this.dropletCursor = (this.dropletCursor + 1) % this.MAX_DROPLETS;
      d.active = true;
      d.pos.copy(origin);

      const u = Math.random() * 2 - 1;
      const phi = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const spd = lerp(speedMin, speedMax, Math.random());
      d.vel.set(s * Math.cos(phi) * spd, u * spd + 3.5, s * Math.sin(phi) * spd);
      if (inheritVel) d.vel.addScaledVector(inheritVel, 0.22);

      d.maxLife = 0.55 + Math.random() * 0.65;
      d.life = d.maxLife;
      d.size = (0.55 + Math.random() * 0.95) * sizeScale;
      d.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      d.color.copy(color).lerp(new THREE.Color(0xffffff), Math.random() * 0.45);
    }
  }

  emitCrystalShards(origin, count, color, radius) {
    for (let i = 0; i < count; i++) {
      const idx = this.shardCursor;
      const sh = this.shards[idx];
      this.shardCursor = (this.shardCursor + 1) % this.MAX_SHARDS;
      sh.active = true;
      const u = Math.random() * 2 - 1;
      const phi = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const dir = new THREE.Vector3(s * Math.cos(phi), u, s * Math.sin(phi));
      sh.pos.copy(origin).addScaledVector(dir, radius * (0.4 + Math.random() * 0.65));
      sh.vel.copy(dir).multiplyScalar(28 + Math.random() * 44);
      sh.vel.y += 6;
      sh.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      sh.rotVel.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      sh.maxLife = 1.15 + Math.random() * 0.75;
      sh.life = sh.maxLife;
      sh.size = 0.8 + Math.random() * 1.4;
      this.shardInst.setColorAt(idx, color.clone().lerp(new THREE.Color(0xffffff), 0.35));
    }
    if (this.shardInst.instanceColor) this.shardInst.instanceColor.needsUpdate = true;
  }

  spawnShockRing(pos, startR, endR, duration, color, opacity = 0.85, orientNormal = null) {
    const r = this.shockRings[this.shockCursor];
    this.shockCursor = (this.shockCursor + 1) % this.MAX_RINGS;
    r.active = true;
    r.age = 0;
    r.duration = duration;
    r.startRadius = startR;
    r.endRadius = endR;
    r.maxOpacity = opacity;
    r.mat.uniforms.uColor.value.copy(color);
    r.mesh.position.copy(pos);
    r.mesh.scale.setScalar(startR);
    r.mesh.visible = true;

    if (orientNormal) {
      r.faceCamera = false;
      r.mesh.lookAt(pos.clone().add(orientNormal));
    } else {
      r.faceCamera = true;
    }
  }

  update(dt, elapsed, camera) {
    let dropletsDirty = false;
    for (let i = 0; i < this.MAX_DROPLETS; i++) {
      const d = this.droplets[i];
      if (!d.active) continue;
      dropletsDirty = true;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        this.dropletInst.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      d.pos.addScaledVector(d.vel, dt);
      d.vel.multiplyScalar(Math.exp(-2.4 * dt));
      d.vel.y += 1.6 * dt;
      d.rot.x += dt * 4.5;
      d.rot.y += dt * 3.8;

      const lifeT = d.life / d.maxLife;
      const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 26 + i * 3.1);
      const s = d.size * smoothstep(0, 0.25, lifeT) * twinkle;

      this._dummy.position.copy(d.pos);
      this._dummy.rotation.copy(d.rot);
      this._dummy.scale.setScalar(s);
      this._dummy.updateMatrix();
      this.dropletInst.setMatrixAt(i, this._dummy.matrix);
      this.dropletInst.setColorAt(i, d.color);
    }
    if (dropletsDirty) {
      this.dropletInst.instanceMatrix.needsUpdate = true;
      if (this.dropletInst.instanceColor) this.dropletInst.instanceColor.needsUpdate = true;
    }

    let shardsDirty = false;
    for (let i = 0; i < this.MAX_SHARDS; i++) {
      const sh = this.shards[i];
      if (!sh.active) continue;
      shardsDirty = true;
      sh.life -= dt;
      if (sh.life <= 0) {
        sh.active = false;
        this.shardInst.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      sh.pos.addScaledVector(sh.vel, dt);
      sh.vel.multiplyScalar(Math.exp(-1.5 * dt));
      sh.vel.y -= 14 * dt;
      sh.rot.x += sh.rotVel.x * dt;
      sh.rot.y += sh.rotVel.y * dt;
      sh.rot.z += sh.rotVel.z * dt;

      const s = sh.size * smoothstep(0, 0.3, sh.life / sh.maxLife);
      this._dummy.position.copy(sh.pos);
      this._dummy.rotation.copy(sh.rot);
      this._dummy.scale.set(s * 0.75, s * 1.45, s * 0.75);
      this._dummy.updateMatrix();
      this.shardInst.setMatrixAt(i, this._dummy.matrix);
    }
    if (shardsDirty) {
      this.shardInst.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < this.MAX_RINGS; i++) {
      const r = this.shockRings[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.duration) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.duration;
      const easeOut = 1 - Math.pow(1 - t, 2.6);
      const radius = lerp(r.startRadius, r.endRadius, easeOut);
      r.mesh.scale.setScalar(radius);
      r.mat.uniforms.uAlpha.value = r.maxOpacity * Math.pow(1 - t, 1.5);
      if (r.faceCamera) {
        r.mesh.lookAt(camera.position);
      }
    }

    for (let i = 0; i < this.MAX_ARCS; i++) {
      const a = this.lightArcs[i];
      if (!a.active) continue;
      a.age += dt;
      if (a.age >= a.duration) {
        a.active = false;
        a.line.visible = false;
        continue;
      }
      a.mat.opacity = 0.88 * Math.pow(1 - a.age / a.duration, 1.6);
    }

    let feathersDirty = false;
    for (let i = 0; i < this.MAX_FEATHERS; i++) {
      const f = this.feathers[i];
      if (!f.active) continue;
      feathersDirty = true;
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        this.featherInst.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      // Realistic buoyant feather flutter: brisk initial gust decelerating into a gently rocking spiral drift
      f.vel.multiplyScalar(Math.exp(-2.3 * dt));
      f.vel.y += (-2.2 + Math.sin(elapsed * 5.2 + f.swayPhase) * 1.4) * dt;
      f.pos.addScaledVector(f.vel, dt);
      f.pos.x += Math.cos(elapsed * 4.1 + f.swayPhase) * 2.4 * dt;
      f.pos.z += Math.sin(elapsed * 3.7 + f.swayPhase) * 2.4 * dt;

      f.rot.x += (f.rotVel.x * 0.45 + Math.sin(elapsed * 6.5 + f.swayPhase) * 1.8) * dt;
      f.rot.y += f.rotVel.y * dt;
      f.rot.z += (f.rotVel.z * 0.45 + Math.cos(elapsed * 5.8 + f.swayPhase) * 1.6) * dt;

      const lifeT = f.life / f.maxLife;
      const s = f.size * smoothstep(0, 0.28, lifeT);
      this._dummy.position.copy(f.pos);
      this._dummy.rotation.copy(f.rot);
      this._dummy.scale.setScalar(s);
      this._dummy.updateMatrix();
      this.featherInst.setMatrixAt(i, this._dummy.matrix);
    }
    if (feathersDirty) {
      this.featherInst.instanceMatrix.needsUpdate = true;
    }
  }
}

  G.EffectsManager = EffectsManager;
})(window.GaleGame = window.GaleGame || {});
