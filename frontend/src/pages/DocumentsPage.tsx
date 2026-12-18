import { useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { Status } from "../components/ui";
import { useUser } from "../components/UserContext";
import { api, errorText } from "../lib/api";
import { here, keycloak, login, safePath } from "../lib/keycloak";

const digits = (value: string) => value.replace(/\D/g, "");

export function DocumentsPage() {
  const [params] = useSearchParams();
  const { user, loading, reload } = useUser();
  const [iin, setIin] = useState("");
  const [number, setNumber] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!keycloak.authenticated)
    return (
      <div className="stack">
        <h1>Документы</h1>
        <p>Сначала войдите в аккаунт.</p>
        <div>
          <button className="btn main" onClick={() => login(here())}>
            Войти
          </button>
        </div>
      </div>
    );
  if (!user) return <Status error={loading ? undefined : "Не получилось загрузить профиль, обновите страницу"} />;
  if (!user.needsDocuments) return <Navigate to={safePath(params.get("next"), "/account")} replace />;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fullName = new FormData(e.currentTarget).get("fullName");
    setBusy(true);
    setError("");
    try {
      await api("/me/documents", { method: "POST", body: { fullName, iin, number, consent: true } });
      reload();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <div className="why">
        <h1>Документы</h1>
        <p>Мы не берём залог, поэтому один раз просим данные удостоверения.</p>
        <ul>
          <li>Вернёте предмет, и эти данные никому не понадобятся.</li>
          <li>ИИН и номер хранятся зашифрованными.</li>
          <li>Один ИИН можно привязать только к одному аккаунту.</li>
        </ul>
      </div>
      <form onSubmit={submit}>
        <label className="field">
          <span>ФИО как в удостоверении</span>
          <input name="fullName" autoComplete="name" required maxLength={150} />
        </label>
        <label className="field">
          <span>ИИН</span>
          <input
            inputMode="numeric"
            autoComplete="off"
            required
            pattern="[0-9]{12}"
            maxLength={12}
            title="12 цифр"
            value={iin}
            onChange={e => setIin(digits(e.target.value))}
          />
          <small>12 цифр</small>
        </label>
        <label className="field">
          <span>Номер удостоверения</span>
          <input
            inputMode="numeric"
            autoComplete="off"
            required
            pattern="[0-9]{9}"
            maxLength={9}
            title="9 цифр"
            value={number}
            onChange={e => setNumber(digits(e.target.value))}
          />
          <small>9 цифр на лицевой стороне</small>
        </label>
        <label className="pick">
          <input type="checkbox" required />
          <span>
            Согласен на обработку персональных данных и с <Link to="/rules">правилами</Link>
          </span>
        </label>
        <p className="err" role="alert">
          {error}
        </p>
        <button className="btn main wide" disabled={busy}>
          {busy ? "Сохраняем…" : "Сохранить"}
        </button>
      </form>
    </div>
  );
}
