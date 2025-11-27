import mammoth from 'mammoth';
import * as XLSX from 'xlsx';

export const parseFileToHtml = async (file: File): Promise<{ html: string; textSample: string }> => {
  const fileType = file.name.split('.').pop()?.toLowerCase();

  if (fileType === 'docx') {
    return parseDocx(file);
  } else if (fileType === 'xls' || fileType === 'xlsx') {
    return parseExcel(file);
  } else {
    throw new Error(`Unsupported file type: ${fileType}`);
  }
};

const parseDocx = async (file: File): Promise<{ html: string; textSample: string }> => {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  const rawText = await mammoth.extractRawText({ arrayBuffer });
  return {
    html: `<div class="prose max-w-none prose-slate">${result.value}</div>`,
    textSample: rawText.value
  };
};

const parseExcel = async (file: File): Promise<{ html: string; textSample: string }> => {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  
  // Convert first sheet to HTML
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const html = XLSX.utils.sheet_to_html(worksheet, { id: 'excel-table', editable: false });
  
  // Basic text extraction for AI
  const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
  const textSample = jsonData.map((row: any) => row.join(' ')).join('\n');

  // Add some basic styling to the raw HTML table from XLSX
  const styledHtml = `
    <div class="overflow-x-auto">
      <style>
        table { border-collapse: collapse; width: 100%; font-size: 12px; }
        td, th { border: 1px solid #e2e8f0; padding: 4px 8px; text-align: left; }
        th { background-color: #f8fafc; font-weight: 600; }
      </style>
      ${html}
    </div>
  `;

  return { html: styledHtml, textSample };
};
