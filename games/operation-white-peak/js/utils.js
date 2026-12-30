window.WhitePeak = window.WhitePeak || {};

// Safe polyfill for CanvasRenderingContext2D.roundRect
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = Math.min(typeof r === 'number' ? r : 0, Math.abs(w) / 2, Math.abs(h) / 2);
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
    return this;
  };
}

(function (WP) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const randInt = (lo, hi) => Math.floor(rand(lo, hi + 1));

  // Deterministic pseudo-random helper for terrain / mountain silhouettes
  function hash1(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  // Smooth 1D value noise
  function noise1D(x) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return lerp(hash1(i), hash1(i + 1), u);
  }

  // 2-Bone Inverse Kinematics solver (returns elbow/knee joint position)
  function solveIK2(sx, sy, tx, ty, l1, l2, bendDir = 1) {
    const dx = tx - sx;
    const dy = ty - sy;
    const rawD = Math.hypot(dx, dy);
    const maxR = Math.max(0.001, l1 + l2 - 0.5);
    const minR = Math.abs(l1 - l2) + 0.5;
    const d = clamp(rawD, minR, maxR);

    const baseAngle = Math.atan2(dy, dx);
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const angleA = Math.acos(cosA) * bendDir;
    const jointAngle = baseAngle + angleA;

    const jx = sx + Math.cos(jointAngle) * l1;
    const jy = sy + Math.sin(jointAngle) * l1;

    // Clamped end effector
    const ex = sx + (rawD > 0.001 ? (dx / rawD) * d : d);
    const ey = sy + (rawD > 0.001 ? (dy / rawD) * d : 0);
    return { jx, jy, ex, ey };
  }

  class ParticleSystem {
    constructor() {
      this.items = [];
    }

    clear() {
      this.items.length = 0;
    }

    spawn(opts) {
      this.items.push({
        x: opts.x || 0,
        y: opts.y || 0,
        vx: opts.vx || 0,
        vy: opts.vy || 0,
        gravity: opts.gravity !== undefined ? opts.gravity : 420,
        drag: opts.drag !== undefined ? opts.drag : 0.98,
        size: opts.size || 4,
        endSize: opts.endSize !== undefined ? opts.endSize : 0.5,
        color: opts.color || '#ffffff',
        alpha: opts.alpha !== undefined ? opts.alpha : 1,
        life: opts.life || 0.6,
        maxLife: opts.life || 0.6,
        shape: opts.shape || 'circle', // 'circle' | 'shard' | 'spark' | 'shell' | 'ring'
        angle: opts.angle || Math.random() * Math.PI * 2,
        vAngle: opts.vAngle || rand(-8, 8)
      });
    }

    burst(x, y, count, cfg = {}) {
      for (let i = 0; i < count; i++) {
        const ang = (cfg.angleCenter !== undefined)
          ? cfg.angleCenter + rand(-(cfg.spread || Math.PI), (cfg.spread || Math.PI))
          : rand(0, Math.PI * 2);
        const spd = rand(cfg.speedMin || 40, cfg.speedMax || 220);
        this.spawn({
          x: x + rand(-(cfg.jitter || 3), cfg.jitter || 3),
          y: y + rand(-(cfg.jitter || 3), cfg.jitter || 3),
          vx: Math.cos(ang) * spd + (cfg.vxBias || 0),
          vy: Math.sin(ang) * spd + (cfg.vyBias || 0),
          gravity: cfg.gravity !== undefined ? cfg.gravity : 460,
          drag: cfg.drag !== undefined ? cfg.drag : 0.97,
          size: rand(cfg.sizeMin || 2.5, cfg.sizeMax || 6),
          endSize: cfg.endSize !== undefined ? cfg.endSize : 0.5,
          color: Array.isArray(cfg.colors)
            ? cfg.colors[randInt(0, cfg.colors.length - 1)]
            : (cfg.color || '#d8f6ff'),
          alpha: cfg.alpha !== undefined ? cfg.alpha : 0.95,
          life: rand(cfg.lifeMin || 0.25, cfg.lifeMax || 0.7),
          shape: cfg.shape || 'circle'
        });
      }
    }

    update(dt) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const p = this.items[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.items.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        const d = Math.pow(p.drag, dt * 60);
        p.vx *= d;
        p.vy *= d;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.vAngle * dt;
      }
    }

    draw(ctx, camX = 0, camY = 0) {
      for (let i = 0; i < this.items.length; i++) {
        const p = this.items[i];
        const t = clamp(p.life / p.maxLife, 0, 1);
        const sx = p.x - camX;
        const sy = p.y - camY;
        const r = lerp(p.endSize, p.size, t);

        ctx.save();
        ctx.globalAlpha = p.alpha * t;

        if (p.shape === 'ring') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1, 3 * t);
          ctx.beginPath();
          ctx.arc(sx, sy, lerp(p.endSize, p.size, 1 - t), 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.shape === 'shard') {
          ctx.translate(sx, sy);
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -r * 1.3);
          ctx.lineTo(r * 0.85, 0);
          ctx.lineTo(0, r * 1.2);
          ctx.lineTo(-r * 0.7, r * 0.2);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'shell') {
          ctx.translate(sx, sy);
          ctx.rotate(p.angle);
          ctx.fillStyle = '#f5cb5c';
          ctx.fillRect(-r, -r * 0.4, r * 2, r * 0.8);
        } else if (p.shape === 'spark') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.2, r * 0.55);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - p.vx * 0.03, sy - p.vy * 0.03);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(0.5, r), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  class FloatingTextSystem {
    constructor() {
      this.items = [];
    }

    clear() {
      this.items.length = 0;
    }

    add(x, y, text, color = '#ffffff', size = 20, worldSpace = true, duration = 1.25) {
      this.items.push({
        x, y, text, color, size, worldSpace,
        vy: -56,
        life: duration,
        maxLife: duration
      });
    }

    update(dt) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const f = this.items[i];
        f.life -= dt;
        if (f.life <= 0) {
          this.items.splice(i, 1);
          continue;
        }
        f.y += f.vy * dt;
        f.vy *= Math.pow(0.95, dt * 60);
      }
    }

    draw(ctx, camX = 0, camY = 0) {
      for (let i = 0; i < this.items.length; i++) {
        const f = this.items[i];
        const t = clamp(f.life / f.maxLife, 0, 1);
        const sx = f.worldSpace ? f.x - camX : f.x;
        const sy = f.worldSpace ? f.y - camY : f.y;
        const popScale = t > 0.85 ? lerp(1.25, 1, (1 - t) / 0.15) : 1;

        ctx.save();
        ctx.globalAlpha = clamp(t * 1.4, 0, 1);
        ctx.translate(sx, sy);
        ctx.scale(popScale, popScale);
        ctx.font = `900 ${f.size}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(6, 15, 26, 0.85)';
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
      }
    }
  }

  class ScreenShake {
    constructor() {
      this.magnitude = 0;
      this.ox = 0;
      this.oy = 0;
    }

    add(amount) {
      this.magnitude = Math.min(28, Math.max(this.magnitude, amount));
    }

    update(dt) {
      if (this.magnitude > 0.1) {
        this.ox = (Math.random() * 2 - 1) * this.magnitude;
        this.oy = (Math.random() * 2 - 1) * this.magnitude;
        this.magnitude *= Math.pow(0.84, dt * 60);
      } else {
        this.magnitude = 0;
        this.ox = 0;
        this.oy = 0;
      }
    }
  }

  WP.utils = {
    clamp,
    lerp,
    dist,
    rand,
    randInt,
    hash1,
    noise1D,
    solveIK2,
    ParticleSystem,
    FloatingTextSystem,
    ScreenShake
  };
})(window.WhitePeak);
