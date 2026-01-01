# Docusave

A self-hosted document scanning and management system with AI-powered classification, data extraction, and semantic search.

## Features

### Core Features
- **Document Scanning** - Scan documents directly from SANE-compatible scanners (flatbed or ADF)
- **File Upload** - Upload existing document images (JPEG, PNG, PDF)
- **Vision OCR** - Text extraction using Gemma-3 vision model for superior accuracy
- **AI Classification** - Documents are automatically categorized (bill, receipt, letter, invoice, etc.)
- **Smart Data Extraction** - AI extracts key fields like business name, date, amount, reference numbers
- **Semantic Search** - Natural language search powered by LLM ("find my electricity bills from last year")
- **Mobile Responsive** - Works on desktop and mobile devices

### Document Management
- **Batch Operations** - Select multiple documents for bulk delete or re-processing
- **Date Filtering** - Filter documents by date range on the documents page
- **Custom Document Types** - Create and manage your own document type categories
- **Reference Data** - Configure known names/terms to improve OCR accuracy

### Backup & Export
- **Local Backup** - Download a complete ZIP backup of all documents, files, and database
- **Cloud Backup** - Sync documents to cloud storage via rclone (Google Drive, Dropbox, S3, encrypted remotes, etc.)

## Tech Stack

- **Frontend:** Next.js 16 + TypeScript + Tailwind CSS
- **Database:** SQLite via Prisma 7 ORM
- **Vision OCR:** Gemma-3-4b multimodal model (or compatible vision LLM)
- **AI/LLM:** Mistral Small 24B for classification/search (or compatible OpenAI-style API)
- **Scanner:** SANE/sane-airscan
- **Cloud Backup:** rclone (optional)

## Prerequisites

- Node.js 18+
- A vision LLM server for OCR (e.g., llama.cpp with Gemma-3-4b or similar multimodal model)
- An LLM server for classification/search (e.g., llama.cpp, Ollama with Mistral/Llama)
- SANE-compatible scanner (optional, for direct scanning)
- rclone (optional, for cloud backup)

## Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd docusave
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up the database:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

4. Create a `.env` file:
   ```env
   DATABASE_URL="file:./docusave.db"
   LLM_API_URL="http://localhost:8080"
   VISION_LLM_API_URL="http://localhost:8081"
   SCANNER_HOST="localhost"
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | SQLite database path | `file:./docusave.db` |
| `LLM_API_URL` | LLM server URL for classification/search | `http://localhost:8080` |
| `VISION_LLM_API_URL` | Vision LLM server URL for OCR | `http://localhost:8081` |
| `SCANNER_HOST` | Host running SANE scanner daemon | `localhost` |

### LLM Servers

Docusave requires two LLM servers with OpenAI-compatible `/v1/chat/completions` endpoints:

**Vision LLM (for OCR):**
- Must support image input (multimodal)
- Recommended: Gemma-3-4b, LLaVA, or similar vision models
- Example: `llama-server -m gemma-3-4b.gguf --port 8081`

**Text LLM (for classification/search):**
- Instruction-following model for document analysis
- Recommended: Mistral Small, Llama 3, Qwen, or similar
- Example: `llama-server -m mistral-small.gguf --port 8080`

Both can run via llama.cpp, Ollama, vLLM, or any OpenAI-compatible server.

## Usage

### Uploading Documents

1. Navigate to **Upload** in the navigation
2. Either:
   - **Drag and drop** an image file onto the upload zone
   - **Click** to select a file from your computer
   - **Scan** directly from a connected scanner

### Scanning Documents

1. Go to **Upload** page
2. Select your scanner from the dropdown (cached after first detection)
3. Choose scan mode:
   - **Single Page** - Flatbed, one document at a time
   - **Bulk Scan** - ADF, process multiple documents at once
4. Click **Scan Document** or **Start Bulk Scan**
5. Documents are processed automatically in the background

### Bulk Scanning (ADF)

For processing a stack of documents:

