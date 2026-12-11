import {
  STORY_TITLE_EN,
  STORY_TITLE_ZH,
  StoryScene,
  SubtitleMode,
  SubtitlePlacement,
} from '../data/story';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

const particlePools = new Map<string, Particle[]>();

function getParticles(effect: StoryScene['effect'], count: number): Particle[] {
  const key = `${effect}:${count}`;
  const existing = particlePools.get(key);
  if (existing) return existing;

  const list: Particle[] = [];
  for (let i = 0; i < count; i++) {
    // Deterministic pseudo-random seeding for smooth repeatable animations
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const r1 = s1 - Math.floor(s1);
    const s2 = Math.sin((i + 17) * 78.233) * 19341.123;
    const r2 = s2 - Math.floor(s2);
    const s3 = Math.sin((i + 53) * 41.123) * 28173.91;
    const r3 = s3 - Math.floor(s3);

    list.push({
      x: r1,
      y: r2,
      vx: (r3 - 0.5) * 0.04,
      vy: effect === 'rain' ? 0.55 + r3 * 0.45 : -0.02 - r3 * 0.035,
      size: effect === 'rain' ? 14 + r3 * 16 : 2 + r3 * 3.5,
      alpha: 0.25 + r3 * 0.55,
      phase: r1 * Math.PI * 2,
    });
  }
  particlePools.set(key, list);
  return list;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  scale: number,
  offsetX: number,
  offsetY: number,
  alpha = 1
) {
  if (!img.complete || img.naturalWidth === 0) return;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = width / height;
  let drawW = width;
  let drawH = height;

  if (imgRatio > canvasRatio) {
    drawH = height * scale;
    drawW = drawH * imgRatio;
  } else {
    drawW = width * scale;
    drawH = drawW / imgRatio;
  }

  const x = (width - drawW) / 2 + offsetX;
  const y = (height - drawH) / 2 + offsetY;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, x, y, drawW, drawH);
  ctx.restore();
}

