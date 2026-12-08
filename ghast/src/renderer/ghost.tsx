import { useId } from 'react';

const BODY = 'M24 62C24 32 40 14 60 14s36 18 36 48v38c0 6-6 7-10 2l-6-7c-2-2.5-6-2.5-8 0l-6 7c-3 3.5-9 3.5-12 0l-6-7c-2-2.5-6-2.5-8 0l-6 7c-4 5-10 4-10-2Z';
const INK = '#1d2b4f';

export type Mood = 'happy' | 'curious' | 'proud' | 'sleepy' | 'wow';
export type Prop = 'camera' | 'pencil' | 'glass' | 'megaphone' | 'star' | 'cards' | 'wave';

/** The mark: the ghost in one colour, small enough for a menu bar. */
export const Mark = ({ size = 18 }: { size?: number }) => (
  <svg className="mark" width={size} height={size} viewBox="8 4 104 108" aria-hidden>
    <path fill="currentColor" fillRule="evenodd" d={`${BODY}M46 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20ZM74 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20Z`} />
  </svg>
);

/**
 * Ghast, the ghost who keeps your process. It has a face that says how
 * things are going and hands that hold what it's doing: a camera when it
 * keeps something, a pencil when it asks, a magnifying glass when it
 * compares, a megaphone when you tell the story.
 */
