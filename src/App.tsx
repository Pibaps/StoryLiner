import { useState, useEffect } from 'react';
import { Game } from './components/Game';
import { StoryMenu } from './components/StoryMenu';
import { useGame } from './hooks/useGame';
import { setCurrentStoryId } from './utils/saveManager';
import './index.css';

function App() {
  const { saveFile, startNewGameWithStoryId } = useGame();
  const [showMenu, setShowMenu] = useState<boolean>(false);

  useEffect(() => {
    setShowMenu(!saveFile);
  }, [saveFile]);

  if (showMenu) {
    return (
      <StoryMenu
        onSelect={(storyId) => {
          startNewGameWithStoryId(storyId);
          setShowMenu(false);
        }}
        onContinue={(storyId) => {
          setCurrentStoryId(storyId);
          setShowMenu(false);
        }}
      />
    );
  }

  return <Game onReturnToMenu={() => setShowMenu(true)} />;
}

export default App;
