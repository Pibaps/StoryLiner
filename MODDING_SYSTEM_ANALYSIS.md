# 📝 Analyse complète : Système de Modding StoryLiner

**Version du moteur**: 0.6.0  
**Date d'analyse**: 30 décembre 2025  
**Objectif**: Permettre aux modders de créer et partager des histoires custom via une interface web

---

## 🎯 Vue d'ensemble

### Architecture actuelle
- **Frontend**: React + Vite (SPA statique)
- **Stockage**: localStorage (client-side uniquement)
- **Stories**: 2 histoires hardcodées en JSON (`defaultStory.json`, `sourire_proximite.json`)
- **Chargement**: Import statique dans `stories/index.ts`
- **Pas de backend**: Application 100% côté client

### Vision du système de modding
Un écosystème permettant à des modders de créer des histoires complètes (personnages, lieux, narration) via une interface dédiée, avec validation par admin avant publication pour tous les joueurs.

---

## 📋 Liste exhaustive des composants nécessaires

## 1. 🔐 Système d'authentification

### 1.1 Gestion des comptes modders
- **Service d'authentification** (Firebase Auth, Auth0, Supabase Auth, ou custom)
  - Inscription modder (email + mot de passe)
  - Connexion sécurisée
  - Vérification email
  - Reset de mot de passe
  - Sessions persistantes (JWT tokens)

- **Rôles & permissions**
  ```typescript
  type UserRole = 'player' | 'modder' | 'admin';
  
  interface User {
    id: string;
    email: string;
    username: string;
    role: UserRole;
    created_at: string;
    verified: boolean;
    banned: boolean;
  }
  ```

- **Système de demande d'accès modder**
  - Les joueurs peuvent demander à devenir modders
  - Admin approuve/rejette les demandes
  - Email de notification automatique

### 1.2 Panel admin
- Dashboard de gestion des comptes
- Liste des demandes de modding en attente
- Bannir/débannir des modders
- Voir l'historique des actions (audit log)
- Stats: nombre de modders, histoires créées, etc.

---

## 2. 🗄️ Backend & Base de données

### 2.1 Architecture recommandée

**Option A: Supabase (recommandé pour MVP)**
- **Avantages**: 
  - Backend-as-a-Service (BaaS)
  - PostgreSQL inclus
  - Auth intégré
  - Storage pour assets
  - Real-time subscriptions
  - SDK TypeScript natif
  - Tier gratuit généreux
- **Inconvénients**: 
  - Vendor lock-in partiel
  - Moins de contrôle sur l'infrastructure

**Option B: Backend custom (Node.js/Express + PostgreSQL)**
- **Avantages**:
  - Contrôle total
  - Déploiement flexible
  - Pas de vendor lock-in
- **Inconvénients**:
  - Plus de code à maintenir
  - Coûts d'hébergement dès le début

**Option C: Firebase (alternative)**
- **Avantages**:
  - Très rapide à mettre en place
  - Auth + Firestore + Storage intégrés
- **Inconvénients**:
  - NoSQL (moins flexible pour queries complexes)
  - Coûts élevés à grande échelle

### 2.2 Schema de base de données

