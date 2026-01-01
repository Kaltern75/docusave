"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UploadZone } from "@/components/UploadZone";
import { CheckCircle, AlertCircle, Scan, Loader2, RefreshCw, FileText, ExternalLink, AlertTriangle } from "lucide-react";

interface ScannedDocument {
  id: string;
  documentType: string;
  businessName: string | null;
  summary: string | null;
  status: string;
  confidence: number;
}

interface UploadResult {
  success: boolean;
  document?: ScannedDocument;
  documents?: ScannedDocument[];
  error?: string;
  warning?: string;
}

interface Scanner {
  name: string;
  device: string;
}

export default function UploadPage() {
  const router = useRouter();
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);

  // Scanner state
  const [scanners, setScanners] = useState<Scanner[]>([]);
  const [selectedScanner, setSelectedScanner] = useState<string>("");
  const [loadingScanners, setLoadingScanners] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanSource, setScanSource] = useState<"Flatbed" | "ADF">("Flatbed");
  const [pageCount, setPageCount] = useState<number>(1);

  // Load cached scanners on mount, only fetch if none cached
  useEffect(() => {
    const cached = localStorage.getItem("docusave_scanners");
    const cachedSelected = localStorage.getItem("docusave_selected_scanner");

    if (cached) {
      try {
        const parsedScanners = JSON.parse(cached);
        setScanners(parsedScanners);
        if (cachedSelected) {
          setSelectedScanner(cachedSelected);
        } else if (parsedScanners.length > 0) {
          setSelectedScanner(parsedScanners[0].device);
        }
      } catch {
        fetchScanners();
      }
    } else {
      fetchScanners();
    }
  }, []);

  // Save selected scanner to localStorage when it changes
  useEffect(() => {
    if (selectedScanner) {
      localStorage.setItem("docusave_selected_scanner", selectedScanner);
    }
  }, [selectedScanner]);

  const fetchScanners = async () => {
    setLoadingScanners(true);
    try {
      const response = await fetch("/api/scan");
      const data = await response.json();
      const newScanners = data.scanners || [];
      setScanners(newScanners);
      localStorage.setItem("docusave_scanners", JSON.stringify(newScanners));

      if (newScanners.length > 0 && !selectedScanner) {
        setSelectedScanner(newScanners[0].device);
      }
    } catch (error) {
      console.error("Error fetching scanners:", error);
    } finally {
      setLoadingScanners(false);
    }
  };

  const handleScan = async () => {
    setIsScanning(true);
    setResult(null);

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device: selectedScanner || undefined,
          resolution: 300,
          source: scanSource,
          batchCount: scanSource === "ADF" ? pageCount : 1,
          process: true,
        }),
      });

      const data = await response.json();

      if (data.success && data.documents && data.documents.length > 0) {
        // For bulk scans (multiple documents), show all documents
        if (data.documents.length > 1) {
          setResult({
            success: true,
            documents: data.documents,
          });
          // For bulk scans, redirect to documents list after a delay
          setTimeout(() => {
            router.push("/documents");
          }, 3000);
        } else {
          // Single document - redirect to detail page
          const doc = data.documents[0];
          setResult({
            success: true,
            document: doc,
          });
          setTimeout(() => {
            router.push(`/documents/${doc.id}`);
          }, 2000);
        }
      } else {
        setResult({
          success: false,
          error: data.error || "Scan failed",
        });
      }
    } catch (error) {
      setResult({
        success: false,
        error: "Failed to scan document. Please try again.",
      });
    } finally {
      setIsScanning(false);
    }
  };

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      setResult(data);

      if (data.success && data.document) {
        setTimeout(() => {
          router.push(`/documents/${data.document.id}`);
        }, 2000);
      }
    } catch (error) {
      setResult({
        success: false,
        error: "Failed to upload document. Please try again.",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Add Document
        </h1>
        <p className="text-gray-500 dark:text-gray-400">
          Scan or upload a document to automatically extract and classify its content
        </p>
      </div>

      {/* Scanner Section */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Scan className="h-5 w-5" />
            Scan from Scanner
          </h2>
          <button
            onClick={fetchScanners}
            disabled={loadingScanners}
            className="p-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            title="Refresh scanners"
          >
            <RefreshCw className={`h-4 w-4 ${loadingScanners ? "animate-spin" : ""}`} />
          </button>
        </div>

        {loadingScanners ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            <span className="ml-2 text-gray-500">Detecting scanners...</span>
          </div>
        ) : scanners.length > 0 ? (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Select Scanner
              </label>
              <select
                value={selectedScanner}
                onChange={(e) => setSelectedScanner(e.target.value)}
                className="w-full px-4 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {scanners.map((scanner) => (
                  <option key={scanner.device} value={scanner.device}>
                    {scanner.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Scan Source Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Scan Mode
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setScanSource("Flatbed")}
                  className={`p-3 rounded-lg border-2 transition-colors text-left ${
                    scanSource === "Flatbed"
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                      : "border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500"
                  }`}
                >
                  <span className={`font-medium block ${scanSource === "Flatbed" ? "text-blue-700 dark:text-blue-300" : "text-gray-700 dark:text-gray-300"}`}>
                    Single Page
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    Flatbed - one document
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setScanSource("ADF")}
                  className={`p-3 rounded-lg border-2 transition-colors text-left ${
                    scanSource === "ADF"
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                      : "border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500"
                  }`}
                >
                  <span className={`font-medium block ${scanSource === "ADF" ? "text-blue-700 dark:text-blue-300" : "text-gray-700 dark:text-gray-300"}`}>
                    Bulk Scan
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    ADF - multiple documents
                  </span>
                </button>
              </div>
            </div>

            {/* Page Count for ADF */}
            {scanSource === "ADF" && (
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                <label className="block text-sm font-medium text-blue-800 dark:text-blue-200 mb-2">
                  Maximum Documents to Scan
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={pageCount}
                    onChange={(e) => setPageCount(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-24 px-3 py-2 bg-white dark:bg-gray-700 border border-blue-200 dark:border-blue-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-sm text-blue-700 dark:text-blue-300">
                    documents
                  </span>
                </div>
                <p className="mt-2 text-xs text-blue-600 dark:text-blue-400">
                  Load your documents in the ADF and start scanning. Each page becomes a separate document, automatically classified and sorted.
                </p>
              </div>
            )}

            <button
              onClick={handleScan}
              disabled={isScanning || isUploading}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {isScanning ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {scanSource === "ADF" ? `Scanning up to ${pageCount} documents...` : "Scanning..."}
                </>
              ) : (
                <>
                  <Scan className="h-5 w-5" />
                  {scanSource === "ADF" ? "Start Bulk Scan" : "Scan Document"}
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="text-center py-8">
            <Scan className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <p className="text-gray-500 dark:text-gray-400">
              No scanners detected
            </p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
              Make sure your scanner is powered on and connected to the network
            </p>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200 dark:border-gray-700"></div>
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="px-4 bg-gray-50 dark:bg-gray-900 text-gray-500">or upload a file</span>
        </div>
      </div>

      {/* Upload Zone */}
      <UploadZone onUpload={handleUpload} isUploading={isUploading} />

      {/* Result */}
      {result && (
        <div
          className={`rounded-lg p-4 ${
            result.success
              ? "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"
              : "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800"
          }`}
        >
          <div className="flex items-start gap-3">
            {result.success ? (
              <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              {result.success ? (
                <>
                  {/* Bulk scan result */}
                  {result.documents && result.documents.length > 1 ? (
                    <>
                      {(() => {
                        const needsReview = result.documents!.filter(d => d.confidence < 90);
                        const confident = result.documents!.filter(d => d.confidence >= 90);
                        return (
                          <>
                            <p className="font-medium text-green-800 dark:text-green-200">
                              {result.documents!.length} documents scanned successfully!
                            </p>

                            {/* Needs Review Section */}
                            {needsReview.length > 0 && (
                              <div className="mt-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                                <div className="flex items-center gap-2 mb-2">
                                  <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                                  <span className="font-medium text-yellow-800 dark:text-yellow-200 text-sm">
                                    {needsReview.length} document{needsReview.length > 1 ? "s" : ""} need{needsReview.length === 1 ? "s" : ""} review
                                  </span>
                                </div>
                                <p className="text-xs text-yellow-700 dark:text-yellow-300 mb-2">
                                  These documents had low confidence scores. Please verify the extracted information.
                                </p>
                                <div className="space-y-2">
                                  {needsReview.map((doc, index) => (
                                    <Link
                                      key={doc.id}
                                      href={`/documents/${doc.id}`}
                                      className="flex items-center gap-3 p-2 bg-yellow-100/50 dark:bg-yellow-900/30 rounded-lg hover:bg-yellow-100 dark:hover:bg-yellow-900/50 transition-colors"
                                    >
                                      <div className="flex-shrink-0 w-8 h-8 bg-yellow-200 dark:bg-yellow-800 rounded-full flex items-center justify-center">
                                        <AlertTriangle className="h-4 w-4 text-yellow-700 dark:text-yellow-300" />
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                                          {doc.businessName || `Document`} ({doc.confidence}% confident)
                                        </p>
                                        <p className="text-xs text-yellow-600 dark:text-yellow-400 capitalize">
                                          {doc.documentType}
                                        </p>
                                      </div>
                                      <ExternalLink className="h-4 w-4 text-yellow-600" />
                                    </Link>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* High Confidence Documents */}
                            {confident.length > 0 && (
                              <div className="mt-3 space-y-2">
                                {confident.map((doc) => (
                                  <Link
                                    key={doc.id}
                                    href={`/documents/${doc.id}`}
                                    className="flex items-center gap-3 p-2 bg-white/50 dark:bg-gray-800/50 rounded-lg hover:bg-white dark:hover:bg-gray-800 transition-colors"
                                  >
                                    <div className="flex-shrink-0 w-8 h-8 bg-green-100 dark:bg-green-900/50 rounded-full flex items-center justify-center">
                                      <FileText className="h-4 w-4 text-green-600 dark:text-green-400" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-medium text-green-800 dark:text-green-200">
                                        {doc.businessName || "Document"}
                                      </p>
                                      <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                                        {doc.status === "processing" ? (
                                          <>
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                            Processing...
                                          </>
                                        ) : (
                                          <span className="capitalize">{doc.documentType}</span>
                                        )}
                                      </p>
                                    </div>
                                    <ExternalLink className="h-4 w-4 text-green-500" />
                                  </Link>
                                ))}
                              </div>
                            )}

                            <p className="mt-3 text-sm text-green-600 dark:text-green-400">
                              Redirecting to documents list...
                            </p>
                          </>
                        );
                      })()}
                    </>
                  ) : (
                    /* Single document result */
                    <>
                      <p className="font-medium text-green-800 dark:text-green-200">
                        Document captured successfully!
                      </p>
                      {result.document && (
                        <>
                          {result.document.confidence < 90 && (
                            <div className="mt-2 p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg border border-yellow-300 dark:border-yellow-700 flex items-center gap-2">
                              <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-400 flex-shrink-0" />
                              <span className="text-sm text-yellow-700 dark:text-yellow-300">
                                Low confidence ({result.document.confidence}%) - please verify the extracted information
                              </span>
                            </div>
                          )}
                          <div className="mt-2 text-sm text-green-700 dark:text-green-300">
                            <p>
                              <span className="font-medium">Type:</span>{" "}
                              <span className="capitalize">{result.document.documentType}</span>
                            </p>
                            {result.document.businessName && (
                              <p>
                                <span className="font-medium">Business:</span>{" "}
                                {result.document.businessName}
                              </p>
                            )}
                            {result.document.summary && (
                              <p>
                                <span className="font-medium">Summary:</span>{" "}
                                {result.document.summary}
                              </p>
                            )}
                          </div>
                        </>
                      )}
                      <p className="mt-2 text-sm text-green-600 dark:text-green-400">
                        Redirecting to document details...
                      </p>
                    </>
                  )}
                  {result.warning && (
                    <p className="mt-2 text-sm text-yellow-700 dark:text-yellow-300">
                      Note: {result.warning}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-red-800 dark:text-red-200">{result.error}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          How it works
        </h2>
        <ol className="space-y-3 text-gray-600 dark:text-gray-400">
          <li className="flex items-start gap-3">
            <span className="flex-shrink-0 w-6 h-6 bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center text-sm font-medium">
              1
            </span>
            <span>Scan directly from your scanner or upload an existing file</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex-shrink-0 w-6 h-6 bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center text-sm font-medium">
              2
            </span>
            <span>Our AI extracts text using advanced OCR technology</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex-shrink-0 w-6 h-6 bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center text-sm font-medium">
              3
            </span>
            <span>The document is automatically classified and key information extracted</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex-shrink-0 w-6 h-6 bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center text-sm font-medium">
              4
            </span>
            <span>Review and edit the extracted information if needed</span>
          </li>
        </ol>
      </div>
    </div>
  );
}
