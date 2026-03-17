import * as vscode from 'vscode';
import { generateMarkdownSlides } from '../utils/slideGenerator';
import { renderTemplate } from '../utils/markdownRenderer';
import { loadTemplates } from '../utils/templateLoader';
import { Presentation, Template } from './types';

/**
 * System prompt for slide generation.
 */
const SLIDES_SYSTEM_PROMPT = `You are a professional presentation designer and content strategist.
When given a topic, generate a structured slide deck in JSON format with this exact structure:
{
  "title": "Presentation Title",
  "author": "Author Name",
  "theme": "modern",
  "slides": [
    {
      "type": "title",
      "title": "Main Title",
      "content": ["Subtitle or tagline"],
      "speakerNotes": "Opening remarks for the presenter",
      "layout": "default"
    },
    {
      "type": "content",
      "title": "Slide Title",
      "content": ["Bullet point 1", "Bullet point 2", "Bullet point 3"],
      "speakerNotes": "What to say during this slide",
      "layout": "default"
    },
    {
      "type": "summary",
      "title": "Key Takeaways",
      "content": ["Takeaway 1", "Takeaway 2", "Takeaway 3"],
      "speakerNotes": "Closing remarks",
      "layout": "default"
    }
  ]
}
Generate at least 6 slides: title, agenda, 3+ content slides, and a summary.
Make content concise, impactful, and presentation-ready.`;

/**
 * Handles presentation-related chat commands (/slides and /template).
 *
 * @param request - The chat request from the user
 * @param context - The chat context
 * @param stream - The response stream to write output to
 * @param token - Cancellation token
 */
export async function presentationAgentHandler(
  request: vscode.ChatRequest,
  context: vscode.ChatContext,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  const command = request.command;
  const userPrompt = request.prompt.trim();

  if (command === 'template') {
    await handleTemplate(userPrompt, stream);
    return;
  }

  if (!userPrompt) {
    stream.markdown(
      '📊 Please provide a topic for your presentation. For example:\n\n' +
        '> `@media /slides Introduction to Machine Learning`\n\n' +
        '> `@media /template` — to browse available templates'
    );
    return;
  }

  await handleSlides(userPrompt, stream, token);
}

/**
 * Generates a slide deck for the given topic.
 */
