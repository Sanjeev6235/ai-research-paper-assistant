import { useState, useCallback, useMemo } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { getToken } from '../../services/api';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCw, Loader2, AlertCircle } from 'lucide-react';

// Worker is bundled with the app (no third-party CDN, version always matches react-pdf).
pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

export default function PDFViewer({ fileUrl }) {
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [rotation, setRotation] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // PDFs are served by an authenticated endpoint, so pdf.js must send the bearer token.
  const file = useMemo(
    () => ({ url: fileUrl, httpHeaders: { Authorization: `Bearer ${getToken()}` } }),
    [fileUrl]
  );

  const onLoadSuccess = useCallback(({ numPages }) => {
    setNumPages(numPages);
    setLoading(false);
  }, []);

  const onLoadError = useCallback((err) => {
    setError('Failed to load PDF.');
    setLoading(false);
    console.error('PDF load error:', err);
  }, []);

  const prev = () => setPageNumber(p => Math.max(1, p - 1));
  const next = () => setPageNumber(p => Math.min(numPages || 1, p + 1));
  const zoomIn = () => setScale(s => Math.min(2.5, +(s + 0.2).toFixed(1)));
  const zoomOut = () => setScale(s => Math.max(0.5, +(s - 0.2).toFixed(1)));

  return (
    <div className="flex flex-col h-full">
      {/* PDF Controls */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5 bg-surface-50 flex-shrink-0">
        {/* Pagination */}
        <div className="flex items-center gap-1.5">
          <button onClick={prev} disabled={pageNumber <= 1} className="btn-ghost p-1.5 disabled:opacity-30">
            <ChevronLeft size={14} />
          </button>
          <span className="text-xs text-gray-400 min-w-[80px] text-center">
            {loading ? '...' : `${pageNumber} / ${numPages}`}
          </span>
          <button onClick={next} disabled={pageNumber >= numPages} className="btn-ghost p-1.5 disabled:opacity-30">
            <ChevronRight size={14} />
          </button>
        </div>

        {/* Zoom & rotate */}
        <div className="flex items-center gap-1">
          <button onClick={zoomOut} disabled={scale <= 0.5} className="btn-ghost p-1.5 disabled:opacity-30">
            <ZoomOut size={14} />
          </button>
          <span className="text-xs text-gray-400 w-10 text-center">{Math.round(scale * 100)}%</span>
          <button onClick={zoomIn} disabled={scale >= 2.5} className="btn-ghost p-1.5 disabled:opacity-30">
            <ZoomIn size={14} />
          </button>
          <button
            onClick={() => setRotation(r => (r + 90) % 360)}
            className="btn-ghost p-1.5 ml-1"
          >
            <RotateCw size={14} />
          </button>
        </div>

        {/* Jump to page */}
        {numPages > 1 && (
          <div className="hidden sm:flex items-center gap-1.5">
            <span className="text-xs text-gray-500">Go to</span>
            <input
              type="number"
              min={1}
              max={numPages}
              value={pageNumber}
              onChange={e => {
                const val = parseInt(e.target.value);
                if (val >= 1 && val <= numPages) setPageNumber(val);
              }}
              className="w-12 bg-surface-200 border border-white/5 rounded px-1.5 py-0.5 text-xs text-gray-300 text-center focus:outline-none focus:border-brand-500/40"
            />
          </div>
        )}
      </div>

      {/* PDF Content */}
      <div className="flex-1 overflow-auto flex justify-center bg-gray-900/30 px-4 py-6">
        {error ? (
          <div className="flex flex-col items-center justify-center gap-3 text-center">
            <AlertCircle size={24} className="text-red-400" />
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        ) : (
          <div className="relative">
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center z-10">
                <div className="flex flex-col items-center gap-3">
                  <Loader2 size={24} className="animate-spin text-brand-400" />
                  <span className="text-xs text-gray-400">Loading PDF...</span>
                </div>
              </div>
            )}
            <Document
              file={file}
              onLoadSuccess={onLoadSuccess}
              onLoadError={onLoadError}
              loading=""
            >
              <Page
                pageNumber={pageNumber}
                scale={scale}
                rotate={rotation}
                loading={
                  <div className="w-[600px] h-[800px] bg-surface-100 rounded-lg animate-pulse" />
                }
                className="shadow-2xl rounded-sm overflow-hidden"
              />
            </Document>
          </div>
        )}
      </div>
    </div>
  );
}
