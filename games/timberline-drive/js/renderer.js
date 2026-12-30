// Timberline Drive - Custom WebGL 1 3D Renderer (Shaders, Sky, Lights, Particles & Skidmarks)
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const M = T.Math;

  // =========================================================================
  // SKY SHADER (Fullscreen Atmospheric Gradient, Sun/Moon Halo, Clouds & Stars)
  // =========================================================================
  const SKY_VS = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos;
      gl_Position = vec4(aPos, 0.9999, 1.0);
    }
  `;

  const SKY_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 vUv;
    uniform vec3 uCamRight;
    uniform vec3 uCamUp;
    uniform vec3 uCamForward;
    uniform float uTanHalfFov;
    uniform float uAspect;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyTop;
    uniform vec3 uSkyHorizon;
    uniform float uNightMix;
    uniform float uTime;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float cloudNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    void main() {
      vec3 dir = normalize(
        uCamForward +
        uCamRight * (vUv.x * uAspect * uTanHalfFov) +
        uCamUp * (vUv.y * uTanHalfFov)
      );

      float elev = clamp(dir.y, 0.0, 1.0);
      vec3 col = mix(uSkyHorizon, uSkyTop, pow(elev, 0.58));

      // Warm horizon atmospheric glow near sun
      float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
      col += uSunColor * pow(sunDot, 7.0) * (0.38 - 0.22 * uNightMix);
      // Crisp sun / moon disc
      float disc = smoothstep(0.9965, 0.9988, sunDot);
      col = mix(col, uSunColor * 1.45 + vec3(0.2), disc);

      // Soft stylized drifting forest sky clouds
      if (dir.y > 0.04) {
        vec2 cp = dir.xz / (dir.y + 0.18) * 1.35 + vec2(uTime * 0.012, uTime * 0.005);
        float n = cloudNoise(cp) * 0.65 + cloudNoise(cp * 2.3 + 4.1) * 0.35;
        float cloudMask = smoothstep(0.54, 0.80, n) * smoothstep(0.04, 0.28, dir.y);
        vec3 cloudCol = mix(mix(uSkyHorizon, vec3(1.0), 0.55), vec3(0.16, 0.22, 0.34), uNightMix);
        col = mix(col, cloudCol, cloudMask * (0.55 - 0.30 * uNightMix));
      }

      // Twinkling starfield in Midnight Woods
      if (uNightMix > 0.05 && dir.y > 0.05) {
        vec2 sp = floor((dir.xz / (dir.y + 0.35)) * 115.0);
        float r = hash21(sp);
        if (r > 0.986) {
          float tw = 0.65 + 0.35 * sin(uTime * 3.2 + r * 90.0);
          col += vec3(0.85, 0.92, 1.0) * uNightMix * tw * smoothstep(0.05, 0.25, dir.y) * 0.95;
        }
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // =========================================================================
  // MAIN 3D SCENE SHADER (Lighting, Paint Finishes, Procedural Liveries, Fog)
  // =========================================================================
  const SCENE_VS = `
    precision highp float;
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    attribute vec3 aMaterial;

    uniform mat4 uViewProj;
    uniform mat4 uModel;
    uniform mat3 uNormalMat;
    uniform mediump float uTime;

    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying vec3 vMaterial;

    void main() {
      vec3 pos = aPosition;
      vec4 worldPos = uModel * vec4(pos, 1.0);

      // Wind sway for tree foliage & bushes (flag == 3.0)
      if (aMaterial.z > 2.5) {
        float sway = sin(uTime * 1.85 + worldPos.x * 0.22 + worldPos.z * 0.19) * 0.11;
        float swayZ = cos(uTime * 1.45 + worldPos.z * 0.24) * 0.08;
        worldPos.x += sway;
        worldPos.z += swayZ;
      }

      // Gentle vertical shimmer on water surface (flag == 2.0)
      if (aMaterial.z > 1.5 && aMaterial.z < 2.5) {
        worldPos.y += sin(uTime * 2.4 + worldPos.x * 0.45 + worldPos.z * 0.35) * 0.045;
      }

      vWorldPos = worldPos.xyz;
      vLocalPos = aPosition;
      vNormal = normalize(uNormalMat * aNormal);
      vColor = aColor;
      vMaterial = aMaterial;

      gl_Position = uViewProj * worldPos;
    }
  `;

  const SCENE_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif

    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying vec3 vMaterial;

    uniform vec3 uCamPos;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uAmbientSky;
    uniform vec3 uAmbientGround;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform float uAutumnMix;
    uniform mediump float uTime;

    // Car Paint & Livery uniforms (applied when vMaterial.z == 1.0)
    uniform vec3 uAccentColor;
    uniform float uFinish;     // 0=gloss, 1=matte, 2=pearl, 3=chrome
    uniform float uLivery;     // 0=none, 1=stripes, 2=rally, 3=twotone, 4=camo, 5=flames
    uniform float uCarBaseY;   // Reference height for two-tone split

    // Dynamic Point Lights: [Headlight pool, Neon Underglow, Campfire]
    uniform vec3 uLightPos0;
    uniform vec3 uLightCol0;
    uniform float uLightRad0;

    uniform vec3 uLightPos1;
    uniform vec3 uLightCol1;
    uniform float uLightRad1;

    uniform vec3 uLightPos2;
    uniform vec3 uLightCol2;
    uniform float uLightRad2;

    uniform float uAlpha;

    vec3 applyPointLight(vec3 pPos, vec3 pCol, float pRad, vec3 wPos, vec3 N) {
      if (pRad <= 0.01) return vec3(0.0);
      vec3 d = pPos - wPos;
      float dist = length(d);
      if (dist >= pRad) return vec3(0.0);
      float att = 1.0 - dist / pRad;
      att = att * att;
      float ndl = max(dot(N, d / max(dist, 0.001)), 0.18);
      return pCol * att * ndl;
    }

    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L = normalize(uSunDir);

      vec3 baseCol = vColor;
      float specStrength = vMaterial.x;
      float emissive = vMaterial.y;
      float flag = vMaterial.z;
      float shininess = 28.0;

      // 1. WATER SURFACE ANIMATION (flag == 2.0)
      if (flag > 1.5 && flag < 2.5) {
        float w1 = sin(vWorldPos.x * 0.8 + vWorldPos.z * 0.65 - uTime * 2.6);
        float w2 = cos(vWorldPos.x * 1.15 - vWorldPos.z * 0.9 + uTime * 1.9);
        float ripple = (w1 + w2) * 0.5;
        N = normalize(vec3(ripple * 0.14, 1.0, (w1 - w2) * 0.12));
        baseCol = mix(baseCol, vec3(0.32, 0.72, 0.82), smoothstep(0.35, 0.95, ripple) * 0.45);
        shininess = 72.0;
      }

      // 2. AUTUMN BIOME FOLIAGE SHIFT (flag == 3.0)
      if (flag > 2.5 && uAutumnMix > 0.01) {
        float patch = sin(vWorldPos.x * 0.075) * cos(vWorldPos.z * 0.075) * 0.5 + 0.5;
        float treeId = fract(sin(floor(vWorldPos.x * 0.18) * 12.98 + floor(vWorldPos.z * 0.18) * 78.23) * 43758.5);
        vec3 mapleRed = vec3(0.76, 0.20, 0.11);
        vec3 amberGold = vec3(0.88, 0.52, 0.12);
        vec3 deepPine = vec3(0.18, 0.34, 0.15);
        vec3 autumnCol = treeId < 0.38 ? mapleRed : (treeId < 0.74 ? amberGold : deepPine);
        autumnCol = mix(autumnCol, amberGold, patch * 0.35);
        baseCol = mix(baseCol, autumnCol, uAutumnMix * 0.90);
      }

      // 3. CUSTOMIZABLE CAR BODY LIVERY & FINISH (flag == 1.0)
      if (flag > 0.5 && flag < 1.5) {
        // Procedural crisp liveries in car local space!
        if (uLivery > 0.5 && uLivery < 1.5) {
          // Twin Racing Stripes
          float ax = abs(vLocalPos.x);
          if (ax > 0.07 && ax < 0.33) {
            baseCol = uAccentColor;
          }
        } else if (uLivery > 1.5 && uLivery < 2.5) {
          // Rally Side Slashes + Roof Band
          float diag = vLocalPos.z * 0.55 + (vLocalPos.y - uCarBaseY) * 1.1;
          if (abs(vLocalPos.x) > 0.65 && diag > -0.15 && diag < 0.62) {
            baseCol = uAccentColor;
          }
          if (vLocalPos.y > uCarBaseY + 0.95 && abs(vLocalPos.z) < 0.4) {
            baseCol = uAccentColor;
          }
        } else if (uLivery > 2.5 && uLivery < 3.5) {
          // Two-Tone Lower Cladding
          if (vLocalPos.y < uCarBaseY + 0.36) {
            baseCol = uAccentColor;
          }
        } else if (uLivery > 3.5 && uLivery < 4.5) {
          // Procedural Woodland Camo
          float c1 = sin(vLocalPos.x * 4.2 + sin(vLocalPos.z * 3.1)) * cos(vLocalPos.y * 4.5 + vLocalPos.z * 2.4);
          float c2 = cos(vLocalPos.z * 5.3 - vLocalPos.x * 3.6 + sin(vLocalPos.y * 3.8));
          if (c1 > 0.24) {
            baseCol = mix(uAccentColor, vec3(0.14, 0.20, 0.12), 0.35);
          } else if (c2 > 0.35) {
            baseCol = baseCol * 0.52;
          }
        } else if (uLivery > 4.5) {
          // Blaze Racing Flames licking back from front hood/fenders!
          float wave = sin(vLocalPos.x * 7.5) * 0.36 + sin(vLocalPos.y * 9.0) * 0.22;
          float flameEdge = 0.72 + wave;
          if (vLocalPos.z > flameEdge) {
            float tip = smoothstep(flameEdge, flameEdge + 0.55, vLocalPos.z);
            vec3 flameCol = mix(uAccentColor, vec3(1.0, 0.88, 0.18), tip * 0.65);
            baseCol = flameCol;
          }
        }

        // Paint Finish Optics
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        if (uFinish < 0.5) {
          // Gloss Metallic
          specStrength = 0.92;
          shininess = 56.0;
          baseCol += uAmbientSky * fresnel * 0.24;
        } else if (uFinish < 1.5) {
          // Matte Stealth
          specStrength = 0.12;
          shininess = 10.0;
          baseCol *= 0.94;
        } else if (uFinish < 2.5) {
          // Satin Pearl (iridescent Fresnel shift!)
          specStrength = 0.85;
          shininess = 44.0;
          vec3 pearlShift = mix(uAccentColor, vec3(0.82, 0.95, 1.0), 0.45);
          baseCol = mix(baseCol, pearlShift, fresnel * 0.58);
        } else {
          // Mirror Chrome
          specStrength = 1.45;
          shininess = 96.0;
          vec3 R = reflect(-V, N);
          vec3 envRefl = mix(uAmbientGround * 1.4, uAmbientSky * 1.85 + uSunColor * 0.35, clamp(R.y * 0.5 + 0.5, 0.0, 1.0));
          baseCol = mix(baseCol * 0.45, envRefl, 0.62 + fresnel * 0.28);
        }
      }

      // Hemisphere ambient + Directional Sun + Specular + Rim
      float hemi = N.y * 0.5 + 0.5;
      vec3 ambient = mix(uAmbientGround, uAmbientSky, hemi);

      float ndl = max(dot(N, L), 0.0);
      vec3 diffuse = uSunColor * ndl * 0.88;

      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), shininess) * specStrength;
      vec3 specular = uSunColor * spec * 0.62;

      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.2) * 0.18;
      vec3 rimCol = uAmbientSky * rim;

      // Dynamic point lights (Headlights, Underglow, Campfire)
      vec3 dynLight =
        applyPointLight(uLightPos0, uLightCol0, uLightRad0, vWorldPos, N) +
        applyPointLight(uLightPos1, uLightCol1, uLightRad1, vWorldPos, N) +
        applyPointLight(uLightPos2, uLightCol2, uLightRad2, vWorldPos, N);

      vec3 lit = baseCol * (ambient + diffuse + dynLight) + specular + rimCol + baseCol * emissive;

      // Distance Exponential Atmospheric Fog
      float camDist = length(uCamPos - vWorldPos);
      float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 1.55));
      fogFactor = clamp(fogFactor, 0.0, 0.96);

      vec3 finalCol = mix(lit, uFogColor, fogFactor);
      // Subtle filmic tone curve for vibrant natural colors
      finalCol = finalCol / (finalCol + vec3(0.18)) * 1.16;

      gl_FragColor = vec4(finalCol, uAlpha);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      console.error('Shader compile error:', log);
      throw new Error('Shader compile error: ' + log);
    }
    return sh;
  }

  function linkProgram(gl, vsSrc, fsSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(p);
      console.error('Program link error:', log);
      throw new Error('Program link error: ' + log);
    }
    return p;
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', {
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      }) || canvas.getContext('experimental-webgl');

      if (!gl) {
        return new SoftwareRenderer2D(canvas);
      }
      this.gl = gl;

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      this._initPrograms();
      this._initSharedMeshes();

      this.projMat = M.mat4Create();
      this.viewMat = M.mat4Create();
      this.viewProj = M.mat4Create();
      this.identMat = M.mat4Create();
      this.identNorm = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      this.tmpMat = M.mat4Create();
      this.tmpNorm = new Float32Array(9);

      // Particle pool (zero-GC during gameplay!)
      this.maxParticles = 260;
      this.particles = [];
      for (let i = 0; i < this.maxParticles; i++) {
        this.particles.push({
          active: false,
          x: 0, y: 0, z: 0,
          vx: 0, vy: 0, vz: 0,
          size: 0.25, grow: 0.4,
          life: 0, maxLife: 1,
          gravity: 0,
          color: [0.8, 0.75, 0.65],
          emissive: 0
        });
      }
      this.particleCursor = 0;
      this.particleVertData = new Float32Array(this.maxParticles * 36 * 12);
      this.particleBuf = gl.createBuffer();

      // Tire skidmarks ring buffer
      this.maxSkids = 220;
      this.skids = [];
      this.skidVertData = new Float32Array(this.maxSkids * 6 * 12);
      this.skidBuf = gl.createBuffer();
      this.skidDirty = false;

      // Ambient drifting forest motes / fireflies / autumn leaves
      this.motes = [];
      for (let i = 0; i < 65; i++) {
        this.motes.push({
          ox: (Math.random() - 0.5) * 65,
          oy: 0.6 + Math.random() * 8.5,
          oz: (Math.random() - 0.5) * 65,
          phase: Math.random() * M.TWO_PI,
          speed: 0.6 + Math.random() * 1.2
        });
      }

      this.resize();
    }

    _initPrograms() {
      const gl = this.gl;
      this.skyProg = linkProgram(gl, SKY_VS, SKY_FS);
      this.skyLoc = {
        aPos: gl.getAttribLocation(this.skyProg, 'aPos'),
        uCamRight: gl.getUniformLocation(this.skyProg, 'uCamRight'),
        uCamUp: gl.getUniformLocation(this.skyProg, 'uCamUp'),
        uCamForward: gl.getUniformLocation(this.skyProg, 'uCamForward'),
        uTanHalfFov: gl.getUniformLocation(this.skyProg, 'uTanHalfFov'),
        uAspect: gl.getUniformLocation(this.skyProg, 'uAspect'),
        uSunDir: gl.getUniformLocation(this.skyProg, 'uSunDir'),
        uSunColor: gl.getUniformLocation(this.skyProg, 'uSunColor'),
        uSkyTop: gl.getUniformLocation(this.skyProg, 'uSkyTop'),
        uSkyHorizon: gl.getUniformLocation(this.skyProg, 'uSkyHorizon'),
        uNightMix: gl.getUniformLocation(this.skyProg, 'uNightMix'),
        uTime: gl.getUniformLocation(this.skyProg, 'uTime')
      };

      this.sceneProg = linkProgram(gl, SCENE_VS, SCENE_FS);
      const p = this.sceneProg;
      this.loc = {
        aPosition: gl.getAttribLocation(p, 'aPosition'),
        aNormal: gl.getAttribLocation(p, 'aNormal'),
        aColor: gl.getAttribLocation(p, 'aColor'),
        aMaterial: gl.getAttribLocation(p, 'aMaterial'),
        uViewProj: gl.getUniformLocation(p, 'uViewProj'),
        uModel: gl.getUniformLocation(p, 'uModel'),
        uNormalMat: gl.getUniformLocation(p, 'uNormalMat'),
        uTime: gl.getUniformLocation(p, 'uTime'),
        uCamPos: gl.getUniformLocation(p, 'uCamPos'),
        uSunDir: gl.getUniformLocation(p, 'uSunDir'),
        uSunColor: gl.getUniformLocation(p, 'uSunColor'),
        uAmbientSky: gl.getUniformLocation(p, 'uAmbientSky'),
        uAmbientGround: gl.getUniformLocation(p, 'uAmbientGround'),
        uFogColor: gl.getUniformLocation(p, 'uFogColor'),
        uFogDensity: gl.getUniformLocation(p, 'uFogDensity'),
        uAutumnMix: gl.getUniformLocation(p, 'uAutumnMix'),
        uAccentColor: gl.getUniformLocation(p, 'uAccentColor'),
        uFinish: gl.getUniformLocation(p, 'uFinish'),
        uLivery: gl.getUniformLocation(p, 'uLivery'),
        uCarBaseY: gl.getUniformLocation(p, 'uCarBaseY'),
        uLightPos0: gl.getUniformLocation(p, 'uLightPos0'),
        uLightCol0: gl.getUniformLocation(p, 'uLightCol0'),
        uLightRad0: gl.getUniformLocation(p, 'uLightRad0'),
        uLightPos1: gl.getUniformLocation(p, 'uLightPos1'),
        uLightCol1: gl.getUniformLocation(p, 'uLightCol1'),
        uLightRad1: gl.getUniformLocation(p, 'uLightRad1'),
        uLightPos2: gl.getUniformLocation(p, 'uLightPos2'),
        uLightCol2: gl.getUniformLocation(p, 'uLightCol2'),
        uLightRad2: gl.getUniformLocation(p, 'uLightRad2'),
        uAlpha: gl.getUniformLocation(p, 'uAlpha')
      };

      // Fullscreen triangle for Sky
      this.skyBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    }

    _initSharedMeshes() {
      // Wooden smashable crate mesh
      const cmb = new T.MeshBuilder();
      cmb.addBox(0, 0, 0, 1.25, 1.25, 1.25, [0.64, 0.44, 0.24], [0.15, 0, 0]);
      // Crate reinforcement frame trims
      cmb.addBox(0, 0.56, 0, 1.30, 0.14, 1.30, [0.46, 0.30, 0.16], [0.12, 0, 0]);
      cmb.addBox(0, -0.56, 0, 1.30, 0.14, 1.30, [0.46, 0.30, 0.16], [0.12, 0, 0]);
      this.crateMesh = this.uploadMesh(cmb.toFloat32Array());

      // Checkpoint glowing trail gate mesh
      const gmb = new T.MeshBuilder();
      const post = [0.24, 0.28, 0.32];
      const glow = [0.15, 0.96, 0.62];
      const gold = [1.0, 0.78, 0.18];
      gmb.addCylinder(-6.5, 3.8, 0, 0.32, 0.26, 7.6, 8, 'y', post, [0.4, 0, 0]);
      gmb.addCylinder(6.5, 3.8, 0, 0.32, 0.26, 7.6, 8, 'y', post, [0.4, 0, 0]);
      gmb.addCylinder(-6.5, 4.2, 0, 0.36, 0.36, 3.2, 8, 'y', glow, [0.2, 1.35, 0]);
      gmb.addCylinder(6.5, 4.2, 0, 0.36, 0.36, 3.2, 8, 'y', glow, [0.2, 1.35, 0]);
      gmb.addBox(0, 7.2, 0, 13.6, 0.65, 0.42, glow, [0.3, 1.25, 0]);
      gmb.addBox(0, 7.7, 0, 5.2, 0.36, 0.48, gold, [0.5, 1.1, 0]);
      this.checkpointMesh = this.uploadMesh(gmb.toFloat32Array());

      // Soft contact shadow disc underneath the car
      const smb = new T.MeshBuilder();
      const segs = 16;
      const center = [0, 0.04, 0];
      const shCol = [0.02, 0.03, 0.02];
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * M.TWO_PI;
        const a1 = ((i + 1) / segs) * M.TWO_PI;
        const p0 = [Math.cos(a0) * 1.45, 0.04, Math.sin(a0) * 2.55];
        const p1 = [Math.cos(a1) * 1.45, 0.04, Math.sin(a1) * 2.55];
        smb.pushTri(center, p1, p0, shCol, [0, 0, 0], [0, 1, 0]);
      }
      this.shadowMesh = this.uploadMesh(smb.toFloat32Array());
    }

    uploadMesh(float32Verts, existing) {
      const gl = this.gl;
      const buf = (existing && existing.buffer) ? existing.buffer : gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, float32Verts, gl.STATIC_DRAW);
      return {
        buffer: buf,
        count: float32Verts.length / 12
      };
    }

    setWorld(world) {
      this.terrainMesh = this.uploadMesh(world.terrainVertices, this.terrainMesh);
      this.waterMesh = this.uploadMesh(world.waterVertices, this.waterMesh);
      this.forestMesh = this.uploadMesh(world.forestVertices, this.forestMesh);
    }

    setCarMeshes(carVerts, wheelVerts) {
      this.carMesh = this.uploadMesh(carVerts, this.carMesh);
      this.wheelMesh = this.uploadMesh(wheelVerts, this.wheelMesh);
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.gl.viewport(0, 0, w, h);
      this.aspect = w / h;
    }

    spawnParticle(x, y, z, vx, vy, vz, size, grow, maxLife, gravity, color, emissive) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
      p.active = true;
      p.x = x; p.y = y; p.z = z;
      p.vx = vx; p.vy = vy; p.vz = vz;
      p.size = size;
      p.grow = grow;
      p.life = 0;
      p.maxLife = maxLife;
      p.gravity = gravity;
      p.color = color;
      p.emissive = emissive || 0;
    }

    addSkidmark(x0, y0, z0, x1, y1, z1, width, surface) {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.08 || len > 5.0) return;
      const sx = (-dz / len) * width * 0.5;
      const sz = (dx / len) * width * 0.5;
      const col = surface === 'road' ? [0.10, 0.10, 0.10] : [0.26, 0.18, 0.11];
      const yA = y0 + 0.055;
      const yB = y1 + 0.055;

      const quad = [
        [x0 - sx, yA, z0 - sz],
        [x0 + sx, yA, z0 + sz],
        [x1 + sx, yB, z1 + sz],
        [x1 - sx, yB, z1 - sz]
      ];
      if (this.skids.length >= this.maxSkids) {
        this.skids.shift();
      }
      this.skids.push({ quad, col });
      this.skidDirty = true;
    }

    clearSkidmarks() {
      this.skids.length = 0;
      this.skidDirty = true;
    }

    updateParticles(dt, carPos, biome, campfirePos) {
      // Campfire warm embers
      if (Math.random() < dt * 16) {
        this.spawnParticle(
          campfirePos[0] + (Math.random() - 0.5) * 0.55,
          campfirePos[1] + 0.1,
          campfirePos[2] + (Math.random() - 0.5) * 0.55,
          (Math.random() - 0.5) * 0.5,
          1.4 + Math.random() * 1.4,
          (Math.random() - 0.5) * 0.5,
          0.16, -0.08, 0.85 + Math.random() * 0.6, -0.2,
          Math.random() < 0.6 ? [1.0, 0.55, 0.12] : [0.42, 0.40, 0.38],
          Math.random() < 0.6 ? 1.3 : 0.0
        );
      }

      for (let i = 0; i < this.maxParticles; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= 1 - Math.min(0.9, dt * 1.4);
        p.vz *= 1 - Math.min(0.9, dt * 1.4);
      }
    }

    _bindMeshAttribs(buffer) {
      const gl = this.gl;
      const stride = 12 * 4;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(this.loc.aPosition);
      gl.vertexAttribPointer(this.loc.aPosition, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(this.loc.aNormal);
      gl.vertexAttribPointer(this.loc.aNormal, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(this.loc.aColor);
      gl.vertexAttribPointer(this.loc.aColor, 3, gl.FLOAT, false, stride, 24);
      gl.enableVertexAttribArray(this.loc.aMaterial);
      gl.vertexAttribPointer(this.loc.aMaterial, 3, gl.FLOAT, false, stride, 36);
    }

    _drawMesh(mesh, modelMat, normalMat) {
      if (!mesh || mesh.count === 0) return;
      const gl = this.gl;
      gl.uniformMatrix4fv(this.loc.uModel, false, modelMat);
      gl.uniformMatrix3fv(this.loc.uNormalMat, false, normalMat);
      this._bindMeshAttribs(mesh.buffer);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    _uploadParticles(carPos, biome, time) {
      const d = this.particleVertData;
      let idx = 0;

      const pushCube = (cx, cy, cz, s, col, em) => {
        if (idx + 36 * 12 > d.length) return;
        const h = s * 0.5;
        const r = col[0], g = col[1], b = col[2];
        const faces = [
          // Top +Y
          [[-h, h, -h], [-h, h, h], [h, h, h], [h, h, -h], [0, 1, 0]],
          // Bot -Y
          [[-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h], [0, -1, 0]],
          // Front +Z
          [[-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h], [0, 0, 1]],
          // Back -Z
          [[h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h], [0, 0, -1]],
          // Left +X
          [[h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h], [1, 0, 0]],
          // Right -X
          [[-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h], [-1, 0, 0]]
        ];
        for (let f = 0; f < 6; f++) {
          const fc = faces[f];
          const n = fc[4];
          const tris = [fc[0], fc[1], fc[2], fc[0], fc[2], fc[3]];
          for (let t = 0; t < 6; t++) {
            const v = tris[t];
            d[idx++] = cx + v[0]; d[idx++] = cy + v[1]; d[idx++] = cz + v[2];
            d[idx++] = n[0];      d[idx++] = n[1];      d[idx++] = n[2];
            d[idx++] = r;         d[idx++] = g;         d[idx++] = b;
            d[idx++] = 0.1;       d[idx++] = em;        d[idx++] = 0;
          }
        }
      };

      // Active physics particles
      for (let i = 0; i < this.maxParticles; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        const t = p.life / p.maxLife;
        const s = Math.max(0.03, (p.size + p.grow * t) * (1 - t * 0.65));
        pushCube(p.x, p.y, p.z, s, p.color, p.emissive);
      }

      // Ambient forest atmosphere motes (world-anchored wrapping box so leaves & fireflies rush past!)
      const isNight = biome.nightMix > 0.5;
      const isAutumn = biome.autumnMix > 0.5;
      const span = 64.0;
      const halfSpan = span * 0.5;
      for (let i = 0; i < this.motes.length; i++) {
        const mt = this.motes[i];
        const rawX = mt.ox + time * (isAutumn ? 1.8 : 0.35) * mt.speed;
        const rawZ = mt.oz + Math.sin(time * 0.8 + mt.phase) * 2.2;
        const mx = carPos[0] + ((((rawX - carPos[0] + halfSpan) % span) + span) % span) - halfSpan;
        const mz = carPos[2] + ((((rawZ - carPos[2] + halfSpan) % span) + span) % span) - halfSpan;
        const my = carPos[1] + (isAutumn
          ? ((mt.oy - time * 1.15 * mt.speed) % 9 + 9) % 9
          : mt.oy + Math.sin(time * 1.5 + mt.phase) * 0.7);
        if (isNight) {
          const glow = 0.6 + 0.4 * Math.sin(time * 4.5 + mt.phase);
          pushCube(mx, my, mz, 0.16 * glow, [0.78, 1.0, 0.35], 1.5 * glow);
        } else if (isAutumn) {
          const leafCol = (i % 2 === 0) ? [0.92, 0.34, 0.12] : [0.96, 0.70, 0.14];
          pushCube(mx, my, mz, 0.19, leafCol, 0.1);
        } else if (i < 24) {
          pushCube(mx, my, mz, 0.11, [1.0, 0.96, 0.76], 0.45);
        }
      }

      const count = idx / 12;
      if (count > 0) {
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuf);
        gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, idx), gl.DYNAMIC_DRAW);
      }
      return count;
    }

    _uploadSkids() {
      if (!this.skidDirty) return this.skids.length * 6;
      const d = this.skidVertData;
      let idx = 0;
      for (let i = 0; i < this.skids.length; i++) {
        const sk = this.skids[i];
        const q = sk.quad;
        const c = sk.col;
        const verts = [q[0], q[3], q[2], q[0], q[2], q[1]];
        for (let v = 0; v < 6; v++) {
          const pt = verts[v];
          d[idx++] = pt[0]; d[idx++] = pt[1]; d[idx++] = pt[2];
          d[idx++] = 0;     d[idx++] = 1;     d[idx++] = 0;
          d[idx++] = c[0];  d[idx++] = c[1];  d[idx++] = c[2];
          d[idx++] = 0.05;  d[idx++] = 0;     d[idx++] = 0;
        }
      }
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skidBuf);
      gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, idx), gl.DYNAMIC_DRAW);
      this.skidDirty = false;
      return this.skids.length * 6;
    }

    render(scene) {
      const gl = this.gl;
      this.resize();

      const {
        camPos, camTarget, fovDeg, biome, time,
        carState, cfg, stats, world,
        headlightsOn, activeCheckpointIdx, raceActive
      } = scene;

      const fovRad = (fovDeg || 58) * M.DEG2RAD;
      M.mat4Perspective(this.projMat, fovRad, this.aspect, 0.25, 620);
      M.mat4LookAt(this.viewMat, camPos, camTarget, [0, 1, 0]);
      M.mat4Multiply(this.viewProj, this.projMat, this.viewMat);

      gl.clearColor(biome.fogColor[0], biome.fogColor[1], biome.fogColor[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // 1. SKY PASS
      const camFwd = M.v3Norm(M.v3Sub(camTarget, camPos));
      const camRight = M.v3Norm(M.v3Cross(camFwd, [0, 1, 0]));
      const camUp = M.v3Cross(camRight, camFwd);

      gl.depthMask(false);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.skyProg);
      gl.uniform3fv(this.skyLoc.uCamRight, camRight);
      gl.uniform3fv(this.skyLoc.uCamUp, camUp);
      gl.uniform3fv(this.skyLoc.uCamForward, camFwd);
      gl.uniform1f(this.skyLoc.uTanHalfFov, Math.tan(fovRad * 0.5));
      gl.uniform1f(this.skyLoc.uAspect, this.aspect);
      gl.uniform3fv(this.skyLoc.uSunDir, biome.sunDir);
      gl.uniform3fv(this.skyLoc.uSunColor, biome.sunColor);
      gl.uniform3fv(this.skyLoc.uSkyTop, biome.skyTop);
      gl.uniform3fv(this.skyLoc.uSkyHorizon, biome.skyHorizon);
      gl.uniform1f(this.skyLoc.uNightMix, biome.nightMix);
      const tWrap = time % 628.31853;
      gl.uniform1f(this.skyLoc.uTime, tWrap);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
      gl.enableVertexAttribArray(this.skyLoc.aPos);
      gl.vertexAttribPointer(this.skyLoc.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);

      // 2. MAIN 3D SCENE PASS
      gl.useProgram(this.sceneProg);
      gl.uniformMatrix4fv(this.loc.uViewProj, false, this.viewProj);
      gl.uniform1f(this.loc.uTime, tWrap);
      gl.uniform3fv(this.loc.uCamPos, camPos);
      gl.uniform3fv(this.loc.uSunDir, biome.sunDir);
      gl.uniform3fv(this.loc.uSunColor, biome.sunColor);
      gl.uniform3fv(this.loc.uAmbientSky, biome.ambientSky);
      gl.uniform3fv(this.loc.uAmbientGround, biome.ambientGround);
      gl.uniform3fv(this.loc.uFogColor, biome.fogColor);
      gl.uniform1f(this.loc.uFogDensity, biome.fogDensity);
      gl.uniform1f(this.loc.uAutumnMix, biome.autumnMix);
      gl.uniform1f(this.loc.uAlpha, 1.0);

      // Car Paint & Livery uniforms
      const finishMap = { gloss: 0, matte: 1, pearl: 2, chrome: 3 };
      const liveryMap = { none: 0, stripes: 1, rally: 2, twotone: 3, camo: 4, flames: 5 };
      const accentRgb = M.hexToRgb(cfg.accentColor || '#f59f00');
      gl.uniform3fv(this.loc.uAccentColor, accentRgb);
      gl.uniform1f(this.loc.uFinish, finishMap[cfg.finish] || 0);
      gl.uniform1f(this.loc.uLivery, liveryMap[cfg.livery] || 0);
      gl.uniform1f(this.loc.uCarBaseY, stats.wheelRadius * 0.62 + stats.bodyLift);

      // Dynamic Lights!
      // Light 0: Headlight / Roof Lightbar beam pool ahead of car
      const lightReach = stats.hasLightbar ? 13.5 : 9.5;
      const headLightPos = M.v3Add(carState.pos, M.v3Add(M.v3Scale(carState.forward, lightReach), [0, 2.4, 0]));
      const hlIntensity = headlightsOn ? (stats.hasLightbar ? 1.85 : 1.35) : 0.0;
      gl.uniform3fv(this.loc.uLightPos0, headLightPos);
      gl.uniform3fv(this.loc.uLightCol0, [1.0 * hlIntensity, 0.94 * hlIntensity, 0.78 * hlIntensity]);
      gl.uniform1f(this.loc.uLightRad0, headlightsOn ? (stats.hasLightbar ? 34.0 : 24.0) : 0.0);

      // Light 1: Neon Underglow directly beneath car
      if (cfg.underglow && cfg.underglow !== 'none') {
        const ug = M.hexToRgb(cfg.underglow);
        const ugBoost = biome.nightMix > 0.5 ? 1.75 : 1.05;
        gl.uniform3fv(this.loc.uLightPos1, [carState.pos[0], carState.pos[1] + 0.55, carState.pos[2]]);
        gl.uniform3fv(this.loc.uLightCol1, [ug[0] * ugBoost, ug[1] * ugBoost, ug[2] * ugBoost]);
        gl.uniform1f(this.loc.uLightRad1, 7.5);
      } else {
        gl.uniform3fv(this.loc.uLightPos1, [0, -100, 0]);
        gl.uniform3fv(this.loc.uLightCol1, [0, 0, 0]);
        gl.uniform1f(this.loc.uLightRad1, 0.0);
      }

      // Light 2: Flickering Basecamp Campfire
      const flicker = 0.88 + 0.16 * Math.sin(time * 13.0) + 0.08 * Math.cos(time * 23.0);
      gl.uniform3fv(this.loc.uLightPos2, [world.campfirePos[0], world.campfirePos[1] + 1.1, world.campfirePos[2]]);
      gl.uniform3fv(this.loc.uLightCol2, [1.55 * flicker, 0.68 * flicker, 0.22 * flicker]);
      gl.uniform1f(this.loc.uLightRad2, 18.0);

      // Draw static world batches (3 ultra-fast draw calls!)
      this._drawMesh(this.terrainMesh, this.identMat, this.identNorm);
      this._drawMesh(this.forestMesh, this.identMat, this.identNorm);

      // Draw tire skidmarks on terrain
      const skidCount = this._uploadSkids();
      if (skidCount > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.uniform1f(this.loc.uAlpha, 0.52);
        gl.uniformMatrix4fv(this.loc.uModel, false, this.identMat);
        gl.uniformMatrix3fv(this.loc.uNormalMat, false, this.identNorm);
        this._bindMeshAttribs(this.skidBuf);
        gl.drawArrays(gl.TRIANGLES, 0, skidCount);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.uniform1f(this.loc.uAlpha, 1.0);
      }

      // Draw Car Contact Shadow hugging ground directly below car
      const shadowGroundY = world.getGroundHeight(carState.pos[0], carState.pos[2]);
      const heightAbove = Math.max(0, carState.pos[1] - shadowGroundY);
      const shadowScale = (stats.bodyWidth * 0.55) * (1 + heightAbove * 0.08);
      const shadowLen = (stats.bodyLength * 0.24) * (1 + heightAbove * 0.05);
      const shadowAlpha = M.clamp(0.48 - heightAbove * 0.065, 0.06, 0.48);
      const gNorm = world.getSurfaceNormal(carState.pos[0], carState.pos[2]);
      const sLeft = M.v3Norm(M.v3Cross(gNorm, carState.forward));
      const sFwd = M.v3Cross(sLeft, gNorm);
      M.mat4FromBasis(this.tmpMat, sLeft, gNorm, sFwd, [carState.pos[0], shadowGroundY + 0.05, carState.pos[2]], shadowScale, 1, shadowLen);
      M.mat3FromMat4(this.tmpNorm, this.tmpMat);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.uniform1f(this.loc.uAlpha, shadowAlpha);
      this._drawMesh(this.shadowMesh, this.tmpMat, this.tmpNorm);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.uniform1f(this.loc.uAlpha, 1.0);

      // Draw Dynamic Smashable Wooden Crates
      for (let i = 0; i < world.crates.length; i++) {
        const cr = world.crates[i];
        if (Math.hypot(cr.x - camPos[0], cr.z - camPos[2]) > 240) continue;
        M.mat4TRS(this.tmpMat, cr.x, cr.y, cr.z, cr.rx, cr.ry, cr.rz, 1, 1, 1);
        M.mat3FromMat4(this.tmpNorm, this.tmpMat);
        this._drawMesh(this.crateMesh, this.tmpMat, this.tmpNorm);
      }

      // Draw Trail Rally Checkpoint Gate (Active + faint Next preview)
      if (raceActive && world.checkpoints.length > 0) {
        const cp = world.checkpoints[activeCheckpointIdx % world.checkpoints.length];
        M.mat4TRS(this.tmpMat, cp.x, cp.y, cp.z, 0, cp.yaw, 0, 1, 1, 1);
        M.mat3FromMat4(this.tmpNorm, this.tmpMat);
        this._drawMesh(this.checkpointMesh, this.tmpMat, this.tmpNorm);
      }

      // Draw Customizable Player Vehicle Chassis (with dynamic body roll, pitch & bounce!)
      const bodyBounceY = carState.suspOffset;
      const bodyWorldPos = M.v3Add(carState.pos, M.v3Scale(carState.up, bodyBounceY));
      // Apply subtle pitch (accel squat / brake dive) & roll (corner lean) around car basis
      const bodyMat = this._buildBodyMatrix(bodyWorldPos, carState.left, carState.up, carState.forward, carState.bodyPitch, carState.bodyRoll);
      M.mat3FromMat4(this.tmpNorm, bodyMat);
      this._drawMesh(this.carMesh, bodyMat, this.tmpNorm);

      // Draw 4 Independently Steering, Spinning & Bouncing 3D Wheels!
      const wheelOffsets = [
        { x:  stats.trackHalf, z:  stats.wheelbaseHalf, front: true },  // FL
        { x: -stats.trackHalf, z:  stats.wheelbaseHalf, front: true },  // FR
        { x:  stats.trackHalf, z: -stats.wheelbaseHalf, front: false }, // RL
        { x: -stats.trackHalf, z: -stats.wheelbaseHalf, front: false }  // RR
      ];
      for (let i = 0; i < 4; i++) {
        const wo = wheelOffsets[i];
        const wBounce = carState.wheelCompress[i] || 0;
        const localY = stats.wheelRadius + wBounce;
        const wx = carState.pos[0] + carState.left[0] * wo.x + carState.up[0] * localY + carState.forward[0] * wo.z;
        const wy = carState.pos[1] + carState.left[1] * wo.x + carState.up[1] * localY + carState.forward[1] * wo.z;
        const wz = carState.pos[2] + carState.left[2] * wo.x + carState.up[2] * localY + carState.forward[2] * wo.z;

        const steer = wo.front ? carState.steerAngle : 0;
        const cs = Math.cos(steer), ss = Math.sin(steer);
        const wFwd = M.v3Add(M.v3Scale(carState.forward, cs), M.v3Scale(carState.left, ss));
        const wLeft = M.v3Sub(M.v3Scale(carState.left, cs), M.v3Scale(carState.forward, ss));

        // Spin around wheel axle (wLeft)
        const sp = carState.wheelSpin;
        const csp = Math.cos(sp), ssp = Math.sin(sp);
        const rUp = M.v3Add(M.v3Scale(carState.up, csp), M.v3Scale(wFwd, ssp));
        const rFwd = M.v3Sub(M.v3Scale(wFwd, csp), M.v3Scale(carState.up, ssp));

        M.mat4FromBasis(this.tmpMat, wLeft, rUp, rFwd, [wx, wy, wz], 1, 1, 1);
        M.mat3FromMat4(this.tmpNorm, this.tmpMat);
        this._drawMesh(this.wheelMesh, this.tmpMat, this.tmpNorm);
      }

      // Draw Semi-Transparent Shimmering Forest Creek Water
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(this.loc.uAlpha, 0.78);
      this._drawMesh(this.waterMesh, this.identMat, this.identNorm);
      gl.disable(gl.BLEND);
      gl.uniform1f(this.loc.uAlpha, 1.0);

      // Draw 3D Particles & Atmospheric Forest Motes
      const pCount = this._uploadParticles(carState.pos, biome, time);
      if (pCount > 0) {
        gl.uniformMatrix4fv(this.loc.uModel, false, this.identMat);
        gl.uniformMatrix3fv(this.loc.uNormalMat, false, this.identNorm);
        this._bindMeshAttribs(this.particleBuf);
        gl.drawArrays(gl.TRIANGLES, 0, pCount);
      }
    }

    _buildBodyMatrix(pos, left, up, forward, pitch, roll) {
      // Rotate basis slightly by local pitch (around left) and roll (around forward)
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const up1 = M.v3Add(M.v3Scale(up, cp), M.v3Scale(forward, sp));
      const fwd1 = M.v3Sub(M.v3Scale(forward, cp), M.v3Scale(up, sp));

      const cr = Math.cos(roll), sr = Math.sin(roll);
      const left2 = M.v3Add(M.v3Scale(left, cr), M.v3Scale(up1, sr));
      const up2 = M.v3Sub(M.v3Scale(up1, cr), M.v3Scale(left, sr));

      return M.mat4FromBasis(this.tmpMat, left2, up2, fwd1, pos, 1, 1, 1);
    }
  }

  // =========================================================================
  // GRACEFUL CANVAS 2D 3D FALLBACK RENDERER (ONLY IF WEBGL IS UNAVAILABLE)
  // =========================================================================
  class SoftwareRenderer2D {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.projMat = M.mat4Create();
      this.viewMat = M.mat4Create();
      this.viewProj = M.mat4Create();
      this.tmpMat = M.mat4Create();
      this.identMat = M.mat4Create();
      this.particles = [];
      this.terrainVerts = null;
      this.forestVerts = null;
      this.waterVerts = null;
      this.carVerts = null;
      this.wheelVerts = null;

      const cmb = new T.MeshBuilder();
      cmb.addBox(0, 0, 0, 1.25, 1.25, 1.25, [0.64, 0.44, 0.24], [0.15, 0, 0]);
      this.crateVerts = cmb.toFloat32Array();
      this.resize();
    }

    resize() {
      const w = Math.max(1, Math.floor(this.canvas.clientWidth));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.aspect = w / h;
    }

    setWorld(world) {
      this.terrainVerts = world.terrainVertices;
      this.forestVerts = world.forestVertices;
      this.waterVerts = world.waterVertices;
    }

    setCarMeshes(carVerts, wheelVerts) {
      this.carVerts = carVerts;
      this.wheelVerts = wheelVerts;
    }

    spawnParticle(x, y, z, vx, vy, vz, size, grow, maxLife, gravity, color) {
      if (this.particles.length > 80) this.particles.shift();
      this.particles.push({ x, y, z, vx, vy, vz, size, life: 0, maxLife, gravity, color });
    }

    addSkidmark() {}
    clearSkidmarks() {}

    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) { this.particles.splice(i, 1); continue; }
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      }
    }

    render(scene) {
      this.resize();
      const ctx = this.ctx;
      const w = this.canvas.width, h = this.canvas.height;
      const { camPos, camTarget, fovDeg, biome, carState, stats, world } = scene;

      // Sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      const rgbStr = (c) => 'rgb(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ')';
      grad.addColorStop(0, rgbStr(biome.skyTop));
      grad.addColorStop(0.55, rgbStr(biome.skyHorizon));
      grad.addColorStop(1, rgbStr(biome.fogColor));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const fovRad = (fovDeg || 58) * M.DEG2RAD;
      M.mat4Perspective(this.projMat, fovRad, this.aspect, 0.35, 220);
      M.mat4LookAt(this.viewMat, camPos, camTarget, [0, 1, 0]);
      M.mat4Multiply(this.viewProj, this.projMat, this.viewMat);

      const terrainTris = [];
      const objTris = [];
      const sun = biome.sunDir;
      const fogCol = biome.fogColor;
      const maxDistSq = 155 * 155;

      const projectMesh = (verts, model, targetArr, isCar) => {
        if (!verts) return;
        const mvp = M.mat4Create();
        M.mat4Multiply(mvp, this.viewProj, model);
        const cx = camPos[0], cy = camPos[1], cz = camPos[2];
        const n = verts.length;
        for (let i = 0; i < n; i += 36) {
          const x0 = verts[i], y0 = verts[i + 1], z0 = verts[i + 2];
          const wx0 = model[0] * x0 + model[4] * y0 + model[8] * z0 + model[12];
          const wy0 = model[1] * x0 + model[5] * y0 + model[9] * z0 + model[13];
          const wz0 = model[2] * x0 + model[6] * y0 + model[10] * z0 + model[14];
          const distSq = (wx0 - cx) * (wx0 - cx) + (wy0 - cy) * (wy0 - cy) + (wz0 - cz) * (wz0 - cz);
          if (!isCar && distSq > maxDistSq) continue;

          const x1 = verts[i + 12], y1 = verts[i + 13], z1 = verts[i + 14];
          const x2 = verts[i + 24], y2 = verts[i + 25], z2 = verts[i + 26];

          const clip = (x, y, z) => {
            const cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
            if (cw <= 0.35) return null;
            const invW = 1 / cw;
            const ndcX = (mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12]) * invW;
            const ndcY = (mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13]) * invW;
            return [(ndcX * 0.5 + 0.5) * w, (0.5 - ndcY * 0.5) * h, cw];
          };

          const p0 = clip(x0, y0, z0); if (!p0) continue;
          const p1 = clip(x1, y1, z1); if (!p1) continue;
          const p2 = clip(x2, y2, z2); if (!p2) continue;

          const area = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
          if (area >= 0) continue;

          if (Math.max(p0[0], p1[0], p2[0]) < 0 || Math.min(p0[0], p1[0], p2[0]) > w) continue;
          if (Math.max(p0[1], p1[1], p2[1]) < 0 || Math.min(p0[1], p1[1], p2[1]) > h) continue;

          const nx = verts[i + 3], ny = verts[i + 4], nz = verts[i + 5];
          const wnx = model[0] * nx + model[4] * ny + model[8] * nz;
          const wny = model[1] * nx + model[5] * ny + model[9] * nz;
          const wnz = model[2] * nx + model[6] * ny + model[10] * nz;
          const nl = Math.hypot(wnx, wny, wnz) || 1;
          const ndl = Math.max(0, (wnx * sun[0] + wny * sun[1] + wnz * sun[2]) / nl);
          const lit = 0.44 + ndl * 0.66 + verts[i + 10];
          const dist = Math.sqrt(distSq);
          const fog = M.clamp(1 - Math.exp(-Math.pow(dist * biome.fogDensity * 1.1, 1.5)), 0, 0.92);

          const cr = M.clamp(M.lerp(verts[i + 6] * lit, fogCol[0], fog), 0, 1);
          const cg = M.clamp(M.lerp(verts[i + 7] * lit, fogCol[1], fog), 0, 1);
          const cb = M.clamp(M.lerp(verts[i + 8] * lit, fogCol[2], fog), 0, 1);
          const glassBias = (isCar && verts[i + 9] > 0.9) ? -0.18 : 0;

          targetArr.push({
            p0, p1, p2,
            depth: (p0[2] + p1[2] + p2[2]) * 0.333 + glassBias,
            fill: 'rgb(' + ((cr * 255) | 0) + ',' + ((cg * 255) | 0) + ',' + ((cb * 255) | 0) + ')'
          });
        }
      };

      projectMesh(this.terrainVerts, this.identMat, terrainTris, false);
      projectMesh(this.waterVerts, this.identMat, terrainTris, false);
      projectMesh(this.forestVerts, this.identMat, objTris, false);

      // Car body
      const bodyPos = M.v3Add(carState.pos, M.v3Scale(carState.up, carState.suspOffset));
      M.mat4FromBasis(this.tmpMat, carState.left, carState.up, carState.forward, bodyPos, 1, 1, 1);
      projectMesh(this.carVerts, this.tmpMat, objTris, true);

      // 4 Wheels
      const wo = [
        [stats.trackHalf, stats.wheelbaseHalf, true],
        [-stats.trackHalf, stats.wheelbaseHalf, true],
        [stats.trackHalf, -stats.wheelbaseHalf, false],
        [-stats.trackHalf, -stats.wheelbaseHalf, false]
      ];
      for (let i = 0; i < 4; i++) {
        const ly = stats.wheelRadius + (carState.wheelCompress[i] || 0);
        const wx = carState.pos[0] + carState.left[0] * wo[i][0] + carState.up[0] * ly + carState.forward[0] * wo[i][1];
        const wy = carState.pos[1] + carState.left[1] * wo[i][0] + carState.up[1] * ly + carState.forward[1] * wo[i][1];
        const wz = carState.pos[2] + carState.left[2] * wo[i][0] + carState.up[2] * ly + carState.forward[2] * wo[i][1];
        const st = wo[i][2] ? carState.steerAngle : 0;
        const cs = Math.cos(st), ss = Math.sin(st);
        const wFwd = M.v3Add(M.v3Scale(carState.forward, cs), M.v3Scale(carState.left, ss));
        const wLeft = M.v3Sub(M.v3Scale(carState.left, cs), M.v3Scale(carState.forward, ss));
        M.mat4FromBasis(this.tmpMat, wLeft, carState.up, wFwd, [wx, wy, wz], 1, 1, 1);
        projectMesh(this.wheelVerts, this.tmpMat, objTris, true);
      }

      const drawList = (arr, strokeGap) => {
        arr.sort((a, b) => b.depth - a.depth);
        ctx.lineWidth = 0.75;
        for (let i = 0; i < arr.length; i++) {
          const t = arr[i];
          ctx.fillStyle = t.fill;
          ctx.beginPath();
          ctx.moveTo(t.p0[0], t.p0[1]);
          ctx.lineTo(t.p1[0], t.p1[1]);
          ctx.lineTo(t.p2[0], t.p2[1]);
          ctx.closePath();
          ctx.fill();
          if (strokeGap) {
            ctx.strokeStyle = t.fill;
            ctx.stroke();
          }
        }
      };
      drawList(terrainTris, true);
      drawList(objTris, false);
    }
  }

  T.Renderer = Renderer;
})(window.Timberline);
