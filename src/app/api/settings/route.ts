import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// GET - Get user settings
export async function GET() {
  try {
    let settings = await prisma.userSettings.findUnique({
      where: { id: "default" },
    });

    // Create default settings if they don't exist
    if (!settings) {
      settings = await prisma.userSettings.create({
        data: { id: "default", referenceData: "" },
      });
    }

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Error fetching settings:", error);
    return NextResponse.json(
      { error: "Failed to fetch settings" },
      { status: 500 }
    );
  }
}

// PUT - Update user settings
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { referenceData } = body;

    if (typeof referenceData !== "string") {
      return NextResponse.json(
        { error: "referenceData must be a string" },
        { status: 400 }
      );
    }

    const settings = await prisma.userSettings.upsert({
      where: { id: "default" },
      update: { referenceData },
      create: { id: "default", referenceData },
    });

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Error updating settings:", error);
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 }
    );
  }
}
