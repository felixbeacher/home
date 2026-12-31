// Timberline Drive - Real CC0 3D Forest Trees, Basecamp Structures & Motocross Race Props
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

const T = (window.Timberline = window.Timberline || {});
const M = T.Math;

function extractSingleMesh(gltf) {
  let found = null;
  gltf.scene.traverse((o) => {
    if (o.isMesh && !found) found = o;
  });
  return found;
}

// Enhance granite cliff rocks with natural upward-facing mossy cap shading (instancing-safe!)
function enhanceRockMaterial(mat) {
  mat.roughness = 0.90;
  mat.metalness = 0.04;
  mat.customProgramCacheKey = () => 'timberline-real-rock-moss-v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRealRockN;`)
      .replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        mat3 rrm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          rrm = mat3(modelMatrix) * mat3(instanceMatrix);
        #endif
        vRealRockN = normalize(rrm * objectNormal);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRealRockN;`)
      .replace('#include <map_fragment>', `
        #include <map_fragment>
        float mossW = smoothstep(0.55, 0.88, vRealRockN.y);
        float lum = dot(diffuseColor.rgb, vec3(0.333));
        vec3 mossCol = vec3(0.055, 0.145, 0.032) * (0.65 + 2.0 * lum);
        diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, mossW * 0.72);
      `);
  };
  return mat;
}

// Add gentle cloth ripple to real 3D checkered racing flags!
function enhanceFlagMaterial(mat, windUniforms) {
  mat.side = THREE.DoubleSide;
  mat.roughness = 0.72;
  mat.customProgramCacheKey = () => 'timberline-real-flag-wind-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float cloth = clamp((position.x - 0.18) * 0.42, 0.0, 1.0);
        transformed.z += sin(uTime * 5.2 - position.x * 2.4 + position.y * 0.8) * 0.14 * cloth;
      `);
  };
  return mat;
}

// Enhance real 3D CC0 tree materials with gentle wind sway + seasonal biome leaf color grading!
// kind: 'conifer' | 'maple' | 'birch'
function enhanceTreeMaterial(origMat, kind, treeH, windUniforms, biomeUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    map: origMat.map || null,
    normalMap: origMat.normalMap || null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: origMat.roughnessMap || null,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const kindId = kind === 'maple' ? 1 : (kind === 'birch' ? 2 : 0);
  mat.customProgramCacheKey = () => 'timberline-real-tree-' + kind + '-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uAutumnMix = biomeUniforms.uAutumnMix;
    shader.uniforms.uMistyMix = biomeUniforms.uMistyMix;
    shader.uniforms.uNightMix = biomeUniforms.uNightMix;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec4 tOrig = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          tOrig = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        float hFrac = clamp(position.y / ${treeH.toFixed(2)}, 0.0, 1.2);
        float sway = hFrac * hFrac;
        float ph = tOrig.x * 0.17 + tOrig.z * 0.21 + position.y * 0.22;
        transformed.x += sin(uTime * 1.45 + ph) * 0.22 * sway;
        transformed.z += cos(uTime * 1.18 + ph * 1.15) * 0.16 * sway;
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `
        #include <common>
        uniform float uAutumnMix;
        uniform float uMistyMix;
        uniform float uNightMix;
      `)
      .replace('#include <map_fragment>', `
        #include <map_fragment>
        vec3 c0 = diffuseColor.rgb;
        ${kindId === 1 ? `
          // Japanese Maple: preserve dark bark, shift crimson leaf pixels to lush forest green in non-autumn biomes!
          float redLeaf = smoothstep(0.06, 0.22, c0.r - max(c0.g, c0.b));
          float luma = dot(c0, vec3(0.30, 0.59, 0.11));
          vec3 summerMaple = vec3(0.11, 0.34, 0.05) * (0.65 + 2.4 * luma);
          vec3 autumnMaple = mix(c0 * vec3(1.12, 1.02, 0.92), vec3(0.88, 0.34, 0.03) * (0.7 + 1.8 * luma), 0.22);
          c0 = mix(c0, mix(summerMaple, autumnMaple, uAutumnMix), redLeaf);
        ` : (kindId === 2 ? `
          // Silver Birch / Aspen: preserve pure white bark (r~g~b), shift yellow foliage to bright birch green in non-autumn!
          float goldLeaf = smoothstep(0.05, 0.20, min(c0.r, c0.g) - c0.b);
          float lumaB = dot(c0, vec3(0.30, 0.59, 0.11));
          vec3 summerBirch = vec3(0.18, 0.44, 0.07) * (0.65 + 1.9 * lumaB);
          vec3 autumnBirch = c0 * vec3(1.08, 0.98, 0.72);
          c0 = mix(c0, mix(summerBirch, autumnBirch, uAutumnMix), goldLeaf);
        ` : `
          // Evergreen Conifers (Fir, Hemlock, Evergreen): deep natural Pacific NW needles
          c0 *= mix(vec3(1.0, 1.02, 0.96), vec3(0.92, 0.94, 0.84), uAutumnMix * 0.5);
        `)}
        c0 = mix(c0, c0 * vec3(0.84, 1.04, 1.02), uMistyMix * 0.55);
        c0 = mix(c0, c0 * vec3(0.70, 0.82, 1.02), uNightMix * 0.60);
        diffuseColor.rgb = c0;
      `);
  };
  return mat;
}

