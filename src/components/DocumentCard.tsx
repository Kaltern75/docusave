"use client";

import Link from "next/link";
import { FileText, Calendar, Building2, DollarSign, Check } from "lucide-react";
import type { Document } from "@/types";

interface DocumentCardProps {
  document: Document;
  selectionMode?: boolean;
  isSelected?: boolean;
  onSelect?: (id: string, selected: boolean) => void;
}

const typeColors: Record<string, string> = {
  bill: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  receipt: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  letter: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  statement: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  invoice: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  other: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200",
};

export function DocumentCard({ document, selectionMode, isSelected, onSelect }: DocumentCardProps) {
  const typeColor = typeColors[document.documentType.toLowerCase()] || typeColors.other;

  const formatDate = (date: Date | null) => {
    if (!date) return null;
    return new Date(date).toLocaleDateString();
  };

  const formatAmount = (amount: number | null, currency: string | null) => {
    if (amount === null) return null;
    const curr = currency || "USD";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: curr,
    }).format(amount);
  };

  const handleClick = (e: React.MouseEvent) => {
    if (selectionMode && onSelect) {
      e.preventDefault();
      onSelect(document.id, !isSelected);
    }
  };

  const content = (
    <div
      className={`bg-white dark:bg-gray-800 rounded-lg shadow-sm border p-4 hover:shadow-md transition-all cursor-pointer ${
        isSelected
          ? "border-blue-500 ring-2 ring-blue-500/20"
          : "border-gray-200 dark:border-gray-700"
      }`}
      onClick={handleClick}
    >
      <div className="flex items-start justify-between gap-4">
        {selectionMode && (
          <div className="flex-shrink-0 pt-1">
            <div
              className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                isSelected
                  ? "bg-blue-600 border-blue-600"
                  : "border-gray-300 dark:border-gray-600"
              }`}
            >
              {isSelected && <Check className="h-3 w-3 text-white" />}
            </div>
          </div>
        )}
        <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${typeColor}`}>
                {document.documentType}
              </span>
              {document.status === "processing" && (
                <span className="px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
                  Processing...
                </span>
              )}
              {document.status === "failed" && (
                <span className="px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                  Failed
                </span>
              )}
            </div>

            {document.businessName && (
              <div className="flex items-center gap-2 text-gray-900 dark:text-white font-medium mb-1">
                <Building2 className="h-4 w-4 text-gray-400" />
                <span className="truncate">{document.businessName}</span>
              </div>
            )}

            {document.summary && (
              <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2 mb-2">
                {document.summary}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
              {document.date && (
                <div className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  <span>{formatDate(document.date)}</span>
                </div>
              )}

              {document.amount !== null && (
                <div className="flex items-center gap-1">
                  <DollarSign className="h-4 w-4" />
                  <span>{formatAmount(document.amount, document.currency)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex-shrink-0">
            <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-lg flex items-center justify-center">
              <FileText className="h-8 w-8 text-gray-400" />
            </div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
          <p className="text-xs text-gray-400 truncate">{document.fileName}</p>
        </div>
      </div>
  );

  if (selectionMode) {
    return content;
  }

  return <Link href={`/documents/${document.id}`}>{content}</Link>;
}
