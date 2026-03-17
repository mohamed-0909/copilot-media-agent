import * as assert from 'assert';
import { parseDuration, renderSceneFrame } from '../../utils/videoRenderer';
import { Scene, VideoRenderOptions } from '../../agents/types';

const sampleScene: Scene = {
  number: 1,
  description: 'Introduction to TypeScript',
  narration: 'Welcome to this tutorial on TypeScript, the typed superset of JavaScript.',
  visualNotes: 'Title card with TypeScript logo and tagline',
  duration: '30sec',
  shotType: 'wide',
  transition: 'fade'
};

suite('Video Renderer Utils', () => {
  suite('parseDuration', () => {
    test('parses "30sec" correctly', () => {
      assert.strictEqual(parseDuration('30sec'), 30);
    });

    test('parses "1min" correctly', () => {
      assert.strictEqual(parseDuration('1min'), 60);
    });

    test('parses "2min" correctly', () => {
      assert.strictEqual(parseDuration('2min'), 120);
    });

    test('parses "1min 30sec" correctly', () => {
      assert.strictEqual(parseDuration('1min 30sec'), 90);
    });

    test('parses "5 minutes" correctly', () => {
      assert.strictEqual(parseDuration('5 minutes'), 300);
    });

    test('parses "45 seconds" correctly', () => {
      assert.strictEqual(parseDuration('45 seconds'), 45);
    });

    test('defaults to 30 seconds for unparseable input', () => {
      assert.strictEqual(parseDuration('unknown'), 30);
    });

    test('defaults to 30 seconds for empty string', () => {
      assert.strictEqual(parseDuration(''), 30);
    });
  });

  suite('renderSceneFrame', () => {
    test('returns a non-empty Buffer', async () => {
      const opts: VideoRenderOptions = { width: 640, height: 360 };
      const buffer = await renderSceneFrame(sampleScene, 5, opts);
      assert.ok(buffer instanceof Buffer, 'result should be a Buffer');
      assert.ok(buffer.length > 0, 'buffer should not be empty');
    });

    test('PNG buffer starts with PNG magic bytes', async () => {
      const opts: VideoRenderOptions = { width: 320, height: 180 };
      const buffer = await renderSceneFrame(sampleScene, 3, opts);
      // PNG files start with the magic bytes: 89 50 4E 47
      assert.strictEqual(buffer[0], 0x89);
      assert.strictEqual(buffer[1], 0x50); // 'P'
      assert.strictEqual(buffer[2], 0x4e); // 'N'
      assert.strictEqual(buffer[3], 0x47); // 'G'
    });

    test('works with default options', async () => {
      const buffer = await renderSceneFrame(sampleScene, 1);
      assert.ok(buffer instanceof Buffer);
      assert.ok(buffer.length > 0);
    });

    test('handles scene without optional fields', async () => {
      const minimalScene: Scene = {
        number: 2,
        description: 'Minimal scene',
        narration: 'Just the basics.',
        visualNotes: '',
        duration: '1min'
      };
      const opts: VideoRenderOptions = { width: 320, height: 180 };
      const buffer = await renderSceneFrame(minimalScene, 2, opts);
      assert.ok(buffer instanceof Buffer);
      assert.ok(buffer.length > 0);
    });

    test('renders scene with long narration without throwing', async () => {
      const longNarrationScene: Scene = {
        ...sampleScene,
        narration:
          'This is a very long narration text that should be word-wrapped across multiple lines ' +
          'to ensure that it fits within the frame boundaries. The renderer must handle this gracefully ' +
          'without throwing an error or producing a broken image file.'
      };
      const opts: VideoRenderOptions = { width: 640, height: 360 };
      const buffer = await renderSceneFrame(longNarrationScene, 5, opts);
      assert.ok(buffer instanceof Buffer);
      assert.ok(buffer.length > 0);
    });
  });
});
