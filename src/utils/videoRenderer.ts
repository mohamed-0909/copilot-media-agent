import * as path from 'path';
import * as os from 'os';
import { promises as fs } from 'fs';
import type { CanvasRenderingContext2D } from 'canvas';
import { VideoScript, Scene, VideoRenderOptions, KenBurnsStyle, TransitionType } from '../agents/types';
import { FFmpegWrapper } from './ffmpegWrapper';
import {
  generateFadeFrames,
  generateWipeFrames,
  generateZoomFrames,
  getKenBurnsTransform,
  draw3DText,
  renderSubtitleBar,
  renderTextOverlay
} from './animationEffects';

/** Resolved rendering options with all optional fields made required, using defaults. */
type ResolvedOptions = Required<VideoRenderOptions>;

/** Maximum number of narration lines to render on a scene frame. */
const MAX_NARRATION_LINES = 5;
/** Maximum number of visual-note lines to render on a scene frame. */
const MAX_VISUAL_NOTE_LINES = 2;

const DEFAULT_OPTIONS: ResolvedOptions = {
  width: 1920,
  height: 1080,
  fps: 1,
  backgroundColor: '#1a1a2e',
  textColor: '#ffffff',
  accentColor: '#e94560',
  fontFamily: 'sans-serif',
  includeTransitions: true,
  transitionType: 'fade',
  transitionDurationSecs: 0.5,
  enableSubtitles: true,
  kenBurnsEffect: true
};

// ─── Duration parsing ────────────────────────────────────────────────────────

/**
 * Parses a scene duration string into seconds.
 * Handles formats like "30sec", "1min", "2min", "1min 30sec", "5 minutes", etc.
 */
export function parseDuration(duration: string): number {
  const lower = duration.toLowerCase();
  let totalSeconds = 0;

  const minMatch = lower.match(/(\d+)\s*min/);
  if (minMatch) {
    totalSeconds += parseInt(minMatch[1], 10) * 60;
  }

  const secMatch = lower.match(/(\d+)\s*sec/);
  if (secMatch) {
    totalSeconds += parseInt(secMatch[1], 10);
  }

  if (totalSeconds === 0) {
    const minutesMatch = lower.match(/(\d+)\s*minute/);
    if (minutesMatch) {
      totalSeconds += parseInt(minutesMatch[1], 10) * 60;
    }
    const secondsMatch = lower.match(/(\d+)\s*second/);
    if (secondsMatch) {
      totalSeconds += parseInt(secondsMatch[1], 10);
    }
  }

  return totalSeconds > 0 ? totalSeconds : 30;
}

// ─── Text layout helper ──────────────────────────────────────────────────────

/** Wraps text into lines that fit within the given pixel width. */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

// ─── Scene content overlay (shared by static and Ken-Burns renderers) ────────

/**
 * Draws the scene content (badge, title, narration, overlays, subtitle) on
 * an already-prepared canvas context.  The background must be drawn first.
 */
