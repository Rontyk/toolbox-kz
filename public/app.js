// ToolBox KZ — SPA front-end (vanilla JS, hash router)
const $ = s => document.querySelector(s);
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => Number(n || 0).toLocaleString("ru-RU") + " ₸";
const fmtDT = s => s ? new Date(s).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";

const SUPPORT = { phone: "+7 700 000 00 00", telegram: "@toolboxkz_support" };
const supportHtml = () => `<a href="tel:${SUPPORT.phone.replace(/\s/g, "")}">${SUPPORT.phone}</a>, Telegram <a href="https://t.me/${SUPPORT.telegram.slice(1)}" target="_blank" rel="noopener">${SUPPORT.telegram}</a>`;
const OVERDUE_MULTIPLIER = 1.5; // как на сервере

let state = { user: null, token: localStorage.getItem("tb_token") };

async function api(path, opts = {}) {
  const headers = { "Content-Type": "application/json" };
  if (state.token) headers.Authorization = "Bearer " + state.token;
  const res = await fetch("/api" + path, { ...opts, headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && state.token) { logout(false); }
    throw new Error(data.error || "Ошибка запроса");
  }
  return data;
}

function toast(msg, bad = false) {
  const t = $("#toast");
  t.textContent = msg; t.className = "toast" + (bad ? " bad" : "");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add("hidden"), 3500);
}
function openModal(html) { $("#modal-body").innerHTML = html; $("#modal").classList.remove("hidden"); }
function closeModal() { $("#modal").classList.add("hidden"); }
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });

async function loadUser() {
  if (!state.token) return;
  try { state.user = (await api("/auth/me")).user; } catch { state.user = null; state.token = null; localStorage.removeItem("tb_token"); }
}
function setSession(r) { state.token = r.token; state.user = r.user; localStorage.setItem("tb_token", r.token); renderMenu(); }
function logout(go = true) {
  state.token = null; state.user = null; localStorage.removeItem("tb_token"); renderMenu();
  if (go) location.hash = "#/";
}

function renderMenu() {
  const u = state.user;
  const cur = location.hash || "#/";
  const a = (h, t) => `<a href="${h}" class="${cur === h ? "on" : ""}">${t}</a>`;
  $("#menu").innerHTML = a("#/catalog", "Каталог") + a("#/lockers", "Постоматы") + a("#/terminal", "Эмулятор постомата") +
    (u ? a("#/account", "Мои аренды") + (u.role === "admin" ? a("#/admin", "Админ") : "") + `<button onclick="logout()">Выйти (${esc(u.name.split(" ")[0])})</button>`
       : a("#/login", "Вход") + `<a href="#/register" class="btn sm" style="background:var(--accent);color:var(--dark)">Регистрация</a>`);
}

