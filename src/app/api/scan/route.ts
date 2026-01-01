import { NextRequest, NextResponse } from "next/server";
import { listScanners, scanDocument } from "@/lib/scanner";
import { prisma, seedDefaultDocumentTypes } from "@/lib/db";
import { performOCR } from "@/lib/ocr";
import { analyzeDocument } from "@/lib/llm";
import fs from "fs/promises";

// GET - List available scanners
export async function GET() {
  try {
    const scanners = await listScanners();
    return NextResponse.json({ scanners });
  } catch (error) {
    console.error("Error listing scanners:", error);
    return NextResponse.json(
      { error: "Failed to list scanners" },
      { status: 500 }
    );
  }
}

// POST - Scan a document
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      device,
      resolution = 300,
      source = "Flatbed",
      batchCount = 1,
      process: shouldProcess = true
    } = body;

    // Ensure default document types exist
    await seedDefaultDocumentTypes();

    // Perform the scan(s)
    const scanResults = await scanDocument(device, resolution, "png", source, batchCount);

    if (!scanResults.success || !scanResults.files || scanResults.files.length === 0) {
      return NextResponse.json(
        { error: scanResults.error || "Scan failed" },
        { status: 500 }
      );
    }

    const documents = [];

    for (const file of scanResults.files) {
      // Get file stats
      const stats = await fs.stat(file.filePath);

      // Create document record
      const document = await prisma.document.create({
        data: {
          fileName: file.fileName,
          filePath: `/uploads/${file.fileName}`,
          mimeType: "image/png",
          fileSize: stats.size,
          documentType: "Other",
          extractedText: "",
          status: shouldProcess ? "processing" : "pending",
        },
      });

      documents.push(document);

      // If processing requested, do OCR and classification
      if (shouldProcess) {
        processScannedDocument(document.id, file.filePath).catch(console.error);
      }
    }

    return NextResponse.json({
      success: true,
      documents,
      message: shouldProcess
        ? `${documents.length} page(s) scanned, processing in background`
        : `${documents.length} page(s) scanned`,
    });
  } catch (error) {
    console.error("Error scanning document:", error);
    return NextResponse.json(
      { error: "Failed to scan document" },
      { status: 500 }
    );
  }
}

async function processScannedDocument(documentId: string, filePath: string) {
  try {
    // Fetch reference data for LLM correction
    let referenceData = "";
    try {
      const settings = await prisma.userSettings.findUnique({ where: { id: "default" } });
      referenceData = settings?.referenceData || "";
    } catch {
      // Ignore if settings don't exist yet
    }

    // Step 1: OCR (first pass - no enhancement)
    let ocrResult = await performOCR(filePath, false);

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

    // Step 2: LLM Analysis (first pass)
    let analysis = await analyzeDocument(ocrResult.text, referenceData);

    // Step 3: If confidence < 85%, try enhanced OCR
    if (analysis.confidence < 85) {
      console.log(`[${documentId}] Low confidence (${analysis.confidence}%), trying enhanced OCR...`);
      const enhancedOcrResult = await performOCR(filePath, true);

      if (enhancedOcrResult.success) {
        const enhancedAnalysis = await analyzeDocument(enhancedOcrResult.text, referenceData);

        // Use enhanced result if it's better
        if (enhancedAnalysis.confidence > analysis.confidence) {
          console.log(`[${documentId}] Enhanced OCR improved: ${analysis.confidence}% -> ${enhancedAnalysis.confidence}%`);
          ocrResult = enhancedOcrResult;
          analysis = enhancedAnalysis;
        } else {
          console.log(`[${documentId}] Enhanced OCR did not improve (${enhancedAnalysis.confidence}%), keeping original`);
        }
      }
    }

    // Step 4: Update document with results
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
  } catch (error) {
    console.error("Error processing scanned document:", error);
    await prisma.document.update({
      where: { id: documentId },
      data: { status: "failed" },
    });
  }
}
