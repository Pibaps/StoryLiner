import { useState, useEffect, useRef } from 'react';
import { debugLogger, DebugLogEntry } from '../services/debugLogger';
import './DebugConsole.css';

export const DebugConsole = () => {
  const [logs, setLogs] = useState<DebugLogEntry[]>([]);
  const [selectedLog, setSelectedLog] = useState<DebugLogEntry | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [autoScroll, setAutoScroll] = useState(true);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 768);
  const [showDetailSheet, setShowDetailSheet] = useState(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = debugLogger.subscribe(setLogs);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (autoScroll && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll]);

  // Mobile detection
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const filteredLogs = logs.filter(log => {
    if (filter === 'all') return true;
    if (filter === 'requests') return log.type === 'request';
    if (filter === 'responses') return log.type === 'response';
    if (filter === 'errors') return log.type === 'error';
    return log.category === filter;
  });

  const handleClear = () => {
    debugLogger.clear();
    setSelectedLog(null);
  };

  const handleExport = () => {
    const dataStr = debugLogger.exportLogs();
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `debug-logs-${new Date().toISOString()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportAll = () => {
    const allData = debugLogger.exportAllAsZip();
    const dataStr = JSON.stringify(allData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `storyliner-all-turns-${new Date().toISOString()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClearStorage = () => {
    if (confirm('Supprimer TOUS les logs sauvegardés ? Cette action est irréversible.')) {
      debugLogger.clearStorage();
      setSelectedLog(null);
    }
  };

  const handleCopyJson = (data: any) => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
  };

  const handleLogSelect = (log: DebugLogEntry) => {
    setSelectedLog(log);
    if (isMobile) {
      setShowDetailSheet(true);
    }
  };

  const getTypeColor = (type: DebugLogEntry['type']) => {
    switch (type) {
      case 'request': return '#3b82f6';
      case 'response': return '#10b981';
      case 'error': return '#ef4444';
      case 'info': return '#8b5cf6';
      default: return '#6b7280';
    }
  };

  const getCategoryLabel = (category: DebugLogEntry['category']) => {
    switch (category) {
      case 'main-turn': return '🎮 Main Turn';
      case 'summary': return '📝 Summary';
      case 'dead-end': return '⚠️ Dead-End';
      case 'other': return '🔧 Other';
      default: return category;
    }
  };

  return (
    <div className="debug-console">
      <div className="debug-header">
        <h2>🐛 Debug Console</h2>
        <div className="debug-controls">
          <select 
            value={filter} 
            onChange={(e) => setFilter(e.target.value)}
            className="debug-filter"
          >
            <option value="all">All</option>
            <option value="requests">Requests</option>
            <option value="responses">Responses</option>
            <option value="errors">Errors</option>
            <option value="main-turn">Main Turn</option>
            <option value="summary">Summary</option>
            <option value="dead-end">Dead-End</option>
          </select>
          
          <label className="debug-checkbox">
            <input 
              type="checkbox" 
              checked={autoScroll} 
              onChange={(e) => setAutoScroll(e.target.checked)}
            />
            Auto-scroll
          </label>

          <button onClick={handleClear} className="debug-btn debug-btn-clear">
            Clear
          </button>
          <button onClick={handleExport} className="debug-btn debug-btn-export">
            Export JSON
          </button>
          <button onClick={handleExportAll} className="debug-btn debug-btn-export">
            📦 Download All Turns
          </button>
          <button onClick={handleClearStorage} className="debug-btn debug-btn-danger">
            🗑️ Clear Storage
          </button>
        </div>
      </div>

      <div className="debug-info">
        <span>📊 {filteredLogs.length} logs</span>
        <span>💾 Logs are auto-saved in localStorage</span>
      </div>

      <div className="debug-content">
        <div className={`debug-logs-list ${isMobile ? 'mobile-full' : ''}`}>
          {filteredLogs.length === 0 ? (
            <div className="debug-empty">
              No logs yet. Interact with the game to see API calls.
            </div>
          ) : (
            filteredLogs.map((log, index) => (
              <div
                key={`${log.id}-${index}`}
                className={`debug-log-entry ${selectedLog === log ? 'selected' : ''}`}
                onClick={() => handleLogSelect(log)}
                style={{ borderLeftColor: getTypeColor(log.type) }}
              >
                <div className="debug-log-header">
                  <span className="debug-log-type" style={{ color: getTypeColor(log.type) }}>
                    {log.type.toUpperCase()}
                  </span>
                  <span className="debug-log-category">
                    {getCategoryLabel(log.category)}
                  </span>
                  {log.duration && (
                    <span className="debug-log-duration">
                      ⏱️ {log.duration}ms
                    </span>
                  )}
                </div>
                <div className="debug-log-title">{log.title}</div>
                <div className="debug-log-time">
                  {log.timestamp.toLocaleTimeString()}.{log.timestamp.getMilliseconds()}
                </div>
              </div>
            ))
          )}
          <div ref={logsEndRef} />
        </div>

        {/* Desktop detail pane */}
        {!isMobile && (
          <div className="debug-detail">
            {selectedLog ? (
              <>
                <div className="debug-detail-header">
                  <h3>{selectedLog.title}</h3>
                  <button 
                    onClick={() => handleCopyJson(selectedLog.data)}
                    className="debug-btn debug-btn-copy"
                  >
                    📋 Copy JSON
                  </button>
                </div>
                <div className="debug-detail-info">
                  <span><strong>Type:</strong> {selectedLog.type}</span>
                  <span><strong>Category:</strong> {getCategoryLabel(selectedLog.category)}</span>
                  <span><strong>Time:</strong> {selectedLog.timestamp.toLocaleString()}</span>
                  {selectedLog.duration && (
                    <span><strong>Duration:</strong> {selectedLog.duration}ms</span>
                  )}
                </div>
                <div className="debug-detail-content">
                  <pre>{JSON.stringify(selectedLog.data, null, 2)}</pre>
                </div>
              </>
            ) : (
              <div className="debug-detail-empty">
                Select a log entry to view details
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mobile detail sheet */}
      {isMobile && showDetailSheet && selectedLog && (
        <div className="debug-detail-sheet">
          <div className="debug-detail-sheet-header">
            <h3>{selectedLog.title}</h3>
            <button 
              onClick={() => setShowDetailSheet(false)}
              className="debug-btn debug-btn-close"
            >
              ✕
            </button>
          </div>
          <div className="debug-detail-sheet-content">
            <div className="debug-detail-info">
              <span><strong>Type:</strong> {selectedLog.type}</span>
              <span><strong>Category:</strong> {getCategoryLabel(selectedLog.category)}</span>
              <span><strong>Time:</strong> {selectedLog.timestamp.toLocaleString()}</span>
              {selectedLog.duration && (
                <span><strong>Duration:</strong> {selectedLog.duration}ms</span>
              )}
            </div>
            <div className="debug-detail-content">
              <pre>{JSON.stringify(selectedLog.data, null, 2)}</pre>
            </div>
            <button 
              onClick={() => handleCopyJson(selectedLog.data)}
              className="debug-btn debug-btn-copy debug-btn-full"
            >
              📋 Copy JSON
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
