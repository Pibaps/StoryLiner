# StoryLiner v0.4.2 - Test Infrastructure Guide

Complete testing documentation for StoryLiner's automated test suite.

## 📋 Overview

StoryLiner uses a comprehensive testing approach with both unit and E2E tests:
- **Vitest** for fast unit tests with Happy-DOM
- **Playwright** for cross-browser E2E tests (Chromium, Firefox, WebKit)
- **Custom test runner** orchestrating lint → build → unit → E2E

## 🚀 Prerequisites

### 1. Install Dependencies

```powershell
npm install
```

### 2. Install Playwright Browsers (Linux/macOS only)

**Note on Windows**: WebKit browser binaries have a known limitation on Windows where the launch executable is not included in the distribution. This is a Playwright limitation, not a test issue. Chromium and Firefox run perfectly on Windows.

For Linux/macOS systems, install all browsers:

```powershell
npx playwright install --with-deps
```

This installs Chromium, Firefox, and WebKit browser binaries. The `--with-deps` flag also installs system dependencies on Linux/WSL.

**For CI/CD:** Add this step to your pipeline before running E2E tests:
```yaml
# GitHub Actions example
- name: Install Playwright Browsers
  run: npx playwright install --with-deps
```

## 🧪 Running Tests

### Quick Start

```powershell
# Run all tests (lint + build + unit + E2E)
npm run test:all

# Unit tests only (fast)
npm test

# E2E tests only (requires dev server)
npm run test:e2e

# Lint only
npm run lint
```

### Test Runner Output

The custom test runner (`tests/runner.js`) generates:
- **HTML report**: `playwright-report/index.html` (interactive, opens automatically)
- **JSON results**: `test-results/results.json` (machine-readable)
- **JUnit XML**: `test-results/junit.xml` (CI integration)

### Viewing Results

After E2E tests complete, Playwright serves an HTML report at `http://localhost:9323`. Open it in your browser to:
- See all test results with status
- View screenshots/videos of failures
- Inspect error traces and console logs

## 📁 Test Structure

```
tests/
├── unit/
│   ├── llmValidation.test.ts           (11 tests)
│   ├── gameStateUpdater.test.ts        (12 tests)
│   └── llmRequestBuilder.test.ts       (19 tests)
├── e2e/
│   ├── game.spec.ts                    (Core gameplay - 10 tests)
│   └── gameplay.spec.ts                (Advanced features - 9 tests)
├── runner.js                           (Test orchestrator)
└── README.md                           (Quick reference)
```

## 🧪 Test Coverage (v0.4.2 Focus)

### Unit Tests (Vitest + Happy-DOM)

**LLM Response Validation** (`llmValidation.test.ts`)
- Parse valid responses with all field combinations
- Handle missing optional fields with safe defaults
- Reject invalid progress stages, ending types
- Format validation errors for display

**Game State Updater** (`gameStateUpdater.test.ts`)
- Add/remove inventory items safely
- **PREVENT DUPLICATE ITEM IDS** (hallucination defense)
- **VALIDATE LOCATION CHANGES** (only to valid locations)
- Update NPC attitudes and relationships
- Resolve story threads
- Handle game endings

**LLM Request Builder** (`llmRequestBuilder.test.ts`)
- Build state summaries (filtered NPCs, important items)
- Build narrative summaries
- Build complete LLM requests with context
- Ensure deterministic output (same input = same output)

### E2E Tests (Playwright)

**Core Gameplay** (`game.spec.ts`)
- Start new game
- Submit actions and receive responses
- Game state persistence (save/load)
- Error handling (out-of-game input, API failures)
- UI responsiveness (mobile/tablet/desktop)
- Accessibility (headings, form inputs, keyboard navigation)

**Advanced Gameplay** (`gameplay.spec.ts`)
- Dead-end detection and automatic extension
- Multi-turn gameplay flow
- NPC interactions
- Inventory tracking
- Game ending detection

## 🔧 Writing Tests

### Using Stable Test Selectors

All interactive elements have `data-testid` attributes for stable test selection:

```typescript
// ✅ GOOD: Stable, won't break with text changes
await page.locator('button[data-testid="player-submit"]').click();
await page.locator('input[data-testid="player-input"]').fill('Look around');

// ❌ BAD: Fragile, breaks if button text changes
await page.getByRole('button', { name: 'Envoyer' }).click();
```

### Available Test IDs

- `data-testid="player-input"` - Main text input
- `data-testid="player-submit"` - Submit button
- `data-testid="narration"` - Narration paragraphs
- `.turn-counter` - Turn display (use CSS class)

### Waiting for State Changes

Always use explicit waits for dynamic content:

