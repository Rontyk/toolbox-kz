import { useEffect } from "react";
import { Link, NavLink, Outlet, Route, Routes, useLocation } from "react-router";
import { ToastProvider } from "./components/Toast";
import { UserProvider, useUser } from "./components/UserContext";
import { login, logout } from "./lib/keycloak";
import { AccountPage } from "./pages/AccountPage";
import { AdminPage } from "./pages/AdminPage";
import { CatalogPage } from "./pages/CatalogPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { HomePage } from "./pages/HomePage";
import { ItemPage } from "./pages/ItemPage";
import { LockerPage } from "./pages/LockerPage";
import { LockersPage } from "./pages/LockersPage";
import { RegisterPage } from "./pages/RegisterPage";
import { RulesPage } from "./pages/RulesPage";
import { TerminalPage } from "./pages/TerminalPage";

function Header() {
  const { user, loading } = useUser();
  const tab = (to: string, text: string) => (
    <NavLink to={to} className={({ isActive }) => (isActive ? "on" : "")}>
      {text}
    </NavLink>
  );
  return (
    <header className="top">
      <div className="wrap">
        <Link to="/" className="brand">
          <svg viewBox="0 0 28 28" aria-hidden="true">
            <path fill="#ffc917" d="M1 1h12v12H1z" />
            <path fill="#596268" d="M15 1h12v12H15zM1 15h12v12H1zM15 15h12v12H15z" />
          </svg>
          ToolBox KZ
        </Link>
        <nav className="tabs-nav">
          {tab("/catalog", "Каталог")}
          {tab("/lockers", "Постоматы")}
          {tab("/terminal", "Терминал")}
          {user && tab("/account", "Мои аренды")}
          {user?.role === "ADMIN" && tab("/admin", "Админ")}
        </nav>
        <div className="who">
          {user ? (
            <>
              <span className="name">{user.name}</span>
              <button className="link" onClick={() => logout()}>
                Выйти
              </button>
            </>
          ) : loading ? null : (
            <>
              <button className="link" onClick={() => login()}>
                Войти
              </button>
              <Link className="btn main small" to="/register">
                Регистрация
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function AfterAuth() {
  const { ready } = useUser();
  return ready ? <Outlet /> : <p className="muted">Проверяем вход…</p>;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <ToastProvider>
      <UserProvider>
        <ScrollToTop />
        <Header />
        <main className="wrap">
          <Routes>
            <Route index element={<HomePage />} />
            <Route path="catalog" element={<CatalogPage />} />
            <Route path="item/:id" element={<ItemPage />} />
            <Route path="lockers" element={<LockersPage />} />
            <Route path="locker/:id" element={<LockerPage />} />
            <Route path="terminal" element={<TerminalPage />} />
            <Route path="rules" element={<RulesPage />} />
            <Route element={<AfterAuth />}>
              <Route path="register" element={<RegisterPage />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="account" element={<AccountPage />} />
              <Route path="admin" element={<AdminPage />} />
            </Route>
            <Route
              path="*"
              element={
                <div className="stack">
                  <h1>Такой страницы нет</h1>
                  <p>
                    Возможно, ссылка устарела. Загляните в <Link to="/catalog">каталог</Link>.
                  </p>
                </div>
              }
            />
          </Routes>
        </main>
        <footer>
          <div className="wrap">
            <span>ToolBox KZ, учебный проект CSS 447, SDU University. Оплата демонстрационная.</span>
            <Link to="/rules">Правила и ответственность</Link>
            <Link to="/terminal">Эмулятор постомата</Link>
          </div>
        </footer>
      </UserProvider>
    </ToastProvider>
  );
}
