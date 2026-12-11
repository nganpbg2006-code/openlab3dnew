import React, { useEffect, useRef, useState } from 'react';
import { ProceduralArchetype } from '../../nghiep-vu/kieu-du-lieu';
import { htmlEquipmentModuleRegistry } from '../../phong-lab-3d/so-dang-ky-mo-dun-dung-cu';

interface EquipmentThumbnailSvgProps {
  archetype: ProceduralArchetype;
  assetId?: string;
  className?: string;
}

export const EquipmentThumbnailSvg = React.memo<EquipmentThumbnailSvgProps>(({
  archetype,
  assetId,
  className = 'w-14 h-14',
}) => {
  const customModule = assetId
    ? htmlEquipmentModuleRegistry.getModule(assetId)
    : htmlEquipmentModuleRegistry.getByArchetypeOrSlug(archetype);

  if (customModule && customModule.iconSvgMarkup) {
    return (
      <div
        className={`${className} flex items-center justify-center [&>svg]:w-full [&>svg]:h-full`}
        dangerouslySetInnerHTML={{ __html: customModule.iconSvgMarkup }}
        aria-hidden="true"
      />
    );
  }

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="metalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="35%" stopColor="#F8FAFC" />
          <stop offset="70%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <linearGradient id="brassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="35%" stopColor="#FDE68A" />
          <stop offset="70%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id="glassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(186,230,253,0.55)" />
          <stop offset="30%" stopColor="rgba(255,255,255,0.85)" />
          <stop offset="75%" stopColor="rgba(224,242,254,0.35)" />
          <stop offset="100%" stopColor="rgba(125,211,252,0.65)" />
        </linearGradient>
        <linearGradient id="waterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(56,189,248,0.68)" />
          <stop offset="50%" stopColor="rgba(14,165,233,0.58)" />
          <stop offset="100%" stopColor="rgba(2,132,199,0.75)" />
        </linearGradient>
        <radialGradient id="shadowGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(18,52,107,0.22)" />
          <stop offset="70%" stopColor="rgba(18,52,107,0.08)" />
          <stop offset="100%" stopColor="rgba(18,52,107,0)" />
        </radialGradient>
      </defs>

      {/* Soft ground contact shadow */}
      <ellipse cx="48" cy="82" rx="32" ry="6" fill="url(#shadowGrad)" />

      {archetype === 'electronic-balance' && (
        <g>
          {/* 4 Chân đế xoay chỉnh thăng bằng màu đỏ hồng OHAUS */}
          <ellipse cx="21" cy="76" rx="6.5" ry="2.6" fill="#E11D48" stroke="#9F1239" strokeWidth="1" />
          <ellipse cx="75" cy="76" rx="6.5" ry="2.6" fill="#E11D48" stroke="#9F1239" strokeWidth="1" />
          <ellipse cx="25" cy="54" rx="5" ry="2" fill="#E11D48" />
          <ellipse cx="71" cy="54" rx="5" ry="2" fill="#E11D48" />

          {/* Đế gầm màu xám bạc bo tròn */}
          <path
            d="M15 68 C15 66 17 65 20 65 H76 C79 65 81 66 81 68 L79 75 C79 76.5 77 77.5 74 77.5 H22 C19 77.5 17 76.5 17 75 Z"
            fill="#CBD5E1"
            stroke="#94A3B8"
            strokeWidth="1.2"
          />

          {/* Thân cân màu trắng sứ bo tròn mềm mại và lượn eo OHAUS Scout */}
          <path
            d="M21 44 C21 41 24 39 28 39 H68 C72 39 75 41 75 44 C73 51 74 58 80 66 C81 68 79 73 75 73 H21 C17 73 15 68 16 66 C22 58 23 51 21 44 Z"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1.6"
          />

          {/* Màn hình LCD nền trắng xanh sáng có 2 viền đỏ trên/dưới */}
          <rect
            x="29"
            y="49"
            width="36"
            height="12"
            rx="2"
            fill="#DCE7F5"
            stroke="#94A3B8"
            strokeWidth="1"
          />
          <line x1="30" y1="49.8" x2="64" y2="49.8" stroke="#DC2626" strokeWidth="1.4" />
          <line x1="30" y1="60.2" x2="64" y2="60.2" stroke="#DC2626" strokeWidth="1.4" />
          <text
            x="61"
            y="58.2"
            fill="#0F172A"
            fontSize="8.8"
            fontFamily="monospace"
            fontWeight="bold"
            textAnchor="end"
          >
            0.00g
          </text>

          {/* Logo OHAUS đỏ bên trái & Giọt nước cân bằng bên phải */}
          <polygon points="21,54 25,51 27,55 23,57" fill="#DC2626" />
          <circle cx="70.5" cy="53.5" r="2.8" fill="#DBEAFE" stroke="#DC2626" strokeWidth="1" />

          {/* 4 Phím bấm chữ nhật viền đỏ bên dưới màn hình */}
          {[24, 36.5, 49, 61.5].map((bx, i) => (
            <rect
              key={i}
              x={bx}
              y="63.5"
              width="10"
              height="6"
              rx="1.2"
              fill="#FFFFFF"
              stroke="#DC2626"
              strokeWidth="1"
            />
          ))}

          {/* Đĩa cân Inox hình chữ nhật bo tròn 4 góc và vát mép */}
          <rect
            x="21"
            y="27"
            width="54"
            height="17"
            rx="6"
            fill="url(#metalGrad)"
            stroke="#64748B"
            strokeWidth="1.5"
          />
          <rect
            x="23"
            y="28"
            width="50"
            height="13.5"
            rx="5"
            fill="#F1F5F9"
            stroke="#CBD5E1"
            strokeWidth="1"
          />
        </g>
      )}

      {archetype === 'graduated-cylinder' && (
        <g>
          {/* Hexagonal base */}
          <polygon
            points="27,79 69,79 64,73 32,73"
            fill="url(#glassGrad)"
            stroke="#64748B"
            strokeWidth="1.5"
          />
          {/* Tall slender glass cylinder */}
          <rect
            x="37"
            y="14"
            width="22"
            height="60"
            rx="1.5"
            fill="url(#glassGrad)"
            stroke="#38BDF8"
            strokeWidth="1.6"
          />
          {/* Water column */}
          <rect x="38.2" y="41" width="19.6" height="32" fill="url(#waterGrad)" />
          {/* Meniscus curve */}
          <path
            d="M38.2 41 Q48 44.5 57.8 41"
            stroke="#0284C7"
            strokeWidth="1.8"
            fill="rgba(125,211,252,0.55)"
          />
          {/* Top rim lip */}
          <ellipse
            cx="48"
            cy="14"
            rx="11.5"
            ry="2.5"
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="1.4"
          />
          {/* Graduation ticks */}
          {[22, 28, 34, 40, 46, 52, 58, 64].map((y, i) => (
            <line
              key={y}
              x1="41"
              y1={y}
              x2={i % 2 === 0 ? '50' : '46'}
              y2={y}
              stroke="#0B3A7D"
              strokeWidth={i % 2 === 0 ? '1.5' : '1'}
            />
          ))}
          {/* Glass specular highlight */}
          <line
            x1="40"
            y1="18"
            x2="40"
            y2="71"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      )}

      {archetype === 'overflow-can' && (
        <g>
          {/* Transparent vessel body */}
          <rect
            x="22"
            y="22"
            width="38"
            height="56"
            rx="3"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
          {/* Water filled up to spout level */}
          <rect x="23.5" y="38" width="35" height="38.5" rx="1.5" fill="url(#waterGrad)" />
          <path
            d="M23.5 38 Q41 40.5 58.5 38"
            stroke="#0284C7"
            strokeWidth="1.6"
            fill="none"
          />
          {/* Top rim */}
          <ellipse
            cx="41"
            cy="22"
            rx="19"
            ry="3"
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="1.5"
          />
          {/* Angled overflow spout tube */}
          <path
            d="M60 36 L79 49 L77 53 L59 41 Z"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.5"
          />
          {/* Water droplet at spout tip */}
          <circle cx="79" cy="55" r="2.5" fill="#00BCEB" />
          {/* Specular reflection */}
          <line
            x1="26"
            y1="27"
            x2="26"
            y2="73"
            stroke="rgba(255,255,255,0.8)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {archetype === 'beaker-250' && (
        <g>
          {/* Low wide glass beaker body */}
          <path
            d="M23 28 L25 74 Q25 78 29 78 H67 Q71 78 71 74 L73 28 Z"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
          {/* Water inside */}
          <path
            d="M25.5 52 H70.5 L69.5 73.5 Q69.5 76.5 66 76.5 H30 Q26.5 76.5 26.5 73.5 Z"
            fill="url(#waterGrad)"
          />
          <ellipse
            cx="48"
            cy="52"
            rx="22.2"
            ry="2.5"
            fill="rgba(125,211,252,0.55)"
            stroke="#0284C7"
            strokeWidth="1.2"
          />
          {/* Top open mouth rim */}
          <ellipse
            cx="48"
            cy="28"
            rx="25.5"
            ry="3.5"
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
          {/* Graduation lines */}
          {[38, 46, 54, 62, 70].map((y, i) => (
            <line
              key={y}
              x1="33"
              y1={y}
              x2={i % 2 === 0 ? '45' : '40'}
              y2={y}
              stroke="#0B3A7D"
              strokeWidth="1.4"
            />
          ))}
          <line
            x1="29"
            y1="33"
            x2="30"
            y2="72"
            stroke="rgba(255,255,255,0.8)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {archetype === 'solid-cylinder' && (
        <g>
          {/* Top hook ring */}
          <circle
            cx="48"
            cy="20"
            r="4.5"
            stroke="#475569"
            strokeWidth="2.2"
            fill="none"
          />
          {/* Metallic cylinder body */}
          <path
            d="M31 28 V69 C31 73 65 73 65 69 V28 Z"
            fill="url(#metalGrad)"
            stroke="#475569"
            strokeWidth="1.6"
          />
          {/* Top metallic ellipse */}
          <ellipse
            cx="48"
            cy="28"
            rx="17"
            ry="5"
            fill="#F1F5F9"
            stroke="#475569"
            strokeWidth="1.6"
          />
          {/* Metallic sheen */}
          <line
            x1="37"
            y1="33"
            x2="37"
            y2="68"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {archetype === 'calibration-weight' && (
        <g>
          <path
            d="M32 38 V72 C32 76 64 76 64 72 V38 Z"
            fill="url(#brassGrad)"
            stroke="#92400E"
            strokeWidth="1.6"
          />
          <ellipse
            cx="48"
            cy="38"
            rx="16"
            ry="4.5"
            fill="#FDE68A"
            stroke="#92400E"
            strokeWidth="1.5"
          />
          <rect
            x="42"
            y="29"
            width="12"
            height="8"
            rx="1.5"
            fill="url(#brassGrad)"
            stroke="#92400E"
            strokeWidth="1.4"
          />
          <ellipse
            cx="48"
            cy="27"
            rx="10"
            ry="3.5"
            fill="#FDE68A"
            stroke="#92400E"
            strokeWidth="1.5"
          />
          <text
            x="48"
            y="59"
            fill="#78350F"
            fontSize="10"
            fontWeight="bold"
            fontFamily="sans-serif"
            textAnchor="middle"
          >
            50g
          </text>
        </g>
      )}

      {archetype === 'spring-dynamometer' && (
        <g>
          <circle cx="48" cy="14" r="4.5" stroke="#475569" strokeWidth="2" />
          <rect
            x="38"
            y="19"
            width="20"
            height="46"
            rx="3"
            fill="url(#glassGrad)"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <path
            d="M48 23 L43 27 L53 31 L43 35 L53 39 L48 44"
            stroke="#D97706"
            strokeWidth="1.8"
            fill="none"
          />
          <rect x="40" y="44" width="16" height="3.5" rx="1" fill="#EF4444" />
          <line x1="48" y1="47" x2="48" y2="71" stroke="#475569" strokeWidth="2.2" />
          <path
            d="M48 71 C48 77 56 77 55 71"
            stroke="#475569"
            strokeWidth="2.2"
            fill="none"
          />
        </g>
      )}

      {archetype === 'vernier-caliper' && (
        <g>
          <rect
            x="12"
            y="34"
            width="72"
            height="10"
            rx="1.5"
            fill="url(#metalGrad)"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <polygon
            points="12,34 22,34 22,68 16,68 12,56"
            fill="url(#metalGrad)"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <polygon
            points="38,31 54,31 54,46 45,46 45,68 38,56"
            fill="#1E6BFF"
            fillOpacity="0.2"
            stroke="#1E6BFF"
            strokeWidth="1.8"
          />
        </g>
      )}

      {archetype === 'solid-sphere' && (
        <g>
          <circle
            cx="48"
            cy="52"
            r="22"
            fill="url(#metalGrad)"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <ellipse
            cx="41"
            cy="43"
            rx="6"
            ry="3.5"
            transform="rotate(-25 41 43)"
            fill="#FFFFFF"
            fillOpacity="0.75"
          />
        </g>
      )}

      {archetype === 'solid-block' && (
        <g>
          <polygon
            points="22,44 48,32 74,44 48,56"
            fill="#FDE68A"
            stroke="#92400E"
            strokeWidth="1.6"
          />
          <polygon
            points="22,44 48,56 48,74 22,62"
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth="1.6"
          />
          <polygon
            points="74,44 48,56 48,74 74,62"
            fill="#D97706"
            stroke="#92400E"
            strokeWidth="1.6"
          />
        </g>
      )}

      {archetype === 'hollow-cylinder' && (
        <g>
          <path
            d="M29 28 V69 C29 74 67 74 67 69 V28 Z"
            fill="url(#brassGrad)"
            stroke="#9A3412"
            strokeWidth="1.6"
          />
          <ellipse
            cx="48"
            cy="28"
            rx="19"
            ry="5.5"
            fill="#FDBA74"
            stroke="#9A3412"
            strokeWidth="1.6"
          />
          <ellipse cx="48" cy="28" rx="11" ry="3.2" fill="#431407" />
        </g>
      )}

      {archetype === 'erlenmeyer-flask' && (
        <g>
          <path
            d="M41 18 H55 V34 L72 72 Q74 76 69 76 H27 Q22 76 24 72 L41 34 Z"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
          <path
            d="M31 56 H65 L71 71 Q72 74.5 68 74.5 H28 Q24 74.5 25 71 Z"
            fill="url(#waterGrad)"
          />
          <ellipse
            cx="48"
            cy="18"
            rx="7.5"
            ry="2"
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="1.5"
          />
        </g>
      )}

      {archetype === 'retort-stand' && (
        <g>
          <rect
            x="20"
            y="72"
            width="56"
            height="6"
            rx="2"
            fill="#334155"
            stroke="#1E293B"
            strokeWidth="1.5"
          />
          <line x1="32" y1="16" x2="32" y2="72" stroke="#64748B" strokeWidth="3.5" />
          <rect x="27" y="26" width="11" height="9" rx="1.5" fill="#1E6BFF" />
          <line x1="38" y1="30.5" x2="66" y2="30.5" stroke="#64748B" strokeWidth="3" />
          <circle cx="64" cy="35" r="3.5" stroke="#0284C7" strokeWidth="1.8" />
        </g>
      )}

      {archetype === 'optical-lens' && (
        <g>
          <rect x="30" y="72" width="36" height="6" rx="2" fill="#334155" />
          <line x1="48" y1="54" x2="48" y2="72" stroke="#475569" strokeWidth="3.5" />
          <circle cx="48" cy="35" r="19" stroke="#1E293B" strokeWidth="3" />
          <ellipse
            cx="48"
            cy="35"
            rx="8"
            ry="17"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
        </g>
      )}

      {archetype === 'thermometer' && (
        <g>
          <rect
            x="43"
            y="14"
            width="10"
            height="54"
            rx="5"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
          <circle
            cx="48"
            cy="70"
            r="7.5"
            fill="#EF4444"
            stroke="#B91C1C"
            strokeWidth="1.5"
          />
          <line x1="48" y1="32" x2="48" y2="65" stroke="#EF4444" strokeWidth="3.2" />
        </g>
      )}

      {archetype === 'laser-source' && (
        <g>
          <rect
            x="16"
            y="34"
            width="42"
            height="30"
            rx="4"
            fill="#F1F5F9"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <rect x="24" y="39" width="12" height="5" rx="1.5" fill="#EF4444" />
          <rect x="24" y="46.5" width="12" height="5" rx="1.5" fill="#EF4444" />
          <rect x="24" y="54" width="12" height="5" rx="1.5" fill="#EF4444" />
          <line x1="58" y1="41.5" x2="86" y2="41.5" stroke="#FF1E42" strokeWidth="2.4" />
          <line x1="58" y1="49" x2="86" y2="49" stroke="#FF1E42" strokeWidth="2.4" />
          <line x1="58" y1="56.5" x2="86" y2="56.5" stroke="#FF1E42" strokeWidth="2.4" />
        </g>
      )}


      {archetype === 'optical-prism' && (
        <g>
          <polygon
            points="48,18 22,66 74,66"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="2"
          />
          <line x1="12" y1="52" x2="35" y2="42" stroke="#FFFFFF" strokeWidth="2.5" />
          <line x1="61" y1="42" x2="86" y2="45" stroke="#EF4444" strokeWidth="2" />
          <line x1="62" y1="45" x2="86" y2="50" stroke="#F59E0B" strokeWidth="2" />
          <line x1="63" y1="48" x2="86" y2="55" stroke="#22C55E" strokeWidth="2" />
          <line x1="64" y1="51" x2="86" y2="60" stroke="#3B82F6" strokeWidth="2" />
          <line x1="65" y1="54" x2="86" y2="65" stroke="#8B5CF6" strokeWidth="2" />
          <rect x="30" y="72" width="36" height="5" rx="2" fill="#334155" />
        </g>
      )}

      {archetype === 'galvanometer' && (
        <g>
          <rect
            x="22"
            y="18"
            width="52"
            height="58"
            rx="4"
            fill="#F1F5F9"
            stroke="#334155"
            strokeWidth="2"
          />
          <rect
            x="28"
            y="24"
            width="40"
            height="28"
            rx="2"
            fill="#FFFFFF"
            stroke="#64748B"
            strokeWidth="1.4"
          />
          <path d="M33 46 A18 18 0 0 1 63 46" stroke="#0B3A7D" strokeWidth="1.5" fill="none" />
          <line x1="48" y1="48" x2="48" y2="29" stroke="#EF4444" strokeWidth="2" />
          <text x="48" y="45" fill="#0B3A7D" fontSize="9" fontWeight="bold" textAnchor="middle">
            G
          </text>
          <circle cx="34" cy="64" r="4" fill="#0F172A" />
          <circle cx="48" cy="64" r="4" fill="#EF4444" />
          <circle cx="62" cy="64" r="4" fill="#EF4444" />
        </g>
      )}

      {archetype === 'digital-multimeter' && (
        <g>
          <rect
            x="25"
            y="14"
            width="46"
            height="64"
            rx="6"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="2"
          />
          <rect x="29" y="18" width="38" height="56" rx="4" fill="#1E293B" />
          <rect x="33" y="22" width="30" height="14" rx="2" fill="#051C18" stroke="#14B8A6" strokeWidth="1" />
          <text x="60" y="32" fill="#5EEAD4" fontSize="8.5" fontFamily="monospace" fontWeight="bold" textAnchor="end">
            12.0V
          </text>
          <circle cx="48" cy="50" r="10" fill="#334155" stroke="#94A3B8" strokeWidth="1.5" />
          <line x1="48" y1="50" x2="54" y2="44" stroke="#FACC15" strokeWidth="2" />
          <circle cx="37" cy="67" r="3" fill="#EF4444" />
          <circle cx="48" cy="67" r="3" fill="#EF4444" />
          <circle cx="59" cy="67" r="3" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
        </g>
      )}

      {archetype === 'induction-coil-led' && (
        <g>
          <rect x="14" y="68" width="68" height="7" rx="2" fill="#9A5B25" />
          <rect x="16" y="42" width="24" height="12" rx="1.5" fill="#2563EB" />
          <rect x="28" y="42" width="14" height="12" rx="1.5" fill="#EF4444" />
          <rect
            x="48"
            y="34"
            width="28"
            height="34"
            rx="3"
            fill="url(#brassGrad)"
            stroke="#92400E"
            strokeWidth="1.6"
          />
          <circle cx="55" cy="26" r="4.5" fill="#EF4444" />
          <circle cx="69" cy="26" r="4.5" fill="#22C55E" />
        </g>
      )}

      {archetype === 'porcelain-dish' && (
        <g>
          <path
            d="M18 46 Q20 74 48 74 Q76 74 78 46 Z"
            fill="#F8FAFC"
            stroke="#64748B"
            strokeWidth="2"
          />
          <ellipse
            cx="48"
            cy="46"
            rx="30"
            ry="6"
            fill="#E2E8F0"
            stroke="#64748B"
            strokeWidth="1.6"
          />
          <path
            d="M48 22 Q58 36 53 45 Q48 48 43 45 Q38 36 48 22 Z"
            fill="#38BDF8"
            opacity="0.75"
          />
          <path
            d="M48 29 Q53 38 50 44 Q48 46 46 44 Q43 38 48 29 Z"
            fill="#FBBF24"
          />
        </g>
      )}

      {archetype === 'separatory-funnel' && (
        <g>
          <line x1="26" y1="14" x2="26" y2="76" stroke="#475569" strokeWidth="3.5" />
          <rect x="18" y="74" width="56" height="5" rx="2" fill="#334155" />
          <path
            d="M42 18 H58 L64 34 L50 56 L36 34 Z"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
          <polygon points="39,34 61,34 57,42 43,42" fill="#FBBF24" opacity="0.8" />
          <polygon points="43,42 57,42 50,55" fill="#38BDF8" opacity="0.75" />
          <line x1="50" y1="56" x2="50" y2="72" stroke="#0284C7" strokeWidth="3" />
          <rect x="43" y="59" width="14" height="4" rx="1.5" fill="#EF4444" />
        </g>
      )}

      {archetype === 'distillation-flask' && (
        <g>
          {/* Standalone round-bottom side-arm flask */}
          <ellipse cx="46" cy="74" rx="14" ry="3.5" fill="#78350F" />
          <circle
            cx="46"
            cy="52"
            r="20"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.8"
          />
          <path d="M28 56 A18 18 0 0 0 64 56 Z" fill="url(#waterGrad)" />
          <rect x="41" y="16" width="10" height="18" fill="url(#glassGrad)" stroke="#0284C7" strokeWidth="1.6" />
          <line x1="51" y1="24" x2="78" y2="40" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {archetype === 'alcohol-burner' && (
        <g>
          {/* Glass base & bulbous body */}
          <rect x="26" y="72" width="44" height="5" rx="2.5" fill="url(#glassGrad)" stroke="#0284C7" strokeWidth="1.5" />
          <path
            d="M28 72 L24 54 L36 40 H60 L72 54 L68 72 Z"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.8"
          />
          {/* Blue ethanol fuel */}
          <path d="M29 70 L26 57 H70 L67 70 Z" fill="url(#waterGrad)" opacity="0.85" />
          {/* Cotton wick inside */}
          <line x1="48" y1="36" x2="48" y2="68" stroke="#FEF3C7" strokeWidth="3" strokeLinecap="round" />
          {/* Brass wick collar */}
          <rect x="41" y="33" width="14" height="7" rx="1.5" fill="url(#brassGrad)" stroke="#92400E" strokeWidth="1.4" />
          {/* Multi-layer alcohol flame */}
          <path
            d="M48 11 Q59 23 54 32 Q48 35 42 32 Q37 23 48 11 Z"
            fill="#F97316"
          />
          <path
            d="M48 16 Q55 25 52 31 Q48 33 44 31 Q41 25 48 16 Z"
            fill="#FEF08A"
          />
          <path
            d="M48 23 Q51 28 50 32 Q48 33 46 32 Q45 28 48 23 Z"
            fill="#38BDF8"
          />
          {/* Snuffer cap resting on right */}
          <rect x="73" y="60" width="9" height="14" rx="2" fill="url(#glassGrad)" stroke="#0284C7" strokeWidth="1.3" />
        </g>
      )}

      {archetype === 'tripod-wire-gauze' && (
        <g>
          {/* Wire gauze & white ceramic heat diffuser pad */}
          <rect x="18" y="24" width="60" height="4.5" rx="1.5" fill="#94A3B8" stroke="#475569" strokeWidth="1.4" />
          <ellipse cx="48" cy="24" rx="18" ry="2.2" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          {/* Cast iron ring */}
          <rect x="22" y="28.5" width="52" height="5" rx="2" fill="#334155" stroke="#1E293B" strokeWidth="1.4" />
          {/* 3 Steel tripod legs */}
          <line x1="27" y1="33" x2="20" y2="76" stroke="#334155" strokeWidth="3.8" strokeLinecap="round" />
          <line x1="48" y1="33" x2="48" y2="76" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="69" y1="33" x2="76" y2="76" stroke="#334155" strokeWidth="3.8" strokeLinecap="round" />
        </g>
      )}

      {archetype === 'ice-cubes-tray' && (
        <g>
          {/* Glass Petri tray */}
          <path
            d="M16 54 V68 C16 74 80 74 80 68 V54 Z"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
          <ellipse cx="48" cy="54" rx="32" ry="6" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.4" />
          {/* 3D Translucent Ice Cubes */}
          <rect x="25" y="39" width="15" height="14" rx="2.5" transform="rotate(-10 32 46)" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.5" />
          <rect x="42" y="35" width="16" height="15" rx="2.5" transform="rotate(8 50 42)" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.5" />
          <rect x="55" y="41" width="14" height="13" rx="2.5" transform="rotate(-6 62 47)" fill="#7DD3FC" stroke="#0284C7" strokeWidth="1.5" />
          <rect x="34" y="27" width="15" height="14" rx="2.5" transform="rotate(14 41 34)" fill="#F0F9FF" stroke="#0284C7" strokeWidth="1.5" />
        </g>
      )}

      {archetype === 'thermal-heating-vessel' && (
        <g>
          {/* Pyrex Borosilicate heating vessel */}
          <path
            d="M23 20 H73 L71 71 Q71 76 65 76 H31 Q25 76 25 71 Z"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.8"
          />
          {/* Orange heat-resistant grip band */}
          <rect x="23.5" y="25" width="49" height="6" fill="#EA580C" rx="1" />
          {/* Liquid water at bottom */}
          <path
            d="M26 52 H70 L69.5 70 Q69.5 74 64 74 H32 Q26.5 74 26.5 70 Z"
            fill="url(#waterGrad)"
          />
          {/* Floating Ice Cubes inside vessel */}
          <rect x="30" y="45" width="11" height="10" rx="2" transform="rotate(-12 35 50)" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.3" />
          <rect x="44" y="46" width="12" height="10" rx="2" transform="rotate(10 50 51)" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.3" />
          <rect x="56" y="44" width="10" height="9" rx="2" transform="rotate(-6 61 48)" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.3" />
          {/* Rising steam / graduation lines */}
          <line x1="60" y1="38" x2="66" y2="38" stroke="#0284C7" strokeWidth="1.4" />
          <line x1="58" y1="46" x2="66" y2="46" stroke="#0284C7" strokeWidth="1.4" />
          <line x1="60" y1="54" x2="66" y2="54" stroke="#0284C7" strokeWidth="1.4" />
        </g>
      )}

      {archetype === 'optical-microscope' && (
        <g>
          <rect x="24" y="72" width="48" height="6" rx="2" fill="#1E293B" />
          <path
            d="M34 72 V34 Q34 24 46 24 H54"
            stroke="#F1F5F9"
            strokeWidth="7"
            fill="none"
            strokeLinecap="round"
          />
          <line x1="56" y1="14" x2="48" y2="30" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" />
          <rect x="36" y="50" width="30" height="4" rx="1" fill="#1E293B" />
          <rect x="44" y="46" width="16" height="2.5" fill="#38BDF8" />
          <line x1="48" y1="32" x2="48" y2="43" stroke="#EAB308" strokeWidth="3.5" />
          <line x1="54" y1="32" x2="58" y2="42" stroke="#3B82F6" strokeWidth="3.5" />
          <line x1="42" y1="32" x2="38" y2="42" stroke="#EF4444" strokeWidth="3.5" />
          <line x1="60" y1="32" x2="64" y2="42" stroke="#FFFFFF" strokeWidth="3.5" />
        </g>
      )}

      {archetype === 'dna-double-helix' && (
        <g>
          <rect x="28" y="74" width="40" height="5" rx="2" fill="#1E293B" />
          <path
            d="M34 16 C62 28, 34 44, 62 56 C34 68, 62 72, 48 74"
            stroke="#0EA5E9"
            strokeWidth="3.5"
            fill="none"
          />
          <path
            d="M62 16 C34 28, 62 44, 34 56 C62 68, 34 72, 48 74"
            stroke="#38BDF8"
            strokeWidth="3.5"
            fill="none"
          />
          {[22, 32, 42, 52, 62].map((y, idx) => (
            <line
              key={y}
              x1="38"
              y1={y}
              x2="58"
              y2={y}
              stroke={idx % 2 === 0 ? '#EF4444' : '#22C55E'}
              strokeWidth="2.5"
            />
          ))}
        </g>
      )}

      {archetype === 'water-dispenser' && (
        <g>
          {/* Tripod stand */}
          <rect x="24" y="58" width="44" height="5" rx="2" fill="#334155" />
          <line x1="28" y1="63" x2="25" y2="79" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="46" y1="63" x2="46" y2="79" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="64" y1="63" x2="67" y2="79" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          {/* Graduated glass reservoir carboy */}
          <rect
            x="25"
            y="18"
            width="42"
            height="40"
            rx="4"
            fill="url(#glassGrad)"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
          {/* Water column */}
          <rect x="26.5" y="25" width="39" height="31.5" rx="2" fill="url(#waterGrad)" />
          {/* Blue GL45 Screw cap */}
          <rect x="37" y="11" width="18" height="7" rx="2" fill="#1E6BFF" stroke="#0B3A7D" strokeWidth="1" />
          {/* Digital ml badge */}
          <rect x="31" y="57.5" width="30" height="7" rx="1.5" fill="#041E19" stroke="#14B8A6" strokeWidth="0.9" />
          <text x="46" y="63" fill="#67E8F9" fontSize="6" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            850 ml
          </text>
          {/* Metering valve & nozzle on right */}
          <rect x="67" y="50" width="12" height="4" rx="1" fill="#94A3B8" stroke="#475569" strokeWidth="1" />
          <rect x="75" y="50" width="4" height="10" rx="1" fill="#94A3B8" />
          <rect x="69" y="45" width="8" height="3.5" rx="1" fill="#00BCEB" />
          <circle cx="77" cy="64" r="2.2" fill="#38BDF8" />
        </g>
      )}

      {(archetype === 'dc-battery-holder' || archetype === 'dc-series-circuit-kit') && (
        <g>
          {/* Khay nhựa polycarbonate trong suốt 2 ngăn ngang */}
          <rect x="14" y="32" width="68" height="40" rx="4" fill="#E2E8F0" fillOpacity="0.45" stroke="#94A3B8" strokeWidth="1.6" />
          {/* Pin 1 (ngăn trên, + trái) */}
          <rect x="23" y="36" width="50" height="13" rx="3" fill="#FACC15" stroke="#B45309" strokeWidth="1" />
          <rect x="38" y="36" width="18" height="13" fill="#18181B" />
          <rect x="19" y="39" width="4" height="7" rx="1" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.8" />
          {/* Pin 2 (ngăn dưới, + phải) */}
          <rect x="23" y="54" width="50" height="13" rx="3" fill="#FACC15" stroke="#B45309" strokeWidth="1" />
          <rect x="38" y="54" width="18" height="13" fill="#18181B" />
          <rect x="73" y="57" width="4" height="7" rx="1" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.8" />
          {/* 4 cọc góc khớp ảnh thật */}
          <circle cx="17" cy="39" r="4" fill="#EF4444" stroke="#FFF" strokeWidth="1" />
          <circle cx="79" cy="39" r="4" fill="#18181B" stroke="#94A3B8" strokeWidth="1" />
          <circle cx="17" cy="63" r="4" fill="#18181B" stroke="#94A3B8" strokeWidth="1" />
          <circle cx="79" cy="63" r="4" fill="#EF4444" stroke="#FFF" strokeWidth="1" />
        </g>
      )}

      {archetype === 'dc-power-supply' && (
        <g>
          {/* Vỏ nguồn DC 0-12V */}
          <rect x="14" y="24" width="68" height="48" rx="5" fill="#1E293B" stroke="#64748B" strokeWidth="1.6" />
          <rect x="19" y="29" width="58" height="33" rx="2.5" fill="#CBD5E1" />
          {/* Màn hình LCD */}
          <rect x="24" y="32" width="48" height="12" rx="2" fill="#07131E" stroke="#38BDF8" strokeWidth="1" />
          <text x="48" y="40.5" fill="#38BDF8" fontSize="6.8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
            6.0 V
          </text>
          {/* Núm xoay điện áp & công tắc Khóa K */}
          <circle cx="34" cy="53" r="6" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
          <line x1="34" y1="53" x2="34" y2="48" stroke="#FACC15" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="55" y="49" width="9" height="8" rx="1.5" fill="#16A34A" stroke="#0F172A" strokeWidth="1" />
          <circle cx="70" cy="51" r="2.2" fill="#22C55E" />
          {/* 2 cọc (+) đỏ / (-) đen */}
          <circle cx="28" cy="67" r="4" fill="#EF4444" stroke="#FFF" strokeWidth="1" />
          <circle cx="68" cy="67" r="4" fill="#18181B" stroke="#94A3B8" strokeWidth="1" />
        </g>
      )}

      {archetype === 'dc-con-o-battery' && (
        <g>
          {/* Pin đại PINACO Con Ó vàng - đen */}
          <rect x="18" y="36" width="54" height="24" rx="5" fill="#FACC15" stroke="#B45309" strokeWidth="1.6" />
          <rect x="38" y="36" width="18" height="24" fill="#18181B" />
          <rect x="72" y="43" width="6" height="10" rx="1.5" fill="url(#metalGrad)" stroke="#475569" strokeWidth="1" />
          <text x="47" y="50.5" fill="#FDE047" fontSize="6.5" fontWeight="bold" textAnchor="middle">
            1.5V
          </text>
        </g>
      )}

      {archetype === 'dc-knife-switch' && (
        <g>
          {/* Đế nhựa vàng hổ phách */}
          <rect x="16" y="55" width="64" height="17" rx="3" fill="#D99824" stroke="#92400E" strokeWidth="1.4" />
          <circle cx="24" cy="64" r="4.5" fill="#EF4444" stroke="#FFF" strokeWidth="1" />
          <circle cx="72" cy="64" r="4.5" fill="#16A34A" stroke="#FFF" strokeWidth="1" />
          <rect x="31" y="45" width="6" height="11" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="0.9" />
          <rect x="55" y="45" width="6" height="11" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="0.9" />
          {/* Lưỡi dao niken sáng & tay nắm đen bên phải */}
          <line x1="34" y1="47" x2="62" y2="33" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <rect x="59" y="25" width="16" height="7" rx="3" transform="rotate(-26 67 28)" fill="#111827" />
        </g>
      )}

      {archetype === 'dc-light-bulb-126' && (
        <g>
          {/* Đế nhựa mờ trắng đục in số 126 */}
          <rect x="20" y="57" width="56" height="16" rx="2.5" fill="#E8EDF2" stroke="#94A3B8" strokeWidth="1.4" />
          <text x="48" y="69" fill="#334155" fontSize="8" fontWeight="bold" fontStyle="italic" textAnchor="middle">
            126
          </text>
          <circle cx="27" cy="60" r="4.2" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1" />
          <circle cx="69" cy="60" r="4.2" fill="#EF4444" stroke="#FFF" strokeWidth="1" />
          {/* Thanh đồng nối đui & đui E10 */}
          <path d="M54 57 L54 50 L65 57" stroke="#D97706" strokeWidth="2.4" fill="none" />
          <rect x="41" y="45" width="14" height="12" rx="1.5" fill="url(#brassGrad)" stroke="#92400E" strokeWidth="1.2" />
          <circle cx="48" cy="33" r="14" fill="#FEF08A" fillOpacity="0.65" stroke="#94A3B8" strokeWidth="1.4" />
          <path d="M43 43 L45 32 L51 32 L53 43" stroke="#EA580C" strokeWidth="1.8" fill="none" />
        </g>
      )}

      {archetype === 'dc-rheostat-20' && (
        <g>
          {/* Đế nâu gụ Bakelite & 3 cọc mặt trước */}
          <rect x="12" y="61" width="72" height="11" rx="2" fill="#6C1F1E" stroke="#450A0A" strokeWidth="1.2" />
          <rect x="17" y="34" width="7" height="27" rx="1.5" fill="#18191C" />
          <rect x="72" y="34" width="7" height="27" rx="1.5" fill="#18191C" />
          <rect x="23" y="42" width="50" height="15" rx="2" fill="#374151" stroke="#64748B" strokeWidth="1.2" />
          {[27, 32, 37, 42, 47, 52, 57, 62, 67].map((x) => (
            <line key={x} x1={x} y1="42" x2={x} y2="57" stroke="#9CA3AF" strokeWidth="1.2" />
          ))}
          <line x1="14" y1="30" x2="82" y2="30" stroke="#E2E8F0" strokeWidth="3.5" />
          {/* 2 nắp đỏ hai đầu thanh trượt */}
          <circle cx="13" cy="30" r="3.5" fill="#DC2626" />
          <circle cx="83" cy="30" r="3.5" fill="#DC2626" />
          {/* Con chạy 20Ω */}
          <rect x="40" y="21" width="16" height="13" rx="2.5" fill="#111827" stroke="#94A3B8" strokeWidth="1.1" />
          <rect x="43" y="23.5" width="10" height="5" rx="1" fill="#F8FAFC" />
          <circle cx="20" cy="66" r="4" fill="#EF4444" stroke="#FFF" strokeWidth="1" />
          <circle cx="48" cy="66" r="4" fill="#2563EB" stroke="#FFF" strokeWidth="1" />
          <circle cx="76" cy="66" r="4" fill="#2563EB" stroke="#FFF" strokeWidth="1" />
        </g>
      )}

      {archetype === 'dc-wire-banana' && (
        <g>
          {/* Dây bắp chuối đỏ võng + 2 đầu giắc vai vuông có vít đen */}
          <path d="M22 30 Q48 78 74 30" stroke="#DC2626" strokeWidth="5" fill="none" strokeLinecap="round" />
          <rect x="14" y="22" width="16" height="10" rx="2" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1" />
          <circle cx="19" cy="27" r="1.4" fill="#111827" />
          <circle cx="24" cy="27" r="1.4" fill="#111827" />
          <rect x="66" y="22" width="16" height="10" rx="2" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1" />
          <circle cx="72" cy="27" r="1.4" fill="#111827" />
          <circle cx="77" cy="27" r="1.4" fill="#111827" />
          <line x1="14" y1="27" x2="6" y2="27" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
          <line x1="82" y1="27" x2="90" y2="27" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}

      {(archetype === 'dc-ammeter' || archetype === 'dc-voltmeter') && (
        <g>
          {/* Vỏ nhựa ABS đen mặt nghiêng chuẩn ảnh thật */}
          <rect x="20" y="16" width="56" height="60" rx="5" fill="#16181D" stroke="#475569" strokeWidth="1.6" />
          <rect x="26" y="21" width="44" height="31" rx="2.5" fill="#F5F6F3" stroke="#94A3B8" strokeWidth="1.2" />
          <path d="M31 46 A19 19 0 0 1 65 46" stroke="#1E293B" strokeWidth="1.6" fill="none" />
          <line x1="48" y1="48" x2="55" y2="28" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
          <text
            x="48"
            y="43"
            fill="#0F172A"
            fontSize="12"
            fontWeight="bold"
            textAnchor="middle"
          >
            {archetype === 'dc-ammeter' ? 'A' : 'V'}
          </text>
          <rect
            x="24"
            y="56"
            width="48"
            height="15"
            rx="2"
            fill={archetype === 'dc-ammeter' ? '#15803D' : '#1D4ED8'}
          />
          <circle cx="32" cy="63" r="4" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1" />
          <circle cx="48" cy="63" r="4" fill="#EF4444" stroke="#FFF" strokeWidth="1" />
          <circle cx="64" cy="63" r="4" fill="#EF4444" stroke="#FFF" strokeWidth="1" />
        </g>
      )}

      {archetype === 'pascal-hydraulic-press' && (
        <g>
          {/* Heavy dark slate base plinth */}
          <rect x="10" y="72" width="76" height="7" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="1.4" />
          {/* Horizontal connecting glass tube at bottom */}
          <rect x="26" y="61" width="44" height="7" fill="url(#waterGrad)" stroke="#38BDF8" strokeWidth="1.2" />
          {/* Brass union collars */}
          <rect x="35" y="60" width="4" height="9" rx="1" fill="url(#brassGrad)" />
          <rect x="46" y="60" width="4" height="9" rx="1" fill="url(#brassGrad)" />
          <rect x="57" y="60" width="4" height="9" rx="1" fill="url(#brassGrad)" />
          {/* Left Large Cylinder S1 = 2*S2 */}
          <rect x="14" y="22" width="24" height="50" rx="2" fill="url(#glassGrad)" stroke="#0284C7" strokeWidth="1.6" />
          <rect x="15.5" y="42" width="21" height="29" fill="url(#waterGrad)" />
          {/* Right Small Cylinder S2 */}
          <rect x="60" y="22" width="16" height="50" rx="2" fill="url(#glassGrad)" stroke="#0284C7" strokeWidth="1.6" />
          <rect x="61.5" y="42" width="13" height="29" fill="url(#waterGrad)" />
          {/* Equilibrium h0 reference dashed line */}
          <line x1="12" y1="42" x2="80" y2="42" stroke="#00BCEB" strokeWidth="1.3" strokeDasharray="3 2" />
          {/* Piston 1 (Left S1) */}
          <rect x="15.5" y="37" width="21" height="5" rx="1" fill="#334155" stroke="#0F172A" strokeWidth="1" />
          <line x1="26" y1="18" x2="26" y2="37" stroke="#94A3B8" strokeWidth="3" />
          <rect x="16" y="16" width="20" height="3" rx="1" fill="url(#metalGrad)" stroke="#475569" strokeWidth="1" />
          {/* 2 Weights on Piston 1 */}
          <rect x="20" y="10" width="12" height="6" rx="1" fill="url(#brassGrad)" stroke="#92400E" strokeWidth="1" />
          {/* Piston 2 (Right S2) */}
          <rect x="61.5" y="37" width="13" height="5" rx="1" fill="#334155" stroke="#0F172A" strokeWidth="1" />
          <line x1="68" y1="18" x2="68" y2="37" stroke="#94A3B8" strokeWidth="2.5" />
          <rect x="60" y="16" width="16" height="3" rx="1" fill="url(#metalGrad)" stroke="#475569" strokeWidth="1" />
          {/* 1 Weight on Piston 2 */}
          <rect x="63" y="12" width="10" height="4" rx="1" fill="url(#brassGrad)" stroke="#92400E" strokeWidth="1" />
          {/* Pascal transmission arrows inside fluid */}
          <line x1="26" y1="50" x2="26" y2="62" stroke="#FEF08A" strokeWidth="1.5" />
          <line x1="34" y1="64.5" x2="58" y2="64.5" stroke="#FEF08A" strokeWidth="1.5" />
          <line x1="68" y1="62" x2="68" y2="50" stroke="#FEF08A" strokeWidth="1.5" />
        </g>
      )}

      {archetype === 'pascal-weight-100g' && (
        <g>
          {/* Machined steel & brass 100g = 1.0N weight */}
          <path
            d="M28 38 V70 C28 75 68 75 68 70 V38 Z"
            fill="url(#metalGrad)"
            stroke="#475569"
            strokeWidth="1.8"
          />
          <ellipse
            cx="48"
            cy="38"
            rx="20"
            ry="5.5"
            fill="#FDE68A"
            stroke="#B45309"
            strokeWidth="1.6"
          />
          {/* Top lifting knob */}
          <rect
            x="43"
            y="25"
            width="10"
            height="12"
            rx="2"
            fill="url(#metalGrad)"
            stroke="#475569"
            strokeWidth="1.4"
          />
          <circle
            cx="48"
            cy="23"
            r="5.5"
            fill="#F8FAFC"
            stroke="#475569"
            strokeWidth="1.5"
          />
          {/* Stamped label */}
          <rect x="33" y="48" width="30" height="16" rx="2.5" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.2" />
          <text
            x="48"
            y="56.5"
            fill="#FBBF24"
            fontSize="7.5"
            fontWeight="bold"
            fontFamily="monospace"
            textAnchor="middle"
          >
            100g
          </text>
          <text
            x="48"
            y="62.8"
            fill="#38BDF8"
            fontSize="6.5"
            fontWeight="bold"
            fontFamily="monospace"
            textAnchor="middle"
          >
            1.0 N
          </text>
        </g>
      )}

      {archetype === 'copper-wire-ring-3g' && (
        <g>
          {/* Pure Copper Wire Ring (Cu - 3.00g) with knotted hook at top-left */}
          <ellipse
            cx="48"
            cy="54"
            rx="26"
            ry="18"
            fill="none"
            stroke="#9A3412"
            strokeWidth="7.5"
          />
          <ellipse
            cx="48"
            cy="54"
            rx="26"
            ry="18"
            fill="none"
            stroke="#D98A6C"
            strokeWidth="5.2"
          />
          <ellipse
            cx="47"
            cy="53"
            rx="25.5"
            ry="17.5"
            fill="none"
            stroke="#FDBA74"
            strokeWidth="1.5"
            strokeDasharray="18 12"
          />
          {/* Top-left twisted hook knot (11 o'clock) */}
          <path
            d="M27 42 C29 36 36 35 40 39 C43 42 36 46 31 44"
            fill="none"
            stroke="#9A3412"
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          <path
            d="M27 42 C29 36 36 35 40 39 C43 42 36 46 31 44"
            fill="none"
            stroke="#EA580C"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          {/* Badge Cu 3,00g */}
          <rect x="33" y="47" width="30" height="14" rx="3" fill="#0F172A" stroke="#F97316" strokeWidth="1.2" />
          <text x="48" y="56.5" fill="#FDBA74" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
            Cu 3,00g
          </text>
        </g>
      )}

      {archetype === 'reagent-bottle-agno3-400' && (
        <g>
          {/* Schott Duran 400ml Amber Glass Bottle with Blue GL45 Ribbed Screw Cap */}
          <path
            d="M36 24 H60 V29 C65 33 69 38 69 44 V74 C69 78 65 80 60 80 H36 C31 80 27 78 27 74 V44 C27 38 31 33 36 29 Z"
            fill="rgba(140,59,8,0.82)"
            stroke="#451A03"
            strokeWidth="1.8"
          />
          {/* Amber glass vertical highlight */}
          <path
            d="M31 43 V73"
            stroke="rgba(254,243,199,0.55)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* 300ml AgNO3 level meniscus ring visible inside amber bottle */}
          <ellipse cx="48" cy="48" rx="18.5" ry="2.4" fill="rgba(255,255,255,0.45)" stroke="#FDE047" strokeWidth="1.5" />
          {/* Blue GL45 Ribbed Screw Cap */}
          <rect x="35" y="13" width="26" height="11" rx="2.5" fill="#1D4ED8" stroke="#1E3A8A" strokeWidth="1.4" />
          <rect x="34" y="23" width="28" height="2.8" rx="1" fill="#1E40AF" />
          {[38, 42, 46, 50, 54, 58].map((rx) => (
            <line key={rx} x1={rx} y1="14.5" x2={rx} y2="22.5" stroke="#60A5FA" strokeWidth="1.1" />
          ))}
          {/* White Chemical Label: AgNO3 0,1M */}
          <rect x="31" y="51" width="26" height="19" rx="2.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.2" />
          <rect x="32.5" y="52.5" width="23" height="3.5" fill="#0F172A" />
          <text x="44" y="62.5" fill="#0F172A" fontSize="6.8" fontWeight="900" fontFamily="sans-serif" textAnchor="middle">
            AgNO₃
          </text>
          <text x="44" y="68" fill="#B45309" fontSize="5.8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
            0,1M•300ml
          </text>
          {/* Right white/gold scale ticks (100..400ml) */}
          <line x1="60" y1="42" x2="65" y2="42" stroke="#FFFFFF" strokeWidth="1.2" />
          <line x1="60" y1="48" x2="66" y2="48" stroke="#FDE047" strokeWidth="1.8" />
          <line x1="60" y1="56" x2="65" y2="56" stroke="#FFFFFF" strokeWidth="1.2" />
          <line x1="60" y1="64" x2="65" y2="64" stroke="#FFFFFF" strokeWidth="1.2" />
        </g>
      )}

      {(archetype === 'chemical-bottle-zn' ||
        archetype === 'chemical-bottle-s' ||
        archetype === 'chemical-bottle-caco3' ||
        archetype === 'chemical-bottle-naoh-solid') && (() => {
        const isZn = archetype === 'chemical-bottle-zn';
        const isCa = archetype === 'chemical-bottle-caco3';
        const isNaoh = archetype === 'chemical-bottle-naoh-solid';
        const capFill = isZn ? '#0F172A' : isCa ? '#1E3A8A' : isNaoh ? '#111827' : '#E3DAC5';
        const borderCol = isZn ? '#FACC15' : isNaoh ? '#D97706' : '#EAB308';
        const sym = isZn ? 'Zn' : isCa ? 'CaCO₃' : isNaoh ? 'NaOH' : 'S';
        return (
          <g>
            <rect
              x="28"
              y="32"
              width="40"
              height="48"
              rx={isCa ? '7' : '4'}
              fill={isZn ? '#D3DDE8' : '#E2E8F0'}
              stroke="#475569"
              strokeWidth="1.8"
            />
            <rect x="35" y="16" width="26" height="12" rx="2.5" fill={capFill} stroke="#0F172A" strokeWidth="1.3" />
            <rect x="31" y="42" width="34" height="28" rx="2" fill="#F8FAFC" stroke={borderCol} strokeWidth="2.8" />
            <text x="48" y="57" fill="#0F172A" fontSize={isCa ? '8.5' : isNaoh ? '9' : '11.5'} fontWeight="900" textAnchor="middle">
              {sym}
            </text>
            <text x="48" y="66.5" fill="#475569" fontSize="6.2" fontWeight="bold" textAnchor="middle">
              {isZn ? '100 g' : isNaoh ? '500 g · AR' : '250 g'}
            </text>
          </g>
        );
      })()}

      {archetype === 'red-phosphorus-bottle' && (
        <g>
          {/* Thân lọ HDPE trắng vai tròn giống ảnh Johnson Fine Chemicals */}
          <path
            d="M35 33 H61 L69 41 V76 C69 79 66 81 62 81 H34 C30 81 27 79 27 76 V41 Z"
            fill="#F8FAFC"
            stroke="#64748B"
            strokeWidth="1.6"
          />
          {/* Nắp nhựa đỏ cao, rộng */}
          <rect
            x="33"
            y="14"
            width="30"
            height="19"
            rx="3.5"
            fill="#DC2626"
            stroke="#991B1B"
            strokeWidth="1.4"
          />
          <rect x="36" y="16" width="6" height="15" rx="1.5" fill="rgba(255,255,255,0.22)" />
          {/* Nhãn trắng viền trên/dưới xanh dương #007cc3 */}
          <rect x="28" y="45" width="40" height="30" fill="#FFFFFF" stroke="#007CC3" strokeWidth="1" />
          <rect x="28" y="45" width="40" height="6.5" fill="#007CC3" />
          <text x="48" y="50" fill="#FFFFFF" fontSize="3.6" fontWeight="700" textAnchor="middle">
            Laboratory Reagent
          </text>
          <text x="48" y="57.5" fill="#0F172A" fontSize="5.2" fontWeight="900" textAnchor="middle">
            PHOSPHORUS RED
          </text>
          {/* Dải cảnh báo cam #e97316 */}
          <rect x="31" y="60.5" width="34" height="7" rx="0.6" fill="#E97316" />
          <path d="M37 62 L41 66 M41 62 L37 66" stroke="#111827" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M56 66 C54 66 53.5 64 55.5 62 C56.2 63.2 57.4 63.8 57.5 65.2 C57.6 66 56.8 66 56 66 Z" fill="#111827" />
          <text x="48" y="72.5" fill="#007CC3" fontSize="4.6" fontWeight="800" textAnchor="middle">
            Johnson · 25 g
          </text>
          <rect x="28" y="73.8" width="40" height="1.6" fill="#007CC3" />
        </g>
      )}

      {(archetype === 'chemical-bottle-cuso4' ||
        archetype === 'chemical-bottle-br2' ||
        archetype === 'chemical-bottle-hcl' ||
        archetype === 'chemical-bottle-h2so4') && (() => {
        const isCu = archetype === 'chemical-bottle-cuso4';
        const isBr = archetype === 'chemical-bottle-br2';
        const isH2so4 = archetype === 'chemical-bottle-h2so4';
        const liqFill = isCu
          ? 'rgba(2,132,199,0.88)'
          : isBr
            ? 'rgba(217,119,6,0.9)'
            : isH2so4
              ? 'rgba(224,242,254,0.62)'
              : 'rgba(224,242,254,0.55)';
        const sym = isCu ? 'CuSO₄' : isBr ? 'Br₂' : isH2so4 ? 'H₂SO₄' : 'HCl 1M';
        const labelStroke = isH2so4 ? '#D97706' : '#0F172A';
        return (
          <g>
            <path
              d="M36 27 H60 V33 C66 37 69 41 69 47 V75 C69 78 66 80 61 80 H35 C30 80 27 78 27 75 V47 C27 41 30 37 36 33 Z"
              fill="rgba(226,232,240,0.28)"
              stroke="#64748B"
              strokeWidth="1.8"
            />
            <rect x="29" y="49" width="38" height="29" rx="3" fill={liqFill} />
            {/* Glass stopper */}
            <path
              d={isCu || isBr ? 'M39 14 H57 L54 27 H42 Z' : 'M36 16 Q48 11 60 16 L56 27 H40 Z'}
              fill="#CBD5E1"
              stroke="#475569"
              strokeWidth="1.3"
            />
            <rect x="31" y="51" width="34" height="22" rx="2" fill="#FFFFFF" stroke={labelStroke} strokeWidth="1.8" />
            {isH2so4 && <rect x="31" y="51" width="34" height="3.5" rx="0.8" fill="#F59E0B" />}
            <text x="48" y={isH2so4 ? 63.5 : 63} fill="#0F172A" fontSize={isH2so4 ? '7.6' : '8.2'} fontWeight="900" textAnchor="middle">
              {sym}
            </text>
            <text x="48" y="70.5" fill="#475569" fontSize="5.8" fontWeight="bold" textAnchor="middle">
              {isCu || isBr ? '100 mL' : isH2so4 ? '1M · 250 mL' : '250 mL'}
            </text>
          </g>
        );
      })()}

      {archetype === 'chemical-lab-spoon' && (
        <g transform="rotate(-24 48 48)">
          <rect x="14" y="45" width="56" height="4.5" rx="2" fill="#CBD5E1" stroke="#475569" strokeWidth="1.3" />
          <rect x="24" y="43.5" width="16" height="7.5" rx="2" fill="#1E293B" />
          <ellipse cx="76" cy="47.2" rx="10" ry="5.5" fill="#E2E8F0" stroke="#475569" strokeWidth="1.4" />
          <rect x="10" y="42.5" width="11" height="9.5" rx="1.5" fill="#94A3B8" stroke="#475569" strokeWidth="1.2" />
        </g>
      )}

      {archetype === 'beaker-bomex-100' && (
        <g>
          {/* 100ml BOMEX Low-Form Glass Beaker with Rolled Rim, V-Spout, Frosted Patch & 20-80ml APPROX. */}
          {/* Liquid inside */}
          <path
            d="M27 52 H69 V75 C69 77.5 67 79 64 79 H32 C29 79 27 77.5 27 75 Z"
            fill="rgba(56,189,248,0.34)"
          />
          <ellipse cx="48" cy="52" rx="21" ry="2.2" fill="rgba(125,211,252,0.65)" />
          {/* Thick Borosilicate glass cylinder body + V-shaped pouring spout on right rim */}
          <path
            d="M23 23 H71 L76 20 L71 26 V75 C71 78.5 68.5 81 65 81 H31 C27.5 81 25 78.5 25 75 V25 Z"
            fill="rgba(255,255,255,0.16)"
            stroke="#94A3B8"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Rolled rim top highlight */}
          <ellipse cx="48" cy="23" rx="23.5" ry="2.4" fill="none" stroke="#E2E8F0" strokeWidth="1.6" />
          {/* Left column: Circular 2-droplet Logo -> BOMEX -> 100 ml -> White Frosted Patch */}
          <circle cx="38" cy="33" r="4.8" fill="none" stroke="#FFFFFF" strokeWidth="1.3" />
          <circle cx="37" cy="33.5" r="1.4" fill="#FFFFFF" />
          <circle cx="39.5" cy="32.5" r="1.0" fill="#FFFFFF" />
          <text x="38" y="42.5" fill="#FFFFFF" fontSize="5.2" fontWeight="900" fontFamily="sans-serif" textAnchor="middle">
            BOMEX
          </text>
          <text x="38" y="49.5" fill="#FFFFFF" fontSize="6.6" fontWeight="900" fontFamily="sans-serif" textAnchor="middle">
            100 ml
          </text>
          {/* Opaque White Frosted Rectangular Patch below 100 ml */}
          <rect x="30" y="52.5" width="16" height="20" rx="1.5" fill="rgba(255,255,255,0.92)" stroke="#E2E8F0" strokeWidth="0.9" />
          {/* Right column: Graduation lines 20, 40, 60, 80 ml + APPROX. */}
          <line x1="51" y1="35" x2="51" y2="71" stroke="#FFFFFF" strokeWidth="1.1" />
          <line x1="51" y1="35" x2="57" y2="35" stroke="#FFFFFF" strokeWidth="1.4" />
          <text x="58.5" y="36" fill="#FFFFFF" fontSize="4.6" fontWeight="bold" fontFamily="sans-serif">
            80 ml
          </text>
          <text x="58.5" y="40.2" fill="#E2E8F0" fontSize="3.3" fontWeight="bold" fontFamily="sans-serif">
            APPROX.
          </text>
          <line x1="51" y1="47" x2="56.5" y2="47" stroke="#FFFFFF" strokeWidth="1.3" />
          <text x="58.5" y="48.5" fill="#FFFFFF" fontSize="4.6" fontWeight="bold" fontFamily="sans-serif">
            60
          </text>
          <line x1="51" y1="59" x2="56.5" y2="59" stroke="#FFFFFF" strokeWidth="1.3" />
          <text x="58.5" y="60.5" fill="#FFFFFF" fontSize="4.6" fontWeight="bold" fontFamily="sans-serif">
            40
          </text>
          <line x1="51" y1="71" x2="56.5" y2="71" stroke="#FFFFFF" strokeWidth="1.3" />
          <text x="58.5" y="72.5" fill="#FFFFFF" fontSize="4.6" fontWeight="bold" fontFamily="sans-serif">
            20
          </text>
        </g>
      )}

      {archetype === 'bohr-atomic-model' && (
        <g>
          {/* Holographic projector pedestal base */}
          <ellipse cx="48" cy="80" rx="22" ry="5" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.2" />
          <rect x="34" y="74" width="28" height="6" rx="2" fill="#0F172A" stroke="#64748B" strokeWidth="1.1" />
          <ellipse cx="48" cy="74" rx="14" ry="2.6" fill="rgba(56,189,248,0.35)" stroke="#38BDF8" strokeWidth="1" />
          {/* 3D Bohr electron orbits */}
          <ellipse
            cx="48"
            cy="42"
            rx="28"
            ry="11"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.6"
            transform="rotate(-28 48 42)"
          />
          <ellipse
            cx="48"
            cy="42"
            rx="28"
            ry="11"
            fill="none"
            stroke="#34D399"
            strokeWidth="1.6"
            transform="rotate(32 48 42)"
          />
          <ellipse
            cx="48"
            cy="42"
            rx="24"
            ry="10"
            fill="none"
            stroke="#FBBF24"
            strokeWidth="1.4"
            transform="rotate(88 48 42)"
          />
          {/* Central nucleus (Protons red + Neutrons slate) */}
          <circle cx="48" cy="42" r="8.5" fill="rgba(239,68,68,0.22)" />
          <circle cx="45.5" cy="40.5" r="3.1" fill="#EF4444" stroke="#FCA5A5" strokeWidth="0.6" />
          <circle cx="50.5" cy="40.5" r="3.0" fill="#94A3B8" stroke="#E2E8F0" strokeWidth="0.6" />
          <circle cx="48" cy="44.8" r="3.1" fill="#EF4444" stroke="#FCA5A5" strokeWidth="0.6" />
          <circle cx="48" cy="38.2" r="2.7" fill="#64748B" stroke="#CBD5E1" strokeWidth="0.5" />
          {/* Orbiting glowing electrons */}
          <circle cx="24" cy="54" r="2.8" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="0.8" />
          <circle cx="71" cy="30" r="2.8" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="0.8" />
          <circle cx="26" cy="28" r="2.6" fill="#34D399" stroke="#D1FAE5" strokeWidth="0.8" />
          <circle cx="70" cy="55" r="2.6" fill="#34D399" stroke="#D1FAE5" strokeWidth="0.8" />
          <circle cx="48" cy="18" r="2.5" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="0.8" />
        </g>
      )}

      {archetype === 'magnetic-spectrum-bar' && (
        <g>
          {/* Flat transparent acrylic plate with gunmetal trim (no magnet) */}
          <rect
            x="10"
            y="24"
            width="68"
            height="50"
            rx="2.5"
            fill="rgba(241,245,249,0.92)"
            stroke="#334155"
            strokeWidth="2.2"
          />
          {/* Calibrated mm grid lines */}
          <line x1="27" y1="26" x2="27" y2="72" stroke="rgba(15,23,42,0.14)" strokeWidth="0.8" />
          <line x1="44" y1="26" x2="44" y2="72" stroke="rgba(15,23,42,0.22)" strokeWidth="0.9" strokeDasharray="2 2" />
          <line x1="61" y1="26" x2="61" y2="72" stroke="rgba(15,23,42,0.14)" strokeWidth="0.8" />
          <line x1="12" y1="49" x2="76" y2="49" stroke="rgba(15,23,42,0.22)" strokeWidth="0.9" strokeDasharray="2 2" />
          {/* Curved iron-filing magnetic spectrum lines (empty center ready for magnet) */}
          <path d="M23 45 C27 31 61 31 65 45" fill="none" stroke="#1E293B" strokeWidth="1.25" strokeDasharray="2.2 1.8" />
          <path d="M21 43 C25 26 63 26 67 43" fill="none" stroke="#334155" strokeWidth="0.95" strokeDasharray="2 2" />
          <path d="M23 53 C27 67 61 67 65 53" fill="none" stroke="#1E293B" strokeWidth="1.25" strokeDasharray="2.2 1.8" />
          <path d="M21 55 C25 72 63 72 67 55" fill="none" stroke="#334155" strokeWidth="0.95" strokeDasharray="2 2" />
          {/* Iron filing clusters at left/right regions */}
          <path d="M16 42 L22 47 M15 49 L22 49 M16 56 L22 51" stroke="#0F172A" strokeWidth="1.35" strokeLinecap="round" />
          <path d="M72 42 L66 47 M73 49 L66 49 M72 56 L66 51" stroke="#0F172A" strokeWidth="1.35" strokeLinecap="round" />
          {/* Fine iron filings scattered inside */}
          <circle cx="33" cy="49" r="1.1" fill="#1E293B" />
          <circle cx="40" cy="46" r="1.0" fill="#334155" />
          <circle cx="48" cy="52" r="1.0" fill="#334155" />
          <circle cx="55" cy="49" r="1.1" fill="#1E293B" />
          {/* Shaker bottle resting beside plate */}
          <rect x="81" y="34" width="8" height="16" rx="1.6" fill="#334155" stroke="#0F172A" strokeWidth="0.8" />
          <rect x="81" y="39" width="8" height="5" fill="#F59E0B" />
          <rect x="80.5" y="31.5" width="9" height="3" rx="0.8" fill="#CBD5E1" />
        </g>
      )}

      {archetype === 'bar-magnet-3d' && (
        <g>
          {/* Soft bench shadow */}
          <ellipse cx="48" cy="61" rx="34" ry="5" fill="rgba(15,23,42,0.28)" />
          {/* 3D Bar magnet bottom/front bevel */}
          <rect x="14" y="47" width="34" height="10" rx="1.2" fill="#09163D" />
          <rect x="48" y="47" width="34" height="10" rx="1.2" fill="#9E1404" />
          {/* Bar magnet top enamel face: Deep Navy S (left) + Vivid Crimson-Vermilion N (right) */}
          <rect x="14" y="38" width="34" height="14" rx="1.4" fill="#0D2057" stroke="#050814" strokeWidth="1.1" />
          <rect x="48" y="38" width="34" height="14" rx="1.4" fill="#D61E06" stroke="#050814" strokeWidth="1.1" />
          {/* Top specular enamel highlight */}
          <line x1="16" y1="40" x2="80" y2="40" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
          {/* Crisp white stamped S and N */}
          <text x="23" y="48.5" fill="#FFFFFF" fontSize="10.5" fontWeight="bold" fontFamily="sans-serif">
            S
          </text>
          <text x="68" y="48.5" fill="#FFFFFF" fontSize="10.5" fontWeight="bold" fontFamily="sans-serif">
            N
          </text>
        </g>
      )}

      {archetype === 'compass-needle-stand' && (
        <g>
          {/* Soft bench shadow */}
          <ellipse cx="48" cy="76" rx="22" ry="4.2" fill="rgba(15,23,42,0.32)" />
          {/* Tapered circular silver-gray base (#9CA3AF) */}
          <path
            d="M30 74 L33 65 Q48 62.5 63 65 L66 74 Q48 77.5 30 74 Z"
            fill="#9CA3AF"
            stroke="#4B5563"
            strokeWidth="1.2"
          />
          <ellipse cx="48" cy="65" rx="15" ry="3.2" fill="#D1D5DB" stroke="#6B7280" strokeWidth="0.9" />
          {/* Ferrule collar */}
          <rect x="44.5" y="60.5" width="7" height="4.8" rx="1.2" fill="#E2E8F0" stroke="#475569" strokeWidth="0.8" />
          {/* Slender vertical stainless steel pivot pin */}
          <line x1="48" y1="60.5" x2="48" y2="27" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="47.4" y1="60" x2="47.4" y2="28" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.85" />
          {/* Rhombus magnetic needle: Red N (right-up) & Blue S (left-down) */}
          <polygon points="48,21 81,27 48,33" fill="#DC2626" stroke="#7F1D1D" strokeWidth="0.9" />
          <polygon points="48,21 15,27 48,33" fill="#2563EB" stroke="#1E3A8A" strokeWidth="0.9" />
          {/* Top gloss sheen */}
          <line x1="49" y1="24" x2="73" y2="26.5" stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
          <line x1="23" y1="26.5" x2="47" y2="24" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
          {/* Center cylindrical pivot cap */}
          <circle cx="48" cy="27" r="4.2" fill="#E2E8F0" stroke="#475569" strokeWidth="1" />
          <circle cx="48" cy="27" r="2.1" fill="#D97706" />
          {/* Crisp N & S labels */}
          <text x="58.5" y="29.5" fill="#FFFFFF" fontSize="6.8" fontWeight="900" fontFamily="sans-serif">
            N
          </text>
          <text x="33.5" y="29.5" fill="#FFFFFF" fontSize="6.8" fontWeight="900" fontFamily="sans-serif">
            S
          </text>
        </g>
      )}

      {archetype === 'acoustic-fork-rack' && (
        <g>
          {/* Wooden 4-slot display rack */}
          <rect x="8" y="64" width="80" height="14" rx="2" fill="#CF8F37" stroke="#78350F" strokeWidth="1.2" />
          <rect x="11" y="68" width="74" height="6" rx="1" fill="#0F172A" />
          {/* 4 descending height steel tuning forks C3, C4, C5, C6 */}
          {[
            { x: 20, h: 38, c: '#4F46E5' },
            { x: 39, h: 31, c: '#0284C7' },
            { x: 58, h: 24, c: '#059669' },
            { x: 76, h: 17, c: '#D97706' },
          ].map((f) => (
            <g key={f.x}>
              <line x1={f.x} y1="64" x2={f.x} y2="54" stroke="#CBD5E1" strokeWidth="2.4" />
              <rect x={f.x - 2.3} y="56.5" width="4.6" height="3.2" rx="0.8" fill={f.c} />
              <path
                d={`M${f.x - 4.5} ${54 - f.h} L${f.x - 4.5} 50 Q${f.x - 4.5} 55 ${f.x} 55 Q${f.x + 4.5} 55 ${f.x + 4.5} 50 L${f.x + 4.5} ${54 - f.h}`}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
      )}

      {archetype === 'acoustic-resonance-box' && (
        <g>
          {/* Golden honey pine resonance box */}
          <rect x="14" y="42" width="68" height="32" rx="2.5" fill="#CF8F37" stroke="#78350F" strokeWidth="1.4" />
          {/* Dark hollow opening */}
          <rect x="18" y="47" width="22" height="22" rx="1.5" fill="#261507" />
          {/* Bell socket on top center */}
          <path d="M40 42 L43 32 L53 32 L56 42 Z" fill="#D99B43" stroke="#78350F" strokeWidth="1.1" />
          <ellipse cx="48" cy="32" rx="5" ry="2" fill="#1A0F06" />
          {/* Crisp white frequency sticker */}
          <rect x="52" y="51" width="24" height="14" rx="1.8" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.9" />
          <text x="64" y="60.5" fill="#0369A1" fontSize="6.5" fontWeight="bold" textAnchor="middle" fontFamily="monospace">
            1 LỖ
          </text>
          {/* Rubber feet */}
          <rect x="19" y="74" width="6" height="3.5" rx="1" fill="#1E293B" />
          <rect x="71" y="74" width="6" height="3.5" rx="1" fill="#1E293B" />
        </g>
      )}

      {archetype === 'acoustic-rubber-mallet' && (
        <g>
          {/* Dark felt rest cradle */}
          <rect x="20" y="64" width="44" height="11" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
          {/* Golden pine handle */}
          <line x1="16" y1="54" x2="70" y2="38" stroke="#D99B43" strokeWidth="4.8" strokeLinecap="round" />
          <line x1="16" y1="54" x2="70" y2="38" stroke="#FDE68A" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
          {/* Charcoal rubber ball head */}
          <circle cx="74" cy="37" r="10.5" fill="#1E293B" stroke="#0F172A" strokeWidth="1.4" />
          <circle cx="71" cy="33.5" r="3" fill="rgba(255,255,255,0.2)" />
        </g>
      )}

      {archetype === 'acoustic-microphone' && (
        <g>
          {/* Micro-porous charcoal foam windscreen */}
          <rect x="14" y="37" width="32" height="22" rx="11" fill="#1E293B" stroke="#0F172A" strokeWidth="1.4" />
          {/* Glowing green status LED ring */}
          <rect x="44" y="37.5" width="3.5" height="21" rx="1" fill="#10B981" />
          {/* Gunmetal barrel */}
          <rect x="47.5" y="39" width="24" height="18" rx="2.5" fill="#334155" stroke="#0F172A" strokeWidth="1.2" />
          {/* Chrome XLR tail */}
          <rect x="71.5" y="43.5" width="11" height="9" rx="1.5" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
        </g>
      )}

      {archetype === 'acoustic-mic-stand' && (
        <g>
          {/* Weighted black base */}
          <ellipse cx="48" cy="80" rx="22" ry="6" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
          {/* Lower column */}
          <rect x="45" y="46" width="6" height="33" fill="#1E293B" stroke="#475569" strokeWidth="0.8" />
          {/* Ribbed clutch */}
          <rect x="43" y="43" width="10" height="8" rx="1.5" fill="#0F172A" stroke="#64748B" strokeWidth="0.9" />
          {/* Upper shaft */}
          <rect x="46" y="25" width="4" height="19" fill="#334155" />
          {/* Curved U-yoke & thumb knobs */}
          <path d="M34 15 Q34 27 48 27 Q62 27 62 15" fill="none" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="33" cy="15" r="3" fill="#475569" />
          <circle cx="63" cy="15" r="3" fill="#475569" />
        </g>
      )}

      {archetype === 'acoustic-oscilloscope' && (
        <g>
          {/* Steel-slate chassis */}
          <rect x="8" y="20" width="80" height="56" rx="4" fill="#94A3B8" stroke="#1E293B" strokeWidth="1.8" />
          <rect x="12" y="23" width="72" height="5" rx="1" fill="#1E293B" />
          {/* Phosphor CRT screen */}
          <rect x="13" y="31" width="40" height="32" rx="2.5" fill="#073545" stroke="#334155" strokeWidth="1.8" />
          {/* Live sine wave trace */}
          <path
            d="M15 47 Q19 35 23 47 T31 47 T39 47 T47 47 T51 47"
            fill="none"
            stroke="#34FFAA"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Red VOLTS/DIV and Blue TIME/DIV knobs */}
          <circle cx="65" cy="40" r="6" fill="#334155" />
          <circle cx="65" cy="40" r="3.4" fill="#DC2626" />
          <circle cx="78" cy="40" r="6" fill="#334155" />
          <circle cx="78" cy="40" r="3.4" fill="#0284C7" />
          {/* Red POWER button + CH1 BNC jack */}
          <rect x="44" y="66" width="7" height="5" rx="1" fill="#DC2626" />
          <circle cx="63" cy="68" r="3.8" fill="#E2E8F0" stroke="#0284C7" strokeWidth="1.4" />
          <circle cx="76" cy="68" r="3.2" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
        </g>
      )}

      {archetype === 'acoustic-bnc-cable' && (
        <g>
          {/* Coiled black coaxial signal cable */}
          <path
            d="M16 64 C24 22 72 22 66 56 C61 78 24 72 34 44 C42 24 72 34 80 62"
            fill="none"
            stroke="#0F172A"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          {/* Mic XLR connector (emerald boot + chrome pin) */}
          <rect x="8" y="59" width="9" height="8" rx="1.6" fill="#059669" />
          <rect x="4" y="60.5" width="5" height="5" rx="1" fill="#E2E8F0" />
          {/* Oscilloscope CH1 BNC connector (blue boot + chrome collar) */}
          <rect x="78" y="59" width="9" height="8" rx="1.6" fill="#0284C7" />
          <rect x="86" y="60.5" width="6" height="5" rx="1" fill="#E2E8F0" />
        </g>
      )}

      {archetype === 'friction-wood-block' && (
        <g>
          {/* Soft shadow */}
          <ellipse cx="46" cy="67" rx="34" ry="6" fill="rgba(15,23,42,0.22)" />
          {/* Beveled natural timber 12x6x3 block */}
          <polygon points="14,44 68,44 76,34 24,34" fill="#E5BE8A" stroke="#92400E" strokeWidth="1.2" />
          <rect x="14" y="44" width="54" height="20" rx="1.5" fill="#C99457" stroke="#78350F" strokeWidth="1.4" />
          <polygon points="68,44 76,34 76,54 68,64" fill="#9A6633" stroke="#78350F" strokeWidth="1.2" />
          {/* Wood grain streaks */}
          <line x1="18" y1="50" x2="64" y2="50" stroke="#78350F" strokeWidth="0.9" opacity="0.55" />
          <line x1="20" y1="56" x2="62" y2="56" stroke="#78350F" strokeWidth="0.8" opacity="0.45" />
          {/* Brass eyelet hook on front right end */}
          <line x1="72" y1="49" x2="79" y2="49" stroke="#D9A838" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="83" cy="49" r="4.5" fill="none" stroke="#D9A838" strokeWidth="2.2" />
        </g>
      )}

      {archetype === 'rolls-royce-phantom' && (
        <g>
          {/* Soft contact shadow */}
          <ellipse cx="48" cy="68" rx="38" ry="5.5" fill="rgba(15,23,42,0.28)" />
          {/* Gloss black Phantom limousine silhouette */}
          <path
            d="M11 56 L14 45 L30 43 L40 31 L65 31 L76 43 L85 45 L86 58 L11 58 Z"
            fill="#111827"
            stroke="#334155"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Greenhouse tinted windows & chrome frame */}
          <polygon points="34,43 42,33 63,33 72,43" fill="#334155" stroke="#E2E8F0" strokeWidth="1.1" />
          <line x1="53" y1="33" x2="53" y2="43" stroke="#E2E8F0" strokeWidth="1.1" />
          {/* Chrome Pantheon grille & Spirit of Ecstasy */}
          <rect x="82.5" y="45" width="3.5" height="11" rx="0.8" fill="#E2E8F0" />
          <circle cx="84.5" cy="42" r="1.6" fill="#F8FAFC" />
          {/* Chrome coach waist trim & handles */}
          <line x1="16" y1="47" x2="80" y2="47" stroke="#CBD5E1" strokeWidth="0.9" opacity="0.8" />
          {/* 2 detailed chrome-rimmed wheels */}
          <circle cx="27" cy="59" r="8.2" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
          <circle cx="27" cy="59" r="4.5" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.9" />
          <circle cx="71" cy="59" r="8.2" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
          <circle cx="71" cy="59" r="4.5" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.9" />
        </g>
      )}

      {archetype === 'roberval-balance' && (
        <g>
          {/* Powder-coated blue-gray cast base */}
          <path d="M16 74 L22 61 H74 L80 74 Z" fill="#5C7691" stroke="#1E293B" strokeWidth="1.5" />
          {/* Central pillar & brass fan dial */}
          <rect x="44" y="42" width="8" height="20" rx="1.5" fill="#3D546D" stroke="#1E293B" strokeWidth="1.1" />
          <path d="M38 45 Q48 36 58 45 L54 53 H42 Z" fill="#FDE68A" stroke="#B45309" strokeWidth="1.2" />
          {/* Red-tipped pointer needle */}
          <line x1="48" y1="53" x2="48" y2="40" stroke="#DC2626" strokeWidth="1.8" strokeLinecap="round" />
          {/* Main balance beam + 0-5g rider bar + blue rider */}
          <rect x="18" y="48" width="60" height="4.5" rx="1.2" fill="#CBD5E1" stroke="#334155" strokeWidth="1" />
          <rect x="33" y="46.5" width="6" height="7" rx="1" fill="#2563EB" stroke="#93C5FD" strokeWidth="0.9" />
          {/* Left & Right stainless steel weighing pans */}
          <line x1="22" y1="36" x2="22" y2="50" stroke="#94A3B8" strokeWidth="2.4" />
          <ellipse cx="22" cy="35" rx="14" ry="3.8" fill="#E2E8F0" stroke="#475569" strokeWidth="1.4" />
          <line x1="74" y1="36" x2="74" y2="50" stroke="#94A3B8" strokeWidth="2.4" />
          <ellipse cx="74" cy="35" rx="14" ry="3.8" fill="#E2E8F0" stroke="#475569" strokeWidth="1.4" />
        </g>
      )}

      {archetype === 'roberval-weight-box' && (
        <g>
          {/* Hinged open lid tilted back */}
          <polygon points="18,22 78,22 74,40 22,40" fill="#7C4A22" stroke="#381E0B" strokeWidth="1.4" />
          {/* Wooden box body & dark foam interior */}
          <rect x="14" y="40" width="68" height="34" rx="2.5" fill="#5C3618" stroke="#381E0B" strokeWidth="1.6" />
          <rect x="19" y="44" width="58" height="24" rx="1.5" fill="#0F172A" />
          {/* Brass front clasp */}
          <rect x="43" y="68" width="10" height="4.5" rx="1" fill="#D9A838" />
          {/* 6 machined steel weights sitting in foam sockets */}
          {[
            { cx: 29, cy: 52, r: 6.2 },
            { cx: 48, cy: 52, r: 5.2 },
            { cx: 65, cy: 52, r: 4.4 },
            { cx: 30, cy: 63, r: 4.4 },
            { cx: 48, cy: 63, r: 3.7 },
            { cx: 64, cy: 63, r: 3.1 },
          ].map((w, idx) => (
            <g key={idx}>
              <circle cx={w.cx} cy={w.cy} r={w.r} fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
              <circle cx={w.cx} cy={w.cy - 0.8} r={w.r * 0.38} fill="#F8FAFC" />
            </g>
          ))}
        </g>
      )}

      {archetype === 'roberval-eraser' && (
        <g>
          <ellipse cx="48" cy="65" rx="28" ry="5" fill="rgba(15,23,42,0.22)" />
          {/* Cream rubber eraser body */}
          <rect x="18" y="42" width="60" height="20" rx="3" fill="#E6CB95" stroke="#92400E" strokeWidth="1.4" />
          {/* Blue/White printed paper sleeve */}
          <rect x="33" y="41" width="34" height="22" rx="1.5" fill="#1D4ED8" stroke="#1E3A8A" strokeWidth="1.3" />
          <rect x="36" y="46" width="28" height="12" rx="1" fill="#F8FAFC" />
          <text x="50" y="54.5" fill="#1E3A8A" fontSize="6.8" fontWeight="bold" textAnchor="middle" fontFamily="sans-serif">
            18.4g
          </text>
        </g>
      )}

      {archetype === 'roberval-chalk-box' && (
        <g>
          <ellipse cx="48" cy="72" rx="28" ry="5" fill="rgba(15,23,42,0.22)" />
          {/* HADA yellow/silver chalk box */}
          <rect x="20" y="24" width="56" height="44" rx="2.5" fill="#EAB308" stroke="#854D0E" strokeWidth="1.5" />
          <rect x="24" y="28" width="48" height="36" rx="1.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          <text x="48" y="42" fill="#B91C1C" fontSize="10" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">
            HADA
          </text>
          {/* Die-cut window showing white chalk sticks */}
          <rect x="31" y="47" width="34" height="11" rx="5.5" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
          {[36, 42, 48, 54, 60].map((cx) => (
            <line key={cx} x1={cx} y1="48.5" x2={cx} y2="56.5" stroke="#F8FAFC" strokeWidth="3.2" strokeLinecap="round" />
          ))}
        </g>
      )}

      {archetype === 'roberval-wood-block' && (
        <g>
          <ellipse cx="48" cy="69" rx="24" ry="5" fill="rgba(15,23,42,0.22)" />
          <rect x="26" y="36" width="44" height="30" rx="3" fill="#8F5426" stroke="#451A03" strokeWidth="1.6" />
          <line x1="30" y1="45" x2="66" y2="45" stroke="#572F10" strokeWidth="1.1" />
          <line x1="30" y1="54" x2="66" y2="54" stroke="#572F10" strokeWidth="1.1" />
          {/* Brass eyelet ring on top */}
          <circle cx="48" cy="29" r="5" fill="none" stroke="#D9A838" strokeWidth="2.4" />
        </g>
      )}

      {archetype === 'roberval-mystery-weight' && (
        <g>
          <ellipse cx="48" cy="72" rx="20" ry="4.5" fill="rgba(15,23,42,0.26)" />
          {/* Dark bronze machined mystery weight + brass collar */}
          <path d="M30 40 V68 C30 72 66 72 66 68 V40 Z" fill="#2C1F16" stroke="#0F172A" strokeWidth="1.6" />
          <rect x="30" y="51" width="36" height="6" fill="#C28E2B" />
          <ellipse cx="48" cy="40" rx="18" ry="5" fill="#443022" stroke="#C28E2B" strokeWidth="1.3" />
          <rect x="44" y="27" width="8" height="12" rx="2" fill="#2C1F16" stroke="#C28E2B" strokeWidth="1" />
          <circle cx="48" cy="25" r="5" fill="#C28E2B" />
          <text x="48" y="65" fill="#FDE68A" fontSize="12" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">
            ?
          </text>
        </g>
      )}

      {(archetype === 'digital-timer-mc964' || archetype === 'stopwatch') && (
        <g>
          {/* Chrome bail handle / stand at bottom */}
          <path
            d="M14 54 V75 H82 V54"
            fill="none"
            stroke="#94A3B8"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Rubber feet */}
          <rect x="17" y="72" width="8" height="3.5" rx="1" fill="#0F172A" />
          <rect x="71" y="72" width="8" height="3.5" rx="1" fill="#0F172A" />

          {/* Main powder-coated cream metal body */}
          <rect
            x="14"
            y="24"
            width="68"
            height="46"
            rx="4.5"
            fill="#EDE8DC"
            stroke="#64748B"
            strokeWidth="1.6"
          />
          {/* Dark front bezel */}
          <rect
            x="16.5"
            y="26.5"
            width="63"
            height="41"
            rx="3.2"
            fill="#2B313B"
          />
          {/* Brushed aluminum faceplate (Hình 1.5a) */}
          <rect
            x="18.5"
            y="28.5"
            width="59"
            height="37"
            rx="2.2"
            fill="#E2E6EC"
            stroke="#94A3B8"
            strokeWidth="0.9"
          />

          {/* 4-Digit Red 7-Segment LED Window (top left) */}
          <rect
            x="22"
            y="32"
            width="30"
            height="14"
            rx="1.6"
            fill="#140406"
            stroke="#475569"
            strokeWidth="1.1"
          />
          <text
            x="49"
            y="42.5"
            fill="#FF2A2A"
            fontSize="10.2"
            fontWeight="900"
            fontFamily="monospace"
            textAnchor="end"
          >
            0.000
          </text>

          {/* (1) THANG ĐO toggle switch (bottom left) */}
          <circle cx="30" cy="56" r="4" fill="#94A3B8" stroke="#334155" strokeWidth="1" />
          <line x1="30" y1="56" x2="30" y2="51" stroke="#F8FAFC" strokeWidth="2.2" strokeLinecap="round" />

          {/* (3) Red RESET push-button (bottom center) */}
          <circle cx="46" cy="56" r="4.2" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.1" />

          {/* (2) White fluted MODE rotary knob (right side) */}
          <circle cx="64" cy="48" r="8.2" fill="#F8FAFC" stroke="#475569" strokeWidth="1.3" />
          <line x1="64" y1="48" x2="59" y2="43" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {archetype === 'ac-power-strip-220v' && (
        <g>
          {/* Bench AC 220V source box (top right) */}
          <rect x="64" y="16" width="18" height="20" rx="2.5" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
          <rect x="67" y="19" width="12" height="14" rx="1.2" fill="#F1F5F9" />
          <circle cx="76.5" cy="21.5" r="1.4" fill="#22C55E" />
          {/* Coiled white extension cord */}
          <path
            d="M36 27 C42 20, 56 22, 60 32 C64 42, 56 58, 48 56 C40 54, 44 38, 56 36 C64 35, 70 30, 72 26"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M36 27 C42 20, 56 22, 60 32 C64 42, 56 58, 48 56 C40 54, 44 38, 56 36 C64 35, 70 30, 72 26"
            fill="none"
            stroke="#94A3B8"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.55"
          />
          {/* Main white Điện Quang 3-socket extension strip */}
          <rect x="16" y="24" width="24" height="58" rx="4" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.5" />
          {/* Red master rocker switch bezel & actuator */}
          <rect x="21" y="29" width="14" height="6.5" rx="1.2" fill="#0F172A" />
          <rect x="23" y="30.5" width="7" height="3.5" rx="0.8" fill="#EF4444" />
          {/* 3 universal 220V sockets */}
          {[43, 56, 69].map((cy) => (
            <g key={cy}>
              <rect x="20" y={cy - 4.5} width="16" height="9" rx="1.5" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="0.8" />
              <circle cx="24.5" cy={cy} r="1.7" fill="#0F172A" />
              <circle cx="31.5" cy={cy} r="1.7" fill="#0F172A" />
            </g>
          ))}
        </g>
      )}

      {archetype === 'optical-beam-lamp' && (
        <g>
          {/* Dark anodized optical bench */}
          <rect x="6" y="70" width="84" height="8" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
          {/* 6V/12V power supply box on far left */}
          <rect x="9" y="54" width="16" height="16" rx="2" fill="#334155" stroke="#64748B" strokeWidth="1.1" />
          <rect x="12" y="59" width="4" height="6" rx="0.8" fill="#DC2626" />
          <circle cx="20" cy="62" r="1.5" fill="#FBBF24" />
          {/* Red & Green curved banana cables */}
          <path d="M22 61 C26 57, 25 48, 29 45" fill="none" stroke="#DC2626" strokeWidth="1.5" />
          <path d="M24 64 C28 60, 27 51, 29 48" fill="none" stroke="#16A34A" strokeWidth="1.5" />
          {/* Black vernier pedestal stand */}
          <rect x="33" y="65" width="16" height="5" rx="1.2" fill="#0F172A" />
          <rect x="37" y="56" width="8" height="9" rx="1" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
          <rect x="39.5" y="50" width="3" height="6" fill="#CBD5E1" />
          {/* Steel-blue cylindrical lamp barrel */}
          <rect x="28" y="39" width="30" height="12" rx="3" fill="#4379B2" stroke="#1E3A5F" strokeWidth="1.3" />
          {/* Top slider slot & knurled red thumb knob */}
          <rect x="39" y="39.5" width="14" height="2.4" rx="1" fill="#0F172A" />
          <rect x="44" y="33.5" width="5" height="6" rx="1.2" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1" />
          {/* Front black bezel & converging glass lens */}
          <rect x="56" y="38.5" width="3.5" height="13" rx="1" fill="#1E293B" />
          <ellipse cx="59.5" cy="45" rx="1.8" ry="5.5" fill="#BAE6FD" opacity="0.85" />
          {/* Golden volumetric light beam & ray arrows */}
          <polygon points="61,40 90,37 90,53 61,50" fill="#FBBF24" opacity="0.28" />
          <line x1="61" y1="41" x2="88" y2="41" stroke="#FDE047" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="61" y1="45" x2="89" y2="45" stroke="#FEF08A" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="61" y1="49" x2="88" y2="49" stroke="#FDE047" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}

      {(archetype === 'spring-dynamometer-stb-1n' ||
        archetype === 'spring-dynamometer-stb-2-5n' ||
        archetype === 'spring-dynamometer-stb-5n') && (
        <g>
          {/* Top suspension ring & collar */}
          <circle cx="48" cy="14" r="4.5" fill="none" stroke="#CBD5E1" strokeWidth="2.4" />
          <rect x="43" y="18" width="10" height="4" rx="1.5" fill="#94A3B8" />
          {/* Yellow STB cylindrical body */}
          <rect
            x="38"
            y="22"
            width="20"
            height="46"
            rx="5"
            fill="#FACC15"
            stroke="#A16207"
            strokeWidth="1.6"
          />
          {/* Subtle acrylic cylinder sheen */}
          <rect x="40" y="24" width="4" height="42" rx="2" fill="rgba(255,255,255,0.32)" />
          {/* Header badge text */}
          <text
            x="48"
            y="32"
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="800"
            fill="#0F172A"
            fontFamily="sans-serif"
          >
            {archetype === 'spring-dynamometer-stb-1n'
              ? '1N'
              : archetype === 'spring-dynamometer-stb-2-5n'
                ? '2.5N'
                : '5N'}
          </text>
          {/* Central viewing slot & helical spring */}
          <rect x="45.5" y="36" width="5" height="27" rx="1.5" fill="#451A03" />
          <path
            d="M46.5 38 L49.5 40 L46.5 42 L49.5 44 L46.5 46 L49.5 48"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="1.2"
          />
          {/* Scale tick marks */}
          {[40, 45, 50, 55, 60].map((ty) => (
            <line
              key={ty}
              x1="52"
              y1={ty}
              x2="56"
              y2={ty}
              stroke="#0F172A"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          ))}
          {/* Red indicator pointer */}
          <rect
            x="41"
            y={
              archetype === 'spring-dynamometer-stb-1n'
                ? 44
                : archetype === 'spring-dynamometer-stb-2-5n'
                  ? 48
                  : 52
            }
            width="14"
            height="3"
            rx="1"
            fill="#EF4444"
          />
          {/* Bottom stainless pull rod & hook */}
          <path
            d="M48 68 V77 C48 82.5, 55 82.5, 55 77.5"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>
      )}

      {archetype === 'spring-dynamometer-stb-stand' && (
        <g>
          {/* Heavy beveled rectangular retort base */}
          <rect x="14" y="72" width="28" height="8" rx="2.5" fill="#1E293B" stroke="#475569" strokeWidth="1.4" />
          {/* Socket flange */}
          <rect x="24" y="67" width="8" height="5" rx="1.2" fill="#334155" />
          {/* Vertical stand pole */}
          <rect x="25.5" y="14" width="5" height="54" rx="2" fill="#334155" stroke="#0F172A" strokeWidth="1.2" />
          {/* Bosshead clamp with dual thumbscrews */}
          <rect x="22" y="19" width="12" height="9" rx="1.8" fill="#0F172A" stroke="#475569" strokeWidth="1" />
          <line x1="16" y1="23.5" x2="22" y2="23.5" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
          {/* Horizontal crossbar */}
          <rect x="23" y="21.5" width="59" height="4.2" rx="2" fill="#475569" stroke="#1E293B" strokeWidth="1" />
          {/* 3 Hanging Eyelets */}
          {[42, 58, 74].map((hx) => (
            <g key={hx}>
              <line x1={hx} y1="25.5" x2={hx} y2="29" stroke="#CBD5E1" strokeWidth="1.8" />
              <circle cx={hx} cy="32.5" r="3.6" fill="none" stroke="#E2E8F0" strokeWidth="1.8" />
              <circle cx={hx} cy="32.5" r="5.5" fill="none" stroke="#10B981" strokeWidth="0.9" strokeDasharray="2 2" opacity="0.7" />
            </g>
          ))}
        </g>
      )}

      {archetype === 'laser-3beam-source' && (
        <g>
          {/* Rounded white ABS laser box with 3 red switches & 3 barrels */}
          <rect x="20" y="25" width="38" height="46" rx="7" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
          <rect x="28" y="31" width="12" height="7" rx="1.5" fill="#DC2626" stroke="#18181B" strokeWidth="1" />
          <rect x="28" y="44.5" width="12" height="7" rx="1.5" fill="#DC2626" stroke="#18181B" strokeWidth="1" />
          <rect x="28" y="58" width="12" height="7" rx="1.5" fill="#DC2626" stroke="#18181B" strokeWidth="1" />
          <rect x="58" y="31.5" width="9" height="6" rx="1.5" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />
          <rect x="58" y="45" width="9" height="6" rx="1.5" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />
          <rect x="58" y="58.5" width="9" height="6" rx="1.5" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />
          <line x1="68" y1="34.5" x2="86" y2="34.5" stroke="#FF1E56" strokeWidth="2" strokeLinecap="round" />
          <line x1="68" y1="48" x2="86" y2="48" stroke="#FF1E56" strokeWidth="2" strokeLinecap="round" />
          <line x1="68" y1="61.5" x2="86" y2="61.5" stroke="#FF1E56" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {archetype === 'optic-prism-60' && (
        <g>
          <polygon
            points="48,18 20,72 76,72"
            fill="#BAE6FD"
            fillOpacity="0.38"
            stroke="#38BDF8"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="10" y1="44" x2="34" y2="44" stroke="#FF1E56" strokeWidth="2" strokeLinecap="round" />
          <line x1="34" y1="44" x2="64" y2="52" stroke="#F8FAFC" strokeWidth="1.6" />
          <line x1="64" y1="52" x2="88" y2="62" stroke="#EF4444" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="64" y1="52" x2="86" y2="70" stroke="#0EA5E9" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {archetype === 'optic-lens-converging' && (
        <g>
          <path
            d="M48 16 Q62 48 48 80 Q34 48 48 16 Z"
            fill="#BAE6FD"
            fillOpacity="0.4"
            stroke="#38BDF8"
            strokeWidth="2.2"
          />
          <line x1="48" y1="20" x2="48" y2="76" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 2" />
          <circle cx="48" cy="48" r="2.2" fill="#F8FAFC" />
          <line x1="12" y1="34" x2="46" y2="34" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="12" y1="48" x2="86" y2="48" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="12" y1="62" x2="46" y2="62" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="46" y1="34" x2="84" y2="56" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="46" y1="62" x2="84" y2="40" stroke="#FF1E56" strokeWidth="1.8" />
          <circle cx="70" cy="48" r="2.6" fill="#FB7185" />
        </g>
      )}

      {archetype === 'optic-lens-diverging' && (
        <g>
          <path
            d="M36 16 L60 16 Q51 48 60 80 L36 80 Q45 48 36 16 Z"
            fill="#BAE6FD"
            fillOpacity="0.4"
            stroke="#38BDF8"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="48" y1="20" x2="48" y2="76" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 2" />
          <circle cx="48" cy="48" r="2.2" fill="#F8FAFC" />
          <line x1="12" y1="33" x2="45" y2="33" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="12" y1="48" x2="86" y2="48" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="12" y1="63" x2="45" y2="63" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="51" y1="33" x2="85" y2="20" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="51" y1="63" x2="85" y2="76" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="25" y1="48" x2="51" y2="33" stroke="#F472B6" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
          <line x1="25" y1="48" x2="51" y2="63" stroke="#F472B6" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
        </g>
      )}

      {archetype === 'optic-lens-plano-convex' && (
        <g>
          <path
            d="M40 16 L46 16 Q63 48 46 80 L40 80 Z"
            fill="#BAE6FD"
            fillOpacity="0.4"
            stroke="#38BDF8"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="12" y1="34" x2="40" y2="34" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="12" y1="48" x2="86" y2="48" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="12" y1="62" x2="40" y2="62" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="52" y1="34" x2="85" y2="54" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="52" y1="62" x2="85" y2="42" stroke="#FF1E56" strokeWidth="1.8" />
        </g>
      )}

      {archetype === 'optic-lens-plano-concave' && (
        <g>
          <path
            d="M36 16 L58 16 Q46 48 58 80 L36 80 Z"
            fill="#BAE6FD"
            fillOpacity="0.4"
            stroke="#38BDF8"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="12" y1="33" x2="36" y2="33" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="12" y1="48" x2="86" y2="48" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="12" y1="63" x2="36" y2="63" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="51" y1="33" x2="85" y2="21" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="51" y1="63" x2="85" y2="75" stroke="#FF1E56" strokeWidth="1.8" />
          <line x1="25" y1="48" x2="51" y2="33" stroke="#F472B6" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
          <line x1="25" y1="48" x2="51" y2="63" stroke="#F472B6" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
        </g>
      )}

      {archetype === 'test-tube-rack-6' && (
        <g>
          <rect x="14" y="66" width="68" height="7" rx="1.5" fill="#B45309" stroke="#78350F" strokeWidth="1.2" />
          <rect x="16" y="40" width="64" height="6" rx="1.5" fill="#D97706" stroke="#78350F" strokeWidth="1.2" />
          <rect x="18" y="45" width="5" height="22" fill="#B45309" stroke="#78350F" strokeWidth="1" />
          <rect x="73" y="45" width="5" height="22" fill="#B45309" stroke="#78350F" strokeWidth="1" />
          <rect x="26" y="20" width="8" height="45" rx="4" fill="#BAE6FD" fillOpacity="0.45" stroke="#38BDF8" strokeWidth="1.5" />
          <rect x="38" y="20" width="8" height="45" rx="4" fill="#BAE6FD" fillOpacity="0.45" stroke="#38BDF8" strokeWidth="1.5" />
          <rect x="50" y="20" width="8" height="45" rx="4" fill="#BAE6FD" fillOpacity="0.45" stroke="#38BDF8" strokeWidth="1.5" />
          <rect x="62" y="20" width="8" height="45" rx="4" fill="#BAE6FD" fillOpacity="0.45" stroke="#38BDF8" strokeWidth="1.5" />
          <line x1="28" y1="53" x2="28" y2="66" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="48" y1="53" x2="48" y2="66" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="68" y1="53" x2="68" y2="66" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}

      {archetype === 'wooden-test-tube-clamp' && (
        <g>
          <path d="M22 44 L44 44 L48 41 L74 37 L75 43 L48 46 L42 48 L22 48 Z" fill="#92400E" stroke="#451A03" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M22 52 L44 52 L48 55 L74 59 L75 53 L48 50 L42 48 L22 48 Z" fill="#B45309" stroke="#451A03" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="48" cy="48" r="4.5" fill="none" stroke="#94A3B8" strokeWidth="2" />
          <circle cx="48" cy="48" r="1.5" fill="#CBD5E1" />
        </g>
      )}

      {archetype === 'watch-glass-dish' && (
        <g>
          <path d="M18 46 Q48 64 78 46" fill="#BAE6FD" fillOpacity="0.35" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="48" cy="46" rx="30" ry="7" fill="#E0F2FE" fillOpacity="0.3" stroke="#7DD3FC" strokeWidth="1.4" />
          <circle cx="44" cy="48" r="2" fill="#38BDF8" />
          <circle cx="49" cy="49" r="2.2" fill="#0284C7" />
          <circle cx="53" cy="47.5" r="1.8" fill="#7DD3FC" />
        </g>
      )}

      {archetype === 'glass-stirring-rod' && (
        <g>
          <line x1="16" y1="74" x2="80" y2="20" stroke="#7DD3FC" strokeWidth="6" strokeLinecap="round" strokeOpacity="0.55" />
          <line x1="16" y1="74" x2="80" y2="20" stroke="#E0F2FE" strokeWidth="2" strokeLinecap="round" />
          <circle cx="80" cy="20" r="2.5" fill="#F8FAFC" fillOpacity="0.85" />
          <circle cx="16" cy="74" r="2.5" fill="#F8FAFC" fillOpacity="0.85" />
        </g>
      )}

      {archetype === 'evaporating-porcelain-dish' && (
        <g>
          <path
            d="M18 44 C20 66, 76 66, 78 44 L83 41 C80 46, 76 47, 74 47 C70 62, 26 62, 22 47 Z"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <ellipse cx="48" cy="44" rx="30" ry="8.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.6" />
          <ellipse cx="48" cy="45.5" rx="22" ry="5.2" fill="#E2E8F0" fillOpacity="0.45" />
          <rect x="38" y="61" width="20" height="3.5" rx="1" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />
        </g>
      )}

      {archetype === 'moment-torque-stand' && (
        <g>
          {/* Cast iron trapezoid base & rubber feet */}
          <path d="M31 76 L65 76 L62 81 L34 81 Z" fill="#1E293B" stroke="#475569" strokeWidth="1.4" />
          <rect x="44" y="69" width="8" height="7" rx="1.2" fill="#334155" />
          <rect x="43.5" y="67.5" width="9" height="2" rx="0.8" fill="#EAB308" />
          {/* Chrome stand rod + brass finial */}
          <rect x="46" y="16" width="4" height="52" rx="1.5" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          <circle cx="48" cy="15" r="2.8" fill="#EAB308" stroke="#92400E" strokeWidth="0.8" />
          {/* Clamp */}
          <rect x="42.5" y="29" width="11" height="9" rx="1.8" fill="#334155" stroke="#64748B" strokeWidth="1" />
          {/* Perforated white plastic beam */}
          <rect x="10" y="30" width="76" height="8" rx="3" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.4" />
          {/* Pivot axle O */}
          <circle cx="48" cy="34" r="3" fill="#0284C7" stroke="#E0F2FE" strokeWidth="1" />
          {/* Textbook holes A, B, C */}
          <circle cx="21" cy="34.5" r="2.1" fill="#0F172A" stroke="#D97706" strokeWidth="1" />
          <circle cx="34.5" cy="34.5" r="2.1" fill="#0F172A" stroke="#D97706" strokeWidth="1" />
          <circle cx="75" cy="34.5" r="2.1" fill="#0F172A" stroke="#D97706" strokeWidth="1" />
          {/* Secondary holes */}
          {[14.5, 27.5, 41, 55, 61.5, 68.5, 81.5].map((hx) => (
            <circle key={hx} cx={hx} cy="34.5" r="1.2" fill="#64748B" />
          ))}
          {/* Subtle force vector preview on A */}
          <line x1="21" y1="37" x2="21" y2="54" stroke="#F43F5E" strokeWidth="1.8" strokeLinecap="round" />
          <polygon points="21,57 18.2,52 23.8,52" fill="#F43F5E" />
        </g>
      )}

      {archetype === 'ph-paper-booklet' && (
        <g>
          {/* Tập giấy pH mở: trái xấp giấy vàng, phải bảng so màu 2 hàng */}
          <rect x="14" y="26" width="68" height="44" rx="3" fill="#FFFFFF" stroke="#475569" strokeWidth="1.8" />
          <line x1="48" y1="26" x2="48" y2="70" stroke="#94A3B8" strokeWidth="1.2" />
          {/* Xấp giấy vàng bên trái (kẻ răng cưa) */}
          {[20, 26, 32, 38].map((x) => (
            <rect key={x} x={x} y="32" width="5" height="32" fill="#FACC15" stroke="#D9A406" strokeWidth="0.8" />
          ))}
          {/* Ghim bạc */}
          <rect x="18" y="30" width="26" height="3" rx="1" fill="#CBD5E1" stroke="#64748B" strokeWidth="0.8" />
          {/* Bảng so màu bên phải: hàng lẻ + hàng chẵn */}
          {['#D9531E', '#E67E22', '#F5B041', '#C4A819'].map((c, i) => (
            <rect key={`t${i}`} x={52 + i * 7} y="32" width="6" height="10" fill={c} stroke="#0F172A" strokeWidth="0.4" />
          ))}
          {['#D95B1E', '#EB8C1E', '#F4D01E', '#9E941A'].map((c, i) => (
            <rect key={`b${i}`} x={52 + i * 7} y="46" width="6" height="10" fill={c} stroke="#0F172A" strokeWidth="0.4" />
          ))}
          <text x="65" y="67" fill="#475569" fontSize="6" fontWeight="bold" textAnchor="middle">
            pH 1–14
          </text>
        </g>
      )}

      {archetype === 'ph-paper-strip' && (
        <g>
          {/* Mẩu giấy pH rời: dải vàng, đầu nhúng đổi màu đỏ cam (pH ≈ 1) */}
          <rect x="16" y="40" width="64" height="14" rx="2" fill="#FACC15" stroke="#D9A406" strokeWidth="1.4" />
          <rect x="16" y="40" width="18" height="14" rx="2" fill="#D9531E" stroke="#B45309" strokeWidth="1" />
          <text x="48" y="66" fill="#475569" fontSize="6.5" fontWeight="bold" textAnchor="middle">
            pH ≈ 1
          </text>
        </g>
      )}

      {/* Giấy quỳ tím (đợt định lượng) */}
      {archetype === 'litmus-paper-booklet-blue' && (
        <g>
          {/* Tập quỳ xanh: bìa trắng + xấp quỳ xanh song song + dải băng */}
          <rect x="14" y="26" width="68" height="44" rx="3" fill="#FFFFFF" stroke="#475569" strokeWidth="1.8" />
          {[20, 26, 32, 38].map((x) => (
            <rect key={x} x={x} y="32" width="5" height="32" fill="#2563EB" stroke="#1E40AF" strokeWidth="0.8" />
          ))}
          <rect x="18" y="46" width="26" height="4" rx="1" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.8" />
          <text x="65" y="52" fill="#2563EB" fontSize="7" fontWeight="bold" textAnchor="middle">
            QUỲ
          </text>
          <text x="65" y="62" fill="#2563EB" fontSize="7" fontWeight="bold" textAnchor="middle">
            XANH
          </text>
        </g>
      )}

      {archetype === 'litmus-paper-booklet-red' && (
        <g>
          {/* Tập quỳ đỏ: bìa trắng + xấp quỳ đỏ song song + dải băng */}
          <rect x="14" y="26" width="68" height="44" rx="3" fill="#FFFFFF" stroke="#475569" strokeWidth="1.8" />
          {[20, 26, 32, 38].map((x) => (
            <rect key={x} x={x} y="32" width="5" height="32" fill="#DC2626" stroke="#991B1B" strokeWidth="0.8" />
          ))}
          <rect x="18" y="46" width="26" height="4" rx="1" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.8" />
          <text x="65" y="52" fill="#DC2626" fontSize="7" fontWeight="bold" textAnchor="middle">
            QUỲ
          </text>
          <text x="65" y="62" fill="#DC2626" fontSize="7" fontWeight="bold" textAnchor="middle">
            ĐỎ
          </text>
        </g>
      )}

      {archetype === 'litmus-paper-strip-blue' && (
        <g>
          {/* Mẩu quỳ xanh rời: dải xanh, đầu nhúng hóa đỏ (acid) */}
          <rect x="16" y="40" width="64" height="14" rx="2" fill="#2563EB" stroke="#1E40AF" strokeWidth="1.4" />
          <rect x="16" y="40" width="18" height="14" rx="2" fill="#DC2626" stroke="#991B1B" strokeWidth="1" />
          <text x="48" y="66" fill="#475569" fontSize="6.5" fontWeight="bold" textAnchor="middle">
            Quỳ xanh → đỏ (acid)
          </text>
        </g>
      )}

      {archetype === 'litmus-paper-strip-red' && (
        <g>
          {/* Mẩu quỳ đỏ rời: dải đỏ, đầu nhúng hóa xanh (base) */}
          <rect x="16" y="40" width="64" height="14" rx="2" fill="#DC2626" stroke="#991B1B" strokeWidth="1.4" />
          <rect x="16" y="40" width="18" height="14" rx="2" fill="#2563EB" stroke="#1E40AF" strokeWidth="1" />
          <text x="48" y="66" fill="#475569" fontSize="6.5" fontWeight="bold" textAnchor="middle">
            Quỳ đỏ → xanh (base)
          </text>
        </g>
      )}

      {/* Thí nghiệm Natri + Clo → Muối ăn (2Na + Cl₂ → 2NaCl) */}
      {archetype === 'chemical-bottle-na-metal' && (
        <g>
          {/* Lọ thủy tinh miệng rộng: dầu vàng nâu + khối natri trắng bạc */}
          <rect x="34" y="22" width="28" height="50" rx="4" fill="#E0F2FE" fillOpacity="0.45" stroke="#64748B" strokeWidth="1.8" />
          <rect x="34" y="52" width="28" height="20" fill="#A67C2E" fillOpacity="0.75" />
          <rect x="40" y="56" width="8" height="7" rx="2" fill="#D7DDE3" stroke="#94A3B8" strokeWidth="1" />
          <rect x="50" y="60" width="7" height="6" rx="2" fill="#D7DDE3" stroke="#94A3B8" strokeWidth="1" />
          <rect x="32" y="16" width="32" height="8" rx="2" fill="#1F2937" />
          <rect x="38" y="32" width="20" height="14" fill="#FFFFFF" stroke="#64748B" strokeWidth="0.8" />
          <text x="48" y="42" fill="#0F172A" fontSize="8" fontWeight="bold" textAnchor="middle">Na</text>
        </g>
      )}

      {archetype === 'metal-tongs' && (
        <g>
          {/* Kẹp gắp kim loại dài: 2 càng + khớp chuôi + mẩu natri ở đầu kẹp */}
          <rect x="14" y="40" width="58" height="4" rx="2" fill="#B8C2CC" stroke="#64748B" strokeWidth="1" transform="rotate(-4 48 42)" />
          <rect x="14" y="50" width="58" height="4" rx="2" fill="#B8C2CC" stroke="#64748B" strokeWidth="1" transform="rotate(4 48 52)" />
          <circle cx="16" cy="47" r="5" fill="#94A3B8" stroke="#64748B" strokeWidth="1" />
          <rect x="70" y="42" width="7" height="8" rx="1.5" fill="#D7DDE3" stroke="#94A3B8" strokeWidth="1" />
        </g>
      )}

      {archetype === 'combustion-spoon' && (
        <g>
          {/* Muỗng đốt: cán dài + lòng thìa + mẩu natri sáng cam */}
          <rect x="12" y="44" width="56" height="4" rx="2" fill="#B8C2CC" stroke="#64748B" strokeWidth="1" />
          <ellipse cx="72" cy="46" rx="9" ry="6" fill="#94A3B8" stroke="#64748B" strokeWidth="1.2" />
          <circle cx="72" cy="44" r="4" fill="#FF8C1A" stroke="#EA580C" strokeWidth="1" />
        </g>
      )}

      {archetype === 'rubber-stopper-spoon' && (
        <g>
          {/* Nút cao su hình nón cụt + thìa sắt xuyên qua */}
          <path d="M40 22 L56 22 L60 44 L36 44 Z" fill="#3F3A36" stroke="#1F2937" strokeWidth="1.4" />
          <rect x="46" y="44" width="4" height="26" fill="#B8C2CC" stroke="#64748B" strokeWidth="1" />
          <ellipse cx="48" cy="72" rx="7" ry="4.5" fill="#94A3B8" stroke="#64748B" strokeWidth="1" />
        </g>
      )}

      {archetype === 'sodium-knife' && (
        <g>
          {/* Dao cắt natri: cán đen + lưỡi thép */}
          <rect x="12" y="43" width="30" height="9" rx="3" fill="#1F2937" />
          <path d="M42 43 L78 43 L84 47.5 L42 52 Z" fill="#D7DDE3" stroke="#64748B" strokeWidth="1.2" />
        </g>
      )}

      {/* Thí nghiệm Dây sắt + Clo → Sắt(III) chloride (2Fe + 3Cl₂ → 2FeCl₃) */}
      {archetype === 'iron-wire-coil' && (
        <g>
          {/* Dây sắt cuộn lò xo: 5 vòng xoắn + đuôi thẳng + mẩu than đen ở đầu */}
          <path d="M20 48 q4 -10 8 0 q4 10 8 0 q4 -10 8 0 q4 10 8 0 q4 -10 8 0" fill="none" stroke="#8A8F96" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="60" y1="48" x2="82" y2="48" stroke="#8A8F96" strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="14,44 20,40 22,48 18,53" fill="#1A1A1A" stroke="#000000" strokeWidth="0.8" />
          <text x="48" y="68" fill="#475569" fontSize="6.5" fontWeight="bold" textAnchor="middle">Fe • Ø 1 mm • ~1 g</text>
        </g>
      )}

      {archetype === 'moment-hooked-weight-box' && (
        <g>
          {/* Open tilted hardwood lid with acrylic window */}
          <path d="M20 22 L76 22 L72 42 L24 42 Z" fill="#6B3A1B" stroke="#451A03" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M27 25.5 L69 25.5 L66.5 38.5 L29.5 38.5 Z" fill="#BAE6FD" fillOpacity="0.32" stroke="#93C5FD" strokeWidth="1" />
          {/* Hardwood box shell */}
          <rect x="18" y="42" width="60" height="33" rx="4" fill="#5C3317" stroke="#3E1E09" strokeWidth="1.5" />
          {/* Charcoal foam deck */}
          <rect x="22" y="45" width="52" height="24" rx="2.5" fill="#141923" stroke="#334155" strokeWidth="1" />
          {/* 2x3 hooked brass weights inside wells */}
          {[31, 48, 65].map((cx, cIdx) => (
            <g key={`row1-${cx}`}>
              <circle cx={cx} cy="52" r="5.6" fill="url(#brassGrad)" stroke="#78350F" strokeWidth="0.9" />
              <circle cx={cx} cy="52" r="2" fill="#F1F5F9" />
              <circle cx={cx} cy="63.5" r="5.6" fill="url(#brassGrad)" stroke="#78350F" strokeWidth="0.9" />
              <circle cx={cx} cy="63.5" r="2" fill={cIdx === 0 ? '#7C3AED' : cIdx === 1 ? '#E11D48' : '#0D9488'} />
            </g>
          ))}
          {/* Brass front latch & nameplate */}
          <rect x="43" y="70.5" width="10" height="4.5" rx="1" fill="#F59E0B" stroke="#78350F" strokeWidth="0.9" />
          <rect x="33" y="41.2" width="30" height="3.2" rx="0.8" fill="#F59E0B" stroke="#78350F" strokeWidth="0.7" />
        </g>
      )}
      {archetype === 'crystallizing-dish' && (
        <g>
          {/* Đĩa kết tinh thủy tinh borosilicate 1000 mL có mỏ rót */}
          <path
            d="M17 40 L21 71 C21.5 75.5 34 79 48 79 C62 79 74.5 75.5 75 71 L79 40 Z"
            fill="url(#glassGrad)"
            stroke="#7DD3FC"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <ellipse cx="48" cy="40" rx="31" ry="8.5" fill="#E0F2FE" fillOpacity="0.28" stroke="#BAE6FD" strokeWidth="1.8" />
          {/* Mỏ rót bên phải */}
          <path d="M77 38.5 L85 37 L78 44" fill="#BAE6FD" fillOpacity="0.45" stroke="#BAE6FD" strokeWidth="1.5" strokeLinejoin="round" />
          <ellipse cx="48" cy="72" rx="26.5" ry="5" fill="#BAE6FD" fillOpacity="0.22" stroke="#7DD3FC" strokeWidth="1" />
          <path d="M27 48 L29 68" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <text x="48" y="60" fill="#E0F2FE" fontSize="6.5" fontWeight="bold" textAnchor="middle" opacity="0.9">
            1000 mL
          </text>
        </g>
      )}

      {archetype === 'white-paper' && (
        <g>
          {/* Tờ giấy trắng A4 đặt nghiêng trên mặt bàn */}
          <polygon
            points="22,68 33,28 78,34 67,74"
            fill="#CBD5E1"
            opacity="0.55"
          />
          <polygon
            points="20,66 31,24 76,30 65,72"
            fill="#F8FAFC"
            stroke="#94A3B8"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Góc gấp nhẹ */}
          <polygon points="65,72 56,70.5 67.5,62" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="0.9" strokeLinejoin="round" />
          <text
            x="48"
            y="52"
            fill="#64748B"
            fontSize="11"
            fontWeight="800"
            textAnchor="middle"
            transform="rotate(8 48 52)"
            opacity="0.75"
          >
            A4
          </text>
        </g>
      )}

      {archetype === 'al-powder-bottle' && (
        <g>
          {/* Lọ bột nhôm Al trắng HDPE, nắp vặn đen, nhãn Liberty đỏ-trắng */}
          <path
            d="M36 33 H60 L67 40 V76 C67 79 64 81 60 81 H36 C32 81 29 79 29 76 V40 Z"
            fill="#F8FAFC"
            stroke="#64748B"
            strokeWidth="1.6"
          />
          {/* Nắp vặn đen có gân chống trượt */}
          <rect x="34" y="16" width="28" height="17" rx="3" fill="#1E293B" stroke="#0F172A" strokeWidth="1.4" />
          {[38, 43, 48, 53, 58].map((rx) => (
            <line key={rx} x1={rx} y1="18" x2={rx} y2="31" stroke="#475569" strokeWidth="1.2" />
          ))}
          {/* Nhãn trắng + dải đỏ */}
          <rect x="30" y="45" width="36" height="29" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
          <rect x="30" y="45" width="36" height="6" fill="#DC2626" />
          <text x="48" y="49.5" fill="#FFFFFF" fontSize="4.2" fontWeight="bold" textAnchor="middle">
            ALUMINUM
          </text>
          <text x="48" y="61" fill="#0F172A" fontSize="10.5" fontWeight="900" textAnchor="middle">
            Al
          </text>
          <text x="48" y="70.5" fill="#475569" fontSize="5.4" fontWeight="bold" textAnchor="middle">
            Powder · 100 g
          </text>
        </g>
      )}

      {archetype === 'glass-basin' && (
        <g>
          {/* Chậu thủy tinh lớn 500 mL chứa nước */}
          <path
            d="M16 36 L22 72 C22.5 76 34 79 48 79 C62 79 73.5 76 74 72 L80 36 Z"
            fill="url(#glassGrad)"
            stroke="#7DD3FC"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Nước bên trong */}
          <path
            d="M19.5 52 L22.5 71 C23 74.5 34 77.5 48 77.5 C62 77.5 73 74.5 73.5 71 L76.5 52 Z"
            fill="url(#waterGrad)"
          />
          <ellipse cx="48" cy="52" rx="28.5" ry="5.5" fill="#38BDF8" fillOpacity="0.48" stroke="#BAE6FD" strokeWidth="1" />
          <ellipse cx="48" cy="36" rx="32" ry="7.5" fill="#E0F2FE" fillOpacity="0.22" stroke="#BAE6FD" strokeWidth="1.8" />
          <path d="M25 45 L27 66" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        </g>
      )}

      {archetype === 'petri-dish' && (
        <g>
          {/* Đĩa Petri thủy tinh nông có nắp đậy lệch nhẹ */}
          <path
            d="M18 51 V64 C18 69 31.5 73 48 73 C64.5 73 78 69 78 64 V51 Z"
            fill="url(#glassGrad)"
            stroke="#7DD3FC"
            strokeWidth="1.6"
          />
          <ellipse cx="48" cy="51" rx="30" ry="7.5" fill="#E0F2FE" fillOpacity="0.28" stroke="#BAE6FD" strokeWidth="1.6" />
          {/* Nắp thủy tinh phía trên */}
          <ellipse cx="49" cy="44" rx="31" ry="7.8" fill="#BAE6FD" fillOpacity="0.25" stroke="#E0F2FE" strokeWidth="1.6" />
          <path d="M27 42 Q49 38 69 42" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.75" />
        </g>
      )}

      {archetype === 'phenolphthalein-bottle' && (
        <g>
          {/* Lọ nhỏ giọt Phenolphthalein 30 mL */}
          <rect x="33" y="34" width="30" height="45" rx="5" fill="url(#glassGrad)" stroke="#7DD3FC" strokeWidth="1.6" />
          <rect x="35" y="48" width="26" height="29" rx="3" fill="rgba(224,242,254,0.35)" />
          {/* Ống nhỏ giọt cắm bên trong */}
          <line x1="48" y1="34" x2="48" y2="70" stroke="#E0F2FE" strokeWidth="2.2" strokeLinecap="round" />
          {/* Nắp vặn trắng */}
          <rect x="40" y="18" width="16" height="16" rx="2.5" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.4" />
          {/* Nhãn trắng + dải cam */}
          <rect x="34" y="45" width="28" height="24" rx="1.5" fill="#FFFFFF" stroke="#475569" strokeWidth="1" />
          <rect x="34" y="61" width="28" height="5" fill="#F97316" />
          <text x="48" y="54" fill="#0F172A" fontSize="6.6" fontWeight="900" textAnchor="middle">
            PP 1%
          </text>
          <text x="48" y="60" fill="#475569" fontSize="4.6" fontWeight="bold" textAnchor="middle">
            30 mL
          </text>
        </g>
      )}

      {archetype === 'glass-dropper-pipette' && (
        <g transform="rotate(-38 48 48)">
          {/* Đầu bóp cao su đỏ */}
          <path d="M40 12 C40 6 56 6 56 12 L55 28 H41 Z" fill="#DC2626" stroke="#991B1B" strokeWidth="1.4" />
          <rect x="40" y="25" width="16" height="4.5" rx="1.5" fill="#B91C1C" stroke="#7F1D1D" strokeWidth="1" />
          {/* Ống thủy tinh chia vạch thuôn nhọn */}
          <path d="M43 29.5 H53 L51 67 L49 82 H47 L45 67 Z" fill="url(#glassGrad)" stroke="#7DD3FC" strokeWidth="1.5" strokeLinejoin="round" />
          {[38, 45, 52, 59].map((ty) => (
            <line key={ty} x1="45" y1={ty} x2="49.5" y2={ty} stroke="#334155" strokeWidth="1.1" />
          ))}
          {/* Giọt nhỏ xanh ở đầu ống */}
          <path d="M48 84 C46.5 87 46 89.5 48 90.5 C50 89.5 49.5 87 48 84 Z" fill="#38BDF8" />
        </g>
      )}

      {archetype === 'dc-fuse-1a' && (
        <g>
          {/* Đế giữ cầu chì + 2 chốt đồng + ống cầu chì thủy tinh 1A */}
          <rect x="18" y="46" width="60" height="24" rx="4" fill="#1E293B" stroke="#475569" strokeWidth="1.6" />
          <circle cx="26" cy="58" r="4.5" fill="#DC2626" stroke="#991B1B" strokeWidth="1.2" />
          <circle cx="70" cy="58" r="4.5" fill="#0F172A" stroke="#64748B" strokeWidth="1.2" />
          {/* Ngàm kẹp kim loại */}
          <rect x="30" y="38" width="5" height="11" rx="1" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          <rect x="61" y="38" width="5" height="11" rx="1" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          {/* Ống cầu chì thủy tinh + 2 đầu đồng/bạc + dây chảy */}
          <rect x="32" y="34" width="32" height="11" rx="2.5" fill="#E0F2FE" fillOpacity="0.45" stroke="#BAE6FD" strokeWidth="1.4" />
          <rect x="31" y="34" width="7" height="11" rx="1.5" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          <rect x="58" y="34" width="7" height="11" rx="1.5" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          <line x1="38" y1="39.5" x2="58" y2="39.5" stroke="#F59E0B" strokeWidth="1.4" />
          <text x="48" y="62.5" fill="#F8FAFC" fontSize="8.5" fontWeight="900" textAnchor="middle">
            1A
          </text>
        </g>
      )}

      {archetype === 'dc-resistor' && (
        <g>
          {/* Điện trở cố định thân gốm màu kem 4 vạch màu + chân thiếc + 2 cọc cắm */}
          <rect x="14" y="55" width="68" height="14" rx="3" fill="#E2E8F0" fillOpacity="0.55" stroke="#94A3B8" strokeWidth="1.2" />
          <path d="M21 56 L21 40 L28 40 M68 40 L75 40 L75 56" stroke="#CBD5E1" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <rect x="27" y="31" width="42" height="18" rx="7" fill="#E5D3B0" stroke="#B49B72" strokeWidth="1.3" />
          <rect x="33" y="31.5" width="4.5" height="17" fill="#F97316" />
          <rect x="40" y="31.5" width="4.5" height="17" fill="#111827" />
          <rect x="47" y="31.5" width="4.5" height="17" fill="#7C2D12" />
          <rect x="57" y="31.5" width="4.5" height="17" fill="#D4AF37" />
          <circle cx="21" cy="61" r="4.2" fill="#EF4444" stroke="#FFF" strokeWidth="1" />
          <circle cx="75" cy="61" r="4.2" fill="#1E242B" stroke="#94A3B8" strokeWidth="1" />
        </g>
      )}

      {archetype === 'photogate' && (
        <g>
          {/* Cổng quang điện chữ U + trục gắn + tia hồng ngoại */}
          <path
            d="M28 24 H68 V60 H56 V36 H40 V60 H28 Z"
            fill="#1E293B"
            stroke="#64748B"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Trục gắn thép bên phải */}
          <rect x="68" y="38" width="16" height="5" rx="1.5" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          {/* Đèn LED báo trạng thái */}
          <circle cx="48" cy="30" r="2.6" fill="#22C55E" />
          {/* Tia cảm biến hồng ngoại giữa 2 nhánh */}
          <line x1="40" y1="53" x2="56" y2="53" stroke="#EF4444" strokeWidth="1.8" strokeDasharray="3 2" />
          <circle cx="40" cy="53" r="1.8" fill="#EF4444" />
          <circle cx="56" cy="53" r="1.8" fill="#EF4444" />
          {/* Dây tín hiệu bên dưới */}
          <path d="M34 60 Q34 74 22 76" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </g>
      )}

      {archetype === 'photogate-flag-card' && (
        <g>
          {/* Thanh chắn sáng dùng với cổng quang điện */}
          <rect x="45.5" y="14" width="5" height="22" rx="1.5" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1.1" />
          <rect x="26" y="32" width="44" height="36" rx="3" fill="#0F172A" stroke="#64748B" strokeWidth="1.6" />
          {/* Cửa sổ chắn sáng đôi */}
          <rect x="33" y="40" width="11" height="20" rx="1" fill="#38BDF8" fillOpacity="0.28" stroke="#7DD3FC" strokeWidth="1.1" />
          <rect x="52" y="40" width="11" height="20" rx="1" fill="#38BDF8" fillOpacity="0.28" stroke="#7DD3FC" strokeWidth="1.1" />
          <text x="48" y="77" fill="#94A3B8" fontSize="6" fontWeight="bold" textAnchor="middle">
            Δx = 10 mm
          </text>
        </g>
      )}

      {archetype === 'pendulum' && (
        <g>
          {/* Con lắc đơn: giá đỡ trên + dây treo mảnh + quả cầu đồng + quỹ đạo dao động */}
          <rect x="20" y="73" width="32" height="5" rx="1.5" fill="#334155" stroke="#64748B" strokeWidth="1.2" />
          <rect x="28" y="15" width="4" height="58" rx="1.2" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          <rect x="28" y="15" width="34" height="4.5" rx="1.5" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          <circle cx="57" cy="19.5" r="2.2" fill="#EAB308" />
          {/* Quỹ đạo cong */}
          <path d="M40 58 Q57 67 74 58" stroke="#38BDF8" strokeWidth="1.2" strokeDasharray="3 2.5" fill="none" />
          {/* Dây treo & quả nặng đồng */}
          <line x1="57" y1="20" x2="66" y2="57" stroke="#E2E8F0" strokeWidth="1.4" />
          <circle cx="66" cy="60" r="7.5" fill="url(#brassGrad)" stroke="#92400E" strokeWidth="1.3" />
          <circle cx="63.8" cy="57.5" r="2" fill="#FEF3C7" opacity="0.7" />
        </g>
      )}

      {archetype === 'optical-bench' && (
        <g>
          {/* Giá quang học 90 cm có thước chia độ & 2 con trượt */}
          <rect x="14" y="64" width="8" height="12" rx="1.5" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
          <rect x="74" y="64" width="8" height="12" rx="1.5" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
          {/* Thanh ray nhôm định hình */}
          <rect x="10" y="54" width="76" height="11" rx="2" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1.4" />
          {/* Dải thước chia vạch */}
          <rect x="12" y="57" width="72" height="5.5" fill="#FFFFFF" />
          {[16, 24, 32, 40, 48, 56, 64, 72, 80].map((tx, idx) => (
            <line key={tx} x1={tx} y1="57" x2={tx} y2={idx === 4 ? 62.5 : 60.5} stroke="#0F172A" strokeWidth="1" />
          ))}
          {/* 2 con trượt trên giá */}
          <rect x="26" y="45" width="12" height="10" rx="1.5" fill="#334155" stroke="#64748B" strokeWidth="1.1" />
          <rect x="58" y="45" width="12" height="10" rx="1.5" fill="#334155" stroke="#64748B" strokeWidth="1.1" />
          <circle cx="32" cy="50" r="1.8" fill="#38BDF8" />
          <circle cx="64" cy="50" r="1.8" fill="#38BDF8" />
        </g>
      )}

      {archetype === 'optical-lamp' && (
        <g>
          {/* Đèn chiếu sáng Halogen trên đế trượt + chùm tia vàng */}
          <polygon points="56,30 86,21 86,51 56,42" fill="#FDE047" fillOpacity="0.3" />
          <rect x="22" y="66" width="32" height="9" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="1.3" />
          <rect x="35" y="48" width="6" height="18" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          {/* Thân đèn tản nhiệt đen */}
          <rect x="21" y="25" width="33" height="23" rx="3" fill="#0F172A" stroke="#64748B" strokeWidth="1.5" />
          {[26, 31, 36].map((fx) => (
            <line key={fx} x1={fx} y1="27" x2={fx} y2="46" stroke="#475569" strokeWidth="1.8" />
          ))}
          {/* Thấu kính tụ sáng phía trước */}
          <ellipse cx="55" cy="36.5" rx="3.5" ry="9" fill="#FEF08A" stroke="#F59E0B" strokeWidth="1.4" />
        </g>
      )}

      {archetype === 'frosted-f-object' && (
        <g>
          {/* Vật sáng kính mờ hình chữ F trên chân đế */}
          <rect x="32" y="67" width="32" height="8" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="1.3" />
          <rect x="45.5" y="54" width="5" height="13" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          {/* Khung tròn giữ tấm kính mờ */}
          <circle cx="48" cy="35" r="20" fill="#0F172A" stroke="#64748B" strokeWidth="2" />
          <circle cx="48" cy="35" r="16" fill="#E0F2FE" fillOpacity="0.82" stroke="#7DD3FC" strokeWidth="1.2" />
          {/* Chữ F phát sáng */}
          <path d="M43 44 V26 H54 M43 35 H52" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {archetype === 'optical-screen' && (
        <g>
          {/* Màn chắn hứng ảnh trắng trên chân đế trượt */}
          <rect x="32" y="68" width="32" height="8" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="1.3" />
          <rect x="45.5" y="56" width="5" height="12" fill="url(#metalGrad)" stroke="#64748B" strokeWidth="1" />
          <rect x="24" y="18" width="48" height="39" rx="2.5" fill="#F8FAFC" stroke="#64748B" strokeWidth="2" />
          {/* Đường tâm + chữ F ngược mờ biểu trưng hứng ảnh thật */}
          <line x1="48" y1="22" x2="48" y2="53" stroke="#CBD5E1" strokeWidth="0.9" strokeDasharray="2 2" />
          <line x1="28" y1="37.5" x2="68" y2="37.5" stroke="#CBD5E1" strokeWidth="0.9" strokeDasharray="2 2" />
          <path d="M52 30 V45 H44 M52 37.5 H45" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.65" />
        </g>
      )}

      {archetype === 'optical-power-supply' && (
        <g>
          {/* Nguồn điện hạ áp thí nghiệm 3V–12V */}
          <rect x="18" y="26" width="60" height="48" rx="5" fill="#334155" stroke="#64748B" strokeWidth="1.8" />
          <rect x="22" y="30" width="52" height="40" rx="3" fill="#1E293B" />
          {/* Núm xoay chọn điện áp */}
          <circle cx="42" cy="48" r="11" fill="#0F172A" stroke="#94A3B8" strokeWidth="1.5" />
          <line x1="42" y1="48" x2="48" y2="41" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
          {/* Đèn báo nguồn + cọc ra đỏ/đen */}
          <circle cx="64" cy="37" r="2.8" fill="#22C55E" />
          <circle cx="62" cy="54" r="3.6" fill="#DC2626" stroke="#991B1B" strokeWidth="1" />
          <circle cx="62" cy="64" r="3.6" fill="#0F172A" stroke="#64748B" strokeWidth="1" />
          <text x="42" y="67" fill="#E2E8F0" fontSize="6" fontWeight="bold" textAnchor="middle">
            3V–12V
          </text>
        </g>
      )}

      {archetype === 'optical-lens-box' && (
        <g>
          {/* Hộp bộ 6 thấu kính tiêu chuẩn */}
          <rect x="16" y="25" width="64" height="46" rx="4" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="1.6" />
          <rect x="20" y="29" width="56" height="38" rx="2.5" fill="#0F172A" />
          {/* 6 thấu kính xếp 2 hàng × 3 cột */}
          {[31, 48, 65].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="39" r="6.2" fill="url(#glassGrad)" stroke="#7DD3FC" strokeWidth="1.3" />
              <circle cx={cx} cy="56" r="6.2" fill="url(#glassGrad)" stroke="#7DD3FC" strokeWidth="1.3" />
            </g>
          ))}
        </g>
      )}
      {archetype === 'narrow-wide-beam-kit' && (
        <g>
          {/* A3 white observation paper */}
          <rect x="34" y="25" width="54" height="44" rx="2" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1.3" />
          {/* Warm yellow beam rays across A3 sheet */}
          <polygon points="33,40 86,33 86,61 33,54" fill="#FDE047" opacity="0.28" />
          <line x1="33" y1="42" x2="85" y2="42" stroke="#FACC15" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="33" y1="47" x2="86" y2="47" stroke="#FEF08A" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="33" y1="52" x2="85" y2="52" stroke="#FACC15" strokeWidth="1.8" strokeLinecap="round" />
          {/* Matte dark charcoal Ray Box chassis */}
          <rect x="10" y="34" width="22" height="26" rx="2.5" fill="#1F2937" stroke="#475569" strokeWidth="1.4" />
          {/* Red rocker power switch */}
          <rect x="13" y="31" width="5" height="3.5" rx="0.8" fill="#DC2626" />
          {/* Front slit plate rail slot */}
          <rect x="31" y="35" width="3" height="24" rx="0.8" fill="#38BDF8" opacity="0.85" />
          {/* Black power cord curving out from rear */}
          <path d="M10 53 C5 53, 4 64, 9 67" fill="none" stroke="#111827" strokeWidth="1.8" strokeLinecap="round" />
          {/* 3-slot Slit Storage Tray in front-left */}
          <rect x="10" y="69" width="24" height="10" rx="2" fill="#374151" stroke="#64748B" strokeWidth="1" />
          <rect x="14" y="64" width="2.5" height="8" rx="0.6" fill="#18181B" stroke="#94A3B8" strokeWidth="0.6" />
          <rect x="20.5" y="64" width="2.5" height="8" rx="0.6" fill="#18181B" stroke="#94A3B8" strokeWidth="0.6" />
          <rect x="27" y="64" width="2.5" height="8" rx="0.6" fill="#18181B" stroke="#94A3B8" strokeWidth="0.6" />
        </g>
      )}
      {archetype === 'bent-iron-rod' && (
        <g>
          {/* Thanh sắt thẳng phần trên + đầu uốn cong chữ U ánh bạc phía dưới */}
          <path
            d="M42 12 V61 C42 74 59 74 59 61 V51"
            fill="none"
            stroke="#334155"
            strokeWidth="7.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M42 12 V61 C42 74 59 74 59 61 V51"
            fill="none"
            stroke="#94A3B8"
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Vệt sáng kim loại dọc thân sắt */}
          <line x1="40.8" y1="14" x2="40.8" y2="57" stroke="#E2E8F0" strokeWidth="1.5" strokeLinecap="round" />
          {/* Tinh thể bạc Ag kết tủa minh họa quanh phần uốn cong */}
          <circle cx="43" cy="65" r="2.1" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="0.7" />
          <circle cx="50.5" cy="70.5" r="2.3" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="0.7" />
          <circle cx="58" cy="64" r="2.0" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="0.7" />
          <circle cx="59" cy="56" r="1.8" fill="#E2E8F0" />
        </g>
      )}
    </svg>
  );
});

type ThumbnailObserverCallback = () => void;
const thumbnailVisibilityCallbacks = new WeakMap<Element, ThumbnailObserverCallback>();
let sharedThumbnailObserver: IntersectionObserver | null = null;

function getSharedThumbnailObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return null;
  }
  if (!sharedThumbnailObserver) {
    sharedThumbnailObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            const cb = thumbnailVisibilityCallbacks.get(entry.target);
            if (cb) {
              cb();
              thumbnailVisibilityCallbacks.delete(entry.target);
              sharedThumbnailObserver?.unobserve(entry.target);
            }
          }
        }
      },
      { rootMargin: '160px' },
    );
  }
  return sharedThumbnailObserver;
}

export const LazyEquipmentThumbnail = React.memo<EquipmentThumbnailSvgProps>(({
  archetype,
  assetId,
  className = 'w-14 h-14',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(
    () => typeof window === 'undefined' || typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    if (isVisible) return;
    const el = containerRef.current;
    const observer = getSharedThumbnailObserver();
    if (!el || !observer) {
      setIsVisible(true);
      return;
    }
    thumbnailVisibilityCallbacks.set(el, () => setIsVisible(true));
    observer.observe(el);
    return () => {
      thumbnailVisibilityCallbacks.delete(el);
      observer.unobserve(el);
    };
  }, [isVisible]);

  if (isVisible) {
    return (
      <EquipmentThumbnailSvg
        archetype={archetype}
        assetId={assetId}
        className={className}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={`${className} rounded-lg bg-slate-500/10`}
      aria-hidden="true"
    />
  );
});

