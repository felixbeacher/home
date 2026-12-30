window.WhitePeak = window.WhitePeak || {};

(function (WP) {
  const { clamp, lerp, dist, rand, randInt, ParticleSystem, FloatingTextSystem } = WP.utils;
  const { drawAlpineSky, drawMountainRange, drawPineTree } = WP.renderer;

  class Act3Ski {
    constructor(game) {
      this.game = game;
      this.particles = new ParticleSystem();
      this.popups = new FloatingTextSystem();
      this.reset();
    }

    reset() {
      this.courseLength = 23500; // ~2,350m alpine downhill escape
      this.time = 0;
      this.slowMoTimer = 0;
      this.finished = false;
      this.finishTimer = 0;
      this.hitFlash = 0;
      this.jumpsCount = 0;

      // Build curated kicker ramps, rocks, and background pine props
      this.ramps = [];
      this.rocks = [];
      this.bgTrees = [];
      this._buildCourse();

      // Player Skier state
      const startX = 240;
      const startY = this.getTerrainY(startX);
      this.player = {
        x: startX,
        y: startY,
        vx: 420,
        vy: 0,
        grounded: true,
        slopeAngle: this.getTerrainAngle(startX),
        visualAngle: this.getTerrainAngle(startX),
        crouch: 0,
        armor: 100,
        invuln: 0,
        crashTimer: 0,
        boostTimer: 0,

        // Trick states
        flipActive: false,
        flipProgress: 0, // 0..1 per backflip
        flipAngle: 0,
        spinActive: false,
        spinProgress: 0, // 0..1 per 360
        spinAngle: 0,
        airBackflips: 0,
        air360s: 0,
        trickTrail: [],

        // Pistol state
        ammo: 8,
        maxAmmo: 8,
        reloadTimer: 0,
        fireCooldown: 0,
        aimAngle: Math.PI, // Default aimed back toward pursuers
        muzzleFlash: 0,
        scarfPts: []
      };

      // Camera smooth tracking
      this.camX = startX - 500;
      this.camY = startY - 320;

      // Bullets & Enemy Ski Pursuers
      this.playerBullets = [];
      this.enemyBullets = [];
      this.pursuers = [];
      this.wipedPursuers = [];
      this.nextReinforceDist = 2800;
      this.totalKills = 0;
      this.totalBackflips = 0;
      this.total360s = 0;
      this.totalTrickshots = 0;

      // Spawn the initial chasing enemy skier right behind the player!
      this._spawnPursuer(-290, 0);

      this.particles.clear();
      this.popups.clear();
    }

    _buildCourse() {
      // Kicker Ramps spaced nicely every ~1250px across the slope, plus a huge final jump at 22,200!
      for (let rx = 1200; rx <= 21200; rx += 1320) {
        const jitter = rand(-140, 140);
        const x = rx + jitter;
        this.ramps.push({
          x,
          width: 210,
          height: rand(72, 98),
          big: false
        });
      }
      // Dramatic final extraction kicker ramp!
      this.ramps.push({
        x: 22350,
        width: 260,
        height: 118,
        big: true
      });

      // Rocks placed strictly outside ramp takeoff & landing zones so jumps feel AMAZING!
      for (let ox = 1950; ox < 21600; ox += rand(820, 1280)) {
        const nearRamp = this.ramps.some(r => Math.abs(ox - r.x) < 420 || (ox > r.x && ox < r.x + 680));
        if (nearRamp) continue;
        this.rocks.push({
          x: ox,
          r: rand(22, 30),
          hit: false
        });
      }

      // Scenic snow-laden pine trees along the background ridge edge (keep extraction LZ clear!)
      for (let tx = -400; tx < this.courseLength - 180; tx += rand(135, 280)) {
        this.bgTrees.push({
          x: tx,
          scale: rand(0.7, 1.35),
          depthOffset: rand(-18, -6)
        });
      }
    }

    // Smooth continuous downhill mountain terrain height
    getTerrainY(x) {
      // Flatten out smoothly to dead-level at the Army Extraction Helipad!
      const flatStart = this.courseLength - 650;
      const flatSpan = 500;
      let baseSlope;
      if (x <= flatStart) {
        baseSlope = 220 + x * 0.24;
      } else if (x < flatStart + flatSpan) {
        const over = x - flatStart;
        // Exact integral of 0.24 * (1 - over/flatSpan) -> smooth C1 transition to 0 slope!
        baseSlope = 220 + flatStart * 0.24 + 0.24 * (over - (over * over) / (2 * flatSpan));
      } else {
        baseSlope = 220 + flatStart * 0.24 + 0.24 * (flatSpan * 0.5);
      }

      // Rolling alpine hills & bowls (damped near extraction pad)
      const hillFade = clamp(1 - (x - (this.courseLength - 1100)) / 900, 0, 1);
      const hills = (
        Math.sin(x * 0.00145) * 95 +
        Math.sin(x * 0.0033 + 1.2) * 38 +
        Math.cos(x * 0.00075) * 70
      ) * hillFade;

      // Add smooth ski kicker ramps (upward bump with crisp takeoff lip!)
      let rampLift = 0;
      for (let i = 0; i < this.ramps.length; i++) {
        const r = this.ramps[i];
        if (x >= r.x - r.width && x <= r.x + 28) {
          if (x <= r.x) {
            const u = (x - (r.x - r.width)) / r.width; // 0..1 smooth concave kicker curve
            rampLift = Math.max(rampLift, r.height * u * u);
          } else {
            // Sharp drop-off lip right after kicker crest
            const u = (x - r.x) / 28;
            rampLift = Math.max(rampLift, r.height * (1 - u * u));
          }
        }
      }

      return baseSlope + hills - rampLift;
    }

    getTerrainAngle(x) {
      const eps = 6;
      const dy = this.getTerrainY(x + eps) - this.getTerrainY(x - eps);
      return Math.atan2(dy, eps * 2);
    }

    _spawnPursuer(offsetBehind = -340, tier = 0) {
      const px = Math.max(20, this.player.x + offsetBehind);
      this.pursuers.push({
        x: px,
        y: this.getTerrainY(px),
        vx: this.player.vx * 0.96,
        vy: 0,
        grounded: true,
        angle: this.getTerrainAngle(px),
        hp: tier >= 2 ? 3 : 2,
        maxHp: tier >= 2 ? 3 : 2,
        tier,
        desiredGap: rand(210, 355),
        fireTimer: rand(1.9, 3.0),
        telegraphTimer: 0,
        hitFlash: 0,
        staggerTimer: 0,
        polePhase: rand(0, 6)
      });
    }

    enter() {
      this.reset();
      WP.audio.setWind(0.45, 520);
      this.game.setHUD({
        actBadge: 'ACT III',
        actName: 'DOWNHILL SKI ESCAPE',
        objective: 'Ski to the Army Extraction LZ — pull Backflips & 360s and shoot pursuing skiers!',
        progressLabel: 'EXTRACTION LZ',
        vitalLabel: 'ARMOR',
        panel: 'ski',
        controls: [
          ['SPACE / W / ↑', 'Jump'],
          ['Q / A (in air)', 'Backflip'],
          ['E / D (in air)', '360 Spin'],
          ['MOUSE + CLICK (or SHIFT)', 'Shoot Pistol'],
          ['R', 'Reload']
        ]
      });
      this.game.showBanner('ACT III', 'DOWNHILL SKI ESCAPE', 'Enemy ski patrol on your tail! Jump ramps for Backflips & 360s and fire your pistol!');
      this.game.showRadio('ARMY HQ // EXTRACTION', 'Chopper is waiting at the base LZ (2,350m downhill). Shoot the enemy ski troopers chasing behind you and pull aerial tricks for speed boosts & instant reloads!');
    }

    onMouseDown(btn) {
      if (btn === 0 && !this.finished) {
        this._firePistol(false);
      }
    }

    onKeyDown(code) {
      if (this.finished) return;
      const p = this.player;

      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        this._tryJump();
      } else if (code === 'KeyQ' || ((code === 'KeyA' || code === 'ArrowLeft') && !p.grounded)) {
        this._tryStartTrick('backflip');
      } else if (code === 'KeyE' || ((code === 'KeyD' || code === 'ArrowRight') && !p.grounded)) {
        this._tryStartTrick('360');
      } else if (code === 'KeyR') {
        this._startReload();
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyF' || code === 'Enter') {
        this._firePistol(true); // Auto-aim pistol shot at nearest chasing skier!
      }
    }

    _tryJump() {
      const p = this.player;
      if (p.crashTimer > 0) return;
      const groundY = this.getTerrainY(p.x);
      // Generous coyote time / height tolerance
      if (p.grounded || (groundY - p.y < 26 && p.vy >= -50)) {
        const onRamp = this.ramps.some(r => p.x >= r.x - r.width && p.x <= r.x + 35);
        const jumpPower = onRamp ? 545 : 445;
        p.vy = -jumpPower;
        p.grounded = false;
        this.jumpsCount++;
        WP.audio.playSkiJump();
        this.particles.burst(p.x, p.y, 14, {
          colors: ['#ffffff', '#cceeff'], speedMin: 50, speedMax: 180, angleCenter: Math.PI * 0.85, spread: 0.7
        });
      }
    }

    _tryStartTrick(kind) {
      const p = this.player;
      if (p.grounded || p.crashTimer > 0) return;
      const heightAbove = this.getTerrainY(p.x) - p.y;
      if (heightAbove < 14 && p.vy > 180) return;

      if (kind === 'backflip' && !p.flipActive) {
        p.flipActive = true;
        p.flipProgress = 0;
        WP.audio.playTrickWhoosh('backflip');
        // Tiny upward hangtime boost to keep tricks feeling ultra heroic!
        if (p.vy > -120) p.vy -= 55;
      } else if (kind === '360' && !p.spinActive) {
        p.spinActive = true;
        p.spinProgress = 0;
        WP.audio.playTrickWhoosh('360');
        if (p.vy > -120) p.vy -= 45;
      }
    }

    _startReload() {
      const p = this.player;
      if (p.reloadTimer > 0 || p.ammo >= p.maxAmmo) return;
      p.reloadTimer = 0.92;
      WP.audio.playReload();
    }

    _firePistol(autoAim = false) {
      const p = this.player;
      if (p.crashTimer > 0 || p.fireCooldown > 0 || p.reloadTimer > 0) return;
      if (p.ammo <= 0) {
        this._startReload();
        return;
      }

      p.ammo--;
      p.fireCooldown = 0.2;
      p.muzzleFlash = 0.085;
      WP.audio.playPistolShot();
      this.game.shake.add(3.2);

      // Determine aim direction
      let aimAng = p.aimAngle;
      if (autoAim && this.pursuers.length > 0) {
        // Target nearest chasing enemy skier
        let nearest = this.pursuers[0];
        let bestD = Infinity;
        for (let i = 0; i < this.pursuers.length; i++) {
          const d = dist(p.x, p.y, this.pursuers[i].x, this.pursuers[i].y);
          if (d < bestD) { bestD = d; nearest = this.pursuers[i]; }
        }
        aimAng = Math.atan2((nearest.y - 26) - (p.y - 28), nearest.x - p.x);
        p.aimAngle = aimAng;
      }

      const gunX = p.x + Math.cos(aimAng) * 24;
      const gunY = (p.y - 28) + Math.sin(aimAng) * 24;
      const bulletSpeed = 1280;

      // Bullet inherits skier horizontal velocity so crosshair aim hits moving pursuers dead-on!
      const isAirTrick = !p.grounded && (p.flipActive || p.spinActive || p.airBackflips > 0 || p.air360s > 0);
      this.playerBullets.push({
        x: gunX,
        y: gunY,
        vx: Math.cos(aimAng) * bulletSpeed + p.vx,
        vy: Math.sin(aimAng) * bulletSpeed + p.vy * 0.35,
        life: 0.95,
        isTrickshot: isAirTrick,
        trickLabel: p.flipActive ? 'BACKFLIP' : (p.spinActive ? '360' : 'AIRBORNE')
      });

      // Eject spinning golden brass shell casing!
      this.particles.spawn({
        x: p.x, y: p.y - 30,
        vx: p.vx * 0.4 + rand(-60, 40),
        vy: rand(-150, -90),
        gravity: 520,
        size: 3.4, endSize: 3,
        shape: 'shell',
        life: 0.65
      });

      if (p.ammo === 0) {
        this._startReload();
      }
    }

    _damagePlayer(amount, msg = 'HIT!') {
      const p = this.player;
      if (p.invuln > 0 || this.finished) return;
      p.armor = Math.max(0, p.armor - amount);
      p.invuln = 0.85;
      this.hitFlash = 0.35;
      WP.audio.playPlayerHit();
      this.game.shake.add(11);
      this.popups.add(p.x, p.y - 54, msg, '#ff5964', 17);

      if (p.armor <= 0) {
        this.game.failMission('OVERWHELMED ON THE SLOPE', 'Enemy ski troopers brought you down before extraction. Use jumps for tricks and shoot pursuers!');
      }
    }

    _wipeOutPlayer(reason = 'WIPEOUT!') {
      const p = this.player;
      p.crashTimer = 0.68;
      p.vx = Math.max(250, p.vx * 0.62);
      p.flipActive = false;
      p.flipProgress = 0;
      p.flipAngle = 0;
      p.spinActive = false;
      p.spinProgress = 0;
      p.spinAngle = 0;
      p.airBackflips = 0;
      p.air360s = 0;
      this.particles.burst(p.x, p.y, 24, {
        colors: ['#ffffff', '#cceeff', '#9fd8f5'], speedMin: 70, speedMax: 240
      });
      this._damagePlayer(15, reason);
    }

    update(rawDt, w, h) {
      let dt = rawDt;
      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
        dt = rawDt * 0.35;
      }

      this.time += dt;
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - rawDt);

      const p = this.player;
      const keys = this.game.keys;

      // Update pistol mouse aim in world space
      const worldMouseX = this.game.mouse.x + this.camX;
      const worldMouseY = this.game.mouse.y + this.camY;
      p.aimAngle = Math.atan2(worldMouseY - (p.y - 28), worldMouseX - p.x);

      if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - rawDt);
      if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - rawDt);
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - rawDt);
      if (p.crashTimer > 0) p.crashTimer = Math.max(0, p.crashTimer - rawDt);
      if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - dt);

      if (p.reloadTimer > 0) {
        p.reloadTimer -= rawDt;
        if (p.reloadTimer <= 0) {
          p.reloadTimer = 0;
          p.ammo = p.maxAmmo;
        }
      }

      // ===========================
      // PLAYER SKI PHYSICS
      // ===========================
      const slopeAng = this.getTerrainAngle(p.x);
      p.slopeAngle = slopeAng;

      if (this.finished) {
        // Coast smoothly to a stop at the Army Extraction Helicopter!
        p.vx = lerp(p.vx, 0, 1 - Math.exp(-3.2 * dt));
        p.x += p.vx * dt;
        p.y = this.getTerrainY(p.x);
        p.grounded = true;
        p.visualAngle = lerp(p.visualAngle, 0, dt * 6);
        this.finishTimer -= rawDt;
        if (this.finishTimer <= 0) {
          this.game.stats.kills = this.totalKills;
          this.game.stats.backflips = this.totalBackflips;
          this.game.stats.spins360 = this.total360s;
          this.game.stats.trickshots = this.totalTrickshots;
          this.game.completeMission();
          return;
        }
      } else {
        // Forward acceleration / tuck / carve brake
        const tucking = p.grounded && (keys['KeyD'] || keys['ArrowRight']) && p.crashTimer <= 0;
        const braking = p.grounded && (keys['KeyA'] || keys['ArrowLeft']) && p.crashTimer <= 0;
        p.crouch = lerp(p.crouch, tucking ? 1 : 0, 1 - Math.exp(-10 * dt));

        if (p.grounded) {
          const gravityAccel = Math.sin(slopeAng) * 520;
          const targetSpd = (tucking ? 650 : (braking ? 340 : 515)) + (p.boostTimer > 0 ? 155 : 0);
          p.vx += (gravityAccel + (targetSpd - p.vx) * 2.2) * dt;
          p.vx = clamp(p.vx, 300, 780);

          // Snow carving powder spray!
          if (Math.random() < (braking ? 0.95 : 0.45)) {
            this.particles.spawn({
              x: p.x - 12,
              y: p.y - 2,
              vx: p.vx * 0.25 - rand(40, braking ? 180 : 110),
              vy: -rand(30, braking ? 140 : 80),
              gravity: 340,
              size: rand(2.5, braking ? 6.5 : 4.5),
              color: '#e8f7ff',
              life: rand(0.25, 0.5)
            });
          }

          // Check if launching naturally off a kicker ramp crest!
          const prevX = p.x;
          p.x += p.vx * dt;
          const nextGroundY = this.getTerrainY(p.x);
          const nextSlope = this.getTerrainAngle(p.x);

          // If riding over the lip of a kicker ramp, automatically launch into massive air!
          const hitRampLip = this.ramps.find(r => prevX <= r.x && p.x >= r.x - 12);
          if (hitRampLip) {
            p.grounded = false;
            p.vy = -(hitRampLip.big ? 610 : 510) - (p.vx - 420) * 0.32;
            p.y = nextGroundY - 6;
            this.jumpsCount++;
            WP.audio.playSkiJump();
            this.particles.burst(p.x, p.y, 16, {
              colors: ['#ffffff', '#a6ecff'], speedMin: 60, speedMax: 210
            });
          } else {
            p.y = nextGroundY;
            p.vy = Math.tan(nextSlope) * p.vx;
          }
          p.visualAngle = lerp(p.visualAngle, nextSlope, 1 - Math.exp(-14 * dt));
        } else {
          // AIRBORNE PHYSICS + BACKFLIP / 360 TRICKS!
          p.x += p.vx * dt;
          p.vy += 860 * dt; // Crisp alpine floaty gravity so tricks feel AWESOME
          p.y += p.vy * dt;

          // Allow holding Q/E (or A/D when high enough above snow) to chain tricks mid-air!
          const airH = this.getTerrainY(p.x) - p.y;
          if ((keys['KeyQ'] || ((keys['KeyA'] || keys['ArrowLeft']) && airH > 55 && p.vy < 140)) && !p.flipActive) {
            this._tryStartTrick('backflip');
          }
          if ((keys['KeyE'] || ((keys['KeyD'] || keys['ArrowRight']) && airH > 55 && p.vy < 140)) && !p.spinActive) {
            this._tryStartTrick('360');
          }

          // Advance Backflip rotation
          if (p.flipActive) {
            p.flipProgress += dt / 0.54;
            p.flipAngle = -p.flipProgress * Math.PI * 2;
            p.trickTrail.push({ x: p.x, y: p.y - 24, color: '#f5b942', life: 0.36 });
            if (p.flipProgress >= 1) {
              p.flipActive = false;
              p.flipProgress = 0;
              p.flipAngle = 0;
              p.airBackflips++;
              this.popups.add(p.x, p.y - 62, p.airBackflips > 1 ? `${p.airBackflips}× BACKFLIP!` : 'BACKFLIP!', '#f5b942', 19);
            }
          }

          // Advance 360 Spin rotation
          if (p.spinActive) {
            p.spinProgress += dt / 0.52;
            p.spinAngle = p.spinProgress * Math.PI * 2;
            p.trickTrail.push({ x: p.x, y: p.y - 24, color: '#6ce3ff', life: 0.36 });
            if (p.spinProgress >= 1) {
              p.spinActive = false;
              p.spinProgress = 0;
              p.spinAngle = 0;
              p.air360s++;
              const deg = p.air360s * 360;
              this.popups.add(p.x, p.y - 84, `${deg} SPIN!`, '#6ce3ff', 19);
            }
          }

          // Check landing on snow slope
          const groundY = this.getTerrainY(p.x);
          if (p.y >= groundY && p.vy > 0) {
            p.y = groundY;
            p.grounded = true;
            p.vy = 0;

            // Forgiving trick completion check: >=68% auto-snaps cleanly!
            let badCrash = false;
            if (p.flipActive) {
              if (p.flipProgress >= 0.66 || p.flipProgress <= 0.16) {
                if (p.flipProgress >= 0.66) p.airBackflips++;
              } else {
                badCrash = true;
              }
              p.flipActive = false;
              p.flipProgress = 0;
              p.flipAngle = 0;
            }
            if (p.spinActive) {
              if (p.spinProgress >= 0.62 || p.spinProgress <= 0.18) {
                if (p.spinProgress >= 0.62) p.air360s++;
              } else {
                badCrash = true;
              }
              p.spinActive = false;
              p.spinProgress = 0;
              p.spinAngle = 0;
            }

            if (badCrash) {
              this._wipeOutPlayer('BOTCHED LANDING!');
            } else {
              // Award landed trick combo!
              const totalTricks = p.airBackflips + p.air360s;
              if (totalTricks > 0) {
                this.totalBackflips += p.airBackflips;
                this.total360s += p.air360s;
                let pts = p.airBackflips * 500 + p.air360s * 500;
                if (totalTricks >= 2) pts = Math.round(pts * 1.45);
                this.game.addScore(pts);
                p.boostTimer = 1.65;
                p.vx = Math.min(760, p.vx + 135);
                // Stylish reward: instant full pistol reload + slight armor recovery!
                p.ammo = p.maxAmmo;
                p.reloadTimer = 0;
                p.armor = Math.min(100, p.armor + 8);
                WP.audio.playTrickLand(totalTricks);
                this.game.shake.add(4.5);

                let bannerTxt = `CLEAN LANDING +${pts}`;
                if (p.airBackflips > 0 && p.air360s > 0) bannerTxt = `BACKFLIP + 360 COMBO! +${pts}`;
                else if (p.airBackflips >= 2) bannerTxt = `DOUBLE BACKFLIP! +${pts}`;
                else if (p.air360s >= 2) bannerTxt = `720 SPIN! +${pts}`;
                this.popups.add(p.x, p.y - 68, bannerTxt, '#8ef5b3', 20);
                this.particles.burst(p.x, p.y, 22, {
                  colors: ['#ffffff', '#6ce3ff', '#f5b942'], speedMin: 70, speedMax: 240
                });
              } else {
                // Normal landing powder burst
                this.particles.burst(p.x, p.y, 10, {
                  colors: ['#ffffff', '#d4f1ff'], speedMin: 40, speedMax: 140
                });
              }
              p.airBackflips = 0;
              p.air360s = 0;
            }
          }
        }

        // Check Rock Obstacles
        for (let i = 0; i < this.rocks.length; i++) {
          const rk = this.rocks[i];
          if (rk.hit) continue;
          const ry = this.getTerrainY(rk.x) - rk.r * 0.45;
          if (dist(p.x, p.y - 12, rk.x, ry) < rk.r + 14) {
            rk.hit = true;
            this._wipeOutPlayer('CLIPPED A ROCK!');
          }
        }

        // Check Extraction LZ arrival!
        if (p.x >= this.courseLength) {
          this.finished = true;
          this.finishTimer = 2.1;
          this.game.addScore(1000);
          WP.audio.playVictory();
          this.popups.add(p.x, p.y - 80, 'EXTRACTION REACHED! +1000', '#f5b942', 24);
          this.game.showRadio('ARMY CHOPPER // EVAC-1', 'Package on board! Lifting off from White Peak—outstanding work, soldier!');
        }
      }

      // Decay trick ribbon trail
      for (let i = p.trickTrail.length - 1; i >= 0; i--) {
        p.trickTrail[i].life -= dt;
        if (p.trickTrail[i].life <= 0) p.trickTrail.splice(i, 1);
      }

      // ===========================
      // ENEMY SKI PURSUERS AI
      // ===========================
      if (!this.finished) {
        // Spawn fresh chasing ski troopers as you race down the mountain!
        const maxActive = p.x > 11000 ? 2 : 1;
        if (this.pursuers.length === 0 && p.x < this.courseLength - 1800) {
          this.nextReinforceDist = Math.min(this.nextReinforceDist, p.x + 1150);
        }
        if (p.x >= this.nextReinforceDist && this.pursuers.length < maxActive && p.x < this.courseLength - 1500) {
          const tier = p.x > 14000 ? 2 : (p.x > 6000 ? 1 : 0);
          this._spawnPursuer(-rand(360, 480), tier);
          this.nextReinforceDist = p.x + rand(2500, 3400);
          if (this.totalKills === 1) {
            this.game.showRadio('ARMY HQ // RADAR', 'More enemy ski troopers dropping onto the slope behind you—keep moving!');
          }
        }
      }

      for (let i = this.pursuers.length - 1; i >= 0; i--) {
        const e = this.pursuers[i];
        e.polePhase += dt * 9;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - rawDt);
        if (e.staggerTimer > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);

        if (this.finished) {
          // Pursuers peel off at extraction LZ
          e.vx = lerp(e.vx, 120, dt * 3);
        } else {
          // Smooth rubber-banding to keep enemy skier actively chasing behind you in combat range!
          const gap = p.x - e.x;
          const desired = e.desiredGap + (i * 85);
          const catchup = (gap - desired) * 2.1;
          const targetVx = clamp(p.vx + catchup, 260, 820) * (e.staggerTimer > 0 ? 0.72 : 1);
          e.vx = lerp(e.vx, targetVx, 1 - Math.exp(-4.5 * dt));
        }

        const prevEX = e.x;
        e.x += e.vx * dt;
        const groundY = this.getTerrainY(e.x);

        if (e.grounded) {
          // Auto-jump rocks and ski ramps just like a real ski trooper!
          const rampLip = this.ramps.find(r => prevEX <= r.x && e.x >= r.x - 12);
          const rockAhead = this.rocks.find(rk => rk.x - e.x > 18 && rk.x - e.x < 75);
          if (rampLip) {
            e.grounded = false;
            e.vy = -470;
            e.y = groundY - 4;
          } else if (rockAhead) {
            e.grounded = false;
            e.vy = -340;
            e.y = groundY - 4;
          } else {
            e.y = groundY;
            e.vy = 0;
            e.angle = this.getTerrainAngle(e.x);
          }

          if (Math.random() < 0.35) {
            this.particles.spawn({
              x: e.x - 10, y: e.y - 2,
              vx: e.vx * 0.2 - rand(30, 80), vy: -rand(25, 65),
              gravity: 300, size: rand(2, 4), color: '#dceeff', life: 0.3
            });
          }
        } else {
          e.vy += 860 * dt;
          e.y += e.vy * dt;
          if (e.y >= groundY && e.vy > 0) {
            e.y = groundY;
            e.grounded = true;
            e.vy = 0;
          }
        }

        // Enemy shooting logic (clear red laser telegraph -> tracer shot!)
        if (!this.finished && e.staggerTimer <= 0 && (p.x - e.x) < 560 && (p.x - e.x) > 90) {
          if (e.telegraphTimer > 0) {
            e.telegraphTimer -= dt;
            if (e.telegraphTimer <= 0) {
              // Fire enemy tracer round aimed slightly ahead of player
              const ang = Math.atan2((p.y - 26) - (e.y - 26), p.x - e.x) + rand(-0.045, 0.045);
              WP.audio.playEnemyShot();
              this.enemyBullets.push({
                x: e.x + 14,
                y: e.y - 26,
                vx: Math.cos(ang) * 920 + e.vx * 0.45,
                vy: Math.sin(ang) * 920,
                life: 1.2
              });
              e.fireTimer = rand(2.3, 3.6);
            }
          } else {
            e.fireTimer -= dt;
            if (e.fireTimer <= 0) {
              e.telegraphTimer = 0.65; // Crisp red warning beam before firing!
            }
          }
        }
      }

      // Ragdoll wiped-out pursuers tumbling behind!
      for (let i = this.wipedPursuers.length - 1; i >= 0; i--) {
        const wE = this.wipedPursuers[i];
        wE.life -= dt;
        wE.x += wE.vx * dt;
        wE.vy += 820 * dt;
        wE.y += wE.vy * dt;
        wE.rot += wE.vRot * dt;
        const gy = this.getTerrainY(wE.x);
        if (wE.y > gy) {
          wE.y = gy;
          wE.vy = -Math.abs(wE.vy) * 0.35;
          wE.vx *= 0.86;
          this.particles.burst(wE.x, wE.y, 4, { colors: ['#ffffff', '#cceeff'], speedMin: 30, speedMax: 100 });
        }
        if (wE.life <= 0) this.wipedPursuers.splice(i, 1);
      }

      // ===========================
      // PLAYER PISTOL BULLETS
      // ===========================
      for (let i = this.playerBullets.length - 1; i >= 0; i--) {
        const b = this.playerBullets[i];
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        let remove = b.life <= 0 || b.y > this.getTerrainY(b.x) + 8;

        if (!remove) {
          for (let j = this.pursuers.length - 1; j >= 0; j--) {
            const e = this.pursuers[j];
            const dHead = dist(b.x, b.y, e.x, e.y - 38);
            const dBody = dist(b.x, b.y, e.x, e.y - 22);
            if (dHead < 17 || dBody < 25) {
              remove = true;
              const isHead = dHead < 17;
              e.hp -= (isHead || b.isTrickshot) ? 2 : 1;
              e.hitFlash = 0.16;
              e.staggerTimer = 0.45;
              e.telegraphTimer = 0; // Interrupts their shot!
              this.particles.burst(b.x, b.y, 12, {
                colors: ['#ff5c6c', '#ffd166', '#ffffff'], speedMin: 60, speedMax: 210
              });

              if (e.hp <= 0) {
                this.totalKills++;
                this.pursuers.splice(j, 1);
                this.wipedPursuers.push({
                  x: e.x, y: e.y - 14,
                  vx: e.vx * 0.45 - 120, vy: -240,
                  rot: 0, vRot: -9.5, life: 2.2
                });
                WP.audio.playEnemyDown();
                this.game.shake.add(7.5);
                this.particles.burst(e.x, e.y - 18, 22, {
                  colors: ['#ffffff', '#cceeff', '#ff5964'], speedMin: 70, speedMax: 260
                });

                if (b.isTrickshot) {
                  this.totalTrickshots++;
                  this.slowMoTimer = 0.36;
                  this.game.addScore(1000);
                  this.popups.add(e.x, e.y - 58, `★ ${b.trickLabel} TRICKSHOT! +1000`, '#f5b942', 22);
                } else if (isHead) {
                  this.game.addScore(550);
                  this.popups.add(e.x, e.y - 52, 'HEADSHOT! +550', '#ffcf66', 18);
                } else {
                  this.game.addScore(400);
                  this.popups.add(e.x, e.y - 52, 'PURSUER DOWN! +400', '#6ce3ff', 17);
                }
              } else {
                WP.audio.playEnemyHit();
                this.popups.add(e.x, e.y - 48, 'HIT!', '#ffd166', 14);
              }
              break;
            }
          }
        }
        if (remove) this.playerBullets.splice(i, 1);
      }

      // ===========================
      // ENEMY BULLETS
      // ===========================
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const eb = this.enemyBullets[i];
        eb.life -= dt;
        eb.x += eb.vx * dt;
        eb.y += eb.vy * dt;
        let remove = eb.life <= 0 || eb.y > this.getTerrainY(eb.x) + 8;

        if (!remove && dist(eb.x, eb.y, p.x, p.y - 24) < 22) {
          remove = true;
          this._damagePlayer(16, 'SHOT BY PURSUER!');
        }
        if (remove) this.enemyBullets.splice(i, 1);
      }

      // Smooth dynamic camera: keeps player ~57% from left so chasing enemy skiers on the left have tons of room!
      const goalCamX = p.x - w * 0.57;
      const goalCamY = p.y - h * 0.54;
      this.camX = lerp(this.camX, goalCamX, 1 - Math.exp(-8.5 * rawDt));
      this.camY = lerp(this.camY, goalCamY, 1 - Math.exp(-6.5 * rawDt));

      this.particles.update(dt);
      this.popups.update(dt);

      // Update HUD
      const pct = clamp((p.x / this.courseLength) * 100, 0, 100);
      const remainMeters = Math.max(0, Math.round((this.courseLength - p.x) / 10));
      this.game.updateProgress(pct, remainMeters > 0 ? `${remainMeters}m TO CHOPPER` : 'EXTRACTION LZ!');
      this.game.updateHealth(p.armor);
      const kmh = Math.round(p.vx * 0.145);
      this.game.updateSkiUI(p.ammo, p.maxAmmo, p.reloadTimer > 0, kmh, this.pursuers.length);
    }

    draw(ctx, w, h) {
      // 1. Crisp alpine sky & multi-layer parallax snow peaks
      drawAlpineSky(ctx, w, h, 0.72);
      drawMountainRange(ctx, w, h, this.camX * 0.08, h * 0.56, h * 0.34, 160, 17, '#193554', 'rgba(225,244,255,0.24)');
      drawMountainRange(ctx, w, h, this.camX * 0.18, h * 0.72, h * 0.28, 125, 43, '#10253d', 'rgba(182,226,255,0.26)');

      ctx.save();
      ctx.translate(-this.camX, -this.camY);

      // 2. Background Pine Trees standing along the upper slope ridge
      const viewL = this.camX - 120;
      const viewR = this.camX + w + 120;
      for (let i = 0; i < this.bgTrees.length; i++) {
        const tr = this.bgTrees[i];
        if (tr.x < viewL || tr.x > viewR) continue;
        const ty = this.getTerrainY(tr.x) + tr.depthOffset;
        drawPineTree(ctx, tr.x, ty, tr.scale, '#153149', '#e3f4ff');
      }

      // 3. Draw Kicker Ramp Structural Struts & Alpine Jump Flags
      for (let i = 0; i < this.ramps.length; i++) {
        const r = this.ramps[i];
        if (r.x + 120 < viewL || r.x - r.width - 80 > viewR) continue;
        const lipY = this.getTerrainY(r.x);
        const baseY = this.getTerrainY(r.x + 35);

        // Wooden ramp frame edge beneath snow lip
        ctx.fillStyle = '#4c382a';
        ctx.beginPath();
        ctx.moveTo(r.x - 14, lipY + 2);
        ctx.lineTo(r.x + 10, lipY + 2);
        ctx.lineTo(r.x + 10, baseY + 30);
        ctx.lineTo(r.x - 14, baseY + 30);
        ctx.closePath();
        ctx.fill();

        // Bright orange-gold alpine jump flag pole!
        ctx.strokeStyle = '#eef6fc';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(r.x - 16, lipY);
        ctx.lineTo(r.x - 16, lipY - 58);
        ctx.stroke();

        ctx.fillStyle = r.big ? '#f5b942' : '#ff5e4d';
        ctx.beginPath();
        ctx.moveTo(r.x - 16, lipY - 58);
        ctx.lineTo(r.x + 14, lipY - 48 + Math.sin(this.time * 10 + i) * 3);
        ctx.lineTo(r.x - 16, lipY - 36);
        ctx.closePath();
        ctx.fill();

        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.fillStyle = r.big ? '#ffe082' : '#ffb8ad';
        ctx.textAlign = 'center';
        ctx.fillText(r.big ? 'FINAL JUMP!' : 'JUMP', r.x - 6, lipY - 66);
      }

      // 4. Draw Continuous Snow Mountain Slope Surface
      const step = 16;
      const startX = Math.floor((this.camX - 40) / step) * step;
      const endX = this.camX + w + 80;

      // Deep glacial mountain body fill
      const slopeGrad = ctx.createLinearGradient(0, this.camY, 0, this.camY + h + 220);
      slopeGrad.addColorStop(0, '#eef9ff');
      slopeGrad.addColorStop(0.28, '#cbe7f7');
      slopeGrad.addColorStop(0.7, '#75a8cc');
      slopeGrad.addColorStop(1, '#254a6b');

      ctx.fillStyle = slopeGrad;
      ctx.beginPath();
      ctx.moveTo(startX, this.camY + h + 300);
      for (let x = startX; x <= endX; x += step) {
        ctx.lineTo(x, this.getTerrainY(x));
      }
      ctx.lineTo(endX, this.camY + h + 300);
      ctx.closePath();
      ctx.fill();

      // Bright sunlit snow crust rim along top of slope
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let x = startX; x <= endX; x += step) {
        const y = this.getTerrainY(x);
        if (x === startX) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Subtle subsurface glacial blue shadow line beneath crust
      ctx.strokeStyle = 'rgba(98, 174, 218, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = startX; x <= endX; x += step) {
        const y = this.getTerrainY(x) + 8;
        if (x === startX) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 5. Draw Rocks on Slope
      for (let i = 0; i < this.rocks.length; i++) {
        const rk = this.rocks[i];
        if (rk.x < viewL || rk.x > viewR) continue;
        const ry = this.getTerrainY(rk.x);
        ctx.save();
        ctx.translate(rk.x, ry);
        ctx.fillStyle = '#303c4a';
        ctx.beginPath();
        ctx.moveTo(-rk.r, 6);
        ctx.lineTo(-rk.r * 0.65, -rk.r * 0.82);
        ctx.lineTo(rk.r * 0.15, -rk.r * 1.02);
        ctx.lineTo(rk.r * 0.85, -rk.r * 0.55);
        ctx.lineTo(rk.r, 6);
        ctx.closePath();
        ctx.fill();
        // Snow cap on top of rock
        ctx.fillStyle = '#eaf7ff';
        ctx.beginPath();
        ctx.moveTo(-rk.r * 0.55, -rk.r * 0.68);
        ctx.lineTo(rk.r * 0.15, -rk.r * 1.02);
        ctx.lineTo(rk.r * 0.6, -rk.r * 0.58);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 6. ARMY EXTRACTION ZONE & HELICOPTER (at courseLength)
      if (this.courseLength + 400 > viewL) {
        this._drawExtractionLZ(ctx);
      }

      // 7. Trick Ribbon Trail behind player
      const trail = this.player.trickTrail;
      if (trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1];
          const b = trail[i];
          ctx.strokeStyle = b.color;
          ctx.globalAlpha = clamp(b.life / 0.36, 0, 1) * 0.72;
          ctx.lineWidth = 7 * (b.life / 0.36);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 8. Draw Wiped-out Tumbling Pursuers
      for (let i = 0; i < this.wipedPursuers.length; i++) {
        const wE = this.wipedPursuers[i];
        ctx.save();
        ctx.translate(wE.x, wE.y);
        ctx.rotate(wE.rot);
        ctx.globalAlpha = clamp(wE.life, 0, 1);
        ctx.fillStyle = '#262f3b';
        ctx.fillRect(-10, -14, 20, 22);
        ctx.fillStyle = '#ff4b5c';
        ctx.beginPath();
        ctx.arc(0, -18, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 9. Draw Active Chasing Enemy Ski Pursuers
      for (let i = 0; i < this.pursuers.length; i++) {
        this._drawPursuer(ctx, this.pursuers[i]);
      }

      // 10. Draw Player Army Sniper Skier (with full Backflip + 3D-projected 360 Spin + Aimed Pistol!)
      this._drawPlayerSkier(ctx);

      // 11. Draw Bullets & Tracers
      ctx.save();
      this.playerBullets.forEach(b => {
        ctx.strokeStyle = '#ffea8a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.032, b.y - b.vy * 0.032);
        ctx.stroke();
      });
      this.enemyBullets.forEach(eb => {
        ctx.strokeStyle = '#ff4d5c';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(eb.x, eb.y);
        ctx.lineTo(eb.x - eb.vx * 0.035, eb.y - eb.vy * 0.035);
        ctx.stroke();
      });
      ctx.restore();

      // 12. Particles & Floating Popups
      this.particles.draw(ctx, 0, 0);
      this.popups.draw(ctx, 0, 0);

      ctx.restore();

      // 13. Fast blowing mountain snow streaks + speed lines during boost
      this.game.snow.draw(ctx, w, h, 0.72, -16 - (this.player.boostTimer > 0 ? 14 : 0));

      // Airborne trick prompt on first 2 jumps so player immediately nails Backflip & 360!
      if (!this.player.grounded && this.jumpsCount <= 3 && !this.finished) {
        ctx.save();
        ctx.fillStyle = 'rgba(8, 20, 34, 0.82)';
        ctx.strokeStyle = 'rgba(108, 227, 255, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(w * 0.5 - 165, 86, 330, 32, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e7f8ff';
        ctx.font = '800 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('AIRBORNE!  [Q / A] BACKFLIP   •   [E / D] 360 SPIN', w * 0.5, 106);
        ctx.restore();
      }

      // Pistol tactical aim cursor
      if (!this.finished) {
        const mx = this.game.mouse.x;
        const my = this.game.mouse.y;
        ctx.save();
        ctx.strokeStyle = this.player.reloadTimer > 0 ? '#ffd166' : '#6ce3ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mx, my, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(mx - 18, my); ctx.lineTo(mx - 7, my);
        ctx.moveTo(mx + 7, my); ctx.lineTo(mx + 18, my);
        ctx.moveTo(mx, my - 18); ctx.lineTo(mx, my - 7);
        ctx.moveTo(mx, my + 7); ctx.lineTo(mx, my + 18);
        ctx.stroke();
        ctx.restore();
      }

      if (this.hitFlash > 0) {
        ctx.fillStyle = `rgba(255, 55, 70, ${this.hitFlash * 0.48})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    _drawPlayerSkier(ctx) {
      const p = this.player;
      ctx.save();
      ctx.translate(p.x, p.y);

      if (p.invuln > 0 && Math.floor(this.time * 16) % 2 === 0) {
        ctx.globalAlpha = 0.65;
      }

      // Shadow projected onto snow directly below player
      const groundY = this.getTerrainY(p.x);
      const airH = Math.max(0, groundY - p.y);
      ctx.save();
      ctx.translate(0, airH);
      ctx.fillStyle = `rgba(14, 38, 60, ${clamp(0.32 - airH * 0.001, 0.08, 0.32)})`;
      ctx.beginPath();
      ctx.ellipse(0, 2, clamp(24 - airH * 0.04, 10, 24), 5, p.slopeAngle, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Rotate for terrain slope + Backflip pitch rotation!
      ctx.translate(0, -24);
      ctx.rotate(p.grounded ? p.visualAngle : (p.visualAngle * 0.35 + p.flipAngle));
      if (p.crashTimer > 0) {
        ctx.rotate(Math.sin(this.time * 24) * 0.7 + 0.8);
      }

      // 3D Horizontal 360 Spin Projection!
      const spinCos = Math.cos(p.spinAngle);
      const spinSin = Math.sin(p.spinAngle);
      const facingScaleX = Math.abs(spinCos) < 0.18 ? (spinCos >= 0 ? 0.18 : -0.18) : spinCos;
      const showingBack = spinSin < -0.15;

      // Glowing 360 vortex ring while spinning!
      if (p.spinActive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(108, 227, 255, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(0, 4, 34, 11, 0, p.spinAngle, p.spinAngle + Math.PI * 1.35);
        ctx.stroke();
        ctx.restore();
      }

      // Golden Backflip tuck halo
      if (p.flipActive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 185, 66, 0.85)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 1.4);
        ctx.stroke();
        ctx.restore();
      }

      // Skis (3D foreshortened horizontally during 360 spin!)
      const skiHalfLen = 28 * Math.max(0.28, Math.abs(spinCos));
      const skiSepY = 4 + Math.abs(spinSin) * 5;
      const crouchY = p.crouch * 5 + (p.flipActive ? -5 : 0);

      ctx.save();
      ctx.translate(0, 22 - crouchY * 0.2);
      // Far ski & near ski
      [-1, 1].forEach(side => {
        const sy = side === -1 ? -skiSepY * 0.35 : skiSepY * 0.35;
        ctx.fillStyle = side === -1 ? '#172533' : '#243a4f';
        ctx.beginPath();
        ctx.roundRect(-skiHalfLen, sy - 2, skiHalfLen * 2, 4.5, 2);
        ctx.fill();
        // Curved upturned ski tip
        const tipDir = spinCos >= 0 ? 1 : -1;
        ctx.strokeStyle = '#f5b942';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(tipDir * (skiHalfLen - 3), sy);
        ctx.quadraticCurveTo(tipDir * (skiHalfLen + 5), sy - 2, tipDir * (skiHalfLen + 7), sy - 7);
        ctx.stroke();
      });
      ctx.restore();

      // Articulated Skier Body (scaled along X by facingScaleX for real 360 turnaround!)
      ctx.save();
      ctx.scale(facingScaleX, 1);

      // Bent athletic skiing legs (snow camo pants)
      ctx.strokeStyle = '#d3e4ef';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, 4 + crouchY);
      ctx.lineTo(7, 13 + crouchY * 0.4);
      ctx.lineTo(-2, 22);
      ctx.stroke();
      // Army boot
      ctx.fillStyle = '#222b33';
      ctx.fillRect(-7, 18, 12, 6);

      // Slung Sniper Rifle on Back (iconic continuity from Act 1 & Act 2!)
      ctx.save();
      ctx.translate(-9, -6 + crouchY);
      ctx.rotate(-0.55);
      ctx.fillStyle = '#1b242d';
      ctx.fillRect(-2.5, -24, 5, 44);
      ctx.fillStyle = '#3a4b5c';
      ctx.fillRect(2, -10, 4.5, 11);
      ctx.restore();

      // Army Arctic Camo Jacket + Olive Tactical Vest
      ctx.fillStyle = showingBack ? '#50644d' : '#ebf5fb';
      ctx.strokeStyle = '#8fa9bc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-10, -14 + crouchY, 20, 22, 6);
      ctx.fill();
      ctx.stroke();
      if (!showingBack) {
        ctx.fillStyle = '#536850'; // Olive Army vest front
        ctx.fillRect(-6, -11 + crouchY, 13, 14);
        ctx.fillStyle = '#f5b942';
        ctx.fillRect(-2, -7 + crouchY, 6, 3);
      }

      // Fluttering golden-tan Army neck scarf
      ctx.strokeStyle = '#e5a93c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-4, -14 + crouchY);
      ctx.quadraticCurveTo(-18, -16 + Math.sin(this.time * 18) * 5, -30, -12 + Math.cos(this.time * 15) * 6);
      ctx.stroke();

      // Helmet + Snow Goggles
      ctx.fillStyle = '#dceaf3';
      ctx.strokeStyle = '#6f8799';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(2, -22 + crouchY, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!showingBack) {
        ctx.fillStyle = '#1b2836';
        ctx.fillRect(5, -25 + crouchY, 7, 5.5);
        ctx.fillStyle = '#6ce3ff';
        ctx.fillRect(7, -24 + crouchY, 4.5, 3.5);
      }

      ctx.restore(); // End horizontal 360 body scale

      // Dynamic Aimed Pistol Arm (always aims accurately at cursor / chasing skiers!)
      const localAim = p.aimAngle - (p.grounded ? p.visualAngle : (p.visualAngle * 0.35 + p.flipAngle));
      ctx.save();
      ctx.translate(0, -6 + crouchY);
      ctx.rotate(localAim);
      // Extended arm in snow-camo sleeve
      ctx.strokeStyle = '#e2f0f8';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(17, 0);
      ctx.stroke();
      // Army M17 Tactical Pistol
      ctx.fillStyle = '#1e2730';
      ctx.fillRect(15, -3.5, 13, 5);
      ctx.fillStyle = '#a08758'; // Coyote tan pistol grip
      ctx.fillRect(15, 0.5, 4.5, 6);

      // Subtle tactical pistol laser sight
      if (p.reloadTimer <= 0 && !this.finished) {
        ctx.strokeStyle = 'rgba(108, 227, 255, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(28, -1);
        ctx.lineTo(135, -1);
        ctx.stroke();
      }

      // Pistol Muzzle Flash
      if (p.muzzleFlash > 0) {
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath();
        ctx.moveTo(28, -1);
        ctx.lineTo(44, -7);
        ctx.lineTo(39, -1);
        ctx.lineTo(46, 5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    }

    _drawPursuer(ctx, e) {
      ctx.save();
      ctx.translate(e.x, e.y);

      // Ground shadow
      const gy = this.getTerrainY(e.x);
      ctx.fillStyle = 'rgba(14, 38, 60, 0.26)';
      ctx.beginPath();
      ctx.ellipse(0, gy - e.y + 2, 20, 4.5, e.angle, 0, Math.PI * 2);
      ctx.fill();

      // Red Aim Telegraph Laser right before Enemy Skier fires!
      if (e.telegraphTimer > 0) {
        const blink = 0.45 + 0.55 * Math.sin(this.time * 32);
        ctx.strokeStyle = `rgba(255, 64, 80, ${blink})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(14, -28);
        ctx.lineTo(this.player.x - e.x, (this.player.y - 26) - (e.y - 28));
        ctx.stroke();
      }

      ctx.rotate(e.angle);

      // Dark tactical skis
      ctx.fillStyle = '#191f26';
      ctx.fillRect(-26, -3, 52, 4);
      ctx.fillStyle = '#ff4757';
      ctx.fillRect(16, -4, 10, 3);

      // Ski pole pumping
      const poleSw = Math.sin(e.polePhase) * 9;
      ctx.strokeStyle = '#6d7e8f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, -22);
      ctx.lineTo(-14 + poleSw, -2);
      ctx.stroke();

      // Legs
      ctx.strokeStyle = '#202933';
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-3, -18);
      ctx.lineTo(6, -10);
      ctx.lineTo(-2, -2);
      ctx.stroke();

      // Dark Enemy Alpine Commando Jacket
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : (e.tier >= 2 ? '#3d1c26' : '#25313d');
      ctx.beginPath();
      ctx.roundRect(-9, -36, 19, 21, 5);
      ctx.fill();
      // Crimson enemy stripe
      ctx.fillStyle = '#e53e4e';
      ctx.fillRect(-4, -32, 11, 4);

      // Dark helmet + menacing glowing crimson goggles
      ctx.fillStyle = '#1c242c';
      ctx.beginPath();
      ctx.arc(2, -43, 8.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff4254';
      ctx.fillRect(5, -46, 6.5, 4.5);

      // Enemy SMG / Pistol pointed forward at you!
      ctx.fillStyle = '#151b22';
      ctx.fillRect(8, -30, 17, 4.5);

      // Subtle Health Bar above pursuer
      ctx.rotate(-e.angle);
      const bw = 32;
      ctx.fillStyle = 'rgba(10, 18, 28, 0.72)';
      ctx.fillRect(-bw * 0.5, -62, bw, 5);
      ctx.fillStyle = '#ff4f5e';
      ctx.fillRect(-bw * 0.5 + 1, -61, (bw - 2) * (e.hp / e.maxHp), 3);

      ctx.restore();
    }

    _drawExtractionLZ(ctx) {
      const lx = this.courseLength + 120;
      const ly = this.getTerrainY(lx);

      ctx.save();
      ctx.translate(lx, ly);

      // Green landing pad markings
      ctx.fillStyle = '#2d4035';
      ctx.fillRect(-130, -4, 260, 10);
      ctx.fillStyle = '#57f287';
      ctx.fillRect(-115, -4, 230, 3);

      // Green smoke flare plume rising
      for (let i = 0; i < 6; i++) {
        const p = (this.time * 0.8 + i * 0.17) % 1;
        ctx.fillStyle = `rgba(87, 242, 135, ${(1 - p) * 0.42})`;
        ctx.beginPath();
        ctx.arc(-105 - p * 45, -10 - p * 125, 10 + p * 26, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hovering Army Extraction Helicopter!
      const hoverY = -42 + Math.sin(this.time * 4.5) * 6;
      ctx.save();
      ctx.translate(30, hoverY);

      // Landing skids
      ctx.strokeStyle = '#263029';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-42, 34); ctx.lineTo(42, 34);
      ctx.moveTo(-24, 16); ctx.lineTo(-28, 34);
      ctx.moveTo(22, 16); ctx.lineTo(26, 34);
      ctx.stroke();

      // Tail boom & tail rotor
      ctx.fillStyle = '#485c44';
      ctx.fillRect(36, -10, 74, 12);
      ctx.fillRect(98, -28, 12, 24);
      ctx.strokeStyle = '#d7ecfa';
      ctx.lineWidth = 2.5;
      const tailRot = Math.sin(this.time * 36) * 14;
      ctx.beginPath();
      ctx.moveTo(106, -24 - tailRot); ctx.lineTo(106, -24 + tailRot);
      ctx.stroke();

      // Fuselage (Army olive-drab with gold star!)
      ctx.fillStyle = '#4e6349';
      ctx.strokeStyle = '#293626';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-56, -22, 102, 42, 18);
      ctx.fill();
      ctx.stroke();

      // Cockpit canopy
      ctx.fillStyle = '#6ec6e8';
      ctx.beginPath();
      ctx.roundRect(-52, -16, 32, 18, 8);
      ctx.fill();

      // Open troop bay + Army gold star emblem on fuselage
      ctx.fillStyle = '#1e281d';
      ctx.fillRect(-10, -12, 32, 24);
      ctx.fillStyle = '#f5b942';
      ctx.font = '900 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('★ US ARMY', 68, -1);

      // Spinning main rotor blur
      const rotorW = 92 * (0.45 + 0.55 * Math.abs(Math.sin(this.time * 34)));
      ctx.strokeStyle = '#d4ebf7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-rotorW, -32);
      ctx.lineTo(rotorW, -32);
      ctx.stroke();
      ctx.fillStyle = '#222b24';
      ctx.fillRect(-5, -32, 10, 12);

      ctx.restore();

      // Extraction sign
      ctx.fillStyle = '#8ef5b3';
      ctx.font = '900 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('▼ ARMY EXTRACTION LZ ▼', 0, -135);

      ctx.restore();
    }
  }

  WP.Act3Ski = Act3Ski;
})(window.WhitePeak);
