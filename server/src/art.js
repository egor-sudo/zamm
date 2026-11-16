// Small flat SVG illustrations so the demo data has pictures without shipping
// photos of real people or flats. Returned as data URLs.
const url = (svg) => 'data:image/svg+xml;utf8,' + encodeURIComponent(svg.replace(/\s+/g, ' '));

export function personArt({ bg, shirt, skin, hair, long = false, glasses = false }) {
  return url(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
    <rect width="400" height="500" fill="${bg}"/>
    <circle cx="320" cy="90" r="120" fill="#fff" opacity=".12"/>
    <circle cx="60" cy="420" r="90" fill="#000" opacity=".06"/>
    ${long ? `<path d="M105 230c0-80 40-130 95-130s95 50 95 130v120H105z" fill="${hair}"/>` : ''}
    <path d="M40 500c0-110 70-160 160-160s160 50 160 160z" fill="${shirt}"/>
    <rect x="172" y="285" width="56" height="75" rx="26" fill="${skin}"/>
    <path d="M172 330c18 14 38 14 56 0v22c-18 16-38 16-56 0z" fill="#000" opacity=".1"/>
    <ellipse cx="200" cy="225" rx="74" ry="88" fill="${skin}"/>
    <path d="M122 215c-6-70 28-112 80-112s86 40 78 112c-14-34-34-52-60-58-30 14-66 22-98 58z" fill="${hair}"/>
    <circle cx="172" cy="232" r="6" fill="#2a211c"/><circle cx="228" cy="232" r="6" fill="#2a211c"/>
    ${glasses ? `<g fill="none" stroke="#2a211c" stroke-width="5"><circle cx="172" cy="232" r="22"/><circle cx="228" cy="232" r="22"/><path d="M194 232h12"/></g>` : ''}
    <path d="M178 268q22 18 44 0" fill="none" stroke="#2a211c" stroke-width="5" stroke-linecap="round"/>
  </svg>`);
}

export function roomArt({ wall, floor, bed, accent, sky = '#bfe3f2', night = false }) {
  const s = night ? '#27365e' : sky;
  return url(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
    <rect width="400" height="500" fill="${wall}"/>
    <rect y="360" width="400" height="140" fill="${floor}"/>
    <rect y="352" width="400" height="10" fill="#000" opacity=".08"/>
    <rect x="40" y="70" width="150" height="190" rx="6" fill="#fffdf8"/>
    <rect x="50" y="80" width="130" height="170" fill="${s}"/>
    ${night ? '<circle cx="150" cy="115" r="16" fill="#f6e7a8"/>' : '<circle cx="150" cy="115" r="18" fill="#ffd866"/><path d="M50 250l40-70 30 40 25-30 35 60z" fill="#7fb38a"/>'}
    <path d="M115 80v170M50 165h130" stroke="#fffdf8" stroke-width="8"/>
    <rect x="250" y="95" width="100" height="80" rx="4" fill="#fffdf8"/>
    <rect x="260" y="105" width="80" height="60" fill="${accent}"/>
    <circle cx="285" cy="128" r="10" fill="#fffdf8" opacity=".8"/><path d="M260 165l28-26 20 16 14-10 18 20z" fill="#000" opacity=".18"/>
    <ellipse cx="200" cy="445" rx="150" ry="28" fill="${accent}" opacity=".45"/>
    <rect x="150" y="270" width="230" height="40" rx="10" fill="#000" opacity=".12"/>
    <rect x="150" y="300" width="230" height="80" rx="12" fill="${bed}"/>
    <rect x="150" y="340" width="230" height="46" rx="8" fill="#000" opacity=".1"/>
    <rect x="295" y="282" width="72" height="36" rx="14" fill="#fffdf8"/>
    <rect x="160" y="386" width="12" height="26" fill="#5b4636"/><rect x="358" y="386" width="12" height="26" fill="#5b4636"/>
    <path d="M52 400h56l-8 60H60z" fill="#c8693f"/>
    <g fill="#3f8a5c"><ellipse cx="80" cy="360" rx="14" ry="44"/><ellipse cx="56" cy="372" rx="12" ry="36" transform="rotate(-28 56 372)"/><ellipse cx="104" cy="372" rx="12" ry="36" transform="rotate(28 104 372)"/></g>
  </svg>`);
}
