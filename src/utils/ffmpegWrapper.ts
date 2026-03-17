import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';

const execAsync = promisify(exec);

/**
 * Optional FFmpeg integration for video creation.
 *
 * NOTE: This requires FFmpeg to be installed on the system.
 * Download from: https://ffmpeg.org/download.html
 *
 * This wrapper provides basic video creation capabilities. Uses fluent-ffmpeg for
 * frame-to-MP4 assembly and exec() for FFmpeg availability detection and version queries.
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
   * Combines a directory of sequentially numbered PNG frames into an MP4 video.
   *
   * Expects frames named `frame_00000.png`, `frame_00001.png`, etc.
   *
   * @param framesDir  - Directory containing the PNG frame files
   * @param outputPath - Absolute path for the output `.mp4` file
   * @param fps        - Frames per second for the output video
   * @returns Promise resolving to the output path
   */
  async createVideoFromFrames(framesDir: string, outputPath: string, fps: number): Promise<string> {
    if (!(await this.isAvailable())) {
      throw new Error(
        'FFmpeg is not installed. Please install FFmpeg from https://ffmpeg.org/download.html'
      );
    }

    return new Promise((resolve, reject) => {
      // Use fluent-ffmpeg via dynamic import
      import('fluent-ffmpeg')
        .then(({ default: ffmpeg }) => {
          ffmpeg()
            .input(path.join(framesDir, 'frame_%05d.png'))
            .inputFPS(fps)
            .videoCodec('libx264')
            .outputOptions(['-pix_fmt yuv420p'])
            .output(outputPath)
            .on('end', () => resolve(outputPath))
            .on('error', (err: Error) => reject(err))
            .run();
        })
        .catch(reject);
    });
  }

  /**
   * Creates a simple slideshow video from a list of image files.
   *
   * @param imagePaths       - Array of absolute paths to image files
   * @param outputPath       - Absolute path for the output video file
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