```sql
-- Table des utilisateurs
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  username VARCHAR(50) UNIQUE NOT NULL,
  role VARCHAR(20) DEFAULT 'player',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  verified BOOLEAN DEFAULT FALSE,
  banned BOOLEAN DEFAULT FALSE
);

-- Table des demandes de modding
CREATE TABLE modder_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  motivation TEXT,
  portfolio_links TEXT[],
  status VARCHAR(20) DEFAULT 'pending', -- pending, approved, rejected
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table des histoires (stocke le JSON complet)
CREATE TABLE stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Metadata
  story_id VARCHAR(100) UNIQUE NOT NULL, -- meta.id du JSON
  title VARCHAR(200) NOT NULL,           -- meta.label
  description TEXT,                       -- meta.description
  author_id UUID REFERENCES users(id),
  
  -- Contenu
  config JSONB NOT NULL,                 -- Le StoryConfig complet en JSON
  
  -- Versioning
  version INTEGER DEFAULT 1,
  parent_story_id UUID REFERENCES stories(id), -- Pour les forks/modifications
  
  -- Validation
  status VARCHAR(20) DEFAULT 'draft',    -- draft, pending_review, approved, rejected, archived
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  
  -- Stats
  plays_count INTEGER DEFAULT 0,
  average_rating DECIMAL(3,2),
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

-- Table des tags (pour catégorisation)
CREATE TABLE story_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID REFERENCES stories(id) ON DELETE CASCADE,
  tag VARCHAR(50) NOT NULL,
  UNIQUE(story_id, tag)
);

-- Table des ratings (notes utilisateurs)
CREATE TABLE story_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID REFERENCES stories(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  review TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(story_id, user_id)
);

-- Table des reports (signalements)
CREATE TABLE story_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID REFERENCES stories(id),
  reporter_id UUID REFERENCES users(id),
  reason VARCHAR(100),
  description TEXT,
  status VARCHAR(20) DEFAULT 'pending',
  reviewed_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table d'audit (logs des actions admin)
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES users(id),
  action VARCHAR(50),  -- approve_story, ban_user, delete_story, etc.
  target_type VARCHAR(50), -- story, user, request
  target_id UUID,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index pour performance
CREATE INDEX idx_stories_author ON stories(author_id);
CREATE INDEX idx_stories_status ON stories(status);
CREATE INDEX idx_stories_published ON stories(published_at) WHERE status = 'approved';
CREATE INDEX idx_story_tags_tag ON story_tags(tag);
```

### 2.3 API Endpoints nécessaires

#### Auth endpoints
```
POST   /api/auth/register           - Inscription
POST   /api/auth/login              - Connexion
POST   /api/auth/logout             - Déconnexion
POST   /api/auth/reset-password     - Reset password
GET    /api/auth/me                 - Infos utilisateur actuel
```

#### Modder requests
```
POST   /api/modder-requests         - Demander statut modder
GET    /api/modder-requests         - Liste des demandes (admin)
PATCH  /api/modder-requests/:id     - Approuver/rejeter (admin)
```

#### Stories (public - lecture seule pour joueurs)
```
GET    /api/stories                 - Liste des histoires approuvées
GET    /api/stories/:id             - Détails d'une histoire
GET    /api/stories/:id/config      - Télécharger le JSON complet
POST   /api/stories/:id/rating      - Noter une histoire
GET    /api/stories/:id/stats       - Stats (plays, ratings)
POST   /api/stories/:id/report      - Signaler une histoire
```

#### Stories (modder - CRUD)
```
GET    /api/my-stories              - Mes histoires (modder)
POST   /api/my-stories              - Créer une histoire (modder)
GET    /api/my-stories/:id          - Détails de mon histoire
PUT    /api/my-stories/:id          - Modifier mon histoire
DELETE /api/my-stories/:id          - Supprimer mon histoire
POST   /api/my-stories/:id/submit   - Soumettre pour review
POST   /api/my-stories/:id/validate - Valider le JSON (test syntax)
```

#### Stories (admin - modération)
```
GET    /api/admin/stories/pending   - Histoires en attente de review
PATCH  /api/admin/stories/:id       - Approuver/rejeter une histoire
DELETE /api/admin/stories/:id       - Supprimer une histoire (force)
GET    /api/admin/reports           - Signalements en attente
PATCH  /api/admin/reports/:id       - Traiter un signalement
```

#### Users (admin)
```
GET    /api/admin/users             - Liste des utilisateurs
PATCH  /api/admin/users/:id         - Modifier rôle/status
GET    /api/admin/audit-logs        - Logs d'audit
```

---

## 3. 🖥️ Interface Modder (Frontend)

### 3.1 Nouvelle section du site

