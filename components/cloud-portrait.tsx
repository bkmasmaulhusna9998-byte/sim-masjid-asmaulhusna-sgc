'use client';

import { useId } from 'react';

type CloudPortraitProps = {
  name: string;
  position: string;
  bidang?: string;
  instagram?: string;
  photoUrl?: string;
  variant?: 'bkm' | 'irma';
  darkSurface?: boolean;
};

function getInitials(name: string): string {
  const parts = name
    .replace(/^(H\.|Hj\.|Ustadz|Ustadzah|Bpk\.|Ibu)\s+/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function CloudPortrait({
  name,
  position,
  bidang,
  instagram,
  photoUrl,
  variant = 'bkm',
  darkSurface = false,
}: CloudPortraitProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const clipId = `cloudClip_${uid}`;
  const gradBackId = `cloudGradBack_${uid}`;
  const gradFrontId = `cloudGradFront_${uid}`;

  const initials = getInitials(name);
  const igClean = instagram ? instagram.replace(/^@/, '').trim() : '';

  return (
    <div className={`cloud-person ${darkSurface ? 'on-dark' : ''}`}>
      <div className="cloud-stage" aria-hidden="false">
        <svg viewBox="0 0 220 210" className="cloud-svg" role="img" aria-label={`Foto ${name}`}>
          <defs>
            <linearGradient id={gradBackId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={variant === 'irma' ? '#E8D29B' : '#DFC384'} />
              <stop offset="100%" stopColor={variant === 'irma' ? '#C3AB74' : '#B59655'} />
            </linearGradient>
            <linearGradient id={gradFrontId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1C432A" />
              <stop offset="100%" stopColor="#2F6743" />
            </linearGradient>
            <clipPath id={clipId}>
              <path d="M56 172 C24 172 14 146 22 122 C16 96 34 72 60 68 C70 38 106 24 138 36 C164 40 184 62 186 88 C206 100 208 134 192 154 C182 168 166 174 146 174 C118 178 86 176 56 172 Z" />
            </clipPath>
          </defs>

          <path
            d="M46 178 C16 172 10 142 20 116 C16 86 38 62 66 58 C82 28 122 18 152 34 C178 42 198 66 196 94 C214 112 212 144 192 164 C176 178 152 182 128 180 C98 184 72 184 46 178 Z"
            fill={`url(#${gradBackId})`}
            opacity={darkSurface ? '0.88' : '0.42'}
            transform="translate(8, -5)"
          />

          <path
            d="M56 172 C24 172 14 146 22 122 C16 96 34 72 60 68 C70 38 106 24 138 36 C164 40 184 62 186 88 C206 100 208 134 192 154 C182 168 166 174 146 174 C118 178 86 176 56 172 Z"
            fill={`url(#${gradFrontId})`}
          />

          {photoUrl ? (
            <image
              href={photoUrl}
              x="16"
              y="22"
              width="190"
              height="164"
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#${clipId})`}
            />
          ) : (
            <g clipPath={`url(#${clipId})`}>
              <circle cx="110" cy="108" r="56" fill="rgba(232,210,155,0.14)" />
              <text
                x="110"
                y="120"
                textAnchor="middle"
                fill="#F3E5BE"
                fontSize="44"
                fontWeight="800"
                fontFamily="Manrope, sans-serif"
              >
                {initials}
              </text>
            </g>
          )}

          <path
            d="M56 172 C24 172 14 146 22 122 C16 96 34 72 60 68 C70 38 106 24 138 36 C164 40 184 62 186 88 C206 100 208 134 192 154 C182 168 166 174 146 174 C118 178 86 176 56 172 Z"
            fill="none"
            stroke="#E8D29B"
            strokeWidth="2.4"
            opacity="0.9"
          />

          <path d="M188 38 L191 45 L198 48 L191 51 L188 58 L185 51 L178 48 L185 45 Z" fill="#C3AB74" />
          <circle cx="30" cy="54" r="4.5" fill="#E8D29B" opacity="0.85" />
          <circle cx="198" cy="166" r="3.5" fill="#1C432A" opacity={darkSurface ? '0.6' : '0.45'} />
        </svg>
      </div>

      <div className="cloud-meta">
        <span className="cloud-role">{position}</span>
        <h3 className="cloud-name">{name}</h3>
        {bidang && <p className="cloud-bidang">{bidang}</p>}
        {igClean && (
          <a
            href={`https://instagram.com/${encodeURIComponent(igClean)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="cloud-ig"
          >
            @{igClean}
          </a>
        )}
      </div>
    </div>
  );
}
