import { VideoScript, Presentation, Slide, Template } from '../agents/types';

/**
 * Renders a VideoScript as formatted Markdown for the chat panel.
 *
 * @param script - The video script to render
 * @returns Formatted Markdown string
 */
export function renderVideoScript(script: VideoScript): string {
  const lines: string[] = [];

  lines.push(`## 🎬 ${script.title}`);
  lines.push('');
  lines.push(`> **Duration:** ${script.duration} | **Scenes:** ${script.scenes.length}`);
  lines.push('');

  for (const scene of script.scenes) {
    lines.push(`**Scene ${scene.number}** — *${scene.description}*`);
    lines.push('');
    lines.push(`🎙 ${scene.narration}`);
    lines.push('');
    lines.push(`🎨 *${scene.visualNotes}*`);
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Renders a slide deck preview as formatted Markdown.
 *
 * @param presentation - The presentation to render
 * @returns Formatted Markdown string
 */
export function renderSlidePreview(presentation: Presentation): string {
  const lines: string[] = [];

  lines.push(`## 📊 ${presentation.title}`);
  lines.push('');
  lines.push(`> **Author:** ${presentation.author} | **Slides:** ${presentation.slides.length}`);
  lines.push('');

  for (let i = 0; i < presentation.slides.length; i++) {
    const slide = presentation.slides[i];
    const icon = getSlideIcon(slide);
    lines.push(`**${i + 1}. ${icon} ${slide.title}**`);

    if (slide.content.length > 0) {
      lines.push('');
      for (const item of slide.content.slice(0, 3)) {
        lines.push(`   - ${item}`);
      }
      if (slide.content.length > 3) {
        lines.push(`   - *...and ${slide.content.length - 3} more*`);
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Renders a template listing as formatted Markdown.
 *
 * @param template - The template to render
 * @returns Formatted Markdown string
 */
export function renderTemplate(template: Template): string {
  const lines: string[] = [];
  const icon = template.type === 'video' ? '🎬' : '📊';

  lines.push(`### ${icon} ${template.name}`);
  lines.push('');
  lines.push(`*${template.description}*`);
  lines.push('');

  if (template.style?.theme) {
    lines.push(`**Theme:** ${template.style.theme}`);
    lines.push('');
  }

  if (template.structure.sections.length > 0) {
    lines.push('**Sections:**');
    for (const section of template.structure.sections) {
      const duration = section.suggestedDuration ? ` *(${section.suggestedDuration})*` : '';
      lines.push(`- **${section.name}**${duration}: ${section.description}`);
    }
  }

  lines.push('');
  lines.push('---');
  lines.push('');

  return lines.join('\n');
}

/**
 * Returns an emoji icon based on slide type.
 */
function getSlideIcon(slide: Slide): string {
  switch (slide.type) {
    case 'title':
      return '🎯';
    case 'section':
      return '📌';
    case 'summary':
      return '✅';
    case 'content':
    default:
      return '📝';
  }
}