function drawAtmosphericEffect(
  ctx: CanvasRenderingContext2D,
  effect: StoryScene['effect'],
  timeSec: number,
  width: number,
  height: number
) {
  ctx.save();
  if (effect === 'rain') {
    const drops = getParticles('rain', 48);
    ctx.strokeStyle = 'rgba(219, 234, 254, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (const p of drops) {
      const px = ((p.x + timeSec * 0.16) % 1.15 - 0.05) * width;
      const py = ((p.y + timeSec * p.vy) % 1.1 - 0.05) * height * 0.78;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 6, py + p.size);
      ctx.stroke();
    }
  } else if (effect === 'sunbeam') {
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 1.4);
    const grad = ctx.createLinearGradient(width * 0.65, 0, width * 0.35, height * 0.55);
    grad.addColorStop(0, `rgba(253, 224, 71, ${0.14 + pulse * 0.08})`);
    grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(width * 0.45, 0);
    ctx.lineTo(width * 0.9, 0);
    ctx.lineTo(width * 0.58, height * 0.56);
    ctx.lineTo(width * 0.25, height * 0.56);
    ctx.closePath();
    ctx.fill();

    const drops = getParticles('sunbeam', 18);
    for (const p of drops) {
      const px = p.x * width + Math.sin(timeSec * 1.2 + p.phase) * 10;
      const py = ((p.y + timeSec * p.vy + 10) % 0.72) * height;
      const a = p.alpha * (0.6 + 0.4 * Math.sin(timeSec * 2 + p.phase));
      ctx.fillStyle = `rgba(186, 230, 253, ${a})`;
      ctx.beginPath();
      ctx.arc(px, py, p.size * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const color =
      effect === 'dew'
        ? '236, 253, 245'
        : effect === 'dust'
          ? '253, 230, 138'
          : '254, 240, 138';
    const particles = getParticles(effect, 24);
    for (const p of particles) {
      const px = ((p.x + Math.sin(timeSec * 0.6 + p.phase) * 0.03 + timeSec * p.vx + 10) % 1) * width;
      const py = ((p.y + timeSec * p.vy + 10) % 0.76) * height;
      const flicker = 0.55 + 0.45 * Math.sin(timeSec * 2.1 + p.phase);
      ctx.fillStyle = `rgba(${color}, ${p.alpha * flicker})`;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function wrapCjkLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    const candidate = current + ch;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = ch;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface RenderFrameOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  scene: StoryScene;
  prevScene?: StoryScene | null;
  sceneProgress: number; // 0..1 within scene
  globalTimeSec: number;
  images: Record<number, HTMLImageElement>;
  drawSubtitles: boolean;
  subtitleMode: SubtitleMode;
  subtitlePlacement: SubtitlePlacement;
  reducedMotion?: boolean;
}

export function drawVideoSceneFrame(opts: RenderFrameOptions) {
  const {
    ctx,
    width,
    height,
    scene,
    prevScene,
    sceneProgress,
    globalTimeSec,
    images,
    drawSubtitles,
    subtitleMode,
    subtitlePlacement,
    reducedMotion = false,
  } = opts;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  const clamped = Math.max(0, Math.min(1, sceneProgress));
  // Ease in-out curve for gentle cinematic Ken Burns drift
  const eased = reducedMotion ? 0.5 : clamped;

  const kb = scene.kenBurns;
  const scale = kb.startScale + (kb.endScale - kb.startScale) * eased;
  const offsetX = kb.startX + (kb.endX - kb.startX) * eased;
  const offsetY = kb.startY + (kb.endY - kb.startY) * eased;

  const artBottom =
    subtitlePlacement === 'bottom-bar' ? Math.round(height * 0.74) : height;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, artBottom);
  ctx.clip();

  // Crossfade from previous scene during first 0.45s (approx 8% of scene)
  const crossfadeAlpha = prevScene && clamped < 0.08 ? clamped / 0.08 : 1;
  if (prevScene && crossfadeAlpha < 1 && images[prevScene.id]) {
    const prevKb = prevScene.kenBurns;
    drawCoverImage(
      ctx,
      images[prevScene.id],
      width,
      artBottom,
      prevKb.endScale,
      prevKb.endX,
      prevKb.endY,
      1
    );
  }

  const currentImg = images[scene.id];
  if (currentImg) {
    drawCoverImage(
      ctx,
      currentImg,
      width,
      artBottom,
      scale,
      offsetX,
      offsetY,
      crossfadeAlpha
    );
  }

  if (!reducedMotion) {
    drawAtmosphericEffect(ctx, scene.effect, globalTimeSec, width, artBottom);
  }

  // Subtle top scrim for story title legibility
  const topScrim = ctx.createLinearGradient(0, 0, 0, height * 0.16);
  topScrim.addColorStop(0, 'rgba(15, 23, 42, 0.65)');
  topScrim.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, width, height * 0.16);

  ctx.restore();

  // Top storybook header baked into frame
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.font = `600 ${Math.round(width * 0.042)}px "Fraunces", Georgia, serif`;
  ctx.shadowColor = 'rgba(15, 23, 42, 0.65)';
  ctx.shadowBlur = 10;
  ctx.fillText(STORY_TITLE_EN, width / 2, Math.round(height * 0.036));

  ctx.fillStyle = 'rgba(253, 230, 138, 0.92)';
  ctx.font = `500 ${Math.round(width * 0.026)}px "Noto Sans SC", sans-serif`;
  ctx.fillText(
    `${STORY_TITLE_ZH} · 0${scene.id}/06`,
    width / 2,
    Math.round(height * 0.082)
  );
  ctx.restore();

  // Bottom subtitle band scrim
  if (subtitlePlacement === 'bottom-bar') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, artBottom, width, height - artBottom);
    const seamGrad = ctx.createLinearGradient(0, artBottom - 40, 0, artBottom);
    seamGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
    seamGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = seamGrad;
    ctx.fillRect(0, artBottom - 40, width, 40);
  } else {
    const bottomScrim = ctx.createLinearGradient(0, height * 0.54, 0, height);
    bottomScrim.addColorStop(0, 'rgba(15, 23, 42, 0)');
    bottomScrim.addColorStop(0.36, 'rgba(15, 23, 42, 0.72)');
    bottomScrim.addColorStop(1, 'rgba(15, 23, 42, 0.94)');
    ctx.fillStyle = bottomScrim;
    ctx.fillRect(0, height * 0.54, width, height * 0.46);
  }

  // Burned-in subtitles for canvas video export
  if (drawSubtitles) {
    drawCanvasSubtitles(ctx, width, height, scene, clamped, subtitleMode, subtitlePlacement);
  }
}

