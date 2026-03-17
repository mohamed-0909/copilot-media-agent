import * as vscode from 'vscode';
import { videoAgentHandler } from './agents/videoAgent';
import { presentationAgentHandler } from './agents/presentationAgent';

const PARTICIPANT_ID = 'media.agent';

/**
 * Welcome message shown when no command is specified.
 */
const WELCOME_MESSAGE = `# 🎬 Copilot Media Agent

Welcome! I can help you create **professional videos**, **presentations**, and **storyboards** from natural language or images.

## Available Commands

| Command | Description |
|---------|-------------|
| \`/video\` | Generate a script **and render an actual MP4 video file** |
| \`/render\` | Render a topic directly into an MP4 video file |
| \`/animate\` | **Animate an image** into a cinematic MP4 with Ken Burns motion, subtitles, and 3D text |
| \`/slides\` | Generate a PowerPoint/Markdown presentation |
| \`/storyboard\` | Create a visual storyboard outline with shot types |
| \`/template\` | Browse available video & slide templates |
| \`/export\` | Export previously generated content to files |

## Quick Start

\`\`\`
@media /video How machine learning works
@media /render Introduction to TypeScript
@media /animate product.png A 30-second showcase for our smart watch
@media /slides Introduction to TypeScript
@media /storyboard A product demo for a SaaS app
\`\`\`

> **Tips:**
> - Install [FFmpeg](https://ffmpeg.org/download.html) to enable actual MP4 video generation.
> - Use \`/animate\` with an image file in your workspace for professional 3D-style product videos.

---
*Powered by GitHub Copilot Language Models*`;

/**
 * Main chat handler — dispatches to the appropriate agent based on the command.
 */
async function chatHandler(
  request: vscode.ChatRequest,
  context: vscode.ChatContext,
  stream: vscode.ChatResponseStream,
  token: vscode.CancellationToken
): Promise<vscode.ChatResult> {
  try {
    switch (request.command) {
      case 'video':
      case 'storyboard':
      case 'render':
      case 'animate':
        await videoAgentHandler(request, context, stream, token);
        break;

      case 'slides':
      case 'template':
        await presentationAgentHandler(request, context, stream, token);
        break;

      case 'export':
        await handleExport(request, stream);
        break;

      default:
        stream.markdown(WELCOME_MESSAGE);
        break;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    stream.markdown(`❌ **Error:** ${message}`);
  }

  return {};
}

/**
 * Handles the /export command.
 */
async function handleExport(
  request: vscode.ChatRequest,
  stream: vscode.ChatResponseStream
): Promise<void> {
  stream.markdown(
    '## 💾 Export Options\n\n' +
      'To export your generated content:\n\n' +
      '1. Generate content first using `/video` or `/slides`\n' +
      '2. Click the **Export** button that appears after generation\n\n' +
      'Supported formats:\n' +
      '- **PPTX** — PowerPoint presentation (via pptxgenjs)\n' +
      '- **Markdown** — Marp-compatible slide Markdown\n' +
      '- **JSON** — Raw structured data\n' +
      '- **TXT** — Plain text script\n\n' +
      '> **Tip:** Use `@media /slides <topic>` or `@media /video <topic>` to generate content first.'
  );
}

/**
 * Extension activation — registers the @media Chat Participant.
 *
 * @param context - The VS Code extension context
 */
export function activate(context: vscode.ExtensionContext): void {
  const participant = vscode.chat.createChatParticipant(PARTICIPANT_ID, chatHandler);

  participant.iconPath = vscode.Uri.joinPath(context.extensionUri, 'assets', 'icon.png');

  // Register export commands
  context.subscriptions.push(
    vscode.commands.registerCommand('media.exportScript', async (script) => {
      vscode.window.showInformationMessage(`Exporting script: ${script?.title ?? 'Unknown'}`);
    }),
    vscode.commands.registerCommand('media.exportStoryboard', async (script) => {
      vscode.window.showInformationMessage(`Exporting storyboard: ${script?.title ?? 'Unknown'}`);
    }),
    vscode.commands.registerCommand('media.exportPptx', async (presentation) => {
      vscode.window.showInformationMessage(
        `Exporting PPTX: ${presentation?.title ?? 'Unknown'}`
      );
    }),
    vscode.commands.registerCommand('media.exportMarkdown', async (presentation) => {
      vscode.window.showInformationMessage(
        `Exporting Markdown: ${presentation?.title ?? 'Unknown'}`
      );
    }),
    vscode.commands.registerCommand('media.createStoryboard', async (topic: string) => {
      vscode.window.showInformationMessage(`Creating storyboard for: ${topic}`);
    }),
    vscode.commands.registerCommand('media.renderVideo', async (script) => {
      vscode.window.showInformationMessage(`Rendering video: ${script?.title ?? 'Unknown'}`);
    })
  );

  context.subscriptions.push(participant);
}

/**
 * Extension deactivation.
 */
export function deactivate(): void {
  // Cleanup is handled via context.subscriptions
}
