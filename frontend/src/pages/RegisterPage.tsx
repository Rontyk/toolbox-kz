import { useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { api, errorText } from "../lib/api";
import { keycloak, login, safePath } from "../lib/keycloak";

export function RegisterPage() {
  const [params] = useSearchParams();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const next = safePath(params.get("next"), "/catalog");

  if (keycloak.authenticated) return <Navigate to={next} replace />;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError("");
    try {
      await api("/register", { method: "POST", body });
      await login(next, body.email.trim().toLowerCase());
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <div className="why">
        <h1>Регистрация</h1>
        <p>Один раз оставляете контакты, дальше берёте предметы без залога.</p>
        <ul>
          <li>Перед первой арендой попросим ИИН и номер удостоверения. Это вместо залога.</li>
          <li>Первый раз можно взять один предмет, после возврата вовремя до трёх сразу.</li>
          <li>На почту придёт код от ячейки и чек.</li>
        </ul>
      </div>
      <form onSubmit={submit}>
        <label className="field">
          <span>Имя</span>
          <input name="name" autoComplete="name" required maxLength={100} />
        </label>
        <label className="field">
          <span>Телефон</span>
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+7 700 000 00 00"
            required
            pattern="\+?[0-9 \(\)\-]{10,20}"
            title="Например, +7 700 000 00 00"
          />
        </label>
        <label className="field">
          <span>Email</span>
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <div className="field">
          <span id="password-label">Пароль</span>
          <div className="pass">
            <input
              name="password"
              type={visible ? "text" : "password"}
              aria-labelledby="password-label"
              autoComplete="new-password"
              required
              minLength={6}
              maxLength={100}
            />
            <button type="button" className="link" onClick={() => setVisible(!visible)}>
              {visible ? "Скрыть" : "Показать"}
            </button>
          </div>
          <small>От 6 символов</small>
        </div>
        <p className="err" role="alert">
          {error}
        </p>
        <button className="btn main wide" disabled={busy}>
          {busy ? "Создаём аккаунт…" : "Создать аккаунт"}
        </button>
        <p className="small muted">
          Создавая аккаунт, вы соглашаетесь с <Link to="/rules">правилами</Link>. После этого войдите с новым паролем.
        </p>
        <p>
          Уже есть аккаунт?{" "}
          <button type="button" className="link" onClick={() => login(next)}>
            Войти
          </button>
        </p>
      </form>
    </div>
  );
}