function drawCanvasSubtitles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: StoryScene,
  sceneProgress: number,
  subtitleMode: SubtitleMode,
  subtitlePlacement: SubtitlePlacement
) {
  ctx.save();
  const maxTextWidth = width * 0.86;
  const enFontSize = Math.round(width * 0.039);
  const zhFontSize = Math.round(width * 0.036);
  const enLineHeight = Math.round(enFontSize * 1.38);
  const zhLineHeight = Math.round(zhFontSize * 1.42);

  ctx.font = `600 ${enFontSize}px "Plus Jakarta Sans", sans-serif`;
  const enLines = subtitleMode === 'zh' ? [] : wrapTextLines(ctx, scene.en, maxTextWidth);

  ctx.font = `500 ${zhFontSize}px "Noto Sans SC", sans-serif`;
  const zhLines = subtitleMode === 'en' ? [] : wrapCjkLines(ctx, scene.zh, maxTextWidth);

  const totalEnHeight = enLines.length * enLineHeight;
  const gapBetween = enLines.length > 0 && zhLines.length > 0 ? Math.round(height * 0.016) : 0;
  const totalZhHeight = zhLines.length * zhLineHeight;
  const blockHeight = totalEnHeight + gapBetween + totalZhHeight;

  const zoneTop =
    subtitlePlacement === 'bottom-bar' ? height * 0.74 : height * 0.71;
  const zoneHeight = height - zoneTop;
  let cursorY = zoneTop + Math.max(16, (zoneHeight - blockHeight) / 2 - 6);

  // Word-by-word highlight calculation for English subtitle
  const allWords = scene.en.split(/\s+/).filter(Boolean);
  const activeWordIdx = Math.min(
    allWords.length - 1,
    Math.floor(sceneProgress * allWords.length)
  );

  if (enLines.length > 0) {
    ctx.font = `600 ${enFontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textBaseline = 'top';
    let globalWordCursor = 0;

    for (const line of enLines) {
      const lineWords = line.split(/\s+/).filter(Boolean);
      const lineWidth = ctx.measureText(line).width;
      let cursorX = (width - lineWidth) / 2;

      for (let i = 0; i < lineWords.length; i++) {
        const w = lineWords[i];
        const suffix = i < lineWords.length - 1 ? ' ' : '';
        const isHighlighted = globalWordCursor <= activeWordIdx;
        const isCurrent = globalWordCursor === activeWordIdx;

        ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
        ctx.shadowBlur = 8;
        ctx.fillStyle = isCurrent
          ? '#FBBF24'
          : isHighlighted
            ? '#FFFFFF'
            : 'rgba(226, 232, 240, 0.86)';
        ctx.textAlign = 'left';
        ctx.fillText(w + suffix, cursorX, cursorY);
        cursorX += ctx.measureText(w + suffix).width;
        globalWordCursor++;
      }
      cursorY += enLineHeight;
    }
  }

  cursorY += gapBetween;

  if (zhLines.length > 0) {
    ctx.font = `500 ${zhFontSize}px "Noto Sans SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#FDE68A';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 8;

    for (const line of zhLines) {
      ctx.fillText(line, width / 2, cursorY);
      cursorY += zhLineHeight;
    }
  }

  ctx.restore();
}