Ajouter un mode "Modder" accessible via `/modding` :

```
StoryLiner/
├── / (jeu normal - mode joueur)
├── /modding (dashboard modder)
│   ├── /modding/stories (mes histoires)
│   ├── /modding/editor/:id (éditeur d'histoire)
│   └── /modding/profile (mon profil modder)
└── /admin (panel admin - si role = admin)
```

### 3.2 Éditeur d'histoire (Story Editor)

Interface en plusieurs étapes (wizard) :

#### Étape 1: Informations générales
```typescript
interface StoryMetadataForm {
  title: string;              // meta.label
  description: string;        // meta.description (textarea)
  recommended_length: 'short' | 'medium' | 'long';
  tags: string[];             // Pour filtrage
  cover_image?: File;         // Image de couverture (optionnel)
}
```

#### Étape 2: Personnage principal
```typescript
interface PlayerForm {
  name: string;               // initial_player.name
  role: string;               // initial_player.role
  traits: string[];           // Array de traits
}
```

#### Étape 3: Lieux (Locations)
Interface de liste avec CRUD :
- Ajouter/supprimer des lieux
- Formulaire par lieu :
  ```typescript
  {
    id: string;               // Auto-généré ou slugifié du label
    label: string;
    tags: string[];
    importance: 'high' | 'medium' | 'low';
    danger_level: 'low' | 'medium' | 'high' | 'lethal';
    type: 'indoor' | 'outdoor' | 'institution' | 'wilderness';
    visited_at_start: boolean;
  }
  ```

#### Étape 4: Personnages (NPCs)
Interface de liste avec CRUD :
- Ajouter/supprimer des PNJ
- Formulaire par PNJ :
  ```typescript
  {
    id: string;
    name: string;
    role: string;
    importance: 'main' | 'side' | 'minor';
    attitude: string;         // Textarea libre
    relationship_to_player: string;
    start_location_id: string; // Dropdown des lieux créés
    tags: string[];
  }
  ```

#### Étape 5: Histoire & Objectifs
```typescript
{
  main_objective: string;     // Textarea
  initial_open_threads: string[]; // Liste de fils narratifs
}
```

#### Étape 6: Briefing du joueur (PlayerBriefing)
```typescript
{
  identity: string;
  function: string;
  motivation_axes: string[];
  red_lines: string[];
  tensions: string[];
  situation_context: string[];
  initial_leads: string[];
  initial_inventory: Array<{
    id: string;
    label: string;
    desc: string;
  }>;
}
```

#### Étape 7: Scène d'ouverture
```typescript
{
  timestamp: string;          // Ex: "Aujourd'hui, 14h15"
  location_id: string;        // Dropdown
  beats: string[];            // Liste de points narratifs
  npc_dialogue_seed: string[]; // Dialogues d'ouverture
}
```

#### Étape 8: Narrative Summary (tour 0)
```typescript
{
  current_narrative_summary: string[]; // 6 paragraphes
}
```

#### Étape 9: Prompts IA (avancé)
```typescript
{
  prompt_pack?: {
    system_prompt: string;    // Instructions générales pour l'IA
    user_prompt: string;      // Instructions pour chaque tour
  }
}
```

#### Étape 10: Champs custom (extensibilité)
- Interface JSON brut (Monaco Editor ou textarea)
- Permet d'ajouter des champs non-prévus
- Validation JSON en temps réel
- Warning si champs inconnus (mais acceptés)

### 3.3 Features de l'éditeur

- **Auto-save** : Sauvegarde automatique toutes les 30 secondes en draft
- **Prévisualisation** : Tester l'histoire en mode local avant soumission
- **Validation** : Vérifier la syntaxe JSON et les champs obligatoires
- **Import/Export** : Importer un JSON existant, exporter pour backup
- **Versioning** : Garder un historique des versions (optionnel v2)

### 3.4 Dashboard Modder

