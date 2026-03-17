import * as fs from 'fs';
import * as path from 'path';
import { Template } from '../agents/types';

/**
 * Loads all templates from the templates directory.
 *
 * @param templatesDir - Absolute path to the templates directory.
 *                       Defaults to the templates/ folder relative to the extension root.
 * @returns Promise resolving to an array of Template objects
 */
export async function loadTemplates(templatesDir?: string): Promise<Template[]> {
  const dir = templatesDir ?? getDefaultTemplatesDir();

  if (!fs.existsSync(dir)) {
    return [];
  }

  const templates: Template[] = [];
  const subdirs = ['slides', 'video'];

  for (const subdir of subdirs) {
    const subdirPath = path.join(dir, subdir);

    if (!fs.existsSync(subdirPath)) {
      continue;
    }

    const files = fs.readdirSync(subdirPath).filter((f) => f.endsWith('.json'));

    for (const file of files) {
      const filePath = path.join(subdirPath, file);
      try {
        const content = fs.readFileSync(filePath, 'utf8');
        const template = JSON.parse(content) as Template;
        if (isValidTemplate(template)) {
          templates.push(template);
        }
      } catch (error) {
        // Skip invalid template files
        console.warn(`Failed to load template: ${filePath}`, error);
      }
    }
  }

  return templates;
}

/**
 * Loads a single template by name.
 *
 * @param name - The template name to find
 * @param templatesDir - Optional path to templates directory
 * @returns Promise resolving to the Template, or null if not found
 */
export async function loadTemplateByName(
  name: string,
  templatesDir?: string
): Promise<Template | null> {
  const templates = await loadTemplates(templatesDir);
  return templates.find((t) => t.name.toLowerCase() === name.toLowerCase()) ?? null;
}

/**
 * Validates that a parsed object is a valid Template.
 */
function isValidTemplate(obj: unknown): obj is Template {
  if (typeof obj !== 'object' || obj === null) {
    return false;
  }
  const t = obj as Record<string, unknown>;
  return (
    typeof t.name === 'string' &&
    typeof t.description === 'string' &&
    (t.type === 'video' || t.type === 'slides') &&
    typeof t.structure === 'object' &&
    t.structure !== null &&
    Array.isArray((t.structure as Record<string, unknown>).sections)
  );
}

/**
 * Gets the default templates directory path.
 * Resolves relative to the extension's root directory.
 */
function getDefaultTemplatesDir(): string {
  // Walk up from src/utils/ to find the project root
  return path.join(__dirname, '..', '..', 'templates');
}
