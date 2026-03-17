import * as vscode from 'vscode';
import * as path from 'path';
import { promises as fs } from 'fs';
import { formatVideoScript, formatStoryboard } from '../utils/videoScriptGenerator';
import { VideoScript, KenBurnsStyle } from './types';
import { renderVideo, checkFFmpegAvailable } from '../utils/videoRenderer';

/** Maximum number of characters in a sanitised output filename. */
const MAX_FILENAME_LENGTH = 80;

/** Image file extensions that the /animate command recognises. */
const IMAGE_EXTENSIONS = /\.(png|jpg|jpeg|gif|webp|bmp|tiff)$/i;

/**
 * Sanitises a string so it is safe to use as a file name.
 */
function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, MAX_FILENAME_LENGTH);
}

/**
 * Parses the first token of a prompt as an image file path if it ends with a
 * recognised image extension.  Returns null if no image path is found.
 */
function parseImagePrompt(
  userPrompt: string
): { imagePath: string; description: string } | null {
  const words = userPrompt.trim().split(/\s+/);
  if (words.length === 0) { return null; }
  const firstWord = words[0];
  if (IMAGE_EXTENSIONS.test(firstWord)) {
    return { imagePath: firstWord, description: words.slice(1).join(' ') || firstWord };
  }
  return null;
}

/**
 * System prompt for video script generation — requests subtitles and overlays.
 */
const VIDEO_SCRIPT_SYSTEM_PROMPT = `You are a professional video scriptwriter and content strategist.
When given a topic, generate a detailed, structured video script in JSON format with this exact structure:
{
  "title": "Video Title",
  "duration": "estimated total duration",
  "scenes": [
    {
      "number": 1,
      "description": "Brief scene description",
      "narration": "Full narration text spoken by presenter",
      "visualNotes": "What to show on screen / B-roll suggestions",
      "duration": "scene duration",
      "shotType": "wide|medium|close-up|screen-recording",
      "transition": "cut|fade|wipe-left|wipe-right|zoom-in|zoom-out",
      "subtitles": "Concise subtitle shown at bottom of frame (1–2 lines)",
      "overlays": [
        { "text": "Key point", "x": 0.1, "y": 0.15, "fontSize": 36, "color": "#ffffff", "bold": true, "effect": "shadow" }
      ]
    }
  ],
  "productionNotes": "General notes about music, pacing, style"
}
Generate at least 5 scenes. Include a subtitle for each scene. Add 0–2 text overlays per scene highlighting key points. Make the narration natural and engaging.`;

/**
 * System prompt for storyboard generation.
 */
const STORYBOARD_SYSTEM_PROMPT = `You are a professional storyboard artist and video director.
When given a topic, generate a detailed storyboard in JSON format with this structure:
{
  "title": "Video Title",
  "duration": "estimated total duration",
  "scenes": [
    {
      "number": 1,
      "description": "Visual description of what is seen on screen",
      "narration": "Voiceover or dialogue",
      "visualNotes": "Camera angle, composition, lighting notes",
      "duration": "scene duration",
      "shotType": "wide|medium|close-up|over-the-shoulder|aerial|screen-recording",
      "transition": "cut|fade|dissolve|wipe|zoom"
    }
  ],
  "productionNotes": "Direction notes, mood, pacing"
}
Focus on visual storytelling. Be specific about shot composition and visual elements.`;

/**
 * System prompt for image-based animation (/animate command).
 * Requests Ken Burns styles, subtitles, and text overlays per scene.
 */
