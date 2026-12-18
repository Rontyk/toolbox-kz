import type { Rental } from "../types";

const STEPS = [
  ["Выберите", "Предмет, постомат и время. Можно заранее."],
  ["Оплатите", "Только аренду, залога нет."],
  ["Откройте ячейку", "Введите код на экране постомата."],
  ["Верните", "В ту же ячейку, в любое время суток."],
];

export function Steps({ current }: { current?: number }) {
  return (
    <ol className="steps">
      {STEPS.map(([title, text], i) => (
        <li key={title} className={i + 1 === current ? "now" : ""} aria-current={i + 1 === current ? "step" : undefined}>
          <b>{title}</b>
          <span className="small muted">{text}</span>
        </li>
      ))}
    </ol>
  );
}

const STAGES = [
  ["PAID", "Оплачено"],
  ["PICKED", "Забрано"],
  ["RETURNED", "Возвращено"],
] as const;

export function StageLine({ rental }: { rental: Rental }) {
  const passed = { PAID: true, PICKED: !!rental.pickedUpAt, RETURNED: rental.status === "RETURNED" };
  return (
    <ol className="stage">
      {STAGES.map(([stage, text]) => (
        <li key={stage} className={stage === rental.stage ? "now" : passed[stage] ? "done" : ""}>
          {text}
        </li>
      ))}
    </ol>
  );
}
