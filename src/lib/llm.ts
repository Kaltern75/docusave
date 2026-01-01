const LLM_API_URL = process.env.LLM_API_URL || "http://192.168.50.22:8080";

interface ExtractedField {
  label: string;
  value: string;
}

interface DocumentAnalysis {
  documentType: string;
  businessName: string | null;
  date: string | null;
  amount: number | null;
  currency: string | null;
  referenceNumber: string | null;
  summary: string | null;
  extractedFields: ExtractedField[];
  confidence: number; // 0-100 confidence score
}

export async function analyzeDocument(extractedText: string, referenceData?: string): Promise<DocumentAnalysis> {
  // Build reference data section if available
  let referenceSection = "";
  if (referenceData && referenceData.trim()) {
    const values = referenceData.split("\n").filter(line => line.trim());
    if (values.length > 0) {
      referenceSection = `

KNOWN CORRECT VALUES (use these to correct fuzzy/unclear OCR text when they closely match):
${values.map(v => `- ${v.trim()}`).join("\n")}

When extracting text, if you see something that closely resembles one of these known values (e.g., a misspelled address or phone number), use the known correct value instead.`;
    }
  }

  const prompt = `You are a document analysis assistant. Analyze the following text extracted from a scanned document.

Document text:
---
${extractedText}
---
${referenceSection}
First, determine what type of document this is. Then extract ALL relevant searchable information.

Respond with ONLY a valid JSON object (no markdown, no explanation):
{
  "documentType": "bill|receipt|letter|statement|invoice|medical|government|insurance|contract|other",
  "businessName": "name of the business/organization/sender or null",
  "date": "main document date in YYYY-MM-DD format or null",
  "amount": number or null (main monetary amount if applicable),
  "currency": "GBP|USD|EUR|etc or null",
  "referenceNumber": "primary reference/account number or null",
  "summary": "brief 1-sentence summary describing what this document is about",
  "extractedFields": [
    {"label": "Field Name", "value": "extracted value"}
  ],
  "confidence": 0-100 (your confidence in the accuracy of this analysis)
}

CONFIDENCE SCORING GUIDE:
- 90-100: Clear, high-quality text with unambiguous document type and extracted fields
- 70-89: Mostly readable with some uncertainty in specific fields
- 50-69: Poor quality text, guessing at several fields
- 0-49: Very poor OCR quality, mostly guessing

IMPORTANT: The extractedFields array should contain ALL useful searchable information found in the document, including:
- Any reference numbers, account numbers, policy numbers
- Names of people mentioned
- Addresses
- Dates and deadlines
- Phone numbers and email addresses
- Any amounts or figures
- Status information`;

  try {
    const response = await fetch(`${LLM_API_URL}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.1,
        max_tokens: 1500,
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "{}";

    // Try to parse the JSON response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in LLM response");
    }

    const parsed = JSON.parse(jsonMatch[0]);

    // Validate extractedFields is an array
    let extractedFields: ExtractedField[] = [];
    if (Array.isArray(parsed.extractedFields)) {
      extractedFields = parsed.extractedFields.filter(
        (f: unknown): f is ExtractedField =>
          typeof f === "object" &&
          f !== null &&
          typeof (f as ExtractedField).label === "string" &&
          typeof (f as ExtractedField).value === "string"
      );
    }

    return {
      documentType: parsed.documentType || "other",
      businessName: parsed.businessName || null,
      date: parsed.date || null,
      amount: typeof parsed.amount === "number" ? parsed.amount : null,
      currency: parsed.currency || null,
      referenceNumber: parsed.referenceNumber || null,
      summary: parsed.summary || null,
      extractedFields,
      confidence: typeof parsed.confidence === "number" ? Math.min(100, Math.max(0, parsed.confidence)) : 50,
    };
  } catch (error) {
    console.error("Error analyzing document:", error);
    return {
      documentType: "other",
      businessName: null,
      date: null,
      amount: null,
      currency: null,
      referenceNumber: null,
      summary: null,
      extractedFields: [],
      confidence: 0, // Failed analysis = 0 confidence
    };
  }
}

// Check if the LLM server is available
export async function checkLLMHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${LLM_API_URL}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

// Document summary for search
export interface DocumentSummary {
  id: string;
  documentType: string;
  businessName: string | null;
  date: string | null;
  summary: string | null;
  extractedFields: string | null;
}

// Search result with relevance
export interface SearchResult {
  id: string;
  relevance: "high" | "medium" | "low";
  reason: string;
}

// Semantic search using LLM
export async function semanticSearch(
  query: string,
  documents: DocumentSummary[]
): Promise<SearchResult[]> {
  if (documents.length === 0) {
    return [];
  }

  // Format documents for the prompt
  const documentList = documents.map((doc, index) => {
    let fields = "";
    if (doc.extractedFields) {
      try {
        const parsed = JSON.parse(doc.extractedFields);
        fields = parsed.map((f: { label: string; value: string }) => `${f.label}: ${f.value}`).join(", ");
      } catch {
        fields = "";
      }
    }
    return `[${doc.id}] Type: ${doc.documentType}, Business: ${doc.businessName || "Unknown"}, Date: ${doc.date || "Unknown"}, Summary: ${doc.summary || "No summary"}${fields ? `, Details: ${fields}` : ""}`;
  }).join("\n");

  const prompt = `You are a document search assistant. The user is searching their personal document archive.

User's search query: "${query}"

Available documents:
${documentList}

Find ALL documents that match the user's search query. Consider:
- Document type matches (bills, receipts, letters, etc.)
- Business/sender name matches
- Date ranges mentioned
- Content/subject matter relevance
- Any extracted details that match

Respond with ONLY a valid JSON array of matching documents (no markdown, no explanation):
[
  {"id": "document_id", "relevance": "high|medium|low", "reason": "brief explanation of why this matches"}
]

Rules:
- Return "high" relevance for exact or very close matches
- Return "medium" for partial or related matches
- Return "low" for loosely related documents
- If no documents match at all, return an empty array: []
- Sort by relevance (high first, then medium, then low)
- Include the reason so the user understands why each document matched`;

  try {
    const response = await fetch(`${LLM_API_URL}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.1,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "[]";

    // Try to parse the JSON response
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return [];
    }

    const parsed = JSON.parse(jsonMatch[0]);

    // Validate and return results
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (item: unknown): item is SearchResult =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as SearchResult).id === "string" &&
        ["high", "medium", "low"].includes((item as SearchResult).relevance) &&
        typeof (item as SearchResult).reason === "string"
    );
  } catch (error) {
    console.error("Error in semantic search:", error);
    return [];
  }
}
