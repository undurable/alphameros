/**
 * The oracle's drawings, after black-figure vases: black shapes with incised
 * lines on terracotta (in the dark, only outlines). People, animals and places
 * stand on the origin, facing right; gifts are centred on it, about 100 units
 * wide. Classes: `fig` a black shape, `cut` an incised line, `line` a black
 * line, `dot` a light spot (global.css).
 */
import type { ReactNode } from 'react';
import type { Drawing, Figure } from '../../lib/oracle/schemas.ts';

const robe = (
  <>
    <path className="fig" d="M-16-128c14-8 26-6 32 4 8 22 6 46 12 74l6 50h-54c-6-34-14-92 4-128z" />
    <path
      className="cut"
      d="M10-122c-18 22-26 50-24 88M18-100c-14 26-18 60-14 92M24-60c-4 20-4 40-2 52"
    />
    <path className="fig" d="M-10-2h22l8 6h-30zM14-2h20l8 6h-28z" />
  </>
);
const face = (
  <>
    <path className="cut" d="M-11-155c8 4 20 2 31-3M-6-142c-1 5 2 6 4 3" />
    <circle className="dot" cx="13" cy="-150" r="2.4" />
  </>
);
const bearded = (
  <>
    <path
      className="fig"
      d="M-13-150c0-14 10-22 22-21 9 1 14 7 14 14l6 9-6 3c0 4 0 6-2 9l2 12-14 8-10-12l-2 8h-12l0-12c-5-4-8-9-8-15z"
    />
    {face}
  </>
);
const shaven = (
  <>
    <path
      className="fig"
      d="M-13-150c0-14 10-22 22-21 9 1 14 7 14 14l6 9-6 3c0 4 0 6-2 9l-8 5-4 0l-2 8h-12l0-12c-5-4-8-9-8-15z"
    />
    {face}
  </>
);
const bun = <path className="fig" d="M-8-162c-12-6-22 2-20 12 2 9 14 10 20 4z" />;
const foldedArm = (
  <>
    <path className="line" strokeWidth="10" d="M10-110l18 12" />
    <path className="cut" d="M8-116l22 16" />
  </>
);
const crown = <path className="cut" d="M-10-162l6-6M0-166l5-6M9-167l6-5" />;
const flame = <path className="dot" d="M27-10q-8-9 1-22 9 13-1 22z" />;
const oilLamp = <path className="fig" d="M-18 0q18 16 36 0l10-5-4-4q-24 4-42 1z" />;
const rocks = (
  <path className="fig" d="M-66 0c-4-44 0-96 24-120 20-16 62-14 78 6 18 26 24 74 26 114z" />
);
const loaf = (
  <>
    <path className="fig" d="M-40 14c-6-30 20-36 40-36s46 6 40 36z" />
    <path className="cut" d="M-20-14l6 14M-2-17v16M18-15l-6 15" />
  </>
);

