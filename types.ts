export interface ProcessedFile {
  id: string;
  originalFile: File;
  name: string;
  type: 'docx' | 'xlsx' | 'unknown';
  contentHtml: string; // The extracted HTML content
  status: 'pending' | 'parsing' | 'ready' | 'generating' | 'done' | 'error';
  generatedPdfBlob?: Blob;
  error?: string;
}

export interface HeaderConfig {
  logoUrl: string;
  title: string;
  includeDate: boolean;
  companyDetails: string;
}

export interface ProcessingStats {
  total: number;
  processed: number;
  success: number;
  failed: number;
}