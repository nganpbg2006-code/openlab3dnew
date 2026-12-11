import type { IllustrationKind, KingdomColorKey } from '../../phong-lab-3d/nam-gioi-sinh-vat/du-lieu-nam-gioi';
import { KINGDOM_PALETTES } from '../../phong-lab-3d/nam-gioi-sinh-vat/du-lieu-nam-gioi';

interface OrganismIllustrationProps {
  kind: IllustrationKind;
  kingdom: KingdomColorKey;
  title: string;
}

export function OrganismIllustration({ kind, kingdom, title }: OrganismIllustrationProps) {
  const palette = KINGDOM_PALETTES[kingdom];
  const stroke = palette.light;
  const accent = palette.primary;

  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden rounded-lg"
      style={{
        background: `radial-gradient(circle at 50% 42%, ${palette.surface} 0%, #09101D 85%)`,
      }}
      role="img"
      aria-label={`Minh họa khoa học: ${title}`}
    >
      {/* Subtle scientific reticle grid */}
      <svg
        className="absolute inset-0 w-full h-full opacity-20"
        viewBox="0 0 320 200"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern id={`grid-${kind}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke={stroke} strokeWidth="0.5" strokeOpacity="0.4" />
          </pattern>
        </defs>
        <rect width="320" height="200" fill={`url(#grid-${kind})`} />
        <circle cx="160" cy="96" r="68" fill="none" stroke={stroke} strokeWidth="0.7" strokeDasharray="3 4" />
      </svg>

      {/* Main domain-authentic vector specimen */}
      <svg
        className="relative z-10 w-44 h-32 drop-shadow-md"
        viewBox="0 0 200 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {renderSpecimenSvg(kind, stroke, accent)}
      </svg>

      <span className="relative z-10 mt-1 text-[11px] font-medium tracking-wide text-slate-400">
        Hình minh họa mặc định · {title}
      </span>
    </div>
  );
}

function renderSpecimenSvg(kind: IllustrationKind, stroke: string, accent: string) {
  switch (kind) {
    case 'whittaker':
      return (
        <g stroke={stroke} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="100" cy="72" r="14" fill={accent} fillOpacity="0.35" />
          <circle cx="100" cy="24" r="11" fill="#EF4444" fillOpacity="0.35" stroke="#F87171" />
          <circle cx="52" cy="54" r="11" fill="#22C55E" fillOpacity="0.35" stroke="#4ADE80" />
          <circle cx="64" cy="112" r="11" fill="#8B5CF6" fillOpacity="0.35" stroke="#A78BFA" />
          <circle cx="136" cy="112" r="11" fill="#0EA5E9" fillOpacity="0.35" stroke="#38BDF8" />
          <circle cx="148" cy="54" r="11" fill="#D97706" fillOpacity="0.35" stroke="#FBBF24" />
          <line x1="100" y1="58" x2="100" y2="35" />
          <line x1="87" y1="66" x2="63" y2="57" />
          <line x1="91" y1="83" x2="71" y2="103" />
          <line x1="109" y1="83" x2="129" y2="103" />
          <line x1="113" y1="66" x2="137" y2="57" />
        </g>
      );

    case 'bacteria':
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round">
          <rect x="52" y="48" width="76" height="42" rx="21" fill={accent} fillOpacity="0.28" />
          <rect x="58" y="54" width="64" height="30" rx="15" strokeOpacity="0.55" strokeDasharray="4 3" />
          {/* Nucleoid DNA loop */}
          <path d="M74 69 C80 60, 92 78, 99 66 C104 59, 110 74, 104 75" stroke="#FDE047" strokeWidth="2" />
          {/* Flagella */}
          <path d="M128 65 C145 50, 154 80, 174 62" />
          <path d="M128 74 C146 86, 158 60, 176 78" />
          {/* Pili */}
          <line x1="65" y1="48" x2="61" y2="39" />
          <line x1="86" y1="48" x2="86" y2="37" />
          <line x1="108" y1="48" x2="112" y2="39" />
          <line x1="75" y1="90" x2="72" y2="99" />
          <line x1="102" y1="90" x2="105" y2="99" />
        </g>
      );

    case 'protozoa':
      return (
        <g stroke={stroke} strokeWidth="2.3" strokeLinecap="round">
          {/* Paramecium / Euglena silhouette */}
          <ellipse cx="98" cy="70" rx="48" ry="24" transform="rotate(-12 98 70)" fill={accent} fillOpacity="0.28" />
          <circle cx="88" cy="68" r="10" fill={stroke} fillOpacity="0.35" />
          <circle cx="116" cy="63" r="6" strokeDasharray="2 2" />
          <path d="M144 60 C162 46, 168 74, 184 58" />
          {/* Cilia ticks */}
          <line x1="56" y1="56" x2="50" y2="49" />
          <line x1="76" y1="48" x2="73" y2="39" />
          <line x1="102" y1="45" x2="102" y2="36" />
          <line x1="126" y1="47" x2="130" y2="39" />
          <line x1="72" y1="92" x2="68" y2="101" />
          <line x1="106" y1="94" x2="108" y2="103" />
        </g>
      );

    case 'algae':
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round">
          <path d="M74 118 C64 90, 86 68, 74 32" />
          <path d="M100 118 C114 88, 90 60, 104 22" />
          <path d="M126 118 C116 94, 138 72, 128 38" />
          <ellipse cx="74" cy="58" rx="9" ry="18" fill={accent} fillOpacity="0.3" />
          <ellipse cx="104" cy="48" rx="10" ry="20" fill={accent} fillOpacity="0.3" />
          <ellipse cx="128" cy="66" rx="8" ry="16" fill={accent} fillOpacity="0.3" />
          <line x1="48" y1="118" x2="152" y2="118" strokeOpacity="0.5" />
        </g>
      );

    case 'slime-mold':
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M52 84 C44 64, 68 48, 88 56 C102 40, 134 46, 138 66 C158 72, 154 98, 132 98 C116 108, 86 106, 72 96 C58 100, 54 94, 52 84 Z"
            fill={accent}
            fillOpacity="0.3"
          />
          <circle cx="80" cy="74" r="4" fill={stroke} />
          <circle cx="104" cy="68" r="4.5" fill={stroke} />
          <circle cx="122" cy="80" r="3.5" fill={stroke} />
          <circle cx="94" cy="86" r="3" fill={stroke} />
        </g>
      );

    case 'yeast':
      return (
        <g stroke={stroke} strokeWidth="2.4">
          <ellipse cx="90" cy="76" rx="28" ry="22" fill={accent} fillOpacity="0.28" />
          <ellipse cx="122" cy="54" rx="14" ry="11" fill={accent} fillOpacity="0.28" />
          <circle cx="84" cy="74" r="7" fill={stroke} fillOpacity="0.4" />
          <circle cx="121" cy="54" r="3.5" fill={stroke} fillOpacity="0.4" />
          <ellipse cx="60" cy="46" rx="13" ry="10" fill={accent} fillOpacity="0.2" />
        </g>
      );

    case 'mold':
    case 'sac-fungi':
      return (
        <g stroke={stroke} strokeWidth="2.3" strokeLinecap="round">
          <path d="M46 112 L154 112" strokeOpacity="0.6" />
          <line x1="74" y1="112" x2="74" y2="54" />
          <line x1="104" y1="112" x2="104" y2="42" />
          <line x1="132" y1="112" x2="132" y2="60" />
          <circle cx="74" cy="48" r="12" fill={accent} fillOpacity="0.32" />
          <circle cx="104" cy="34" r="14" fill={accent} fillOpacity="0.32" />
          <circle cx="132" cy="54" r="10" fill={accent} fillOpacity="0.32" />
          <circle cx="64" cy="28" r="2.2" fill={stroke} />
          <circle cx="96" cy="14" r="2.2" fill={stroke} />
          <circle cx="116" cy="16" r="2.2" fill={stroke} />
        </g>
      );

    case 'mushroom':
      return (
        <g stroke={stroke} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 68 C50 30, 150 30, 150 68 Z" fill={accent} fillOpacity="0.35" />
          <path d="M88 68 L84 114 C84 118, 116 118, 116 114 L112 68" fill={accent} fillOpacity="0.18" />
          <line x1="65" y1="68" x2="135" y2="68" />
          <circle cx="80" cy="48" r="4" fill={stroke} fillOpacity="0.5" />
          <circle cx="108" cy="42" r="5" fill={stroke} fillOpacity="0.5" />
          <circle cx="126" cy="56" r="3" fill={stroke} fillOpacity="0.5" />
        </g>
      );

    case 'plant-kingdom':
    case 'angiosperm':
      return (
        <g stroke={stroke} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <line x1="100" y1="68" x2="100" y2="122" />
          <path d="M100 100 C80 96, 72 82, 86 78 C96 76, 100 88, 100 100 Z" fill={accent} fillOpacity="0.3" />
          <path d="M100 94 C120 90, 128 76, 114 72 C104 70, 100 82, 100 94 Z" fill={accent} fillOpacity="0.3" />
          {/* Flower petals */}
          <circle cx="100" cy="34" r="10" fill={accent} fillOpacity="0.35" />
          <circle cx="84" cy="46" r="10" fill={accent} fillOpacity="0.35" />
          <circle cx="116" cy="46" r="10" fill={accent} fillOpacity="0.35" />
          <circle cx="90" cy="62" r="10" fill={accent} fillOpacity="0.35" />
          <circle cx="110" cy="62" r="10" fill={accent} fillOpacity="0.35" />
          <circle cx="100" cy="49" r="8" fill="#FBBF24" stroke="#F59E0B" />
        </g>
      );

    case 'moss':
      return (
        <g stroke={stroke} strokeWidth="2.2" strokeLinecap="round">
          <line x1="76" y1="114" x2="76" y2="66" />
          <line x1="100" y1="114" x2="100" y2="56" />
          <line x1="124" y1="114" x2="124" y2="70" />
          <path d="M100 56 C100 32, 114 28, 118 38" />
          <ellipse cx="120" cy="40" rx="5" ry="7" fill={accent} fillOpacity="0.45" />
          <path d="M68 96 L76 88 L84 96 M92 92 L100 82 L108 92 M116 98 L124 90 L132 98" />
          <line x1="54" y1="114" x2="146" y2="114" strokeOpacity="0.6" />
        </g>
      );

    case 'fern':
      return (
        <g stroke={stroke} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          {/* Curled fiddlehead + pinnate frond */}
          <path d="M74 118 C74 86, 94 56, 126 32" />
          <path d="M84 94 L66 86 M90 80 L70 70 M98 66 L78 54 M108 52 L92 40" />
          <path d="M84 94 L106 88 M90 80 L114 74 M98 66 L122 60" />
          <path d="M68 118 C64 96, 56 76, 62 62 C68 52, 76 58, 72 66 C68 72, 62 68, 64 62" />
        </g>
      );

    case 'gymnosperm':
      return (
        <g stroke={stroke} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          {/* Pine cone & needles */}
          <polygon points="100,26 126,64 118,104 82,104 74,64" fill={accent} fillOpacity="0.3" />
          <path d="M82 56 L100 66 L118 56 M78 76 L100 86 L122 76 M84 94 L100 102 L116 94" />
          <line x1="74" y1="104" x2="48" y2="76" />
          <line x1="74" y1="104" x2="44" y2="94" />
          <line x1="126" y1="104" x2="152" y2="76" />
          <line x1="126" y1="104" x2="156" y2="94" />
        </g>
      );

    case 'sponge':
      return (
        <g stroke={stroke} strokeWidth="2.4">
          <path d="M72 114 C64 80, 68 44, 80 34 C92 28, 108 28, 120 34 C132 44, 136 80, 128 114 Z" fill={accent} fillOpacity="0.3" />
          <ellipse cx="100" cy="36" rx="14" ry="5" fill="#09101D" />
          <circle cx="88" cy="64" r="4" />
          <circle cx="110" cy="76" r="4.5" />
          <circle cx="94" cy="92" r="3.5" />
          <circle cx="114" cy="54" r="3" />
        </g>
      );

    case 'cnidarian':
      return (
        <g stroke={stroke} strokeWidth="2.3" strokeLinecap="round">
          <path d="M62 66 C62 32, 138 32, 138 66 Z" fill={accent} fillOpacity="0.32" />
          <path d="M74 66 C70 86, 80 102, 72 118" />
          <path d="M92 66 C96 86, 86 102, 94 120" />
          <path d="M108 66 C104 86, 114 102, 106 120" />
          <path d="M126 66 C130 86, 120 102, 128 118" />
        </g>
      );

    case 'flatworm':
    case 'roundworm':
    case 'annelid':
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round">
          <path
            d="M44 82 C62 46, 88 106, 112 68 C130 40, 148 86, 162 64"
            strokeWidth="12"
            strokeOpacity="0.28"
          />
          <path d="M44 82 C62 46, 88 106, 112 68 C130 40, 148 86, 162 64" />
          {kind === 'annelid' && (
            <>
              <line x1="60" y1="64" x2="66" y2="74" />
              <line x1="82" y1="74" x2="88" y2="84" />
              <line x1="106" y1="66" x2="114" y2="74" />
              <line x1="130" y1="54" x2="136" y2="64" />
            </>
          )}
        </g>
      );

    case 'mollusk':
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          {/* Spiral shell */}
          <path
            d="M66 100 C46 100, 42 70, 62 54 C84 36, 122 42, 128 68 C132 88, 114 102, 94 100 C78 98, 72 82, 82 70 C90 62, 104 66, 102 78"
            fill={accent}
            fillOpacity="0.28"
          />
          <path d="M62 104 L152 104 C156 96, 144 90, 134 94" />
          <line x1="142" y1="92" x2="150" y2="80" />
          <line x1="148" y1="94" x2="158" y2="84" />
        </g>
      );

    case 'arthropod':
      return (
        <g stroke={stroke} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          {/* Butterfly / Arthropod */}
          <path d="M100 50 L100 98" strokeWidth="4" />
          <path d="M98 58 C64 30, 40 50, 56 76 C68 92, 90 80, 98 72 Z" fill={accent} fillOpacity="0.32" />
          <path d="M102 58 C136 30, 160 50, 144 76 C132 92, 110 80, 102 72 Z" fill={accent} fillOpacity="0.32" />
          <path d="M98 76 C72 84, 62 108, 78 112 C90 114, 96 96, 98 86 Z" fill={accent} fillOpacity="0.22" />
          <path d="M102 76 C128 84, 138 108, 122 112 C110 114, 104 96, 102 86 Z" fill={accent} fillOpacity="0.22" />
          <path d="M98 48 L88 32 M102 48 L112 32" />
        </g>
      );

    case 'echinoderm':
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinejoin="round">
          <polygon
            points="100,22 114,54 150,58 122,82 130,116 100,98 70,116 78,82 50,58 86,54"
            fill={accent}
            fillOpacity="0.3"
          />
          <circle cx="100" cy="72" r="8" fill={stroke} fillOpacity="0.4" />
        </g>
      );

    case 'fish':
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M54 70 C74 42, 126 42, 148 70 C126 98, 74 98, 54 70 Z" fill={accent} fillOpacity="0.32" />
          <polygon points="146,70 172,48 166,70 172,92" fill={accent} fillOpacity="0.32" />
          <path d="M88 46 L104 30 L114 48" fill={accent} fillOpacity="0.22" />
          <path d="M82 60 C88 68, 88 74, 82 82" />
          <circle cx="70" cy="66" r="3.5" fill={stroke} />
        </g>
      );

    case 'amphibian':
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="100" cy="78" rx="34" ry="24" fill={accent} fillOpacity="0.3" />
          <circle cx="84" cy="54" r="8" fill={accent} fillOpacity="0.4" />
          <circle cx="116" cy="54" r="8" fill={accent} fillOpacity="0.4" />
          <circle cx="84" cy="54" r="2.5" fill={stroke} />
          <circle cx="116" cy="54" r="2.5" fill={stroke} />
          <path d="M68 88 L48 106 L62 110 M132 88 L152 106 L138 110" />
          <path d="M84 98 L80 116 M116 98 L120 116" />
        </g>
      );

    case 'reptile':
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          {/* Turtle / Reptile shell & head */}
          <path d="M58 84 C58 46, 134 46, 134 84 Z" fill={accent} fillOpacity="0.34" />
          <path d="M134 78 L158 72 C164 72, 164 84, 154 86 L134 84" fill={accent} fillOpacity="0.25" />
          <line x1="74" y1="84" x2="70" y2="104" />
          <line x1="118" y1="84" x2="122" y2="104" />
          <path d="M58 84 L42 88" />
          <circle cx="152" cy="76" r="2" fill={stroke} />
          <polygon points="82,62 96,54 110,62 106,76 86,76" strokeOpacity="0.6" />
        </g>
      );

    case 'bird':
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 86 C76 86, 114 78, 134 52 C142 42, 152 46, 152 54 L166 56 L152 64 C144 88, 108 104, 58 96 Z" fill={accent} fillOpacity="0.3" />
          <path d="M88 68 C74 36, 102 26, 114 58" fill={accent} fillOpacity="0.24" />
          <circle cx="144" cy="54" r="2.5" fill={stroke} />
          <line x1="104" y1="96" x2="102" y2="116" />
          <line x1="114" y1="94" x2="116" y2="116" />
        </g>
      );

    case 'mammal':
    case 'animal-kingdom':
    case 'invertebrates':
    case 'vertebrates':
    default:
      return (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="98" cy="80" rx="38" ry="22" fill={accent} fillOpacity="0.28" />
          <circle cx="136" cy="60" r="14" fill={accent} fillOpacity="0.32" />
          <path d="M130 48 L126 30 L138 44" fill={accent} fillOpacity="0.3" />
          <path d="M142 48 L148 30 L148 48" fill={accent} fillOpacity="0.3" />
          <line x1="72" y1="96" x2="72" y2="118" />
          <line x1="86" y1="100" x2="86" y2="118" />
          <line x1="112" y1="100" x2="112" y2="118" />
          <line x1="124" y1="94" x2="124" y2="118" />
          <circle cx="141" cy="57" r="2" fill={stroke} />
          <path d="M60 76 C44 70, 42 56, 52 54" />
        </g>
      );
  }
}
