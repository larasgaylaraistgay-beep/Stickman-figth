export type ArenaMapId = 'moonlit_dojo' | 'volcanic_forge' | 'storm_cathedral';

export interface ArenaMapDef {
  id: ArenaMapId;
  name: string;
  subtitle: string;
  imageUrl: string;
  groundTint: string;
  moteColor: string;
  moteDirection: 'up' | 'down' | 'float';
  fallbackGradient: [string, string];
}

export const ARENA_MAPS: ArenaMapDef[] = [
  {
    id: 'moonlit_dojo',
    name: 'Mondlicht-Tempel',
    subtitle: 'Nasser Schiefer · Laternenlicht',
    imageUrl: '/src/assets/images/arena_moonlit_dojo_1797264435138.jpg',
    groundTint: 'rgba(15, 23, 42, 0.35)',
    moteColor: 'rgba(186, 230, 253, 0.45)',
    moteDirection: 'float',
    fallbackGradient: ['#0F172A', '#1E293B'],
  },
  {
    id: 'volcanic_forge',
    name: 'Vulkan-Schmiede',
    subtitle: 'Obsidianbrücke · Glühende Lava',
    imageUrl: '/src/assets/images/arena_volcanic_forge_1797264436904.jpg',
    groundTint: 'rgba(24, 12, 8, 0.35)',
    moteColor: 'rgba(251, 146, 60, 0.72)',
    moteDirection: 'up',
    fallbackGradient: ['#1C0F0A', '#431407'],
  },
  {
    id: 'storm_cathedral',
    name: 'Sturm-Kathedrale',
    subtitle: 'Gewitterwolken · Regen-Marmor',
    imageUrl: '/src/assets/images/arena_storm_cathedral_1797264436304.jpg',
    groundTint: 'rgba(12, 18, 28, 0.35)',
    moteColor: 'rgba(203, 213, 225, 0.45)',
    moteDirection: 'down',
    fallbackGradient: ['#0F172A', '#334155'],
  },
];

export function getMapById(id: ArenaMapId): ArenaMapDef {
  return ARENA_MAPS.find((m) => m.id === id) ?? ARENA_MAPS[0];
}
