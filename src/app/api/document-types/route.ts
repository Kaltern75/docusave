import { NextRequest, NextResponse } from "next/server";
import { prisma, seedDefaultDocumentTypes } from "@/lib/db";

// GET all document types
export async function GET() {
  try {
    // Ensure defaults exist
    await seedDefaultDocumentTypes();

    const types = await prisma.documentType.findMany({
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    });

    return NextResponse.json({ types });
  } catch (error) {
    console.error("Error fetching document types:", error);
    return NextResponse.json(
      { error: "Failed to fetch document types" },
      { status: 500 }
    );
  }
}

// POST create new document type
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, color } = body;

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json(
        { error: "Name is required" },
        { status: 400 }
      );
    }

    // Check if type already exists
    const existing = await prisma.documentType.findUnique({
      where: { name: name.trim() },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Document type already exists" },
        { status: 409 }
      );
    }

    const type = await prisma.documentType.create({
      data: {
        name: name.trim(),
        color: color || null,
        isDefault: false,
      },
    });

    return NextResponse.json({ type }, { status: 201 });
  } catch (error) {
    console.error("Error creating document type:", error);
    return NextResponse.json(
      { error: "Failed to create document type" },
      { status: 500 }
    );
  }
}

// DELETE document type (only non-default)
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "ID is required" },
        { status: 400 }
      );
    }

    const type = await prisma.documentType.findUnique({
      where: { id },
    });

    if (!type) {
      return NextResponse.json(
        { error: "Document type not found" },
        { status: 404 }
      );
    }

    if (type.isDefault) {
      return NextResponse.json(
        { error: "Cannot delete default document types" },
        { status: 403 }
      );
    }

    await prisma.documentType.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting document type:", error);
    return NextResponse.json(
      { error: "Failed to delete document type" },
      { status: 500 }
    );
  }
}
