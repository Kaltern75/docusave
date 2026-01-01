import { mkdir, writeFile, unlink, stat } from "fs/promises";
import path from "path";

const UPLOAD_DIR = process.env.UPLOAD_DIR || "./uploads";

export async function ensureUploadDir(): Promise<void> {
  try {
    await mkdir(UPLOAD_DIR, { recursive: true });
  } catch (error) {
    // Directory might already exist
    console.error("Error creating upload directory:", error);
  }
}

export async function saveFile(
  file: File,
  filename?: string
): Promise<{ filePath: string; fileName: string; fileSize: number; mimeType: string }> {
  await ensureUploadDir();

  const timestamp = Date.now();
  const originalName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
  const fileName = filename || `${timestamp}-${originalName}`;
  const filePath = path.join(UPLOAD_DIR, fileName);

  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(filePath, buffer);

  return {
    filePath,
    fileName,
    fileSize: buffer.length,
    mimeType: file.type,
  };
}

export async function deleteFile(filePath: string): Promise<void> {
  try {
    await unlink(filePath);
  } catch (error) {
    console.error("Error deleting file:", error);
  }
}

export async function getFileStats(filePath: string): Promise<{ size: number } | null> {
  try {
    const stats = await stat(filePath);
    return { size: stats.size };
  } catch {
    return null;
  }
}

export function getUploadDir(): string {
  return UPLOAD_DIR;
}

// Get storage usage stats
export async function getStorageStats(): Promise<{ totalFiles: number; totalSize: number }> {
  const { readdir } = await import("fs/promises");

  try {
    await ensureUploadDir();
    const files = await readdir(UPLOAD_DIR);
    let totalSize = 0;

    for (const file of files) {
      const stats = await getFileStats(path.join(UPLOAD_DIR, file));
      if (stats) {
        totalSize += stats.size;
      }
    }

    return { totalFiles: files.length, totalSize };
  } catch {
    return { totalFiles: 0, totalSize: 0 };
  }
}
