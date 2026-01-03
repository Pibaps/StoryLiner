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

const DEBUG_LOGS_STORAGE_KEY = 'storyliner_debug_logs';
const MAX_STORED_LOGS = 1000; // Limite pour éviter de saturer localStorage

class DebugLoggerService {
  private logs: DebugLogEntry[] = [];
  private listeners: Set<(logs: DebugLogEntry[]) => void> = new Set();
  private enabled = false;
  private requestStartTimes: Map<string, number> = new Map();

  constructor() {
    this.loadFromStorage();
  }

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

  private saveToStorage() {
    try {
      // Convertir les dates en strings pour JSON
      const serializedLogs = this.logs.map(log => ({
        ...log,
        timestamp: log.timestamp.toISOString(),
      }));
      
      // Limiter le nombre de logs pour éviter de saturer localStorage
      const logsToSave = serializedLogs.slice(-MAX_STORED_LOGS);
      
      localStorage.setItem(DEBUG_LOGS_STORAGE_KEY, JSON.stringify(logsToSave));
    } catch (error) {
      console.warn('[DebugLogger] Failed to save logs to storage:', error);
    }
  }

  private loadFromStorage() {
    try {
      const stored = localStorage.getItem(DEBUG_LOGS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Reconvertir les strings en dates
        this.logs = parsed.map((log: any) => ({
          ...log,
          timestamp: new Date(log.timestamp),
        }));
        console.log(`[DebugLogger] Loaded ${this.logs.length} logs from storage`);
      }
    } catch (error) {
      console.warn('[DebugLogger] Failed to load logs from storage:', error);
      this.logs = [];
    }
  }

  clear() {
    this.logs = [];
    this.saveToStorage();
    this.notifyListeners();
  }

  clearStorage() {
    localStorage.removeItem(DEBUG_LOGS_STORAGE_KEY);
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
    this.saveToStorage();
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
    this.saveToStorage();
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
    this.saveToStorage();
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
    this.saveToStorage();
    this.notifyListeners();
  }

  getLogs() {
    return [...this.logs];
  }

  exportLogs() {
    return JSON.stringify(this.logs, null, 2);
  }

  exportAllAsZip() {
    // Grouper les logs par tour (basé sur l'ID de requête)
    const turnGroups = new Map<string, DebugLogEntry[]>();
    
    this.logs.forEach(log => {
      // Extraire le numéro de tour de l'ID (format: turn-X-...)
      const match = log.id.match(/turn-(\d+)/);
      const turnKey = match ? `turn-${match[1]}` : 'other';
      
      if (!turnGroups.has(turnKey)) {
        turnGroups.set(turnKey, []);
      }
      turnGroups.get(turnKey)!.push(log);
    });

    // Créer un objet avec tous les JSON séparés
    const exportData: Record<string, any> = {};
    
    turnGroups.forEach((logs, turnKey) => {
      exportData[turnKey] = {
        metadata: {
          turnId: turnKey,
          logCount: logs.length,
          timeRange: {
            start: logs[0]?.timestamp,
            end: logs[logs.length - 1]?.timestamp,
          },
        },
        logs: logs.map(log => ({
          ...log,
          timestamp: log.timestamp.toISOString(),
        })),
      };
    });

    return exportData;
  }
}

export const debugLogger = new DebugLoggerService();