export class RealWorldModels {
  constructor(scene, world, windUniforms, callbacks) {
    this.scene = scene;
    this.world = world;
    this.windUniforms = windUniforms;
    this.cb = callbacks || {};
    this.loader = new GLTFLoader();
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.biomeUniforms = {
      uAutumnMix: { value: 0.0 },
      uMistyMix: { value: 0.0 },
      uNightMix: { value: 0.0 }
    };

    // Spatially chunked real 3D tree tiles for 60 FPS frustum + fog culling!
    this.treeTiles = [];
    this.crateMeshes = [];
    this.loadedCount = 0;

    this._loadAll();
  }

  _loadGLB(path) {
    return new Promise((resolve, reject) => {
      this.loader.load(path, resolve, undefined, reject);
    });
  }

  async _loadAll() {
    const base = 'assets/models/props/';
    const loadSafe = async (key) => {
      try {
        const g = await this._loadGLB(base + key + '.glb');
        this.loadedCount++;
        return [key, g];
      } catch (e) {
        console.warn('Real prop GLB load failed:', key, e);
        return [key, null];
      }
    };

    // Load Basecamp + World/Race Props first for fast hero appearance, then 5 Real 3D Tree Species!
    const propKeys = [
      'ranger_cabin', 'campfire', 'picnic_table', 'camp_tent', 'jerry_can',
      'wood_crate', 'fallen_log', 'tree_stump', 'rock_cliff', 'rock_mossy',
      'race_flag', 'hay_bale', 'traffic_cone'
    ];
    const treeKeys = ['tree_fir', 'tree_hemlock', 'tree_evergreen', 'tree_maple', 'tree_birch'];

    const propResults = Object.fromEntries(await Promise.all(propKeys.map(loadSafe)));
    this._placeBasecampHeroProps(propResults);
    this._placeWorldAndRaceProps(propResults);

    const treeResults = Object.fromEntries(await Promise.all(treeKeys.map(loadSafe)));
    const builtTrees = this._buildRealForestTrees(treeResults);
    if (builtTrees && this.cb.onTreesReady) {
      this.cb.onTreesReady(this.treeTiles.length);
    }
    if (this.cb.onAllPropsReady) {
      this.cb.onAllPropsReady(this.loadedCount);
    }
  }

