"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Loader2, Tag, Save, FileText, Download, HardDrive, Cloud, Check, X } from "lucide-react";

interface DocumentType {
  id: string;
  name: string;
  color: string | null;
  isDefault: boolean;
}

export default function SettingsPage() {
  const [types, setTypes] = useState<DocumentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTypeName, setNewTypeName] = useState("");
  const [newTypeColor, setNewTypeColor] = useState("#6b7280");
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Reference data state
  const [referenceData, setReferenceData] = useState("");
  const [referenceLoading, setReferenceLoading] = useState(true);
  const [referenceSaving, setReferenceSaving] = useState(false);
  const [referenceSaved, setReferenceSaved] = useState(false);

  // Backup state
  const [backupDownloading, setBackupDownloading] = useState(false);

  // Cloud backup state
  const [rcloneRemote, setRcloneRemote] = useState("");
  const [rcloneLoading, setRcloneLoading] = useState(true);
  const [rcloneSaving, setRcloneSaving] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [lastCloudBackup, setLastCloudBackup] = useState<string | null>(null);
  const [cloudSyncResult, setCloudSyncResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    fetchTypes();
    fetchReferenceData();
    fetchCloudBackupSettings();
  }, []);

  const fetchTypes = async () => {
    try {
      const response = await fetch("/api/document-types");
      const data = await response.json();
      setTypes(data.types);
    } catch (error) {
      console.error("Error fetching types:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchReferenceData = async () => {
    try {
      const response = await fetch("/api/settings");
      const data = await response.json();
      setReferenceData(data.settings?.referenceData || "");
    } catch (error) {
      console.error("Error fetching reference data:", error);
    } finally {
      setReferenceLoading(false);
    }
  };

  const handleSaveReferenceData = async () => {
    setReferenceSaving(true);
    setReferenceSaved(false);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referenceData }),
      });
      if (response.ok) {
        setReferenceSaved(true);
        setTimeout(() => setReferenceSaved(false), 2000);
      }
    } catch (error) {
      console.error("Error saving reference data:", error);
    } finally {
      setReferenceSaving(false);
    }
  };

  const handleDownloadBackup = async () => {
    setBackupDownloading(true);
    try {
      const response = await fetch("/api/backup");
      if (!response.ok) {
        throw new Error("Backup failed");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = response.headers.get("Content-Disposition")?.split("filename=")[1]?.replace(/"/g, "") || "docusave-backup.zip";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Backup error:", error);
      alert("Failed to download backup");
    } finally {
      setBackupDownloading(false);
    }
  };

  const fetchCloudBackupSettings = async () => {
    try {
      const response = await fetch("/api/backup/cloud");
      const data = await response.json();
      setRcloneRemote(data.rcloneRemote || "");
      setLastCloudBackup(data.lastCloudBackup || null);
    } catch (error) {
      console.error("Error fetching cloud backup settings:", error);
    } finally {
      setRcloneLoading(false);
    }
  };

  const handleSaveRcloneRemote = async () => {
    setRcloneSaving(true);
    try {
      const response = await fetch("/api/backup/cloud", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rcloneRemote }),
      });
      if (!response.ok) {
        throw new Error("Failed to save");
      }
    } catch (error) {
      console.error("Error saving rclone remote:", error);
      alert("Failed to save rclone remote");
    } finally {
      setRcloneSaving(false);
    }
  };

  const handleCloudSync = async () => {
    setCloudSyncing(true);
    setCloudSyncResult(null);
    try {
      const response = await fetch("/api/backup/cloud", {
        method: "POST",
      });
      const data = await response.json();
      if (response.ok) {
        setCloudSyncResult({ success: true, message: "Cloud backup completed successfully" });
        setLastCloudBackup(data.lastCloudBackup);
      } else {
        setCloudSyncResult({ success: false, message: data.error || "Cloud backup failed" });
      }
    } catch (error) {
      console.error("Cloud sync error:", error);
      setCloudSyncResult({ success: false, message: "Cloud backup failed" });
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleAddType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTypeName.trim()) return;

    setAdding(true);
    try {
      const response = await fetch("/api/document-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newTypeName.trim(),
          color: newTypeColor,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setTypes([...types, data.type]);
        setNewTypeName("");
        setNewTypeColor("#6b7280");
      } else {
        const error = await response.json();
        alert(error.error || "Failed to add type");
      }
    } catch (error) {
      console.error("Error adding type:", error);
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteType = async (id: string) => {
    if (!confirm("Are you sure you want to delete this document type?")) return;

    setDeletingId(id);
    try {
      const response = await fetch(`/api/document-types?id=${id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        setTypes(types.filter((t) => t.id !== id));
      } else {
        const error = await response.json();
        alert(error.error || "Failed to delete type");
      }
    } catch (error) {
      console.error("Error deleting type:", error);
    } finally {
      setDeletingId(null);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
        <p className="text-gray-500 dark:text-gray-400">
          Manage document types and view storage usage
        </p>
      </div>

      {/* Document Types */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-2 mb-6">
          <Tag className="h-5 w-5 text-gray-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Document Types</h2>
        </div>

        {/* Add New Type */}
        <form onSubmit={handleAddType} className="flex gap-2 mb-6">
          <input
            type="text"
            value={newTypeName}
            onChange={(e) => setNewTypeName(e.target.value)}
            placeholder="New type name..."
            className="flex-1 px-4 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="color"
            value={newTypeColor}
            onChange={(e) => setNewTypeColor(e.target.value)}
            className="w-12 h-10 rounded-lg cursor-pointer border border-gray-200 dark:border-gray-600"
          />
          <button
            type="submit"
            disabled={adding || !newTypeName.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>Add</span>
          </button>
        </form>

        {/* Types List */}
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
          </div>
        ) : (
          <div className="space-y-2">
            {types.map((type) => (
              <div
                key={type.id}
                className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: type.color || "#6b7280" }}
                  />
                  <span className="text-gray-900 dark:text-white">{type.name}</span>
                  {type.isDefault && (
                    <span className="text-xs px-2 py-0.5 bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300 rounded">
                      Default
                    </span>
                  )}
                </div>
                {!type.isDefault && (
                  <button
                    onClick={() => handleDeleteType(type.id)}
                    disabled={deletingId === type.id}
                    className="p-2 text-gray-400 hover:text-red-600 disabled:opacity-50"
                  >
                    {deletingId === type.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reference Data */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-2 mb-4">
          <FileText className="h-5 w-5 text-gray-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Reference Data</h2>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Enter known correct values (one per line) such as your address, phone number, or other details.
          The AI will use these to correct fuzzy OCR results when they closely match.
        </p>
        {referenceLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
          </div>
        ) : (
          <div className="space-y-4">
            <textarea
              value={referenceData}
              onChange={(e) => setReferenceData(e.target.value)}
              placeholder="123 Example Street, London SW1A 1AA&#10;+44 7700 900000&#10;john.smith@example.com"
              rows={6}
              className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-400">
                {referenceData.split("\n").filter(line => line.trim()).length} value(s) configured
              </span>
              <button
                onClick={handleSaveReferenceData}
                disabled={referenceSaving}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {referenceSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : referenceSaved ? (
                  <span className="text-green-200">Saved!</span>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Save</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Backup & Export */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-2 mb-4">
          <HardDrive className="h-5 w-5 text-gray-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Backup & Export</h2>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Download a complete backup of your documents including all files, metadata, and settings.
        </p>
        <button
          onClick={handleDownloadBackup}
          disabled={backupDownloading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
        >
          {backupDownloading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Creating backup...</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              <span>Download Backup</span>
            </>
          )}
        </button>
      </div>

      {/* Cloud Backup */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Cloud className="h-5 w-5 text-gray-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Cloud Backup</h2>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Sync your documents to cloud storage using rclone. Configure an encrypted remote for secure offsite backup.
        </p>
        {rcloneLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={rcloneRemote}
                onChange={(e) => setRcloneRemote(e.target.value)}
                placeholder="gdrive:docusave-backup"
                className="flex-1 px-4 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
              />
              <button
                onClick={handleSaveRcloneRemote}
                disabled={rcloneSaving}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {rcloneSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Save</span>
              </button>
            </div>
            <p className="text-xs text-gray-400">
              Enter your rclone remote path (e.g., gdrive:docusave-backup or crypt:docusave)
            </p>
            <div className="flex items-center justify-between pt-2 border-t border-gray-200 dark:border-gray-700">
              <div className="text-sm text-gray-500 dark:text-gray-400">
                {lastCloudBackup ? (
                  <>Last backup: {new Date(lastCloudBackup).toLocaleString()}</>
                ) : (
                  <>No cloud backup yet</>
                )}
              </div>
              <button
                onClick={handleCloudSync}
                disabled={cloudSyncing || !rcloneRemote.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
              >
                {cloudSyncing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Syncing...</span>
                  </>
                ) : (
                  <>
                    <Cloud className="h-4 w-4" />
                    <span>Sync Now</span>
                  </>
                )}
              </button>
            </div>
            {cloudSyncResult && (
              <div className={`flex items-center gap-2 p-3 rounded-lg ${
                cloudSyncResult.success
                  ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300"
                  : "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300"
              }`}>
                {cloudSyncResult.success ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <X className="h-4 w-4" />
                )}
                <span className="text-sm">{cloudSyncResult.message}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* About */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">About Docusave</h2>
        <div className="text-sm text-gray-600 dark:text-gray-400 space-y-2">
          <p>Version 1.0.0</p>
          <p>AI-powered document scanning and management system</p>
          <p className="text-xs text-gray-400 mt-4">
            Using Gemma-3 vision for OCR and Mistral Small for document classification
          </p>
        </div>
      </div>
    </div>
  );
}
