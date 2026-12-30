window.WhitePeak = window.WhitePeak || {};

(function (WP) {
  const { clamp, lerp, dist, rand, solveIK2, ParticleSystem, FloatingTextSystem } = WP.utils;
  const { drawAlpineSky, drawMountainRange } = WP.renderer;

  class Act1Climb {
    constructor(game) {
      this.game = game;
      this.particles = new ParticleSystem();
      this.popups = new FloatingTextSystem();
      this.reset();
    }

    reset() {
      this.wallHalfW = 265;
      this.startY = 1780;
      this.summitY = 0;
      this.reachRadius = 158;

      this.time = 0;
      this.finished = false;
      this.finishTimer = 0;
      this.swingsMade = 0;
      this.armor = 100;
      this.stamina = 100;
      this.slipTimer = 0;
      this.hitFlash = 0;

      // Climber state in wall-local coords (x in [-wallHalfW, wallHalfW], y from startY down to summitY)
      this.torso = { x: 0, y: this.startY - 85, vx: 0, vy: 0 };
      this.hands = {
        left: {
          x: -44, y: this.startY - 145,
          anchored: true, surface: 'solid', brittleTimer: 0,
          swinging: false, swingT: 0, startX: -44, startY: this.startY - 145,
          targetX: -44, targetY: this.startY - 145, targetSurface: 'solid'
        },
        right: {
          x: 44, y: this.startY - 135,
          anchored: true, surface: 'solid', brittleTimer: 0,
          swinging: false, swingT: 0, startX: 44, startY: this.startY - 135,
          targetX: 44, targetY: this.startY - 135, targetSurface: 'solid'
        }
      };
      this.feet = {
        left: { x: -24, y: this.startY - 12 },
        right: { x: 24, y: this.startY - 18 }
      };
      this.nextHand = 'left';

      // Keyboard virtual aim offset relative to torso
      this.kbAimX = 0;
      this.kbAimY = -120;
      this.usingKeyboardAim = false;

      // Camera
      this.camY = this.torso.y - 40;

      // Hazards & features
      this.rocks = [];
      this.brittleZones = [];
      this.ledges = [];
      this.cracks = [];
      this.icicles = [];
      this.icicleCooldown = 3.2;

      this.particles.clear();
      this.popups.clear();
      this._generateWall();
    }

    _generateWall() {
      // Snow ledges every ~430px
      const ledgeYs = [1320, 880, 440];
      ledgeYs.forEach((ly, i) => {
        const lx = (i % 2 === 0 ? -95 : 95) + rand(-30, 30);
        this.ledges.push({
          x: lx,
          y: ly,
          w: 150,
          h: 28,
          used: false
        });
      });

      // Procedural bare granite rock patches — always leave plenty of solid ice corridors!
      for (let bandY = 1580; bandY >= 150; bandY -= 165) {
        // Avoid overlapping ledges closely
        if (ledgeYs.some(ly => Math.abs(ly - bandY) < 70)) continue;

        const count = bandY < 1200 ? 2 : 1;
        // Pick a safe corridor center X that rocks must stay away from
        const safeCorridorX = Math.sin(bandY * 0.005) * 145;

        for (let c = 0; c < count; c++) {
          let rx = rand(-this.wallHalfW + 55, this.wallHalfW - 55);
          if (Math.abs(rx - safeCorridorX) < 92) {
            rx = safeCorridorX + (rx < safeCorridorX ? -105 : 105);
            rx = clamp(rx, -this.wallHalfW + 52, this.wallHalfW - 52);
          }
          if (Math.abs(rx - safeCorridorX) < 76) continue;

          const rw = rand(56, 92);
          const rh = rand(38, 64);
          // Build jagged polygon vertices
          const pts = [];
          const verts = 8;
          for (let v = 0; v < verts; v++) {
            const ang = (v / verts) * Math.PI * 2;
            const radX = rw * (0.42 + Math.random() * 0.22);
            const radY = rh * (0.42 + Math.random() * 0.22);
            pts.push({ x: Math.cos(ang) * radX, y: Math.sin(ang) * radY });
          }
          this.rocks.push({ x: rx, y: bandY + rand(-24, 24), rx: rw * 0.5, ry: rh * 0.5, pts });
        }

        // Add 1 brittle cracked-ice patch per band (off the main safe center slightly)
        const bx = clamp(safeCorridorX + (Math.random() < 0.5 ? -95 : 95), -this.wallHalfW + 60, this.wallHalfW - 60);
        if (!this.rocks.some(r => dist(r.x, r.y, bx, bandY) < 75)) {
          this.brittleZones.push({
            x: bx,
            y: bandY + rand(-35, 35),
            r: rand(34, 48),
            shattered: false,
            crackSeed: Math.random() * 100
          });
        }
      }

      // Decorative glacial ice facets & striations
      for (let i = 0; i < 120; i++) {
        this.cracks.push({
          x: rand(-this.wallHalfW + 14, this.wallHalfW - 14),
          y: rand(40, this.startY),
          len: rand(24, 72),
          ang: rand(-0.7, 0.7),
          alpha: rand(0.12, 0.32)
        });
      }
    }

    enter() {
      this.reset();
      WP.audio.setWind(0.32, 410);
      this.game.setHUD({
        actBadge: 'ACT I',
        actName: 'ICE WALL ASCENT',
        objective: 'Scale the glacier face to the summit snow ridge',
        progressLabel: 'ALTITUDE',
        vitalLabel: 'ARMOR',
        panel: 'climb',
        controls: [
          ['MOUSE + CLICK', 'Swing Ice Axe'],
          ['WASD / ARROWS + SPACE', 'Keyboard Climb'],
          ['BLUE ICE', 'Solid Grip'],
          ['LEDGES', 'Restore Stamina']
        ]
      });
      this.game.showBanner('ACT I', 'ICE WALL ASCENT', 'Use your twin ice axes to climb to the snow ridge overlooking Outpost K-7.');
      this.game.showRadio('ARMY HQ // OVERWATCH', 'Drop point confirmed at 2,800m. Use your ice tools on the blue glacier wall—avoid bare granite and falling icicles.');
    }

    getSurfaceAt(wx, wy) {
      if (wy <= this.summitY + 38) return { type: 'summit', obj: null };
      if (Math.abs(wx) > this.wallHalfW - 8) return { type: 'air', obj: null };

      // Check snow ledges first (generous grab)
      for (let i = 0; i < this.ledges.length; i++) {
        const l = this.ledges[i];
        if (wx >= l.x - l.w * 0.52 && wx <= l.x + l.w * 0.52 && wy >= l.y - 24 && wy <= l.y + 18) {
          return { type: 'ledge', obj: l };
        }
      }

      // Check bare granite rocks
      for (let i = 0; i < this.rocks.length; i++) {
        const r = this.rocks[i];
        const nx = (wx - r.x) / r.rx;
        const ny = (wy - r.y) / r.ry;
        if (nx * nx + ny * ny <= 1.0) {
          return { type: 'rock', obj: r };
        }
      }

      // Check brittle ice
      for (let i = 0; i < this.brittleZones.length; i++) {
        const b = this.brittleZones[i];
        if (b.shattered) continue;
        if (dist(wx, wy, b.x, b.y) <= b.r) {
          return { type: 'brittle', obj: b };
        }
      }

      return { type: 'solid', obj: null };
    }

    getAimPoint(w, h) {
      let wx, wy;
      if (this.usingKeyboardAim) {
        wx = this.torso.x + this.kbAimX;
        wy = this.torso.y + this.kbAimY;
      } else {
        const cx = w * 0.5;
        const cy = h * 0.54;
        wx = this.game.mouse.x - cx;
        wy = this.game.mouse.y - cy + this.camY;
      }

      // Clamp to climber reach radius
      const dx = wx - this.torso.x;
      const dy = wy - this.torso.y;
      const d = Math.hypot(dx, dy);
      if (d > this.reachRadius) {
        wx = this.torso.x + (dx / d) * this.reachRadius;
        wy = this.torso.y + (dy / d) * this.reachRadius;
      }
      // Keep inside wall edge horizontally for usability
      wx = clamp(wx, -this.wallHalfW + 14, this.wallHalfW - 14);
      wy = clamp(wy, this.summitY - 12, this.startY);
      return { wx, wy };
    }

    onMouseMove() {
      this.usingKeyboardAim = false;
    }

    onMouseDown(btn, w, h) {
      if (btn !== 0 || this.finished) return;
      this.attemptSwing(w, h);
    }

    onKeyDown(code, w, h) {
      if (this.finished) return;
      if (code === 'Space' || code === 'Enter') {
        this.attemptSwing(w, h);
      }
    }

    attemptSwing(w, h) {
      if (this.slipTimer > 0.15) return;
      const { wx, wy } = this.getAimPoint(w, h);

      // Pick which hand to swing: prefer alternating, unless target is strongly on one side and that hand isn't swinging
      let handKey = this.nextHand;
      const otherKey = handKey === 'left' ? 'right' : 'left';
      if (this.hands[handKey].swinging && !this.hands[otherKey].swinging) {
        handKey = otherKey;
      } else if (!this.hands.left.swinging && !this.hands.right.swinging) {
        // If aiming far left/right relative to torso, make crossing natural
        if (wx < this.torso.x - 65 && this.hands.right.anchored) handKey = 'left';
        else if (wx > this.torso.x + 65 && this.hands.left.anchored) handKey = 'right';
      }

      const hand = this.hands[handKey];
      const surf = this.getSurfaceAt(wx, wy);

      hand.swinging = true;
      hand.swingT = 0;
      hand.startX = hand.x;
      hand.startY = hand.y;
      hand.targetX = wx;
      hand.targetY = wy;
      hand.targetSurface = surf.type;
      hand.targetObj = surf.obj;
      hand.anchored = false;

      this.nextHand = handKey === 'left' ? 'right' : 'left';
    }

    _resolveAxeStrike(handKey, hand) {
      hand.swinging = false;
      hand.x = hand.targetX;
      hand.y = hand.targetY;
      const st = hand.targetSurface;

      if (st === 'rock' || st === 'air') {
        WP.audio.playIceAxeHit('rock');
        this.game.shake.add(5);
        this.particles.burst(hand.x, hand.y, 12, {
          colors: ['#ffd57a', '#ff8e3c', '#ffffff'],
          speedMin: 80, speedMax: 230, shape: 'spark', lifeMax: 0.35
        });
        this.popups.add(hand.x, hand.y - 16, 'ROCK! NO GRIP', '#ff6e7a', 14);
        // Bounce hand slightly back near shoulder
        hand.anchored = false;
        hand.x = lerp(this.torso.x, hand.targetX, 0.55);
        hand.y = lerp(this.torso.y, hand.targetY, 0.55);
        this.stamina = Math.max(0, this.stamina - 8);

        // If neither hand is anchored now, minor slip
        if (!this.hands.left.anchored && !this.hands.right.anchored) {
          this._triggerSlip('LOST GRIP!');
        }
        return;
      }

      // Good strike!
      hand.anchored = true;
      hand.surface = st;
      hand.brittleTimer = st === 'brittle' ? 1.35 : 0;
      hand.brittleObj = st === 'brittle' ? hand.targetObj : null;
      this.swingsMade++;

      if (st === 'brittle') {
        WP.audio.playIceAxeHit('brittle');
        this.game.shake.add(3);
        this.particles.burst(hand.x, hand.y, 10, {
          colors: ['#eefaff', '#b4e4ff', '#87c5eb'],
          speedMin: 50, speedMax: 170, shape: 'shard'
        });
        this.popups.add(hand.x, hand.y - 16, 'CRACKING ICE!', '#ffd166', 13);
      } else if (st === 'ledge') {
        WP.audio.playIceAxeHit('solid');
        this.game.shake.add(3);
        this.stamina = 100;
        this.particles.burst(hand.x, hand.y, 14, {
          colors: ['#ffffff', '#dcf4ff'], speedMin: 40, speedMax: 150
        });
        if (hand.targetObj && !hand.targetObj.used) {
          hand.targetObj.used = true;
          this.game.addScore(150);
          this.popups.add(hand.x, hand.y - 20, 'SNOW LEDGE! +150', '#8ef5b3', 16);
        }
      } else if (st === 'summit') {
        WP.audio.playIceAxeHit('solid');
        this.particles.burst(hand.x, hand.y, 18, {
          colors: ['#ffffff', '#a4ecff', '#f5b942'], speedMin: 60, speedMax: 210
        });
        this._completeClimb();
      } else {
        WP.audio.playIceAxeHit('solid');
        this.game.shake.add(2.8);
        this.stamina = clamp(this.stamina + 9, 0, 100);
        this.particles.burst(hand.x, hand.y, 12, {
          colors: ['#ffffff', '#9ae8ff', '#5cc5f0'],
          speedMin: 55, speedMax: 190, shape: 'shard'
        });
        // Small upward progress score
        if (hand.y < this.torso.y - 30) {
          this.game.addScore(15);
        }
      }
    }

    _triggerSlip(reason = 'SLIP!') {
      this.slipTimer = 0.48;
      this.hitFlash = 0.35;
      this.armor = Math.max(0, this.armor - 18);
      WP.audio.playPlayerHit();
      this.game.shake.add(11);
      this.popups.add(this.torso.x, this.torso.y - 35, reason, '#ff5f6d', 18);

      // Slide down ~90px and auto-arrest with crampons & axes
      const drop = Math.min(95, this.startY - 90 - this.torso.y);
      this.torso.y += drop;
      this.hands.left.y = this.torso.y - 52;
      this.hands.left.x = clamp(this.torso.x - 42, -this.wallHalfW + 25, this.wallHalfW - 25);
      this.hands.left.anchored = true;
      this.hands.left.surface = 'solid';
      this.hands.left.swinging = false;

      this.hands.right.y = this.torso.y - 46;
      this.hands.right.x = clamp(this.torso.x + 42, -this.wallHalfW + 25, this.wallHalfW - 25);
      this.hands.right.anchored = true;
      this.hands.right.surface = 'solid';
      this.hands.right.swinging = false;

      this.stamina = Math.max(55, this.stamina);
      this.particles.burst(this.torso.x, this.torso.y, 20, {
        colors: ['#ffffff', '#bdeeff'], speedMin: 70, speedMax: 220, shape: 'shard'
      });

      if (this.armor <= 0) {
        this.game.failMission('FELL FROM THE GLACIER', 'Your climbing gear failed on the sheer ice face. Avoid granite rock and falling icicles.');
      }
    }

    _completeClimb() {
      if (this.finished) return;
      this.finished = true;
      this.finishTimer = 1.45;
      this.game.stats.climbTime = this.time;
      this.game.addScore(500);
      WP.audio.playTrickLand(2);
      this.popups.add(this.torso.x, this.summitY - 12, 'SUMMIT REACHED! +500', '#f5b942', 22);
      this.game.showRadio('SNIPER // WHITE PEAK', 'Crested the glacier wall. Moving prone onto the summit snow patch—visual on Outpost K-7.');
    }

    update(dt, w, h) {
      this.time += dt;
      this.particles.update(dt);
      this.popups.update(dt);
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this.slipTimer > 0) this.slipTimer = Math.max(0, this.slipTimer - dt);

      if (this.finished) {
        // Pull climber smoothly onto the snow crest
        this.torso.y = lerp(this.torso.y, this.summitY - 12, dt * 4.5);
        this.camY = lerp(this.camY, this.summitY - 40, dt * 3.5);
        this.finishTimer -= dt;
        if (this.finishTimer <= 0) {
          this.game.startAct(2);
        }
        return;
      }

      // Keyboard aim control
      const keys = this.game.keys;
      let kx = 0, ky = 0;
      if (keys['KeyA'] || keys['ArrowLeft']) kx -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) kx += 1;
      if (keys['KeyW'] || keys['ArrowUp']) ky -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) ky += 1;
      if (kx !== 0 || ky !== 0) {
        this.usingKeyboardAim = true;
        const spd = 290;
        this.kbAimX += kx * spd * dt;
        this.kbAimY += ky * spd * dt;
        const d = Math.hypot(this.kbAimX, this.kbAimY);
        if (d > this.reachRadius) {
          this.kbAimX = (this.kbAimX / d) * this.reachRadius;
          this.kbAimY = (this.kbAimY / d) * this.reachRadius;
        }
      }

      // Update swinging hands
      ['left', 'right'].forEach(key => {
        const hand = this.hands[key];
        if (hand.swinging) {
          hand.swingT += dt / 0.14;
          if (hand.swingT >= 1) {
            this._resolveAxeStrike(key, hand);
          } else {
            const ease = 1 - Math.pow(1 - hand.swingT, 3);
            hand.x = lerp(hand.startX, hand.targetX, ease);
            hand.y = lerp(hand.startY, hand.targetY, ease) - Math.sin(hand.swingT * Math.PI) * 16;
          }
        } else if (hand.anchored && hand.surface === 'brittle') {
          hand.brittleTimer -= dt;
          if (hand.brittleTimer <= 0) {
            WP.audio.playIcicleBreak();
            if (hand.brittleObj) hand.brittleObj.shattered = true;
            this.particles.burst(hand.x, hand.y, 16, {
              colors: ['#ffffff', '#c8eeff', '#7ac7ec'], shape: 'shard', speedMin: 60, speedMax: 210
            });
            hand.anchored = false;
            hand.surface = 'air';
            if (!this.hands.left.anchored && !this.hands.right.anchored) {
              this._triggerSlip('ICE SHATTERED!');
            }
          }
        }
      });

      // Pull torso smoothly to natural hanging point beneath anchored hand(s)
      const lh = this.hands.left;
      const rh = this.hands.right;
      let targetTorsoX = this.torso.x;
      let targetTorsoY = this.torso.y;

      if (lh.anchored && rh.anchored) {
        targetTorsoX = (lh.x + rh.x) * 0.5;
        targetTorsoY = (lh.y + rh.y) * 0.5 + 52;
      } else if (lh.anchored) {
        targetTorsoX = lh.x + 14;
        targetTorsoY = lh.y + 66;
      } else if (rh.anchored) {
        targetTorsoX = rh.x - 14;
        targetTorsoY = rh.y + 66;
      }

      targetTorsoX = clamp(targetTorsoX, -this.wallHalfW + 30, this.wallHalfW - 30);
      targetTorsoY = clamp(targetTorsoY, this.summitY - 5, this.startY - 60);

      this.torso.x = lerp(this.torso.x, targetTorsoX, 1 - Math.exp(-7.5 * dt));
      this.torso.y = lerp(this.torso.y, targetTorsoY, 1 - Math.exp(-7.5 * dt));

      // Reposition crampon feet naturally below torso
      const leftFootGoalX = clamp(this.torso.x - 22 + Math.sin(this.torso.y * 0.04) * 6, -this.wallHalfW + 20, this.wallHalfW - 20);
      const leftFootGoalY = Math.min(this.startY - 6, this.torso.y + 68 + Math.cos(this.torso.y * 0.05) * 6);
      const rightFootGoalX = clamp(this.torso.x + 22 - Math.sin(this.torso.y * 0.04) * 6, -this.wallHalfW + 20, this.wallHalfW - 20);
      const rightFootGoalY = Math.min(this.startY - 6, this.torso.y + 64 - Math.cos(this.torso.y * 0.05) * 6);

      this.feet.left.x = lerp(this.feet.left.x, leftFootGoalX, 1 - Math.exp(-9 * dt));
      this.feet.left.y = lerp(this.feet.left.y, leftFootGoalY, 1 - Math.exp(-9 * dt));
      this.feet.right.x = lerp(this.feet.right.x, rightFootGoalX, 1 - Math.exp(-9 * dt));
      this.feet.right.y = lerp(this.feet.right.y, rightFootGoalY, 1 - Math.exp(-9 * dt));

      // Check summit crest by torso position
      if (this.torso.y <= this.summitY + 65) {
        this._completeClimb();
        return;
      }

      // Gentle stamina drain while hanging (slower on ledges or both hands solid)
      const onLedge = lh.surface === 'ledge' || rh.surface === 'ledge';
      if (onLedge) {
        this.stamina = Math.min(100, this.stamina + 28 * dt);
      } else {
        const drainRate = (lh.anchored && rh.anchored) ? 2.8 : 7.5;
        this.stamina = Math.max(0, this.stamina - drainRate * dt);
        if (this.stamina <= 0) {
          this._triggerSlip('ARMS TIRED — SLIPPED!');
        }
      }

      // Falling icicle hazards once player starts climbing
      const progress = clamp((this.startY - this.torso.y) / (this.startY - this.summitY), 0, 1);
      if (progress > 0.12 && progress < 0.92) {
        this.icicleCooldown -= dt;
        if (this.icicleCooldown <= 0) {
          this.icicleCooldown = rand(2.9, 4.4);
          const ix = clamp(this.torso.x + rand(-95, 95), -this.wallHalfW + 30, this.wallHalfW - 30);
          this.icicles.push({
            x: ix,
            y: this.camY - h * 0.56,
            vy: 0,
            warnTimer: 1.15,
            len: rand(34, 52),
            falling: false,
            alive: true
          });
        }
      }

      for (let i = this.icicles.length - 1; i >= 0; i--) {
        const ic = this.icicles[i];
        if (!ic.falling) {
          ic.warnTimer -= dt;
          ic.y = this.camY - h * 0.52;
          if (ic.warnTimer <= 0) {
            ic.falling = true;
            ic.vy = 260;
            WP.audio.playIcicleBreak();
          }
        } else {
          ic.vy += 680 * dt;
          ic.y += ic.vy * dt;
          // Hit check against climber torso
          if (dist(ic.x, ic.y + ic.len * 0.4, this.torso.x, this.torso.y) < 34 && this.slipTimer <= 0) {
            ic.alive = false;
            this.particles.burst(ic.x, ic.y, 18, {
              colors: ['#ffffff', '#a2ecff', '#5cc5f0'], shape: 'shard', speedMin: 90, speedMax: 240
            });
            this._triggerSlip('HIT BY ICICLE!');
          }
          if (ic.y > this.camY + h * 0.7) ic.alive = false;
        }
        if (!ic.alive) this.icicles.splice(i, 1);
      }

      // Smooth camera tracking slightly above climber so you see upcoming holds clearly
      const goalCamY = Math.max(this.summitY + h * 0.16, this.torso.y - h * 0.08);
      this.camY = lerp(this.camY, goalCamY, 1 - Math.exp(-5.2 * dt));

      // Update HUD
      const altMeters = Math.round(lerp(2800, 3200, progress));
      this.game.updateProgress(progress * 100, `${altMeters.toLocaleString()}m / 3,200m`);
      this.game.updateHealth(this.armor);
      this.game.updateClimbUI(this.stamina, this.nextHand);
    }

    draw(ctx, w, h) {
      const progress = clamp((this.startY - this.torso.y) / (this.startY - this.summitY), 0, 1);
      drawAlpineSky(ctx, w, h, 0.35 + progress * 0.45);

      // Parallax distant alpine mountains (move gently downward as you climb higher!)
      const pShift = (this.startY - this.camY) * 0.14;
      drawMountainRange(ctx, w, h, 80, h * 0.72 + pShift * 0.45, h * 0.34, 150, 11, '#1a3858', 'rgba(218,242,255,0.22)');
      drawMountainRange(ctx, w, h, 240, h * 0.86 + pShift * 0.78, h * 0.28, 120, 41, '#10243b', 'rgba(176,222,252,0.25)');

      // Distant enemy base glowing down in the valley on the left abyss!
      const baseScreenY = h * 0.82 + pShift * 1.15;
      if (baseScreenY < h + 80) {
        const bx = Math.max(70, w * 0.5 - this.wallHalfW - 110);
        ctx.save();
        ctx.fillStyle = '#0c1c2c';
        ctx.fillRect(bx - 42, baseScreenY - 12, 84, 18);
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = i === 2 ? '#ff5460' : '#ffcf74';
          ctx.fillRect(bx - 34 + i * 16, baseScreenY - 7, 5, 4);
        }
        // Faint radar dish label
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(255, 207, 116, 0.65)';
        ctx.textAlign = 'center';
        ctx.fillText('OUTPOST K-7', bx, baseScreenY + 20);
        ctx.restore();
      }

      const cx = w * 0.5;
      const cy = h * 0.54;
      const toSX = wx => cx + wx;
      const toSY = wy => cy + (wy - this.camY);

      ctx.save();

      // ===========================
      // DRAW GLACIAL ICE CLIFF FACE
      // ===========================
      const wallLeft = toSX(-this.wallHalfW);
      const wallRight = toSX(this.wallHalfW);
      const wallTop = toSY(this.summitY);
      const wallBot = toSY(this.startY + 240);

      // Cliff drop shadow
      ctx.fillStyle = 'rgba(4, 12, 22, 0.45)';
      ctx.fillRect(wallLeft - 14, wallTop + 20, this.wallHalfW * 2 + 28, wallBot - wallTop);

      // Main stratified glacial ice gradient
      const iceGrad = ctx.createLinearGradient(wallLeft, 0, wallRight, 0);
      iceGrad.addColorStop(0, '#4d92b8');
      iceGrad.addColorStop(0.12, '#7ec7e8');
      iceGrad.addColorStop(0.5, '#a8e2f8');
      iceGrad.addColorStop(0.88, '#6bb8de');
      iceGrad.addColorStop(1, '#396f94');
      ctx.fillStyle = iceGrad;

      // Slightly organic jagged cliff edges
      ctx.beginPath();
      ctx.moveTo(wallLeft, wallTop);
      for (let wy = this.summitY; wy <= this.startY + 220; wy += 55) {
        const edgeJ = Math.sin(wy * 0.03) * 10 + Math.cos(wy * 0.07) * 6;
        ctx.lineTo(wallLeft + edgeJ, toSY(wy));
      }
      ctx.lineTo(wallRight, wallBot);
      for (let wy = this.startY + 220; wy >= this.summitY; wy -= 55) {
        const edgeJ = Math.cos(wy * 0.025) * 10 + Math.sin(wy * 0.065) * 6;
        ctx.lineTo(wallRight + edgeJ, toSY(wy));
      }
      ctx.closePath();
      ctx.fill();

      // Glacial ice facets & crystalline striations
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      for (let i = 0; i < this.cracks.length; i++) {
        const c = this.cracks[i];
        const sy = toSY(c.y);
        if (sy < -80 || sy > h + 80) continue;
        const sx = toSX(c.x);
        ctx.globalAlpha = c.alpha;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(c.ang) * c.len, sy + Math.sin(c.ang) * c.len);
        ctx.stroke();
      }
      ctx.restore();

      // Starting snow ledge at bottom
      const baseSY = toSY(this.startY);
      if (baseSY < h + 120) {
        ctx.fillStyle = '#e7f6ff';
        ctx.beginPath();
        ctx.moveTo(wallLeft - 24, baseSY);
        ctx.lineTo(wallRight + 24, baseSY);
        ctx.lineTo(wallRight + 40, baseSY + 180);
        ctx.lineTo(wallLeft - 40, baseSY + 180);
        ctx.closePath();
        ctx.fill();
      }

      // Draw Brittle Cracked Ice Patches
      for (let i = 0; i < this.brittleZones.length; i++) {
        const b = this.brittleZones[i];
        if (b.shattered) continue;
        const sx = toSX(b.x);
        const sy = toSY(b.y);
        if (sy < -90 || sy > h + 90) continue;

        ctx.save();
        ctx.fillStyle = 'rgba(235, 249, 255, 0.62)';
        ctx.strokeStyle = 'rgba(245, 198, 92, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sx, sy, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Spiderweb cracks inside
        ctx.strokeStyle = 'rgba(30, 80, 120, 0.55)';
        ctx.lineWidth = 1.3;
        for (let k = 0; k < 6; k++) {
          const ang = b.crackSeed + k * 1.05;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + Math.cos(ang) * b.r * 0.85, sy + Math.sin(ang) * b.r * 0.85);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Bare Dark Granite Rocks (No Grip!)
      for (let i = 0; i < this.rocks.length; i++) {
        const r = this.rocks[i];
        const sx = toSX(r.x);
        const sy = toSY(r.y);
        if (sy < -100 || sy > h + 100) continue;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = '#2c3744';
        ctx.strokeStyle = '#18212b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        r.pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Top highlight ridge on rock
        ctx.fillStyle = '#475769';
        ctx.beginPath();
        ctx.moveTo(r.pts[0].x * 0.75, r.pts[0].y * 0.75);
        ctx.lineTo(r.pts[5].x * 0.75, r.pts[5].y * 0.75);
        ctx.lineTo(r.pts[6].x * 0.8, r.pts[6].y * 0.8);
        ctx.lineTo(r.pts[7].x * 0.75, r.pts[7].y * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Draw Snow Rest Ledges
      for (let i = 0; i < this.ledges.length; i++) {
        const l = this.ledges[i];
        const sx = toSX(l.x);
        const sy = toSY(l.y);
        if (sy < -60 || sy > h + 60) continue;

        ctx.save();
        // Underside shadow
        ctx.fillStyle = 'rgba(20, 56, 86, 0.45)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 9, l.w * 0.48, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Thick bright snow pillow
        ctx.fillStyle = '#f2fbff';
        ctx.beginPath();
        ctx.roundRect(sx - l.w * 0.5, sy - 11, l.w, 20, 10);
        ctx.fill();

        ctx.fillStyle = '#8ef5b3';
        ctx.font = '800 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('REST LEDGE', sx, sy + 2);
        ctx.restore();
      }

      // Draw Summit Snow Cornice & Army Overlook
      if (wallTop > -220) {
        ctx.save();
        // Snow crest overhang
        const crestGrad = ctx.createLinearGradient(0, wallTop - 90, 0, wallTop + 34);
        crestGrad.addColorStop(0, '#ffffff');
        crestGrad.addColorStop(0.65, '#e2f5ff');
        crestGrad.addColorStop(1, '#9cd9f5');
        ctx.fillStyle = crestGrad;
        ctx.beginPath();
        ctx.moveTo(wallLeft - 38, wallTop + 14);
        ctx.quadraticCurveTo(cx, wallTop - 52, wallRight + 38, wallTop + 14);
        ctx.lineTo(wallRight + 22, wallTop + 36);
        ctx.quadraticCurveTo(cx, wallTop + 18, wallLeft - 22, wallTop + 36);
        ctx.closePath();
        ctx.fill();

        // Glowing Summit Objective Beacon
        const pulse = 0.65 + Math.sin(this.time * 5) * 0.35;
        ctx.strokeStyle = `rgba(245, 185, 66, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, wallTop - 16, 16 + (1 - pulse) * 10, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#f5b942';
        ctx.font = '900 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('▲ SUMMIT SNOW RIDGE (3,200m) ▲', cx, wallTop - 36);
        ctx.restore();
      }

      // Draw Falling Icicles & Warnings
      for (let i = 0; i < this.icicles.length; i++) {
        const ic = this.icicles[i];
        const sx = toSX(ic.x);
        const sy = toSY(ic.y);
        ctx.save();
        if (!ic.falling) {
          // Dashed warning beam + pulsing icon at top of screen
          const blink = 0.5 + 0.5 * Math.sin(this.time * 22);
          ctx.strokeStyle = `rgba(255, 92, 108, ${0.3 + blink * 0.45})`;
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx, 78);
          ctx.lineTo(sx, h - 80);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#ff5464';
          ctx.font = '900 12px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('⚠ ICICLE', sx, 94);
        } else {
          ctx.fillStyle = '#e7f9ff';
          ctx.strokeStyle = '#6ce3ff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(sx - 7, sy);
          ctx.lineTo(sx + 7, sy);
          ctx.lineTo(sx, sy + ic.len);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // ===========================
      // REACH CIRCLE & AIM RETICLE
      // ===========================
      if (!this.finished) {
        const tx = toSX(this.torso.x);
        const ty = toSY(this.torso.y);
        const { wx, wy } = this.getAimPoint(w, h);
        const ax = toSX(wx);
        const ay = toSY(wy);
        const surf = this.getSurfaceAt(wx, wy);

        // Subtle reach boundary ring
        ctx.save();
        ctx.strokeStyle = 'rgba(220, 245, 255, 0.2)';
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tx, ty, this.reachRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Surface-colored target reticle
        let rColor = '#6ce3ff';
        let rLabel = 'ICE';
        if (surf.type === 'rock' || surf.type === 'air') { rColor = '#ff4f5e'; rLabel = 'ROCK'; }
        else if (surf.type === 'brittle') { rColor = '#ffd166'; rLabel = 'BRITTLE'; }
        else if (surf.type === 'ledge') { rColor = '#8ef5b3'; rLabel = 'REST'; }
        else if (surf.type === 'summit') { rColor = '#f5b942'; rLabel = 'SUMMIT!'; }

        ctx.strokeStyle = rColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ax, ay, 13, 0, Math.PI * 2);
        ctx.stroke();

        // Cross ticks
        ctx.beginPath();
        ctx.moveTo(ax - 18, ay); ctx.lineTo(ax - 9, ay);
        ctx.moveTo(ax + 9, ay); ctx.lineTo(ax + 18, ay);
        ctx.moveTo(ax, ay - 18); ctx.lineTo(ax, ay - 9);
        ctx.moveTo(ax, ay + 9); ctx.lineTo(ax, ay + 18);
        ctx.stroke();

        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.fillStyle = rColor;
        ctx.textAlign = 'center';
        ctx.fillText(rLabel, ax, ay - 20);

        // Initial onboarding hint before first 2 swings
        if (this.swingsMade < 2) {
          const hintY = ty - 122 + Math.sin(this.time * 6) * 4;
          ctx.fillStyle = 'rgba(8, 20, 34, 0.82)';
          ctx.beginPath();
          ctx.roundRect(tx - 112, hintY - 16, 224, 24, 6);
          ctx.fill();
          ctx.fillStyle = '#d9f6ff';
          ctx.font = '800 11px "JetBrains Mono", monospace';
          ctx.fillText('CLICK BLUE ICE ABOVE TO CLIMB', tx, hintY);
        }
        ctx.restore();
      }

      // ===========================
      // DRAW ARTICULATED ARMY SNIPER
      // ===========================
      this._drawClimber(ctx, toSX, toSY);

      // Particles & Floating Popups
      this.particles.draw(ctx, -cx, this.camY - cy);
      this.popups.draw(ctx, -cx, this.camY - cy);

      // Blowing alpine snow
      this.game.snow.draw(ctx, w, h, 0.62, 6);

      // Damage vignette flash
      if (this.hitFlash > 0) {
        ctx.fillStyle = `rgba(255, 60, 75, ${this.hitFlash * 0.45})`;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.restore();
    }

    _drawClimber(ctx, toSX, toSY) {
      const tx = toSX(this.torso.x);
      const ty = toSY(this.torso.y);
      const lh = this.hands.left;
      const rh = this.hands.right;
      const lf = this.feet.left;
      const rf = this.feet.right;

      ctx.save();

      // Trailing safety rope
      ctx.strokeStyle = '#d99e38';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tx, ty + 20);
      ctx.quadraticCurveTo(tx + Math.sin(this.time * 2.5) * 18, ty + 115, tx - 8, ty + 220);
      ctx.stroke();

      // Shadow against ice wall
      ctx.fillStyle = 'rgba(10, 32, 54, 0.25)';
      ctx.beginPath();
      ctx.ellipse(tx + 8, ty + 14, 24, 42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs + Crampon Boots (2-bone IK)
      const drawLeg = (hipX, hipY, footX, footY, bend) => {
        const ik = solveIK2(hipX, hipY, footX, footY, 26, 26, bend);
        ctx.lineCap = 'round';
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#cbdbe6'; // Snow camo trousers
        ctx.beginPath();
        ctx.moveTo(hipX, hipY);
        ctx.lineTo(ik.jx, ik.jy);
        ctx.lineTo(ik.ex, ik.ey);
        ctx.stroke();

        // Army boot + steel crampon spikes
        ctx.fillStyle = '#252c33';
        ctx.beginPath();
        ctx.arc(ik.ex, ik.ey, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9cc9e0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ik.ex - 5, ik.ey + 4); ctx.lineTo(ik.ex - 3, ik.ey + 9);
        ctx.moveTo(ik.ex + 1, ik.ey + 4); ctx.lineTo(ik.ex + 1, ik.ey + 10);
        ctx.moveTo(ik.ex + 5, ik.ey + 4); ctx.lineTo(ik.ex + 6, ik.ey + 9);
        ctx.stroke();
      };
      drawLeg(tx - 9, ty + 18, toSX(lf.x), toSY(lf.y), -1);
      drawLeg(tx + 9, ty + 18, toSX(rf.x), toSY(rf.y), 1);

      // Arms + Twin Ice Axes (2-bone IK)
      const drawArmAndAxe = (shX, shY, hand, isLeft) => {
        const hx = toSX(hand.x);
        const hy = toSY(hand.y);
        const ik = solveIK2(shX, shY, hx, hy, 28, 28, isLeft ? -1 : 1);

        // Ice Axe / Ice Tool held in hand!
        const shaftAngle = Math.atan2(hy - ik.jy, hx - ik.jx);
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(shaftAngle + (isLeft ? -0.4 : 0.4));
        // Tactical shaft
        ctx.strokeStyle = '#33404d';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 12);
        ctx.lineTo(0, -24);
        ctx.stroke();
        // Curved steel pick biting into ice
        ctx.strokeStyle = '#dceeff';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-6, -24);
        ctx.lineTo(2, -26);
        ctx.quadraticCurveTo(13, -24, 17, -15);
        ctx.stroke();
        // Orange grip accent
        ctx.strokeStyle = '#f5b942';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.lineTo(0, 1);
        ctx.stroke();
        ctx.restore();

        // Arm sleeves (winter snow-camo jacket)
        ctx.lineCap = 'round';
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#e5f0f7';
        ctx.beginPath();
        ctx.moveTo(shX, shY);
        ctx.lineTo(ik.jx, ik.jy);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        // Dark tactical glove
        ctx.fillStyle = '#252d36';
        ctx.beginPath();
        ctx.arc(hx, hy, 4.8, 0, Math.PI * 2);
        ctx.fill();

        // Brittle hold shake warning ring
        if (hand.anchored && hand.surface === 'brittle') {
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(hx, hy, 11, 0, Math.PI * 2 * (hand.brittleTimer / 1.35));
          ctx.stroke();
        }
      };
      drawArmAndAxe(tx - 14, ty - 14, lh, true);
      drawArmAndAxe(tx + 14, ty - 14, rh, false);

      // Torso (Army Arctic Camo Parka)
      ctx.fillStyle = '#eaf4fa';
      ctx.strokeStyle = '#9bb6c9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(tx - 15, ty - 22, 30, 42, 9);
      ctx.fill();
      ctx.stroke();

      // Strapped Skis on Rucksack (V-crossed behind pack — foreshadowing Act 3!)
      ctx.save();
      ctx.translate(tx, ty);
      [-0.22, 0.22].forEach(ang => {
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = '#223344';
        ctx.fillRect(-3, -46, 6, 84);
        ctx.fillStyle = '#f5b942';
        ctx.fillRect(-3, -40, 6, 7);
        ctx.restore();
      });
      ctx.restore();

      // Slung Sniper Rifle diagonally across back (foreshadowing Act 2!)
      ctx.save();
      ctx.translate(tx, ty - 4);
      ctx.rotate(-0.62);
      ctx.fillStyle = '#1f2833';
      ctx.fillRect(-3, -52, 5.5, 76);
      // Scope silhouette
      ctx.fillStyle = '#384859';
      ctx.fillRect(2, -26, 6, 18);
      ctx.restore();

      // Army Tactical Rucksack (Olive-grey alpine pack)
      ctx.fillStyle = '#4e5f4b';
      ctx.strokeStyle = '#2c382a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(tx - 12, ty - 15, 24, 30, 6);
      ctx.fill();
      ctx.stroke();
      // Pack straps & Army star patch
      ctx.fillStyle = '#f5b942';
      ctx.fillRect(tx - 4, ty - 5, 8, 3);

      // Helmet + White Camo Cover + Goggle Strap
      ctx.fillStyle = '#dceaf2';
      ctx.strokeStyle = '#6a8294';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tx, ty - 31, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Goggle band on back of helmet
      ctx.fillStyle = '#26323e';
      ctx.fillRect(tx - 11, ty - 34, 22, 4.5);

      ctx.restore();
    }
  }

  WP.Act1Climb = Act1Climb;
})(window.WhitePeak);
