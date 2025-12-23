# Test Infrastructure - StoryLiner 0.4.2

Comprehensive testing strategy for StoryLiner: unit, E2E, API, and gameplay validation.

## Prerequisites

**Before running E2E tests**, install Playwright browsers:

```powershell
npx playwright install --with-deps
```

This is required once per machine. For CI/CD, add this step before running tests.

## Quick Start

```powershell
# Install dependencies
npm install

# Install Playwright browsers (first time only)
npx playwright install --with-deps

# Run all tests (lint + build + unit + E2E)
npm run test:all

# Run unit tests only
npm test

# Run E2E tests only
npm run test:e2e

# Lint code
npm run lint
```

## Test Structure

```
tests/
├── unit/                          # Unit tests
│   ├── llmValidation.test.ts      # Zod schema validation
│   ├── gameStateUpdater.test.ts   # State update logic
│   └── llmRequestBuilder.test.ts  # Request building
├── e2e/                           # End-to-end tests (Playwright)
│   ├── game.spec.ts               # Core gameplay flow
│   └── gameplay.spec.ts           # Advanced gameplay features
├── runner.js                      # Test orchestrator & report generator
└── README.md                      # This file
```

## Test Coverage

### Unit Tests (Vitest)

#### LLM Validation (`llmValidation.test.ts`)
- ✅ Parse complete valid LLM responses
- ✅ Handle missing optional fields with defaults
- ✅ Reject invalid progress stages
- ✅ Reject invalid ending types
- ✅ Format validation errors properly

#### Game State Updater (`gameStateUpdater.test.ts`)
- ✅ Add/remove inventory items
- ✅ Prevent duplicate item IDs (robustness fix)
- ✅ Change location (only to valid locations)
- ✅ Update NPC attitudes and relationships
- ✅ Add new NPCs to game world
- ✅ Update story progress and threads
- ✅ Mark game as finished on ending
- ✅ Increment turn index

#### LLM Request Builder (`llmRequestBuilder.test.ts`)
- ✅ Build state summary with all required fields
- ✅ Filter out unimportant NPCs (optimize tokens)
- ✅ Include only important inventory items
- ✅ Build narrative summary from state
- ✅ Build complete LLM request with context
- ✅ Handle powerup usage
- ✅ Ensure deterministic requests (same input = same output)

### E2E Tests (Playwright)

#### Core Gameplay (`game.spec.ts`)
- ✅ Start new game and display intro
- ✅ Submit player action and receive response
- ✅ Display game state updates (turn counter)
- ✅ Save game to localStorage
- ✅ Load saved game on page reload
- ✅ Handle out-of-game input gracefully
- ✅ Show error messages on API failure
- ✅ Responsive on mobile/tablet/desktop
- ✅ Accessible form inputs and buttons

#### Advanced Gameplay (`gameplay.spec.ts`)
- ✅ Detect and extend dead-end narration
- ✅ Allow multi-turn gameplay without dead-ends
- ✅ Mark game as finished when ending is reached
- ✅ Reference NPCs in narration
- ✅ Show NPC attitudes that change
- ✅ Track inventory items through gameplay

## 0.4.2 Focus Areas

### Robustness (from potential_upgrades analysis)
1. **Runtime Validation**: Zod schema enforces LLM response format
   - File: `src/utils/llmValidation.ts`
   - Catches hallucinated fields early
   
2. **Safe State Updates**: Prevents corrupt state
   - No invalid location changes
   - No duplicate inventory items
   - File: `src/utils/gameStateUpdater.ts`

3. **Schema Compliance**: Response fields validated before use
   - Defaults for missing arrays
   - Type coercion for flags
   - File: Tests in `tests/unit/`

### Coverage Gaps Addressed
- ✅ API response parsing (unit tests)
- ✅ State transition integrity (unit tests)
- ✅ Multi-turn gameplay (E2E tests)
- ✅ Save/load persistence (E2E tests)
- ✅ Dead-end detection (E2E tests)
- ✅ Error handling (E2E tests)

## Running Tests

### All Tests
```bash
npm run test:all
# Runs: lint → build → unit tests → E2E tests
```

### Unit Tests Only
```bash
npm run test
# Runs Vitest for fast feedback
npm run test:ui  # Visual test runner
```

### E2E Tests
```bash
# Note: Requires server running (npm run dev in another terminal)
npm run test:e2e

# With UI
npm run test:e2e:ui

# Single browser
npx playwright test --project=chromium

# Debug mode
npx playwright test --debug
```

### Test Specific Suite
```bash
# Unit tests only
npx vitest tests/unit/llmValidation.test.ts

# E2E tests only
npx playwright test tests/e2e/game.spec.ts
```

## Generated Test Report

After running tests, a comprehensive HTML report is generated:
```
test-results/
├── report.html                 # Main test report
├── html/                       # Playwright HTML report
├── results.json               # Machine-readable results
└── junit.xml                  # CI-friendly XML format
```

Open `test-results/report.html` in a browser to view the report.

## CI/CD Integration

For GitHub Actions / GitLab CI:

```yaml
- name: Run tests
  run: npm run test:all

- name: Upload results
  if: always()
  uses: actions/upload-artifact@v3
  with:
    name: test-results
    path: test-results/
```

## Performance Targets

- **Unit Tests**: < 5 seconds
- **E2E Tests**: < 60 seconds (with parallel workers)
- **Full Suite**: < 90 seconds

## Debugging Failed Tests

### Unit Test Debugging
```bash
# Verbose output
npm run test -- --reporter=verbose

# Watch mode
npm run test -- --watch

# Single test
npm run test -- llmValidation.test.ts
```

### E2E Test Debugging
```bash
# Show browser UI
npm run test:e2e:ui

# Debug mode (opens inspector)
npx playwright test --debug

# Slow motion (500ms between actions)
npx playwright test --headed --slow-mo=500

# Generate trace for failed tests
npx playwright test --trace on
```

## Extending Tests

### Adding a Unit Test
1. Create `tests/unit/myFeature.test.ts`
2. Use Vitest pattern from existing tests
3. Import from `src/` as needed
4. Run: `npm run test`

### Adding an E2E Test
1. Create `tests/e2e/myFeature.spec.ts`
2. Use Playwright pattern from existing tests
3. Use `test.describe()` and `test()` blocks
4. Run: `npm run test:e2e` (with server running)

## Known Limitations

- E2E tests require running dev server (`npm run dev`)
- Playwright tests only run on browsers (not Node.js)
- Mock API in E2E tests returns fixed responses
- Performance tests not yet implemented

## Next Steps (v0.5)

- [ ] Add visual regression testing
- [ ] Implement performance benchmarks
- [ ] Add fuzzing tests for LLM response variations
- [ ] Integrate coverage reporting to CI
- [ ] Add Lighthouse (accessibility) automated tests
- [ ] Expand E2E with real LLM mock responses
