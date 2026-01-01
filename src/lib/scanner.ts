import { spawn } from "child_process";
import path from "path";
import fs from "fs/promises";
import { v4 as uuidv4 } from "uuid";

interface ScanResult {
  success: boolean;
  files?: { filePath: string; fileName: string }[];
  error?: string;
}

interface Scanner {
  name: string;
  device: string;
}

export async function listScanners(): Promise<Scanner[]> {
  return new Promise((resolve) => {
    const scanimage = spawn("scanimage", ["-L"]);
    let stdout = "";
    let stderr = "";

    scanimage.stdout.on("data", (data) => { stdout += data.toString(); });
    scanimage.stderr.on("data", (data) => { stderr += data.toString(); });

    scanimage.on("close", () => {
      const scanners: Scanner[] = [];
      // Parse output like: device `escl:http://192.168.1.100:80' is a HP OfficeJet
      const lines = stdout.split("\n");
      for (const line of lines) {
        const match = line.match(/device `([^']+)' is a (.+)/);
        if (match) {
          scanners.push({
            device: match[1],
            name: match[2].trim(),
          });
        }
      }
      resolve(scanners);
    });

    setTimeout(() => { scanimage.kill(); resolve([]); }, 10000);
  });
}

export async function scanDocument(
  device?: string,
  resolution: number = 300,
  format: "png" | "jpeg" = "png",
  source: "Flatbed" | "ADF" = "Flatbed",
  batchCount: number = 1
): Promise<ScanResult> {
  const uploadsDir = path.join(process.cwd(), "uploads");

  // Ensure uploads directory exists
  await fs.mkdir(uploadsDir, { recursive: true });

  const timestamp = Date.now();
  const batchId = uuidv4().slice(0, 8);

  // For ADF with batch, use --batch mode
  if (source === "ADF" && batchCount > 1) {
    return scanBatch(device, resolution, format, uploadsDir, timestamp, batchId, batchCount);
  }

  // Single page scan (Flatbed or single ADF page)
  const fileName = `scan-${timestamp}-${batchId}.${format === "jpeg" ? "jpg" : "png"}`;
  const filePath = path.join(uploadsDir, fileName);

  return new Promise((resolve) => {
    const args = [
      "--format", format === "jpeg" ? "jpeg" : "png",
      "--resolution", resolution.toString(),
      "--mode", "Color",
      "--source", source,
      "-o", filePath,
    ];

    if (device) {
      args.unshift("-d", device);
    }

    const scanimage = spawn("scanimage", args);
    let stderr = "";

    scanimage.stderr.on("data", (data) => { stderr += data.toString(); });

    scanimage.on("close", async (code) => {
      if (code === 0) {
        try {
          await fs.access(filePath);
          resolve({ success: true, files: [{ filePath, fileName }] });
        } catch {
          resolve({ success: false, error: "Scan completed but file not created" });
        }
      } else {
        resolve({ success: false, error: stderr || "Scan failed" });
      }
    });

    // 2 minute timeout for scanning
    setTimeout(() => {
      scanimage.kill();
      resolve({ success: false, error: "Scan timeout" });
    }, 120000);
  });
}

async function scanBatch(
  device: string | undefined,
  resolution: number,
  format: "png" | "jpeg",
  uploadsDir: string,
  timestamp: number,
  batchId: string,
  batchCount: number
): Promise<ScanResult> {
  return new Promise((resolve) => {
    const filePattern = path.join(uploadsDir, `scan-${timestamp}-${batchId}-p%04d.${format === "jpeg" ? "jpg" : "png"}`);

    const args = [
      "--format", format === "jpeg" ? "jpeg" : "png",
      "--resolution", resolution.toString(),
      "--mode", "Color",
      "--source", "ADF",
      "--batch=" + filePattern,
      "--batch-count", batchCount.toString(),
    ];

    if (device) {
      args.unshift("-d", device);
    }

    const scanimage = spawn("scanimage", args);
    let stderr = "";
    let stdout = "";

    scanimage.stdout.on("data", (data) => { stdout += data.toString(); });
    scanimage.stderr.on("data", (data) => { stderr += data.toString(); });

    scanimage.on("close", async (code) => {
      // Find all scanned files
      const files: { filePath: string; fileName: string }[] = [];

      try {
        const allFiles = await fs.readdir(uploadsDir);
        const scanPattern = `scan-${timestamp}-${batchId}-p`;

        for (const file of allFiles) {
          if (file.startsWith(scanPattern)) {
            files.push({
              filePath: path.join(uploadsDir, file),
              fileName: file,
            });
          }
        }

        // Sort by page number
        files.sort((a, b) => a.fileName.localeCompare(b.fileName));

        if (files.length > 0) {
          resolve({ success: true, files });
        } else if (code === 0) {
          resolve({ success: false, error: "Scan completed but no files created" });
        } else {
          resolve({ success: false, error: stderr || "Batch scan failed" });
        }
      } catch (err) {
        resolve({ success: false, error: `Error reading scan results: ${err}` });
      }
    });

    // 5 minute timeout for batch scanning
    setTimeout(() => {
      scanimage.kill();
      resolve({ success: false, error: "Batch scan timeout" });
    }, 300000);
  });
}
