import React, { useMemo, useRef, useState } from 'react';
import { stories } from '../config/stories/index';
import {
  hasSavedGameForStory,
  exportAllSaves,
  importAllSaves,
  deleteSaveForStory,
} from '../utils/saveManager';
import './Game.css';

interface StoryMenuProps {
  onSelect: (storyId: string) => void;
  onContinue?: (storyId: string) => void;
}

export const StoryMenu: React.FC<StoryMenuProps> = ({ onSelect, onContinue }) => {
  const [version, setVersion] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const savedMap = useMemo(() => {
    const m: Record<string, boolean> = {};
    stories.forEach((s) => (m[s.id] = hasSavedGameForStory(s.id)));
    return m;
  }, [version]);

  const triggerImport = () => fileRef.current?.click();

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      await importAllSaves(f);
      setVersion((v) => v + 1);
      alert('Sauvegardes importées.');
    } catch (err) {
      alert("Échec de l'import des sauvegardes.");
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="game-container">
      <main className="game-layout">
        <section className="narration-section" style={{ padding: 24 }}>
          <h2>Choisissez une histoire</h2>
          <div style={{ display: 'flex', gap: 12, margin: '12px 0 20px' }}>
            <button className="powerup-button" onClick={() => exportAllSaves()} title="Exporter toutes les sauvegardes">
              Exporter toutes les sauvegardes
            </button>
            <button className="powerup-button" onClick={triggerImport} title="Importer des sauvegardes">
              Importer des sauvegardes
            </button>
            <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }} onChange={handleImport} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
            {stories.map((s) => (
              <div
                key={s.id}
                style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: '0.75rem',
                  padding: 16,
                  textAlign: 'left',
                  backgroundColor: 'var(--bg-secondary)',
                }}
                title={s.description}
              >
                <div style={{ fontSize: '1.1rem', fontWeight: 600 }}>{s.label}</div>
                <div style={{ opacity: 0.8, marginTop: 6 }}>{s.description}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  {savedMap[s.id] ? (
                    <>
                      <button
                        className="powerup-button"
                        onClick={() => onContinue?.(s.id)}
                        title="Continuer la sauvegarde"
                      >
                        Continuer
                      </button>
                      <button
                        className="powerup-button"
                        onClick={() => onSelect(s.id)}
                        title="Commencer une nouvelle partie"
                      >
                        Nouvelle partie
                      </button>
                      <button
                        className="powerup-button"
                        onClick={() => {
                          deleteSaveForStory(s.id);
                          setVersion((v) => v + 1);
                        }}
                        title="Supprimer la sauvegarde"
                      >
                        Supprimer
                      </button>
                    </>
                  ) : (
                    <button className="powerup-button" onClick={() => onSelect(s.id)} title="Commencer">
                      Commencer
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
