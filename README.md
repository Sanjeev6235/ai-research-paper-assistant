# 🧠 AI Research Paper Assistant

### AI-Powered Research Paper Analysis, Summarization & Intelligent Q&A

An intelligent research assistant that allows users to upload academic research papers in PDF format and interact with them using AI. Generate summaries, extract key insights, create study notes, compare research papers, and ask contextual questions — all powered by **Groq AI and Retrieval-Augmented Generation (RAG)**.

Built using the **MERN Stack (MongoDB, Express.js, React.js, Node.js)** with a focus on secure document processing, grounded AI responses, and a modern user experience.

---

## 🚀 Features

### 📄 Smart PDF Processing
- Upload academic research papers in PDF format.
- Secure, authenticated document uploads.
- Background text extraction and document processing.
- Processing status tracking with real-time polling.
- File validation and clear error handling.
- Private PDF access through authenticated API endpoints.

### 🤖 AI-Powered Research Analysis
- Generate quick TL;DR summaries.
- Create detailed research paper summaries.
- Extract key contributions, limitations, and future research directions.
- Generate AI-powered study notes.
- Compare two research papers to identify similarities and differences.
- Explain complex research concepts in simple language using the **Explain Like I'm 5 (ELI5)** mode.

### 💬 Intelligent Research Chat
- Ask questions directly about uploaded research papers.
- Context-aware answers powered by RAG.
- BM25-based document retrieval for relevant context.
- Server-Sent Events (SSE) for streaming AI responses.
- Source excerpts to help verify AI-generated answers.
- Persistent chat history and conversation sessions.
- Stop ongoing AI responses whenever needed.

### 📝 Notes & Productivity
- Create and manage personal research notes.
- Automatic note saving.
- Highlight important research content.
- Organize papers using tags.
- Search and manage your research library.

### 🎨 Modern User Experience
- Responsive and user-friendly interface.
- Dark and light theme support.
- Organized research paper dashboard.
- Smooth AI interaction and document management workflow.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend UI |
| Vite | Frontend development and build tooling |
| Node.js | Backend runtime |
| Express.js | REST API and server-side logic |
| MongoDB | Database and data persistence |
| Groq API | AI inference and generation |
| RAG | Context-grounded AI responses |
| BM25 | Relevant document retrieval |
| Server-Sent Events (SSE) | Streaming AI responses |
| JWT | Authentication |
| Zod | Request validation |
| Helmet | Security headers |
| Docker | Containerization |

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Express API]
    B --> C[JWT Authentication]
    B --> D[MongoDB Database]
    B --> E[PDF Upload & Processing]
    E --> F[Text Extraction]
    F --> G[Text Chunking]
    G --> H[BM25 Retrieval]
    H --> I[Groq AI]
    I --> J[Grounded AI Response]
    J --> K[SSE Streaming]
    K --> A