```typescript
// Wait for button to be ready
const submitBtn = page.locator('button[data-testid="player-submit"]');
await expect(submitBtn).toBeVisible();
await expect(submitBtn).toBeEnabled();
await submitBtn.click();

// Wait for narration to update
await page.waitForFunction((initial) => {
  const count = document.querySelectorAll('[data-testid="narration"]').length;
  return count > initial;
}, initialCount, { timeout: 8000 });
```

### Keyboard vs Click Interactions

During animations, keyboard input is more reliable:

```typescript
// ✅ Reliable during animations
await input.fill('Action text');
await input.press('Enter');

// ⚠️ May timeout if button is animating
await submitBtn.click();
```

## 🔒 Robustness Improvements (v0.4.2)

### 1. Runtime Zod Validation
- Catches hallucinated LLM fields early
- Prevents JSON parsing errors
- File: [src/utils/llmValidation.ts](src/utils/llmValidation.ts)

### 2. Safe State Updates
- No duplicate inventory item IDs
- No invalid location changes
- Graceful handling of missing NPCs
- File: [src/utils/gameStateUpdater.ts](src/utils/gameStateUpdater.ts)

### 3. API Response Normalization
- Default values for missing arrays
- Type coercion for flags
- Defensive parsing
- File: [src/services/apiService.ts](src/services/apiService.ts)

## 🐛 Troubleshooting

### WebKit "Executable doesn't exist" Error (Windows)

```
browserType.launch: Executable doesn't exist at C:\Users\...\webkit-2227\Playwright.exe
```

**This is a known Windows limitation**: Playwright's WebKit binaries for Windows do not include the launch executable. This is a Playwright issue, not a test issue.

**Solutions**:
1. **Recommended**: Run E2E tests on Linux/macOS or use only Chromium/Firefox on Windows
2. **For CI/CD**: Configure to skip WebKit on Windows jobs
3. **For local testing**: Run only Chromium/Firefox tests:
   ```powershell
   npx playwright test --project=chromium --project=firefox
   ```

**Note**: All critical gameplay features are validated by Chromium and Firefox tests (38/57 tests on Windows).

### E2E Tests Timeout

- Check dev server is running on `http://localhost:5173`
- Verify `VITE_USE_MOCK_API=true` is set (Playwright config handles this)
- Check test-results/ for screenshots and videos

### Unit Tests Fail

- Ensure all dependencies installed: `npm install`
- Check for TypeScript errors: `npm run build`

### Port Already in Use

Playwright tries to start dev server on 5173. If blocked:
```powershell
# Find and kill process using port 5173
Get-Process -Id (Get-NetTCPConnection -LocalPort 5173).OwningProcess | Stop-Process
```

## 📊 Test Metrics & Targets

- **Unit Tests**: < 5 seconds (with Vitest)
- **E2E Tests**: < 2 minutes (Chromium + Firefox on Windows)
- **E2E Tests**: < 3 minutes (with all browsers on Linux/macOS)
- **Full Suite**: < 3-4 minutes
- **Code Coverage Goal**: > 80% (src/)
- **Total Test Cases**: 42 unit + 19 E2E = 61 tests per browser

## 🚀 CI/CD Integration

### GitHub Actions Example

```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          
      - name: Install dependencies
        run: npm ci
        
      - name: Install Playwright browsers
        run: npx playwright install --with-deps
        
      - name: Run all tests
        run: npm run test:all
        
      - name: Upload test results
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: test-results
          path: |
            test-results/
            playwright-report/
```

### Key CI Considerations

1. **Always install Playwright browsers** before E2E tests (on Linux/macOS)
2. **On Windows CI**: Skip WebKit tests or use a Windows-compatible test configuration
2. **Use `npm ci`** instead of `npm install` for faster, deterministic installs
3. **Upload artifacts** (screenshots, videos, reports) for debugging failures
4. **Set `forbidOnly: true`** in Playwright config (already configured) to prevent accidentally committing `.only()` tests

## 📚 Additional Resources

- [Playwright Documentation](https://playwright.dev/)
- [Vitest Documentation](https://vitest.dev/)
- [Zod Documentation](https://zod.dev/)
- [tests/README.md](tests/README.md) - Quick reference guide

  • test-results/junit.xml       - CI-friendly format

🔗 NEXT STEPS (v0.5)
───────────────────────────────────────────────────────────────

  □ Visual regression testing
  □ Performance benchmarks
  □ Fuzzing tests (LLM response variations)
  □ Coverage reporting integration
  □ Lighthouse (accessibility) automation
  □ Load testing (concurrent players)

═══════════════════════════════════════════════════════════════

For detailed instructions, run:
  cat tests/README.md

To start developing:
  npm install && npm run dev

To run tests:
  npm run test:all
  
═══════════════════════════════════════════════════════════════
`);
