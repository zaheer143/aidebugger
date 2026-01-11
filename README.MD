# AI Debugging Assistant

Paste an error, stack trace, or logs and get:
- Plain-English explanation
- Top 3 root causes (ranked)
- How to confirm (platform-aware commands)
- Minimal fix steps
- Exactly what to paste next if it still fails

Supports:
Java, Node.js, Python, AWS, Azure, GCP, Docker, Kubernetes, React

## Tech Stack
- Backend: Node.js, Express, OpenAI API
- Frontend: Next.js (App Router)
- No auth, no DB, no uploads (MVP)

## Local Setup

### Backend
```bash
cd backend
npm install
cp .env.example .env
npm start
