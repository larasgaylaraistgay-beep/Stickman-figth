import { getSkinById } from '../game/skins';
import type { ClassId, SkinDef } from '../game/types';

interface StickmanPreviewProps {
  classId: ClassId;
  color: string;
  skin?: SkinDef;
}

export function StickmanPreview({ classId, color, skin }: StickmanPreviewProps) {
  const s = skin ?? getSkinById('default');
  const heavy = classId === 'titan' || classId === 'warden';
  const limbW = heavy ? 5.5 : 4.5;

  return (
    <svg viewBox="0 0 120 110" className="h-24 w-28 shrink-0" aria-hidden="true">
      <ellipse cx="58" cy="100" rx="24" ry="4.5" fill="rgba(0,0,0,0.5)" />

      {(classId === 'titan' || classId === 'champion') && (
        <path
          d="M57 38 Q40 58 28 74 L48 70 Z"
          fill={classId === 'champion' ? 'rgba(202, 138, 4, 0.88)' : 'rgba(180, 83, 9, 0.85)'}
          stroke="#050810"
          strokeWidth="1.2"
        />
      )}
      {(classId === 'mage' || classId === 'reaper') && (
        <path
          d="M57 38 Q38 56 30 70 L49 64 Z"
          fill={classId === 'reaper' ? 'rgba(159, 18, 57, 0.82)' : 'rgba(107, 33, 168, 0.8)'}
        />
      )}

      {/* Legs */}
      <path
        d="M56 64 L44 82 L38 98 M56 64 L68 80 L74 98"
        stroke={s.outlineColor}
        strokeWidth={limbW + 3}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M56 64 L44 82 L38 98 M56 64 L68 80 L74 98"
        stroke={s.bodyColor}
        strokeWidth={limbW}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Back arm */}
      <path
        d="M58 38 L46 47 L38 51"
        stroke={s.secondaryLimbColor}
        strokeWidth={limbW * 0.9}
        strokeLinecap="round"
        fill="none"
      />

      {/* Torso */}
      <path
        d="M56 64 L59 36"
        stroke={s.outlineColor}
        strokeWidth={(heavy ? 6.5 : 5) + 3}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M56 64 L59 36"
        stroke={s.bodyColor}
        strokeWidth={heavy ? 6.5 : 5}
        strokeLinecap="round"
        fill="none"
      />
      <path d="M57 60 L58 41" stroke={color} strokeWidth="2.5" strokeLinecap="round" />

      {/* Head */}
      <circle
        cx="61"
        cy="23"
        r="10.5"
        fill="#090D16"
        stroke={s.bodyColor}
        strokeWidth={heavy ? 4 : 3.5}
      />
      <polygon points="62,21 69,19.5 67.5,23.5" fill={s.eyeColor} />

      {/* Headgear */}
      {(classId === 'assassin' || classId === 'monk') && (
        <>
          <path d="M53 20 Q40 17 29 24" stroke={color} strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M52 22 Q41 24 33 30" stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      )}
      {heavy && (
        <>
          <rect x="60" y="10" width="7" height="5" fill={color} rx="1" />
          <path d="M60 12 L48 9 L55 15 Z" fill={color} />
          <circle cx="59" cy="36" r="6" fill={color} stroke="#050810" strokeWidth="1.5" />
        </>
      )}
      {(classId === 'mage' || classId === 'reaper') && (
        <>
          <path d="M47 14 A15 15 0 0 0 47 32" stroke={color} strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <circle cx="43" cy="23" r="2.5" fill={color} />
        </>
      )}
      {classId === 'champion' && (
        <polygon points="53,13 56,5 61,11 65,5 68,13" fill={color} />
      )}
      {classId === 'brawler' && (
        <>
          <path d="M54 16 L43 8" stroke={color} strokeWidth="3" strokeLinecap="round" />
          <path d="M52 20 L40 17" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}

      {/* Front arm */}
      <path
        d="M59 38 L70 43 L80 42"
        stroke={s.outlineColor}
        strokeWidth={limbW + 3}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M59 38 L70 43 L80 42"
        stroke={s.bodyColor}
        strokeWidth={limbW}
        strokeLinecap="round"
        fill="none"
      />

      {/* Weapons */}
      {classId === 'assassin' && (
        <>
          <path d="M77 40 L80 45" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M79 42 Q96 36 111 31" stroke="#E0F2FE" strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
      {(classId === 'titan' || classId === 'champion') && (
        <>
          <path
            d="M78 43 L112 24"
            stroke={classId === 'champion' ? '#FEF08A' : '#CBD5E1'}
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <path d="M81 41 L106 27" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <path d="M79 34 L85 48" stroke={color} strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {classId === 'mage' && (
        <>
          <path d="M68 50 L102 28" stroke="#CBD5E1" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="105" cy="26" r="6" fill={color} />
          <circle cx="105" cy="26" r="2.2" fill="#FFFFFF" />
        </>
      )}
      {classId === 'monk' && (
        <>
          <path d="M64 49 L108 32" stroke="#E2E8F0" strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="64" cy="49" r="3.5" fill={color} />
          <circle cx="108" cy="32" r="3.5" fill={color} />
        </>
      )}
      {classId === 'reaper' && (
        <>
          <path d="M68 50 L104 28" stroke="#475569" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M102 27 Q114 40 94 49" stroke={color} strokeWidth="4" strokeLinecap="round" fill="none" />
        </>
      )}
      {classId === 'warden' && (
        <>
          <path d="M68 50 L108 26" stroke="#CBD5E1" strokeWidth="3.8" strokeLinecap="round" />
          <polygon points="96,30 107,17 112,26 101,37" fill={color} />
        </>
      )}
      {classId === 'brawler' && (
        <circle cx="82" cy="42" r="7" fill={color} stroke="#FECACA" strokeWidth="2" />
      )}
    </svg>
  );
}
