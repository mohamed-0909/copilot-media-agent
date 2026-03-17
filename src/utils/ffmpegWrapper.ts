import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Optional FFmpeg integration for video creation.
 *
 * NOTE: This requires FFmpeg to be installed on the system.
 * Download from: https://ffmpeg.org/download.html
 *
 * This wrapper provides basic video creation capabilities.
 * For production use, consider using a more robust FFmpeg wrapper library.
 */
export class FFmpegWrapper {
  private available: boolean | null = null;

  /**
   * Checks if FFmpeg is available on the system.
   *
   * @returns Promise resolving to true if FFmpeg is installed
   */
  async isAvailable(): Promise<boolean> {
    if (this.available !== null) {
      return this.available;
    }

    try {
      await execAsync('ffmpeg -version');
      this.available = true;
    } catch {
      this.available = false;
    }

    return this.available;
  }

  /**
   * Creates a simple slideshow video from a list of image files.
   *
   * @param imagePaths - Array of absolute paths to image files
   * @param outputPath - Absolute path for the output video file
   * @param durationPerSlide - Duration in seconds for each slide (default: 3)
   * @returns Promise resolving to the output path
   */
  async createSlideshowVideo(
    imagePaths: string[],
    outputPath: string,
    durationPerSlide = 3
  ): Promise<string> {
    if (!(await this.isAvailable())) {
      throw new Error(
        'FFmpeg is not installed. Please install FFmpeg from https://ffmpeg.org/download.html'
      );
    }

    if (imagePaths.length === 0) {
      throw new Error('No images provided for slideshow');
    }

    // Build FFmpeg concat file
    const concatContent = imagePaths
      .map((imgPath) => `file '${imgPath}'\nduration ${durationPerSlide}`)
      .join('\n');

    const concatFile = outputPath.replace(/\.[^.]+$/, '_concat.txt');

    const { writeFile } = await import('fs/promises');
    await writeFile(concatFile, concatContent, 'utf8');

    const command = [
      'ffmpeg',
      '-y',
      '-f concat',
      `-i "${concatFile}"`,
      '-vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2"',
      '-c:v libx264',
      '-pix_fmt yuv420p',
      `"${outputPath}"`
    ].join(' ');

    await execAsync(command);
    return outputPath;
  }

  /**
   * Creates a video from a text script by generating title cards.
   *
   * NOTE: This is a stub implementation. Full implementation would require
   * generating image frames for each scene using a graphics library.
   *
   * @param _title - Video title
   * @param _scenes - Array of scene descriptions
   * @param _outputPath - Output video file path
   * @returns Promise resolving to the output path
   */
  async createTextVideo(
    _title: string,
    _scenes: string[],
    _outputPath: string
  ): Promise<string> {
    if (!(await this.isAvailable())) {
      throw new Error(
        'FFmpeg is not installed. Please install FFmpeg from https://ffmpeg.org/download.html'
      );
    }

    // Stub: in a real implementation, this would:
    // 1. Generate image frames for each scene using a graphics library (e.g., canvas, sharp)
    // 2. Combine frames into a video using FFmpeg
    // 3. Add audio narration (TTS) if available

    throw new Error(
      'createTextVideo is not fully implemented. ' +
        'This stub demonstrates the API. For full implementation, ' +
        'you would need a graphics library to generate frames.'
    );
  }

  /**
   * Gets the installed FFmpeg version string.
   *
   * @returns Promise resolving to the version string, or null if not available
   */
  async getVersion(): Promise<string | null> {
    try {
      const { stdout } = await execAsync('ffmpeg -version');
      const match = stdout.match(/ffmpeg version (\S+)/);
      return match ? match[1] : 'unknown';
    } catch {
      return null;
    }
  }
}
