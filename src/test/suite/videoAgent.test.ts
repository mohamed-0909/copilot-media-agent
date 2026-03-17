import * as assert from 'assert';
import { formatVideoScript, formatStoryboard, estimateDuration } from '../../utils/videoScriptGenerator';
import { VideoScript } from '../../agents/types';

const sampleScript: VideoScript = {
  title: 'Introduction to TypeScript',
  duration: '5 minutes',
  scenes: [
    {
      number: 1,
      description: 'Introduction',
      narration: 'Welcome to this tutorial on TypeScript.',
      visualNotes: 'Title card with TypeScript logo',
      duration: '30sec',
      shotType: 'wide',
      transition: 'fade'
    },
    {
      number: 2,
      description: 'What is TypeScript?',
      narration: 'TypeScript is a typed superset of JavaScript.',
      visualNotes: 'Comparison diagram',
      duration: '1min',
      shotType: 'medium',
      transition: 'cut'
    }
  ],
  productionNotes: 'Use upbeat background music.'
};

suite('Video Agent Utils', () => {
  test('formatVideoScript returns markdown with title', () => {
    const result = formatVideoScript(sampleScript);
    assert.ok(result.includes('Introduction to TypeScript'));
    assert.ok(result.includes('Scene 1'));
    assert.ok(result.includes('Scene 2'));
  });

  test('formatVideoScript includes narration', () => {
    const result = formatVideoScript(sampleScript);
    assert.ok(result.includes('Welcome to this tutorial on TypeScript.'));
  });

  test('formatVideoScript includes visual notes', () => {
    const result = formatVideoScript(sampleScript);
    assert.ok(result.includes('Title card with TypeScript logo'));
  });

  test('formatStoryboard returns a markdown table', () => {
    const result = formatStoryboard(sampleScript);
    assert.ok(result.includes('| Scene |'));
    assert.ok(result.includes('| 1 |'));
    assert.ok(result.includes('| 2 |'));
  });

  test('estimateDuration calculates correctly', () => {
    const result = estimateDuration(sampleScript);
    // 30sec + 1min = 1min 30sec
    assert.ok(result.includes('1 minute'));
    assert.ok(result.includes('30 seconds'));
  });

  test('estimateDuration handles no scenes', () => {
    const emptyScript: VideoScript = { ...sampleScript, scenes: [] };
    const result = estimateDuration(emptyScript);
    assert.ok(result.includes('0') || result.includes('seconds'));
  });
});