1. Load documents into your scanner's automatic document feeder
2. Select **Bulk Scan** mode
3. Set the maximum number of documents (scanner stops when feeder is empty)
4. Click **Start Bulk Scan**
5. Each page is treated as a separate document
6. All documents are OCR'd, classified, and sorted automatically
7. After scanning, you'll see a list of all scanned documents with processing status

### Viewing Documents

1. Navigate to **Documents** to see all scanned/uploaded documents
2. Click any document to view details:
   - Thumbnail preview (click to enlarge)
   - Extracted metadata (type, business, date, amount)
   - Additional extracted fields
   - Raw OCR text (collapsible)

### Editing Documents

1. Open a document detail page
2. Click the **Edit** button
3. Modify any fields
4. Click **Save**

### Searching Documents

1. Navigate to **Search**
2. Type a natural language query, e.g.:
   - "bills from the council"
   - "medical documents"
   - "anything with a deadline"
   - "documents from 2024"
3. Results show relevance (high/medium/low) with AI-generated explanations

## Vision OCR

Documents are processed using a multimodal vision LLM (Gemma-3-4b by default) which provides several advantages over traditional OCR:

- **Context-aware extraction** - The model understands document structure, not just individual characters
- **Better handling of complex layouts** - Tables, forms, and multi-column documents
- **Improved accuracy on poor quality scans** - Handles faded receipts, skewed images, and low contrast
- **Reference data correction** - Configure known business names and terms in Settings to improve accuracy
- **No preprocessing required** - The vision model handles images directly

The extracted text is then passed to a text LLM for classification, field extraction, and semantic search indexing.

## Document Types

The AI automatically classifies documents into these categories:

- Bill
- Receipt
- Letter
- Statement
- Invoice
- Contract
- Tax Document
- Insurance
- Medical
- Legal
- Government
- Warranty
- Manual
- Other

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/documents` | List all documents (supports filtering) |
| POST | `/api/documents/upload` | Upload a document |
| GET | `/api/documents/[id]` | Get document details |
| PATCH | `/api/documents/[id]` | Update document |
| DELETE | `/api/documents/[id]` | Delete document |
| DELETE | `/api/documents/batch` | Bulk delete documents |
| POST | `/api/documents/batch` | Bulk re-process documents |
| POST | `/api/documents/search` | Semantic search |
| GET | `/api/scan` | List available scanners |
| POST | `/api/scan` | Scan a document |
| GET | `/api/files/[path]` | Serve uploaded files |
| GET | `/api/settings` | Get user settings |
| PUT | `/api/settings` | Update user settings |
| GET | `/api/document-types` | List document types |
| POST | `/api/document-types` | Create document type |
| DELETE | `/api/document-types/[id]` | Delete document type |
| GET | `/api/backup` | Download ZIP backup |
| GET | `/api/backup/cloud` | Get cloud backup status |
| POST | `/api/backup/cloud` | Trigger cloud backup |
| PUT | `/api/backup/cloud` | Configure cloud backup |

## Production Deployment

1. Build the application:
   ```bash
   npm run build
   ```

2. Start the production server:
   ```bash
   npm start -- -p 3002
   ```

3. Or use PM2 for process management:
   ```bash
   pm2 start "npm start -- -p 3002" --name docusave
   ```

## Backup & Cloud Sync

### Local Backup
Download a complete ZIP archive from Settings containing:
- All uploaded document files
- SQLite database
- Document metadata as JSON

### Cloud Backup (rclone)
Sync documents to any rclone-supported cloud storage:

1. Configure rclone on your server: `rclone config`
2. In Settings, enter your remote path (e.g., `gdrive:docusave-backup`)
3. Click "Sync Now" to backup files and database

For encrypted backups, configure an rclone crypt remote:
```bash
rclone config
# Create a crypt remote wrapping your cloud storage
# Use the crypt remote path in Settings (e.g., `crypt:docusave`)
```

## File Storage

Uploaded documents are stored in the `./uploads/` directory. This directory is excluded from git. Use the backup features to protect your data.

## License

MIT
