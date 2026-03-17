import * as assert from 'assert';
import { generateMarkdownSlides } from '../../utils/slideGenerator';
import { estimateDuration } from '../../utils/videoScriptGenerator';
import { Presentation, VideoScript } from '../../agents/types';

suite('Slide Generator Tests', () => {
  test('generateMarkdownSlides handles empty slides array', () => {
    const presentation: Presentation = {
      title: 'Empty',
      author: 'Test',
      theme: 'default',
      slides: []
    };
    const result = generateMarkdownSlides(presentation);
    assert.ok(result.includes('marp: true'));
  });

  test('generateMarkdownSlides applies correct heading for title slide', () => {
    const presentation: Presentation = {
      title: 'Test',
      author: 'Author',
      theme: 'default',
      slides: [
        {
          type: 'title',
          title: 'My Title Slide',
          content: ['Subtitle here'],
          speakerNotes: '',
          layout: 'default'
        }
      ]
    };
    const result = generateMarkdownSlides(presentation);
    assert.ok(result.includes('# My Title Slide'));
  });

  test('generateMarkdownSlides applies h2 for content slides', () => {
    const presentation: Presentation = {
      title: 'Test',
      author: 'Author',
      theme: 'default',
      slides: [
        {
          type: 'content',
          title: 'Content Slide',
          content: ['Point 1'],
          speakerNotes: '',
          layout: 'default'
        }
      ]
    };
    const result = generateMarkdownSlides(presentation);
    assert.ok(result.includes('## Content Slide'));
  });

  test('estimateDuration handles minutes only', () => {
    const script: VideoScript = {
      title: 'Test',
      duration: '2min',
      scenes: [
        {
          number: 1,
          description: 'Scene',
          narration: 'Text',
          visualNotes: 'Visual',
          duration: '2min'
        }
      ],
      productionNotes: ''
    };
    const result = estimateDuration(script);
    assert.ok(result.includes('2 minutes'));
  });
});
