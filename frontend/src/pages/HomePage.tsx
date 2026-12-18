import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ItemCard } from "../components/ItemCard";
import { LockerDoors } from "../components/LockerDoors";
import { Steps } from "../components/Steps";
import { Status, Sum } from "../components/ui";
import { useApi } from "../lib/api";
import { money, overdueHour } from "../lib/format";
import type { Item, Locker, LockerDetails } from "../types";

export function HomePage() {
  const { data: items, error } = useApi<Item[]>("/items");
  const navigate = useNavigate();
  const free = items?.filter(i => i.availableCount > 0).sort((a, b) => a.priceHour - b.priceHour);
  const example = items?.find(i => i.icon === "hammer-drill") ?? items?.[0];
  return (
    <>
      <div className="hero">
        <div>
          <h1>Инструмент на пару часов из ячейки у дома</h1>
          <p>Платите только за аренду. Без залога и очередей, в любое время суток.</p>
          <form
            className="search"
            role="search"
            onSubmit={e => {
              e.preventDefault();
              const q = String(new FormData(e.currentTarget).get("q"));
              navigate(`/catalog?${new URLSearchParams({ q })}`);
            }}
          >
            <input name="q" aria-label="Что нужно" placeholder="Что нужно? Например, перфоратор" />
            <button className="btn main">Найти</button>
          </form>
        </div>
        <LiveLocker />
      </div>

      <section>
        <div className="title">
          <h2>Можно забрать сейчас</h2>
          <Link to="/catalog">Весь каталог</Link>
        </div>
        {free ? (
          <div className="goods">
            {free.slice(0, 8).map(i => (
              <ItemCard key={i.id} item={i} />
            ))}
          </div>
        ) : (
          <Status error={error} />
        )}
      </section>

      {example && (
        <section className="bill">
          <div>
            <h2>Залог не нужен</h2>
            <p>
              Чтобы взять предмет на час, не нужно замораживать десятки тысяч. С карты спишется только стоимость аренды.
            </p>
            <p>
              Вместо залога один раз просим ИИН и номер удостоверения. Задержите предмет, доплатите за лишние часы. Как это устроено, написано в{" "}
              <Link to="/rules">правилах</Link>.
            </p>
          </div>
          <div>
            <h3>{example.name}, 2 часа</h3>
            <br />
            <Sum
              rows={[
                [`Аренда, 2 × ${money(example.priceHour)}`, money(2 * example.priceHour)],
                ["Залог", "0 ₸"],
                ["Если опоздать на час", `+${money(overdueHour(example.priceHour))}`],
              ]}
              total={["Итого, если вернуть вовремя", money(2 * example.priceHour)]}
            />
          </div>
        </section>
      )}

      <section>
        <div className="title">
          <h2>Как это работает</h2>
        </div>
        <Steps />
      </section>
    </>
  );
}

function LiveLocker() {
  const { data: lockers, error } = useApi<Locker[]>("/lockers");
  const [chosen, setChosen] = useState<number | null>(null);
  const id = chosen ?? lockers?.[0]?.id;
  const { data } = useApi<LockerDetails>(id ? `/lockers/${id}` : null);
  if (!lockers) return <Status error={error} />;
  const current = lockers.find(l => l.id === id);
  return (
    <LockerDoors
      cells={data?.cells ?? []}
      top={
        <>
          <select aria-label="Постомат" value={id} onChange={e => setChosen(Number(e.target.value))}>
            {lockers.map(l => (
              <option key={l.id} value={l.id}>
                {l.city}, {l.name}
              </option>
            ))}
          </select>
          <span className="small">Свободно {current?.availableItems}</span>
        </>
      }
    />
  );
}