Page `/modding/stories` affichant :
- Liste de mes histoires (draft, pending_review, approved, rejected)
- Statut de chaque histoire (badges colorés)
- Stats : plays, ratings moyens
- Actions : Éditer, Dupliquer, Supprimer, Soumettre pour review

---

## 4. 🛡️ Panel Admin

### 4.1 Dashboard Admin (`/admin`)

Vue d'ensemble :
- **Statistiques** :
  - Nombre total d'histoires (par statut)
  - Nombre de modders actifs
  - Demandes de modding en attente
  - Signalements non traités
  
- **Actions rapides** :
  - Approuver les histoires en attente
  - Traiter les signalements
  - Gérer les comptes

### 4.2 Section "Modder Requests"

Liste tabulaire des demandes avec :
- Nom du demandeur
- Email
- Motivation (expandable)
- Portfolio links
- Date de demande
- Actions : Approuver / Rejeter

### 4.3 Section "Stories Review"

Liste des histoires `pending_review` avec :
- Titre
- Auteur
- Date de soumission
- Preview : ouvrir l'éditeur en mode lecture seule
- **Actions** :
  - ✅ Approuver (publie l'histoire pour tous)
  - ❌ Rejeter (avec raison écrite envoyée au modder)
  - 📝 Demander modifications (retour en draft)

### 4.4 Section "Published Stories"

Gestion des histoires déjà publiées :
- Liste avec filtres (date, auteur, tags, rating)
- Actions : Archiver, Supprimer (avec confirmation)
- Voir les stats détaillées

### 4.5 Section "Reports"

Signalements utilisateurs :
- Histoire signalée
- Raison (contenu inapproprié, bug, etc.)
- Description
- Actions : Ignorer / Archiver l'histoire / Bannir l'auteur

### 4.6 Section "Users Management"

Liste des utilisateurs avec :
- Filtres (rôle, banni, vérifié)
- Actions : Changer rôle, Bannir/Débannir, Voir historique

### 4.7 Audit Logs

Journal de toutes les actions admin :
- Qui a fait quoi quand
- Filtrable par admin, action, date

---

## 5. 🔧 Modifications du code actuel

### 5.1 Frontend (StoryLiner)

#### Nouveau système de chargement des stories

**Actuellement** (`stories/index.ts`) :
```typescript
import defaultStory from '../defaultStory.json';
import sourireProximite from '../sourire_proximite.json';

export const stories: StoryEntry[] = [
  { id: defaultStory.meta.id, label: defaultStory.meta.label, ... },
  { id: sourireProximite.meta.id, ... }
];
```

**Avec modding** :
```typescript
// stories/index.ts
export const BUILTIN_STORIES: StoryEntry[] = [
  { id: 'default_story', ... }, // Stories hardcodées
  { id: 'sourire_proximite', ... }
];

// Nouvelle fonction pour fetch les stories depuis l'API
export async function fetchAllStories(): Promise<StoryEntry[]> {
  try {
    const response = await fetch('/api/stories');
    const remoteStories = await response.json();
    return [...BUILTIN_STORIES, ...remoteStories];
  } catch (error) {
    console.warn('Failed to load remote stories, using builtin only');
    return BUILTIN_STORIES;
  }
}

export async function getStoryConfigById(id: string): Promise<StoryConfig | null> {
  // Check builtin first
  const builtin = BUILTIN_STORIES.find(s => s.id === id);
  if (builtin) return builtin.config;
  
  // Fetch from API
  try {
    const response = await fetch(`/api/stories/${id}/config`);
    return await response.json();
  } catch {
    return null;
  }
}
```

#### Modification du StoryMenu

```typescript
// components/StoryMenu.tsx
const [stories, setStories] = useState<StoryEntry[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  fetchAllStories().then(setStories).finally(() => setLoading(false));
}, []);
```

#### Ajout de routes

```typescript
// App.tsx ou router
<Routes>
  <Route path="/" element={<Game />} />
  <Route path="/modding" element={<ModderDashboard />} />
  <Route path="/modding/editor/:id?" element={<StoryEditor />} />
  <Route path="/admin" element={<AdminPanel />} />
</Routes>
```

### 5.2 Types TypeScript à ajouter

```typescript
// types/modding.ts
export interface ModderRequest {
  id: string;
  user_id: string;
  motivation: string;
  portfolio_links: string[];
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
}

export interface StoryDraft extends StoryConfig {
  id: string;
  author_id: string;
  status: 'draft' | 'pending_review' | 'approved' | 'rejected' | 'archived';
  version: number;
  reviewed_by?: string;
  rejection_reason?: string;
  created_at: string;
  updated_at: string;
  published_at?: string;
}

export interface StoryReport {
  id: string;
  story_id: string;
  reporter_id: string;
  reason: string;
  description: string;
  status: 'pending' | 'resolved' | 'ignored';
  created_at: string;
}
```

### 5.3 Validation du StoryConfig

Ajouter un validateur Zod pour garantir la structure :

```typescript
// utils/storyConfigValidator.ts
import { z } from 'zod';

const LocationSchema = z.object({
  id: z.string(),
  label: z.string(),
  tags: z.array(z.string()),
  importance: z.enum(['high', 'medium', 'low']),
  danger_level: z.enum(['low', 'medium', 'high', 'lethal']),
  type: z.enum(['indoor', 'outdoor', 'institution', 'wilderness']),
  visited_at_start: z.boolean(),
});

const NPCSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  importance: z.enum(['main', 'side', 'minor']),
  attitude: z.string(),
  relationship_to_player: z.string(),
  start_location_id: z.string().nullable(),
  tags: z.array(z.string()),
});

const StoryConfigSchema = z.object({
  meta: z.object({
    id: z.string(),
    label: z.string(),
    description: z.string(),
    recommended_length: z.enum(['short', 'medium', 'long']),
  }),
  initial_player: z.object({
    name: z.string(),
    role: z.string(),
    traits: z.array(z.string()),
  }),
  locations: z.array(LocationSchema).min(1),
  npcs: z.array(NPCSchema),
  main_objective: z.string(),
  initial_open_threads: z.array(z.string()),
  // ... autres champs
}).passthrough(); // Autorise les champs supplémentaires

export function validateStoryConfig(config: unknown): { 
  valid: boolean; 
  errors?: string[]; 
  config?: StoryConfig;
} {
  const result = StoryConfigSchema.safeParse(config);
  if (result.success) {
    return { valid: true, config: result.data as StoryConfig };
  } else {
    return { 
      valid: false, 
      errors: result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`)
    };
  }
}
```

---

## 6. 🚀 Déploiement & Infrastructure

### 6.1 Frontend (SPA React)

**Options de déploiement** :
- **Vercel** (recommandé) : Gratuit, CDN global, auto-deploy depuis Git
- **Netlify** : Alternative similaire
- **Cloudflare Pages** : Plus technique mais très performant
- **GitHub Pages** : Gratuit mais moins de features

**Configuration** :
- Build : `npm run build` → `dist/`
- Variables d'environnement : `VITE_API_URL=https://api.storyliner.app`

