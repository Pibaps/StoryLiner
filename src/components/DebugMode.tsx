import { useEffect } from 'react';
import { Game } from './Game';
import { DebugConsole } from './DebugConsole';
import { debugLogger } from '../services/debugLogger';
import './DebugMode.css';

export const DebugMode = () => {
  useEffect(() => {
    // Enable debug logging when entering debug mode
    debugLogger.enable();
    
    return () => {
      // Keep it enabled even after unmount so logs persist
      // User can manually disable if needed
    };
  }, []);

  return (
    <div className="debug-mode">
      <div className="debug-banner">
        🐛 DEBUG MODE - All API calls are being logged
      </div>
      <div className="debug-layout">
        <div className="debug-game-panel">
          <Game />
        </div>
        <div className="debug-console-panel">
          <DebugConsole />
        </div>
      </div>
    </div>
  );
};