  _placeHeroClone(gltf, x, z, yaw, scale, yOff, onMat) {
    if (!gltf) return null;
    const obj = gltf.scene.clone(true);
    const y = this.world.getRawTerrainHeight(x, z) + (yOff || 0);
    obj.position.set(x, y, z);
    obj.rotation.y = yaw || 0;
    if (scale) obj.scale.setScalar(scale);
    obj.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (onMat && o.material) onMat(o);
      }
    });
    this.group.add(obj);
    return obj;
  }

  _placeBasecampHeroProps(res) {
    const w = this.world;

    // 1. Real Notched-Log Ranger Cabin at Basecamp (-26, 4), porch facing +X toward Garage bike!
    this._placeHeroClone(res.ranger_cabin, -26, 4, 0, 1.0, -0.22);

    // Warm interior cabin glow light (visible through porch at dusk & Midnight Woods!)
    const cabY = w.getRawTerrainHeight(-26, 4);
    const cabLight = new THREE.PointLight(0xffb454, 10, 26, 1.5);
    cabLight.position.set(-19.8, cabY + 3.0, 4.0);
    this.group.add(cabLight);

    // 2. Real Burning Stone-Ring Campfire at Basecamp!
    const fx = w.campfirePos[0], fz = w.campfirePos[2];
    this._placeHeroClone(res.campfire, fx, fz, 0.4, 1.05, -0.06, (mesh) => {
      const m = mesh.material.clone();
      m.emissive = new THREE.Color(0xff5a12);
      m.emissiveIntensity = 0.28;
      mesh.material = m;
    });

    // 3. Real Wooden Picnic Tables & Dome Camping Tents around Basecamp Paddock!
    this._placeHeroClone(res.picnic_table, -14.8, 8.8, 0.24, 1.0, -0.05);
    this._placeHeroClone(res.picnic_table, 14.8, -3.2, -0.62, 1.0, -0.05);
    this._placeHeroClone(res.camp_tent, 18.2, 8.5, -2.35, 1.05, -0.06);
    this._placeHeroClone(res.camp_tent, -19.2, -10.8, 0.68, 1.0, -0.06);

    // 4. Real Red Fuel Jerry Cans by Cabin Porch & Start Paddock!
    this._placeHeroClone(res.jerry_can, -19.8, 1.5, 0.4, 1.0, -0.02);
    this._placeHeroClone(res.jerry_can, -19.3, 0.9, -0.8, 0.96, -0.02);
    this._placeHeroClone(res.jerry_can, -11.4, 13.8, 0.2, 1.0, -0.02);
  }

  _placeWorldAndRaceProps(res) {
    const w = this.world;
    const dummy = new THREE.Object3D();
    const rng = M.createRNG(8844);

    // A. REAL 3D SLATTED WOODEN CRATES (1-to-1 replacement for all 43 smashable crates!)
    const crateSrc = res.wood_crate && extractSingleMesh(res.wood_crate);
    if (crateSrc) {
      const cGeo = crateSrc.geometry;
      const cMat = crateSrc.material;
      this.crateMeshes = w.crates.map((cr, idx) => {
        const m = new THREE.Mesh(cGeo, cMat);
        m.position.set(cr.x, cr.y, cr.z);
        m.rotation.y = (idx * 0.73) % M.TWO_PI;
        m.scale.setScalar(0.86);
        m.castShadow = true;
        m.receiveShadow = true;
        this.group.add(m);
        return m;
      });
      if (this.cb.onCratesReady) {
        this.cb.onCratesReady(this.crateMeshes);
      }
    }

    // B. REAL 3D BARK-TEXTURED FALLEN LOGS (1-to-1 replacement for all 38 world.logs!)
    const logSrc = res.fallen_log && extractSingleMesh(res.fallen_log);
    if (logSrc && w.logs && w.logs.length > 0) {
      const inst = new THREE.InstancedMesh(logSrc.geometry, logSrc.material, w.logs.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      for (let i = 0; i < w.logs.length; i++) {
        const lg = w.logs[i];
        dummy.position.set(lg.x, lg.y, lg.z);
        dummy.rotation.set(0, lg.yaw, 0);
        // Normalized fallen_log is 0.45m wide x 0.41m tall x 1.00m long along Z
        const diamScale = (lg.r * 2.05) / 0.43;
        dummy.scale.set(diamScale, diamScale, lg.len);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
    }

    // C. REAL 3D SCULPTED GRANITE CRAGS & MOSSY BOULDERS (replaces all 212 icosahedrons!)
    const cliffSrc = res.rock_cliff && extractSingleMesh(res.rock_cliff);
    const mossySrc = res.rock_mossy && extractSingleMesh(res.rock_mossy);
    const boulders = w.boulderList || [];
    if (boulders.length > 0 && (cliffSrc || mossySrc)) {
      const cliffList = [];
      const mossyList = [];
      for (let i = 0; i < boulders.length; i++) {
        if (i % 2 === 0 && cliffSrc) cliffList.push(boulders[i]);
        else if (mossySrc) mossyList.push(boulders[i]);
        else cliffList.push(boulders[i]);
      }
      if (cliffSrc && cliffList.length > 0) {
        const mat = enhanceRockMaterial(cliffSrc.material.clone());
        const inst = new THREE.InstancedMesh(cliffSrc.geometry, mat, cliffList.length);
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        for (let i = 0; i < cliffList.length; i++) {
          const b = cliffList[i];
          dummy.position.set(b.x, b.y + b.ry * 0.28, b.z);
          dummy.rotation.set(b.rxRot * 0.4, b.yaw, b.rzRot * 0.4);
          dummy.scale.set(b.rx * 0.92, b.ry * 0.96, b.rz * 0.92);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        this.group.add(inst);
      }
      if (mossySrc && mossyList.length > 0) {
        const mat = enhanceRockMaterial(mossySrc.material.clone());
        const inst = new THREE.InstancedMesh(mossySrc.geometry, mat, mossyList.length);
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        for (let i = 0; i < mossyList.length; i++) {
          const b = mossyList[i];
          dummy.position.set(b.x, b.y + b.ry * 0.12, b.z);
          dummy.rotation.set(b.rxRot * 0.5, b.yaw, b.rzRot * 0.5);
          dummy.scale.set(b.rx * 0.98, b.ry * 0.85, b.rz * 0.98);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        this.group.add(inst);
      }
    }

    // D. REAL 3D FLARED-ROOT CUT TREE STUMPS (~80 natural clearings & roadside accents!)
    const stumpSrc = res.tree_stump && extractSingleMesh(res.tree_stump);
    if (stumpSrc) {
      const spots = [];
      let tries = 0;
      while (spots.length < 80 && tries < 600) {
        tries++;
        const sx = (rng() * 2 - 1) * (T.WORLD_HALF - 40);
        const sz = (rng() * 2 - 1) * (T.WORLD_HALF - 40);
        if (Math.hypot(sx, sz - 4) < 22) continue;
        const road = w.queryRoad(sx, sz);
        if (road.dist < road.halfW + 3.2 || road.dist > road.halfW + 28) continue;
        const sy = w.getRawTerrainHeight(sx, sz);
        if (sy < T.WATER_Y + 0.55) continue;
        spots.push({ x: sx, y: sy - 0.10, z: sz, yaw: rng() * M.TWO_PI, sc: 0.72 + rng() * 0.65 });
      }
      if (spots.length > 0) {
        const inst = new THREE.InstancedMesh(stumpSrc.geometry, stumpSrc.material, spots.length);
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        for (let i = 0; i < spots.length; i++) {
          const s = spots[i];
          dummy.position.set(s.x, s.y, s.z);
          dummy.rotation.set(0, s.yaw, 0);
          dummy.scale.setScalar(s.sc);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        this.group.add(inst);
      }
    }

    // E. REAL 3D WAVING CHECKERED RACING FLAGS (Start/Finish Gantry + Key Race Turns!)
    const flagSrc = res.race_flag && extractSingleMesh(res.race_flag);
    if (flagSrc) {
      const flagSpots = [];
      // 4 Hero Flags flanking the Start/Finish Gantry!
      for (const [fx, fz, fyaw] of [
        [-12.2, 20.4, 0.25], [12.2, 20.4, Math.PI - 0.25],
        [-12.2, 24.0, 0.15], [12.2, 24.0, Math.PI - 0.15]
      ]) {
        flagSpots.push({ x: fx, y: w.getRawTerrainHeight(fx, fz) - 0.12, z: fz, yaw: fyaw, sc: 1.15 });
      }
      // Race flags every ~24 waypoints along the Grand Circuit!
      const mpts = w.mainRoadPoints || [];
      for (let i = 14; i < mpts.length; i += 22) {
        const p = mpts[i], pn = mpts[(i + 1) % mpts.length];
        const dx = pn[0] - p[0], dz = pn[1] - p[1];
        const l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l, nz = dx / l;
        const yaw = Math.atan2(dx, dz);
        for (const sgn of [-1, 1]) {
          const fx = p[0] + nx * sgn * 11.4;
          const fz = p[1] + nz * sgn * 11.4;
          const fy = w.getRawTerrainHeight(fx, fz);
          if (fy < T.WATER_Y + 0.6 || Math.hypot(fx, fz - 12) < 28) continue;
          flagSpots.push({ x: fx, y: fy - 0.12, z: fz, yaw: yaw + (sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5), sc: 0.95 });
        }
      }
      const fMat = enhanceFlagMaterial(flagSrc.material.clone(), this.windUniforms);
      const inst = new THREE.InstancedMesh(flagSrc.geometry, fMat, flagSpots.length);
      inst.castShadow = false;
      inst.frustumCulled = false;
      for (let i = 0; i < flagSpots.length; i++) {
        const f = flagSpots[i];
        dummy.position.set(f.x, f.y, f.z);
        dummy.rotation.set(0, f.yaw, 0);
        dummy.scale.setScalar(f.sc);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
    }

    // F. REAL 3D TIED MOTOCROSS HAY BALES (Lining Sharp Forest Hairpins & Start Paddock!)
    const baleSrc = res.hay_bale && extractSingleMesh(res.hay_bale);
    if (baleSrc) {
      const baleSpots = [];
      // Paddock safety bales flanking Start/Finish line
      for (const [bx, bz, byaw] of [
        [-11.8, 16.5, 0.0], [-11.8, 18.6, 0.05],
        [11.8, 16.5, 0.0],  [11.8, 18.6, -0.05]
      ]) {
        baleSpots.push({ x: bx, y: w.getRawTerrainHeight(bx, bz) - 0.06, z: bz, yaw: byaw });
      }
      // Automatically place hay bales on the OUTSIDE of tight racing bends!
      const addCurveBales = (pts, offDist) => {
        if (!pts || pts.length < 6) return;
        for (let i = 4; i < pts.length; i += 4) {
          const pp = pts[(i - 2 + pts.length) % pts.length];
          const p  = pts[i];
          const pn = pts[(i + 2) % pts.length];
          const v1x = p[0] - pp[0], v1z = p[1] - pp[1];
          const v2x = pn[0] - p[0], v2z = pn[1] - p[1];
          const l1 = Math.hypot(v1x, v1z) || 1, l2 = Math.hypot(v2x, v2z) || 1;
          const cross = (v1x * v2z - v1z * v2x) / (l1 * l2);
          if (Math.abs(cross) < 0.14) continue; // only sharp turns!
          const sgn = cross > 0 ? 1 : -1;
          const nx = -v2z / l2, nz = v2x / l2;
          const bx = p[0] + nx * sgn * offDist;
          const bz = p[1] + nz * sgn * offDist;
          const by = w.getRawTerrainHeight(bx, bz);
          if (by < T.WATER_Y + 0.5 || Math.hypot(bx, bz - 6) < 24) continue;
          const yaw = Math.atan2(v2x, v2z);
          baleSpots.push({ x: bx, y: by - 0.06, z: bz, yaw });
          if (baleSpots.length >= 76) return;
        }
      };
      addCurveBales(w.mainRoadPoints, 10.6);
      addCurveBales(w.dirtTrailPoints, 9.2);

      if (baleSpots.length > 0) {
        const inst = new THREE.InstancedMesh(baleSrc.geometry, baleSrc.material, baleSpots.length);
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        for (let i = 0; i < baleSpots.length; i++) {
          const b = baleSpots[i];
          dummy.position.set(b.x, b.y, b.z);
          dummy.rotation.set(0, b.yaw, 0);
          dummy.scale.setScalar(1.0);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        this.group.add(inst);
      }
    }

    // G. REAL 3D ORANGE TRAFFIC CONES (Start Grid & Basecamp Paddock Markers!)
    const coneSrc = res.traffic_cone && extractSingleMesh(res.traffic_cone);
    if (coneSrc) {
      const coneSpots = [];
      for (let z = -4; z <= 14; z += 4.5) {
        for (const sx of [-9.4, 9.4]) {
          coneSpots.push({ x: sx, y: w.getRawTerrainHeight(sx, z) - 0.02, z });
        }
      }
      const inst = new THREE.InstancedMesh(coneSrc.geometry, coneSrc.material, coneSpots.length);
      inst.castShadow = false;
      inst.frustumCulled = false;
      for (let i = 0; i < coneSpots.length; i++) {
        const c = coneSpots[i];
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.95);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
    }
  }

  // =========================================================================
  // SPATIALLY-CHUNKED 60 FPS REAL 3D SCULPTED CC0 FOREST TREES (5 Species!)
  // =========================================================================
  _buildRealForestTrees(treeResults) {
    const speciesConfig = {
      fir:       { gltf: treeResults.tree_fir,       kind: 'conifer', baseH: 14.5 },
      evergreen: { gltf: treeResults.tree_evergreen, kind: 'conifer', baseH: 15.5 },
      hemlock:   { gltf: treeResults.tree_hemlock,   kind: 'conifer', baseH: 21.5 },
      maple:     { gltf: treeResults.tree_maple,     kind: 'maple',   baseH: 11.0 },
      birch:     { gltf: treeResults.tree_birch,     kind: 'birch',   baseH: 12.5 }
    };

    const speciesReady = {};
    for (const [key, cfg] of Object.entries(speciesConfig)) {
      const m = cfg.gltf && extractSingleMesh(cfg.gltf);
      if (!m) continue;
      const mat = enhanceTreeMaterial(m.material, cfg.kind, cfg.baseH, this.windUniforms, this.biomeUniforms);
      speciesReady[key] = { geo: m.geometry, mat, baseH: cfg.baseH };
    }
    if (Object.keys(speciesReady).length === 0) return false;

    // Partition all ~2,200 forest trees into a 10x10 spatial tile grid (~128m cells) for ultra-fast frustum & shadow culling!
    const gridN = 10;
    const span = (T.WORLD_HALF + 30) * 2;
    const minCoord = -(T.WORLD_HALF + 30);
    const cellSize = span / gridN;

    const buckets = {};
    const list = this.world.treeInstances || [];
    for (let i = 0; i < list.length; i++) {
      const tr = list[i];
      let spKey = 'fir';
      if (tr.type === 'pine') spKey = (i % 2 === 0) ? 'fir' : 'evergreen';
      else if (tr.type === 'redwood') spKey = 'hemlock';
      else if (tr.type === 'maple') spKey = 'maple';
      else if (tr.type === 'birch') spKey = 'birch';
      if (!speciesReady[spKey]) spKey = Object.keys(speciesReady)[0];

      const gx = M.clamp(Math.floor((tr.x - minCoord) / cellSize), 0, gridN - 1);
      const gz = M.clamp(Math.floor((tr.z - minCoord) / cellSize), 0, gridN - 1);
      const bKey = spKey + '|' + gx + '|' + gz;
      if (!buckets[bKey]) buckets[bKey] = { spKey, items: [] };
      buckets[bKey].items.push(tr);
    }

    const dummy = new THREE.Object3D();
    for (const bucket of Object.values(buckets)) {
      const sp = speciesReady[bucket.spKey];
      const items = bucket.items;
      const inst = new THREE.InstancedMesh(sp.geo, sp.mat, items.length);
      inst.castShadow = false; // enabled dynamically only for nearby tiles (<135m)!
      inst.receiveShadow = true;
      inst.frustumCulled = true;

      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
      for (let i = 0; i < items.length; i++) {
        const t = items[i];
        const wVar = 0.88 + ((t.tint * 3.7) % 1) * 0.28;
        dummy.position.set(t.x, t.y - 0.22, t.z);
        dummy.rotation.set(0, t.yaw, 0);
        dummy.scale.set(t.scale * wVar, t.scale, t.scale * wVar);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);

        const pad = 7.0 * t.scale;
        if (t.x - pad < minX) minX = t.x - pad;
        if (t.x + pad > maxX) maxX = t.x + pad;
        if (t.y - 1.0 < minY) minY = t.y - 1.0;
        if (t.y + sp.baseH * t.scale + 2.0 > maxY) maxY = t.y + sp.baseH * t.scale + 2.0;
        if (t.z - pad < minZ) minZ = t.z - pad;
        if (t.z + pad > maxZ) maxZ = t.z + pad;
      }
      inst.instanceMatrix.needsUpdate = true;

      // Exact bounding sphere so Three.js native frustum culling skips off-screen tree tiles in O(1)!
      const cx = 0.5 * (minX + maxX);
      const cy = 0.5 * (minY + maxY);
      const cz = 0.5 * (minZ + maxZ);
      const rad = Math.hypot(maxX - cx, maxY - cy, maxZ - cz);
      inst.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), rad);
      inst.boundingBox = new THREE.Box3(new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX, maxY, maxZ));

      this.group.add(inst);
      this.treeTiles.push({ mesh: inst, cx, cz, rad });
    }
    return this.treeTiles.length > 0;
  }

  applyBiome(biome) {
    this.biomeUniforms.uAutumnMix.value = biome.autumnMix || 0.0;
    this.biomeUniforms.uMistyMix.value = biome.id === 'misty' ? 1.0 : 0.0;
    this.biomeUniforms.uNightMix.value = biome.nightMix || 0.0;
  }

  // Per-frame fast distance + focused shadow-ring culling for silky 60 FPS across 2,200 real 3D trees!
  updateVisibility(camPos) {
    const cx = camPos[0], cz = camPos[2];
    for (let i = 0; i < this.treeTiles.length; i++) {
      const tile = this.treeTiles[i];
      const dist = Math.hypot(tile.cx - cx, tile.cz - cz) - tile.rad;
      const vis = dist < 255;
      tile.mesh.visible = vis;
      // Only cast shadows for tiles overlapping the 36m directional shadow frustum around the bike!
      tile.mesh.castShadow = vis && dist < 52;
    }
  }
}