### 6.2 Backend API

**Options** :
- **Vercel Serverless Functions** : Si backend léger (API routes)
- **Railway / Render** : Hébergement Node.js avec PostgreSQL
- **Fly.io** : Conteneurs Docker (très flexible)
- **AWS Amplify / Google Cloud Run** : Plus robuste mais complexe

**Stack recommandée pour MVP** :
- Frontend : Vercel
- Backend : Railway (Node.js + PostgreSQL)
- Auth : Supabase Auth (gratuit)
- Storage : Supabase Storage (pour images de couverture)

### 6.3 Base de données

- **Supabase** : PostgreSQL hébergé (tier gratuit : 500MB, 2GB bandwidth)
- **Railway PostgreSQL** : $5/mois
- **Neon** : PostgreSQL serverless (tier gratuit)

### 6.4 Coûts estimés (démarrage)

| Service | Coût mensuel |
|---------|--------------|
| Frontend (Vercel) | Gratuit |
| Backend (Railway) | $5-10 |
| Database (Supabase) | Gratuit → $25/mois |
| Auth (Supabase) | Inclus |
| Storage | $0.021/GB/mois |
| **Total MVP** | **~$5-10/mois** |

---

## 7. ✅ Checklist de développement

### Phase 1: Infrastructure (2-3 semaines)
- [ ] Choisir stack backend (recommandation : Supabase)
- [ ] Setup base de données (schema SQL)
- [ ] Setup authentification (Supabase Auth ou custom)
- [ ] Créer API endpoints de base (auth, stories CRUD)
- [ ] Déployer backend (Railway ou Fly.io)
- [ ] Configurer CORS et variables d'env

