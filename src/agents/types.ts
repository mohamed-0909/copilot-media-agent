/**
 * Shared types and interfaces for the Copilot Media Agent.
 */

/** A single scene in a video script */
export interface Scene {
  /** Scene number (1-based) */
  number: number;
  /** Brief description of what happens in this scene */
  description: string;
  /** Narration/voiceover text */
  narration: string;
  /** Notes for visuals, graphics, or screen recordings */
  visualNotes: string;
  /** Estimated duration (e.g. "30sec", "1min") */
  duration: string;
  /** Camera shot type (e.g. "wide", "close-up", "medium") */
  shotType?: string;
  /** Transition to next scene (e.g. "cut", "fade", "dissolve") */
  transition?: string;
}

/** A complete video script */
export interface VideoScript {
  /** Video title */
  title: string;
  /** Estimated total duration */
  duration: string;
  /** Ordered list of scenes */
  scenes: Scene[];
  /** General production notes */
  productionNotes: string;
}

/** Type of slide */
export type SlideType = 'title' | 'content' | 'section' | 'summary';

/** Layout hint for a slide */
export type SlideLayout = 'default' | 'two-column' | 'image-right' | 'image-left' | 'blank';

/** A single slide in a presentation */
export interface Slide {
  /** Slide type */
  type: SlideType;
  /** Slide title */
  title: string;
  /** Bullet points or body content */
  content: string[];
  /** Speaker notes */
  speakerNotes: string;
  /** Layout hint */
  layout: SlideLayout;
}

/** A complete presentation */
export interface Presentation {
  /** Presentation title */
  title: string;
  /** Author name */
  author: string;
  /** Visual theme */
  theme: string;
  /** Ordered slides */
  slides: Slide[];
}

/** Template type */
export type TemplateType = 'video' | 'slides';

/** A section within a template */
export interface TemplateSection {
  name: string;
  description: string;
  suggestedDuration?: string;
}

/** A video or slide template */
export interface Template {
  /** Template name */
  name: string;
  /** What this template is for */
  description: string;
  /** Whether this is a video or slides template */
  type: TemplateType;
  /** Template structure */
  structure: {
    sections: TemplateSection[];
  };
  /** Visual style hints */
  style?: {
    theme?: string;
    colors?: {
      primary?: string;
      secondary?: string;
    };
  };
}

/** Options for exporting generated content */
export interface ExportOptions {
  /** Output format */
  format: 'pptx' | 'markdown' | 'json' | 'txt';
  /** Output file path (absolute or relative to workspace) */
  outputPath: string;
  /** Whether to include speaker notes */
  includeNotes: boolean;
}

/** Options for rendering video frames and output */
export interface VideoRenderOptions {
  /** Frame width in pixels (default: 1920) */
  width?: number;
  /** Frame height in pixels (default: 1080) */
  height?: number;
  /** Frames per second (default: 1) */
  fps?: number;
  /** Background colour hex (default: '#1a1a2e') */
  backgroundColor?: string;
  /** Primary text colour hex (default: '#ffffff') */
  textColor?: string;
  /** Accent colour hex (default: '#e94560') */
  accentColor?: string;
  /** Font family (default: 'sans-serif') */
  fontFamily?: string;
  /** Whether to include fade transition frames (default: true) */
  includeTransitions?: boolean;
}
