import React, { useState, useRef, useCallback } from 'react';
import JSZip from 'jszip';
import { 
  Upload, 
  FileText, 
  FileSpreadsheet, 
  X, 
  Download, 
  Settings, 
  Loader2, 
  CheckCircle2, 
  AlertCircle,
  Trash2,
  Image as ImageIcon
} from 'lucide-react';
import { parseFileToHtml } from './utils/parsers';
import { generatePdfFromHtml } from './utils/pdf';
import { ProcessedFile, HeaderConfig, ProcessingStats } from './types';

// Placeholder image if logo fails or is empty
const DEFAULT_LOGO = "https://res.cloudinary.com/dgqpkdeld/image/upload/v1764171543/unnamed_ikileb.png";

const App: React.FC = () => {
  const [files, setFiles] = useState<ProcessedFile[]>([]);
  const [headerConfig, setHeaderConfig] = useState<HeaderConfig>({
    logoUrl: "https://res.cloudinary.com/dgqpkdeld/image/upload/v1764171543/unnamed_ikileb.png",
    title: "Établissement de distribution des dispositifs médicaux",
    includeDate: true,
    companyDetails: `RC: 22 B 0144859-00/21
NIS: 002221010006571
Id .Fisc: 002221014485960
N A I: 21017401757
Cpte B: 00100743030000176588`
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStats, setProcessingStats] = useState<ProcessingStats>({ total: 0, processed: 0, success: 0, failed: 0 });
  const [isDragging, setIsDragging] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFiles(Array.from(e.target.files));
    }
  };

  const handleFiles = async (newFiles: File[]) => {
    const validFiles = newFiles.filter(f => 
      f.name.endsWith('.docx') || f.name.endsWith('.xls') || f.name.endsWith('.xlsx')
    );
    
    const processedFiles: ProcessedFile[] = validFiles.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      originalFile: file,
      name: file.name,
      type: file.name.endsWith('.docx') ? 'docx' : 'xlsx',
      contentHtml: '',
      status: 'pending',
    }));

    setFiles(prev => [...prev, ...processedFiles]);
    
    // Automatically parse contents immediately upon upload
    for (const pFile of processedFiles) {
       updateFileStatus(pFile.id, 'parsing');
       try {
         const { html } = await parseFileToHtml(pFile.originalFile);
         
         setFiles(prev => prev.map(f => {
           if (f.id === pFile.id) {
             return { ...f, contentHtml: html, status: 'ready' };
           }
           return f;
         }));

       } catch (err) {
         console.error(err);
         updateFileStatus(pFile.id, 'error', 'Failed to parse file');
       }
    }
  };

  const updateFileStatus = (id: string, status: ProcessedFile['status'], error?: string) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, status, error } : f));
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const clearAll = () => setFiles([]);

  const processFiles = async () => {
    setIsProcessing(true);
    setProcessingStats({ total: files.length, processed: 0, success: 0, failed: 0 });

    const zip = new JSZip();
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.status === 'error') {
        failCount++;
        setProcessingStats(prev => ({ ...prev, processed: i + 1, failed: failCount }));
        continue;
      }

      updateFileStatus(file.id, 'generating');

      try {
        // Generate PDF using global configuration
        const blob = await generatePdfFromHtml(file.contentHtml, file.name, headerConfig);
        
        // Add to Zip
        const pdfName = file.name.replace(/\.(docx|xlsx|xls)$/i, '.pdf');
        zip.file(pdfName, blob);
        
        // Update state
        setFiles(prev => prev.map(f => f.id === file.id ? { ...f, status: 'done', generatedPdfBlob: blob } : f));
        successCount++;
      } catch (e) {
        console.error(e);
        updateFileStatus(file.id, 'error', 'PDF Generation Failed');
        failCount++;
      }

      setProcessingStats(prev => ({ 
        ...prev, 
        processed: i + 1, 
        success: successCount, 
        failed: failCount 
      }));
    }

    if (successCount > 0) {
      const zipContent = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipContent);
      const a = document.createElement('a');
      a.href = url;
      a.download = `converted_documents_${new Date().getTime()}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    }

    setIsProcessing(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg">
              <img src="https://res.cloudinary.com/dgqpkdeld/image/upload/v1764171543/unnamed_ikileb.png" className="w-24" />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-4 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Panel: Configuration */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6 sticky top-24">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Settings className="w-5 h-5 text-slate-400" />
              Header Configuration
            </h2>
            
            <div className="space-y-4">
              {/* Logo Input */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Logo URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={headerConfig.logoUrl}
                    onChange={(e) => setHeaderConfig({ ...headerConfig, logoUrl: e.target.value })}
                    placeholder="https://example.com/logo.png"
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="w-10 h-10 rounded bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                    {headerConfig.logoUrl ? (
                      <img src={headerConfig.logoUrl} alt="Preview" className="w-full h-full object-contain" onError={(e) => (e.currentTarget.src = DEFAULT_LOGO)} />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-slate-300" />
                    )}
                  </div>
                </div>
              </div>

              {/* Title Input */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  value={headerConfig.title}
                  onChange={(e) => setHeaderConfig({ ...headerConfig, title: e.target.value })}
                  placeholder="e.g. Monthly Report"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Company Details Input */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Company Details
                </label>
                <textarea
                  value={headerConfig.companyDetails}
                  onChange={(e) => setHeaderConfig({ ...headerConfig, companyDetails: e.target.value })}
                  placeholder="Enter company details..."
                  rows={6}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono leading-tight"
                />
              </div>

              {/* Date Toggle */}
              <div className="flex items-center gap-2">
                <input
                  id="includeDate"
                  type="checkbox"
                  checked={headerConfig.includeDate}
                  onChange={(e) => setHeaderConfig({ ...headerConfig, includeDate: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <label htmlFor="includeDate" className="text-sm text-slate-700">Include Current Date</label>
              </div>

            </div>

            <div className="pt-4 border-t border-slate-100">
              <button
                onClick={processFiles}
                disabled={isProcessing || files.length === 0}
                className={`w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-white font-medium transition-all shadow-lg shadow-indigo-200 ${
                  isProcessing || files.length === 0
                    ? 'bg-slate-300 cursor-not-allowed shadow-none'
                    : 'bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98]'
                }`}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Download className="w-5 h-5" />
                    Download All PDFs
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel: File List */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          
          {/* Stats Bar */}
          {isProcessing && (
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm animate-pulse">
              <div className="flex justify-between items-end mb-2">
                <span className="text-sm font-medium text-slate-600">Processing Queue</span>
                <span className="text-sm font-bold text-slate-900">{processingStats.processed} / {processingStats.total}</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-indigo-600 h-2 transition-all duration-300" 
                  style={{ width: `${(processingStats.processed / processingStats.total) * 100}%` }}
                ></div>
              </div>
              <div className="flex gap-4 mt-2 text-xs text-slate-500">
                <span className="text-green-600 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {processingStats.success} Success</span>
                {processingStats.failed > 0 && <span className="text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {processingStats.failed} Failed</span>}
              </div>
            </div>
          )}

          {/* Upload Area */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`
              relative group cursor-pointer border-2 border-dashed rounded-2xl p-8 transition-all duration-200
              flex flex-col items-center justify-center text-center gap-4
              ${isDragging ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-300 hover:border-indigo-400 bg-white hover:bg-slate-50'}
            `}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".docx,.xls,.xlsx"
              className="hidden"
              onChange={handleFileSelect}
            />
            <div className="w-16 h-16 rounded-full bg-indigo-50 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Upload className="w-8 h-8 text-indigo-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Click or Drag files here</h3>
              <p className="text-sm text-slate-500 mt-1">Supports DOCX and XLSX files</p>
            </div>
            <div className="text-xs text-slate-400 px-3 py-1 bg-slate-100 rounded-full">
              Batch processing supported
            </div>
          </div>

          {/* File List */}
          <div className="flex-1 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Files ({files.length})</h3>
              {files.length > 0 && (
                <button onClick={clearAll} className="text-sm text-red-500 hover:text-red-600 hover:underline flex items-center gap-1">
                  <Trash2 className="w-4 h-4" /> Clear All
                </button>
              )}
            </div>

            {files.length === 0 ? (
              <div className="text-center py-12 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No files added yet.
              </div>
            ) : (
              <div className="space-y-3">
                {files.map((file) => (
                  <div key={file.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4 group hover:border-indigo-200 transition-colors">
                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${file.type === 'docx' ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'}`}>
                      {file.type === 'docx' ? <FileText className="w-6 h-6" /> : <FileSpreadsheet className="w-6 h-6" />}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium text-slate-900 truncate" title={file.name}>{file.name}</h4>
                        {file.status === 'done' && <span className="px-2 py-0.5 bg-green-100 text-green-700 text-[10px] font-bold uppercase rounded-full">PDF Ready</span>}
                        {file.status === 'error' && <span className="px-2 py-0.5 bg-red-100 text-red-700 text-[10px] font-bold uppercase rounded-full">Error</span>}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {file.status === 'parsing' && 'Parsing content...'}
                        {file.status === 'ready' && `${(file.originalFile.size / 1024).toFixed(1)} KB • Ready to convert`}
                        {file.status === 'generating' && 'Generating PDF...'}
                        {file.status === 'done' && 'Conversion complete'}
                        {file.status === 'error' && file.error}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {file.status === 'done' && file.generatedPdfBlob && (
                         <button 
                           onClick={(e) => {
                             e.stopPropagation();
                             const url = URL.createObjectURL(file.generatedPdfBlob!);
                             const a = document.createElement('a');
                             a.href = url;
                             a.download = file.name.replace(/\.(docx|xlsx|xls)$/i, '.pdf');
                             a.click();
                           }}
                           className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                           title="Download individual PDF"
                         >
                           <Download className="w-5 h-5" />
                         </button>
                      )}
                      <button 
                        onClick={() => removeFile(file.id)}
                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;