// ---------- router ----------
const routes = [
  [/^#\/?$/, home], [/^#\/catalog$/, catalog], [/^#\/item\/(\d+)$/, itemPage],
  [/^#\/lockers$/, lockers], [/^#\/locker\/(\d+)$/, lockerPage],
  [/^#\/login$/, loginPage], [/^#\/register$/, registerPage],
  [/^#\/account$/, account], [/^#\/terminal$/, terminal], [/^#\/admin$/, admin], [/^#\/rules$/, rules],
];
async function route() {
  const h = location.hash || "#/";
  renderMenu();
  for (const [re, fn] of routes) {
    const m = h.match(re);
    if (m) {
      app.innerHTML = `<p class="muted">Загрузка…</p>`;
      try { await fn(...m.slice(1)); } catch (e) { app.innerHTML = `<div class="card"><h3>Ошибка</h3><p>${esc(e.message)}</p></div>`; }
      window.scrollTo(0, 0);
      return;
    }
  }
  app.innerHTML = `<h1>Страница не найдена</h1><a href="#/">На главную</a>`;
}
window.addEventListener("hashchange", route);

// ---------- путь аренды ----------
const HOW = [
  ["🔎", "Выберите", "Предмет, постомат и срок аренды."],
  ["💳", "Оплатите", "Аренда и залог онлайн, сумма видна заранее."],
  ["📱", "Откройте ячейку", "Покажите QR или введите код на постомате."],
  ["↩️", "Верните", "В ту же ячейку. Вовремя вернули, залог освобождён."],
];
// current: номер шага (1–4), который подсвечивается
const stepsHtml = (current = 0, note = "") => `<div class="steps">${HOW.map(([e, t, d], i) => `
  <div class="step" ${i + 1 === current ? `style="border-color:var(--accent);background:#eaf5f3"` : ""}><div class="n">${i + 1}</div><b>${e} ${t}</b><p class="muted small">${d}</p>
  ${i + 1 === current ? `<span class="tag">Вы здесь: ${esc(note)}</span>` : ""}</div>`).join("")}</div>`;

const STAGES = [["paid", "Оплачено"], ["picked", "Забрано"], ["returned", "Возвращено"]];
function stageHtml(r) {
  const cur = STAGES.findIndex(s => s[0] === r.stage);
  const passed = [true, !!r.picked_up_at, r.status === "returned"];
  return `<div class="small">${STAGES.map(([, t], i) => i === cur
    ? `<span class="tag" style="background:var(--accent);color:var(--dark)">● ${t}</span>`
    : `<span class="tag ${passed[i] ? "" : "gray"}">${passed[i] ? "✓ " : ""}${t}</span>`).join(" → ")}</div>`;
}

// ---------- pages ----------
async function home() {
  const items = (await api("/items")).slice(0, 4);
  app.innerHTML = `
  <section class="hero">
    <h1>Инструмент, когда он нужен — в постомате рядом с домом</h1>
    <p>Арендуйте перфоратор, PS5 или палатку за пару минут: выберите в приложении, оплатите, отсканируйте QR и заберите. 24/7, без очередей и без паспорта.</p>
    <div class="btns"><a class="btn light" href="#/catalog">Смотреть каталог</a><a class="btn" style="background:var(--accent);color:var(--dark)" href="#/lockers">Найти постомат</a></div>
  </section>
  <h2>Как это работает</h2>
  <div class="steps">
    <div class="step"><div class="n">1</div><b>Выберите предмет</b><p class="muted small">Каталог и карта постоматов с наличием в реальном времени.</p></div>
    <div class="step"><div class="n">2</div><b>Оплатите онлайн</b><p class="muted small">Почасовой или посуточный тариф, залог холдируется и возвращается.</p></div>
    <div class="step"><div class="n">3</div><b>Откройте ячейку</b><p class="muted small">Покажите QR-код или введите 6-значный код на экране постомата.</p></div>
    <div class="step"><div class="n">4</div><b>Верните в любое время</b><p class="muted small">Вернули — залог освобождён. Просрочка тарифицируется по ×1.5.</p></div>
  </div>
  <h2>Популярное</h2>
  <div class="grid">${items.map(itemCard).join("")}</div>`;
}

function itemCard(i) {
  const avail = i.available_count;
  return `<div class="card click" onclick="location.hash='#/item/${i.id}'">
    <div class="emoji">${esc(i.emoji)}</div>
    <h3>${esc(i.name)}</h3>
    <span class="tag">${esc(i.category)}</span>
    <div class="muted small">${esc(i.description)}</div>
    <div class="price">от ${money(i.price_hour)}/час · ${money(i.price_day)}/сутки</div>
    <div class="small">${avail > 0 ? `<span class="tag">В наличии: ${avail}</span>` : `<span class="tag red">Все арендованы</span>`} <span class="muted">залог ${money(i.deposit)}</span></div>
  </div>`;
}

async function catalog() {
  const cats = await api("/categories");
  app.innerHTML = `<h1>Каталог</h1>
  <div class="bar"><input id="q" placeholder="Поиск: перфоратор, палатка…">
    <select id="cat"><option value="">Все категории</option>${cats.map(c => `<option>${esc(c)}</option>`).join("")}</select></div>
  <div id="list" class="grid"></div>`;
  const load = async () => {
    const q = $("#q").value.trim(), c = $("#cat").value;
    const items = await api(`/items?q=${encodeURIComponent(q)}&category=${encodeURIComponent(c)}`);
    $("#list").innerHTML = items.length ? items.map(itemCard).join("") : `<p class="muted">Ничего не найдено</p>`;
  };
  let t; $("#q").oninput = () => { clearTimeout(t); t = setTimeout(load, 250); };
  $("#cat").onchange = load;
  load();
}

async function itemPage(id) {
  const it = await api("/items/" + id);
  app.innerHTML = `<a href="#/catalog">← Каталог</a>
  <div class="card" style="margin-top:12px;flex-direction:row;gap:22px;flex-wrap:wrap">
    <div class="emoji" style="font-size:90px">${esc(it.emoji)}</div>
    <div style="flex:1;min-width:260px"><span class="tag">${esc(it.category)}</span>
      <h1>${esc(it.name)}</h1><p class="muted">${esc(it.description)}</p>
      <p class="price">${money(it.price_hour)}/час · ${money(it.price_day)}/сутки</p>
      <p class="small muted">Залог ${money(it.deposit)} — холдируется на карте и возвращается после возврата предмета. Просрочка: ×1.5 от часового тарифа за каждый час.</p></div>
  </div>
  <h2>Состояние и комплект</h2>
  <div class="card"><div><b>Состояние:</b> ${esc(it.condition || "не указано")}</div>
    <div><b>В комплекте:</b> ${(it.accessories || "").split(",").map(s => s.trim()).filter(Boolean).map(s => `<span class="tag">${esc(s)}</span>`).join(" ") || "не указано"}</div>
    <div class="small muted">Проверьте комплект при получении. Что считается повреждением, написано в <a href="#/rules">правилах</a>.</div></div>
  <h2>Как это работает</h2>
  ${stepsHtml()}
  <h2>Где забрать</h2>
  ${it.locations.length ? `<div class="tbl"><table><tr><th>Постомат</th><th>Адрес</th><th>Ячейка</th><th></th></tr>
  ${it.locations.map(l => `<tr><td><b>${esc(l.locker_name)}</b><br><span class="muted small">${esc(l.city)}</span></td><td>${esc(l.address)}</td>
    <td>№${l.number}</td><td>${l.status === "available" ? `<button class="btn sm" onclick='startRent(${JSON.stringify({ cellId: l.cell_id, itemId: it.id })})'>Арендовать</button>` : `<span class="tag gray">${l.status === "rented" ? "Арендован" : "Недоступен"}</span>`}</td></tr>`).join("")}
  </table></div>` : `<p class="muted">Сейчас нигде не размещён.</p>`}`;
}

async function startRent({ cellId, itemId }) {
  if (!state.user) { toast("Сначала войдите в аккаунт", true); location.hash = "#/login"; return; }
  const it = await api("/items/" + itemId);
  const loc = it.locations.find(l => l.cell_id === cellId);
  openModal(`<h2 style="margin-top:0">${esc(it.emoji)} ${esc(it.name)}</h2>
    <p class="muted small">${esc(loc.locker_name)} · ${esc(loc.address)} · ячейка №${loc.number}</p>
    <label>Тариф</label><select id="unit"><option value="hour">Почасовой — ${money(it.price_hour)}/час</option><option value="day">Посуточный — ${money(it.price_day)}/сутки</option></select>
    <label id="qlabel">Количество часов</label><input id="qty" type="number" min="1" value="2">
    <div class="sum" id="sum"></div>
    <p class="small muted">Срок идёт с момента оплаты.</p>
    <p class="small"><b>Залог возвращается после возврата предмета в постомат.</b></p>
    <p class="small">Просрочка: ${money(it.price_hour * OVERDUE_MULTIPLIER)} за каждый начатый час (×1.5 от часового тарифа), удерживается из залога.</p>
    <p class="small muted">Нажимая «Оплатить», вы согласны с <a href="#/rules" target="_blank" rel="noopener">правилами и ответственностью</a>.</p>
    <div class="err" id="rerr"></div>
    <div class="row" style="margin-top:8px"><button class="btn" id="pay">Оплатить (демо)</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`);
  const upd = () => {
    const unit = $("#unit").value, q = Math.min(unit === "hour" ? 24 : 14, Math.max(1, Math.floor(Number($("#qty").value)) || 1));
    $("#qlabel").textContent = unit === "hour" ? "Количество часов (1–24)" : "Количество суток (1–14)";
    const base = q * (unit === "hour" ? it.price_hour : it.price_day);
    const due = new Date(Date.now() + q * (unit === "hour" ? 1 : 24) * 3600e3);
    $("#sum").innerHTML = `<div><span>Срок аренды</span><b>${q} ${unit === "hour" ? "ч" : "сут."}</b></div><div><span>Вернуть до</span><b>${fmtDT(due)}</b></div><div><span>Аренда</span><b>${money(base)}</b></div><div><span>Залог (холд)</span><b>${money(it.deposit)}</b></div><div><span>К оплате сейчас</span><b>${money(base + it.deposit)}</b></div>`;
  };
  $("#unit").onchange = upd; $("#qty").oninput = upd; upd();
  $("#pay").onclick = async () => {
    $("#pay").disabled = true; $("#rerr").textContent = "";
    try {
      const r = await api("/rentals", { method: "POST", body: { cellId, unit: $("#unit").value, quantity: Number($("#qty").value) } });
      await showQR(r.id, true);
    } catch (e) { $("#rerr").textContent = e.message; $("#pay").disabled = false; }
  };
}

async function showQR(id, fresh = false) {
  const q = await api(`/rentals/${id}/qr`);
  const picked = q.stage === "picked";
  openModal(`<div class="qr"><h2 style="margin-top:0">${fresh ? "Оплачено ✅" : picked ? "Код возврата" : "Код выдачи"}</h2>
    <img src="${q.dataUrl}" alt="QR"><div class="code">${esc(q.code)}</div>
    <ol class="small" style="text-align:left;padding-left:20px">
      <li><b>Где:</b> ${esc(q.locker_name)}, ${esc(q.city)}, ${esc(q.locker_address)}, ячейка №${q.cell_number}</li>
      <li><b>Как открыть:</b> покажите QR на экране или введите 6-значный код на постомате</li>
      <li>${picked ? `<b>Вернуть до:</b> ${fmtDT(q.due_at)}` : `<b>Забрать до:</b> ${fmtDT(q.pickup_until)}${q.pickup_expired ? ` <span class="tag red">срок истёк</span>` : ""}`}</li>
    </ol>
    <p class="small" style="text-align:left"><b>Не открывается ячейка?</b> ${supportHtml()}</p>
    <button class="btn" onclick="closeModal();location.hash='#/account';route()">Мои аренды</button></div>`);
}

async function lockers() {
  const ls = await api("/lockers");
  const cities = [...new Set(ls.map(l => l.city))];
  app.innerHTML = `<h1>Постоматы</h1>` + cities.map(c => `<h2>${esc(c)}</h2><div class="grid">${ls.filter(l => l.city === c).map(l => `
    <div class="card click" onclick="location.hash='#/locker/${l.id}'"><h3>📍 ${esc(l.name)}</h3><div class="muted small">${esc(l.address)}</div>
    <div><span class="tag">Доступно предметов: ${l.available_items}</span> <span class="tag gray">ячеек ${l.total_cells}</span></div>
    ${l.lat ? `<a class="small" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lng}#map=17/${l.lat}/${l.lng}" onclick="event.stopPropagation()">Показать на карте</a>` : ""}</div>`).join("")}</div>`).join("");
}

async function lockerPage(id) {
  const l = await api("/lockers/" + id);
  app.innerHTML = `<a href="#/lockers">← Постоматы</a><h1 style="margin-top:10px">📍 ${esc(l.name)}</h1><p class="muted">${esc(l.city)}, ${esc(l.address)}</p>
  <div class="cells">${l.cells.map(c => {
    if (!c.item_id) return `<div class="cell"><span class="num">#${c.number}</span><div class="muted small" style="padding-top:18px">Пусто</div></div>`;
    const cls = c.status === "available" ? "av" : c.status === "rented" ? "rt" : "mt";
    const click = c.status === "available" ? `onclick='startRent(${JSON.stringify({ cellId: c.id, itemId: c.item_id })})'` : "";
    return `<div class="cell ${cls}" ${click}><span class="num">#${c.number}</span><div class="emoji">${esc(c.emoji)}</div><b class="small">${esc(c.item_name)}</b>
      <div class="small price">${money(c.price_hour)}/ч</div>${c.status === "available" ? `<span class="tag">Свободно</span>` : `<span class="tag gray">${c.status === "rented" ? "В аренде" : "Обслуживание"}</span>`}</div>`;
  }).join("")}</div><p class="muted small" style="margin-top:14px">Нажмите на свободную ячейку, чтобы арендовать предмет.</p>`;
}

function authForm(kind) {
  const reg = kind === "register";
  app.innerHTML = `<form class="form" id="f"><h2 style="margin-top:0">${reg ? "Регистрация" : "Вход"}</h2>
    ${reg ? `<label>Имя</label><input name="name" required><label>Телефон</label><input name="phone" placeholder="+7 700 000 00 00">` : ""}
    <label>Email</label><input name="email" type="email" required value="${reg ? "" : "demo@toolbox.kz"}">
    <label>Пароль</label><input name="password" type="password" required minlength="6" value="${reg ? "" : "demo123"}">
    <div class="err" id="err"></div><button class="btn" style="width:100%;margin-top:6px">${reg ? "Создать аккаунт" : "Войти"}</button>
    <p class="muted small" style="text-align:center">${reg ? `Уже есть аккаунт? <a href="#/login">Войти</a>` : `Демо: demo@toolbox.kz / demo123 · админ: admin@toolbox.kz / admin123<br>Нет аккаунта? <a href="#/register">Регистрация</a>`}</p></form>`;
  $("#f").onsubmit = async e => {
    e.preventDefault();
    try {
      const body = Object.fromEntries(new FormData(e.target));
      setSession(await api(`/auth/${kind}`, { method: "POST", body }));
      location.hash = "#/account";
    } catch (er) { $("#err").textContent = er.message; }
  };
}
async function loginPage() { authForm("login"); }
async function registerPage() { authForm("register"); }

const needLogin = () => { if (!state.user) { location.hash = "#/login"; return true; } };

async function account() {
  if (needLogin()) return;
  const rs = await api("/rentals/mine");
  window.myRentals = Object.fromEntries(rs.map(r => [r.id, r]));
  const act = rs.filter(r => r.status === "active"), done = rs.filter(r => r.status !== "active");
  app.innerHTML = `<h1>Мои аренды</h1><p class="muted">${esc(state.user.name)} · ${esc(state.user.email)}</p>
  ${act.length ? stepsHtml(act[0].stage === "paid" ? 3 : 4, act[0].item_name) : ""}
  <h2>Активные (${act.length})</h2>
  <div class="grid">${act.map(r => `<div class="card"><div class="emoji">${esc(r.emoji)}</div><h3>${esc(r.item_name)}</h3>
    ${stageHtml(r)}
    <div class="small muted">${esc(r.locker_name)} · ячейка №${r.cell_number}</div>
    <div class="small">Вернуть до: <b>${fmtDT(r.due_at)}</b> ${r.is_overdue ? `<span class="tag red">просрочка ${r.overdue_hours} ч · +${money(r.overdue_fee)}</span>` : ""}</div>
    <div class="small">Оплачено: ${money(r.base_price)} · залог ${money(r.deposit)}</div>
    ${r.stage === "paid" ? `<div class="small">Забрать до: <b>${fmtDT(r.pickup_until)}</b> ${r.pickup_expired ? `<span class="tag red">срок истёк</span>` : ""}</div>
    ${r.pickup_expired ? "" : `<button class="btn" style="width:100%;margin-top:6px;background:var(--accent);color:var(--dark)" onclick="showQR(${r.id})">📱 Показать QR</button>`}` : ""}
    ${r.stage === "picked" ? `<div class="sum small"><b>Как вернуть</b><ol style="margin:6px 0 0;padding-left:20px">
      <li>Подойдите к постомату «${esc(r.locker_name)}»</li><li>Введите код возврата <b>${esc(r.pickup_code)}</b> или покажите QR, откроется та же ячейка №${r.cell_number}</li>
      <li>Положите предмет и закройте дверцу</li><li>Нажмите «Вернуть» и дождитесь подтверждения</li></ol></div>` : ""}
    <div class="row" style="margin-top:6px">${r.stage === "picked" ? `<button class="btn sm" onclick="showQR(${r.id})">QR / код</button>` : ""}
    <button class="btn sm ghost" onclick="extendRental(${r.id})" ${r.is_overdue || r.pickup_expired ? "disabled" : ""}>Продлить</button>
    ${r.stage === "picked" ? `<button class="btn sm danger" onclick="returnRental(${r.id})">Вернуть</button>`
      : `<button class="btn sm ghost" onclick="returnRental(${r.id}, false)">Отменить аренду</button>`}</div></div>`).join("") || `<p class="muted">Нет активных аренд. <a href="#/catalog">Выбрать предмет</a></p>`}</div>
  <h2>История</h2>
  ${done.length ? `<div class="tbl"><table><tr><th>Предмет</th><th>Постомат</th><th>Период</th><th>Этап</th><th>Залог</th><th>Списано</th><th></th></tr>${done.map(r => `<tr>
    <td>${esc(r.emoji)} ${esc(r.item_name)}</td><td>${esc(r.locker_name)}</td><td>${fmtDT(r.start_at)} → ${fmtDT(r.returned_at)}</td><td>${stageHtml(r)}</td>
    <td><span class="tag ${r.deposit_status === "withheld" ? "red" : ""}">${esc(depositText(r))}</span></td>
    <td>${money(r.total_charged)}${r.extra_fee ? ` <span class="tag red">штраф ${money(r.extra_fee)}</span>` : ""}</td>
    <td><button class="btn sm ghost" onclick="showReceipt(myRentals[${r.id}])">Итог</button></td></tr>`).join("")}</table></div>` : `<p class="muted">Пока пусто</p>`}`;
}

async function extendRental(id) {
  openModal(`<h2 style="margin-top:0">Продлить аренду</h2><label>На сколько часов (1–72)</label><input id="eh" type="number" min="1" max="72" value="2">
    <div class="err" id="eerr"></div><div class="row"><button class="btn" id="eok">Продлить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`);
  $("#eok").onclick = async () => {
    try { await api(`/rentals/${id}/extend`, { method: "POST", body: { hours: Number($("#eh").value) } }); closeModal(); toast("Аренда продлена"); route(); }
    catch (e) { $("#eerr").textContent = e.message; }
  };
}
const depositText = r => r.deposit_status === "withheld" ? `Залог удержан: ${r.deposit_reason || "просрочка"}`
  : r.deposit_status === "released" ? "Залог освобождён" : "Залог на удержании до возврата";
function showReceipt(r) {
  openModal(`<h2 style="margin-top:0">Аренда завершена ✅</h2>
    <p class="muted small">${esc(r.emoji)} ${esc(r.item_name)} · ${esc(r.locker_name)}</p>
    ${stageHtml(r)}
    <div class="sum"><div><span>${r.picked_up_at ? "Возвращено" : "Отменено до выдачи"}</span><b>${fmtDT(r.returned_at)}</b></div>
      <div><span>Аренда</span><b>${money(r.base_price)}</b></div>
      ${r.extra_fee ? `<div><span>Доплата за просрочку</span><b>${money(r.extra_fee)}</b></div>` : ""}
      <div><span>Итого</span><b>${money(r.total_charged)}</b></div>
      <div><span>Возвращаем из залога</span><b>${money(r.deposit_released)}</b></div></div>
    <p><span class="tag ${r.deposit_status === "withheld" ? "red" : ""}">${esc(depositText(r))}</span></p>
    ${r.extra_fee ? `<p class="small">Из залога ${money(r.deposit)} удержано ${money(r.extra_fee)}.</p>` : ""}
    <button class="btn" onclick="closeModal()">Понятно</button>`);
}
async function returnRental(id, picked = true) {
  if (!confirm(picked ? "Вернуть предмет? Убедитесь, что вы положили его в ячейку и закрыли дверцу."
    : "Вы ещё не забрали предмет. Аренда завершится, залог освободится полностью, оплата за аренду не возвращается. Отменить?")) return;
  try {
    const r = await api(`/rentals/${id}/return`, { method: "POST" });
    await route();
    showReceipt(r);
  } catch (e) { toast(e.message, true); }
}

async function rules() {
  const block = (t, list) => `<div class="card"><h3>${t}</h3><ul style="margin:0;padding-left:20px">${list.map(x => `<li>${x}</li>`).join("")}</ul></div>`;
  app.innerHTML = `<h1>Правила и ответственность</h1><p class="muted">Коротко о залоге, повреждениях и поломках.</p>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">
  ${block("Как оценивается повреждение", ["После возврата сотрудник сверяет предмет с описанием в блоке «Состояние и комплект».", "Проверяем внешний вид, работу и все предметы из комплекта.", "Если есть спор, смотрим фото и решаем вместе с вами."])}
  ${block("Что считается повреждением", ["Трещины, сколы, погнутые или сломанные детали.", "Предмет не включается или работает хуже, чем при выдаче.", "Нет чего-то из комплекта.", "Следы воды, краски или вскрытия корпуса.", "Мелкие потёртости от обычной работы повреждением не считаются."])}
  ${block("Что удерживается из залога", ["Просрочка: ×1.5 от часового тарифа за каждый начатый час.", "Стоимость ремонта или недостающей части.", "При утере предмета залог удерживается целиком.", "Удерживаем не больше суммы залога, остаток освобождается."])}
  ${block("Что делать при поломке", ["Остановите работу и отключите предмет от сети.", "Сделайте фото и сразу напишите в поддержку.", "Не разбирайте и не чините предмет сами.", "Верните его в ту же ячейку или дождитесь ответа поддержки."])}
  ${block("Поддержка", [supportHtml(), "Пишите, если не открывается ячейка, не хватает комплекта или предмет сломался."])}
  </div>
  <p class="small muted" style="margin-top:14px">Учебный проект: просрочку система считает сама, осмотр и удержание за повреждения в демо не автоматизированы.</p>`;
}

async function terminal() {
  const ls = await api("/lockers");
  app.innerHTML = `<h1 style="text-align:center">Эмулятор экрана постомата</h1>
  <p class="muted" style="text-align:center">Так выглядит терминал на месте: введите код из приложения или QR-пейлоад.</p>
  <div class="terminal"><div>&gt; ToolBox KZ · терминал</div>
    <label style="color:#7fd6c6">Постомат</label><select id="tl">${ls.map(l => `<option value="${l.id}">${esc(l.name)} — ${esc(l.city)}</option>`).join("")}</select>
    <label style="color:#7fd6c6">Код выдачи (6 цифр)</label><input id="tc" maxlength="40" placeholder="123456" inputmode="numeric">
    <button class="btn" style="margin-top:14px;width:100%;background:var(--accent);color:var(--dark)" id="tg">Открыть ячейку</button>
    <div class="out" id="tout">&gt; ожидание кода…</div></div>`;
  $("#tg").onclick = async () => {
    try {
      const r = await api("/locker/unlock", { method: "POST", body: { lockerId: Number($("#tl").value), code: $("#tc").value.trim() } });
      $("#tout").textContent = "> ✅ " + r.message;
    } catch (e) { $("#tout").textContent = "> ❌ " + e.message; }
  };
}

// ---------- admin ----------
let adminTab = "stats";
async function admin() {
  if (needLogin()) return;
  if (state.user.role !== "admin") { app.innerHTML = `<h1>Доступ запрещён</h1>`; return; }
  const tabs = [["stats", "Обзор"], ["rentals", "Аренды"], ["items", "Предметы"], ["lockers", "Постоматы"], ["users", "Пользователи"]];
  app.innerHTML = `<h1>Админ-панель</h1><div class="tabs">${tabs.map(([k, t]) => `<button class="${adminTab === k ? "on" : ""}" onclick="adminTab='${k}';admin()">${t}</button>`).join("")}</div><div id="ab"></div>`;
  const ab = $("#ab");
  if (adminTab === "stats") {
    const s = await api("/admin/stats");
    ab.innerHTML = `<div class="stats"><div class="stat">Выручка<b>${money(s.revenue)}</b></div><div class="stat">Активные аренды<b>${s.active}</b></div>
      <div class="stat">Всего аренд<b>${s.total}</b></div><div class="stat">Пользователи<b>${s.users}</b></div><div class="stat">Загрузка ячеек<b>${s.utilization}%</b></div></div>
      <h3>Топ предметов</h3><div class="tbl"><table><tr><th>Предмет</th><th>Аренд</th><th>Выручка</th></tr>${s.byItem.map(i => `<tr><td>${esc(i.name)}</td><td>${i.rentals}</td><td>${money(i.revenue)}</td></tr>`).join("")}</table></div>
      <h3 style="margin-top:18px">По постоматам</h3><div class="tbl"><table><tr><th>Постомат</th><th>Аренд</th><th>Выручка</th></tr>${s.byLocker.map(i => `<tr><td>${esc(i.name)}</td><td>${i.rentals}</td><td>${money(i.revenue)}</td></tr>`).join("")}</table></div>`;
  } else if (adminTab === "rentals") {
    const rs = await api("/admin/rentals");
    ab.innerHTML = `<div class="tbl"><table><tr><th>#</th><th>Клиент</th><th>Предмет</th><th>Постомат</th><th>Срок</th><th>Статус</th><th>Сумма</th></tr>${rs.map(r => `<tr><td>${r.id}</td><td>${esc(r.user_name)}<br><span class="muted small">${esc(r.user_email)}</span></td>
      <td>${esc(r.item_name)}</td><td>${esc(r.locker_name)} №${r.cell_number}</td><td>${fmtDT(r.start_at)} → ${fmtDT(r.returned_at || r.due_at)}</td>
      <td>${r.status === "active" ? (r.is_overdue ? `<span class="tag red">просрочена</span>` : `<span class="tag">активна</span>`) : `<span class="tag gray">возвращена</span>`}</td><td>${money(r.total_charged ?? r.base_price)}</td></tr>`).join("") || `<tr><td colspan="7" class="muted">Аренд пока нет</td></tr>`}</table></div>`;
  } else if (adminTab === "items") {
    const its = await api("/items");
    ab.innerHTML = `<button class="btn sm" onclick="itemForm()">+ Добавить предмет</button><div class="tbl" style="margin-top:12px"><table><tr><th></th><th>Название</th><th>Категория</th><th>₸/час</th><th>₸/сутки</th><th>Залог</th><th></th></tr>
      ${its.map(i => `<tr><td>${esc(i.emoji)}</td><td>${esc(i.name)}</td><td>${esc(i.category)}</td><td>${i.price_hour}</td><td>${i.price_day}</td><td>${i.deposit}</td>
      <td class="row"><button class="btn sm ghost" onclick='itemForm(${JSON.stringify(i).replace(/'/g, "&#39;")})'>Изменить</button><button class="btn sm danger" onclick="delItem(${i.id})">Удалить</button></td></tr>`).join("")}</table></div>`;
  } else if (adminTab === "lockers") {
    const ls = await api("/lockers");
    const its = await api("/items");
    window._adminItems = its;
    let html = `<button class="btn sm" onclick="lockerForm()">+ Добавить постомат</button>`;
    for (const l of ls) {
      const d = await api("/lockers/" + l.id);
      html += `<h3 style="margin-top:20px">${esc(l.name)} <span class="muted small">${esc(l.city)}</span></h3><div class="tbl"><table><tr><th>Ячейка</th><th>Предмет</th><th>Статус</th></tr>
      ${d.cells.map(c => `<tr><td>№${c.number}</td><td>${c.status === "rented" ? esc(c.item_name || "—") : `<select onchange="setCell(${c.id},{item_id:this.value||null})"><option value="">— пусто —</option>${its.map(i => `<option value="${i.id}" ${i.id === c.item_id ? "selected" : ""}>${esc(i.name)}</option>`).join("")}</select>`}</td>
      <td>${c.status === "rented" ? `<span class="tag gray">в аренде</span>` : `<select onchange="setCell(${c.id},{status:this.value})"><option value="available" ${c.status === "available" ? "selected" : ""}>доступна</option><option value="maintenance" ${c.status === "maintenance" ? "selected" : ""}>обслуживание</option></select>`}</td></tr>`).join("")}</table></div>`;
    }
    ab.innerHTML = html;
  } else {
    const us = await api("/admin/users");
    ab.innerHTML = `<div class="tbl"><table><tr><th>#</th><th>Имя</th><th>Email</th><th>Телефон</th><th>Роль</th><th>Аренд</th><th>Регистрация</th></tr>${us.map(u => `<tr><td>${u.id}</td><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.phone || "—")}</td><td>${u.role}</td><td>${u.rentals}</td><td>${fmtDT(u.created_at.replace(" ", "T") + "Z")}</td></tr>`).join("")}</table></div>`;
  }
}
function itemForm(i = {}) {
  openModal(`<h2 style="margin-top:0">${i.id ? "Изменить" : "Новый"} предмет</h2>
  <label>Название</label><input id="f_name" value="${esc(i.name || "")}"><label>Категория</label><input id="f_cat" value="${esc(i.category || "")}">
  <label>Эмодзи</label><input id="f_em" value="${esc(i.emoji || "🧰")}"><label>Описание</label><textarea id="f_desc" rows="2">${esc(i.description || "")}</textarea>
  <label>Состояние</label><input id="f_cond" value="${esc(i.condition || "")}"><label>Комплект (через запятую)</label><input id="f_acc" value="${esc(i.accessories || "")}">
  <div class="row"><div style="flex:1"><label>₸/час</label><input id="f_ph" type="number" value="${i.price_hour ?? ""}"></div><div style="flex:1"><label>₸/сутки</label><input id="f_pd" type="number" value="${i.price_day ?? ""}"></div><div style="flex:1"><label>Залог</label><input id="f_dep" type="number" value="${i.deposit ?? ""}"></div></div>
  <div class="err" id="ferr"></div><div class="row"><button class="btn" id="fok">Сохранить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`);
  $("#fok").onclick = async () => {
    const body = { name: $("#f_name").value, category: $("#f_cat").value, emoji: $("#f_em").value, description: $("#f_desc").value, condition: $("#f_cond").value, accessories: $("#f_acc").value, price_hour: $("#f_ph").value, price_day: $("#f_pd").value, deposit: $("#f_dep").value };
    try { await api(i.id ? `/admin/items/${i.id}` : "/admin/items", { method: i.id ? "PUT" : "POST", body }); closeModal(); toast("Сохранено"); admin(); }
    catch (e) { $("#ferr").textContent = e.message; }
  };
}
async function delItem(id) {
  if (!confirm("Удалить предмет?")) return;
  try { await api("/admin/items/" + id, { method: "DELETE" }); toast("Удалено"); admin(); } catch (e) { toast(e.message, true); }
}
function lockerForm() {
  openModal(`<h2 style="margin-top:0">Новый постомат</h2><label>Название</label><input id="l_name"><label>Город</label><input id="l_city"><label>Адрес</label><input id="l_addr">
  <div class="row"><div style="flex:1"><label>Широта</label><input id="l_lat"></div><div style="flex:1"><label>Долгота</label><input id="l_lng"></div><div style="flex:1"><label>Ячеек</label><input id="l_cells" type="number" value="8"></div></div>
  <div class="err" id="lerr"></div><div class="row"><button class="btn" id="lok">Создать</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`);
  $("#lok").onclick = async () => {
    try { await api("/admin/lockers", { method: "POST", body: { name: $("#l_name").value, city: $("#l_city").value, address: $("#l_addr").value, lat: $("#l_lat").value, lng: $("#l_lng").value, cells: $("#l_cells").value } }); closeModal(); toast("Постомат создан"); admin(); }
    catch (e) { $("#lerr").textContent = e.message; }
  };
}
async function setCell(id, body) {
  try { await api("/admin/cells/" + id, { method: "PUT", body }); toast("Обновлено"); } catch (e) { toast(e.message, true); admin(); }
}

Object.assign(window, { startRent, showQR, extendRental, returnRental, showReceipt, closeModal, logout, itemForm, delItem, lockerForm, setCell, route, admin });

(async () => { await loadUser(); route(); })();
