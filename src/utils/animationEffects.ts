import type { CanvasRenderingContext2D } from 'canvas';
import type { KenBurnsStyle, TextOverlay } from '../agents/types';

// ─── Transition helpers ──────────────────────────────────────────────────────

/**
 * Generates smooth fade-crossfade transition frames blending two PNG buffers.
 *
 * @param fromBuffer  - Starting frame PNG buffer
 * @param toBuffer    - Ending frame PNG buffer
 * @param frameCount  - Number of intermediate frames to produce
 * @param width       - Canvas width in pixels
 * @param height      - Canvas height in pixels
 * @returns Array of PNG Buffers representing the transition
 */
export async function generateFadeFrames(
  fromBuffer: Buffer,
  toBuffer: Buffer,
  frameCount: number,
  width: number,
  height: number
): Promise<Buffer[]> {
  const { createCanvas, loadImage } = await import('canvas');
  const fromImg = await loadImage(fromBuffer);
  const toImg = await loadImage(toBuffer);
  const frames: Buffer[] = [];

  for (let i = 1; i <= frameCount; i++) {
    const alpha = i / frameCount;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(fromImg, 0, 0, width, height);
    ctx.globalAlpha = alpha;
    ctx.drawImage(toImg, 0, 0, width, height);
    ctx.globalAlpha = 1;
    frames.push(canvas.toBuffer('image/png'));
  }

  return frames;
}

/**
 * Generates a directional wipe transition between two PNG buffers.
 * The "to" frame slides in from the specified direction.
 *
 * @param fromBuffer  - Starting frame PNG buffer
 * @param toBuffer    - Ending frame PNG buffer
 * @param frameCount  - Number of intermediate frames to produce
 * @param direction   - Direction the new frame wipes in from
 * @param width       - Canvas width in pixels
 * @param height      - Canvas height in pixels
 * @returns Array of PNG Buffers representing the transition
 */
export async function generateWipeFrames(
  fromBuffer: Buffer,
  toBuffer: Buffer,
  frameCount: number,
  direction: 'left' | 'right' | 'up' | 'down',
  width: number,
  height: number
): Promise<Buffer[]> {
  const { createCanvas, loadImage } = await import('canvas');
  const fromImg = await loadImage(fromBuffer);
  const toImg = await loadImage(toBuffer);
  const frames: Buffer[] = [];

  for (let i = 1; i <= frameCount; i++) {
    const p = i / frameCount;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    ctx.drawImage(fromImg, 0, 0, width, height);
    ctx.save();
    ctx.beginPath();
    switch (direction) {
      case 'left':
        ctx.rect(0, 0, width * p, height);
        break;
      case 'right':
        ctx.rect(width * (1 - p), 0, width * p, height);
        break;
      case 'up':
        ctx.rect(0, 0, width, height * p);
        break;
      case 'down':
        ctx.rect(0, height * (1 - p), width, height * p);
        break;
    }
    ctx.clip();
    ctx.drawImage(toImg, 0, 0, width, height);
    ctx.restore();

    frames.push(canvas.toBuffer('image/png'));
  }

  return frames;
}

/**
 * Generates a cinematic zoom crossfade where the current frame zooms out
 * while the next frame zooms in from the centre.
 *
 * @param fromBuffer  - Starting frame PNG buffer
 * @param toBuffer    - Ending frame PNG buffer
 * @param frameCount  - Number of intermediate frames to produce
 * @param width       - Canvas width in pixels
 * @param height      - Canvas height in pixels
 * @returns Array of PNG Buffers representing the transition
 */