export const DRAWINGS: Record<Drawing, ReactNode> = {
  talker: (
    <>
      {robe}
      {bearded}
      <path className="line" strokeWidth="10" d="M12-112l30-6 24-22" />
      <path className="line" strokeWidth="4" d="M66-140l8-6M66-140h10M64-142l3-10" />
    </>
  ),
  silent: (
    <>
      {robe}
      {shaven}
      {foldedArm}
    </>
  ),
  scholar: (
    <>
      {robe}
      {bearded}
      <path className="line" strokeWidth="10" d="M10-110l28 14" />
      <path className="line" strokeWidth="5" d="M42 2v-100c0-10 14-10 14 0" />
    </>
  ),
  woman: (
    <>
      {robe}
      {bun}
      {shaven}
      {foldedArm}
    </>
  ),
  scribe: (
    <>
      {robe}
      {bearded}
      <path className="line" strokeWidth="10" d="M10-110l14 24 24-6" />
      <rect
        className="fig"
        x="38"
        y="-112"
        width="30"
        height="24"
        rx="2"
        transform="rotate(-14 53 -100)"
      />
      <path className="cut" d="M44-104l18-5M46-97l18-5" />
    </>
  ),
  god: (
    <>
      <rect className="fig" x="-44" y="-14" width="96" height="16" />
      <path className="cut" d="M-38-5h84" />
      <g transform="translate(0 -14)">
        {robe}
        {bearded}
        {crown}
        <path className="line" strokeWidth="10" d="M10-112l34-4" />
        <path className="line" strokeWidth="5" d="M48-172v170" />
        <path className="fig" d="M48-190l8 14-8 8-8-8z" />
      </g>
    </>
  ),
  goddess: (
    <>
      {robe}
      {bun}
      {shaven}
      {crown}
      <path className="line" strokeWidth="10" d="M10-112l30 4 20-14" />
      <path className="cut" d="M-14-60h36M-16-50h40M-18-14h50" />
    </>
  ),
  horse: (
    <>
      <path
        className="fig"
        d="M-62-78c10-14 60-14 78-10 8-22 14-40 26-50l2-12 8 9c12 4 22 18 28 30l-8 8-20-8c-6 14-8 34-16 46l6 28-2 41h-10l-2-38-14-24c-16 4-34 4-48 0l-12 24 2 38h-10l-8-40 6-24z"
      />
      <path className="line" strokeWidth="7" d="M-60-72c-18 6-18 34-14 56" />
      <path
        className="cut"
        d="M42-134c-10 12-16 28-20 46M36-132l-7-3M31-122l-8-3M27-110l-8-2M66-112l10-1"
      />
      <circle className="dot" cx="58" cy="-126" r="2.4" />
    </>
  ),
  serpent: (
    <g transform="translate(0 -236)">
      <path
        className="line"
        strokeWidth="22"
        d="M60 226c60 14 110-6 90-34s-70-6-56 14 120 34 170-4 30-90-14-96-60 20-42 38"
      />
      <path className="fig" d="M196 132c-2-14 12-22 26-16 14 4 22 16 14 26-10 10-34 6-40-10z" />
      <path className="line" strokeWidth="2.5" d="M198 138l-16 6-8-4M182 144l-6 8" />
      <circle className="dot" cx="212" cy="127" r="3.4" />
      <path
        className="cut"
        strokeDasharray="1 9"
        d="M60 226c60 14 110-6 90-34s-70-6-56 14 120 34 170-4 30-90-14-96"
      />
    </g>
  ),

  door: (
    <>
      <path className="fig" d="M-36 2v-134h72V2zM-42-140h84v10h-84z" />
      <path className="cut" d="M-27 0v-122h54V0M0-122V0M-20-112h13v44h-13zM7-112h13v44H7z" />
      <circle className="dot" cx="6" cy="-54" r="3" />
    </>
  ),
  stone: (
    <>
      <path className="fig" d="M-22 2l10-64 26-6 12 70z" />
      <path className="cut" d="M-8-50h16M-9-40h19M-10-30h21" />
    </>
  ),
  spring: (
    <>
      {rocks}
      <path className="dot" d="M-14-84h26c4 30 4 50 10 70h-46c8-20 10-40 10-70z" />
      <path className="dot" d="M-58-16c30-8 88-8 116 0v14H-58z" />
      <path className="line" strokeWidth="1.6" d="M-6-76c0 22-2 40-6 56M4-76c0 22 2 40 4 56" />
    </>
  ),
  'spring-dark': (
    <>
      {rocks}
      <path
        className="cut"
        d="M-14-84h26c4 30 4 50 10 70h-46c8-20 10-40 10-70zM-58-14c30-8 88-8 116 0"
      />
      <path
        className="line"
        strokeWidth="3"
        d="M-30-138c-8-10 8-16 0-28M0-142c-8-10 8-16 0-28M28-136c-8-10 8-16 0-28"
      />
    </>
  ),
  boat: (
    <>
      <path
        className="fig"
        d="M-112-46c30 18 176 18 212-4 4-10 14-14 20-8-4 26-30 52-52 60H-74c-22-10-34-28-38-48z"
      />
      <path className="cut" d="M-98-28c40 14 150 14 192-4M84-28a5 5 0 1 0 .1 0" />
      <path
        className="cut"
        d="M-120-2q10-8 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0"
      />
    </>
  ),
  table: (
    <>
      <path className="fig" d="M-62-50H62v9H-62zM-50-42h9L-46 2h-9zM41-42h9l5 44h-9z" />
      <path className="cut" d="M-56-45H56" />
    </>
  ),
  amphora: (
    <>
      <path
        className="fig"
        d="M-14-104h28l-4 8v14c22 8 30 26 26 46C32-16 14-6 10 2h-20c-4-8-22-18-26-38-4-20 4-38 26-46v-14z"
      />
      <path className="line" strokeWidth="5" d="M-10-94c-22-2-24 16-20 26M10-94c22-2 24 16 20 26" />
      <path className="cut" d="M-34-52q8-8 17 0t17 0 17 0 17 0M-34-40h68" />
    </>
  ),
  bread: loaf,
  sun: (
    <>
      <circle className="dot" r="34" />
      <path
        className="light"
        d="M0-46v-18M0 46v18M46 0h18M-46 0h-18M33-33l13-13M-33-33l-13-13M33 33l13 13M-33 33l-13 13"
      />
    </>
  ),
  rain: (
    <path
      className="cut"
      d="M30-190l-8 22M90-206l-8 22M168-196l-8 22M182-150l-8 22M250-206l-8 22M330-200l-8 22M385-176l-8 22M20-120l-8 22M92-150l-8 22M330-140l-8 22M388-100l-8 22"
    />
  ),
  dust: (
    <>
      {[
        [0, 0],
        [22, 14],
        [16, -16],
        [44, 0],
        [40, 28],
        [58, -18],
      ].map(([cx, cy]) => (
        <circle key={`${cx},${cy}`} className="dot" cx={cx} cy={cy} r="4" />
      ))}
    </>
  ),
  'lamp-out': oilLamp,

  tunic: (
    <>
      <path className="dot" d="M-20-46h40l28 18-12 22-14-8 6 60h-56l6-60-14 8-12-22z" />
      <path
        className="line"
        strokeWidth="2"
        d="M-10-46q10 12 20 0M-21-4h42M-10-2l-4 44M0-2v44M10-2l4 44"
      />
    </>
  ),
  'honey-cake': (
    <>
      <path className="fig" d="M-48 6c0-26 96-26 96 0v10c0 20-96 20-96 0z" />
      <path className="cut" d="M-44 12c10 14 78 14 88 0M-26-4l52 12M26-4L-26 8M0-10v20" />
      <path className="dot" d="M-8-14c4-12 14-10 14-20 8 8 8 18 0 22z" />
    </>
  ),
  owl: (
    <>
      <circle className="fig" r="50" />
      <circle className="cut" r="44" />
      <path className="dot" d="M-20-26q20 10 40 0c6 20 4 48-12 60h-16c-16-12-18-40-12-60z" />
      <g className="fig">
        <circle cx="-9" cy="-10" r="6" />
        <circle cx="9" cy="-10" r="6" />
        <path d="M-3-4h6l-3 8z" />
      </g>
      <path className="line" strokeWidth="2" d="M-6 12h12M-8 20H8M-6 34v6M6 34v6" />
    </>
  ),
  knucklebones: (
    <>
      {[
        [-26, 8, -30],
        [8, -22, 20],
        [28, 20, 70],
      ].map(([x, y, r]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${r}) scale(.62)`}>
          <path
            className="fig"
            d="M-34-14c8-14 22-4 34-6s24-10 34 6c4 10-6 12-6 16s8 12 0 18c-12 8-20-4-30-4s-20 10-30 2c-8-8 2-14 2-18s-8-6-4-14z"
          />
          <path className="cut" d="M-18-4c10 6 26 6 36 0" />
        </g>
      ))}
    </>
  ),
  lamp: (
    <>
      {oilLamp}
      {flame}
    </>
  ),
  'reed-pen': (
    <g transform="rotate(-35)">
      <path className="fig" d="M-54-5h88l20 5-20 5h-88z" />
      <path className="cut" d="M-30-5V5M4-5V5M34-4v8M38 0h12" />
    </g>
  ),
  roll: (
    <>
      <path className="dot" d="M-34-24h68v48h-68z" />
      <path className="line" strokeWidth="2" d="M-24-14h48M-24-5h44M-24 4h48M-24 13h30" />
      <path className="fig" d="M-46-32h13v64h-13zM33-32h13v64H33z" />
      <path className="cut" d="M-40-28v56M39-28v56" />
    </>
  ),
  'clay-snake': (
    <>
      <path
        className="line"
        strokeWidth="11"
        d="M-44 30c30 12 80 8 82-8S-24 16-26 0s50 4 50-14-20-22-28-16"
      />
      <path className="fig" d="M2-38c-10-6-24-2-26 6 4 8 20 10 28 4z" />
      <circle className="dot" cx="-14" cy="-34" r="2" />
      <path
        className="cut"
        strokeDasharray="1 6"
        d="M-44 30c30 12 80 8 82-8S-24 16-26 0s50 4 50-14"
      />
    </>
  ),
  'wax-tablet': (
    <>
      <path className="fig" d="M-50-32h47v64h-47zM3-32h47v64H3z" />
      <path
        className="cut"
        d="M-44-26h35v52h-35zM9-26h35v52H9zM-38-16h22M-38-6h18M-38 4h22M15-16h22M15-6h12"
      />
      <path className="line" strokeWidth="3" d="M-4-18h8M-4 18h8" />
    </>
  ),
  cup: (
    <>
      <path
        className="fig"
        d="M-38-18h76c-2 24-20 32-32 34l2 12 14 6h-44l14-6 2-12c-12-2-30-10-32-34z"
      />
      <path className="line" strokeWidth="4" d="M-37-12c-18-6-18 14-4 12M37-12c18-6 18 14 4 12" />
      <path className="cut" d="M-32-8h64M-18 2h36" />
    </>
  ),
  lyre: (
    <>
      <path className="fig" d="M-26 14c0-14 52-14 52 0 0 34-52 34-52 0z" />
      <path className="line" strokeWidth="6" d="M-20 10c-16-20-14-40-4-56M20 10c16-20 14-40 4-56" />
      <path className="line" strokeWidth="5" d="M-34-40h68" />
      <path className="line" strokeWidth="1.6" d="M-9-40V10M-3-40V10M3-40V10M9-40V10" />
      <path className="cut" d="M-14 16h28M-12 24h24" />
    </>
  ),
  ladder: (
    <g transform="rotate(12)">
      <path className="line" strokeWidth="6" d="M-18 50l4-100M18 50l-4-100" />
      <path
        className="line"
        strokeWidth="5"
        d="M-17 36h34M-16 18h32M-15 0h30M-15-18h30M-14-36h28"
      />
    </g>
  ),
  'votive-tablet': (
    <>
      <path className="fig" d="M-44-26h88v60h-88z" />
      <path className="line" strokeWidth="2" d="M-20-26L0-46l20 20" />
      <path className="cut" d="M-37-19h74v46h-74zM-26 18v-22l10-8 10 8v22M6-8h22M6 2h22M6 12h14" />
    </>
  ),
  wreath: (
    <>
      <path className="line" strokeWidth="4" d="M-12-38A40 40 0 1 0 12-38" />
      {[20, 50, 80, 110, 140, 170, 200, 230, 260, 290, 320, 345].map((a) => (
        <g key={a} transform={`rotate(${a}) translate(0 -40) rotate(${a < 180 ? -50 : 50})`}>
          <path className="fig" d="M0 0c-8-8-6-18 0-24 6 6 8 16 0 24z" />
        </g>
      ))}
    </>
  ),
  boots: (
    <>
      {[-28, 24].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path className="fig" d="M-16-38h26v44c12 6 22 10 22 24h-48z" />
          <path className="cut" d="M-12-28h18M-12-16h18M-12-4h18M-14 22h44" />
        </g>
      ))}
    </>
  ),
  ram: (
    <>
      <path
        className="fig"
        d="M-44-14c10-12 50-12 62-6l10-14c10-6 24 2 26 14l-6 8-12-2-6 20-4 32h-9l-2-26h-34l-4 26h-9l-4-28c-10-4-12-16-8-24z"
      />
      <path
        className="cut"
        d="M34-22c-10-4-16 6-10 12s14 0 10-6M-34-6q6 6 12 0t12 0 12 0M-32 4q6 6 12 0t12 0"
      />
      <circle className="dot" cx="42" cy="-22" r="2" />
    </>
  ),
  potsherd: (
    <>
      <path className="fig" d="M-46-10l22-28 38 6 30-6 4 34-18 34-34 4-34-12z" />
      <path className="cut" d="M-28-14h50M-32-2h56M-26 10h40M-16 22h22" />
    </>
  ),
  top: (
    <>
      <path
        className="fig"
        d="M-5-46H5v16c26 2 38 10 38 20C40 12 10 26 0 48c-10-22-40-36-43-58 0-10 12-18 38-20z"
      />
      <path className="cut" d="M-40-6q40 16 80 0M-32 6q32 14 64 0M-20 18q20 9 40 0" />
    </>
  ),
};

/** A row of the Greek key, along the top of every picture. */
const KEY = Array.from({ length: 20 }, (_, i) => `M${i * 20} 14V2h14v8h-7V6`).join('');

/** A scene's picture; in the dark, only outlines. */
export function Vase({ alt, figures, dark }: { alt: string; figures: Figure[]; dark?: boolean }) {
  return (
    <svg
      className={`vase${dark ? ' vase-dark' : ''}`}
      viewBox="0 0 400 260"
      role="img"
      aria-label={alt}
    >
      <path className="line" strokeWidth="2.4" d={`${KEY}M0 18h400`} />
      <path className="fig" d="M-2 238h404v24H-2z" />
      {figures.map((f, i) => (
        <g
          key={i}
          transform={`translate(${f.x} ${f.y}) scale(${f.flip ? -f.scale : f.scale} ${f.scale})`}
        >
          {DRAWINGS[f.name]}
        </g>
      ))}
    </svg>
  );
}

/** A gift on its own; next to its name, so hidden from screen readers. */
export function GiftDrawing({ name }: { name: Drawing }) {
  return (
    <svg className="vase gift-drawing" viewBox="-60 -60 120 120" aria-hidden="true">
      {name === 'lamp' ? (
        <g transform="translate(-10 14) scale(1.8)">{DRAWINGS.lamp}</g>
      ) : (
        DRAWINGS[name]
      )}
    </svg>
  );
}
