import { useState, type FormEvent, type ReactNode } from "react";
import { useToast } from "../components/Toast";
import { ICON_NAMES, ToolIcon } from "../components/ToolIcon";
import { Modal, Status, Sum } from "../components/ui";
import { useUser } from "../components/UserContext";
import { api, errorText, useApi } from "../lib/api";
import { dateTime, money } from "../lib/format";
import type { AdminRental, AdminUser, Cell, Item, Locker, LockerDetails, Stats } from "../types";

const TABS: [string, () => ReactNode][] = [
  ["Обзор", () => <StatsTab />],
  ["Аренды", () => <RentalsTab />],
  ["Предметы", () => <ItemsTab />],
  ["Постоматы", () => <LockersTab />],
  ["Пользователи", () => <UsersTab />],
];

export function AdminPage() {
  const { user, loading } = useUser();
  const [tab, setTab] = useState(0);
  if (loading) return <Status />;
  if (user?.role !== "ADMIN") return <h1>Доступ запрещён</h1>;
  return (
    <>
      <h1>Админ-панель</h1>
      <div className="chips" style={{ margin: "22px 0 26px" }}>
        {TABS.map(([title], i) => (
          <button key={title} className={`chip ${i === tab ? "on" : ""}`} onClick={() => setTab(i)}>
            {title}
          </button>
        ))}
      </div>
      {TABS[tab][1]()}
    </>
  );
}