function drawSceneContent(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  totalScenes: number,
  opts: ResolvedOptions
): void {
  const { width, height, fontFamily, accentColor, textColor } = opts;

  // Subtle border
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  // Scene badge (top-left)
  const badgeText = `Scene ${scene.number}/${totalScenes}`;
  ctx.font = `bold 24px ${fontFamily}`;
  const badgeWidth = ctx.measureText(badgeText).width + 30;
  ctx.fillStyle = accentColor;
  ctx.fillRect(40, 40, badgeWidth, 44);
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.fillText(badgeText, 55, 69);

  // Shot type badge (top-right)
  if (scene.shotType) {
    const shotText = scene.shotType.toUpperCase();
    ctx.font = `bold 20px ${fontFamily}`;
    const shotWidth = ctx.measureText(shotText).width + 30;
    ctx.fillStyle = '#0f3460';
    ctx.fillRect(width - shotWidth - 40, 40, shotWidth, 44);
    ctx.fillStyle = accentColor;
    ctx.fillText(shotText, width - shotWidth - 25, 69);
  }

  // Scene title — 3D extruded
  ctx.textAlign = 'center';
  draw3DText(
    ctx,
    scene.description,
    width / 2,
    height / 2 - 120,
    `bold 48px ${fontFamily}`,
    textColor,
    5,
    width - 200
  );

  // Narration (word-wrapped)
  ctx.font = `28px ${fontFamily}`;
  ctx.fillStyle = textColor;
  const narrationLines = wrapText(ctx, scene.narration, width - 300);
  const startY = height / 2 - 40;
  for (let i = 0; i < Math.min(narrationLines.length, MAX_NARRATION_LINES); i++) {
    ctx.fillText(narrationLines[i], width / 2, startY + i * 40);
  }

  // Visual notes (bottom, italic)
  if (scene.visualNotes) {
    ctx.font = `italic 22px ${fontFamily}`;
    ctx.fillStyle = '#94a3b8';
    const visualLines = wrapText(ctx, `📽 ${scene.visualNotes}`, width - 300);
    const bottomY = height - 120;
    for (let i = 0; i < Math.min(visualLines.length, MAX_VISUAL_NOTE_LINES); i++) {
      ctx.fillText(visualLines[i], width / 2, bottomY + i * 30);
    }
  }

  // Custom text overlays
  if (scene.overlays) {
    for (const overlay of scene.overlays) {
      renderTextOverlay(ctx, overlay, width, height, fontFamily);
    }
  }

  // Subtitle bar (on top of everything)
  if (opts.enableSubtitles && scene.subtitles) {
    renderSubtitleBar(ctx, scene.subtitles, width, height, fontFamily, 36, accentColor);
  }

  // Duration badge (bottom-right)
  if (scene.duration) {
    ctx.font = `20px ${fontFamily}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748b';
    ctx.fillText(`⏱ ${scene.duration}`, width - 50, height - 40);
  }

  ctx.textAlign = 'left';
}

// ─── Individual frame renderers ──────────────────────────────────────────────

/** Renders the opening title card and returns its PNG buffer. */
async function renderTitleCard(title: string, opts: ResolvedOptions): Promise<Buffer> {
  const { createCanvas } = await import('canvas');
  const { width, height, fontFamily, accentColor, textColor } = opts;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#0f0c29');
  gradient.addColorStop(0.5, '#302b63');
  gradient.addColorStop(1, '#24243e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, width - 60, height - 60);

  ctx.font = `bold 28px ${fontFamily}`;
  ctx.fillStyle = accentColor;
  ctx.textAlign = 'center';
  ctx.fillText('▶  VIDEO PRESENTATION  ◀', width / 2, 120);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(100, 150);
  ctx.lineTo(width - 100, 150);
  ctx.stroke();

  const titleLines = wrapText(ctx, title, width - 200);
  const startY = height / 2 - (titleLines.length - 1) * 50;
  for (let i = 0; i < titleLines.length; i++) {
    draw3DText(ctx, titleLines[i], width / 2, startY + i * 100, `bold 80px ${fontFamily}`, textColor, 8);
  }

  ctx.textAlign = 'left';
  return canvas.toBuffer('image/png');
}

/** Renders the closing outro card and returns its PNG buffer. */
async function renderOutroCard(title: string, opts: ResolvedOptions): Promise<Buffer> {
  const { createCanvas } = await import('canvas');
  const { width, height, fontFamily, accentColor, textColor } = opts;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#0f0c29');
  gradient.addColorStop(0.5, '#302b63');
  gradient.addColorStop(1, '#24243e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, width - 60, height - 60);

  ctx.font = `36px ${fontFamily}`;
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(title, width / 2, height / 2 - 80, width - 200);

  draw3DText(ctx, 'Thank You', width / 2, height / 2 + 40, `bold 96px ${fontFamily}`, textColor, 10);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 200, height / 2 + 90);
  ctx.lineTo(width / 2 + 200, height / 2 + 90);
  ctx.stroke();

  ctx.textAlign = 'left';
  return canvas.toBuffer('image/png');
}

/**
 * Renders a single static scene frame and returns its PNG buffer.
 *
 * @param scene       - The scene to render
 * @param totalScenes - Total number of scenes (for the scene badge)
 * @param options     - Optional rendering overrides
 */
export async function renderSceneFrame(
  scene: Scene,
  totalScenes: number,
  options: VideoRenderOptions = {}
): Promise<Buffer> {
  const opts: ResolvedOptions = { ...DEFAULT_OPTIONS, ...options };
  const { createCanvas } = await import('canvas');
  const canvas = createCanvas(opts.width, opts.height);
  const ctx = canvas.getContext('2d');

  // Dark gradient background
  const gradient = ctx.createLinearGradient(0, 0, opts.width, opts.height);
  gradient.addColorStop(0, '#1a1a2e');
  gradient.addColorStop(1, '#16213e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, opts.width, opts.height);

  drawSceneContent(ctx, scene, totalScenes, opts);
  return canvas.toBuffer('image/png');
}

/**
 * Renders one frame of a Ken Burns animated scene at the given frame index.
 * Exported for testing purposes.
 */
export async function renderKenBurnsSceneFrame(
  bgBuffer: Buffer,
  scene: Scene,
  totalScenes: number,
  frameIndex: number,
  totalFrames: number,
  style: KenBurnsStyle,
  options: VideoRenderOptions = {}
): Promise<Buffer> {
  const opts: ResolvedOptions = { ...DEFAULT_OPTIONS, ...options };
  const { createCanvas, loadImage } = await import('canvas');
  const bgImg = await loadImage(bgBuffer);
  const canvas = createCanvas(opts.width, opts.height);
  const ctx = canvas.getContext('2d');

  const { drawX, drawY, drawW, drawH } = getKenBurnsTransform(
    frameIndex,
    totalFrames,
    style,
    opts.width,
    opts.height
  );
  ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

  // Semi-transparent darkening veil for text legibility
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, opts.width, opts.height);

  drawSceneContent(ctx, scene, totalScenes, opts);
  return canvas.toBuffer('image/png');
}

// ─── Transition resolution ───────────────────────────────────────────────────

/** Derives the effective TransitionType for a scene, falling back to the global option. */
function resolveTransitionType(scene: Scene | null, opts: ResolvedOptions): TransitionType {
  const raw = scene?.transition?.toLowerCase() ?? '';
  if (raw === 'cut') { return 'cut'; }
  if (raw === 'fade' || raw === 'dissolve') { return 'fade'; }
  if (raw === 'wipe' || raw === 'wipe-left') { return 'wipe-left'; }
  if (raw === 'wipe-right') { return 'wipe-right'; }
  if (raw === 'wipe-up') { return 'wipe-up'; }
  if (raw === 'wipe-down') { return 'wipe-down'; }
  if (raw === 'zoom-in' || raw === 'zoom') { return 'zoom-in'; }
  if (raw === 'zoom-out') { return 'zoom-out'; }
  return opts.transitionType;
}

/** Calculates how many frames a transition occupies at the current FPS. */
function transitionFrameCount(opts: ResolvedOptions): number {
  return Math.max(2, Math.round(opts.fps * opts.transitionDurationSecs));
}

/** Builds the frame sequence for a given transition type. */
async function buildTransitionFrames(
  fromBuffer: Buffer,
  toBuffer: Buffer,
  type: TransitionType,
  count: number,
  opts: ResolvedOptions
): Promise<Buffer[]> {
  if (type === 'cut') { return []; }
  const { width, height } = opts;
  switch (type) {
    case 'wipe-left':  return generateWipeFrames(fromBuffer, toBuffer, count, 'left',  width, height);
    case 'wipe-right': return generateWipeFrames(fromBuffer, toBuffer, count, 'right', width, height);
    case 'wipe-up':    return generateWipeFrames(fromBuffer, toBuffer, count, 'up',    width, height);
    case 'wipe-down':  return generateWipeFrames(fromBuffer, toBuffer, count, 'down',  width, height);
    case 'zoom-in':
    case 'zoom-out':   return generateZoomFrames(fromBuffer, toBuffer, count, width, height);
    default:           return generateFadeFrames(fromBuffer, toBuffer, count, width, height);
  }
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** Checks if FFmpeg is available for video rendering. */
export async function checkFFmpegAvailable(): Promise<boolean> {
  const ffmpeg = new FFmpegWrapper();
  return ffmpeg.isAvailable();
}

/**
 * Renders a VideoScript into an actual MP4 video file.
 *
 * @param script      - The video script with scenes
 * @param outputPath  - Where to save the MP4
 * @param options     - Rendering options (resolution, fps, theme, transitions)
 * @param onProgress  - Optional callback fired as each scene starts rendering
 * @returns The output file path
 */
export async function renderVideo(
  script: VideoScript,
  outputPath: string,
  options: VideoRenderOptions = {},
  onProgress?: (sceneIndex: number, total: number) => void
): Promise<string> {
  const opts: ResolvedOptions = { ...DEFAULT_OPTIONS, ...options };
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'media-agent-frames-'));

  try {
    let frameIndex = 0;

    const writeFrame = async (buffer: Buffer): Promise<void> => {
      const framePath = path.join(
        tempDir,
        `frame_${String(frameIndex).padStart(5, '0')}.png`
      );
      await fs.writeFile(framePath, buffer);
      frameIndex++;
    };

    /** Returns the "arrival" frame for a scene — used as the crossfade target. */
    const firstFrameOf = async (scene: Scene): Promise<Buffer> => {
      if (scene.backgroundImagePath && opts.kenBurnsEffect) {
        try {
          const bgBuf = await fs.readFile(scene.backgroundImagePath);
          const style: KenBurnsStyle = (scene.animationStyle as KenBurnsStyle) ?? 'zoom-in';
          return renderKenBurnsSceneFrame(bgBuf, scene, script.scenes.length, 0, 2, style, opts);
        } catch {
          // Image unreadable — fall through to static
        }
      }
      return renderSceneFrame(scene, script.scenes.length, opts);
    };

    // ── Title card ──────────────────────────────────────────────────────────
    const titleBuffer = await renderTitleCard(script.title, opts);
    const titleFrameCount = Math.max(1, opts.fps * 3);
    for (let i = 0; i < titleFrameCount; i++) {
      await writeFrame(titleBuffer);
    }

    // Transition: title → first scene
    if (opts.includeTransitions && script.scenes.length > 0) {
      const nextFirst = await firstFrameOf(script.scenes[0]);
      const transFrames = await buildTransitionFrames(
        titleBuffer,
        nextFirst,
        resolveTransitionType(null, opts),
        transitionFrameCount(opts),
        opts
      );
      for (const tf of transFrames) { await writeFrame(tf); }
    }

    // ── Scenes ──────────────────────────────────────────────────────────────
    let prevLastFrame: Buffer = titleBuffer;

    for (let si = 0; si < script.scenes.length; si++) {
      const scene = script.scenes[si];
      onProgress?.(si, script.scenes.length);

      const durationSecs = parseDuration(scene.duration);
      const numFrames = Math.max(1, Math.floor(opts.fps * durationSecs));
      let lastFrameBuffer: Buffer = prevLastFrame;

      if (scene.backgroundImagePath && opts.kenBurnsEffect) {
        // Ken Burns animated scene
        try {
          const bgBuf = await fs.readFile(scene.backgroundImagePath);
          const style: KenBurnsStyle = (scene.animationStyle as KenBurnsStyle) ?? 'zoom-in';
          for (let fi = 0; fi < numFrames; fi++) {
            const frameBuf = await renderKenBurnsSceneFrame(
              bgBuf, scene, script.scenes.length, fi, numFrames, style, opts
            );
            lastFrameBuffer = frameBuf;
            await writeFrame(frameBuf);
          }
        } catch {
          // Image unreadable — static fallback
          const staticFrame = await renderSceneFrame(scene, script.scenes.length, opts);
          lastFrameBuffer = staticFrame;
          for (let i = 0; i < numFrames; i++) { await writeFrame(staticFrame); }
        }
      } else {
        // Static scene
        const staticFrame = await renderSceneFrame(scene, script.scenes.length, opts);
        lastFrameBuffer = staticFrame;
        for (let i = 0; i < numFrames; i++) { await writeFrame(staticFrame); }
      }

      prevLastFrame = lastFrameBuffer;

      // Transition between scenes
      if (opts.includeTransitions && si < script.scenes.length - 1) {
        const nextScene = script.scenes[si + 1];
        const nextFirst = await firstFrameOf(nextScene);
        const transFrames = await buildTransitionFrames(
          lastFrameBuffer,
          nextFirst,
          resolveTransitionType(scene, opts),
          transitionFrameCount(opts),
          opts
        );
        for (const tf of transFrames) { await writeFrame(tf); }
      }
    }

    // ── Outro card ──────────────────────────────────────────────────────────
    const outroBuffer = await renderOutroCard(script.title, opts);

    if (opts.includeTransitions) {
      const transFrames = await buildTransitionFrames(
        prevLastFrame,
        outroBuffer,
        resolveTransitionType(null, opts),
        transitionFrameCount(opts),
        opts
      );
      for (const tf of transFrames) { await writeFrame(tf); }
    }

    const outroFrameCount = Math.max(1, opts.fps * 3);
    for (let i = 0; i < outroFrameCount; i++) { await writeFrame(outroBuffer); }

    // ── Assemble MP4 ────────────────────────────────────────────────────────
    const ffmpegWrapper = new FFmpegWrapper();
    await ffmpegWrapper.createVideoFromFrames(tempDir, outputPath, opts.fps);

    return outputPath;
  } finally {
    try {
      const files = await fs.readdir(tempDir);
      await Promise.all(files.map((f: string) => fs.unlink(path.join(tempDir, f))));
      await fs.rmdir(tempDir);
    } catch {
      // Ignore cleanup errors
    }
  }
}