async function handleSlides(
  topic: string,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<void> {
  stream.markdown(`# 📊 Generating Presentation\n\n**Topic:** ${topic}\n\n---\n\n`);
  stream.markdown('⏳ Designing your slide deck...\n\n');

  try {
    const models = await vscode.lm.selectChatModels({ family: 'gpt-4o' });
    if (models.length === 0) {
      stream.markdown('❌ No language models available. Please ensure GitHub Copilot is enabled.');
      return;
    }

    const model = models[0];
    const messages = [
      vscode.LanguageModelChatMessage.User(
        `${SLIDES_SYSTEM_PROMPT}\n\nGenerate a presentation about: "${topic}"\n\nRespond ONLY with valid JSON.`
      )
    ];

    let rawResponse = '';
    const response = await model.sendRequest(messages, {}, token);

    for await (const chunk of response.text) {
      rawResponse += chunk;
    }

    const presentation = parsePresentation(rawResponse, topic);
    const markdownSlides = generateMarkdownSlides(presentation);

    stream.markdown('## 📑 Slide Preview\n\n');
    stream.markdown(markdownSlides);

    stream.button({
      command: 'media.exportPptx',
      title: '💾 Export as PPTX',
      arguments: [presentation]
    });

    stream.button({
      command: 'media.exportMarkdown',
      title: '📝 Export as Markdown',
      arguments: [presentation]
    });
  } catch (error) {
    const fallback = generateFallbackPresentation(topic);
    const markdownSlides = generateMarkdownSlides(fallback);
    stream.markdown('## 📑 Slide Preview\n\n');
    stream.markdown(markdownSlides);
    stream.markdown(
      '\n\n> ⚠️ *Generated using fallback template. For AI-powered presentations, ensure GitHub Copilot is active.*'
    );
  }
}

/**
 * Shows available templates and applies one to the user's topic.
 */
async function handleTemplate(
  topic: string,
  stream: vscode.ChatResponseStream
): Promise<void> {
  stream.markdown('# 📋 Available Templates\n\n');

  try {
    const templates = await loadTemplates();

    if (templates.length === 0) {
      stream.markdown('No templates found. Please check the `templates/` directory.');
      return;
    }

    const slideTemplates = templates.filter((t: Template) => t.type === 'slides');
    const videoTemplates = templates.filter((t: Template) => t.type === 'video');

    if (slideTemplates.length > 0) {
      stream.markdown('## 🖼️ Presentation Templates\n\n');
      for (const template of slideTemplates) {
        stream.markdown(renderTemplate(template));
      }
    }

    if (videoTemplates.length > 0) {
      stream.markdown('## 🎬 Video Templates\n\n');
      for (const template of videoTemplates) {
        stream.markdown(renderTemplate(template));
      }
    }

    if (topic) {
      stream.markdown(
        `\n---\n\n💡 **Tip:** Use \`@media /slides ${topic}\` or \`@media /video ${topic}\` to generate content with one of these templates as a guide.`
      );
    } else {
      stream.markdown(
        '\n---\n\n💡 **Tip:** Use `@media /slides <topic>` or `@media /video <topic>` to generate content.'
      );
    }
  } catch (error) {
    stream.markdown('❌ Failed to load templates. Please check the extension installation.');
  }
}

/**
 * Parses a JSON string into a Presentation, with fallback on parse errors.
 */
function parsePresentation(raw: string, fallbackTitle: string): Presentation {
  try {
    const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
    const jsonStr = jsonMatch ? jsonMatch[1] : raw;
    return JSON.parse(jsonStr.trim()) as Presentation;
  } catch {
    return generateFallbackPresentation(fallbackTitle);
  }
}

/**
 * Generates a simple fallback presentation when AI is unavailable.
 */
function generateFallbackPresentation(topic: string): Presentation {
  return {
    title: topic,
    author: 'Media Agent',
    theme: 'modern',
    slides: [
      {
        type: 'title',
        title: topic,
        content: ['Generated by Copilot Media Agent'],
        speakerNotes: `Welcome everyone. Today I'll be presenting about ${topic}.`,
        layout: 'default'
      },
      {
        type: 'content',
        title: 'Agenda',
        content: ['Introduction', 'Core Concepts', 'Key Points', 'Summary'],
        speakerNotes: "Here's what we'll cover today.",
        layout: 'default'
      },
      {
        type: 'content',
        title: 'Introduction',
        content: [
          `${topic} is an important subject`,
          'Understanding the fundamentals is key',
          'This presentation will guide you through the essentials'
        ],
        speakerNotes: `Let's start with why ${topic} matters.`,
        layout: 'default'
      },
      {
        type: 'content',
        title: 'Core Concepts',
        content: ['Concept 1: Foundation', 'Concept 2: Application', 'Concept 3: Best Practices'],
        speakerNotes: 'These are the building blocks you need to understand.',
        layout: 'default'
      },
      {
        type: 'content',
        title: 'Key Points',
        content: ['Key Point 1', 'Key Point 2', 'Key Point 3', 'Key Point 4'],
        speakerNotes: 'Make sure your audience takes note of these.',
        layout: 'default'
      },
      {
        type: 'summary',
        title: 'Summary & Next Steps',
        content: [
          `${topic} covers these important areas`,
          'Apply what you learned today',
          'Continue exploring the topic',
          'Questions? Connect with me!'
        ],
        speakerNotes: 'Thank your audience and open for Q&A.',
        layout: 'default'
      }
    ]
  };
}
