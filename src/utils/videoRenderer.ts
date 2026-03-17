import * as path from 'path';
import * as os from 'os';
import { promises as fs } from 'fs';
import type { CanvasRenderingContext2D } from 'canvas';
import { VideoScript, Scene, VideoRenderOptions } from '../agents/types';
import { FFmpegWrapper } from './ffmpegWrapper';

/**
 * Resolved rendering options with all optional fields made required, using defaults.
 */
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
  includeTransitions: true
};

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

/**
 * Wraps text into lines that fit within the given pixel width.
 */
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
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && currentLine) {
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

/**
 * Renders a title card and returns a PNG buffer.
 */
async function renderTitleCard(title: string, opts: ResolvedOptions): Promise<Buffer> {
  const { createCanvas } = await import('canvas');
  const canvas = createCanvas(opts.width, opts.height);
  const ctx = canvas.getContext('2d');

  // Background gradient
  const gradient = ctx.createLinearGradient(0, 0, opts.width, opts.height);
  gradient.addColorStop(0, '#0f0c29');
  gradient.addColorStop(0.5, '#302b63');
  gradient.addColorStop(1, '#24243e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, opts.width, opts.height);

  // Outer border
  ctx.strokeStyle = opts.accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, opts.width - 60, opts.height - 60);

  // Label
  ctx.font = `bold 28px ${opts.fontFamily}`;
  ctx.fillStyle = opts.accentColor;
  ctx.textAlign = 'center';
  ctx.fillText('▶  VIDEO PRESENTATION  ◀', opts.width / 2, 120);

  // Divider line
  ctx.strokeStyle = opts.accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(100, 150);
  ctx.lineTo(opts.width - 100, 150);
  ctx.stroke();

  // Title text (word-wrapped, large)
  ctx.font = `bold 80px ${opts.fontFamily}`;
  ctx.fillStyle = opts.textColor;
  ctx.textAlign = 'center';
  const titleLines = wrapText(ctx, title, opts.width - 200);
  const startY = opts.height / 2 - (titleLines.length - 1) * 50;
  for (let i = 0; i < titleLines.length; i++) {
    ctx.fillText(titleLines[i], opts.width / 2, startY + i * 100);
  }

  ctx.textAlign = 'left';
  return canvas.toBuffer('image/png');
}

/**
 * Renders an outro card and returns a PNG buffer.
 */
async function renderOutroCard(title: string, opts: ResolvedOptions): Promise<Buffer> {
  const { createCanvas } = await import('canvas');
  const canvas = createCanvas(opts.width, opts.height);
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createLinearGradient(0, 0, opts.width, opts.height);
  gradient.addColorStop(0, '#0f0c29');
  gradient.addColorStop(0.5, '#302b63');
  gradient.addColorStop(1, '#24243e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, opts.width, opts.height);

  ctx.strokeStyle = opts.accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, opts.width - 60, opts.height - 60);

  ctx.font = `36px ${opts.fontFamily}`;
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(title, opts.width / 2, opts.height / 2 - 80);

  ctx.font = `bold 96px ${opts.fontFamily}`;
  ctx.fillStyle = opts.textColor;
  ctx.fillText('Thank You', opts.width / 2, opts.height / 2 + 40);

  ctx.strokeStyle = opts.accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(opts.width / 2 - 200, opts.height / 2 + 80);
  ctx.lineTo(opts.width / 2 + 200, opts.height / 2 + 80);
  ctx.stroke();

  ctx.textAlign = 'left';
  return canvas.toBuffer('image/png');
}

/**
 * Renders a black transition frame and returns a PNG buffer.
 */
async function renderTransitionFrame(opts: ResolvedOptions): Promise<Buffer> {
  const { createCanvas } = await import('canvas');
  const canvas = createCanvas(opts.width, opts.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, opts.width, opts.height);
  return canvas.toBuffer('image/png');
}

/**
 * Renders a single scene to a canvas and returns a PNG buffer.
 *
 * @param scene        - The scene to render
 * @param totalScenes  - Total number of scenes (for the badge)
 * @param options      - Optional rendering overrides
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

  // Background gradient
  const gradient = ctx.createLinearGradient(0, 0, opts.width, opts.height);
  gradient.addColorStop(0, '#1a1a2e');
  gradient.addColorStop(1, '#16213e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, opts.width, opts.height);

  // Subtle border
  ctx.strokeStyle = opts.accentColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, opts.width - 40, opts.height - 40);

  // Scene badge (top-left)
  const badgeText = `Scene ${scene.number}/${totalScenes}`;
  ctx.font = `bold 24px ${opts.fontFamily}`;
  const badgeWidth = ctx.measureText(badgeText).width + 30;
  ctx.fillStyle = opts.accentColor;
  ctx.fillRect(40, 40, badgeWidth, 44);
  ctx.fillStyle = opts.textColor;
  ctx.fillText(badgeText, 55, 69);

  // Shot type badge (top-right)
  if (scene.shotType) {
    const shotText = scene.shotType.toUpperCase();
    ctx.font = `bold 20px ${opts.fontFamily}`;
    const shotWidth = ctx.measureText(shotText).width + 30;
    ctx.fillStyle = '#0f3460';
    ctx.fillRect(opts.width - shotWidth - 40, 40, shotWidth, 44);
    ctx.fillStyle = opts.accentColor;
    ctx.fillText(shotText, opts.width - shotWidth - 25, 69);
  }

  // Scene title (center, large)
  ctx.font = `bold 48px ${opts.fontFamily}`;
  ctx.fillStyle = opts.textColor;
  ctx.textAlign = 'center';
  ctx.fillText(scene.description, opts.width / 2, opts.height / 2 - 120, opts.width - 200);

  // Narration text (word-wrapped)
  ctx.font = `28px ${opts.fontFamily}`;
  ctx.fillStyle = opts.textColor;
  const narrationLines = wrapText(ctx, scene.narration, opts.width - 300);
  const lineHeight = 40;
  const startY = opts.height / 2 - 40;
  for (let i = 0; i < Math.min(narrationLines.length, MAX_NARRATION_LINES); i++) {
    ctx.fillText(narrationLines[i], opts.width / 2, startY + i * lineHeight);
  }

  // Visual notes (bottom, italic)
  if (scene.visualNotes) {
    ctx.font = `italic 22px ${opts.fontFamily}`;
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    const visualLines = wrapText(ctx, `📽 ${scene.visualNotes}`, opts.width - 300);
    const bottomY = opts.height - 120;
    for (let i = 0; i < Math.min(visualLines.length, MAX_VISUAL_NOTE_LINES); i++) {
      ctx.fillText(visualLines[i], opts.width / 2, bottomY + i * 30);
    }
  }

  // Duration badge (bottom-right)
  if (scene.duration) {
    ctx.font = `20px ${opts.fontFamily}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748b';
    ctx.fillText(`⏱ ${scene.duration}`, opts.width - 50, opts.height - 40);
  }

  ctx.textAlign = 'left';
  return canvas.toBuffer('image/png');
}

/**
 * Checks if FFmpeg is available for video rendering.
 */
export async function checkFFmpegAvailable(): Promise<boolean> {
  const ffmpeg = new FFmpegWrapper();
  return ffmpeg.isAvailable();
}

/**
 * Renders a VideoScript into an actual MP4 video file.
 *
 * @param script      - The video script with scenes
 * @param outputPath  - Where to save the MP4
 * @param options     - Rendering options (resolution, fps, theme)
 * @param onProgress  - Optional callback fired as each scene frame is rendered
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
      const framePath = path.join(tempDir, `frame_${String(frameIndex).padStart(5, '0')}.png`);
      await fs.writeFile(framePath, buffer);
      frameIndex++;
    };

    // Title card (3 seconds)
    const titleBuffer = await renderTitleCard(script.title, opts);
    const titleFrameCount = Math.max(1, opts.fps * 3);
    for (let i = 0; i < titleFrameCount; i++) {
      await writeFrame(titleBuffer);
    }

    // Transition after title card
    if (opts.includeTransitions) {
      const transitionBuffer = await renderTransitionFrame(opts);
      await writeFrame(transitionBuffer);
    }

    // Render each scene
    for (let si = 0; si < script.scenes.length; si++) {
      const scene = script.scenes[si];
      onProgress?.(si, script.scenes.length);
      const sceneBuffer = await renderSceneFrame(scene, script.scenes.length, opts);
      const durationSecs = parseDuration(scene.duration);
      const numFrames = Math.max(1, Math.floor(opts.fps * durationSecs));

      for (let i = 0; i < numFrames; i++) {
        await writeFrame(sceneBuffer);
      }

      // Transition between scenes (not after the last one)
      if (opts.includeTransitions && si < script.scenes.length - 1) {
        const transitionBuffer = await renderTransitionFrame(opts);
        await writeFrame(transitionBuffer);
      }
    }

    // Transition before outro
    if (opts.includeTransitions) {
      const transitionBuffer = await renderTransitionFrame(opts);
      await writeFrame(transitionBuffer);
    }

    // Outro card (3 seconds)
    const outroBuffer = await renderOutroCard(script.title, opts);
    const outroFrameCount = Math.max(1, opts.fps * 3);
    for (let i = 0; i < outroFrameCount; i++) {
      await writeFrame(outroBuffer);
    }

    // Combine frames into MP4
    const ffmpeg = new FFmpegWrapper();
    await ffmpeg.createVideoFromFrames(tempDir, outputPath, opts.fps);

    return outputPath;
  } finally {
    // Best-effort cleanup of temp frames
    try {
      const files = await fs.readdir(tempDir);
      await Promise.all(files.map((f) => fs.unlink(path.join(tempDir, f))));
      await fs.rmdir(tempDir);
    } catch {
      // Ignore cleanup errors
    }
  }
}
