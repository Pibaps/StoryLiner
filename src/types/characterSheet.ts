/**
 * Character Sheet View Model
 * 
 * Modèle de données stable pour la fiche personnage.
 * Structure immuable (mêmes sections, même ordre) à chaque tour.
 * Contenu 100% in-universe (pas d'instructions HRP).
 */

export type SheetSectionKey =
  | 'identite'        // Qui es-tu (nom, fonction, couverture)
  | 'profil'          // Traits/capacités/réputation perçue
  | 'motivations'     // Ce qui te pousse (lignes rouges, serments, instincts)
  | 'relations'       // Relations avec les PNJ
  | 'situation'       // Où tu es, contexte actuel
  | 'pistes'          // Fils narratifs actifs/opportunités
  | 'inventaire'      // Objets possédés
  | 'etat';           // Statut (tour, preuves collectées, progression)

export type LineTone = 'neutral' | 'warning' | 'success' | 'muted';

export interface SheetLine {
  label?: string;      // Label optionnel (ex: "Fonction:")
  value: string;       // Contenu (toujours in-universe)
  tone?: LineTone;     // Tonalité visuelle
  icon?: string;       // Emoji/icône optionnel
}

export interface SheetSection {
  key: SheetSectionKey;
  title: string;                    // Titre affiché (ex: "Identité & Couverture")
  icon?: string;                    // Icône de section
  lines: SheetLine[];               // Lignes de contenu
  updatedAtTurn?: number;           // Tour de dernière mise à jour
  emptyState?: string;              // Message si vide (ex: "Aucune piste confirmée")
  collapsed?: boolean;              // Peut être replié (futur)
}

export interface CharacterSheetVM {
  // En-tête
  title: string;                    // Nom du personnage
  subtitle?: string;                // Fonction/couverture in-universe
  turnIndex: number;                // Tour actuel
  
  // Sections (ordre stable)
  sections: Record<SheetSectionKey, SheetSection>;
  
  // Métadonnées UI
  hasUpdates?: boolean;             // Au moins une section a été mise à jour ce tour
  theme?: string;                   // Thème visuel (ex: 'journalist', 'detective')
}

/**
 * Registre de sections (ordre d'affichage)
 * Cet ordre est fixe et ne change jamais.
 */
export const SHEET_SECTION_ORDER: SheetSectionKey[] = [
  'identite',
  'profil',
  'motivations',
  'situation',
  'relations',
  'pistes',
  'inventaire',
  'etat',
];

/**
 * Configuration par défaut des sections
 * (titres, icônes, états vides)
 */
export const SHEET_SECTION_DEFAULTS: Record<SheetSectionKey, {
  title: string;
  icon: string;
  emptyState: string;
}> = {
  identite: {
    title: 'Identité & Couverture',
    icon: '🎭',
    emptyState: 'Identité non définie',
  },
  profil: {
    title: 'Profil & Réputation',
    icon: '⚡',
    emptyState: 'Aucun trait connu',
  },
  motivations: {
    title: 'Motivations & Tensions',
    icon: '🎯',
    emptyState: 'Aucune motivation définie',
  },
  relations: {
    title: 'Relations',
    icon: '🤝',
    emptyState: 'Aucun contact établi',
  },
  situation: {
    title: 'Situation actuelle',
    icon: '🧭',
    emptyState: 'Situation inconnue',
  },
  pistes: {
    title: 'Pistes & Opportunités',
    icon: '🧩',
    emptyState: 'Aucune piste active',
  },
  inventaire: {
    title: 'Inventaire',
    icon: '🧰',
    emptyState: 'Inventaire vide',
  },
  etat: {
    title: 'État & Progression',
    icon: '📊',
    emptyState: 'Aucune donnée',
  },
};
