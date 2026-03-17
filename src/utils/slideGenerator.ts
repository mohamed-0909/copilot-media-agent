import { Presentation, Slide } from '../agents/types';

/**
 * Generates a Marp-compatible Markdown slide deck from a Presentation.
 *
 * @param presentation - The presentation data
 * @returns Marp-compatible Markdown string
 */
export function generateMarkdownSlides(presentation: Presentation): string {
  const lines: string[] = [];

  // Marp front matter
  lines.push('---');
  lines.push('marp: true');
  lines.push(`theme: ${presentation.theme ?? 'default'}`);
  lines.push('paginate: true');
  lines.push('---');
  lines.push('');

  for (let i = 0; i < presentation.slides.length; i++) {
    const slide = presentation.slides[i];

    if (i > 0) {
      lines.push('---');
      lines.push('');
    }

    lines.push(renderSlide(slide));

    // Add speaker notes as HTML comments (Marp convention)
    if (slide.speakerNotes) {
      lines.push('');
      lines.push(`<!-- ${slide.speakerNotes} -->`);
    }

    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Renders a single slide as Markdown.
 */
function renderSlide(slide: Slide): string {
  const lines: string[] = [];

  switch (slide.type) {
    case 'title':
      lines.push(`# ${slide.title}`);
      lines.push('');
      for (const item of slide.content) {
        lines.push(item);
      }
      break;

    case 'section':
      lines.push(`# ${slide.title}`);
      lines.push('');
      lines.push('---');
      break;

    case 'summary':
      lines.push(`## ✅ ${slide.title}`);
      lines.push('');
      for (const item of slide.content) {
        lines.push(`- ${item}`);
      }
      break;

    case 'content':
    default:
      lines.push(`## ${slide.title}`);
      lines.push('');
      for (const item of slide.content) {
        lines.push(`- ${item}`);
      }
      break;
  }

  return lines.join('\n');
}

/**
 * Generates a PowerPoint buffer from a Presentation using pptxgenjs.
 *
 * @param presentation - The presentation data
 * @returns Promise resolving to a Buffer of the PPTX file
 */
export async function generatePptx(presentation: Presentation): Promise<Buffer> {
  // Dynamic import to avoid issues in test environments
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const PptxGenJS = await import('pptxgenjs') as any;
  // eslint-disable-next-line @typescript-eslint/no-unsafe-call
  const pptx = new (PptxGenJS.default ?? PptxGenJS)();

  pptx.title = presentation.title;
  pptx.author = presentation.author;
  pptx.subject = presentation.title;

  for (const slide of presentation.slides) {
    const pptSlide = pptx.addSlide();

    if (slide.type === 'title') {
      // Title slide
      pptSlide.addText(slide.title, {
        x: '10%',
        y: '30%',
        w: '80%',
        h: '20%',
        fontSize: 36,
        bold: true,
        align: 'center',
        color: '2563EB'
      });

      if (slide.content.length > 0) {
        pptSlide.addText(slide.content.join('\n'), {
          x: '10%',
          y: '55%',
          w: '80%',
          h: '15%',
          fontSize: 18,
          align: 'center',
          color: '64748B'
        });
      }
    } else {
      // Content slide
      pptSlide.addText(slide.title, {
        x: '5%',
        y: '5%',
        w: '90%',
        h: '15%',
        fontSize: 24,
        bold: true,
        color: '2563EB'
      });

      const bulletText = slide.content.map((item) => ({ text: item, options: { bullet: true } }));
      if (bulletText.length > 0) {
        pptSlide.addText(bulletText, {
          x: '5%',
          y: '25%',
          w: '90%',
          h: '65%',
          fontSize: 16,
          color: '1E293B'
        });
      }
    }

    // Add speaker notes
    if (slide.speakerNotes) {
      pptSlide.addNotes(slide.speakerNotes);
    }
  }

  const buffer = await pptx.write({ outputType: 'nodebuffer' });
  return buffer as Buffer;
}
