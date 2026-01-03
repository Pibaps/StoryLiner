/**
 * Debug Logger Service
 * Captures and stores all API calls for debugging purposes
 */

export interface DebugLogEntry {
  id: string;
  timestamp: Date;
  type: 'request' | 'response' | 'error' | 'info';
  category: 'main-turn' | 'summary' | 'dead-end' | 'other';
  title: string;
  data: any;
  duration?: number;
}

class DebugLoggerService {
  private logs: DebugLogEntry[] = [];
  private listeners: Set<(logs: DebugLogEntry[]) => void> = new Set();
  private enabled = false;
  private requestStartTimes: Map<string, number> = new Map();

  enable() {
    this.enabled = true;
    console.log('[DebugLogger] Enabled');
  }

  disable() {
    this.enabled = false;
    console.log('[DebugLogger] Disabled');
  }

  isEnabled() {
    return this.enabled;
  }

  clear() {
    this.logs = [];
    this.notifyListeners();
  }

  subscribe(callback: (logs: DebugLogEntry[]) => void) {
    this.listeners.add(callback);
    // Immediately send current logs
    callback([...this.logs]);
    
    return () => {
      this.listeners.delete(callback);
    };
  }

  private notifyListeners() {
    this.listeners.forEach(listener => listener([...this.logs]));
  }

  logRequest(
    id: string,
    category: DebugLogEntry['category'],
    title: string,
    data: any
  ) {
    if (!this.enabled) return;

    this.requestStartTimes.set(id, Date.now());

    const entry: DebugLogEntry = {
      id,
      timestamp: new Date(),
      type: 'request',
      category,
      title,
      data: JSON.parse(JSON.stringify(data)), // Deep clone
    };

    this.logs.push(entry);
    this.notifyListeners();
  }

  logResponse(
    requestId: string,
    category: DebugLogEntry['category'],
    title: string,
    data: any
  ) {
    if (!this.enabled) return;

    const startTime = this.requestStartTimes.get(requestId);
    const duration = startTime ? Date.now() - startTime : undefined;
    this.requestStartTimes.delete(requestId);

    const entry: DebugLogEntry = {
      id: `${requestId}-response`,
      timestamp: new Date(),
      type: 'response',
      category,
      title,
      data: JSON.parse(JSON.stringify(data)), // Deep clone
      duration,
    };

    this.logs.push(entry);
    this.notifyListeners();
  }

  logError(
    id: string,
    category: DebugLogEntry['category'],
    title: string,
    error: any
  ) {
    if (!this.enabled) return;

    const entry: DebugLogEntry = {
      id,
      timestamp: new Date(),
      type: 'error',
      category,
      title,
      data: {
        message: error?.message || String(error),
        stack: error?.stack,
        raw: error,
      },
    };

    this.logs.push(entry);
    this.notifyListeners();
  }

  logInfo(
    id: string,
    category: DebugLogEntry['category'],
    title: string,
    message: string
  ) {
    if (!this.enabled) return;

    const entry: DebugLogEntry = {
      id,
      timestamp: new Date(),
      type: 'info',
      category,
      title,
      data: { message },
    };

    this.logs.push(entry);
    this.notifyListeners();
  }

  getLogs() {
    return [...this.logs];
  }

  exportLogs() {
    return JSON.stringify(this.logs, null, 2);
  }
}

export const debugLogger = new DebugLoggerService();
