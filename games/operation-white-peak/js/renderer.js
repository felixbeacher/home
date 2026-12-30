window.WhitePeak = window.WhitePeak || {};

(function (WP) {
  const { hash1, lerp } = WP.utils;

  class SnowField {
    constructor(count = 140) {
      this.flakes = [];
      for (let i = 0; i < count; i++) {
        this.flakes.push({
          x: Math.random(),
          y: Math.random(),
          r: 1.0 + Math.random() * 2.6,
          speedY: 0.04 + Math.random() * 0.12,
          drift: Math.random() * Math.PI * 2,
          depth: 0.35 + Math.random() * 0.65
        });
      }
      this.time = 0;
    }

    update(dt, windX = 0.08, speedBoost = 1) {
      this.time += dt;
      for (let i = 0; i < this.flakes.length; i++) {
        const f = this.flakes[i];
        f.x += (windX * f.depth + Math.sin(this.time * 1.4 + f.drift) * 0.012) * dt * speedBoost;
        f.y += f.speedY * f.depth * dt * speedBoost;
        if (f.y > 1.03) { f.y = -0.03; f.x = Math.random(); }
        if (f.y < -0.04) { f.y = 1.02; }
        if (f.x > 1.04) f.x -= 1.08;
        if (f.x < -0.04) f.x += 1.08;
      }
    }

    draw(ctx, w, h, alpha = 0.85, streakX = 0) {
      ctx.save();
      for (let i = 0; i < this.flakes.length; i++) {
        const f = this.flakes[i];
        const px = f.x * w;
        const py = f.y * h;
        ctx.globalAlpha = alpha * (0.35 + f.depth * 0.65);
        if (Math.abs(streakX) > 4) {
          ctx.strokeStyle = '#e8f7ff';
          ctx.lineWidth = Math.max(1, f.r * 0.65);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - streakX * f.depth, py - f.r * 0.8);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#eef8ff';
          ctx.beginPath();
          ctx.arc(px, py, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function drawAlpineSky(ctx, w, h, alpenglow = 0.45) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#071426');
    grad.addColorStop(0.38, '#132c4c');
    grad.addColorStop(0.72, '#2d5882');
    grad.addColorStop(1, alpenglow > 0.5 ? '#c68b7c' : '#6d9ec4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizon glow
    const sunGlow = ctx.createRadialGradient(w * 0.78, h * 0.62, 10, w * 0.78, h * 0.62, Math.max(w, h) * 0.52);
    sunGlow.addColorStop(0, `rgba(255, 200, 148, ${0.32 * alpenglow})`);
    sunGlow.addColorStop(0.45, `rgba(176, 132, 165, ${0.15 * alpenglow})`);
    sunGlow.addColorStop(1, 'rgba(20, 40, 70, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, h);

    // Faint crisp alpine stars near zenith
    ctx.save();
    for (let i = 0; i < 36; i++) {
      const sx = hash1(i * 19.3) * w;
      const sy = hash1(i * 41.7) * h * 0.36;
      const r = 0.7 + hash1(i * 7.1) * 1.1;
      ctx.globalAlpha = 0.25 + hash1(i * 13.7) * 0.45;
      ctx.fillStyle = '#d9f0ff';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMountainRange(ctx, w, h, scrollX, baseY, amp, step, seed, colorFill, snowColor) {
    ctx.save();
    const startIdx = Math.floor(scrollX / step) - 2;
    const count = Math.ceil(w / step) + 5;

    // Main silhouette
    ctx.beginPath();
    ctx.moveTo(-40, h + 40);
    const pts = [];
    for (let i = 0; i <= count; i++) {
      const idx = startIdx + i;
      const x = idx * step - scrollX;
      const n1 = hash1(idx * 1.37 + seed);
      const n2 = hash1(idx * 2.91 + seed + 17);
      const peak = (idx % 2 === 0 ? 0.55 + n1 * 0.45 : n2 * 0.38);
      const y = baseY - peak * amp;
      pts.push({ x, y });
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + 40, h + 40);
    ctx.closePath();
    ctx.fillStyle = colorFill;
    ctx.fill();

    // Sunlit right-facing snow facets on peaks
    if (snowColor) {
      ctx.fillStyle = snowColor;
      for (let i = 1; i < pts.length - 1; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const next = pts[i + 1];
        if (curr.y < prev.y && curr.y < next.y) {
          ctx.beginPath();
          ctx.moveTo(curr.x, curr.y);
          ctx.lineTo(lerp(curr.x, next.x, 0.72), lerp(curr.y, next.y, 0.72));
          ctx.lineTo(curr.x + (next.x - curr.x) * 0.14, lerp(curr.y, Math.max(prev.y, next.y), 0.56));
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawPineTree(ctx, x, y, scale = 1, color = '#12293d', snow = '#e3f4ff') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Trunk
    ctx.fillStyle = '#2d221c';
    ctx.fillRect(-3, -12, 6, 14);

    // 3 tiered conifer boughs
    const tiers = [
      { top: -64, bot: -36, w: 14 },
      { top: -48, bot: -20, w: 20 },
      { top: -32, bot: -6, w: 26 }
    ];
    tiers.forEach(t => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, t.top);
      ctx.lineTo(t.w, t.bot);
      ctx.lineTo(-t.w, t.bot);
      ctx.closePath();
      ctx.fill();

      // Snow cap on right/top side
      ctx.fillStyle = snow;
      ctx.beginPath();
      ctx.moveTo(0, t.top);
      ctx.lineTo(t.w * 0.55, lerp(t.top, t.bot, 0.52));
      ctx.lineTo(0, lerp(t.top, t.bot, 0.42));
      ctx.lineTo(-t.w * 0.35, lerp(t.top, t.bot, 0.48));
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  // Animated alpine vista for the Title Screen
  function drawTitleBackdrop(ctx, w, h, time, snow) {
    drawAlpineSky(ctx, w, h, 0.72);
    drawMountainRange(ctx, w, h, time * 4, h * 0.64, h * 0.34, 150, 11, '#1a3554', 'rgba(220,242,255,0.22)');
    drawMountainRange(ctx, w, h, time * 9 + 120, h * 0.75, h * 0.28, 120, 31, '#10243b', 'rgba(182,226,255,0.28)');
    drawMountainRange(ctx, w, h, time * 16 + 340, h * 0.88, h * 0.22, 95, 53, '#0a192b', 'rgba(142,202,240,0.25)');

    // Distant enemy base glowing lights in valley
    const bx = w * 0.76;
    const by = h * 0.79;
    ctx.save();
    // Sweeping searchlight beams
    const sweep1 = -Math.PI * 0.68 + Math.sin(time * 0.9) * 0.45;
    const sweep2 = -Math.PI * 0.34 + Math.cos(time * 0.75) * 0.38;
    [sweep1, sweep2].forEach((ang, i) => {
      const ox = bx + (i === 0 ? -42 : 46);
      const oy = by - 6;
      const g = ctx.createLinearGradient(ox, oy, ox + Math.cos(ang) * 280, oy + Math.sin(ang) * 280);
      g.addColorStop(0, 'rgba(255, 224, 148, 0.34)');
      g.addColorStop(1, 'rgba(255, 224, 148, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(ang - 0.08) * 290, oy + Math.sin(ang - 0.08) * 290);
      ctx.lineTo(ox + Math.cos(ang + 0.08) * 290, oy + Math.sin(ang + 0.08) * 290);
      ctx.closePath();
      ctx.fill();
    });

    // Warm base windows
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i === 3 ? '#ff5560' : '#ffcf78';
      ctx.globalAlpha = 0.75 + Math.sin(time * 4 + i) * 0.15;
      ctx.fillRect(bx - 52 + i * 16, by - 4 + (i % 2) * 3, 5, 3);
    }
    ctx.restore();

    // Foreground snowy ridge silhouette on left
    ctx.fillStyle = '#071320';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.66);
    ctx.lineTo(w * 0.24, h * 0.76);
    ctx.lineTo(w * 0.42, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Pine silhouettes on left ridge
    drawPineTree(ctx, w * 0.08, h * 0.74, 1.35, '#0c1c2e', '#93c8e8');
    drawPineTree(ctx, w * 0.16, h * 0.79, 1.05, '#0c1c2e', '#93c8e8');
    drawPineTree(ctx, w * 0.23, h * 0.85, 0.9, '#0c1c2e', '#93c8e8');

    snow.draw(ctx, w, h, 0.75, 4);
  }

  WP.renderer = {
    SnowField,
    drawAlpineSky,
    drawMountainRange,
    drawPineTree,
    drawTitleBackdrop
  };
})(window.WhitePeak);
