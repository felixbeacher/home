window.WhitePeak = window.WhitePeak || {};

(function (WP) {
  const { clamp, lerp, dist, rand, ParticleSystem, FloatingTextSystem } = WP.utils;
  const { drawAlpineSky, drawMountainRange, drawPineTree } = WP.renderer;

  class Act2Snipe {
    constructor(game) {
      this.game = game;
      this.particles = new ParticleSystem();
      this.popups = new FloatingTextSystem();
      this.reset();
    }

    reset() {
      // Base layout lives in normalized world coords (1280 x 720 logical space)
      this.LW = 1280;
      this.LH = 720;

      this.time = 0;
      this.introTimer = 1.6;
      this.scoped = false;
      this.zoomLevel = 4.2; // 4.2x or 7.2x
      this.currentZoom = 1;

      // Aim position in logical world coords (0..1280, 0..720)
      this.aimX = 640;
      this.aimY = 390;
      this.targetAimX = 640;
      this.targetAimY = 390;
      this.kbAimOffsetX = 0;
      this.kbAimOffsetY = 0;
      this.swayX = 0;
      this.swayY = 0;
      this.recoilY = 0;

      // Breath & Bolt
      this.breath = 100;
      this.holdingBreath = false;
      this.breathExhausted = false;
      this.heartbeatTimer = 0;
      this.boltCooldown = 0;
      this.shotsFired = 0;

      // Wind (positive = blowing right, negative = blowing left)
      this.windKnots = (Math.random() < 0.5 ? 1 : -1) * Math.round(rand(4, 9));
      // Wind horizontal offset in logical pixels at 420m range
      this.windDriftPx = this.windKnots * 2.1;

      // Alert & Mission outcome
      this.alerted = false;
      this.alertTimer = 0;
      this.spyEscaped = false;
      this.spyKilled = false;
      this.hitType = '';
      this.finishTimer = 0;
      this.slowMoTimer = 0;
      this.muzzleFlash = 0;
      this.hintShown = false;

      // Active tracer/bullet in flight
      this.bullet = null;

      // Recon scanner state
      this.spyConfirmed = false;
      this.scanTarget = null;
      this.scanProgress = 0;

      this.particles.clear();
      this.popups.clear();
      this._buildBaseNPCs();
    }

    _buildBaseNPCs() {
      // Waypoints inside Outpost K-7 valley (y roughly 325..475 in logical 1280x720)
      this.npcs = [
        // THE ENEMY SPY ("VIPER") — long dark crimson trenchcoat, ushanka, silver intel briefcase
        {
          id: 'spy',
          isSpy: true,
          name: 'ENEMY SPY "VIPER"',
          x: 560, y: 405,
          speed: 34,
          waypoints: [
            { x: 560, y: 405, pause: 3.4, transmit: true },
            { x: 755, y: 392, pause: 3.8, transmit: true },
            { x: 895, y: 428, pause: 3.2, transmit: false },
            { x: 660, y: 446, pause: 2.8, transmit: true }
          ],
          wpIdx: 0,
          pauseTimer: 2.2,
          dir: 1,
          walkPhase: 0,
          alive: true,
          fleeing: false,
          transmitting: true,
          scanned: false,
          fallAngle: 0
        },
        // 6 Base Guards patrolling
        {
          id: 'g1', isSpy: false, name: 'BASE GUARD',
          x: 410, y: 420, speed: 28,
          waypoints: [{ x: 380, y: 422, pause: 2 }, { x: 530, y: 428, pause: 2.2 }],
          wpIdx: 1, pauseTimer: 0, dir: 1, walkPhase: 1, alive: true, fleeing: false, scanned: false, fallAngle: 0
        },
        {
          id: 'g2', isSpy: false, name: 'PATROL GUARD',
          x: 700, y: 375, speed: 30,
          waypoints: [{ x: 610, y: 374, pause: 1.8 }, { x: 825, y: 376, pause: 2.4 }],
          wpIdx: 0, pauseTimer: 0.5, dir: -1, walkPhase: 2, alive: true, fleeing: false, scanned: false, fallAngle: 0
        },
        {
          id: 'g3', isSpy: false, name: 'HELIPAD GUARD',
          x: 920, y: 438, speed: 24,
          waypoints: [{ x: 845, y: 444, pause: 2.5 }, { x: 985, y: 432, pause: 2.5 }],
          wpIdx: 1, pauseTimer: 0, dir: 1, walkPhase: 3, alive: true, fleeing: false, scanned: false, fallAngle: 0
        },
        {
          id: 'g4', isSpy: false, name: 'GATE SENTRY',
          x: 475, y: 462, speed: 25,
          waypoints: [{ x: 435, y: 462, pause: 3.1 }, { x: 590, y: 462, pause: 2.4 }],
          wpIdx: 1, pauseTimer: 1, dir: 1, walkPhase: 4, alive: true, fleeing: false, scanned: false, fallAngle: 0
        },
        {
          id: 'g5', isSpy: false, name: 'TOWER LOOKOUT',
          x: 342, y: 356, speed: 10,
          waypoints: [{ x: 334, y: 356, pause: 3.5 }, { x: 350, y: 356, pause: 3.5 }],
          wpIdx: 0, pauseTimer: 1.2, dir: 1, walkPhase: 0, alive: true, fleeing: false, scanned: false, fallAngle: 0
        },
        {
          id: 'g6', isSpy: false, name: 'RADAR TECH',
          x: 782, y: 454, speed: 26,
          waypoints: [{ x: 720, y: 454, pause: 2.4 }, { x: 850, y: 456, pause: 2.6 }],
          wpIdx: 0, pauseTimer: 0.4, dir: -1, walkPhase: 2.5, alive: true, fleeing: false, scanned: false, fallAngle: 0
        }
      ];
    }

    enter() {
      this.reset();
      WP.audio.setWind(0.22, 320);
      this.game.setHUD({
        actBadge: 'ACT II',
        actName: 'SNOW OVERWATCH',
        objective: 'Identify Enemy Spy "Viper" (crimson coat & silver briefcase) and eliminate',
        progressLabel: 'MISSION TARGET',
        vitalLabel: 'STEALTH',
        panel: 'snipe',
        controls: [
          ['RIGHT-CLICK / SPACE', 'Toggle Scope'],
          ['LEFT-CLICK', 'Zoom / Fire Sniper'],
          ['SHIFT', 'Hold Breath (Steady)'],
          ['SCROLL / Z', '4× / 8× Optic']
        ]
      });
      this.game.updateProgress(0, 'LOCATE ENEMY SPY');
      this.game.updateHealth(100);
      this.game.showBanner('ACT II', 'SNOW OVERWATCH', 'Lie prone on the summit snow patch, spy on Outpost K-7, and neutralize the Enemy Spy.');
      this.game.showRadio('ARMY HQ // INTEL', 'Visual confirmed. Enemy Spy "Viper" wears a dark crimson trenchcoat & carries a silver intel briefcase. Right-Click or Space to scope in!');
    }

    _screenToLogical(sx, sy, w, h) {
      // Letterbox-free cover transform mapping logical 1280x720 to canvas (w, h)
      const scale = Math.max(w / this.LW, h / this.LH);
      const offX = (w - this.LW * scale) * 0.5;
      const offY = (h - this.LH * scale) * 0.5;
      return {
        x: (sx - offX) / scale,
        y: (sy - offY) / scale,
        scale, offX, offY
      };
    }

    onMouseMove(dx, dy, w, h) {
      if (this.spyKilled) return;
      if (this.scoped) {
        // Smooth absolute mapping across the full base bowl so cursor never hits a dead-end window edge!
        const nx = clamp(this.game.mouse.x / Math.max(1, w), 0, 1);
        const ny = clamp(this.game.mouse.y / Math.max(1, h), 0, 1);
        this.targetAimX = clamp(lerp(240, 1110, nx) + this.kbAimOffsetX, 210, this.LW - 160);
        this.targetAimY = clamp(lerp(255, 515, ny) + this.kbAimOffsetY, 210, this.LH - 140);
      } else {
        const pt = this._screenToLogical(this.game.mouse.x, this.game.mouse.y, w, h);
        this.aimX = clamp(pt.x, 120, this.LW - 120);
        this.aimY = clamp(pt.y, 120, this.LH - 120);
        this.targetAimX = this.aimX;
        this.targetAimY = this.aimY;
      }
    }

    onMouseDown(btn, w, h) {
      if (this.spyKilled || this.spyEscaped) return;
      if (btn === 2) {
        this._toggleScope();
        return;
      }
      if (btn === 0) {
        if (!this.scoped) {
          // Clicking directly on the base while prone smoothly zooms into the scope at that point!
          const pt = this._screenToLogical(this.game.mouse.x, this.game.mouse.y, w, h);
          this.aimX = clamp(pt.x, 240, 1110);
          this.aimY = clamp(pt.y, 255, 515);
          this.targetAimX = this.aimX;
          this.targetAimY = this.aimY;
          this.kbAimOffsetX = 0;
          this.kbAimOffsetY = 0;
          this._toggleScope(true);
        } else {
          this._fireSniper();
        }
      }
    }

    onWheel(deltaY) {
      if (!this.scoped || this.spyKilled) return;
      this.zoomLevel = deltaY < 0 ? 7.2 : 4.2;
      WP.audio.playScopeToggle(this.zoomLevel > 5);
    }

    onKeyDown(code) {
      if (this.spyKilled || this.spyEscaped) return;
      if (code === 'Space' || code === 'KeyE') {
        this._toggleScope();
      } else if (code === 'KeyZ') {
        if (!this.scoped) this._toggleScope(true);
        else {
          this.zoomLevel = this.zoomLevel > 5 ? 4.2 : 7.2;
          WP.audio.playScopeToggle(this.zoomLevel > 5);
        }
      } else if (code === 'Enter' && this.scoped) {
        this._fireSniper();
      }
    }

    _toggleScope(forceState) {
      const next = forceState !== undefined ? forceState : !this.scoped;
      if (next === this.scoped) return;
      this.scoped = next;
      WP.audio.playScopeToggle(this.scoped);
      if (this.scoped) {
        // Clamp aim right onto the enemy base bowl when first scoping in
        this.aimX = clamp(this.aimX, 240, 1110);
        this.aimY = clamp(this.aimY, 255, 515);
        this.targetAimX = this.aimX;
        this.targetAimY = this.aimY;
        this.kbAimOffsetX = 0;
        this.kbAimOffsetY = 0;
      }
    }

    _fireSniper() {
      if (this.boltCooldown > 0 || this.bullet) return;
      this.shotsFired++;
      this.boltCooldown = 1.05;
      this.muzzleFlash = 0.14;
      WP.audio.playSniperShot();
      this.game.shake.add(10);

      // Compute exact shot impact point including current sway + wind drift
      const reticleX = this.aimX + this.swayX;
      const reticleY = this.aimY + this.swayY;
      const impactX = reticleX + this.windDriftPx;
      const impactY = reticleY;

      this.recoilY = -28 / Math.max(1, this.currentZoom * 0.45);
      this.bullet = {
        sx: reticleX,
        sy: reticleY + 95,
        tx: impactX,
        ty: impactY,
        t: 0,
        duration: 0.17
      };
    }

    _resolveBulletImpact(ix, iy) {
      // Check if we hit any NPC!
      let hitNPC = null;
      let isHeadshot = false;

      for (let i = 0; i < this.npcs.length; i++) {
        const n = this.npcs[i];
        if (!n.alive) continue;
        // Head box around (n.x, n.y - 25), body box around (n.x, n.y - 12)
        const dHead = dist(ix, iy, n.x, n.y - 25);
        const dBody = dist(ix, iy, n.x, n.y - 12);
        if (dHead <= 9.5) {
          hitNPC = n;
          isHeadshot = true;
          break;
        }
        if (Math.abs(ix - n.x) <= 11 && iy >= n.y - 28 && iy <= n.y + 3) {
          hitNPC = n;
          isHeadshot = dHead <= 11.5;
          break;
        }
      }

      if (hitNPC) {
        hitNPC.alive = false;
        this.particles.burst(ix, iy, 16, {
          colors: ['#ff5c6c', '#ffd075', '#ffffff'],
          speedMin: 40, speedMax: 160, lifeMax: 0.55
        });

        if (hitNPC.isSpy) {
          this.spyKilled = true;
          this.slowMoTimer = 0.9;
          this.finishTimer = 2.85;
          this.hitType = isHeadshot ? 'HEADSHOT (420m)' : 'CONFIRMED KILL (420m)';
          const pts = isHeadshot ? 1200 : 850;
          const firstShotBonus = this.shotsFired === 1 ? 300 : 0;
          this.game.addScore(pts + firstShotBonus);
          this.game.stats.snipeNote = this.shotsFired === 1
            ? (isHeadshot ? '1-SHOT HEADSHOT' : '1-SHOT KILL')
            : `${this.shotsFired} SHOTS (${isHeadshot ? 'HEADSHOT' : 'HIT'})`;

          WP.audio.playEnemyDown();
          WP.audio.playAlarmSiren();
          this.alerted = true;
          this.popups.add(ix, iy - 34, isHeadshot ? 'HEADSHOT! +1200' : 'SPY ELIMINATED! +850', '#f5b942', 18);
          if (firstShotBonus > 0) {
            this.popups.add(ix, iy - 56, 'ONE SHOT ONE KILL +300', '#6ce3ff', 14);
          }
          this.game.updateProgress(100, 'TARGET ELIMINATED');
          this.game.showRadio('ARMY HQ // URGENT', 'Direct hit—Enemy Spy Viper is down! Base alarms triggered and ski troopers are swarming the ridge! Grab your skis and ESCAPE!');
          return;
        } else {
          // Shot a guard instead of the spy — triggers alert!
          WP.audio.playEnemyHit();
          this.popups.add(ix, iy - 28, 'GUARD HIT — NOT THE SPY!', '#ff7782', 14);
          this._triggerBaseAlert();
          return;
        }
      }

      // Missed into snow/concrete — puff of snow + alert base!
      this.particles.burst(ix, iy, 14, {
        colors: ['#ffffff', '#cceeff', '#9cb8cc'],
        speedMin: 30, speedMax: 120, gravity: 240
      });
      this.popups.add(ix, iy - 16, 'MISS!', '#ffd166', 13);
      this._triggerBaseAlert();
    }

    _triggerBaseAlert() {
      if (this.alerted) return;
      this.alerted = true;
      this.alertTimer = 18.0; // Spy sprints toward extraction chopper!
      WP.audio.playAlarmSiren();
      this.game.updateHealth(35);
      this.game.showRadio('ARMY HQ // ALERT', 'Shot heard! Outpost K-7 is on high alert and Spy Viper is making a run for the right-side helipad! Take him down before he escapes!');
      this.npcs.forEach(n => {
        if (!n.alive) return;
        n.fleeing = true;
        if (n.isSpy) {
          n.speed = 34;
          n.transmitting = false;
          // If Viper was already near the helipad, he first detours to the bunker door to grab backup drives!
          n.fleeWaypoints = n.x > 780
            ? [{ x: 525, y: 400 }, { x: 780, y: 442 }, { x: 1048, y: 428 }]
            : [{ x: 760, y: 446 }, { x: 1048, y: 428 }];
          n.fleeIdx = 0;
        } else {
          n.speed = 46;
        }
      });
    }

    update(rawDt, w, h) {
      let dt = rawDt;
      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
        dt = rawDt * 0.28;
      }

      this.time += dt;
      if (this.introTimer > 0) this.introTimer = Math.max(0, this.introTimer - rawDt);
      if (this.boltCooldown > 0) this.boltCooldown = Math.max(0, this.boltCooldown - rawDt);
      if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - rawDt);
      this.recoilY = lerp(this.recoilY, 0, 1 - Math.exp(-9 * rawDt));

      this.particles.update(dt);
      this.popups.update(dt);

      // Keyboard fine aim (WASD / Arrows) when scoped or unscoped
      const keys = this.game.keys;
      let kx = 0, ky = 0;
      if (keys['KeyA'] || keys['ArrowLeft']) kx -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) kx += 1;
      if (keys['KeyW'] || keys['ArrowUp']) ky -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) ky += 1;
      if ((kx !== 0 || ky !== 0) && !this.spyKilled) {
        const panSpd = this.scoped ? (210 / (this.currentZoom * 0.65)) : 360;
        this.kbAimOffsetX += kx * panSpd * rawDt;
        this.kbAimOffsetY += ky * panSpd * rawDt;
        this.targetAimX = clamp(this.targetAimX + kx * panSpd * rawDt, 210, this.LW - 160);
        this.targetAimY = clamp(this.targetAimY + ky * panSpd * rawDt, 210, this.LH - 140);
      }

      if (this.scoped && !this.spyKilled) {
        this.aimX = lerp(this.aimX, this.targetAimX, 1 - Math.exp(-15 * rawDt));
        this.aimY = lerp(this.aimY, this.targetAimY, 1 - Math.exp(-15 * rawDt));
      }

      // Smooth zoom transition
      const goalZoom = (this.scoped && !this.spyKilled) ? this.zoomLevel : 1;
      this.currentZoom = lerp(this.currentZoom, goalZoom, 1 - Math.exp(-11 * rawDt));

      // Hold Breath (Shift)
      const wantHold = this.scoped && !this.spyKilled && (keys['ShiftLeft'] || keys['ShiftRight']);
      if (wantHold && !this.breathExhausted && this.breath > 0) {
        this.holdingBreath = true;
        this.breath = Math.max(0, this.breath - 28 * rawDt);
        if (this.breath <= 0) {
          this.breathExhausted = true;
          this.holdingBreath = false;
        }
        this.heartbeatTimer -= rawDt;
        if (this.heartbeatTimer <= 0) {
          this.heartbeatTimer = 0.72;
          WP.audio.playHeartbeat();
        }
      } else {
        this.holdingBreath = false;
        this.breath = Math.min(100, this.breath + 22 * rawDt);
        if (this.breath > 35) this.breathExhausted = false;
      }

      // Natural rifle breathing sway
      const swayAmp = this.scoped ? (this.holdingBreath ? 1.4 : 11.5) : 0;
      this.swayX = Math.sin(this.time * 1.45) * swayAmp + Math.cos(this.time * 2.3) * (swayAmp * 0.35);
      this.swayY = Math.sin(this.time * 2.1) * (swayAmp * 0.75) + this.recoilY;

      // Bullet flight
      if (this.bullet) {
        this.bullet.t += rawDt;
        if (this.bullet.t >= this.bullet.duration) {
          const bx = this.bullet.tx;
          const by = this.bullet.ty;
          this.bullet = null;
          this._resolveBulletImpact(bx, by);
        }
      }

      // Update NPC patrols & Spy movement
      for (let i = 0; i < this.npcs.length; i++) {
        const n = this.npcs[i];
        if (!n.alive) {
          n.fallAngle = lerp(n.fallAngle, Math.PI * 0.48, 1 - Math.exp(-8 * dt));
          continue;
        }

        if (n.fleeing) {
          if (n.isSpy) {
            // Spy sprints along fleeWaypoints toward the right helipad escape chopper
            const fwps = n.fleeWaypoints || [{ x: 1048, y: 428 }];
            const targetWp = fwps[n.fleeIdx || 0];
            const d = dist(n.x, n.y, targetWp.x, targetWp.y);
            if (d < 10) {
              if ((n.fleeIdx || 0) < fwps.length - 1) {
                n.fleeIdx = (n.fleeIdx || 0) + 1;
              } else {
                this.spyEscaped = true;
                this.game.failMission('THE SPY ESCAPED!', 'Enemy Spy "Viper" reached the evacuation helicopter at Outpost K-7. Scope in and take the clean shot!');
                return;
              }
            } else {
              n.x += ((targetWp.x - n.x) / d) * n.speed * dt;
              n.y += ((targetWp.y - n.y) / d) * n.speed * dt;
              n.dir = targetWp.x >= n.x ? 1 : -1;
              n.walkPhase += dt * 10;
            }
          } else {
            // Guards scramble toward cover bunkers
            const cx = n.x < 640 ? 485 : 795;
            const cy = 398;
            const d = dist(n.x, n.y, cx, cy);
            if (d > 22) {
              n.x += ((cx - n.x) / d) * n.speed * dt;
              n.y += ((cy - n.y) / d) * n.speed * dt;
              n.dir = cx >= n.x ? 1 : -1;
              n.walkPhase += dt * 10;
            }
          }
          continue;
        }

        // Standard patrol waypoint cycle
        const wp = n.waypoints[n.wpIdx];
        const d = dist(n.x, n.y, wp.x, wp.y);
        if (d < 4) {
          n.transmitting = !!(n.isSpy && wp.transmit);
          if (n.pauseTimer > 0) {
            n.pauseTimer -= dt;
          } else {
            n.wpIdx = (n.wpIdx + 1) % n.waypoints.length;
            n.pauseTimer = n.waypoints[n.wpIdx].pause || 2;
            n.transmitting = false;
          }
        } else {
          n.transmitting = false;
          n.x += ((wp.x - n.x) / d) * n.speed * dt;
          n.y += ((wp.y - n.y) / d) * n.speed * dt;
          n.dir = wp.x >= n.x ? 1 : -1;
          n.walkPhase += dt * 6.5;
        }
      }

      // Recon Scanner while scoped
      if (this.scoped && !this.spyKilled) {
        const rx = this.aimX + this.swayX;
        const ry = this.aimY + this.swayY;
        let hovered = null;
        for (let i = 0; i < this.npcs.length; i++) {
          const n = this.npcs[i];
          if (!n.alive) continue;
          if (dist(rx, ry, n.x, n.y - 16) < 28) {
            hovered = n;
            break;
          }
        }
        if (hovered) {
          if (this.scanTarget === hovered) {
            this.scanProgress = Math.min(1, this.scanProgress + rawDt * 2.8);
            if (this.scanProgress >= 1 && !hovered.scanned) {
              hovered.scanned = true;
              if (hovered.isSpy) {
                this.spyConfirmed = true;
                WP.audio.playTargetLock();
                this.game.addScore(150);
                this.game.updateProgress(50, 'SPY CONFIRMED — ENGAGE');
                this.game.showRadio('ARMY HQ // RECON', 'Target locked! That is Enemy Spy "Viper" with the silver briefcase. Hold SHIFT to steady breath, compensate for wind, and fire!');
              }
            }
          } else {
            this.scanTarget = hovered;
            this.scanProgress = hovered.scanned ? 1 : 0;
          }
        } else {
          this.scanTarget = null;
          this.scanProgress = 0;
        }
      }

      // Helpful Recon ping after 22s if spy still unspotted
      if (!this.spyConfirmed && !this.spyKilled && !this.hintShown && this.time > 22) {
        this.hintShown = true;
        this.game.showRadio('ARMY HQ // INTEL', 'Signal intercept detected near the central bunker & radar! Look for the dark crimson trenchcoat and pulsing cyan radio signal.');
      }

      // Finish sequence after killing the Enemy Spy
      if (this.spyKilled) {
        this.finishTimer -= rawDt;
        if (this.finishTimer <= 1.8) {
          this.scoped = false; // Pull back out to show sniper leaping off snow patch!
        }
        if (this.finishTimer <= 0) {
          this.game.startAct(3);
          return;
        }
      }

      // Update Snipe HUD
      const windArrow = this.windKnots >= 0 ? '→' : '←';
      const zoomTxt = this.scoped ? `${this.zoomLevel > 5 ? '8×' : '4×'} SCOPE` : '1× SNOW RIDGE';
      let statusTxt = 'SCAN BASE FOR ENEMY SPY';
      let statusMode = '';
      if (this.spyKilled) {
        statusTxt = 'VIPER ELIMINATED — ESCAPE!';
        statusMode = 'confirmed';
      } else if (this.alerted) {
        statusTxt = 'ALERT! STOP VIPER REACHING HELIPAD!';
        statusMode = 'alert';
      } else if (this.spyConfirmed) {
        statusTxt = 'LOCKED: ENEMY SPY "VIPER"';
        statusMode = 'confirmed';
      }
      this.game.updateSnipeUI(
        `${Math.abs(this.windKnots)} KT ${windArrow}`,
        zoomTxt,
        this.breath,
        statusTxt,
        statusMode
      );
    }

    draw(ctx, w, h) {
      const scale = Math.max(w / this.LW, h / this.LH);
      const offX = (w - this.LW * scale) * 0.5;
      const offY = (h - this.LH * scale) * 0.5;

      // Camera Zoom Transform: zooms cleanly around (aimX + swayX, aimY + swayY)
      const focusX = this.aimX + this.swayX;
      const focusY = this.aimY + this.swayY;
      const z = this.currentZoom;

      ctx.save();
      if (z > 1.02) {
        ctx.translate(w * 0.5, h * 0.5);
        ctx.scale(scale * z, scale * z);
        ctx.translate(-focusX, -focusY);
      } else {
        ctx.translate(offX, offY);
        ctx.scale(scale, scale);
      }

      // 1. Alpine Sky & Mountain Bowl Backdrop
      drawAlpineSky(ctx, this.LW, this.LH, 0.55);
      drawMountainRange(ctx, this.LW, this.LH, 60, 290, 175, 130, 19, '#1a3656', 'rgba(220,242,255,0.28)');
      drawMountainRange(ctx, this.LW, this.LH, 180, 340, 125, 105, 47, '#132a45', 'rgba(182,226,255,0.28)');

      // Snowy Valley Floor where Enemy Base sits
      const valleyGrad = ctx.createLinearGradient(0, 310, 0, 560);
      valleyGrad.addColorStop(0, '#a6cde3');
      valleyGrad.addColorStop(0.45, '#d5ecfa');
      valleyGrad.addColorStop(1, '#92b9d1');
      ctx.fillStyle = valleyGrad;
      ctx.beginPath();
      ctx.moveTo(0, 338);
      ctx.quadraticCurveTo(320, 312, 640, 326);
      ctx.quadraticCurveTo(960, 340, this.LW, 318);
      ctx.lineTo(this.LW, this.LH);
      ctx.lineTo(0, this.LH);
      ctx.closePath();
      ctx.fill();

      // Pine forest framing the valley perimeter
      const treeCoords = [
        [170, 358, 0.52], [210, 366, 0.58], [248, 356, 0.48], [285, 370, 0.55],
        [1020, 362, 0.5], [1065, 374, 0.58], [1110, 360, 0.52], [1155, 382, 0.62],
        [235, 468, 0.65], [278, 482, 0.7], [1085, 462, 0.66]
      ];
      treeCoords.forEach(([tx, ty, ts]) => drawPineTree(ctx, tx, ty, ts, '#153147', '#ddf3ff'));

      // 2. ENEMY BASE — OUTPOST K-7
      this._drawEnemyBase(ctx);

      // 3. NPCs (Guards & Enemy Spy "Viper") sorted by Y for clean depth
      const sortedNPCs = this.npcs.slice().sort((a, b) => a.y - b.y);
      sortedNPCs.forEach(n => this._drawNPC(ctx, n));

      // Active Bullet Tracer
      if (this.bullet) {
        const t = clamp(this.bullet.t / this.bullet.duration, 0, 1);
        const bx = lerp(this.bullet.sx, this.bullet.tx, t);
        const by = lerp(this.bullet.sy, this.bullet.ty, t);
        const tx = lerp(this.bullet.sx, this.bullet.tx, Math.max(0, t - 0.35));
        const ty = lerp(this.bullet.sy, this.bullet.ty, Math.max(0, t - 0.35));
        ctx.strokeStyle = '#fff5b8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }

      // World particles & popups
      this.particles.draw(ctx, 0, 0);
      this.popups.draw(ctx, 0, 0);

      // 4. FOREGROUND SUMMIT SNOW PATCH & PRONE ARMY SNIPER (Visible when unscoped / transitioning!)
      if (z < 2.2) {
        ctx.save();
        ctx.globalAlpha = clamp(1 - (z - 1) * 0.95, 0, 1);
        this._drawSummitSnowPatchAndProneSniper(ctx);
        ctx.restore();
      }

      ctx.restore();

      // Blowing snow across screen / optic
      this.game.snow.draw(ctx, w, h, this.scoped ? 0.55 : 0.72, this.windKnots * 1.4);

      // 5. SNIPER SCOPE OVERLAY OR RIDGE RETICLE
      if (this.currentZoom > 1.35) {
        this._drawSniperScopeOverlay(ctx, w, h, scale);
      } else if (!this.spyKilled) {
        this._drawRidgeAimOverlay(ctx, w, h);
      }

      // Muzzle flash screen bloom
      if (this.muzzleFlash > 0) {
        ctx.fillStyle = `rgba(255, 232, 168, ${this.muzzleFlash * 2.2})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    _drawEnemyBase(ctx) {
      ctx.save();

      // Packed snow courtyard & compound road
      ctx.fillStyle = '#bccfde';
      ctx.beginPath();
      ctx.roundRect(320, 355, 735, 128, 18);
      ctx.fill();

      // Perimeter barbed-wire fence
      ctx.strokeStyle = '#384b5c';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(318, 352, 740, 132);

      // Main Command Bunker (Center-Left)
      ctx.fillStyle = '#2c3d4f';
      ctx.fillRect(438, 326, 152, 58);
      ctx.fillStyle = '#e7f5ff'; // Snow-covered flat roof
      ctx.fillRect(434, 321, 160, 10);
      // Glowing warm bunker windows
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = this.alerted ? (Math.sin(this.time * 14) > 0 ? '#ff4655' : '#851f29') : '#ffcf76';
        ctx.fillRect(452 + i * 33, 344, 18, 12);
      }
      // Bunker door
      ctx.fillStyle = '#182430';
      ctx.fillRect(504, 362, 20, 22);

      // Communications & Radar Bunker (Center-Right)
      ctx.fillStyle = '#263647';
      ctx.fillRect(675, 320, 138, 54);
      ctx.fillStyle = '#e7f5ff';
      ctx.fillRect(671, 315, 146, 9);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = this.alerted ? '#ff4f5e' : '#8ce3ff';
        ctx.fillRect(692 + i * 36, 336, 20, 10);
      }

      // Rotating Radar Dish atop comms bunker
      const dishX = 760, dishY = 304;
      ctx.strokeStyle = '#53687c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(dishX, 315);
      ctx.lineTo(dishX, dishY);
      ctx.stroke();
      const dishSweep = Math.sin(this.time * 1.1) * 14;
      ctx.strokeStyle = '#d3e5f2';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(dishX, dishY - 6, 15, Math.PI * 0.15 + dishSweep * 0.02, Math.PI * 0.95 + dishSweep * 0.02);
      ctx.stroke();
      // Blinking red beacon on radar mast
      if (Math.sin(this.time * (this.alerted ? 18 : 4)) > 0) {
        ctx.fillStyle = '#ff4252';
        ctx.beginPath();
        ctx.arc(dishX, dishY - 22, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Snow Helipad + Evacuation Chopper (Far Right)
      const hx = 995, hy = 426;
      ctx.fillStyle = '#48596a';
      ctx.beginPath();
      ctx.ellipse(hx, hy, 56, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5b942';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 45, 17, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f5b942';
      ctx.font = '800 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('H', hx, hy + 5);

      // Parked Enemy Transport Helicopter beside helipad
      ctx.save();
      ctx.translate(1038, 412);
      ctx.fillStyle = '#1f2b36';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(20, -4, 24, 5); // Tail boom
      ctx.fillStyle = '#4da4cc';
      ctx.beginPath();
      ctx.ellipse(-12, -2, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Rotor blades (spin fast when alerted!)
      const rotorW = this.alerted ? 36 * Math.abs(Math.sin(this.time * 28)) : 34;
      ctx.strokeStyle = '#b9d4e8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-rotorW, -14);
      ctx.lineTo(rotorW, -14);
      ctx.stroke();
      ctx.restore();

      // Supply crates & snowdrifts
      ctx.fillStyle = '#495a4b';
      ctx.fillRect(614, 372, 22, 14);
      ctx.fillRect(638, 376, 16, 10);
      ctx.fillRect(838, 368, 24, 14);

      // Left Guard Watchtower + Sweeping Searchlight
      ctx.fillStyle = '#243342';
      ctx.fillRect(326, 344, 32, 24);
      ctx.strokeStyle = '#1c2833';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(330, 368); ctx.lineTo(324, 418);
      ctx.moveTo(354, 368); ctx.lineTo(360, 418);
      ctx.stroke();
      ctx.fillStyle = '#e7f5ff';
      ctx.fillRect(322, 339, 40, 6);

      // Sweeping searchlight beam from watchtower
      const beamAng = this.alerted
        ? -Math.PI * 0.28 + Math.sin(this.time * 3.5) * 0.45
        : 0.32 + Math.sin(this.time * 0.8) * 0.35;
      const g = ctx.createLinearGradient(354, 352, 354 + Math.cos(beamAng) * 280, 352 + Math.sin(beamAng) * 280);
      g.addColorStop(0, this.alerted ? 'rgba(255, 86, 98, 0.34)' : 'rgba(255, 228, 150, 0.26)');
      g.addColorStop(1, 'rgba(255, 228, 150, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(354, 352);
      ctx.lineTo(354 + Math.cos(beamAng - 0.09) * 290, 352 + Math.sin(beamAng - 0.09) * 290);
      ctx.lineTo(354 + Math.cos(beamAng + 0.09) * 290, 352 + Math.sin(beamAng + 0.09) * 290);
      ctx.closePath();
      ctx.fill();

      // Base label on gate sign
      ctx.fillStyle = 'rgba(18, 30, 44, 0.78)';
      ctx.fillRect(592, 474, 96, 15);
      ctx.fillStyle = '#f5b942';
      ctx.font = '800 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('OUTPOST K-7', 640, 485);

      ctx.restore();
    }

    _drawNPC(ctx, n) {
      ctx.save();
      ctx.translate(n.x, n.y);

      // Ground shadow
      ctx.fillStyle = 'rgba(15, 32, 48, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Radio signal pulse if Enemy Spy is transmitting (or if Recon hint triggered)
      if (n.alive && n.isSpy && (n.transmitting || this.hintShown)) {
        const ringT = (this.time * 1.15) % 1;
        ctx.strokeStyle = `rgba(108, 227, 255, ${(1 - ringT) * 0.7})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -18, 8 + ringT * 26, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (!n.alive) {
        ctx.rotate(n.fallAngle * (n.dir || 1));
      }

      const stride = n.alive ? Math.sin(n.walkPhase) * 3.5 : 0;

      // Legs
      ctx.strokeStyle = '#1d242c';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-2, -11); ctx.lineTo(-2 - stride, 0);
      ctx.moveTo(2, -11); ctx.lineTo(2 + stride, 0);
      ctx.stroke();

      if (n.isSpy) {
        // ENEMY SPY "VIPER": Distinct long dark-crimson trenchcoat, fur ushanka, silver intel briefcase!
        ctx.fillStyle = '#7e1d2c'; // Crimson spy trenchcoat
        ctx.beginPath();
        ctx.moveTo(-5.5, -21);
        ctx.lineTo(5.5, -21);
        ctx.lineTo(7, -6);
        ctx.lineTo(-7, -6);
        ctx.closePath();
        ctx.fill();
        // Coat collar & scarf
        ctx.fillStyle = '#251a1e';
        ctx.fillRect(-4.5, -22, 9, 3.5);

        // Gleaming silver intel briefcase in hand!
        const bx = n.dir * 7.5;
        ctx.fillStyle = '#e5f2fa';
        ctx.strokeStyle = '#536c80';
        ctx.lineWidth = 1;
        ctx.fillRect(bx - 4, -12, 8, 6);
        ctx.strokeRect(bx - 4, -12, 8, 6);

        // Head + Fur Ushanka Hat
        ctx.fillStyle = '#e8c4a6';
        ctx.beginPath();
        ctx.arc(0, -25.5, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2a2224';
        ctx.fillRect(-4.6, -30.5, 9.2, 4.5);
      } else {
        // ENEMY BASE GUARD: Dark charcoal arctic uniform + grey helmet + patrol rifle
        ctx.fillStyle = '#2c3945';
        ctx.fillRect(-4.5, -21, 9, 12);
        // Red guard armband
        ctx.fillStyle = '#d1434f';
        ctx.fillRect(n.dir * 2.5, -18, 2.5, 2.5);
        // Patrol rifle across chest
        ctx.strokeStyle = '#141a20';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6 * n.dir, -13);
        ctx.lineTo(9 * n.dir, -18);
        ctx.stroke();
        // Head + Steel Helmet
        ctx.fillStyle = '#e2be9e';
        ctx.beginPath();
        ctx.arc(0, -24.5, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4f5d68';
        ctx.beginPath();
        ctx.arc(0, -25.8, 4.1, Math.PI, 0);
        ctx.fill();
      }

      // Confirmed Target Diamond Bracket above Enemy Spy
      if (n.alive && n.isSpy && (this.spyConfirmed || this.alerted)) {
        const bob = Math.sin(this.time * 6) * 2;
        ctx.strokeStyle = '#ff4f5e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -44 + bob);
        ctx.lineTo(6, -38 + bob);
        ctx.lineTo(0, -32 + bob);
        ctx.lineTo(-6, -38 + bob);
        ctx.closePath();
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawSummitSnowPatchAndProneSniper(ctx) {
      ctx.save();

      // Sunlit mountaintop snow patch in the foreground!
      const snowGrad = ctx.createLinearGradient(0, 505, 0, 720);
      snowGrad.addColorStop(0, '#f3fbff');
      snowGrad.addColorStop(0.45, '#d9effc');
      snowGrad.addColorStop(1, '#9fc7e0');
      ctx.fillStyle = snowGrad;
      ctx.beginPath();
      ctx.moveTo(0, 575);
      ctx.quadraticCurveTo(280, 520, 580, 548);
      ctx.quadraticCurveTo(880, 572, this.LW, 526);
      ctx.lineTo(this.LW, this.LH);
      ctx.lineTo(0, this.LH);
      ctx.closePath();
      ctx.fill();

      // Subtle snow shadow ridge contour
      ctx.fillStyle = 'rgba(72, 118, 152, 0.22)';
      ctx.beginPath();
      ctx.ellipse(420, 636, 170, 26, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Escape Skis planted upright in the snow right behind the sniper!
      ctx.save();
      ctx.translate(215, 622);
      [-0.14, 0.08].forEach(ang => {
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = '#1e2f40';
        ctx.fillRect(-5, -108, 10, 114);
        ctx.fillStyle = '#f5b942';
        ctx.fillRect(-5, -96, 10, 12);
        ctx.restore();
      });
      // Ski poles crossed beside skis
      ctx.strokeStyle = '#9bb5c7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(22, 0); ctx.lineTo(36, -86);
      ctx.stroke();
      ctx.restore();

      // Snow-covered pine shrub for sniper concealment
      drawPineTree(ctx, 118, 668, 1.45, '#122c40', '#eaf7ff');
      drawPineTree(ctx, 1165, 662, 1.55, '#122c40', '#eaf7ff');

      // ARMY ARCTIC SNIPER LYING PRONE ON THE SNOW PATCH!
      // If spy was just eliminated, show sniper springing up toward skis!
      const rise = this.spyKilled ? clamp((1.8 - this.finishTimer) * 1.4, 0, 1) : 0;
      ctx.save();
      ctx.translate(390 - rise * 45, 616 - rise * 38);

      // Snow indentation shadow under prone body
      ctx.fillStyle = 'rgba(40, 74, 104, 0.28)';
      ctx.beginPath();
      ctx.ellipse(15, 16, 86, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Prone Legs & Boots stretched back into the snow
      ctx.fillStyle = '#d3e4ef';
      ctx.beginPath();
      ctx.roundRect(-84, -2, 72, 20, 8);
      ctx.fill();
      // Army snow boots
      ctx.fillStyle = '#232c35';
      ctx.beginPath();
      ctx.roundRect(-96, -4, 18, 22, 5);
      ctx.fill();

      // Prone Torso in White-Camo Army Parka + Olive Tactical Vest
      ctx.fillStyle = '#ebf5fb';
      ctx.strokeStyle = '#99b5c7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-18, -14, 72, 32, 12);
      ctx.fill();
      ctx.stroke();
      // Olive Army rig straps & gold insignia
      ctx.fillStyle = '#536850';
      ctx.fillRect(0, -12, 32, 26);
      ctx.fillStyle = '#f5b942';
      ctx.fillRect(10, -4, 10, 4);

      // Helmeted Head pressed down to sniper rifle cheek-rest
      ctx.fillStyle = '#dceaf3';
      ctx.strokeStyle = '#6f8799';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(58, -16, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tactical tinted goggles
      ctx.fillStyle = '#1b2836';
      ctx.fillRect(62, -21, 11, 7);
      ctx.fillStyle = '#6ce3ff';
      ctx.fillRect(65, -20, 6, 4);

      // Sniper Rifle pointing toward base + Bipod planted in the snow!
      const aimAng = clamp(Math.atan2(this.aimY - 600, this.aimX - 450), -0.75, 0.1);
      ctx.save();
      ctx.translate(64, -6);
      ctx.rotate(aimAng * 0.45);
      // Bipod legs resting in snow
      ctx.strokeStyle = '#27313b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(46, 4); ctx.lineTo(38, 28);
      ctx.moveTo(46, 4); ctx.lineTo(56, 28);
      ctx.stroke();
      // Rifle stock & barrel
      ctx.fillStyle = '#242f3a';
      ctx.fillRect(-26, -3, 98, 7);
      ctx.fillStyle = '#161e26';
      ctx.fillRect(70, -2, 34, 4.5); // Suppressor / muzzle brake
      // High-power sniper optic on top rail
      ctx.fillStyle = '#334252';
      ctx.fillRect(6, -12, 34, 8);
      ctx.fillStyle = '#6ce3ff';
      ctx.fillRect(38, -11, 3, 6);
      ctx.restore();

      ctx.restore();
      ctx.restore();
    }

    _drawRidgeAimOverlay(ctx, w, h) {
      const mx = this.game.mouse.x;
      const my = this.game.mouse.y;
      ctx.save();

      // Subtle tactical binocular reticle
      ctx.strokeStyle = 'rgba(108, 227, 255, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(mx, my, 22, 0, Math.PI * 2);
      ctx.stroke();

      // Clear prompt pill at top-center below HUD so the prone sniper on the snow patch is 100% visible
      const promptY = 96;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.84)';
      ctx.strokeStyle = 'rgba(108, 227, 255, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(w * 0.5 - 195, promptY - 19, 390, 36, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e7f8ff';
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CLICK BASE or PRESS SPACE TO ZOOM SNIPER SCOPE', w * 0.5, promptY + 4);

      ctx.restore();
    }

    _drawSniperScopeOverlay(ctx, w, h, scale) {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const radius = Math.min(w, h) * 0.43;

      ctx.save();

      // 1. Matte black optic vignette outside scope lens
      ctx.fillStyle = 'rgba(3, 8, 15, 0.96)';
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.arc(cx, cy, radius, 0, Math.PI * 2, true);
      ctx.fill();

      // Subtle cool glass inner edge shading
      const lensGrad = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius);
      lensGrad.addColorStop(0, 'rgba(108, 227, 255, 0)');
      lensGrad.addColorStop(0.85, 'rgba(8, 24, 42, 0.22)');
      lensGrad.addColorStop(1, 'rgba(2, 8, 16, 0.75)');
      ctx.fillStyle = lensGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Outer steel scope bevel ring
      ctx.strokeStyle = '#1f3042';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // 2. Precision Mil-Dot Reticle
      ctx.strokeStyle = 'rgba(14, 22, 30, 0.88)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - radius, cy); ctx.lineTo(cx + radius, cy);
      ctx.moveTo(cx, cy - radius); ctx.lineTo(cx, cy + radius);
      ctx.stroke();

      // Thick outer posts
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - radius, cy); ctx.lineTo(cx - radius * 0.46, cy);
      ctx.moveTo(cx + radius * 0.46, cy); ctx.lineTo(cx + radius, cy);
      ctx.moveTo(cx, cy + radius * 0.46); ctx.lineTo(cx, cy + radius);
      ctx.stroke();

      // Mil-dot stadia marks
      const milStep = 24;
      ctx.fillStyle = 'rgba(14, 22, 30, 0.9)';
      for (let i = -5; i <= 5; i++) {
        if (i === 0) continue;
        ctx.beginPath();
        ctx.arc(cx + i * milStep, cy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy + i * milStep, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Red glowing center dot
      ctx.fillStyle = this.holdingBreath ? '#6ce3ff' : '#ff4757';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // 3. Wind Compensation Ghost Pip (shows exact bullet impact point!)
      const windScreenDx = this.windDriftPx * scale * this.currentZoom;
      ctx.strokeStyle = 'rgba(245, 185, 66, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx + windScreenDx, cy, 5.5, 0, Math.PI * 2);
      ctx.stroke();
      const drawOutlined = (txt, x, y, fill, align = 'left', font = '800 12px "JetBrains Mono", monospace') => {
        ctx.font = font;
        ctx.textAlign = align;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(4, 12, 22, 0.88)';
        ctx.strokeText(txt, x, y);
        ctx.fillStyle = fill;
        ctx.fillText(txt, x, y);
      };
      drawOutlined('WIND IMPACT', cx + windScreenDx, cy + 17, '#ffd166', 'center', '800 9px "JetBrains Mono", monospace');

      // 4. Tactical HUD Readouts etched inside optic
      drawOutlined('RNG 420M', cx - radius * 0.62, cy - radius * 0.56, '#9be8ff', 'left');
      drawOutlined(`MAG ${this.zoomLevel > 5 ? '8.0×' : '4.0×'}`, cx - radius * 0.62, cy - radius * 0.56 + 18, '#9be8ff', 'left');

      const wDir = this.windKnots >= 0 ? '→' : '←';
      drawOutlined(`WIND ${Math.abs(this.windKnots)}KT ${wDir}`, cx + radius * 0.62, cy - radius * 0.56, '#f5b942', 'right');
      if (this.holdingBreath) {
        drawOutlined('BREATH STEADY', cx + radius * 0.62, cy - radius * 0.56 + 18, '#6ce3ff', 'right');
      } else if (this.boltCooldown > 0) {
        drawOutlined('CYCLING BOLT...', cx + radius * 0.62, cy - radius * 0.56 + 18, '#ff9866', 'right');
      }

      // 5. Recon Target Scan Tag inside Scope
      if (this.scanTarget) {
        const isSpy = this.scanTarget.isSpy;
        const done = this.scanProgress >= 1 || this.scanTarget.scanned;
        const tagY = cy + radius * 0.55;
        ctx.fillStyle = 'rgba(6, 16, 28, 0.86)';
        ctx.strokeStyle = done ? (isSpy ? '#ff4f5e' : '#85a2b8') : '#6ce3ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(cx - 148, tagY - 16, 296, 30, 6);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '800 11px "JetBrains Mono", monospace';
        if (!done) {
          ctx.fillStyle = '#6ce3ff';
          ctx.fillText(`IDENTIFYING... ${Math.round(this.scanProgress * 100)}%`, cx, tagY + 3);
        } else if (isSpy) {
          ctx.fillStyle = '#ff6d79';
          ctx.fillText('★ TARGET CONFIRMED: ENEMY SPY "VIPER"', cx, tagY + 3);
        } else {
          ctx.fillStyle = '#b4cadb';
          ctx.fillText(`${this.scanTarget.name} — NOT THE TARGET`, cx, tagY + 3);
        }
      }

      ctx.restore();
    }
  }

  WP.Act2Snipe = Act2Snipe;
})(window.WhitePeak);
