import { PrismaClient } from "../generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Create Prisma adapter with URL config (Prisma 7 API)
const adapter = new PrismaLibSql({
  url: process.env.DATABASE_URL || "file:./docusave.db",
});

// Initialize Prisma with libSQL adapter (required for Prisma 7 with SQLite)
export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// Seed default document types if they don't exist
export async function seedDefaultDocumentTypes() {
  const defaultTypes = [
    { name: "Bill", color: "#ef4444", isDefault: true },
    { name: "Receipt", color: "#22c55e", isDefault: true },
    { name: "Letter", color: "#3b82f6", isDefault: true },
    { name: "Statement", color: "#a855f7", isDefault: true },
    { name: "Invoice", color: "#f97316", isDefault: true },
    { name: "Other", color: "#6b7280", isDefault: true },
  ];

  for (const type of defaultTypes) {
    await prisma.documentType.upsert({
      where: { name: type.name },
      update: {},
      create: type,
    });
  }
}
