# 🎬 Copilot Media Agent

> A GitHub Copilot Chat Participant for generating **professional MP4 videos** from natural language or images — with Ken Burns motion, 3D text, smooth transitions, and subtitles.

[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/mohamed-0909.copilot-media-agent)](https://marketplace.visualstudio.com/items?itemName=mohamed-0909.copilot-media-agent)
[![CI](https://github.com/mohamed-0909/copilot-media-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/mohamed-0909/copilot-media-agent/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## ✨ Features

- **`/video`** — AI-generates a full video script **and renders an actual MP4 video file** with styled scene frames saved to your workspace
- **`/render`** — Renders a topic directly to an MP4 video (script + render in one step)
- **`/animate`** — **🆕 Animate any image into a cinematic MP4** — Ken Burns pan/zoom motion, 3D extruded text, subtitles, and per-scene text overlays, rendered at 24 fps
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
@media /render Introduction to TypeScript
@media /animate product.png A 30-second showcase for our smart watch
@media /slides Introduction to TypeScript
@media /storyboard A product demo for a SaaS app
@media /template
```

## 📦 Commands

| Command | Description | Example |
|---------|-------------|---------|
| `/video` | Generate script + render MP4 video | `@media /video Docker tutorial for beginners` |
| `/render` | Render topic directly to MP4 | `@media /render How Kubernetes works` |
| `/animate` | **Animate an image** into a cinematic MP4 | `@media /animate product.png Smart watch showcase` |
| `/slides` | Create a slide deck | `@media /slides The future of AI` |
| `/storyboard` | Build a visual storyboard | `@media /storyboard Company culture video` |
| `/template` | Browse available templates | `@media /template` |
| `/export` | Export guide | `@media /export` |

## 🎥 Video Generation

When FFmpeg is installed, all video commands produce a real H.264 MP4 file.

### `/video` and `/render`

1. **Generate a structured script** with scenes, narration, visual notes, and timing via GitHub Copilot
2. **Render each scene as a 1920×1080 PNG frame** using `node-canvas`:
   - Dark-gradient background, 3D extruded scene title, word-wrapped narration
   - Scene number badge, shot-type badge, duration label
   - **Subtitle bar** (from AI-generated subtitles per scene)
   - **Custom text overlays** with shadow, outline, or 3D extrusion effects
3. **Smooth scene transitions** — fade crossfade, directional wipes (left/right/up/down), or cinematic zoom
4. **Assemble frames into an MP4** via FFmpeg (H.264, yuv420p)
5. **Save** to `generated-videos/` in your workspace + "Open Video" button

### `/animate` — Image Animation

```
@media /animate product.png A 30-second product showcase for our new iPhone case
```

1. Detects the image path as the first argument (supports `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.bmp`)
2. Generates a cinematic AI script with Ken Burns styles, subtitles, and text overlays per scene
3. **Renders at 24 fps** for smooth motion:
   - **Ken Burns effect** — slowly zooms and pans across the still image (zoom-in, pan-left, diagonal-in, etc.)
   - **Dark legibility veil** overlaid on the image so text is always readable
   - **3D extruded text** for scene titles (stacked depth layers with decreasing opacity)
   - **Subtitle bar** at the bottom with accent stripe
   - **Text overlays** (feature callouts, CTAs) with configurable effects
4. **Smooth transitions** between scenes (crossfade / wipe / zoom)
5. Saves to `generated-videos/<title>_animated.mp4`

## 🎨 Visual Rendering Details

### Ken Burns Motion Styles

| Style | Effect |
|-------|--------|
| `zoom-in` | Slowly zooms into the image |
| `zoom-out` | Starts zoomed in, slowly pulls back |
| `pan-left` | Pans the camera leftward |
| `pan-right` | Pans the camera rightward |
| `pan-up` / `pan-down` | Vertical pan |
| `diagonal-in` | Zoom-in with diagonal pan |
| `diagonal-out` | Zoom-out with diagonal pan |

### Transition Types

| Type | Effect |
|------|--------|
| `fade` | Smooth crossfade (default) |
| `wipe-left` / `wipe-right` | Horizontal wipe |
| `wipe-up` / `wipe-down` | Vertical wipe |
| `zoom-in` / `zoom-out` | Cinematic zoom crossfade |
| `cut` | Hard cut, no transition frames |

### Text Overlay Effects

| Effect | Description |
|--------|-------------|
| `shadow` | Drop shadow (default) |
| `outline` | Black stroke outline |
| `3d` | Layered depth-shadow extrusion |
| `none` | Plain fill |

If FFmpeg is not installed, the script is still generated — use `/render` or `/animate` once FFmpeg is available.

## ⚙️ System Requirements (for Video Rendering)

### FFmpeg

Required to assemble frames into MP4:

```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt install ffmpeg

# Windows
winget install ffmpeg
```

### Canvas System Libraries (Linux only)

The `canvas` package requires these system libraries on Linux:

```bash
sudo apt-get install build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev
```

macOS and Windows users typically don't need to install extra libraries — `canvas` ships pre-built binaries.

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
│   │   ├── videoAgent.ts         # Video script, storyboard & render handler
│   │   ├── presentationAgent.ts  # Slides & template handler
│   │   └── index.ts              # Re-exports
│   ├── utils/
│   │   ├── videoRenderer.ts         # Core MP4 video renderer (canvas + ffmpeg)
│   │   ├── videoScriptGenerator.ts  # Video script Markdown formatter
│   │   ├── slideGenerator.ts        # Marp Markdown & PPTX generator
│   │   ├── ffmpegWrapper.ts         # FFmpeg integration (fluent-ffmpeg)
│   │   ├── templateLoader.ts        # Template file loader
│   │   ├── markdownRenderer.ts      # Markdown rendering utilities
│   │   └── fileUtils.ts             # File I/O helpers
│   └── test/
│       ├── runTest.ts               # Test runner
│       └── suite/
│           ├── index.ts             # Test suite entry
│           ├── extension.test.ts    # Extension smoke tests
│           ├── videoAgent.test.ts   # Video agent tests
│           ├── videoRenderer.test.ts # Video renderer tests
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
- FFmpeg (for video rendering)
- Canvas system libraries (Linux only — see above)

### Setup

```bash
git clone https://github.com/mohamed-0909/copilot-media-agent
cd copilot-media-agent
# Linux: install canvas system deps first
sudo apt-get install -y build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev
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

## 📄 License

[MIT](LICENSE) © 2024 mohamed-0909