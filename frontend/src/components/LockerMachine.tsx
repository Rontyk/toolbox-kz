import { useEffect, useRef, type ReactNode } from "react";
import type { Unlocked } from "../types";
import { ToolIcon } from "./ToolIcon";

export type Phase = "closed" | "open" | "moved";

interface Props {
  doors: number[];
  unlocked: Unlocked | null;
  phase: Phase;
  children: ReactNode;
}

export function LockerMachine({ doors, unlocked, phase, children }: Props) {
  const opened = useRef<HTMLDivElement>(null);
  const half = Math.ceil(doors.length / 2);

  useEffect(() => {
    if (phase === "open") opened.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [phase]);

  const bank = (numbers: number[]) => (
    <div className="bank">
      {numbers.map(n => {
        const active = unlocked?.cellNumber === n ? unlocked : null;
        return (
          <div
            key={n}
            ref={active ? opened : undefined}
            className={`box ${active ? `${phase} ${active.action === "PICKUP" ? "pickup" : "return"}` : ""}`}
          >
            <div className="box-inside">{active && <ToolIcon name={active.icon} />}</div>
            <div className="box-door">
              <span>{n}</span>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="machine">
      <div className="machine-sign">ToolBox KZ</div>
      <div className="machine-body">
        {bank(doors.slice(0, half))}
        <div className="machine-panel">{children}</div>
        {bank(doors.slice(half))}
      </div>
    </div>
  );
}
