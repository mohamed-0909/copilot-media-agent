import * as assert from 'assert';
import { generateMarkdownSlides } from '../../utils/slideGenerator';
import { Presentation } from '../../agents/types';

const samplePresentation: Presentation = {
  title: 'Introduction to TypeScript',
  author: 'Test Author',
  theme: 'modern',
  slides: [
    {
      type: 'title',
      title: 'Introduction to TypeScript',
      content: ['A typed superset of JavaScript'],
      speakerNotes: 'Welcome everyone',
      layout: 'default'
    },
    {
      type: 'content',
      title: 'What is TypeScript?',
      content: ['Typed superset of JavaScript', 'Compiles to plain JavaScript', 'Developed by Microsoft'],
      speakerNotes: 'TypeScript adds types to JavaScript',
      layout: 'default'
    },
    {
      type: 'summary',
      title: 'Key Takeaways',
      content: ['TypeScript adds type safety', 'Great for large projects'],
      speakerNotes: 'Thank you for attending',
      layout: 'default'
    }
  ]
};

suite('Presentation Agent Utils', () => {
  test('generateMarkdownSlides includes marp front matter', () => {
    const result = generateMarkdownSlides(samplePresentation);
    assert.ok(result.includes('marp: true'));
  });

  test('generateMarkdownSlides includes slide titles', () => {
    const result = generateMarkdownSlides(samplePresentation);
    assert.ok(result.includes('Introduction to TypeScript'));
    assert.ok(result.includes('What is TypeScript?'));
    assert.ok(result.includes('Key Takeaways'));
  });

  test('generateMarkdownSlides includes slide separators', () => {
    const result = generateMarkdownSlides(samplePresentation);
    // Should have separators between slides
    const separatorCount = (result.match(/^---$/gm) || []).length;
    assert.ok(separatorCount >= 2, `Expected at least 2 separators, got ${separatorCount}`);
  });

  test('generateMarkdownSlides includes speaker notes as comments', () => {
    const result = generateMarkdownSlides(samplePresentation);
    assert.ok(result.includes('<!-- Welcome everyone -->'));
  });

  test('generateMarkdownSlides includes bullet points for content slides', () => {
    const result = generateMarkdownSlides(samplePresentation);
    assert.ok(result.includes('- Typed superset of JavaScript'));
    assert.ok(result.includes('- Compiles to plain JavaScript'));
  });
});
