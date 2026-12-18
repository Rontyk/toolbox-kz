import { useEffect, useState, type FormEvent } from "react";
import { LockerMachine, type Phase } from "../components/LockerMachine";
import { Status } from "../components/ui";
import { api, errorText, useApi } from "../lib/api";
import type { Locker, LockerDetails, Unlocked } from "../types";

const CODE_LENGTH = 6;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"];
const KEY_LABELS: Record<string, string> = { C: "Очистить", "⌫": "Стереть цифру" };
const NEXT: Record<Phase, [Phase, number] | null> = {
  open: ["moved", 2000],
  moved: ["closed", 2600],
  closed: null,
};

export function TerminalPage() {
  const { data: lockers, error: lockersError } = useApi<Locker[]>("/lockers");
  const [chosen, setChosen] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [unlocked, setUnlocked] = useState<Unlocked | null>(null);
  const [phase, setPhase] = useState<Phase>("closed");
  const lockerId = chosen ?? lockers?.[0]?.id;
  const { data: locker } = useApi<LockerDetails>(lockerId ? `/lockers/${lockerId}` : null);

  useEffect(() => {
    const next = NEXT[phase];
    if (!next) return;
    const timer = setTimeout(() => setPhase(next[0]), next[1]);
    return () => clearTimeout(timer);
  }, [phase]);

  if (!lockers) return <Status error={lockersError} />;

  const working = busy || phase !== "closed";

  const type = (value: string) => {
    setError("");
    setUnlocked(null);
    setCode(value.replace(/\D/g, "").slice(0, CODE_LENGTH));
  };

  const press = (key: string) => type(key === "C" ? "" : key === "⌫" ? code.slice(0, -1) : code + key);

  const unlock = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setUnlocked(await api<Unlocked>("/terminal/unlock", { method: "POST", body: { lockerId, code } }));
      setPhase("open");
      setCode("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Эмулятор постомата</h1>
      <p className="intro">
        Выберите постомат и введите код из «Моих аренд». Вход не нужен: отправьте код другу, и он заберёт предмет за вас.
      </p>
      <LockerMachine doors={locker?.cells.map(c => c.number) ?? []} unlocked={unlocked} phase={phase}>
        <form className="screen" onSubmit={unlock}>
          <select
            aria-label="Постомат"
            value={lockerId}
            disabled={working}
            onChange={e => {
              setChosen(Number(e.target.value));
              type("");
            }}
          >
            {lockers.map(l => (
              <option key={l.id} value={l.id}>
                {l.city}, {l.name}
              </option>
            ))}
          </select>
          <div className="scanner">
            <i aria-hidden="true" />
            <span>Сканер QR пока не работает. Введите код.</span>
          </div>
          <input
            className="screen-code"
            aria-label="Код из 6 цифр"
            inputMode="numeric"
            autoComplete="off"
            placeholder="••••••"
            value={code}
            disabled={working}
            onChange={e => type(e.target.value)}
          />
          <div className="keys">
            {KEYS.map(k => (
              <button key={k} type="button" aria-label={KEY_LABELS[k]} disabled={working} onClick={() => press(k)}>
                {k}
              </button>
            ))}
          </div>
          <button className="btn main wide" disabled={working || code.length !== CODE_LENGTH}>
            Открыть
          </button>
          <div className={`screen-out ${error ? "bad" : ""}`} role="status">
            {error || unlocked?.message || "Введите 6 цифр"}
          </div>
        </form>
      </LockerMachine>
    </>
  );
}
