import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Cell } from "../types";
import { ToolIcon } from "./ToolIcon";

const TEXT = { AVAILABLE: "", RENTED: "На руках", MAINTENANCE: "На проверке" };

export function LockerDoors({ cells, top }: { cells: Cell[]; top: ReactNode }) {
  return (
    <div className="locker">
      <div className="locker-top">{top}</div>
      <div className="doors">
        {cells.map(c => {
          if (!c.item)
            return (
              <div key={c.id} className="door">
                <span className="num">{c.number}</span>Пусто
              </div>
            );
          const inside = (
            <>
              <span className="num">{c.number}</span>
              <ToolIcon name={c.item.icon} />
              <b>{TEXT[c.status] || c.item.name}</b>
            </>
          );
          return c.status !== "MAINTENANCE" ? (
            <Link
              key={c.id}
              className={`door ${c.status === "AVAILABLE" ? "free" : "busy"}`}
              title={c.item.name}
              to={`/item/${c.item.id}?cell=${c.id}`}
            >
              {inside}
            </Link>
          ) : (
            <div key={c.id} className="door busy" title={c.item.name}>
              {inside}
            </div>
          );
        })}
      </div>
    </div>
  );
}
