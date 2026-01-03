# 🎮 StoryLiner

**Interactive AI-powered narrative game engine**

StoryLiner is a narrative adventure game where your choices shape the story. Powered by AI (Gemini/Mistral), each playthrough offers unique experiences with dynamic NPCs, branching storylines, and emergent gameplay.

## 🚀 Quick Start

### 1. Installation

```bash
npm install
```

### 2. Configuration

Create a `.env` file:

```env
VITE_API_ENDPOINT=https://your-worker.workers.dev
VITE_USE_MOCK_API=false
```

### 3. Run Development Server

```bash
npm run dev
```

Open http://localhost:5173 and start playing!

---

## 🌐 Deployment

### Cloudflare Workers (API)

1. Create a Worker at https://workers.cloudflare.com/
2. Copy `api/worker.js` content to the Worker editor
3. Add environment variables:
   - `GEMINI_API_KEY` (get from https://aistudio.google.com/apikey)
   - `MISTRAL_API_KEY` (get from https://console.mistral.ai/)
   - `PRIMARY_PROVIDER` = `mistral` or `gemini`
4. Save and Deploy

### Vercel (Frontend)

1. Push your code to GitHub
2. Import project on https://vercel.com
3. Add environment variable:
   - `VITE_API_ENDPOINT` = your Cloudflare Worker URL
4. Deploy

The app will auto-deploy on future git pushes.

---

## 🧪 Testing

```bash
# Run all tests
npm run test:all

# Unit tests only
npm test

# E2E tests only
npm run test:e2e
```

Tests include:
- 42 unit tests (LLM validation, game state management)
- 19 E2E tests (full gameplay scenarios)

---

## 🐛 Debug Mode

Activate detailed logging in browser console:

```javascript
window.STORYLINER_DEBUG = true
```

This displays:
- API requests/responses
- Game state changes
- LLM validation details

---

## 📁 Project Structure

```
StoryLiner/
├── src/
│   ├── components/        # React UI components
│   ├── hooks/             # Custom React hooks
│   ├── services/          # API services
│   ├── types/             # TypeScript definitions
│   ├── utils/             # Game logic & validation
│   └── config/            # Story configurations
├── api/
│   ├── worker.js          # Cloudflare Worker (production)
│   └── turn.ts            # API types
├── tests/
│   ├── unit/              # Vitest unit tests
│   └── e2e/               # Playwright E2E tests
└── public/                # Static assets
```

---

## 🎯 Features

- **Dynamic AI Narration**: Powered by Gemini 2.5 Flash or Mistral
- **Smart State Management**: Inventory, NPCs, locations tracked automatically
- **Fallback System**: Primary/fallback AI providers for reliability
- **Debug Mode**: Built-in diagnostics for development
- **Comprehensive Testing**: Unit + E2E test coverage
- **Multiple Stories**: Easy story configuration system

---

## 🛠️ Development

### Available Scripts

```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run preview      # Preview production build
npm run lint         # ESLint check
npm test             # Run unit tests
npm run test:e2e     # Run E2E tests
npm run test:all     # Lint + build + all tests
```

### Adding a New Story

1. Create a JSON config in `src/config/stories/`
2. Export it in `src/config/stories/index.ts`
3. Story will appear in the menu automatically

---

## 📦 Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Backend**: Cloudflare Workers
- **AI**: Google Gemini 2.5 Flash, Mistral
- **Testing**: Vitest, Playwright
- **Deployment**: Vercel (frontend) + Cloudflare (API)

---

## 🔑 Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_API_ENDPOINT` | API endpoint URL | `https://api.workers.dev` |
| `VITE_USE_MOCK_API` | Use mock API for dev | `false` |
| `GEMINI_API_KEY` | Gemini API key (Worker) | `AIza...` |
| `MISTRAL_API_KEY` | Mistral API key (Worker) | `xxx...` |
| `PRIMARY_PROVIDER` | Primary AI provider | `mistral` |

---

## 📄 License

MIT

---

## 📚 Documentation

- **[DOCUMENTATION_API.md](DOCUMENTATION_API.md)** - Complete API exchanges format, structure, and examples
- **[AI_MECHANICS.md](AI_MECHANICS.md)** - AI system and game mechanics documentation
- **[DATA_COLLECTION_PLAYTEST_20241229.md](DATA_COLLECTION_PLAYTEST_20241229.md)** - Playtest data & analysis

### 🐛 Debug Mode

Access the debug console at `/debug` to see all API calls in real-time:
- **Split-screen layout**: Game on left, console on right
- **Real-time logging**: All requests, responses, and errors captured automatically
- **Filtering**: Filter by type (request/response/error) or category (main-turn/summary/dead-end)
- **JSON export**: Copy individual logs or export entire session
- **Performance metrics**: See duration of each API call
- **Responsive design**: Stacks vertically on smaller screens

Features:
- See exactly what JSON is sent to the AI
- See exactly what JSON is received from the AI
- Auto-scroll to follow new logs
- Dark theme UI (VS Code style)
- No performance impact on regular gameplay

**For detailed usage, see [DOCUMENTATION_API.md](DOCUMENTATION_API.md) for complete API format and exchange examples.**

---

## 🤝 Contributing

Contributions welcome! Please ensure:
- All tests pass (`npm run test:all`)
- Code follows ESLint rules
- TypeScript compiles without errors

---

**Version**: 0.6.1  
**Last Updated**: January 2026

🎮 Happy gaming!
