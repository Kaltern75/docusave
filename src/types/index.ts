export interface Document {
  id: string;
  fileName: string;
  filePath: string;
  mimeType: string;
  fileSize: number;
  documentType: string;
  businessName: string | null;
  date: Date | null;
  amount: number | null;
  currency: string | null;
  referenceNumber: string | null;
  summary: string | null;
  confidence: number;
  extractedText: string;
  aiResponse: string | null;
  extractedFields: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentType {
  id: string;
  name: string;
  color: string | null;
  isDefault: boolean;
  createdAt: Date;
}

export interface DocumentFilters {
  type?: string;
  businessName?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export interface UploadResponse {
  success: boolean;
  document?: Document;
  error?: string;
}

export interface StorageStats {
  totalFiles: number;
  totalSize: number;
}