### Phase 2: Interface Modder (3-4 semaines)
- [ ] Créer layout `/modding` avec navigation
- [ ] Implémenter formulaire d'inscription modder
- [ ] Builder Story Editor (wizard multi-étapes)
- [ ] Système d'auto-save (draft)
- [ ] Prévisualisation histoire locale
- [ ] Validation Zod du StoryConfig
- [ ] Import/Export JSON
- [ ] Dashboard "Mes histoires"
- [ ] Système de soumission pour review

### Phase 3: Panel Admin (2 semaines)
- [ ] Layout admin avec sections
- [ ] Dashboard stats & overview
- [ ] Gestion des demandes modder
- [ ] Review des histoires (approuver/rejeter)
- [ ] Gestion des users (ban, role change)
- [ ] Traitement des signalements
- [ ] Audit logs
- [ ] Emails de notification (Nodemailer ou SendGrid)

### Phase 4: Intégration côté joueur (1 semaine)
- [ ] Modifier `stories/index.ts` pour fetch depuis API
- [ ] Afficher stories buildins + remote dans StoryMenu
- [ ] Caching local des stories téléchargées
- [ ] Système de rating (étoiles)
- [ ] Système de signalement
- [ ] Filtres & recherche par tags

### Phase 5: Tests & Déploiement (1-2 semaines)
- [ ] Tests unitaires (validation, API)
- [ ] Tests E2E (Playwright sur workflows modder)
- [ ] Test de sécurité (injection, XSS)
- [ ] Optimisation performance (lazy loading, CDN)
- [ ] Documentation modder (guide de création)
- [ ] Déploiement production
- [ ] Monitoring (Sentry, LogRocket)

### Phase 6: Features avancées (post-MVP)
- [ ] Versioning des histoires (v1, v2...)
- [ ] Fork d'histoires (remix)
- [ ] Collections/séries d'histoires
- [ ] Système de commentaires
- [ ] Classements (top rated, trending)
- [ ] Achievements pour modders
- [ ] Thèmes visuels custom par histoire
- [ ] Marketplace (histoires payantes ?)

---

## 8. 🛡️ Sécurité & Modération

### 8.1 Sécurité technique

- **Authentification** :
  - JWT tokens avec expiration
  - Refresh tokens pour sessions longues
  - Rate limiting sur login (éviter brute force)
  
- **Autorisation** :
  - Middleware vérifiant le rôle (modder/admin)
  - Les modders ne peuvent modifier que leurs propres histoires
  - Les admins ont accès à tout
  
- **Validation** :
  - Toutes les entrées validées côté backend (Zod)
  - Sanitization des inputs (éviter XSS)
  - Size limits sur JSON (max 5MB par exemple)
  
- **Rate limiting** :
  - Max 100 requêtes/minute par IP
  - Max 10 créations d'histoire/jour par modder
  
- **Protection CSRF** :
  - Tokens CSRF pour mutations
  - SameSite cookies

### 8.2 Modération du contenu

- **Review obligatoire** : Toute histoire doit être approuvée par admin avant publication
  
