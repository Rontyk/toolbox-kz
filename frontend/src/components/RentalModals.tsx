import { useState } from "react";
import { useNavigate } from "react-router";
import { api, errorText, useApi } from "../lib/api";
import { dateTime, money, plural } from "../lib/format";
import type { Qr, Rental } from "../types";
import { Stepper } from "./RentPanel";
import { StageLine } from "./Steps";
import { Modal, Status, Sum, Support } from "./ui";

export function QrModal({ id, fresh = false, onClose }: { id: number; fresh?: boolean; onClose: () => void }) {
  const { data, error } = useApi<Qr>(`/rentals/${id}/qr`);
  const navigate = useNavigate();
  const r = data?.rental;
  const picked = r?.stage === "PICKED";
  return (
    <Modal title={r?.booked ? "Забронировано" : fresh ? "Оплачено, можно забирать" : picked ? "Код возврата" : "Код выдачи"} onClose={onClose}>
      {!r ? (
        <Status error={error} />
      ) : (
        <>
          <img className="qr" src={data.dataUrl} alt="QR-код для постомата" />
          <div className="code">{r.pickupCode}</div>
          <ol className="stack">
            <li>
              Подойдите к постомату «{r.lockerName}»: {r.city}, {r.lockerAddress}.
            </li>
            <li>Введите эти 6 цифр на экране постомата. Откроется ячейка №{r.cellNumber}.</li>
            <li>
              {r.booked && (
                <>
                  Бронь начинается <b>{dateTime(r.startAt)}</b>, раньше ячейка не откроется.{" "}
                </>
              )}
              {picked ? "Верните до" : "Заберите до"} <b>{dateTime(picked ? r.dueAt : r.pickupUntil)}</b>.
            </li>
          </ol>
          <p className="small">Не можете подойти сами? Отправьте код другу, аккаунт ему не нужен.</p>
          <p className="small">
            Не открывается ячейка? <Support />
          </p>
          <button
            className="btn wide"
            onClick={() => {
              onClose();
              navigate("/account");
            }}
          >
            Мои аренды
          </button>
        </>
      )}
    </Modal>
  );
}

export function ReceiptModal({ rental: r, onClose, onPay }: { rental: Rental; onClose: () => void; onPay: () => void }) {
  return (
    <Modal title={r.pickedUpAt ? "Аренда завершена" : "Аренда отменена"} onClose={onClose}>
      <p>
        {r.itemName}, {r.lockerName}
      </p>
      <StageLine rental={r} />
      <Sum
        rows={[
          [r.pickedUpAt ? "Возвращено" : "Отменено до выдачи", dateTime(r.returnedAt)],
          ["Аренда", money(r.basePrice)],
          ...(r.protectionFee ? ([["Защита от поломки", money(r.protectionFee)]] as [string, string][]) : []),
          r.refunded
            ? ["Возврат", `−${money(r.basePrice + r.protectionFee)}`]
            : ["Доплата за просрочку", r.extraFee ? money(r.extraFee) : "нет"],
        ]}
        total={["Итого", money(r.totalCharged)]}
      />
      <p>
        {r.refunded
          ? "Деньги вернутся на карту полностью."
          : r.extraFee > 0
          ? `Задержали на ${plural(r.overdueHours, "час", "часа", "часов")}. ${
              r.debt ? `Доплатите ${money(r.debt)}, до этого новая аренда закрыта.` : "Доплата оплачена."
            }`
          : r.pickedUpAt
            ? "Вернули вовремя, доплат нет. Теперь можно брать до трёх предметов сразу."
            : "Предмет остался в ячейке, доплат нет."}
      </p>
      {r.debt > 0 && (
        <button className="btn main wide" onClick={onPay}>
          Оплатить {money(r.debt)}
        </button>
      )}
      <button className="btn wide" onClick={onClose}>
        Понятно
      </button>
    </Modal>
  );
}

export function ExtendModal({ rental, onClose, onDone }: { rental: Rental; onClose: () => void; onDone: () => void }) {
  const [hours, setHours] = useState(2);
  const [error, setError] = useState("");
  const due = new Date(new Date(rental.dueAt).getTime() + hours * 3600e3);
  const extend = async () => {
    try {
      await api(`/rentals/${rental.id}/extend`, { method: "POST", body: { hours } });
      onDone();
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Modal title="Продлить аренду" onClose={onClose}>
      <p>На сколько часов? Можно до 72.</p>
      <Stepper label="Часов" value={hours} max={72} onChange={setHours} />
      <Sum rows={[["Новый срок", dateTime(due)]]} total={["Доплатить", money(hours * rental.priceHour)]} />
      {rental.protectionFee > 0 && <p className="small muted">Защита от поломки пересчитается: 10% от новой суммы аренды.</p>}
      <p className="err" role="alert">
        {error}
      </p>
      <div className="row">
        <button className="btn main" onClick={extend}>
          Продлить
        </button>
        <button className="btn quiet" onClick={onClose}>
          Отмена
        </button>
      </div>
    </Modal>
  );
}
