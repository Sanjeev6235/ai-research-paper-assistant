import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import PaperViewerPage from './PaperViewerPage';
import { papersService } from '../services/paperService';

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock('../components/layout/Navbar', () => ({ default: () => <nav /> }));
vi.mock('../components/paper/PDFViewer', () => ({ default: () => <div>pdf-viewer</div> }));
vi.mock('../components/paper/SummaryPanel', () => ({ default: () => <div>summary-panel</div> }));
vi.mock('../components/paper/InsightsPanel', () => ({ default: () => <div /> }));
vi.mock('../components/paper/NotesPanel', () => ({ default: () => <div /> }));
vi.mock('../components/chat/ChatInterface', () => ({ default: () => <div /> }));
vi.mock('../services/paperService', () => ({
  papersService: { getById: vi.fn(), getStatus: vi.fn(), getFile: vi.fn() }
}));

const renderPage = () => render(
  <MemoryRouter initialEntries={['/paper/abc']}>
    <Routes><Route path="/paper/:id" element={<PaperViewerPage />} /></Routes>
  </MemoryRouter>
);
const paper = (over) => ({ data: { paper: { id: 'abc', title: 'My Paper', fileUrl: '/api/papers/abc/file', ...over } } });
const flush = async () => { await act(async () => { await vi.advanceTimersByTimeAsync(2600); }); };

describe('PaperViewerPage', () => {
  beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); vi.clearAllMocks(); });
  afterEach(() => vi.useRealTimers());

  test('polls while processing and switches to the viewer once ready', async () => {
    papersService.getById
      .mockResolvedValueOnce(paper({ status: 'processing' }))
      .mockResolvedValueOnce(paper({ status: 'ready', pageCount: 4 }));
    papersService.getStatus.mockResolvedValue({ data: { status: 'processing' } });

    renderPage();
    expect(await screen.findByText(/Processing your paper/)).toBeInTheDocument();

    papersService.getStatus.mockResolvedValue({ data: { status: 'ready' } });
    await flush();

    expect(await screen.findByText('pdf-viewer')).toBeInTheDocument();
    expect(screen.getByText('summary-panel')).toBeInTheDocument();
  });

  test('shows the processing error for failed papers and stops polling', async () => {
    papersService.getById.mockResolvedValue(paper({ status: 'error', processingError: 'No readable text found.' }));
    renderPage();
    expect(await screen.findByText(/couldn't process this PDF/i)).toBeInTheDocument();
    expect(screen.getAllByText(/No readable text found/).length).toBeGreaterThan(0);
    await flush();
    expect(papersService.getStatus).not.toHaveBeenCalled();
  });
});
