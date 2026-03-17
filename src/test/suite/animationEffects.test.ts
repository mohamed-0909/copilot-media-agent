import * as assert from 'assert';
import {
  generateFadeFrames,
  generateWipeFrames,
  generateZoomFrames,
  getKenBurnsTransform,
  renderSubtitleBar,
  renderTextOverlay
} from '../../utils/animationEffects';
import { renderSceneFrame, renderKenBurnsSceneFrame } from '../../utils/videoRenderer';
import { Scene, VideoRenderOptions } from '../../agents/types';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';

/** Creates a small solid-colour PNG buffer for use as a test frame. */
async function makeSolidFrame(
  width: number,
  height: number,
  color: string
): Promise<Buffer> {
  const { createCanvas } = await import('canvas');
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return canvas.toBuffer('image/png');
}

/** Checks that a buffer starts with the PNG magic bytes. */
function isPng(buf: Buffer): boolean {
  return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
}

const W = 320;
const H = 180;

suite('Animation Effects', () => {
  // ── Transition frame generators ──────────────────────────────────────────

  suite('generateFadeFrames', () => {
    test('returns the requested number of frames', async () => {
      const from = await makeSolidFrame(W, H, '#ff0000');
      const to = await makeSolidFrame(W, H, '#0000ff');
      const frames = await generateFadeFrames(from, to, 5, W, H);
      assert.strictEqual(frames.length, 5);
    });

    test('each frame is a valid PNG buffer', async () => {
      const from = await makeSolidFrame(W, H, '#ff0000');
      const to = await makeSolidFrame(W, H, '#0000ff');
      const frames = await generateFadeFrames(from, to, 3, W, H);
      for (const f of frames) {
        assert.ok(isPng(f), 'Expected PNG magic bytes');
        assert.ok(f.length > 0);
      }
    });
  });

  suite('generateWipeFrames', () => {
    for (const dir of ['left', 'right', 'up', 'down'] as const) {
      test(`direction "${dir}" produces correct frame count`, async () => {
        const from = await makeSolidFrame(W, H, '#ff0000');
        const to = await makeSolidFrame(W, H, '#00ff00');
        const frames = await generateWipeFrames(from, to, 4, dir, W, H);
        assert.strictEqual(frames.length, 4);
        for (const f of frames) {
          assert.ok(isPng(f));
        }
      });
    }
  });

  suite('generateZoomFrames', () => {
    test('returns the requested number of frames', async () => {
      const from = await makeSolidFrame(W, H, '#ffffff');
      const to = await makeSolidFrame(W, H, '#000000');
      const frames = await generateZoomFrames(from, to, 6, W, H);
      assert.strictEqual(frames.length, 6);
    });

    test('each frame is a valid PNG', async () => {
      const from = await makeSolidFrame(W, H, '#ffffff');
      const to = await makeSolidFrame(W, H, '#000000');
      const frames = await generateZoomFrames(from, to, 3, W, H);
      for (const f of frames) {
        assert.ok(isPng(f));
      }
    });
  });

  // ── Ken Burns transform ──────────────────────────────────────────────────

  suite('getKenBurnsTransform', () => {
    const cases: Array<{ style: Parameters<typeof getKenBurnsTransform>[2] }> = [
      { style: 'zoom-in' },
      { style: 'zoom-out' },
      { style: 'pan-left' },
      { style: 'pan-right' },
      { style: 'pan-up' },
      { style: 'pan-down' },
      { style: 'diagonal-in' },
      { style: 'diagonal-out' }
    ];

    for (const { style } of cases) {
      test(`"${style}" returns finite draw dimensions`, () => {
        const result = getKenBurnsTransform(0, 10, style, W, H);
        assert.ok(isFinite(result.drawX));
        assert.ok(isFinite(result.drawY));
        assert.ok(result.drawW > 0);
        assert.ok(result.drawH > 0);
      });
    }

    test('zoom-in drawW grows over time (t=0 < t=1)', () => {
      const r0 = getKenBurnsTransform(0, 10, 'zoom-in', W, H);
      const r9 = getKenBurnsTransform(9, 10, 'zoom-in', W, H);
      assert.ok(r9.drawW > r0.drawW, 'drawW should increase over time for zoom-in');
      assert.ok(r9.drawW > W, 'At t=1 the image should be over-scaled (drawW > canvas width)');
    });

    test('zoom-out drawW shrinks over time (t=0 > t=1, but always > canvas width)', () => {
      const r0 = getKenBurnsTransform(0, 10, 'zoom-out', W, H);
      const r9 = getKenBurnsTransform(9, 10, 'zoom-out', W, H);
      assert.ok(r9.drawW < r0.drawW, 'drawW should decrease over time for zoom-out');
      assert.ok(r9.drawW >= W, 'drawW should never be smaller than the canvas width');
    });

    test('handles totalFrames=1 without division-by-zero', () => {
      const r = getKenBurnsTransform(0, 1, 'zoom-in', W, H);
      assert.ok(isFinite(r.drawX));
      assert.ok(isFinite(r.drawY));
    });
  });

  // ── Canvas drawing helpers ───────────────────────────────────────────────

  suite('renderSubtitleBar', () => {
    test('does not throw for non-empty text', async () => {
      const { createCanvas } = await import('canvas');
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext('2d');
      assert.doesNotThrow(() => renderSubtitleBar(ctx, 'Hello World', W, H, 'sans-serif'));
    });

    test('is a no-op for empty text', async () => {
      const { createCanvas } = await import('canvas');
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext('2d');
      // Should not throw
      renderSubtitleBar(ctx, '', W, H, 'sans-serif');
      renderSubtitleBar(ctx, '   ', W, H, 'sans-serif');
    });
  });

  suite('renderTextOverlay', () => {
    const effects = ['none', 'shadow', 'outline', '3d'] as const;
    for (const effect of effects) {
      test(`effect "${effect}" does not throw`, async () => {
        const { createCanvas } = await import('canvas');
        const canvas = createCanvas(W, H);
        const ctx = canvas.getContext('2d');
        assert.doesNotThrow(() =>
          renderTextOverlay(
            ctx,
            { text: 'Test Overlay', x: 0.1, y: 0.5, effect },
            W, H, 'sans-serif'
          )
        );
      });
    }
  });

  // ── Ken Burns scene frame rendering ─────────────────────────────────────

  suite('renderKenBurnsSceneFrame', () => {
    const scene: Scene = {
      number: 1,
      description: 'Product Reveal',
      narration: 'Introducing our flagship product.',
      visualNotes: 'Dramatic lighting, centred composition',
      duration: '8sec',
      shotType: 'wide',
      transition: 'fade',
      subtitles: 'The Future Arrives',
      animationStyle: 'zoom-in',
      overlays: [
        { text: 'NEW PRODUCT', x: 0.5, y: 0.2, fontSize: 32, color: '#ffffff', bold: true, align: 'center', effect: '3d' }
      ]
    };

    let bgPngPath: string;

    suiteSetup(async () => {
      // Create a small test PNG in a temp directory
      const buf = await makeSolidFrame(W, H, '#112244');
      bgPngPath = path.join(os.tmpdir(), 'test_kb_bg.png');
      fs.writeFileSync(bgPngPath, buf);
    });

    suiteTeardown(() => {
      try { fs.unlinkSync(bgPngPath); } catch { /* ignore */ }
    });

    test('returns a valid PNG buffer', async () => {
      const bgBuf = fs.readFileSync(bgPngPath);
      const opts: VideoRenderOptions = { width: W, height: H };
      const result = await renderKenBurnsSceneFrame(bgBuf, scene, 3, 0, 10, 'zoom-in', opts);
      assert.ok(isPng(result), 'Should be a PNG');
      assert.ok(result.length > 0);
    });

    test('all frames in an animation produce valid PNGs', async () => {
      const bgBuf = fs.readFileSync(bgPngPath);
      const opts: VideoRenderOptions = { width: W, height: H };
      const total = 5;
      for (let fi = 0; fi < total; fi++) {
        const buf = await renderKenBurnsSceneFrame(bgBuf, scene, 3, fi, total, 'pan-left', opts);
        assert.ok(isPng(buf), `Frame ${fi} should be a PNG`);
      }
    });

    test('static fallback works when subtitles and overlays are provided', async () => {
      const opts: VideoRenderOptions = { width: W, height: H, enableSubtitles: true };
      const buf = await renderSceneFrame(scene, 3, opts);
      assert.ok(isPng(buf));
      assert.ok(buf.length > 0);
    });
  });
});
