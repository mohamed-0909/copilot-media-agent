# Changelog

All notable changes to the **Copilot Media Agent** extension will be documented in this file.

## [0.1.0] - 2024-01-01

### Added
- Initial release of Copilot Media Agent
- `@media` Chat Participant registration
- `/video` command — Generate structured video scripts with scenes, narration, and production notes
- `/slides` command — Generate Marp-compatible Markdown slide decks and PowerPoint presentations
- `/storyboard` command — Create visual storyboard outlines with shot types and camera movements
- `/template` command — Browse 6 built-in templates (3 slide templates, 3 video templates)
- `/export` command — Export guide for saving generated content
- `pptxgenjs` integration for PowerPoint file generation
- FFmpeg wrapper for optional video creation (requires FFmpeg installed)
- 6 built-in templates:
  - Presentation: Default, Tech Talk, Pitch Deck
  - Video: Tutorial, Explainer, Product Demo
- Unit test suite with Mocha
- GitHub Actions CI pipeline
