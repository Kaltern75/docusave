import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUploadDir } from "@/lib/storage";
import archiver from "archiver";
import path from "path";
import fs from "fs";
import { PassThrough } from "stream";

export async function GET() {
  try {
    // Get all documents
    const documents = await prisma.document.findMany({
      orderBy: { createdAt: "desc" },
    });

    // Get settings
    let settings = null;
    try {
      settings = await prisma.userSettings.findUnique({ where: { id: "default" } });
    } catch {
      // Ignore if settings don't exist
    }

    // Get document types
    const documentTypes = await prisma.documentType.findMany();

    // Create metadata object
    const metadata = {
      exportDate: new Date().toISOString(),
      version: "1.0.0",
      documentCount: documents.length,
      documents: documents.map((doc) => ({
        id: doc.id,
        fileName: doc.fileName,
        filePath: doc.filePath,
        mimeType: doc.mimeType,
        fileSize: doc.fileSize,
        documentType: doc.documentType,
        businessName: doc.businessName,
        date: doc.date,
        amount: doc.amount,
        currency: doc.currency,
        referenceNumber: doc.referenceNumber,
        summary: doc.summary,
        confidence: doc.confidence,
        extractedText: doc.extractedText,
        extractedFields: doc.extractedFields,
        status: doc.status,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      })),
      settings: settings
        ? {
            referenceData: settings.referenceData,
            updatedAt: settings.updatedAt,
          }
        : null,
      documentTypes: documentTypes.map((dt) => ({
        id: dt.id,
        name: dt.name,
        color: dt.color,
        isDefault: dt.isDefault,
      })),
    };

    // Create archive
    const archive = archiver("zip", { zlib: { level: 9 } });
    const passthrough = new PassThrough();

    archive.pipe(passthrough);

    // Add metadata JSON
    archive.append(JSON.stringify(metadata, null, 2), { name: "metadata.json" });

    // Add document files
    const uploadDir = getUploadDir();
    for (const doc of documents) {
      const filePath = path.join(uploadDir, doc.fileName);
      if (fs.existsSync(filePath)) {
        archive.file(filePath, { name: `files/${doc.fileName}` });
      }
    }

    // Add database file (if accessible)
    const dbPath = path.resolve("./prisma/docusave.db");
    if (fs.existsSync(dbPath)) {
      archive.file(dbPath, { name: "database/docusave.db" });
    }

    await archive.finalize();

    // Convert stream to buffer for response
    const chunks: Buffer[] = [];
    for await (const chunk of passthrough) {
      chunks.push(chunk as Buffer);
    }
    const buffer = Buffer.concat(chunks);

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const filename = `docusave-backup-${timestamp}.zip`;

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": buffer.length.toString(),
      },
    });
  } catch (error) {
    console.error("Backup error:", error);
    return NextResponse.json(
      { error: "Failed to create backup" },
      { status: 500 }
    );
  }
}
