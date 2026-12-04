import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const SUPPORTED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic']);

export interface DiscoveredCapture {
  absolutePath: string;
  relativePath: string;
  fileName: string;
  ext: string;
  sizeBytes: number;
  sha256: string;
}

export async function scanCapturesRecursive(
  inputDir: string,
): Promise<DiscoveredCapture[]> {
  const results: DiscoveredCapture[] = [];

  async function walk(currentDir: string): Promise<void> {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) {
        continue;
      }
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
        continue;
      }
      if (!entry.isFile()) {
        continue;
      }
      const ext = path.extname(entry.name).toLowerCase();
      if (!SUPPORTED_EXTENSIONS.has(ext)) {
        continue;
      }
      const buf = await fs.readFile(fullPath);
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      results.push({
        absolutePath: fullPath,
        relativePath: path.relative(inputDir, fullPath),
        fileName: entry.name,
        ext,
        sizeBytes: buf.byteLength,
        sha256,
      });
    }
  }

  await walk(inputDir);
  results.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  return results;
}

/**
 * Normalizes EXIF rotation and downscales large TV camera photos in-memory
 * to <= 1600px on the longest edge to preserve small UI text legibility while
 * cutting token cost and upload latency.
 */
export async function preprocessImageForVision(
  filePath: string,
  maxDimension = 1600,
): Promise<{ base64: string; mimeType: 'image/jpeg'; width: number; height: number }> {
  const { data, info } = await sharp(filePath)
    .rotate()
    .resize({
      width: maxDimension,
      height: maxDimension,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });

  return {
    base64: data.toString('base64'),
    mimeType: 'image/jpeg',
    width: info.width,
    height: info.height,
  };
}
