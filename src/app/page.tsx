import Link from "next/link";
import { FileText, Upload, FolderOpen } from "lucide-react";
import { prisma, seedDefaultDocumentTypes } from "@/lib/db";
import { DocumentCard } from "@/components/DocumentCard";

async function getDashboardData() {
  await seedDefaultDocumentTypes();

  const [totalDocuments, recentDocuments, typeStats] = await Promise.all([
    prisma.document.count(),
    prisma.document.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.document.groupBy({
      by: ["documentType"],
      _count: { documentType: true },
    }),
  ]);

  return { totalDocuments, recentDocuments, typeStats };
}

export default async function Dashboard() {
  const { totalDocuments, recentDocuments, typeStats } = await getDashboardData();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Dashboard
          </h1>
          <p className="text-gray-500 dark:text-gray-400">
            Overview of your scanned documents
          </p>
        </div>
        <Link
          href="/upload"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Upload className="h-5 w-5" />
          <span>Upload Document</span>
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-lg">
              <FileText className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Documents</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalDocuments}</p>
            </div>
          </div>
        </div>

        {typeStats.slice(0, 3).map((stat) => (
          <div
            key={stat.documentType}
            className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6"
          >
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gray-100 dark:bg-gray-700 rounded-lg">
                <FolderOpen className="h-6 w-6 text-gray-600 dark:text-gray-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 capitalize">
                  {stat.documentType}
                </p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {stat._count.documentType}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Documents */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Recent Documents
          </h2>
          <Link
            href="/documents"
            className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            View all
          </Link>
        </div>

        {recentDocuments.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
            <FileText className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-500 dark:text-gray-400 mb-4">
              No documents yet. Upload your first document to get started.
            </p>
            <Link
              href="/upload"
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Upload className="h-5 w-5" />
              <span>Upload Document</span>
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {recentDocuments.map((doc) => (
              <DocumentCard key={doc.id} document={doc} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
