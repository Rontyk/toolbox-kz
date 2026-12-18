import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api, errorText } from "../lib/api";
import { clash, daysAhead, HORIZON_DAYS, hours, localDay, nextSaturday, parseStart } from "../lib/booking";
import { dateTime, money, overdueDay, overdueHour, protectionPrice } from "../lib/format";
import { here, keycloak, login } from "../lib/keycloak";
import type { ItemDetails, Location, Rental } from "../types";
import { QrModal } from "./RentalModals";
import { Sum } from "./ui";
import { useUser } from "./UserContext";

export function RentPanel({ details: { item, locations }, reload }: { details: ItemDetails; reload: () => void }) {
  const [params, setParams] = useSearchParams();
  const { user, loading } = useUser();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState<Rental | null>(null);

  const set = (name: string, value: string) =>
    setParams(
      old => {
        old.set(name, value);
        return old;
      },
      { replace: true, preventScrollReset: true },
    );

  const hourly = params.get("unit") !== "day";
  const max = hourly ? 24 : 14;
  const count = Math.min(max, Math.max(1, Math.floor(Number(params.get("n") ?? (hourly ? 2 : 1))) || 1));
  const protect = params.get("protect") === "1";
  const base = count * (hourly ? item.priceHour : item.priceDay);
  const protection = protectionPrice(base);
  const total = base + (protect ? protection : 0);
  const bookedFor = parseStart(params.get("at"));
  const start = bookedFor ?? new Date();
  const due = new Date(start.getTime() + count * (hourly ? 1 : 24) * 3600e3);
  const late = !!bookedFor && bookedFor.getTime() < Date.now();
  const isFree = (l: Location) =>
    l.status !== "MAINTENANCE" && (!!bookedFor || l.status === "AVAILABLE") && !clash(l, start, due);
  const free = locations.filter(isFree);
  const place = free.find(l => String(l.cellId) === params.get("cell")) ?? free[0];
  const clashes = locations.map(l => clash(l, start, due)).filter(b => !!b);
  const dayIsCheaper = hourly && base > item.priceDay;

  const setStart = (value: string | null) =>
    setParams(
      old => {
        if (value) old.set("at", value);
        else old.delete("at");
        return old;
      },
      { replace: true, preventScrollReset: true },
    );
  const day = bookedFor ? localDay(bookedFor) : localDay(daysAhead(1));
  const hour = bookedFor ? `${String(bookedFor.getHours()).padStart(2, "0")}:00` : "10:00";

  const pay = async () => {
    if (!place) return;
    setBusy(true);
    setError("");
    try {
      const body = { cellId: place.cellId, unit: hourly ? "HOUR" : "DAY", quantity: count, protection: protect, startAt: bookedFor };
      setPaid(await api<Rental>("/rentals", { method: "POST", body }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const modal = paid && (
    <QrModal
      id={paid.id}
      fresh
      onClose={() => {
        setPaid(null);
        reload();
      }}
    />
  );

  return (
    <div className="panel rent">
      <fieldset>
        <legend>Когда забрать</legend>
        <div className="chips when">
          <button type="button" className={`chip ${bookedFor ? "" : "on"}`} aria-pressed={!bookedFor} onClick={() => setStart(null)}>
            Сейчас
          </button>
          {[
            ["Завтра", localDay(daysAhead(1))],
            ["В субботу", localDay(nextSaturday())],
          ].map(([name, value]) => {
            const on = !!bookedFor && day === value;
            return (
              <button key={name} type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => setStart(`${value}T${hour}`)}>
                {name}
              </button>
            );
          })}
          {!bookedFor && (
            <button type="button" className="chip" onClick={() => setStart(`${localDay(daysAhead(2))}T${hour}`)}>
              Другой день
            </button>
          )}
        </div>
        {bookedFor && (
          <div className="pair">
            <input
              type="date"
              aria-label="Дата"
              min={localDay(new Date())}
              max={localDay(daysAhead(HORIZON_DAYS - 1))}
              value={day}
              onChange={e => e.target.value && setStart(`${e.target.value}T${hour}`)}
            />
            <select aria-label="Время" value={hour} onChange={e => setStart(`${day}T${e.target.value}`)}>
              {hours.map(h => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </div>
        )}
      </fieldset>
      <fieldset>
        <legend>Где забрать</legend>
        {locations.map(l => (
          <label key={l.cellId} className="pick">
            <input
              type="radio"
              name="cell"
              checked={l.cellId === place?.cellId}
              disabled={!isFree(l)}
              onChange={() => set("cell", String(l.cellId))}
            />
            <span>
              <b>
                {l.city}, {l.lockerName}
              </b>
              <span className="small muted">{l.address}</span>
            </span>
            <span className="small muted">{isFree(l) ? `№${l.number}` : "занято"}</span>
          </label>
        ))}
        {!place && (
          <p className="small">
            {bookedFor ? "На это время всё занято, выберите другое." : "Сейчас всё занято. Можно забронировать на другой день."}
          </p>
        )}
        {clashes.length > 0 && (
          <p className="small muted">
            Занято: {[...new Set(clashes.map(b => `с ${dateTime(b.from)} до ${dateTime(b.to)}`))].join("; ")}. Между арендами
            оставляем час.
          </p>
        )}
      </fieldset>
      <fieldset>
        <legend>На сколько</legend>
        <div className="pair">
          <label className="pick">
            <input type="radio" name="unit" checked={hourly} onChange={() => setParams(next(params, "hour"), { replace: true })} />
            <span>
              <b>Часы</b>
              <span className="small muted">{money(item.priceHour)}</span>
            </span>
          </label>
          <label className="pick">
            <input type="radio" name="unit" checked={!hourly} onChange={() => setParams(next(params, "day"), { replace: true })} />
            <span>
              <b>Сутки</b>
              <span className="small muted">{money(item.priceDay)}</span>
            </span>
          </label>
        </div>
        <Stepper label={hourly ? "Количество часов" : "Количество суток"} value={count} max={max} onChange={n => set("n", String(n))} />
        {dayIsCheaper && (
          <p className="small">
            Сутки выйдут дешевле: {money(item.priceDay)}.{" "}
            <button className="link small" onClick={() => setParams(next(params, "day"), { replace: true })}>
              Взять на сутки
            </button>
          </p>
        )}
      </fieldset>
      <label className="pick">
        <input type="checkbox" checked={protect} onChange={e => set("protect", e.target.checked ? "1" : "0")} />
        <span>
          <b>Защита от поломки</b>
          <span className="small muted">Случайно сломали, ремонт за наш счёт</span>
        </span>
        <span className="small">+{money(protection)}</span>
      </label>
      <Sum
        rows={[
          ...(bookedFor ? ([["Забрать с", dateTime(bookedFor)]] as [string, string][]) : []),
          ["Вернуть до", dateTime(due)],
          ["Аренда", money(base)],
          ...(protect ? ([["Защита", money(protection)]] as [string, string][]) : []),
          ["Залог", "не нужен"],
        ]}
        total={["К оплате сейчас", money(total)]}
      />
      <p className="err" role="alert">
        {late ? "Это время уже прошло, выберите другое" : error}
      </p>
      {user && user.debt > 0 ? (
        <>
          <p className="err">У вас долг {money(user.debt)} за просрочку. Пока он не оплачен, новая аренда закрыта.</p>
          <Link className="btn main wide" to="/account">
            Оплатить долг
          </Link>
        </>
      ) : user?.needsDocuments ? (
        <>
          <Link className="btn main wide" to={`/documents?next=${encodeURIComponent(here())}`}>
            Дальше: документы
          </Link>
          <p className="small">Один раз укажете ИИН и номер удостоверения, потом вернётесь сюда к оплате.</p>
        </>
      ) : loading ? (
        <button className="btn main wide" disabled>
          Проверяем вход…
        </button>
      ) : keycloak.authenticated ? (
        <button className="btn main wide" disabled={busy || late || !place} onClick={pay}>
          {bookedFor ? "Забронировать за" : "Оплатить"} {money(total)}
        </button>
      ) : (
        <>
          <button className="btn main wide" onClick={() => login()}>
            Войти и оплатить
          </button>
          <p className="small">
            Впервые у нас? <Link to={`/register?next=${encodeURIComponent(here())}`}>Зарегистрируйтесь</Link>, это
            минута.
          </p>
        </>
      )}
      <p className="small muted">
        {bookedFor
          ? "До начала бронь можно отменить, вернём всю сумму."
          : "Срок идёт с момента оплаты."}{" "}
        Если задержите, доплата {money(overdueHour(item.priceHour))} за час, но не больше{" "}
        {money(overdueDay(item))} за сутки. Оплачивая, вы соглашаетесь с <Link to="/rules">правилами</Link>.
      </p>
      {modal}
    </div>
  );
}

function next(params: URLSearchParams, unit: string) {
  const copy = new URLSearchParams(params);
  copy.set("unit", unit);
  copy.delete("n");
  return copy;
}

export function Stepper({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const commit = (n: number) => onChange(Math.min(max, Math.max(1, n)));
  return (
    <div className="stepper">
      <button type="button" aria-label="Меньше" onClick={() => commit(value - 1)}>
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        min={1}
        max={max}
        value={text ?? value}
        onChange={e => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (Number.isInteger(n) && n >= 1 && n <= max) onChange(n);
        }}
        onBlur={() => setText(null)}
      />
      <button type="button" aria-label="Больше" onClick={() => commit(value + 1)}>
        +
      </button>
    </div>
  );
}
