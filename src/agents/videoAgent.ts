import * as vscode from 'vscode';
import { formatVideoScript, formatStoryboard } from '../utils/videoScriptGenerator';
import { VideoScript } from './types';

/**
 * System prompt for video script generation.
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
      "transition": "cut|fade|dissolve"
    }
  ],
  "productionNotes": "General notes about music, pacing, style"
}
Generate at least 5 scenes. Make the narration natural and engaging.`;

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
 * Handles video-related chat commands (/video and /storyboard).
 *
 * @param request - The chat request from the user
 * @param context - The chat context
 * @param stream - The response stream to write output to
 * @param token - Cancellation token
 */
export async function videoAgentHandler(
  request: vscode.ChatRequest,
  context: vscode.ChatContext,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  const command = request.command;
  const userPrompt = request.prompt.trim();

  if (!userPrompt) {
    stream.markdown(
      '🎬 Please provide a topic for your video. For example:\n\n' +
        '> `@media /video How to use GitHub Copilot effectively`\n\n' +
        '> `@media /storyboard A product demo for a task management app`'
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
 * Generates a video script for the given topic.
 */
async function handleVideoScript(
  topic: string,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  stream.markdown(`# 🎬 Generating Video Script\n\n**Topic:** ${topic}\n\n---\n\n`);
  stream.markdown('⏳ Crafting your video script...\n\n');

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

    const script = parseVideoScript(rawResponse, topic);
    stream.markdown(formatVideoScript(script));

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
  } catch (error) {
    const fallback = generateFallbackScript(topic);
    stream.markdown(formatVideoScript(fallback));
    stream.markdown(
      '\n\n> ⚠️ *Generated using fallback template. For AI-powered scripts, ensure GitHub Copilot is active.*'
    );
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
