"use client";

import { useState, useEffect } from "react";
import { SearchBar } from "@/components/SearchBar";
import { DocumentCard } from "@/components/DocumentCard";
import { FileText, SortAsc, SortDesc, CheckSquare, Square, Trash2, RefreshCw, X, Loader2, Calendar } from "lucide-react";
import type { Document } from "@/types";

interface DocumentsResponse {
  documents: Document[];
  total: number;
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [documentTypes, setDocumentTypes] = useState<string[]>([]);

  // Selection state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkReprocessing, setBulkReprocessing] = useState(false);

  useEffect(() => {
    fetchDocumentTypes();
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [search, typeFilter, dateFrom, dateTo, sortOrder]);

  // Clear selection when leaving selection mode
  useEffect(() => {
    if (!selectionMode) {
      setSelectedIds(new Set());
    }
  }, [selectionMode]);

  const fetchDocumentTypes = async () => {
    try {
      const response = await fetch("/api/document-types");
      const data = await response.json();
      setDocumentTypes(data.types.map((t: { name: string }) => t.name));
    } catch (error) {
      console.error("Error fetching document types:", error);
    }
  };

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("q", search);
      if (typeFilter) params.set("type", typeFilter);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      params.set("sortOrder", sortOrder);

      const response = await fetch(`/api/documents?${params}`);
      const data: DocumentsResponse = await response.json();
      setDocuments(data.documents);
      setTotal(data.total);
    } catch (error) {
      console.error("Error fetching documents:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (id: string, selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedIds.size === documents.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(documents.map((d) => d.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Delete ${selectedIds.size} document(s)? This cannot be undone.`)) return;

    setBulkDeleting(true);
    try {
      const response = await fetch("/api/documents/batch", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });

      if (response.ok) {
        setSelectedIds(new Set());
        setSelectionMode(false);
        fetchDocuments();
      } else {
        alert("Failed to delete some documents");
      }
    } catch (error) {
      console.error("Bulk delete error:", error);
      alert("Failed to delete documents");
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleBulkReprocess = async () => {
    if (selectedIds.size === 0) return;

    setBulkReprocessing(true);
    try {
      const response = await fetch("/api/documents/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds), action: "reprocess" }),
      });

      if (response.ok) {
        setSelectedIds(new Set());
        setSelectionMode(false);
        fetchDocuments();
      } else {
        alert("Failed to reprocess some documents");
      }
    } catch (error) {
      console.error("Bulk reprocess error:", error);
      alert("Failed to reprocess documents");
    } finally {
      setBulkReprocessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Documents
        </h1>
        <p className="text-gray-500 dark:text-gray-400">
          Browse and search your scanned documents
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by name, business, or content..."
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
          >
            <option value="">All Types</option>
            {documentTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1">
            <Calendar className="h-4 w-4 text-gray-400" />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white text-sm"
              title="From date"
            />
            <span className="text-gray-400 text-sm">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white text-sm"
              title="To date"
            />
            {(dateFrom || dateTo) && (
              <button
                onClick={() => { setDateFrom(""); setDateTo(""); }}
                className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                title="Clear dates"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            onClick={() => setSortOrder(sortOrder === "desc" ? "asc" : "desc")}
            className="px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-2 text-gray-700 dark:text-gray-300"
          >
            {sortOrder === "desc" ? (
              <SortDesc className="h-5 w-5" />
            ) : (
              <SortAsc className="h-5 w-5" />
            )}
            <span className="hidden sm:inline">Date</span>
          </button>

          <button
            onClick={() => setSelectionMode(!selectionMode)}
            className={`px-4 py-2 border rounded-lg transition-colors flex items-center gap-2 ${
              selectionMode
                ? "bg-blue-600 border-blue-600 text-white"
                : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
            }`}
          >
            {selectionMode ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5" />}
            <span className="hidden sm:inline">Select</span>
          </button>
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectionMode && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={handleSelectAll}
              className="text-sm text-blue-700 dark:text-blue-300 hover:underline"
            >
              {selectedIds.size === documents.length ? "Deselect all" : "Select all"}
            </button>
            <span className="text-sm text-blue-600 dark:text-blue-400">
              {selectedIds.size} selected
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleBulkReprocess}
              disabled={selectedIds.size === 0 || bulkReprocessing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 text-gray-700 dark:text-gray-300"
            >
              {bulkReprocessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              <span>Re-process</span>
            </button>
            <button
              onClick={handleBulkDelete}
              disabled={selectedIds.size === 0 || bulkDeleting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              {bulkDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              <span>Delete</span>
            </button>
            <button
              onClick={() => setSelectionMode(false)}
              className="p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Results */}
      <div className="text-sm text-gray-500 dark:text-gray-400">
        {total} document{total !== 1 ? "s" : ""} found
      </div>

      {loading ? (
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4 animate-pulse"
            >
              <div className="flex items-start gap-4">
                <div className="flex-1">
                  <div className="h-6 w-20 bg-gray-200 dark:bg-gray-700 rounded mb-2" />
                  <div className="h-4 w-32 bg-gray-200 dark:bg-gray-700 rounded mb-2" />
                  <div className="h-4 w-full bg-gray-200 dark:bg-gray-700 rounded" />
                </div>
                <div className="w-16 h-16 bg-gray-200 dark:bg-gray-700 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      ) : documents.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
          <FileText className="h-12 w-12 mx-auto text-gray-400 mb-4" />
          <p className="text-gray-500 dark:text-gray-400">
            {search || typeFilter || dateFrom || dateTo
              ? "No documents match your search criteria"
              : "No documents yet"}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {documents.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              selectionMode={selectionMode}
              isSelected={selectedIds.has(doc.id)}
              onSelect={handleSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}
