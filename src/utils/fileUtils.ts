import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as vscode from 'vscode';

/**
 * Saves content to the current workspace folder.
 *
 * @param filename - The filename (relative to workspace root or absolute)
 * @param content - The file content as a string or Buffer
 * @returns Promise resolving to the absolute path of the saved file
 */
export async function saveToWorkspace(
  filename: string,
  content: string | Buffer
): Promise<string> {
  const outputPath = getOutputPath(filename);
  await ensureDirectory(path.dirname(outputPath));

  if (typeof content === 'string') {
    await fs.promises.writeFile(outputPath, content, 'utf8');
  } else {
    await fs.promises.writeFile(outputPath, content);
  }

  return outputPath;
}

/**
 * Creates a directory (and all parent directories) if it doesn't exist.
 *
 * @param dirPath - Absolute path to the directory
 */
export async function ensureDirectory(dirPath: string): Promise<void> {
  await fs.promises.mkdir(dirPath, { recursive: true });
}

/**
 * Resolves an output file path, placing it in the workspace's media-output folder.
 *
 * If a workspace is open, files are saved to `<workspace>/media-output/<filename>`.
 * Otherwise, the OS temp directory is used.
 *
 * @param filename - The filename to resolve
 * @returns Absolute path for the output file
 */
export function getOutputPath(filename: string): string {
  if (path.isAbsolute(filename)) {
    return filename;
  }

  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (workspaceFolders && workspaceFolders.length > 0) {
    return path.join(workspaceFolders[0].uri.fsPath, 'media-output', filename);
  }

  // Fallback to OS temp directory
  return path.join(os.tmpdir(), 'copilot-media-agent', filename);
}
