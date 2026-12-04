import api from './api';

const AI_TIMEOUT = 90_000; // LLM calls can legitimately take longer than the 30s default

export const papersService = {
  getAll: (params) => api.get('/papers', { params }),
  getById: (id) => api.get(`/papers/${id}`),
  getStatus: (id) => api.get(`/papers/${id}/status`),
  getFile: (id) => api.get(`/papers/${id}/file`, { responseType: 'blob', timeout: 0 }),
  upload: (formData, onProgress) =>
    api.post('/papers', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress,
      timeout: 0 // large files on slow links must not be cut off by the default timeout
    }),
  delete: (id) => api.delete(`/papers/${id}`),
  updateTags: (id, tags) => api.patch(`/papers/${id}/tags`, { tags })
};

export const aiService = {
  getSummary: (paperId, eli5 = false, refresh = false) =>
    api.get(`/ai/${paperId}/summary`, { params: { eli5: !!eli5, ...(refresh ? { refresh: true } : {}) }, timeout: AI_TIMEOUT }),
  getInsights: (paperId, refresh = false) =>
    api.get(`/ai/${paperId}/insights`, { params: refresh ? { refresh: true } : {}, timeout: AI_TIMEOUT }),
  generateNotes: (paperId) => api.post(`/ai/${paperId}/generate-notes`, null, { timeout: AI_TIMEOUT }),
  compare: (paper1Id, paper2Id) => api.post('/ai/compare', { paper1Id, paper2Id }, { timeout: AI_TIMEOUT })
};

export const chatService = {
  getAll: () => api.get('/chat'),
  getSessions: (paperId) => api.get(`/chat/${paperId}/sessions`),
  getById: (chatId) => api.get(`/chat/${chatId}`),
  delete: (chatId) => api.delete(`/chat/${chatId}`)
};

export const notesService = {
  get: (paperId) => api.get(`/notes/${paperId}`),
  save: (paperId, content) => api.put(`/notes/${paperId}`, { content }),
  addHighlight: (paperId, data) => api.post(`/notes/${paperId}/highlights`, data),
  removeHighlight: (paperId, highlightId) => api.delete(`/notes/${paperId}/highlights/${highlightId}`)
};
