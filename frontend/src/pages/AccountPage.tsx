import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ExtendModal, QrModal, ReceiptModal } from "../components/RentalModals";
import { StageLine, Steps } from "../components/Steps";
import { useToast } from "../components/Toast";
import { ToolIcon } from "../components/ToolIcon";
import { Status } from "../components/ui";
import { useUser } from "../components/UserContext";
import { api, errorText, useApi } from "../lib/api";
import { dateTime, duration, money } from "../lib/format";
import { keycloak, login } from "../lib/keycloak";
import type { Rental } from "../types";

type Open = { kind: "qr" | "extend" | "receipt"; rental: Rental } | null;

export function AccountPage() {
  const { user, reload: reloadUser } = useUser();
  const toast = useToast();
  const { data, error, reload } = useApi<Rental[]>(keycloak.authenticated ? "/rentals/mine" : null);
  const [open, setOpen] = useState<Open>(null);

  useEffect(() => {
    const timer = setInterval(reload, 60e3);
    return () => clearInterval(timer);
  }, [reload]);

  if (!keycloak.authenticated)
    return (
      <div className="stack">
        <h1>Мои аренды</h1>
        <p>Войдите, чтобы увидеть коды и сроки.</p>
        <div className="row">
          <button className="btn main" onClick={() => login("/account")}>
            Войти
          </button>
          <Link className="btn quiet" to="/register">
            Регистрация
          </Link>
        </div>
      </div>
    );
  if (!data) return <Status error={error} />;

  const active = data.filter(r => r.status === "ACTIVE");
  const done = data.filter(r => r.status === "RETURNED");

  const debt = done.reduce((sum, r) => sum + r.debt, 0);

  const payDebt = async () => {
    try {
      await api("/rentals/debt/pay", { method: "POST" });
      setOpen(null);
      toast("Долг оплачен");
      reload();
      reloadUser();
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  const giveBack = async (r: Rental) => {
    const question =
      r.stage === "PICKED"
        ? "Предмет в ячейке и дверца закрыта?"
        : r.booked
          ? `Отменить бронь? Вернём ${money(r.basePrice + r.protectionFee)}.`
          : "Отменить аренду? Деньги вернём, только если прошлый клиент не вернул предмет вовремя.";
    if (!confirm(question)) return;
    try {
      setOpen({ kind: "receipt", rental: await api<Rental>(`/rentals/${r.id}/return`, { method: "POST" }) });
      reload();
      reloadUser();
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  return (
    <>
      <div className="title">
        <h1>Мои аренды</h1>
        <span className="muted">
          {user?.email}
          {user &&
            (user.iinLast4 ? (
              `, ИИН •••• ${user.iinLast4}`
            ) : (
              <>
                , <Link to="/documents?next=/account">заполнить документы</Link>
              </>
            ))}
        </span>
      </div>
      {debt > 0 && (
        <div className="panel debt">
          <div>
            <h2>Долг {money(debt)}</h2>
            <p>Доплата за просрочку. Пока она не оплачена, новая аренда закрыта.</p>
          </div>
          <button className="btn main" onClick={payDebt}>
            Оплатить {money(debt)}
          </button>
        </div>
      )}
      {active.length ? (
        <>
          <div className="cards">
            {active.map(r => (
              <ActiveCard key={r.id} rental={r} onOpen={kind => setOpen({ kind, rental: r })} onReturn={() => giveBack(r)} />
            ))}
          </div>
          <section>
            <div className="title">
              <h2>Что дальше</h2>
              <span className="muted">{active[0].itemName}</span>
            </div>
            <Steps current={active[0].stage === "PAID" ? 3 : 4} />
          </section>
        </>
      ) : (
        <div className="panel">
          <p>Сейчас у вас ничего нет на руках.</p>
          <div>
            <Link className="btn main" to="/catalog">
              Выбрать предмет
            </Link>
          </div>
        </div>
      )}
      {done.length > 0 && (
        <section>
          <div className="title">
            <h2>История</h2>
          </div>
          <div className="tbl">
            <table>
              <thead>
                <tr>
                  <th>Предмет</th>
                  <th>Постомат</th>
                  <th>Завершена</th>
                  <th>Статус</th>
                  <th>Списано</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {done.map(r => (
                  <tr key={r.id}>
                    <td>
                      <b>{r.itemName}</b>
                    </td>
                    <td>{r.lockerName}</td>
                    <td className="num-cell">{dateTime(r.returnedAt)}</td>
                    <td>
                      {r.debt > 0 ? (
                        <span className="state bad">Должен {money(r.debt)}</span>
                      ) : r.refunded ? (
                        <span className="state off">Отменена, деньги вернули</span>
                      ) : r.extraFee > 0 ? (
                        <span className="state bad">Просрочка {r.overdueHours} ч</span>
                      ) : r.pickedUpAt ? (
                        <span className="state">Вовремя</span>
                      ) : (
                        <span className="state off">Отменена</span>
                      )}
                    </td>
                    <td className="num-cell">{money((r.totalCharged ?? 0) - r.debt)}</td>
                    <td>
                      <button className="btn quiet small" onClick={() => setOpen({ kind: "receipt", rental: r })}>
                        Чек
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {open?.kind === "qr" && <QrModal id={open.rental.id} onClose={() => setOpen(null)} />}
      {open?.kind === "receipt" && <ReceiptModal rental={open.rental} onClose={() => setOpen(null)} onPay={payDebt} />}
      {open?.kind === "extend" && (
        <ExtendModal
          rental={open.rental}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            toast("Аренда продлена");
            reload();
          }}
        />
      )}
    </>
  );
}

function TimeLeft({ rental: r }: { rental: Rental }) {
  const picked = r.stage === "PICKED";
  const until = picked ? r.dueAt : r.pickupUntil;
  const left = new Date(until).getTime() - Date.now();
  if (r.booked)
    return (
      <div>
        <div className="left-time">Бронь</div>
        <div className="small muted">
          С {dateTime(r.startAt)} до {dateTime(r.dueAt)}
        </div>
      </div>
    );
  if (r.pickupExpired) return <div className="left-time bad">Срок выдачи истёк</div>;
  if (r.overdue)
    return (
      <div>
        <div className="left-time bad">Просрочено на {duration(-left)}</div>
        <div className="small">Доплата сейчас {money(r.overdueFee)}</div>
      </div>
    );
  return (
    <div>
      <div className="left-time">{duration(left)}</div>
      <div className="small muted">
        {picked ? "Вернуть" : "Забрать"} до {dateTime(until)}
      </div>
    </div>
  );
}

function ActiveCard({
  rental: r,
  onOpen,
  onReturn,
}: {
  rental: Rental;
  onOpen: (kind: "qr" | "extend") => void;
  onReturn: () => void;
}) {
  const picked = r.stage === "PICKED";
  return (
    <article className="rental">
      <ToolIcon name={r.icon} />
      <div className="stack">
        <h3>{r.itemName}</h3>
        <p className="muted">
          {r.lockerName}, ячейка №{r.cellNumber}. {r.city}, {r.lockerAddress}
        </p>
        <StageLine rental={r} />
        {picked && (
          <div className="guide">
            <b>Как вернуть</b>
            <ol>
              <li>Подойдите к тому же постомату.</li>
              <li>
                Введите код <b>{r.pickupCode}</b>, откроется ячейка №{r.cellNumber}.
              </li>
              <li>Положите предмет и закройте дверцу.</li>
              <li>Нажмите «Я вернул предмет» и дождитесь чека.</li>
            </ol>
          </div>
        )}
      </div>
      <div className="side">
        <TimeLeft rental={r} />
        {picked ? (
          <button className="btn main" onClick={onReturn}>
            Я вернул предмет
          </button>
        ) : (
          !r.pickupExpired && (
            <button className="btn main" onClick={() => onOpen("qr")}>
              Показать код
            </button>
          )
        )}
        {picked && (
          <button className="btn quiet" onClick={() => onOpen("qr")}>
            Показать код
          </button>
        )}
        <button className="btn quiet" disabled={r.overdue || r.pickupExpired} onClick={() => onOpen("extend")}>
          Продлить
        </button>
        {!picked && (
          <button className="link small" onClick={onReturn}>
            {r.booked ? "Отменить бронь" : "Отменить аренду"}
          </button>
        )}
      </div>
    </article>
  );
}