export async function generateZoomFrames(
  fromBuffer: Buffer,
  toBuffer: Buffer,
  frameCount: number,
  width: number,
  height: number
): Promise<Buffer[]> {
  const { createCanvas, loadImage } = await import('canvas');
  const fromImg = await loadImage(fromBuffer);
  const toImg = await loadImage(toBuffer);
  const frames: Buffer[] = [];
  const cx = width / 2;
  const cy = height / 2;

  for (let i = 1; i <= frameCount; i++) {
    const p = i / frameCount;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    // Outgoing frame: zooms out and fades away
    const fromScale = 1 + p * 0.25;
    const fromW = width * fromScale;
    const fromH = height * fromScale;
    ctx.globalAlpha = Math.max(0, 1 - p * 1.5);
    ctx.drawImage(fromImg, cx - fromW / 2, cy - fromH / 2, fromW, fromH);

    // Incoming frame: zooms in from slightly oversized
    const toScale = 1.25 - p * 0.25;
    const toW = width * toScale;
    const toH = height * toScale;
    ctx.globalAlpha = Math.min(1, p * 1.5);
    ctx.drawImage(toImg, cx - toW / 2, cy - toH / 2, toW, toH);

    ctx.globalAlpha = 1;
    frames.push(canvas.toBuffer('image/png'));
  }

  return frames;
}

// ─── Ken Burns ───────────────────────────────────────────────────────────────

/**
 * Computes the drawImage parameters for a Ken Burns animation frame.
 * The background image is slightly over-scaled so panning never shows
 * empty canvas edges.
 *
 * @param frameIndex   - Current frame index (0-based)
 * @param totalFrames  - Total number of frames in the animation
 * @param style        - Ken Burns camera movement style
 * @param width        - Canvas width in pixels
 * @param height       - Canvas height in pixels
 * @returns { drawX, drawY, drawW, drawH } suitable for ctx.drawImage
 */
export function getKenBurnsTransform(
  frameIndex: number,
  totalFrames: number,
  style: KenBurnsStyle,
  width: number,
  height: number
): { drawX: number; drawY: number; drawW: number; drawH: number } {
  const t = totalFrames > 1 ? frameIndex / (totalFrames - 1) : 0;
  const MAX_ZOOM = 0.12; // 12 % zoom range over the full animation
  const MAX_PAN = 0.06; // 6 % pan range over the full animation

  let scale = 1.0;
  let panX = 0;
  let panY = 0;

  switch (style) {
    case 'zoom-in':
      scale = 1 + t * MAX_ZOOM;
      break;
    case 'zoom-out':
      scale = 1 + MAX_ZOOM - t * MAX_ZOOM;
      break;
    case 'pan-left':
      scale = 1 + MAX_ZOOM * 0.5;
      panX = t * MAX_PAN;
      break;
    case 'pan-right':
      scale = 1 + MAX_ZOOM * 0.5;
      panX = -t * MAX_PAN;
      break;
    case 'pan-up':
      scale = 1 + MAX_ZOOM * 0.5;
      panY = t * MAX_PAN;
      break;
    case 'pan-down':
      scale = 1 + MAX_ZOOM * 0.5;
      panY = -t * MAX_PAN;
      break;
    case 'diagonal-in':
      scale = 1 + t * MAX_ZOOM;
      panX = t * MAX_PAN * 0.5;
      panY = t * MAX_PAN * 0.5;
      break;
    case 'diagonal-out':
      scale = 1 + MAX_ZOOM - t * MAX_ZOOM;
      panX = -t * MAX_PAN * 0.5;
      panY = -t * MAX_PAN * 0.5;
      break;
  }

  const drawW = width * scale;
  const drawH = height * scale;
  const drawX = -(drawW - width) / 2 + panX * width;
  const drawY = -(drawH - height) / 2 + panY * height;

  return { drawX, drawY, drawW, drawH };
}

// ─── 3-D text ────────────────────────────────────────────────────────────────

/**
 * Draws 3D extruded text by rendering layered depth-shadow copies behind the
 * main text, creating a convincing extrusion effect.
 *
 * Respects the canvas context's current textAlign setting.
 *
 * @param ctx       - 2D canvas rendering context
 * @param text      - Text string to draw
 * @param x         - X position (respects textAlign)
 * @param y         - Y baseline position
 * @param font      - CSS font string (e.g. 'bold 80px sans-serif')
 * @param mainColor - Colour of the front face
 * @param depth     - Number of depth layers (default: 6)
 * @param maxWidth  - Optional maximum pixel width constraint
 */