const ANIMATE_SYSTEM_PROMPT = `You are a professional video director specialising in product showcases and cinematic image animation.
Given an image and a description, produce a short cinematic video script in JSON that animates the image using Ken Burns camera techniques.
{
  "title": "Video Title",
  "duration": "estimated total duration",
  "scenes": [
    {
      "number": 1,
      "description": "Scene title shown on screen",
      "narration": "Narration/voiceover for this scene",
      "visualNotes": "Composition and focus notes for the director",
      "duration": "scene duration (e.g. '8sec', '12sec')",
      "shotType": "close-up|wide|medium",
      "transition": "fade|wipe-left|wipe-right|zoom-in|zoom-out|cut",
      "subtitles": "Subtitle text shown at bottom (1–2 short lines)",
      "animationStyle": "zoom-in|zoom-out|pan-left|pan-right|pan-up|pan-down|diagonal-in|diagonal-out",
      "overlays": [
        {
          "text": "Feature or callout label",
          "x": 0.1, "y": 0.15,
          "fontSize": 48,
          "color": "#ffffff",
          "bold": true,
          "align": "left",
          "effect": "3d"
        }
      ]
    }
  ],
  "productionNotes": "Overall cinematic direction notes"
}
Generate 5–8 scenes, each 6–15 seconds. Use varied animationStyle values across scenes (no two consecutive scenes the same). Include subtitles matching the narration. Add 1–2 overlays per scene for feature callouts or emotional impact. Make it cinematic and professional.`;

/**
 * Handles video-related chat commands (/video, /storyboard, /render, and /animate).
 */
export async function videoAgentHandler(
  request: vscode.ChatRequest,
  context: vscode.ChatContext,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  const command = request.command;
  const userPrompt = request.prompt.trim();

  if (command === 'render') {
    await handleRender(userPrompt, stream, token);
    return;
  }

  if (command === 'animate') {
    await handleAnimate(userPrompt, stream, token);
    return;
  }

  if (!userPrompt) {
    stream.markdown(
      '🎬 Please provide a topic for your video. For example:\n\n' +
        '> `@media /video How to use GitHub Copilot effectively`\n\n' +
        '> `@media /storyboard A product demo for a task management app`\n\n' +
        '> `@media /render How machine learning works`\n\n' +
        '> `@media /animate product.png A showcase for our new smart watch`'
    );
    return;
  }

  if (command === 'storyboard') {
    await handleStoryboard(userPrompt, stream, token);
  } else {
    // Default: /video command
    await handleVideoScript(userPrompt, stream, token);
  }
}

/**
 * Generates a video script for the given topic, then renders it to an MP4.
 */
