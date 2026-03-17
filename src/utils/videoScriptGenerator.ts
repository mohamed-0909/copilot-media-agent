import { VideoScript } from '../agents/types';

/**
 * Formats a VideoScript as rich Markdown suitable for the chat panel.
 *
 * @param script - The video script to format
 * @returns Formatted Markdown string
 */
export function formatVideoScript(script: VideoScript): string {
  const lines: string[] = [];

  lines.push(`## 🎬 ${script.title}`);
  lines.push('');
  lines.push(`**⏱ Total Duration:** ${script.duration}`);
  lines.push('');
  lines.push('---');
  lines.push('');

  for (const scene of script.scenes) {
    lines.push(`### Scene ${scene.number}: ${scene.description}`);
    lines.push('');

    if (scene.shotType) {
      lines.push(`**📷 Shot Type:** ${scene.shotType}`);
    }
    lines.push(`**⏱ Duration:** ${scene.duration}`);
    if (scene.transition) {
      lines.push(`**🔀 Transition:** ${scene.transition}`);
    }
    lines.push('');
    lines.push('**🎙 Narration:**');
    lines.push(`> ${scene.narration}`);
    lines.push('');
    lines.push('**🎨 Visual Notes:**');
    lines.push(`> ${scene.visualNotes}`);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  if (script.productionNotes) {
    lines.push('## 📝 Production Notes');
    lines.push('');
    lines.push(script.productionNotes);
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Formats a VideoScript as a Markdown storyboard table.
 *
 * @param script - The video script to format as a storyboard
 * @returns Formatted Markdown table string
 */
export function formatStoryboard(script: VideoScript): string {
  const lines: string[] = [];

  lines.push(`## 🎨 Storyboard: ${script.title}`);
  lines.push('');
  lines.push(`**⏱ Estimated Duration:** ${script.duration}`);
  lines.push('');

  lines.push(
    '| Scene | Shot Type | Description | Narration | Visuals | Duration | Transition |'
  );
  lines.push('|-------|-----------|-------------|-----------|---------|----------|------------|');

  for (const scene of script.scenes) {
    const description = scene.description.replace(/\\/g, '\\\\').replace(/\|/g, '\\|');
    const narrationRaw = scene.narration.replace(/\\/g, '\\\\').replace(/\|/g, '\\|');
    const narration = narrationRaw.length > 60 ? narrationRaw.substring(0, 60) + '...' : narrationRaw;
    const visualsRaw = scene.visualNotes.replace(/\\/g, '\\\\').replace(/\|/g, '\\|');
    const visuals = visualsRaw.length > 60 ? visualsRaw.substring(0, 60) + '...' : visualsRaw;
    const shotType = scene.shotType ?? 'N/A';
    const transition = scene.transition ?? 'cut';

    lines.push(
      `| ${scene.number} | ${shotType} | ${description} | ${narration} | ${visuals} | ${scene.duration} | ${transition} |`
    );
  }

  lines.push('');

  if (script.productionNotes) {
    lines.push('### 🎬 Director Notes');
    lines.push('');
    lines.push(`> ${script.productionNotes}`);
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Calculates and formats the estimated total duration of a video script.
 *
 * @param script - The video script to calculate duration for
 * @returns Human-readable duration string
 */
export function estimateDuration(script: VideoScript): string {
  let totalSeconds = 0;

  for (const scene of script.scenes) {
    const duration = scene.duration.toLowerCase();
    const minMatch = duration.match(/(\d+)\s*min/);
    const secMatch = duration.match(/(\d+)\s*sec/);

    if (minMatch) {
      totalSeconds += parseInt(minMatch[1]) * 60;
    }
    if (secMatch) {
      totalSeconds += parseInt(secMatch[1]);
    }
  }

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes === 0) {
    return `${seconds} seconds`;
  }
  if (seconds === 0) {
    return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
  }
  return `${minutes} minute${minutes !== 1 ? 's' : ''} and ${seconds} seconds`;
}
