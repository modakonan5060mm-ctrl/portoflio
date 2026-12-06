'use strict';
/* شخصيات SVG أصلية: char(animal, mood, width) — mood: happy|sad|angry|scared|calm */
function char(k, m, w) {
const P = {
  lion: ['#f6b73c', '#fff0c4'],
  elephant: ['#a9bccd', '#c9d8e5'],
  fox: ['#f2883a', '#fff'],
  bear: ['#a06f48', '#e6c7a2']
}[k];

  const f = P[0], s = P[1], ink = '#3b2a14';
  let e = `<ellipse cx="100" cy="212" rx="52" ry="34" fill="${f}"/>`;

  if (k === 'lion') e += `<circle cx="100" cy="108" r="86" fill="#d9731a"/><circle cx="48" cy="48" r="20" fill="${f}"/><circle cx="152" cy="48" r="20" fill="${f}"/>`;
  if (k === 'bear') e += `<circle cx="48" cy="52" r="24" fill="${f}"/><circle cx="152" cy="52" r="24" fill="${f}"/><circle cx="48" cy="52" r="12" fill="${s}"/><circle cx="152" cy="52" r="12" fill="${s}"/>`;
  if (k === 'elephant') e += `<ellipse cx="26" cy="112" rx="30" ry="46" fill="#8ea6bb"/><ellipse cx="174" cy="112" rx="30" ry="46" fill="#8ea6bb"/>`;
  if (k === 'fox') e += `<polygon points="40,78 48,8 96,44" fill="${f}"/><polygon points="160,78 152,8 104,44" fill="${f}"/>`;

  e += `<circle cx="100" cy="112" r="68" fill="${f}"/>`;
  if (k === 'fox') e += `<path d="M34 120 Q100 152 166 120 Q150 176 100 178 Q50 176 34 120Z" fill="#fff"/>`;
  else if (k === 'elephant') e += `<path d="M100 120 q0 46 -32 46" stroke="#8ea6bb" stroke-width="22" fill="none" stroke-linecap="round"/>`;
  else e += `<ellipse cx="100" cy="138" rx="34" ry="26" fill="${s}"/>`;
  if (k !== 'elephant') e += `<ellipse cx="100" cy="124" rx="10" ry="7" fill="${ink}"/>`;

  const sc = m === 'scared';
  const eye = x => m === 'calm'
    ? `<path d="M${x - 12} 104 q12 -12 24 0" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/>`
    : `<circle cx="${x}" cy="102" r="${sc ? 13 : 9}" fill="${sc ? '#fff' : ink}" stroke="${ink}" stroke-width="3"/><circle cx="${x + (sc ? 0 : 3)}" cy="${sc ? 102 : 99}" r="${sc ? 5 : 3}" fill="${sc ? ink : '#fff'}"/>`;


  e += eye(76) + eye(124);
 const br = {
    angry: 'M58 80 L90 94 M142 80 L110 94',
    sad: 'M58 96 L90 86 M142 96 L110 86',
    scared: 'M62 80 Q76 70 90 80 M138 80 Q124 70 110 80'
  }[m];
  if (br) e += `<path d="${br}" stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round"/>`;

  const mouth = {
    happy: `<path d="M76 142 Q100 172 124 142Z" fill="#fff" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>`,
    sad: `<path d="M80 160 Q100 140 120 160" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    angry: `<path d="M80 158 Q100 148 120 158" stroke="${ink}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
    scared: `<ellipse cx="100" cy="152" rx="9" ry="12" fill="#7a2e2e"/>`,
    calm: `<path d="M84 148 Q100 162 116 148" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/>`
  }[m];
  e += k === 'elephant' ? `<g transform="translate(45,30) scale(.7)">${mouth}</g>` : mouth;
  if (m === 'sad') e += `<path d="M64 116 q-8 12 0 17 q8 -5 0 -17" fill="#59b7ff"/>`;
  if (m === 'angry') e += `<circle cx="60" cy="124" r="7" fill="#ff8a80" opacity=".6"/><circle cx="140" cy="124" r="7" fill="#ff8a80" opacity=".6"/>`;
  return `<svg class="breathe" viewBox="0 0 200 240" ${w ? `width="${w}"` : ''} role="img" aria-label="${k} ${m}">${e}</svg>`;
}


function adult() {
  return `<svg viewBox="0 0 120 220" width="150"><rect x="25" y="90" width="70" height="120" rx="30" fill="#4a90d9"/><circle cx="60" cy="58" r="38" fill="#f1c27d"/><path d="M22 52 Q60 0 98 52 Q90 30 60 28 Q30 30 22 52Z" fill="#5a3b1c"/><circle cx="46" cy="58" r="5" fill="#3b2a14"/><circle cx="74" cy="58" r="5" fill="#3b2a14"/><path d="M44 74 Q60 90 76 74" stroke="#3b2a14" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
}