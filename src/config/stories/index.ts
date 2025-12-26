import defaultStory from '../defaultStory.json';
import sourireProximite from '../sourire_proximite.json';

export type StoryEntry = {
  id: string;
  label: string;
  description: string;
  config: any;
};

export const stories: StoryEntry[] = [
  {
    id: (defaultStory as any).meta?.id || 'default_story',
    label: (defaultStory as any).meta?.label || 'Histoire par défaut',
    description: (defaultStory as any).meta?.description || 'Scénario générique',
    config: defaultStory,
  },
  {
    id: (sourireProximite as any).meta?.id,
    label: (sourireProximite as any).meta?.label,
    description: (sourireProximite as any).meta?.description,
    config: sourireProximite,
  },
];

export function getStoryById(id: string): any | null {
  const found = stories.find(s => s.id === id);
  return found ? found.config : null;
}
