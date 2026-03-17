# 🎬 Copilot Media Agent

> A GitHub Copilot Chat Participant for generating videos, presentations, and storyboards from natural language.

[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/mohamed-0909.copilot-media-agent)](https://marketplace.visualstudio.com/items?itemName=mohamed-0909.copilot-media-agent)
[![CI](https://github.com/mohamed-0909/copilot-media-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/mohamed-0909/copilot-media-agent/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## ✨ Features

- **`/video`** — Generate structured video scripts with scenes, narration, visual notes, and production guidance
- **`/slides`** — Create Marp-compatible Markdown slide decks and export to PowerPoint (`.pptx`)
- **`/storyboard`** — Build visual storyboards with shot types, camera movements, and transition notes
- **`/template`** — Browse 6 built-in templates (3 slide + 3 video) and apply them to your topic
- **`/export`** — Export generated content to PPTX, Markdown, JSON, or plain text

## 🚀 Quick Start

1. Install the extension from the VS Code Marketplace
2. Open the GitHub Copilot Chat panel (`Ctrl+Alt+I` / `Cmd+Alt+I`)
3. Type `@media` followed by a command:

```
@media /video How machine learning works
@media /slides Introduction to TypeScript
@media /storyboard A product demo for a SaaS app
@media /template
```

## 📦 Commands

| Command | Description | Example |
|---------|-------------|---------|
| `/video` | Generate a full video script | `@media /video Docker tutorial for beginners` |
| `/slides` | Create a slide deck | `@media /slides The future of AI` |
| `/storyboard` | Build a visual storyboard | `@media /storyboard Company culture video` |
| `/template` | Browse available templates | `@media /template` |
| `/export` | Export guide | `@media /export` |

## 🎨 Built-in Templates

### Presentation Templates
- **Default** — General-purpose clean presentation
- **Tech Talk** — Developer talks with problem/solution/demo structure
- **Pitch Deck** — Startup pitch with TAM/SAM/SOM, traction, and ask

### Video Templates
- **Tutorial** — Step-by-step instructional video
- **Explainer** — Concept explanation with hook and examples
- **Product Demo** — Feature walkthrough with social proof

## 🏗️ Project Structure

```
copilot-media-agent/
├── src/
│   ├── extension.ts              # Extension entry point
│   ├── agents/
│   │   ├── types.ts              # Shared TypeScript interfaces
│   │   ├── videoAgent.ts         # Video script & storyboard handler
│   │   ├── presentationAgent.ts  # Slides & template handler
│   │   └── index.ts              # Re-exports
│   ├── utils/
│   │   ├── videoScriptGenerator.ts  # Video script Markdown formatter
│   │   ├── slideGenerator.ts        # Marp Markdown & PPTX generator
│   │   ├── ffmpegWrapper.ts         # Optional FFmpeg integration
│   │   ├── templateLoader.ts        # Template file loader
│   │   ├── markdownRenderer.ts      # Markdown rendering utilities
│   │   └── fileUtils.ts             # File I/O helpers
│   └── test/
│       ├── runTest.ts               # Test runner
│       └── suite/
│           ├── index.ts             # Test suite entry
│           ├── extension.test.ts    # Extension smoke tests
│           ├── videoAgent.test.ts   # Video agent tests
│           ├── presentationAgent.test.ts  # Presentation tests
│           └── slideGenerator.test.ts     # Generator tests
├── templates/
│   ├── slides/                   # Slide template JSON files
│   └── video/                    # Video template JSON files
├── assets/
│   └── icon.png                  # Extension icon
└── package.json
```

## 🛠️ Development

### Prerequisites

- Node.js 20+
- VS Code 1.90+
- GitHub Copilot subscription

### Setup

```bash
git clone https://github.com/mohamed-0909/copilot-media-agent
cd copilot-media-agent
npm install
npm run build
```

### Running the Extension

Press `F5` in VS Code to launch the Extension Development Host.

### Running Tests

```bash
npm test
```

### Building

```bash
npm run build    # One-time build
npm run watch    # Watch mode
```

## 🔧 Optional: FFmpeg Integration

For video file creation, install [FFmpeg](https://ffmpeg.org/download.html):

```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt install ffmpeg

# Windows
winget install ffmpeg
```

## 📄 License

[MIT](LICENSE) © 2024 mohamed-0909