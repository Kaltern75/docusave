import { NextRequest, NextResponse } from "next/server";
import { prisma, seedDefaultDocumentTypes } from "@/lib/db";
import { saveFile } from "@/lib/storage";
import { performOCR } from "@/lib/ocr";
import { analyzeDocument } from "@/lib/llm";

export async function POST(request: NextRequest) {
  try {
    // Ensure default document types exist
    await seedDefaultDocumentTypes();

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file provided" },
        { status: 400 }
      );
    }

    // Validate file type
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { success: false, error: "Invalid file type. Allowed: JPEG, PNG, WebP, PDF" },
        { status: 400 }
      );
    }

    // Save the file
    const { filePath, fileName, fileSize, mimeType } = await saveFile(file);

    // Create initial document record
    const document = await prisma.document.create({
      data: {
        fileName,
        filePath,
        fileSize,
        mimeType,
        documentType: "other",
        extractedText: "",
        status: "processing",
      },
    });

    // Process in the background (for now, synchronously)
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
          where: { id: document.id },
          data: {
            status: "failed",
            extractedText: ocrResult.error || "OCR failed",
          },
        });

        return NextResponse.json({
          success: true,
          document: await prisma.document.findUnique({ where: { id: document.id } }),
          warning: "OCR processing failed",
        });
      }

      // Step 2: LLM Analysis (first pass)
      let analysis = await analyzeDocument(ocrResult.text, referenceData);

      // Step 3: If confidence < 85%, try enhanced OCR
      if (analysis.confidence < 85) {
        console.log(`Low confidence (${analysis.confidence}%), trying enhanced OCR...`);
        const enhancedOcrResult = await performOCR(filePath, true);

        if (enhancedOcrResult.success) {
          const enhancedAnalysis = await analyzeDocument(enhancedOcrResult.text, referenceData);

          // Use enhanced result if it's better
          if (enhancedAnalysis.confidence > analysis.confidence) {
            console.log(`Enhanced OCR improved confidence: ${analysis.confidence}% -> ${enhancedAnalysis.confidence}%`);
            ocrResult = enhancedOcrResult;
            analysis = enhancedAnalysis;
          } else {
            console.log(`Enhanced OCR did not improve (${enhancedAnalysis.confidence}%), keeping original`);
          }
        }
      }

      // Step 4: Update document with results
      const updatedDocument = await prisma.document.update({
        where: { id: document.id },
        data: {
          extractedText: ocrResult.text,
          documentType: analysis.documentType,
          businessName: analysis.businessName,
          date: analysis.date ? new Date(analysis.date) : null,
          amount: analysis.amount,
          currency: analysis.currency,
          referenceNumber: analysis.referenceNumber,
          summary: analysis.summary,
          confidence: analysis.confidence,
          extractedFields: analysis.extractedFields.length > 0 ? JSON.stringify(analysis.extractedFields) : null,
          aiResponse: JSON.stringify(analysis),
          status: "completed",
        },
      });

      return NextResponse.json({
        success: true,
        document: updatedDocument,
      });
    } catch (processingError) {
      console.error("Processing error:", processingError);

      await prisma.document.update({
        where: { id: document.id },
        data: { status: "failed" },
      });

      return NextResponse.json({
        success: true,
        document: await prisma.document.findUnique({ where: { id: document.id } }),
        warning: "Document saved but processing failed",
      });
    }
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to upload document" },
      { status: 500 }
    );
  }
}
