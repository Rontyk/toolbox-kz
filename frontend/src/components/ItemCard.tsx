import { Link } from "react-router";
import { money, plural } from "../lib/format";
import type { Item } from "../types";
import { ToolIcon } from "./ToolIcon";

export function ItemCard({ item }: { item: Item }) {
  return (
    <Link to={`/item/${item.id}`} className="good">
      <ToolIcon name={item.icon} />
      <div className="text">
        <h3>{item.name}</h3>
        <div className="price">
          {money(item.priceHour)} <small>в час</small>
        </div>
        <Availability count={item.availableCount} />
      </div>
    </Link>
  );
}

export function Availability({ count }: { count: number }) {
  return count > 0 ? (
    <span className="state">Свободно в {plural(count, "ячейке", "ячейках", "ячейках")}</span>
  ) : (
    <span className="state off">Все на руках</span>
  );
}