```

### How It Works

1. User registers or logs in securely.
2. Research paper is uploaded in PDF format.
3. Backend extracts and processes the PDF text.
4. Extracted content is divided into meaningful chunks.
5. BM25 retrieves relevant sections based on the user's query.
6. Relevant context is sent to Groq AI for answer generation.
7. AI responses are streamed to the frontend with supporting source excerpts.
8. Summaries, insights, notes, and chat history can be accessed later.

---

## 🔐 Security & Reliability

- JWT-based authentication and authorization.
- Secure, user-specific document access.
- Tenant isolation across database queries.
- Helmet security headers and Content Security Policy.
- AI request rate limiting.
- Authentication throttling.
- Zod-based request validation.
- MongoDB ObjectId validation.
- Escaped search expressions to prevent regex injection.
- PDF magic-byte validation.
- File upload size restrictions.
- Safe error handling without exposing provider errors.
- Prompt injection mitigation by treating research paper content as untrusted data.

---

## ⚙️ Installation & Setup

### Prerequisites

Make sure you have the following installed:

- Node.js 22+
- MongoDB
- npm
- Groq API Key

### 1. Clone the Repository

```bash
git clone https://github.com/Sanjeev6235/ai-research-paper-assistant.git
cd ai-research-paper-assistant
```

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Configure Environment Variables

Create your backend environment file:

```bash
cp backend/.env.example backend/.env
```

Update the required environment variables:

```env
JWT_SECRET=your_secure_random_secret_at_least_32_characters
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
```

Generate a secure JWT secret using Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

See `backend/.env.example` for all supported configuration options.

### 4. Start the Application

```bash
npm run dev
```

The application will be available at:

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:5000 |
| Health Check | http://localhost:5000/api/health |

---

## 🐳 Run with Docker

Run the application using Docker Compose:

```bash
cp backend/.env.example .env
```

Configure the required secrets in `.env`, then execute:

```bash
docker compose up --build
```

The application will be available at:

```text
http://localhost:5000
```

---

## 🧪 Testing

Run the project test suite:

```bash
npm test
```

### Testing Details
- Backend tests use a real MongoDB instance.
- Frontend tests run alongside backend tests.
- AI integration tests use a local fake Groq server.
- No real Groq API key or external network access is required for fake-provider tests.

Start the fake Groq server manually:

```bash
node backend/scripts/fake-groq.js
```

Configure the backend to use it:

```env
GROQ_BASE_URL=http://127.0.0.1:4010
```

---

## 📡 API Documentation

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Authenticate user |
| GET | `/api/auth/me` | Get current user |
| PATCH | `/api/auth/preferences` | Update user preferences |

### Research Papers

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/papers` | Upload a research paper |
| GET | `/api/papers` | Get papers with search and pagination |
| GET | `/api/papers/:id` | Get paper details |
| DELETE | `/api/papers/:id` | Delete a paper |
| GET | `/api/papers/:id/status` | Check processing status |
| GET | `/api/papers/:id/file` | Access uploaded PDF securely |
| PATCH | `/api/papers/:id/tags` | Update paper tags |

### AI & Research Analysis

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/ai/:id/summary` | Generate or retrieve summary |
| GET | `/api/ai/:id/insights` | Extract research insights |
| POST | `/api/ai/:id/chat` | Chat with a research paper using SSE |
| POST | `/api/ai/:id/generate-notes` | Generate study notes |
| POST | `/api/ai/compare` | Compare two research papers |

### Chat & Notes

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/chat` | Retrieve chat history |
| GET | `/api/chat/:paperId/sessions` | Get paper chat sessions |
| GET | `/api/chat/:chatId` | Retrieve a chat conversation |
| DELETE | `/api/chat/:chatId` | Delete a chat conversation |
| GET | `/api/notes/:paperId` | Retrieve research notes |
| PUT | `/api/notes/:paperId` | Save research notes |

Additional highlight management endpoints are available under:

```text
/api/notes/:paperId/highlights
```

---

## ⚠️ Limitations

- Scanned or image-only PDFs are not supported because OCR is not implemented.
- Uploaded PDF files are stored on local disk.
- Persistent storage is required for production deployments.
- Document processing currently runs inside the API process.
- High-volume deployments may require a dedicated background job queue.
- AI-generated responses may contain inaccuracies and should always be verified against the original research paper.

---

## 🔮 Future Enhancements

- OCR support for scanned research papers.
- Vector database integration for semantic search.
- Advanced citation and reference extraction.
- Export summaries and study notes as PDF.
- Research paper recommendations.
- Cloud-based document storage.
- Dedicated background processing with job queues.
- Enhanced AI-powered academic research workflows.

---

## 👨‍💻 Developer

**Sanjeev Kumar**

Full Stack Developer | MERN Stack | AI Enthusiast

- GitHub: [@Sanjeev6235](https://github.com/Sanjeev6235)
- Project Repository: [AI Research Paper Assistant](https://github.com/Sanjeev6235/ai-research-paper-assistant)

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).

---

⭐ If you find this project useful, consider giving it a star on GitHub!
#   a i - r e s e a r c h - p a p e r - a s s i s t a n t  
 