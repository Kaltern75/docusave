import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { semanticSearch, DocumentSummary } from "@/lib/llm";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query } = body;

    if (!query || typeof query !== "string" || query.trim().length === 0) {
      return NextResponse.json(
        { error: "Search query is required" },
        { status: 400 }
      );
    }

    // Fetch all completed documents with their metadata
    const documents = await prisma.document.findMany({
      where: {
        status: "completed",
      },
      select: {
        id: true,
        documentType: true,
        businessName: true,
        date: true,
        summary: true,
        extractedFields: true,
        fileName: true,
      },
    });

    if (documents.length === 0) {
      return NextResponse.json({
        results: [],
        message: "No documents in the database to search",
      });
    }

    // Format documents for semantic search
    const documentSummaries: DocumentSummary[] = documents.map((doc) => ({
      id: doc.id,
      documentType: doc.documentType,
      businessName: doc.businessName,
      date: doc.date ? doc.date.toISOString().split("T")[0] : null,
      summary: doc.summary,
      extractedFields: doc.extractedFields,
    }));

    // Perform semantic search
    const searchResults = await semanticSearch(query, documentSummaries);

    // Enrich results with full document info
    const enrichedResults = searchResults.map((result) => {
      const doc = documents.find((d) => d.id === result.id);
      return {
        ...result,
        document: doc
          ? {
              id: doc.id,
              fileName: doc.fileName,
              documentType: doc.documentType,
              businessName: doc.businessName,
              date: doc.date,
              summary: doc.summary,
            }
          : null,
      };
    }).filter((r) => r.document !== null);

    return NextResponse.json({
      query,
      results: enrichedResults,
      totalSearched: documents.length,
    });
  } catch (error) {
    console.error("Error in semantic search:", error);
    return NextResponse.json(
      { error: "Search failed" },
      { status: 500 }
    );
  }
}