export function draw3DText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  mainColor: string,
  depth = 6,
  maxWidth?: number
): void {
  ctx.font = font;
  // Render back-to-front depth layers with decreasing opacity
  for (let d = depth; d >= 1; d--) {
    const alpha = Math.max(0.05, 0.6 - d * 0.08);
    ctx.fillStyle = `rgba(0,0,0,${alpha.toFixed(2)})`;
    if (maxWidth !== undefined) {
      ctx.fillText(text, x + d, y + d, maxWidth);
    } else {
      ctx.fillText(text, x + d, y + d);
    }
  }
  // Main foreground text
  ctx.fillStyle = mainColor;
  if (maxWidth !== undefined) {
    ctx.fillText(text, x, y, maxWidth);
  } else {
    ctx.fillText(text, x, y);
  }
}

// ─── Subtitle bar ────────────────────────────────────────────────────────────

/**
 * Renders a professional subtitle bar at the bottom of the frame.
 * Adds a semi-transparent black band with a coloured accent stripe.
 *
 * @param ctx        - 2D canvas rendering context
 * @param text       - Subtitle text (empty string = no-op)
 * @param width      - Canvas width in pixels
 * @param height     - Canvas height in pixels
 * @param fontFamily - Font family for the subtitle text
 * @param fontSize   - Font size in pixels (default: 36)
 * @param accentColor - Left-border accent stripe colour (default: '#e94560')
 */
export function renderSubtitleBar(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number,
  fontFamily: string,
  fontSize = 36,
  accentColor = '#e94560'
): void {
  if (!text.trim()) {
    return;
  }

  const padding = 16;
  const barHeight = fontSize + padding * 2;
  const barY = height - barHeight - 24;

  // Background bar
  ctx.fillStyle = 'rgba(0,0,0,0.80)';
  ctx.fillRect(0, barY, width, barHeight + 24);

  // Accent stripe on left edge
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, barY, 6, barHeight + 24);

  // Subtitle text
  ctx.font = `bold ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, barY + (barHeight + 24) / 2, width - 80);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

// ─── Text overlays ───────────────────────────────────────────────────────────

/**
 * Renders a single text overlay on the canvas using the overlay's configured
 * position, style, and visual effect.
 *
 * @param ctx          - 2D canvas rendering context
 * @param overlay      - Overlay configuration
 * @param canvasWidth  - Canvas width in pixels
 * @param canvasHeight - Canvas height in pixels
 * @param fontFamily   - Fallback font family
 */
export function renderTextOverlay(
  ctx: CanvasRenderingContext2D,
  overlay: TextOverlay,
  canvasWidth: number,
  canvasHeight: number,
  fontFamily: string
): void {
  const fontSize = overlay.fontSize ?? 36;
  const color = overlay.color ?? '#ffffff';
  const fontStyle = overlay.italic ? 'italic' : 'normal';
  const fontWeight = overlay.bold ? 'bold' : 'normal';
  const font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
  const px = overlay.x * canvasWidth;
  const py = overlay.y * canvasHeight;

  ctx.save();
  ctx.font = font;
  ctx.textAlign = overlay.align ?? 'left';

  switch (overlay.effect ?? 'shadow') {
    case 'shadow':
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = color;
      ctx.fillText(overlay.text, px, py);
      break;

    case 'outline':
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeText(overlay.text, px, py);
      ctx.fillStyle = color;
      ctx.fillText(overlay.text, px, py);
      break;

    case '3d':
      draw3DText(ctx, overlay.text, px, py, font, color, 5);
      break;

    default: // 'none'
      ctx.fillStyle = color;
      ctx.fillText(overlay.text, px, py);
      break;
  }

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.restore();
}