async function handleVideoScript(
  topic: string,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  stream.markdown(`# 🎬 Generating Video\n\n**Topic:** ${topic}\n\n---\n\n`);

  // Step 1: Generate the script
  stream.markdown('📝 **Step 1/3:** Writing script...\n\n');

  let script: VideoScript;
  try {
    const models = await vscode.lm.selectChatModels({ family: 'gpt-4o' });
    if (models.length === 0) {
      stream.markdown('❌ No language models available. Please ensure GitHub Copilot is enabled.');
      return;
    }

    const model = models[0];
    const messages = [
      vscode.LanguageModelChatMessage.User(
        `${VIDEO_SCRIPT_SYSTEM_PROMPT}\n\nGenerate a video script for: "${topic}"\n\nRespond ONLY with valid JSON.`
      )
    ];

    let rawResponse = '';
    const response = await model.sendRequest(messages, {}, token);

    for await (const chunk of response.text) {
      rawResponse += chunk;
    }

    script = parseVideoScript(rawResponse, topic);
  } catch {
    script = generateFallbackScript(topic);
    stream.markdown(
      '\n\n> ⚠️ *Generated using fallback template. For AI-powered scripts, ensure GitHub Copilot is active.*\n\n'
    );
  }

  stream.markdown(formatVideoScript(script));

  // Step 2: Check FFmpeg
  stream.markdown('\n🔧 **Step 2/3:** Checking video renderer...\n\n');
  const canRender = await checkFFmpegAvailable();

  if (!canRender) {
    stream.markdown(
      '⚠️ **FFmpeg not found.** Install FFmpeg to enable actual video rendering.\n\n' +
        '> Install from [ffmpeg.org](https://ffmpeg.org/download.html), then use `/render` to create the video.\n\n'
    );
    stream.button({
      command: 'media.exportScript',
      title: '💾 Export Script',
      arguments: [script]
    });
    stream.button({
      command: 'media.createStoryboard',
      title: '🎨 Generate Storyboard',
      arguments: [topic]
    });
    return;
  }

  // Step 3: Render the video
  stream.markdown('🎥 **Step 3/3:** Rendering video...\n\n');

  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
  if (!workspaceFolder) {
    stream.markdown(
      '⚠️ No workspace folder open. Please open a folder to save the video.\n\n'
    );
    stream.button({
      command: 'media.exportScript',
      title: '💾 Export Script',
      arguments: [script]
    });
    return;
  }

  try {
    const outputDir = path.join(workspaceFolder.uri.fsPath, 'generated-videos');
    await fs.mkdir(outputDir, { recursive: true });
    const outputPath = path.join(outputDir, `${sanitizeFilename(script.title)}.mp4`);

    const videoPath = await renderVideo(
      script,
      outputPath,
      {},
      (sceneIndex, total) => {
        stream.markdown(`  🎬 Rendering scene ${sceneIndex + 1}/${total}...\n`);
      }
    );

    stream.markdown(`\n✅ **Video generated!** Saved to: \`${videoPath}\`\n\n`);

    stream.button({
      command: 'vscode.open',
      title: '▶️ Open Video',
      arguments: [vscode.Uri.file(videoPath)]
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    stream.markdown(`\n❌ **Rendering failed:** ${message}\n\n`);
    stream.markdown(
      '> The script above was generated successfully. Install/configure FFmpeg and try `/render` again.\n\n'
    );
  }

  stream.button({
    command: 'media.exportScript',
    title: '💾 Export Script',
    arguments: [script]
  });
  stream.button({
    command: 'media.createStoryboard',
    title: '🎨 Generate Storyboard',
    arguments: [topic]
  });
}

/**
 * Handles the /render command: generates a fresh script and renders it to MP4.
 */
async function handleRender(
  topic: string,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  if (!topic) {
    stream.markdown(
      '🎥 Please provide a topic to render. For example:\n\n' +
        '> `@media /render How machine learning works`'
    );
    return;
  }

  stream.markdown(`# 🎥 Rendering Video\n\n**Topic:** ${topic}\n\n---\n\n`);

  // Check FFmpeg first
  const canRender = await checkFFmpegAvailable();
  if (!canRender) {
    stream.markdown(
      '❌ **FFmpeg is not installed.** Video rendering requires FFmpeg.\n\n' +
        '> Install from [ffmpeg.org](https://ffmpeg.org/download.html) and try again.\n\n'
    );
    return;
  }

  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
  if (!workspaceFolder) {
    stream.markdown('❌ No workspace folder open. Please open a folder first.\n\n');
    return;
  }

  // Generate the script
  stream.markdown('📝 Writing script...\n\n');
  let script: VideoScript;
  try {
    const models = await vscode.lm.selectChatModels({ family: 'gpt-4o' });
    if (models.length === 0) {
      script = generateFallbackScript(topic);
    } else {
      const model = models[0];
      const messages = [
        vscode.LanguageModelChatMessage.User(
          `${VIDEO_SCRIPT_SYSTEM_PROMPT}\n\nGenerate a video script for: "${topic}"\n\nRespond ONLY with valid JSON.`
        )
      ];
      let rawResponse = '';
      const response = await model.sendRequest(messages, {}, token);
      for await (const chunk of response.text) {
        rawResponse += chunk;
      }
      script = parseVideoScript(rawResponse, topic);
    }
  } catch {
    script = generateFallbackScript(topic);
  }

  // Render to MP4
  stream.markdown('🎥 Rendering frames and assembling MP4...\n\n');

  try {
    const outputDir = path.join(workspaceFolder.uri.fsPath, 'generated-videos');
    await fs.mkdir(outputDir, { recursive: true });
    const outputPath = path.join(outputDir, `${sanitizeFilename(script.title)}.mp4`);

    const videoPath = await renderVideo(
      script,
      outputPath,
      {},
      (sceneIndex, total) => {
        stream.markdown(`  🎬 Rendering scene ${sceneIndex + 1}/${total}...\n`);
      }
    );
    stream.markdown(`\n✅ **Video rendered!** Saved to: \`${videoPath}\`\n\n`);

    stream.button({
      command: 'vscode.open',
      title: '▶️ Open Video',
      arguments: [vscode.Uri.file(videoPath)]
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    stream.markdown(`\n❌ **Rendering failed:** ${message}\n\n`);
  }
}

/**
 * Generates a visual storyboard for the given topic.
 */
async function handleStoryboard(
  topic: string,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  stream.markdown(`# 🎨 Generating Storyboard\n\n**Topic:** ${topic}\n\n---\n\n`);
  stream.markdown('⏳ Creating your storyboard...\n\n');

  try {
    const models = await vscode.lm.selectChatModels({ family: 'gpt-4o' });
    if (models.length === 0) {
      stream.markdown('❌ No language models available. Please ensure GitHub Copilot is enabled.');
      return;
    }

    const model = models[0];
    const messages = [
      vscode.LanguageModelChatMessage.User(
        `${STORYBOARD_SYSTEM_PROMPT}\n\nCreate a storyboard for: "${topic}"\n\nRespond ONLY with valid JSON.`
      )
    ];

    let rawResponse = '';
    const response = await model.sendRequest(messages, {}, token);

    for await (const chunk of response.text) {
      rawResponse += chunk;
    }

    const script = parseVideoScript(rawResponse, topic);
    stream.markdown(formatStoryboard(script));

    stream.button({
      command: 'media.exportStoryboard',
      title: '💾 Export Storyboard',
      arguments: [script]
    });
  } catch (error) {
    const fallback = generateFallbackScript(topic);
    stream.markdown(formatStoryboard(fallback));
    stream.markdown(
      '\n\n> ⚠️ *Generated using fallback template. For AI-powered storyboards, ensure GitHub Copilot is active.*'
    );
  }
}

/**
 * Parses a JSON string into a VideoScript, with fallback on parse errors.
 */
function parseVideoScript(raw: string, fallbackTitle: string): VideoScript {
  try {
    // Extract JSON from markdown code blocks if present
    const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
    const jsonStr = jsonMatch ? jsonMatch[1] : raw;
    return JSON.parse(jsonStr.trim()) as VideoScript;
  } catch {
    return generateFallbackScript(fallbackTitle);
  }
}

/**
 * Generates a simple fallback script when AI is unavailable.
 */
function generateFallbackScript(topic: string): VideoScript {
  return {
    title: topic,
    duration: '5 minutes',
    scenes: [
      {
        number: 1,
        description: 'Introduction',
        narration: `Welcome! Today we're going to explore ${topic}.`,
        visualNotes: 'Title card with topic name, upbeat background music',
        duration: '30sec',
        shotType: 'wide',
        transition: 'fade'
      },
      {
        number: 2,
        description: 'Background & Context',
        narration: `Let me start by giving you some background on ${topic}.`,
        visualNotes: 'Slides or graphics showing context',
        duration: '1min',
        shotType: 'medium',
        transition: 'cut'
      },
      {
        number: 3,
        description: 'Main Content',
        narration: `Now let's dive into the core concepts of ${topic}.`,
        visualNotes: 'Screen recording or demonstration',
        duration: '2min',
        shotType: 'screen-recording',
        transition: 'cut'
      },
      {
        number: 4,
        description: 'Key Takeaways',
        narration: `Here are the most important things to remember about ${topic}.`,
        visualNotes: 'Bullet point summary slide',
        duration: '1min',
        shotType: 'medium',
        transition: 'cut'
      },
      {
        number: 5,
        description: 'Conclusion',
        narration: `That wraps up our exploration of ${topic}. Thanks for watching!`,
        visualNotes: 'Outro card with call-to-action',
        duration: '30sec',
        shotType: 'wide',
        transition: 'fade'
      }
    ],
    productionNotes: 'Use upbeat background music. Keep pacing dynamic and engaging.'
  };
}

// ─── /animate command ────────────────────────────────────────────────────────

/**
 * Handles the /animate command: animates a user-supplied image with Ken Burns
 * motion, AI-generated subtitles, and text overlays, rendered at 24 fps.
 *
 * Usage:  @media /animate product.png A 30-second showcase for our smart watch
 */
async function handleAnimate(
  userPrompt: string,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  if (!userPrompt) {
    stream.markdown(
      '🎨 Please provide an image path and a description. For example:\n\n' +
        '> `@media /animate product.png A 30-second showcase for our smart watch`\n\n' +
        '> `@media /animate ./photo.jpg Create an elegant product presentation`'
    );
    return;
  }

  const parsed = parseImagePrompt(userPrompt);
  if (!parsed) {
    stream.markdown(
      '⚠️ Could not detect an image file path. Start with the image filename:\n\n' +
        '> `@media /animate product.png Your description here`\n\n' +
        '> Supported extensions: `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.bmp`'
    );
    return;
  }

  const { imagePath, description } = parsed;

  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
  if (!workspaceFolder) {
    stream.markdown('❌ No workspace folder open. Please open a folder first.\n\n');
    return;
  }

  // Resolve image path relative to workspace
  const absoluteImagePath = path.isAbsolute(imagePath)
    ? imagePath
    : path.join(workspaceFolder.uri.fsPath, imagePath);

  try {
    await fs.access(absoluteImagePath);
  } catch {
    stream.markdown(
      `❌ Image not found: \`${absoluteImagePath}\`\n\n` +
        '> Check that the path is correct and relative to your workspace folder.\n\n'
    );
    return;
  }

  stream.markdown(
    `# 🎨 Animating Image\n\n**Image:** \`${imagePath}\`\n**Topic:** ${description}\n\n---\n\n`
  );

  // Check FFmpeg
  const canRender = await checkFFmpegAvailable();
  if (!canRender) {
    stream.markdown(
      '❌ **FFmpeg is not installed.** Video rendering requires FFmpeg.\n\n' +
        '> Install from [ffmpeg.org](https://ffmpeg.org/download.html) and try again.\n\n'
    );
    return;
  }

  // Generate an animation script
  stream.markdown('📝 Generating animation script...\n\n');
  let script: VideoScript;
  try {
    const models = await vscode.lm.selectChatModels({ family: 'gpt-4o' });
    if (models.length === 0) {
      script = generateImageFallbackScript(description, absoluteImagePath);
    } else {
      const model = models[0];
      const messages = [
        vscode.LanguageModelChatMessage.User(
          `${ANIMATE_SYSTEM_PROMPT}\n\nImage: "${imagePath}"\nDescription: "${description}"\n\nRespond ONLY with valid JSON.`
        )
      ];
      let rawResponse = '';
      const response = await model.sendRequest(messages, {}, token);
      for await (const chunk of response.text) {
        rawResponse += chunk;
      }
      script = parseVideoScript(rawResponse, description);

      // Inject the resolved image path into all scenes that don't already have one
      for (const scene of script.scenes) {
        if (!scene.backgroundImagePath) {
          scene.backgroundImagePath = absoluteImagePath;
        }
      }
    }
  } catch {
    script = generateImageFallbackScript(description, absoluteImagePath);
  }

  // Render at 24 fps for smooth Ken Burns animation
  stream.markdown('🎥 Rendering animated video with Ken Burns motion...\n\n');

  try {
    const outputDir = path.join(workspaceFolder.uri.fsPath, 'generated-videos');
    await fs.mkdir(outputDir, { recursive: true });
    const outputPath = path.join(outputDir, `${sanitizeFilename(script.title)}_animated.mp4`);

    const videoPath = await renderVideo(
      script,
      outputPath,
      {
        fps: 24,
        kenBurnsEffect: true,
        enableSubtitles: true,
        transitionType: 'fade',
        transitionDurationSecs: 0.5
      },
      (sceneIndex, total) => {
        stream.markdown(`  🎬 Animating scene ${sceneIndex + 1}/${total}...\n`);
      }
    );

    stream.markdown(`\n✅ **Video generated!** Saved to: \`${videoPath}\`\n\n`);
    stream.button({
      command: 'vscode.open',
      title: '▶️ Open Video',
      arguments: [vscode.Uri.file(videoPath)]
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    stream.markdown(`\n❌ **Rendering failed:** ${message}\n\n`);
  }
}

/** Rotation of Ken Burns styles used by the image fallback script. */
const KB_STYLES: KenBurnsStyle[] = [
  'zoom-in',
  'pan-left',
  'zoom-out',
  'pan-right',
  'diagonal-in'
];

/**
 * Generates a cinematic fallback script for the /animate command when the AI
 * is unavailable.  All scenes use the supplied image as background.
 */
function generateImageFallbackScript(description: string, imagePath: string): VideoScript {
  const title = description || 'Product Showcase';
  return {
    title,
    duration: '45 seconds',
    scenes: [
      {
        number: 1,
        description: 'Opening Reveal',
        narration: `Welcome to this showcase: ${title}.`,
        visualNotes: 'Wide establishing shot, dramatic reveal',
        duration: '8sec',
        shotType: 'wide',
        transition: 'fade',
        subtitles: title,
        animationStyle: KB_STYLES[0],
        backgroundImagePath: imagePath,
        overlays: [
          {
            text: title.toUpperCase(),
            x: 0.5, y: 0.2,
            fontSize: 64, color: '#ffffff',
            bold: true, align: 'center',
            effect: '3d'
          }
        ]
      },
      {
        number: 2,
        description: 'Key Features',
        narration: `Let's explore the key features of ${description || 'this product'}.`,
        visualNotes: 'Close-up detail shot',
        duration: '10sec',
        shotType: 'close-up',
        transition: 'wipe-left',
        subtitles: 'Key Features',
        animationStyle: KB_STYLES[1],
        backgroundImagePath: imagePath,
        overlays: [{ text: '✦ Premium Quality', x: 0.1, y: 0.3, fontSize: 42, color: '#e94560', bold: true, effect: '3d' }]
      },
      {
        number: 3,
        description: 'Craftsmanship',
        narration: 'Crafted with precision and designed for excellence.',
        visualNotes: 'Medium detail shot emphasising build quality',
        duration: '10sec',
        shotType: 'medium',
        transition: 'fade',
        subtitles: 'Built to Last',
        animationStyle: KB_STYLES[2],
        backgroundImagePath: imagePath,
        overlays: [{ text: '✦ Exceptional Design', x: 0.1, y: 0.3, fontSize: 42, color: '#ffffff', bold: true, effect: 'shadow' }]
      },
      {
        number: 4,
        description: 'Experience',
        narration: 'Experience quality from every angle.',
        visualNotes: 'Wide angle for context and scale',
        duration: '9sec',
        shotType: 'wide',
        transition: 'wipe-right',
        subtitles: 'Every Angle Perfected',
        animationStyle: KB_STYLES[3],
        backgroundImagePath: imagePath
      },
      {
        number: 5,
        description: 'Call to Action',
        narration: `Discover the future today. ${description || ''}.`,
        visualNotes: 'CTA composition with product hero shot',
        duration: '8sec',
        shotType: 'wide',
        transition: 'fade',
        subtitles: 'Available Now',
        animationStyle: KB_STYLES[4],
        backgroundImagePath: imagePath,
        overlays: [
          { text: 'LEARN MORE →', x: 0.5, y: 0.72, fontSize: 52, color: '#e94560', bold: true, align: 'center', effect: '3d' }
        ]
      }
    ],
    productionNotes: 'Professional Ken Burns animation. Smooth cinematic transitions.'
  };
}
