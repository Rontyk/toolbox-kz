import type { ReactNode } from "react";

const ICONS: Record<string, [string, ReactNode]> = {
  "hammer-drill": [
    "Перфоратор",
    <>
      <path className="f" d="M10 18h28a5 5 0 0 1 5 5v9H14a5 5 0 0 1-5-5v-8z" />
      <path className="w" d="M43 21h6v8h-6zM13 32l-3 18h11l4-18z" />
      <path className="w" d="M33 32h6v13a3 3 0 0 1-6 0z" />
      <path d="M49 25h12M53 25l2-2M57 25l2-2M25 36h4v4M16 23h12M16 27h8" />
    </>,
  ],
  drill: [
    "Шуруповёрт",
    <>
      <path className="f" d="M12 12h26a5 5 0 0 1 5 5v9H12a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z" />
      <path className="w" d="M43 14h5l5 3v5l-5 3h-5zM15 26l-2 18h12l3-18z" />
      <path className="f" d="M8 44h22v10H8z" />
      <path d="M53 19.500h8M28 30h4v4M14 17h10M13 49h8" />
    </>,
  ],
  grinder: [
    "Болгарка",
    <>
      <path className="f" d="M26 24h28a6 6 0 0 1 0 12H26z" />
      <path className="w" d="M12 22h14v15H12zM16 22V10h6v12z" />
      <path className="w" d="M4 42h30l-3 5H7z" />
      <path d="M19 37v5M34 28v4M39 28v4M44 28v4M60 30c3 0 2 8-2 8M8 52l-3 3M19 52v5M30 52l3 3" />
    </>,
  ],
  compactor: [
    "Виброплита",
    <>
      <path className="f" d="M6 44h44l5-5v8a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z" />
      <path className="w" d="M14 28h24v16H14zM18 20h12v8H18z" />
      <path d="M38 38L52 9h7M19 33h14M19 38h14M24 20v-4h5M10 57h4M22 57h4M34 57h4M46 57h4" />
    </>,
  ],
  gamepad: [
    "Геймпад",
    <>
      <path className="f" d="M20 18h24c9 0 14 10 15 22 .5 8-7 10-12 4l-5-6H22l-5 6c-5 6-12.500 4-12-4 1-12 6-22 15-22z" />
      <path d="M21 24v9M16.500 28.500h9M28 18v-3h8v3" />
      <circle className="w" cx="44" cy="25" r="2" />
      <circle className="w" cx="49" cy="30" r="2" />
      <circle className="w" cx="28" cy="37" r="3.500" />
      <circle className="w" cx="38" cy="37" r="3.500" />
    </>,
  ],
  projector: [
    "Проектор",
    <>
      <path className="w" d="M11 20h42a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5V25a5 5 0 0 1 5-5z" />
      <circle className="f" cx="42" cy="34" r="9" />
      <circle className="w" cx="42" cy="34" r="4" />
      <path d="M13 28h13M13 33h13M13 38h8M14 48v5M50 48v5M24 20v-4h10v4" />
    </>,
  ],
  tent: [
    "Палатка",
    <>
      <path className="f" d="M32 13L6 51h52z" />
      <path className="w" d="M32 25L21 51h22z" />
      <path d="M32 13l-4-5M32 13l4-5M32 25v26M6 51l-3 4M58 51l3 4M2 55h60" />
    </>,
  ],
  camera: [
    "Камера",
    <>
      <path className="w" d="M13 15h38a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5V20a5 5 0 0 1 5-5z" />
      <circle className="f" cx="40" cy="31" r="10" />
      <circle className="w" cx="40" cy="31" r="4.500" />
      <path d="M15 22h9v8h-9zM15 43h12M18 15v-4h8v4" />
    </>,
  ],
  vacuum: [
    "Пылесос",
    <>
      <path className="f" d="M10 28h28v22a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" />
      <path className="w" d="M12 28c0-8 5-12 12-12s12 4 12 12z" />
      <circle className="w" cx="16" cy="55" r="4" />
      <circle className="w" cx="32" cy="55" r="4" />
      <path d="M36 25c2-16 18-17 18 0v24M20 16v-4h8v4M16 36h16M16 42h10" />
      <path className="w" d="M48 49h12l2 8H46z" />
    </>,
  ],
  steamer: [
    "Паровая швабра",
    <>
      <path className="f" d="M10 47h26l5 9H6z" />
      <path className="w" d="M27 24l9 4-7 15-9-4z" />
      <path d="M23 47l2-6M33 26l8-18M38 7l7 3M46 28c4 4-4 6 0 10s-4 6 0 10M55 32c3 3-3 5 0 8s-3 5 0 8" />
    </>,
  ],
  toolbox: [
    "Ящик",
    <>
      <path className="f" d="M7 24h50v28H7z" />
      <path className="w" d="M28 33h8v9h-8z" />
      <path d="M22 24v-9h20v9M7 37h21M36 37h21" />
    </>,
  ],
};

export const ICON_NAMES = Object.entries(ICONS).map(([key, [title]]) => [key, title] as const);

export function ToolIcon({ name }: { name: string }) {
  return (
    <div className="pic" aria-hidden="true">
      <svg className="tool" viewBox="0 0 64 64">
        {(ICONS[name] ?? ICONS.toolbox)[1]}
      </svg>
    </div>
  );
}