- **Guidelines modder** :
  - Pas de contenu haineux, violent, sexuel explicite
  - Respect des droits d'auteur (pas d'histoires copiant d'autres œuvres)
  - Langage approprié
  
- **Système de flags automatiques** :
  - Détection de mots-clés interdits dans narration/descriptions
  - Alert admin si détecté
  
- **Reports utilisateurs** :
  - Bouton "Signaler" sur chaque histoire
  - Admin traite les signalements
  
- **Sanctions** :
  - Avertissement → suspension temporaire → ban permanent
  - Historique conservé dans audit logs

### 8.3 Gestion des données

- **RGPD** (si Europe) :
  - Consentement explicite pour cookies
  - Droit à l'oubli (supprimer compte = anonymiser histoires)
  - Export des données utilisateur
  
- **Backups** :
  - Base de données sauvegardée quotidiennement
  - Rétention 30 jours
  
- **Propriété intellectuelle** :
  - Les modders gardent les droits sur leurs histoires
  - StoryLiner a licence d'utilisation pour hébergement
  - Clause dans CGU

---

## 9. 📊 Métriques & Analytics

### 9.1 Métriques modders

Pour chaque histoire :
- Nombre de parties jouées
- Rating moyen (1-5 étoiles)
- Nombre de ratings
- Taux de complétion (% joueurs arrivant à la fin)
- Durée moyenne de partie
- Taux de rebond (% joueurs quittant au tour 1)

### 9.2 Métriques globales

- Nombre d'histoires publiées
- Nombre de modders actifs
- Histoires les plus jouées (classement)
- Temps de review moyen par admin
- Taux d'approbation des histoires

### 9.3 Outils

- **Posthog** (gratuit) : Analytics pour SPA
- **Mixpanel** : Events tracking
- **Custom** : Logs dans la DB

---

## 10. 🎨 UX/UI Considerations

### 10.1 Story Editor

- **Interface progressive** : Wizard step-by-step (moins intimidant)
- **Tooltips explicatifs** : Info icons pour chaque champ
- **Exemples inline** : Placeholder avec exemples concrets
- **Validation en temps réel** : Erreurs affichées immédiatement
- **Undo/Redo** : Historique des modifications
- **Preview mode** : Voir le rendu côté joueur

### 10.2 StoryMenu (joueurs)

- **Filtres** : Par tags, durée, rating
- **Search bar** : Recherche par titre/description
- **Tri** : Plus récent, mieux noté, plus joué
- **Cards visuelles** : Thumbnails, auteur, rating
- **Badges** : "Nouvelle", "Populaire", "Recommandée"

### 10.3 Admin Panel

- **Dashboard clair** : Stats en haut, actions rapides
- **Notifications** : Badge pour actions en attente
- **Filtres puissants** : Multi-critères
- **Actions en bulk** : Sélectionner plusieurs items
- **Confirmation modals** : Éviter suppressions accidentelles

---

## 11. 📄 Documentation nécessaire

### 11.1 Pour les modders

- **Guide de création** :
  - Philosophie du moteur (narratif, IA-driven)
  - Structure d'une histoire (schéma complet)
  - Best practices (nombre de PNJ, longueur, etc.)
  - Exemples annotés
  
- **Référence API** :
  - Liste complète des champs StoryConfig
  - Types & contraintes
  - Champs obligatoires vs optionnels
  - Champs custom (extensibilité)
  
- **Tutoriel vidéo** :
  - Créer sa première histoire step-by-step
  - Cas d'usage avancés

### 11.2 Pour les admins

- **Manuel de modération** :
  - Critères d'approbation
  - Comment rejeter (avec feedback constructif)
  - Gestion des signalements
  - Procédure de ban

### 11.3 Technique (développeurs)

- **API documentation** : Swagger/OpenAPI pour tous les endpoints
- **Architecture diagram** : Schéma du système complet
- **Setup guide** : Comment déployer le backend

---

## 12. 🔮 Extensions futures (post-MVP)

