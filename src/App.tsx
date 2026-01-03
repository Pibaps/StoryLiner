import { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Game } from './components/Game';
import { StoryMenu } from './components/StoryMenu';
import { DebugMode } from './components/DebugMode';
import { useGame } from './hooks/useGame';
import { setCurrentStoryId } from './utils/saveManager';
import { debugLogger } from './services/debugLogger';
import './index.css';

function App() {
  const { saveFile, startNewGameWithStoryId } = useGame();
  const [showMenu, setShowMenu] = useState<boolean>(false);

  // Enable debug logger globally to capture all API calls
  useEffect(() => {
    debugLogger.enable();
    console.log('[App] Debug logger enabled globally');
  }, []);

  useEffect(() => {
    setShowMenu(!saveFile);
  }, [saveFile]);

  const handleSelectStory = (storyId: string) => {
    startNewGameWithStoryId(storyId);
    setShowMenu(false);
  };

  const handleContinue = (storyId: string) => {
    setCurrentStoryId(storyId);
    setShowMenu(false);
  };

  const handleReturnToMenu = () => {
    setShowMenu(true);
  };

  return (
    <Routes>
      <Route 
        path="/" 
        element={
          showMenu ? (
            <StoryMenu
              onSelect={handleSelectStory}
              onContinue={handleContinue}
            />
          ) : (
            <Game onReturnToMenu={handleReturnToMenu} />
          )
        } 
      />
      <Route path="/debug" element={<DebugMode />} />
    </Routes>
  );
}

export default App;
