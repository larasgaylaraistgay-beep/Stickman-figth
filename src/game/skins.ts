import type { SkinDef, SkinId } from './types';

export const FIGHTER_SKINS: SkinDef[] = [
  {
    id: 'default',
    name: 'Standard-Stahl',
    subtitle: 'Klassischer Arena-Look',
    cost: 0,
    bodyColor: '#F1F5F9',
    secondaryLimbColor: '#CBD5E1',
    outlineColor: '#050810',
    eyeColor: '#4ADE80',
    glowColor: '#4ADE80',
  },
  {
    id: 'obsidian',
    name: 'Schatten-Obsidian',
    subtitle: 'Tiefschwarz mit Gold-Visier',
    cost: 100,
    bodyColor: '#1E293B',
    secondaryLimbColor: '#0F172A',
    outlineColor: '#FACC15',
    eyeColor: '#FACC15',
    glowColor: '#FACC15',
  },
  {
    id: 'crimson',
    name: 'Blut-Dämon',
    subtitle: 'Glühendes Rot & dunkle Kontur',
    cost: 180,
    bodyColor: '#FCA5A5',
    secondaryLimbColor: '#EF4444',
    outlineColor: '#7F1D1D',
    eyeColor: '#FEF08A',
    glowColor: '#EF4444',
  },
  {
    id: 'platinum',
    name: 'Cyber-Platin',
    subtitle: 'Chrom-Körper & Cyan-Kern',
    cost: 250,
    bodyColor: '#E2E8F0',
    secondaryLimbColor: '#94A3B8',
    outlineColor: '#0891B2',
    eyeColor: '#22D3EE',
    glowColor: '#22D3EE',
  },
  {
    id: 'emerald',
    name: 'Smaragd-Geist',
    subtitle: 'Spektrale Jade-Rüstung',
    cost: 320,
    bodyColor: '#86EFAC',
    secondaryLimbColor: '#34D399',
    outlineColor: '#064E3B',
    eyeColor: '#FFFFFF',
    glowColor: '#10B981',
  },
  {
    id: 'royal_gold',
    name: 'Königs-Gold',
    subtitle: 'Strahlender Champion-Skin',
    cost: 500,
    bodyColor: '#FEF08A',
    secondaryLimbColor: '#FBBF24',
    outlineColor: '#78350F',
    eyeColor: '#FFFFFF',
    glowColor: '#F59E0B',
  },
];

export function getSkinById(id: SkinId): SkinDef {
  return FIGHTER_SKINS.find((s) => s.id === id) ?? FIGHTER_SKINS[0];
}
