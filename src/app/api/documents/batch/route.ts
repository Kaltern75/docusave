import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { deleteFile, getUploadDir } from "@/lib/storage";
import { performOCR } from "@/lib/ocr";
import { analyzeDocument } from "@/lib/llm";
import path from "path";

// DELETE - Bulk delete documents
export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const { ids } = body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "ids must be a non-empty array" },
        { status: 400 }
      );
    }

    // Fetch documents to get file paths
    const documents = await prisma.document.findMany({
      where: { id: { in: ids } },
      select: { id: true, filePath: true },
    });

    // Delete files from storage
    for (const doc of documents) {
      await deleteFile(doc.filePath);
    }

    // Delete from database
    const result = await prisma.document.deleteMany({
      where: { id: { in: ids } },
    });

    return NextResponse.json({
      success: true,
      deleted: result.count,
    });
  } catch (error) {
    console.error("Batch delete error:", error);
    return NextResponse.json(
      { error: "Failed to delete documents" },
      { status: 500 }
    );
  }
}

// POST - Bulk actions (reprocess, etc.)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ids, action } = body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "ids must be a non-empty array" },
        { status: 400 }
      );
    }

    if (action === "reprocess") {
      // Fetch reference data for LLM correction
      let referenceData = "";
      try {
        const settings = await prisma.userSettings.findUnique({ where: { id: "default" } });
        referenceData = settings?.referenceData || "";
      } catch {
        // Ignore if settings don't exist
      }

      // Fetch documents
      const documents = await prisma.document.findMany({
        where: { id: { in: ids } },
      });

      // Mark all as processing
      await prisma.document.updateMany({
        where: { id: { in: ids } },
        data: { status: "processing" },
      });

      // Process each document (in background, don't wait)
      for (const doc of documents) {
        reprocessDocument(doc.id, doc.fileName, referenceData).catch(console.error);
      }

      return NextResponse.json({
        success: true,
        processing: documents.length,
        message: `${documents.length} document(s) queued for reprocessing`,
      });
    }

    return NextResponse.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Batch action error:", error);
    return NextResponse.json(
      { error: "Failed to perform batch action" },
      { status: 500 }
    );
  }
}

async function reprocessDocument(documentId: string, fileName: string, referenceData: string) {
  try {
    const uploadDir = getUploadDir();
    const filePath = path.join(uploadDir, fileName);

    // Step 1: OCR
    const ocrResult = await performOCR(filePath, false);

    if (!ocrResult.success) {
      await prisma.document.update({
        where: { id: documentId },
        data: {
          status: "failed",
          extractedText: ocrResult.error || "OCR failed",
        },
      });
      return;
    }

    // Step 2: LLM Analysis
    const analysis = await analyzeDocument(ocrResult.text, referenceData);

    // Step 3: Update document
    await prisma.document.update({
      where: { id: documentId },
      data: {
        extractedText: ocrResult.text,
        documentType: analysis.documentType || "Other",
        businessName: analysis.businessName,
        date: analysis.date ? new Date(analysis.date) : null,
        amount: analysis.amount,
        currency: analysis.currency,
        referenceNumber: analysis.referenceNumber,
        summary: analysis.summary,
        confidence: analysis.confidence,
        extractedFields: JSON.stringify(analysis.extractedFields),
        aiResponse: JSON.stringify(analysis),
        status: "completed",
      },
    });

    console.log(`[${documentId}] Reprocessing complete`);
  } catch (error) {
    console.error(`[${documentId}] Reprocessing error:`, error);
    await prisma.document.update({
      where: { id: documentId },
      data: { status: "failed" },
    });
  }
}
