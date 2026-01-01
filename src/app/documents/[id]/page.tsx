"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Trash2,
  FileText,
  Calendar,
  Building2,
  DollarSign,
  Hash,
  Edit2,
  X,
  Loader2,
  Printer,
  Tag,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";
import type { Document } from "@/types";

interface DocumentResponse {
  document: Document;
}

export default function DocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [document, setDocument] = useState<Document | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    documentType: "",
    businessName: "",
    date: "",
    amount: "",
    currency: "",
    referenceNumber: "",
    summary: "",
  });

  useEffect(() => {
    fetchDocument();
  }, [resolvedParams.id]);

  // Auto-refresh while processing
  useEffect(() => {
    if (document?.status === "processing") {
      const interval = setInterval(() => {
        fetchDocument();
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [document?.status]);

  const fetchDocument = async () => {
    try {
      const response = await fetch(`/api/documents/${resolvedParams.id}`);
      if (!response.ok) {
        router.push("/documents");
        return;
      }
      const data: DocumentResponse = await response.json();
      setDocument(data.document);
      setEditForm({
        documentType: data.document.documentType || "",
        businessName: data.document.businessName || "",
        date: data.document.date ? new Date(data.document.date).toISOString().split("T")[0] : "",
        amount: data.document.amount?.toString() || "",
        currency: data.document.currency || "",
        referenceNumber: data.document.referenceNumber || "",
        summary: data.document.summary || "",
      });
    } catch (error) {
      console.error("Error fetching document:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const response = await fetch(`/api/documents/${resolvedParams.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editForm,
          amount: editForm.amount ? parseFloat(editForm.amount) : null,
          date: editForm.date || null,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setDocument(data.document);
        setEditing(false);
      }
    } catch (error) {
      console.error("Error saving document:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this document?")) return;

    setDeleting(true);
    try {
      const response = await fetch(`/api/documents/${resolvedParams.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        router.push("/documents");
      }
    } catch (error) {
      console.error("Error deleting document:", error);
    } finally {
      setDeleting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const getExtractedFields = (): { label: string; value: string }[] => {
    if (!document?.extractedFields) return [];
    try {
      return JSON.parse(document.extractedFields);
    } catch {
      return [];
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!document) {
    return (
      <div className="text-center py-12">
        <FileText className="h-12 w-12 mx-auto text-gray-400 mb-4" />
        <p className="text-gray-500 dark:text-gray-400">Document not found</p>
      </div>
    );
  }

  const imageUrl = `/api/files/${document.fileName}`;
  const extractedFields = getExtractedFields();

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          href="/documents"
          className="inline-flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
        >
          <ArrowLeft className="h-5 w-5" />
          <span>Back</span>
        </Link>

        <div className="flex items-center gap-2">
          {editing ? (
            <>
              <button
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>Save</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-gray-700 rounded-lg print:hidden"
              >
                <Printer className="h-4 w-4" />
              </button>
              <button
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-gray-700 rounded-lg print:hidden"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-600 hover:text-red-700 border border-red-200 dark:border-red-800 rounded-lg print:hidden"
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Content - Compact Layout */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex gap-4">
          {/* Thumbnail */}
          <button
            onClick={() => setImageModalOpen(true)}
            className="relative flex-shrink-0 w-32 h-40 bg-gray-100 dark:bg-gray-700 rounded-lg overflow-hidden group cursor-pointer border-2 border-transparent hover:border-blue-500 transition-colors"
          >
            {document.mimeType.startsWith("image/") ? (
              <Image
                src={imageUrl}
                alt={document.fileName}
                fill
                className="object-cover"
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <FileText className="h-12 w-12 text-gray-400" />
              </div>
            )}
            {/* Processing Overlay */}
            {document.status === "processing" ? (
              <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center">
                <Loader2 className="h-6 w-6 text-white animate-spin" />
                <span className="text-white text-xs mt-1">Processing</span>
              </div>
            ) : (
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center transition-colors">
                <ZoomIn className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            )}
          </button>

          {/* Quick Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-400 rounded-full text-xs font-medium capitalize">
                {document.documentType}
              </span>
              {document.status === "processing" && (
                <span className="px-2 py-0.5 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-400 rounded-full text-xs font-medium flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Processing
                </span>
              )}
              {document.confidence !== undefined && document.confidence < 90 && (
                <span className="px-2 py-0.5 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 rounded-full text-xs font-medium flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  {document.confidence}% confident - needs review
                </span>
              )}
              {document.confidence !== undefined && document.confidence >= 90 && (
                <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full text-xs font-medium">
                  {document.confidence}% confident
                </span>
              )}
            </div>

            {editing ? (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-gray-500">Type</label>
                  <select
                    value={editForm.documentType}
                    onChange={(e) => setEditForm({ ...editForm, documentType: e.target.value })}
                    className="w-full px-2 py-1 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded"
                  >
                    <option value="bill">Bill</option>
                    <option value="receipt">Receipt</option>
                    <option value="letter">Letter</option>
                    <option value="statement">Statement</option>
                    <option value="invoice">Invoice</option>
                    <option value="contract">Contract</option>
                    <option value="tax_document">Tax Document</option>
                    <option value="insurance">Insurance</option>
                    <option value="medical">Medical</option>
                    <option value="legal">Legal</option>
                    <option value="government">Government</option>
                    <option value="warranty">Warranty</option>
                    <option value="manual">Manual</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500">Business</label>
                  <input
                    type="text"
                    value={editForm.businessName}
                    onChange={(e) => setEditForm({ ...editForm, businessName: e.target.value })}
                    className="w-full px-2 py-1 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Date</label>
                  <input
                    type="date"
                    value={editForm.date}
                    onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                    className="w-full px-2 py-1 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Amount</label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      step="0.01"
                      value={editForm.amount}
                      onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                      className="flex-1 px-2 py-1 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded"
                      placeholder="0.00"
                    />
                    <input
                      type="text"
                      value={editForm.currency}
                      onChange={(e) => setEditForm({ ...editForm, currency: e.target.value.toUpperCase() })}
                      className="w-14 px-2 py-1 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded"
                      placeholder="GBP"
                    />
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-gray-500">Reference</label>
                  <input
                    type="text"
                    value={editForm.referenceNumber}
                    onChange={(e) => setEditForm({ ...editForm, referenceNumber: e.target.value })}
                    className="w-full px-2 py-1 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-gray-500">Summary</label>
                  <textarea
                    value={editForm.summary}
                    onChange={(e) => setEditForm({ ...editForm, summary: e.target.value })}
                    rows={2}
                    className="w-full px-2 py-1 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm mb-3">
                  <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
                    <Building2 className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate">{document.businessName || "—"}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
                    <Calendar className="h-4 w-4 flex-shrink-0" />
                    <span>{document.date ? new Date(document.date).toLocaleDateString() : "—"}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
                    <DollarSign className="h-4 w-4 flex-shrink-0" />
                    <span>
                      {document.amount !== null
                        ? new Intl.NumberFormat("en-US", {
                            style: "currency",
                            currency: document.currency || "GBP",
                          }).format(document.amount)
                        : "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
                    <Hash className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate">{document.referenceNumber || "—"}</span>
                  </div>
                </div>

                {document.summary && (
                  <p className="text-sm text-gray-700 dark:text-gray-300 line-clamp-2">
                    {document.summary}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Extracted Fields - Compact Grid */}
      {extractedFields.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
          <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            <Tag className="h-4 w-4" />
            Extracted Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
            {extractedFields.map((field, index) => (
              <div
                key={index}
                className="bg-gray-50 dark:bg-gray-700 rounded px-2.5 py-2"
              >
                <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide block">
                  {field.label}
                </span>
                <p className="text-sm text-gray-900 dark:text-white break-words">
                  {field.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Extracted Text - Collapsible */}
      <details className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <summary className="px-4 py-3 cursor-pointer text-sm font-medium text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-lg">
          Extracted Text
        </summary>
        <div className="px-4 pb-4">
          <pre className="text-xs text-gray-600 dark:text-gray-400 whitespace-pre-wrap font-mono bg-gray-50 dark:bg-gray-700 p-3 rounded-lg max-h-48 overflow-y-auto">
            {document.extractedText || "No text extracted"}
          </pre>
        </div>
      </details>

      {/* Image Modal */}
      {imageModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setImageModalOpen(false)}
        >
          <button
            onClick={() => setImageModalOpen(false)}
            className="absolute top-4 right-4 p-2 text-white hover:text-gray-300 transition-colors"
          >
            <X className="h-8 w-8" />
          </button>
          <div
            className="relative max-w-4xl max-h-[90vh] w-full h-full"
            onClick={(e) => e.stopPropagation()}
          >
            {document.mimeType.startsWith("image/") ? (
              <Image
                src={imageUrl}
                alt={document.fileName}
                fill
                className="object-contain"
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <FileText className="h-32 w-32 text-gray-400" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