export function Ghost({ size = 96, mood = 'happy', prop, float = true }: { size?: number; mood?: Mood; prop?: Prop; float?: boolean }) {
  const clip = useId();
  const look = mood === 'curious' ? 3 : 0;
  const open = mood === 'happy' || mood === 'curious' || mood === 'wow';
  const holding = prop && prop !== 'wave';
  return (
    <svg className={`ghost ${float ? 'float' : ''} ${mood}`} width={size} height={size} viewBox="-14 -4 148 128" role="img" aria-label="Ghast">
      <defs><clipPath id={clip}><path d={BODY} /></clipPath></defs>
      <ellipse className="g-shadow" cx="60" cy="114" rx="27" ry="4.5" />
      <g className="g-all">
        {/* Left arm: down at the side, or up and waving. */}
        <ellipse className={prop === 'wave' ? 'g-wave' : ''} cx="21" cy={prop === 'wave' ? 56 : 76} rx="8" ry="11" fill="var(--g-deep)" transform={prop === 'wave' ? 'rotate(-28 21 62)' : 'rotate(18 21 76)'} />
        {/* Body: flat colour with a darker edge on the right and underneath. */}
        <path d={BODY} fill="var(--g-deep)" />
        <g clipPath={`url(#${clip})`}><circle cx="48" cy="46" r="60" fill="var(--g)" /><ellipse cx="60" cy="84" rx="22" ry="17" fill="#fff" opacity=".16" /></g>
        <path d="M35 57c0-19 9-31 22-33" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="5.5" strokeLinecap="round" />
        <ellipse cx="34" cy="70" rx="6.5" ry="4.2" fill="#ff86b8" opacity=".85" /><ellipse cx="86" cy="70" rx="6.5" ry="4.2" fill="#ff86b8" opacity=".85" />
        {open ? <g className="g-eyes">
          <ellipse cx="46" cy="53" rx="10" ry={mood === 'wow' ? 13 : 12} fill="#fff" /><ellipse cx="74" cy="53" rx="10" ry={mood === 'wow' ? 13 : 12} fill="#fff" />
          <ellipse cx={47 + look} cy="55" rx="5.6" ry="7" fill={INK} /><ellipse cx={75 + look} cy="55" rx="5.6" ry="7" fill={INK} />
          <circle cx={49.5 + look} cy="51.5" r="2.2" fill="#fff" /><circle cx={77.5 + look} cy="51.5" r="2.2" fill="#fff" />
        </g> : mood === 'proud'
          ? <path d="M37 57q9-12 18 0M65 57q9-12 18 0" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          : <path d="M37 54q9 8 18 0M65 54q9 8 18 0" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />}
        {mood === 'curious' && <path d="M66 38q8-5 16-1" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />}
        {mood === 'wow' ? <ellipse cx="60" cy="76" rx="6" ry="7.5" fill={INK} />
          : mood === 'curious' ? <ellipse cx="62" cy="75" rx="3.6" ry="4.2" fill={INK} />
          : mood === 'sleepy' ? <ellipse cx="60" cy="74" rx="3.5" ry="2.5" fill={INK} />
          : <g><path d="M49 69h22a11 11 0 0 1-22 0Z" fill={INK} /><path d="M54 76.5a7 5 0 0 1 12 0 11 11 0 0 1-12 0Z" fill="#ff86b8" /></g>}
        {/* Right arm, and what it holds. */}
        <ellipse cx="99" cy={holding ? 72 : 76} rx="8" ry="11" fill="var(--g-deep)" transform={holding ? 'rotate(-40 99 72)' : 'rotate(-18 99 76)'} />
        {prop === 'camera' && <g transform="translate(90 50) rotate(8)">
          <rect x="9" y="-5" width="12" height="7" rx="2.5" fill="#3a4a78" /><rect width="38" height="27" rx="7" fill="#ffc83d" /><rect y="19" width="38" height="8" rx="4" fill="#f0a91b" />
          <circle cx="19" cy="13" r="9.5" fill="#fff" /><circle cx="19" cy="13" r="6.5" fill={INK} /><circle cx="21.5" cy="10.5" r="2" fill="#fff" /><circle cx="32" cy="6" r="2" fill="#ff5a5a" />
        </g>}
        {prop === 'pencil' && <g transform="translate(98 34) rotate(24)">
          <rect width="11" height="40" rx="2" fill="#ffc83d" /><rect width="11" height="9" rx="3" fill="#ff86b8" /><rect y="8" width="11" height="4" fill="#cfd6e6" /><path d="M0 40h11l-5.5 11Z" fill="#f3d9b1" /><path d="M3.5 47h4l-2 4Z" fill={INK} />
        </g>}
        {prop === 'glass' && <g transform="translate(94 38)">
          <path d="M22 24l11 13" stroke="#3a4a78" strokeWidth="7" strokeLinecap="round" /><circle cx="14" cy="14" r="15" fill="#dff4ff" stroke="#ffc83d" strokeWidth="5.5" /><path d="M7 11q3-6 9-6" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </g>}
        {prop === 'megaphone' && <g transform="translate(92 44) rotate(-12)">
          <path d="M6 10l26-12v34L6 20Z" fill="#ff6fa8" /><path d="M24 2l8-4v34l-8-4Z" fill="#e24f8c" /><rect x="-2" y="9" width="10" height="12" rx="3" fill="#fff" /><path d="M38 6l6-4M40 15h7M38 24l6 4" stroke="#ffc83d" strokeWidth="3.5" strokeLinecap="round" />
        </g>}
        {prop === 'cards' && <g transform="translate(88 46)">
          <rect x="10" y="-2" width="26" height="32" rx="5" fill="#b89bff" transform="rotate(14 23 14)" /><rect x="2" y="0" width="26" height="32" rx="5" fill="#fff" stroke="#dfe6f5" strokeWidth="2" /><rect x="7" y="6" width="16" height="10" rx="2" fill="#ffc83d" /><rect x="7" y="20" width="12" height="3" rx="1.5" fill="#cfd6e6" />
        </g>}
        {prop === 'star' && <path className="g-spark" transform="translate(92 34)" fill="#ffc83d" stroke="#f0a91b" strokeWidth="2" strokeLinejoin="round" d="M18 0l5.5 11.5 12.5 1.5-9 9 2.5 12.5L18 28.5 6.5 34.5 9 22 0 13l12.5-1.5Z" />}
      </g>
      {(mood === 'wow' || mood === 'proud') && <path className="g-spark" fill="#ffc83d" d="M10 12l2.5 6.5L19 21l-6.5 2.5L10 30l-2.5-6.5L1 21l6.5-2.5ZM112 0l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" />}
      {mood === 'sleepy' && <g className="g-zzz" fill="var(--g-deep)" fontFamily="var(--serif)" fontWeight="700"><text x="96" y="30" fontSize="20">z</text><text x="110" y="16" fontSize="14">z</text></g>}
    </svg>
  );
}

/** Ghast saying something: the mascot with a speech bubble. */
export function Says({ mood, prop, size = 84, children }: { mood?: Mood; prop?: Prop; size?: number; children: React.ReactNode }) {
  return <div className="says"><Ghost size={size} mood={mood} prop={prop} /><div className="bubble">{children}</div></div>;
}

/** A burst of confetti, for the moments worth it. */
export function Confetti() {
  const colours = ['#3aa8ff', '#ffc83d', '#ff6fa8', '#22c58b', '#a56bff'];
  return <div className="confetti" aria-hidden>{Array.from({ length: 28 }, (_, i) => (
    <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colours[i % 5], animationDelay: `${(i % 7) * 0.07}s`, ['--x' as any]: `${((i * 53) % 120) - 60}px`, ['--r' as any]: `${(i * 97) % 360}deg` }} />
  ))}</div>;
}