### 12.1 Features communautaires

- **Forums** : Discussion par histoire
- **Workshop Steam-like** : Upvote/downvote, commentaires
- **Challenges thématiques** : Concours mensuels de création
- **Profils publics modders** : Portfolio, followers

### 12.2 Features gameplay

- **Mods visuels** : Custom CSS par histoire
- **Audio custom** : Upload musique d'ambiance
- **Branches narratives** : Fins multiples configurables
- **Items scriptés** : Logique custom sur objets (avancé)

### 12.3 Monétisation (optionnel)

- **Histoires premium** : Modders peuvent vendre (StoryLiner prend 30%)
- **Tips/donations** : Joueurs peuvent donner au modder
- **Abonnement Pro** : Features avancées pour modders (analytics détaillés, priorité review)

---

## 📝 Résumé: Ce qu'il faut pour le modding

### Obligatoire (MVP)

1. ✅ **Backend** : Node.js API + PostgreSQL (ou Supabase BaaS)
2. ✅ **Authentification** : Système de comptes avec rôles (modder/admin)
3. ✅ **Base de données** : Tables users, stories, modder_requests, ratings, reports
4. ✅ **API** : ~20 endpoints (auth, CRUD stories, admin)
5. ✅ **Story Editor** : Interface web multi-étapes pour créer histoires
6. ✅ **Panel Admin** : Review histoires, gérer users, modération
7. ✅ **Validation** : Schema Zod pour StoryConfig
8. ✅ **Déploiement** : Frontend (Vercel) + Backend (Railway/Fly.io)
9. ✅ **Sécurité** : JWT, rate limiting, sanitization, CORS
10. ✅ **Documentation** : Guide modder + référence API

### Recommandé (v1.1)

- 📧 Emails automatiques (notifications review)
- 📊 Analytics basiques (plays, ratings)
- 🖼️ Upload images de couverture
- 🔍 Recherche & filtres avancés
- 📱 Responsive design mobile

### Optionnel (v2.0+)

- Versioning histoires
- Fork/remix d'histoires
- Audio custom
- CSS custom par histoire
- Marketplace payant

---

## 💰 Budget & Timeline estimés

### Budget initial (MVP)

| Poste | Coût |
|-------|------|
| Hébergement (6 mois) | $30-60 |
| Domaine (.com) | $12/an |
| Email (SendGrid) | Gratuit (12k emails/mois) |
| Total MVP | **$50-80** |

### Timeline MVP (développeur solo expérimenté)

| Phase | Durée estimée |
|-------|---------------|
| Backend + Auth | 2-3 semaines |
| Story Editor | 3-4 semaines |
| Admin Panel | 2 semaines |
| Intégration joueur | 1 semaine |
| Tests & deploy | 1-2 semaines |
| **Total** | **9-12 semaines** (~2-3 mois) |

---

## 🎯 Recommandation finale

**Pour un MVP rapide et économique**, je recommande :

1. **Stack** : Supabase (backend + auth + DB) + Vercel (frontend)
   - Avantage : Moins de code à écrire, gratuit pour commencer
   
2. **Priorités** :
   - Phase 1-3 (Backend + Editor + Admin) en premier
   - Phase 4-5 après (intégration joueur)
   - Phase 6 bien plus tard (features avancées)
   
3. **Validation** :
   - Commencer par 5-10 beta modders pour tester l'editor
   - Itérer sur leurs retours avant ouverture publique
   
4. **Sécurité** :
   - Review manuelle obligatoire au début (pas de publish automatique)
   - Relaxer après quelques mois si communauté fiable

Le système de modding est **totalement faisable** et transformerait StoryLiner en plateforme communautaire. L'architecture que tu as en tête est correcte : backend + DB + comptes + validation admin. C'est un projet ambitieux mais cohérent avec la nature modulaire du moteur actuel (StoryConfig déjà bien structuré).

---

**Des questions ou précisions sur un point spécifique ?**
