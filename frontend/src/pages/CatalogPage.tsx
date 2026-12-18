import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { ItemCard } from "../components/ItemCard";
import { Status } from "../components/ui";
import { useApi } from "../lib/api";
import type { Item } from "../types";

export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const [text, setText] = useState(q);
  const categories = useApi<string[]>("/categories");
  const { data, error } = useApi<Item[]>(`/items?${new URLSearchParams({ q, category })}`);

  useEffect(() => {
    const timer = setTimeout(() => {
      setParams(
        old => {
          if (text.trim()) old.set("q", text.trim());
          else old.delete("q");
          return old;
        },
        { replace: true },
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [text, setParams]);

  const choose = (c: string) =>
    setParams(
      old => {
        if (c) old.set("category", c);
        else old.delete("category");
        return old;
      },
      { replace: true },
    );

  return (
    <>
      <h1>Каталог</h1>
      <div className="filters">
        <input
          type="search"
          aria-label="Поиск"
          placeholder="Перфоратор, палатка…"
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <div className="chips">
          {["", ...(categories.data ?? [])].map(c => (
            <button key={c} className={`chip ${c === category ? "on" : ""}`} aria-pressed={c === category} onClick={() => choose(c)}>
              {c || "Всё"}
            </button>
          ))}
        </div>
      </div>
      {!data ? (
        <Status error={error} />
      ) : data.length ? (
        <div className="goods">
          {data.map(i => (
            <ItemCard key={i.id} item={i} />
          ))}
        </div>
      ) : (
        <p>
          Ничего не нашли.{" "}
          <button
            className="link"
            onClick={() => {
              setText("");
              choose("");
            }}
          >
            Сбросить поиск
          </button>
        </p>
      )}
    </>
  );
}
