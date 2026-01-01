"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Loader2, FileText, Building2, Calendar, Sparkles } from "lucide-react";

interface SearchResultDocument {
  id: string;
  fileName: string;
  documentType: string;
  businessName: string | null;
  date: string | null;
  summary: string | null;
}

interface SearchResult {
  id: string;
  relevance: "high" | "medium" | "low";
  reason: string;
  document: SearchResultDocument;
}

interface SearchResponse {
  query: string;
  results: SearchResult[];
  totalSearched: number;
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsSearching(true);
    setError(null);

    try {
      const response = await fetch("/api/documents/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Search failed");
        setResults(null);
      } else {
        setResults(data);
      }
    } catch (err) {
      setError("Failed to perform search. Please try again.");
      setResults(null);
    } finally {
      setIsSearching(false);
    }
  };

  const getRelevanceBadge = (relevance: string) => {
    switch (relevance) {
      case "high":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
      case "medium":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400";
      case "low":
        return "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400";
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-purple-500" />
          AI Document Search
        </h1>
        <p className="text-gray-500 dark:text-gray-400">
          Describe what you're looking for in natural language
        </p>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSearch} className="space-y-4">
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., 'Find my electricity bills from last year' or 'that letter about postal voting'"
            className="w-full px-4 py-4 pl-12 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-lg"
            disabled={isSearching}
          />
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
        </div>
        <button
          type="submit"
          disabled={isSearching || !query.trim()}
          className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-xl hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-lg"
        >
          {isSearching ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Searching with AI...
            </>
          ) : (
            <>
              <Search className="h-5 w-5" />
              Search Documents
            </>
          )}
        </button>
      </form>

      {/* Example Queries */}
      {!results && !error && (
        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-6">
          <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
            Try searching for:
          </h3>
          <div className="flex flex-wrap gap-2">
            {[
              "bills from the council",
              "medical documents",
              "letters about voting",
              "anything with a deadline",
              "documents from 2024",
            ].map((example) => (
              <button
                key={example}
                onClick={() => setQuery(example)}
                className="px-3 py-1.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-full text-sm text-gray-600 dark:text-gray-300 hover:border-purple-500 hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4">
          <p className="text-red-800 dark:text-red-200">{error}</p>
        </div>
      )}

      {/* Results */}
      {results && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-gray-600 dark:text-gray-400">
              Found <span className="font-medium text-gray-900 dark:text-white">{results.results.length}</span> matching documents
              {results.totalSearched > 0 && (
                <span className="text-gray-400"> (searched {results.totalSearched})</span>
              )}
            </p>
          </div>

          {results.results.length === 0 ? (
            <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-8 text-center">
              <FileText className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-gray-400">
                No documents matched your search. Try different keywords or a broader query.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {results.results.map((result) => (
                <Link
                  key={result.id}
                  href={`/documents/${result.id}`}
                  className="block bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 hover:border-purple-500 dark:hover:border-purple-500 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getRelevanceBadge(result.relevance)}`}>
                          {result.relevance} match
                        </span>
                        <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-400 rounded-full text-xs font-medium capitalize">
                          {result.document.documentType}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400 mb-2">
                        {result.document.businessName && (
                          <span className="flex items-center gap-1">
                            <Building2 className="h-4 w-4" />
                            {result.document.businessName}
                          </span>
                        )}
                        {result.document.date && (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            {new Date(result.document.date).toLocaleDateString()}
                          </span>
                        )}
                      </div>

                      {result.document.summary && (
                        <p className="text-sm text-gray-600 dark:text-gray-300 mb-2">
                          {result.document.summary}
                        </p>
                      )}

                      <p className="text-sm text-purple-600 dark:text-purple-400 italic">
                        "{result.reason}"
                      </p>
                    </div>
                    <FileText className="h-10 w-10 text-gray-300 dark:text-gray-600 flex-shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
