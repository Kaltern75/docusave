import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUploadDir } from "@/lib/storage";
import { exec } from "child_process";
import { promisify } from "util";
import path from "path";

const execAsync = promisify(exec);

// GET - Get cloud backup status
export async function GET() {
  try {
    const settings = await prisma.userSettings.findUnique({
      where: { id: "default" },
    });

    return NextResponse.json({
      rcloneRemote: settings?.rcloneRemote || "",
      lastCloudBackup: settings?.lastCloudBackup,
    });
  } catch (error) {
    console.error("Error fetching cloud backup status:", error);
    return NextResponse.json(
      { error: "Failed to fetch cloud backup status" },
      { status: 500 }
    );
  }
}

// POST - Trigger cloud backup
export async function POST() {
  try {
    const settings = await prisma.userSettings.findUnique({
      where: { id: "default" },
    });

    if (!settings?.rcloneRemote) {
      return NextResponse.json(
        { error: "Cloud backup not configured. Set an rclone remote in Settings." },
        { status: 400 }
      );
    }

    const uploadDir = path.resolve(getUploadDir());
    const dbPath = path.resolve("./prisma/docusave.db");
    const remote = settings.rcloneRemote;

    // Sync uploads folder
    try {
      await execAsync(`rclone sync "${uploadDir}" "${remote}/files" --progress`);
    } catch (err) {
      console.error("rclone sync files error:", err);
      return NextResponse.json(
        { error: "Failed to sync files to cloud. Check rclone configuration." },
        { status: 500 }
      );
    }

    // Copy database file
    try {
      await execAsync(`rclone copy "${dbPath}" "${remote}/database" --progress`);
    } catch (err) {
      console.error("rclone copy db error:", err);
      return NextResponse.json(
        { error: "Failed to copy database to cloud. Check rclone configuration." },
        { status: 500 }
      );
    }

    // Update last backup timestamp
    await prisma.userSettings.update({
      where: { id: "default" },
      data: { lastCloudBackup: new Date() },
    });

    return NextResponse.json({
      success: true,
      message: "Cloud backup completed successfully",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Cloud backup error:", error);
    return NextResponse.json(
      { error: "Failed to perform cloud backup" },
      { status: 500 }
    );
  }
}

// PUT - Update cloud backup settings
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { rcloneRemote } = body;

    if (typeof rcloneRemote !== "string") {
      return NextResponse.json(
        { error: "rcloneRemote must be a string" },
        { status: 400 }
      );
    }

    // Validate rclone remote exists (if not empty)
    if (rcloneRemote.trim()) {
      try {
        // Extract just the remote name (before the colon)
        const remoteName = rcloneRemote.split(":")[0];
        await execAsync(`rclone listremotes | grep -q "^${remoteName}:$"`);
      } catch {
        return NextResponse.json(
          { error: `rclone remote "${rcloneRemote.split(":")[0]}" not found. Run 'rclone config' to set it up.` },
          { status: 400 }
        );
      }
    }

    await prisma.userSettings.upsert({
      where: { id: "default" },
      update: { rcloneRemote: rcloneRemote.trim() },
      create: { id: "default", referenceData: "", rcloneRemote: rcloneRemote.trim() },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating cloud backup settings:", error);
    return NextResponse.json(
      { error: "Failed to update cloud backup settings" },
      { status: 500 }
    );
  }
}