function Table({ head, rows }: { head: string[]; rows: { key: string | number; cells: ReactNode[] }[] }) {
  return (
    <div className="tbl">
      <table>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.key}>
              {r.cells.map((c, i) => (
                <td key={i}>{c}</td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={head.length} className="muted">
                Пока пусто
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function StatsTab() {
  const { data, error } = useApi<Stats>("/admin/stats");
  if (!data) return <Status error={error} />;
  const { totals: t, byItem, byLocker } = data;
  const rows = (list: Stats["byItem"]) =>
    list.map((r, i) => ({ key: i, cells: [r.name, r.rentals, money(r.revenue)] }));
  return (
    <>
      <div className="stats">
        {[
          ["Выручка", money(t.revenue)],
          ["Активные аренды", t.active],
          ["Всего аренд", t.total],
          ["Пользователи", t.users],
          ["Загрузка ячеек", `${t.utilization}%`],
          ["Нам должны", money(t.debt)],
        ].map(([name, value]) => (
          <div key={name} className="stat">
            {name}
            <b>{value}</b>
          </div>
        ))}
      </div>
      <div className="block">
        <h2>Топ предметов</h2>
        <Table head={["Предмет", "Аренд", "Выручка"]} rows={rows(byItem)} />
      </div>
      <div className="block">
        <h2>По постоматам</h2>
        <Table head={["Постомат", "Аренд", "Выручка"]} rows={rows(byLocker)} />
      </div>
    </>
  );
}

function RentalsTab() {
  const { data, error } = useApi<AdminRental[]>("/admin/rentals");
  if (!data) return <Status error={error} />;
  return (
    <Table
      head={["#", "Клиент", "Предмет", "Постомат", "Срок", "Статус", "Сумма"]}
      rows={data.map(({ rental: r, userName, userEmail }) => ({
        key: r.id,
        cells: [
          r.id,
          <>
            {userName}
            <br />
            <span className="muted small">{userEmail}</span>
          </>,
          r.itemName,
          `${r.lockerName} №${r.cellNumber}`,
          `${dateTime(r.startAt)} → ${dateTime((r.pickedUpAt && r.returnedAt) || r.dueAt)}`,
          r.debt > 0 ? (
            <span className="state bad">должен {money(r.debt)}</span>
          ) : r.refunded ? (
            <span className="state off">отменена</span>
          ) : r.status === "RETURNED" ? (
            <span className="state off">возвращена</span>
          ) : r.overdue ? (
            <span className="state bad">просрочена</span>
          ) : r.booked ? (
            <span className="state">бронь</span>
          ) : r.pickupExpired ? (
            <span className="state off">не забрали</span>
          ) : (
            <span className="state">активна</span>
          ),
          <span className="num-cell">{money(r.totalCharged ?? r.basePrice)}</span>,
        ],
      }))}
    />
  );
}

function ItemsTab() {
  const toast = useToast();
  const { data, error, reload } = useApi<Item[]>("/items");
  const [editing, setEditing] = useState<Partial<Item> | null>(null);
  if (!data) return <Status error={error} />;

  const remove = async (item: Item) => {
    if (!confirm(`Удалить «${item.name}»?`)) return;
    try {
      await api(`/admin/items/${item.id}`, { method: "DELETE" });
      toast("Удалено");
      reload();
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  return (
    <>
      <p style={{ marginBottom: 16 }}>
        <button className="btn small" onClick={() => setEditing({ icon: "toolbox" })}>
          + Добавить предмет
        </button>
      </p>
      <Table
        head={["", "Название", "Категория", "₸/час", "₸/сутки", "Стоимость", ""]}
        rows={data.map(i => ({
          key: i.id,
          cells: [
            <ToolIcon name={i.icon} />,
            i.name,
            i.category,
            i.priceHour,
            i.priceDay,
            i.itemValue,
            <div className="row">
              <button className="btn quiet small" onClick={() => setEditing(i)}>
                Изменить
              </button>
              <button className="btn quiet small" onClick={() => remove(i)}>
                Удалить
              </button>
            </div>,
          ],
        }))}
      />
      {editing && (
        <FormModal
          title={editing.id ? "Изменить предмет" : "Новый предмет"}
          fields={[
            { name: "name", label: "Название", value: editing.name },
            { name: "category", label: "Категория", value: editing.category },
            { name: "icon", label: "Картинка", value: editing.icon, options: ICON_NAMES },
            { name: "description", label: "Описание", value: editing.description, optional: true },
            { name: "condition", label: "Состояние", value: editing.condition, optional: true },
            { name: "accessories", label: "Комплект (через запятую)", value: editing.accessories, optional: true },
            { name: "priceHour", label: "₸/час", value: editing.priceHour, number: true },
            { name: "priceDay", label: "₸/сутки", value: editing.priceDay, number: true },
            { name: "itemValue", label: "Стоимость предмета, ₸", value: editing.itemValue, number: true },
          ]}
          onSubmit={body =>
            api(editing.id ? `/admin/items/${editing.id}` : "/admin/items", { method: editing.id ? "PUT" : "POST", body })
          }
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            toast("Сохранено");
            reload();
          }}
        />
      )}
    </>
  );
}

function LockersTab() {
  const toast = useToast();
  const lockers = useApi<Locker[]>("/lockers");
  const items = useApi<Item[]>("/items");
  const [creating, setCreating] = useState(false);
  if (!lockers.data || !items.data) return <Status error={lockers.error ?? items.error} />;
  return (
    <>
      <p style={{ marginBottom: 16 }}>
        <button className="btn small" onClick={() => setCreating(true)}>
          + Добавить постомат
        </button>
      </p>
      {lockers.data.map(l => (
        <LockerCells key={l.id} id={l.id} items={items.data!} />
      ))}
      {creating && (
        <FormModal
          title="Новый постомат"
          fields={[
            { name: "name", label: "Название" },
            { name: "city", label: "Город" },
            { name: "address", label: "Адрес" },
            { name: "lat", label: "Широта", number: true, optional: true },
            { name: "lng", label: "Долгота", number: true, optional: true },
            { name: "cells", label: "Ячеек", number: true, value: 8 },
          ]}
          onSubmit={body => api("/admin/lockers", { method: "POST", body })}
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            toast("Постомат создан");
            lockers.reload();
          }}
        />
      )}
    </>
  );
}

function LockerCells({ id, items }: { id: number; items: Item[] }) {
  const toast = useToast();
  const { data, error, reload } = useApi<LockerDetails>(`/lockers/${id}`);
  if (!data) return <Status error={error} />;

  const save = async (cell: Cell, change: { itemId?: number | null; status?: string }) => {
    try {
      const body = { itemId: cell.item?.id ?? null, status: cell.status, ...change };
      await api(`/admin/cells/${cell.id}`, { method: "PUT", body });
      toast("Обновлено");
    } catch (e) {
      toast(errorText(e), true);
    }
    reload();
  };

  return (
    <div className="block">
      <h2>
        {data.name}, {data.city}
      </h2>
      <Table
        head={["Ячейка", "Предмет", "Статус"]}
        rows={data.cells.map(c => ({
          key: c.id,
          cells:
            c.status === "RENTED"
              ? [`№${c.number}`, c.item?.name, <span className="state off">в аренде</span>]
              : [
                  `№${c.number}`,
                  <select
                    aria-label={`Предмет в ячейке ${c.number}`}
                    value={c.item?.id ?? ""}
                    onChange={e => save(c, { itemId: e.target.value ? Number(e.target.value) : null })}
                  >
                    <option value="">пусто</option>
                    {items.map(i => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>,
                  <select
                    aria-label={`Статус ячейки ${c.number}`}
                    value={c.status}
                    onChange={e => save(c, { status: e.target.value })}
                  >
                    <option value="AVAILABLE">доступна</option>
                    <option value="MAINTENANCE">обслуживание</option>
                  </select>,
                ],
        }))}
      />
    </div>
  );
}

function UsersTab() {
  const { data, error } = useApi<AdminUser[]>("/admin/users");
  const [opened, setOpened] = useState<AdminUser | null>(null);
  if (!data) return <Status error={error} />;
  return (
    <>
      <Table
        head={["Имя", "Email", "Телефон", "Роль", "Аренд", "Долг", "Первый вход", "Документы"]}
        rows={data.map(u => ({
          key: u.id,
          cells: [
            u.name,
            u.email,
            u.phone,
            u.role === "ADMIN" ? "админ" : "клиент",
            u.rentals,
            u.debt > 0 ? <span className="state bad">{money(u.debt)}</span> : "нет",
            dateTime(u.createdAt),
            u.iinLast4 ? (
              <button className="btn quiet small" onClick={() => setOpened(u)}>
                •••• {u.iinLast4}
              </button>
            ) : (
              "нет"
            ),
          ],
        }))}
      />
      {opened && <DocumentsModal user={opened} onClose={() => setOpened(null)} />}
    </>
  );
}

function DocumentsModal({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { data, error } = useApi<{ fullName: string; iin: string; number: string }>(`/admin/users/${user.id}/documents`);
  return (
    <Modal title="Документы клиента" onClose={onClose}>
      {data ? (
        <Sum
          rows={[
            ["ФИО", data.fullName],
            ["ИИН", data.iin],
            ["Удостоверение", data.number],
            ["Телефон", user.phone ?? "не указан"],
          ]}
        />
      ) : (
        <Status error={error} />
      )}
    </Modal>
  );
}

interface Field {
  name: string;
  label: string;
  value?: string | number;
  number?: boolean;
  optional?: boolean;
  options?: readonly (readonly [string, string])[];
}

function FormModal(props: {
  title: string;
  fields: Field[];
  onSubmit: (body: Record<string, unknown>) => Promise<unknown>;
  onClose: () => void;
  onDone: () => void;
}) {
  const [error, setError] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(
      props.fields.map(f => {
        const value = String(form.get(f.name) ?? "");
        return [f.name, f.number ? (value === "" ? null : Number(value)) : value];
      }),
    );
    try {
      await props.onSubmit(body);
      props.onDone();
    } catch (err) {
      setError(errorText(err));
    }
  };
  return (
    <Modal title={props.title} onClose={props.onClose}>
      <form onSubmit={submit}>
        {props.fields.map(f => (
          <label key={f.name} className="field">
            <span>{f.label}</span>
            {f.options ? (
              <select name={f.name} defaultValue={f.value}>
                {f.options.map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            ) : (
              <input
                name={f.name}
                type={f.number ? "number" : "text"}
                step={f.optional ? "any" : undefined}
                required={!f.optional}
                defaultValue={f.value ?? ""}
              />
            )}
          </label>
        ))}
        <div className="err">{error}</div>
        <div className="row">
          <button className="btn">Сохранить</button>
          <button type="button" className="btn quiet" onClick={props.onClose}>
            Отмена
          </button>
        </div>
      </form>
    </Modal>
  );
}
