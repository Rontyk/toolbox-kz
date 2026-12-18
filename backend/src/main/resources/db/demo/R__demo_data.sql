SELECT setseed(0.447), '${flyway:timestamp}';

DELETE FROM rentals WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com');
DELETE FROM documents WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com');
DELETE FROM users WHERE email LIKE '%@example.com';

INSERT INTO lockers (name, city, address, lat, lng)
SELECT v.* FROM (VALUES
  ('ToolBox Каскелен', 'Каскелен', 'ул. Абылай хана, 1 (кампус SDU)', 43.2080, 76.6690),
  ('ToolBox Ордабасы', 'Шымкент', 'пр. Республики, 15 (ТРЦ, вход со двора)', 42.3180, 69.5960)
) AS v (name, city, address, lat, lng)
WHERE NOT EXISTS (SELECT 1 FROM lockers l WHERE l.name = v.name);

INSERT INTO items (name, category, description, icon, price_hour, price_day, item_value, condition, accessories)
SELECT v.* FROM (VALUES
  ('Перфоратор Makita HR2470', 'Инструмент', 'Для бетона и кирпича, 780 Вт, три режима работы.', 'hammer-drill', 1400, 5500, 85000, 'Хорошее, патрон смазан', 'кейс, 4 бура, ограничитель глубины'),
  ('Дрель ударная Bosch 750 Вт', 'Инструмент', 'Сверлит дерево, металл и бетон. Питание от сети.', 'drill', 600, 2500, 38000, 'Хорошее, кабель целый', 'кейс, набор свёрл 15 шт., ключ для патрона'),
  ('Болгарка Makita 230 мм', 'Инструмент', 'Большая болгарка 2200 Вт для плитки, камня и металла.', 'grinder', 1300, 5000, 62000, 'Хорошее, кожух без трещин', '2 диска 230 мм, ключ, защитные очки'),
  ('Xbox Series S + 2 геймпада', 'Развлечения', 'Компактная консоль на вечер с друзьями.', 'gamepad', 1800, 6500, 170000, 'Отличное, стики без дрейфа', '2 геймпада, HDMI-кабель, кабель питания'),
  ('Проектор Epson Full HD', 'Электроника', 'Яркость 3000 лм, видно даже при включённом свете.', 'projector', 2200, 8500, 260000, 'Отличное, лампа новая', 'пульт, HDMI-кабель, чехол, переходник USB-C'),
  ('Палатка 2-местная', 'Туризм', 'Лёгкая, 2,4 кг. Помещается в рюкзак.', 'tent', 800, 3500, 42000, 'Отличное, молнии работают', 'чехол, дуги 2 шт., колышки 8 шт.'),
  ('Экшн-камера DJI Osmo Action 4', 'Электроника', 'Снимает под водой до 18 метров, видео 4K.', 'camera', 1900, 7500, 165000, 'Отличное, экран без царапин', 'карта памяти 64 ГБ, 2 аккумулятора, крепление на шлем'),
  ('Пылесос строительный 30 л', 'Бытовое', 'Собирает пыль после ремонта и воду.', 'vacuum', 1000, 4000, 78000, 'Хорошее, фильтр новый', 'шланг 3 м, 3 насадки, 2 мешка'),
  ('Отпариватель для одежды Philips', 'Бытовое', 'Вертикальный, готов к работе через минуту.', 'steamer', 600, 2200, 45000, 'Отличное, без накипи', 'вешалка, щётка, перчатка')
) AS v (name, category, description, icon, price_hour, price_day, item_value, condition, accessories)
WHERE NOT EXISTS (SELECT 1 FROM items i WHERE i.name = v.name);

INSERT INTO cells (locker_id, number)
SELECT l.id, n FROM lockers l CROSS JOIN generate_series(1, 8) AS n
WHERE l.name IN ('ToolBox Каскелен', 'ToolBox Ордабасы')
ON CONFLICT (locker_id, number) DO NOTHING;

WITH placement (locker, number, item) AS (VALUES
  ('ToolBox Алатау', 7, 'Проектор Epson Full HD'),
  ('ToolBox Алатау', 8, 'Палатка 2-местная'),
  ('ToolBox Достык', 7, 'Перфоратор Makita HR2470'),
  ('ToolBox Достык', 8, 'Отпариватель для одежды Philips'),
  ('ToolBox Есиль', 7, 'Xbox Series S + 2 геймпада'),
  ('ToolBox Нура', 7, 'Пылесос строительный 30 л'),
  ('ToolBox Нура', 8, 'Экшн-камера DJI Osmo Action 4'),
  ('ToolBox Каскелен', 1, 'PlayStation 5 + 2 геймпада'),
  ('ToolBox Каскелен', 2, 'Проектор Xiaomi 1080p'),
  ('ToolBox Каскелен', 3, 'Xbox Series S + 2 геймпада'),
  ('ToolBox Каскелен', 4, 'Отпариватель для одежды Philips'),
  ('ToolBox Каскелен', 5, 'Дрель ударная Bosch 750 Вт'),
  ('ToolBox Каскелен', 6, 'Палатка 2-местная'),
  ('ToolBox Каскелен', 7, 'Экшн-камера DJI Osmo Action 4'),
  ('ToolBox Ордабасы', 1, 'Болгарка Makita 230 мм'),
  ('ToolBox Ордабасы', 2, 'Дрель ударная Bosch 750 Вт'),
  ('ToolBox Ордабасы', 3, 'Перфоратор Makita HR2470'),
  ('ToolBox Ордабасы', 4, 'Палатка 4-местная'),
  ('ToolBox Ордабасы', 5, 'Пылесос строительный 30 л'),
  ('ToolBox Ордабасы', 6, 'Виброплита')
)
UPDATE cells c SET item_id = i.id
FROM placement p JOIN lockers l ON l.name = p.locker JOIN items i ON i.name = p.item
WHERE c.locker_id = l.id AND c.number = p.number AND c.item_id IS NULL;

UPDATE cells c SET status = 'MAINTENANCE'
FROM lockers l
WHERE l.id = c.locker_id AND c.status = 'AVAILABLE'
  AND (l.name, c.number) IN (('ToolBox Есиль', 8), ('ToolBox Ордабасы', 6));

CREATE TEMP TABLE people ON COMMIT DROP AS
SELECT row_number() OVER () AS n, gen_random_uuid() AS id, v.name, v.login || '@example.com' AS email
FROM (VALUES
  ('Айгерим Сапарова', 'aigerim.s'), ('Данияр Жумабеков', 'daniyar.zh'), ('Мария Ковалёва', 'maria.k'),
  ('Ерлан Тулегенов', 'erlan.t'), ('Камила Нурланова', 'kamila.n'), ('Артём Власов', 'artem.v'),
  ('Асель Бекова', 'asel.b'), ('Тимур Ахметов', 'timur.a'), ('Дина Оразбаева', 'dina.o'),
  ('Нурлан Кенжебаев', 'nurlan.k'), ('Ольга Демченко', 'olga.d'), ('Санжар Муратов', 'sanzhar.m'),
  ('Жанна Искакова', 'zhanna.i'), ('Руслан Гафуров', 'ruslan.g'), ('Мадина Есенова', 'madina.e'),
  ('Алексей Пак', 'alexey.p'), ('Бекзат Омаров', 'bekzat.o'), ('Сауле Темирова', 'saule.t'),
  ('Игорь Литвинов', 'igor.l'), ('Айдана Касымова', 'aidana.k'), ('Арман Сулейменов', 'arman.s'),
  ('Виктория Ким', 'victoria.k'), ('Диас Абдрахманов', 'dias.a'), ('Назерке Алиева', 'nazerke.a'),
  ('Максим Орлов', 'maxim.o'), ('Гульнара Исаева', 'gulnara.i'), ('Олжас Рахимов', 'olzhas.r'),
  ('Юлия Соколова', 'yulia.s')
) AS v (name, login);

INSERT INTO users (id, name, email, phone, role, created_at)
SELECT id, name, email, '+7700' || lpad(n::text, 7, '0'), 'USER', now() - random() * interval '20 days' FROM people;

CREATE TEMP TABLE draft (
  user_id UUID, cell_id BIGINT, unit TEXT, quantity INTEGER, start_at TIMESTAMPTZ, due_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ, returned_at TIMESTAMPTZ, protected BOOLEAN, refunded BOOLEAN, owes BOOLEAN
) ON COMMIT DROP;

DO $$
DECLARE
  c RECORD;
  t TIMESTAMPTZ;
  due TIMESTAMPTZ;
  back TIMESTAMPTZ;
  who UUID;
  u TEXT;
  q INTEGER;
  chance DOUBLE PRECISION;
BEGIN
  FOR c IN SELECT id FROM cells WHERE item_id IS NOT NULL ORDER BY id LOOP
    t := now() - interval '75 days' + random() * interval '7 days';
    LOOP
      t := (date_trunc('day', t AT TIME ZONE 'Asia/Almaty') + make_interval(hours => 9 + floor(random() * 11)::int,
            mins => floor(random() * 60)::int)) AT TIME ZONE 'Asia/Almaty';
      IF random() < 0.6 THEN
        u := 'HOUR';
        q := 2 + floor(random() * 6)::int;
        due := t + make_interval(hours => q);
      ELSE
        u := 'DAY';
        q := 1 + floor(random() * 3)::int;
        due := t + make_interval(days => q);
      END IF;
      EXIT WHEN due > now() - interval '3 days';
      chance := random();
      IF chance < 0.07 THEN
        back := t - interval '3 hours';
      ELSIF chance < 0.17 THEN
        back := due + random() * interval '5 hours';
      ELSE
        back := due - random() * (due - t) * 0.4;
      END IF;
      who := NULL;
      SELECT p.id INTO who FROM people p
      WHERE p.n <= 24 AND NOT EXISTS (
        SELECT 1 FROM draft d WHERE d.user_id = p.id AND d.start_at < greatest(due, back) AND greatest(d.due_at, d.returned_at) > t)
      ORDER BY random() * p.n LIMIT 1;
      IF who IS NOT NULL THEN
        INSERT INTO draft VALUES (who, c.id, u, q, t, due,
          CASE WHEN chance >= 0.07 THEN t + (due - t) * 0.05 END, back, random() < 0.3, chance < 0.07, FALSE);
      END IF;
      t := greatest(due, back) + interval '1 day' + random() * interval '8 days';
    END LOOP;
  END LOOP;
END $$;

INSERT INTO draft
SELECT p.id, c.id, v.unit, v.quantity, now() + v.start_in,
  now() + v.start_in + CASE v.unit WHEN 'HOUR' THEN make_interval(hours => v.quantity) ELSE make_interval(days => v.quantity) END,
  CASE WHEN v.picked THEN now() + v.start_in + interval '25 minutes' END,
  now() + v.back_in, v.protected, FALSE, v.owes
FROM (VALUES
  (25, 'ToolBox Алатау', 1, 'HOUR', 5, interval '-30 hours', TRUE, interval '-22 hours', FALSE, TRUE),
  (26, 'ToolBox Достык', 2, 'DAY', 1, interval '-50 hours', TRUE, interval '-21 hours', TRUE, TRUE),
  (27, 'ToolBox Есиль', 3, 'HOUR', 3, interval '-27 hours', TRUE, interval '-23 hours', FALSE, TRUE),
  (1, 'ToolBox Алатау', 7, 'DAY', 2, interval '-20 hours', TRUE, NULL, TRUE, FALSE),
  (2, 'ToolBox Алатау', 4, 'DAY', 3, interval '-26 hours', TRUE, NULL, FALSE, FALSE),
  (4, 'ToolBox Достык', 1, 'DAY', 2, interval '-9 hours', TRUE, NULL, FALSE, FALSE),
  (5, 'ToolBox Есиль', 7, 'DAY', 1, interval '-4 hours', TRUE, NULL, TRUE, FALSE),
  (7, 'ToolBox Нура', 2, 'DAY', 4, interval '-40 hours', TRUE, NULL, FALSE, FALSE),
  (9, 'ToolBox Каскелен', 1, 'DAY', 2, interval '-18 hours', TRUE, NULL, TRUE, FALSE),
  (12, 'ToolBox Ордабасы', 3, 'DAY', 3, interval '-12 hours', TRUE, NULL, FALSE, FALSE),
  (28, 'ToolBox Нура', 7, 'HOUR', 6, interval '-10 hours', TRUE, NULL, FALSE, FALSE),
  (14, 'ToolBox Достык', 5, 'DAY', 1, interval '-40 minutes', FALSE, NULL, FALSE, FALSE),
  (16, 'ToolBox Каскелен', 2, 'DAY', 2, interval '-2 hours', FALSE, NULL, TRUE, FALSE)
) AS v (person, locker, number, unit, quantity, start_in, picked, back_in, protected, owes)
JOIN people p ON p.n = v.person JOIN lockers l ON l.name = v.locker JOIN cells c ON c.locker_id = l.id AND c.number = v.number;

INSERT INTO draft
SELECT p.id, c.id, v.unit, v.quantity, s.at,
  s.at + CASE v.unit WHEN 'HOUR' THEN make_interval(hours => v.quantity) ELSE make_interval(days => v.quantity) END,
  NULL, NULL, v.protected, FALSE, FALSE
FROM (VALUES
  (3, 'ToolBox Алатау', 2, 'HOUR', 4, 1, 10, FALSE),
  (6, 'ToolBox Алатау', 8, 'DAY', 2, 2, 9, TRUE),
  (8, 'ToolBox Достык', 4, 'DAY', 1, 1, 18, FALSE),
  (10, 'ToolBox Есиль', 1, 'HOUR', 6, 3, 11, FALSE),
  (11, 'ToolBox Нура', 8, 'DAY', 3, 5, 12, TRUE),
  (13, 'ToolBox Каскелен', 3, 'DAY', 1, 2, 17, FALSE),
  (15, 'ToolBox Ордабасы', 1, 'HOUR', 5, 4, 10, FALSE),
  (17, 'ToolBox Алатау', 1, 'DAY', 1, 6, 9, TRUE)
) AS v (person, locker, number, unit, quantity, days, hour, protected)
CROSS JOIN LATERAL (
  SELECT (date_trunc('day', now() AT TIME ZONE 'Asia/Almaty') + make_interval(days => v.days, hours => v.hour)) AT TIME ZONE 'Asia/Almaty' AS at
) s
JOIN people p ON p.n = v.person JOIN lockers l ON l.name = v.locker JOIN cells c ON c.locker_id = l.id AND c.number = v.number;

INSERT INTO users (id, name, email, phone, role, created_at)
VALUES ('6f1f5a52-9c0e-4a5e-8a51-3f0c2d7b1a01', 'Демо Пользователь', 'demo@toolbox.kz', '+77011111111', 'USER', now() - interval '12 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO draft
SELECT u.id, c.id, v.unit, v.quantity, now() + v.start_in, now() + v.due_in, now() + v.start_in + interval '20 minutes',
  now() + v.back_in, v.protected, FALSE, FALSE
FROM (VALUES
  ('ToolBox Алатау', 3, 'DAY', 1, interval '-70 hours', interval '-46 hours', interval '-49 hours', TRUE),
  ('ToolBox Алатау', 6, 'HOUR', 4, interval '-44 hours', interval '-40 hours', interval '-38 hours 30 minutes', FALSE),
  ('ToolBox Алатау', 5, 'HOUR', 5, interval '-20 hours', interval '-15 hours', interval '-16 hours', FALSE)
) AS v (locker, number, unit, quantity, start_in, due_in, back_in, protected)
JOIN users u ON u.id = '6f1f5a52-9c0e-4a5e-8a51-3f0c2d7b1a01'
JOIN lockers l ON l.name = v.locker JOIN cells c ON c.locker_id = l.id AND c.number = v.number
WHERE NOT EXISTS (SELECT 1 FROM rentals r WHERE r.user_id = u.id);

INSERT INTO rentals (user_id, cell_id, item_id, locker_id, unit, quantity, start_at, due_at, pickup_until, picked_up_at,
  returned_at, status, pickup_code, base_price, protection_fee, item_value, overdue_hours, extra_fee, total_charged, debt, debt_paid_at)
SELECT d.user_id, c.id, i.id, c.locker_id, d.unit, d.quantity, d.start_at, d.due_at,
  least(d.start_at + interval '24 hours', d.due_at), d.picked_up_at, d.returned_at,
  CASE WHEN d.returned_at IS NULL THEN 'ACTIVE' ELSE 'RETURNED' END,
  lpad((100000 + row_number() OVER (ORDER BY d.start_at) * 7919 % 900000)::text, 6, '0'),
  m.base, m.protection, i.item_value, o.late, f.fee,
  CASE WHEN d.refunded THEN 0 WHEN d.returned_at IS NOT NULL THEN m.base + m.protection + f.fee END,
  CASE WHEN d.owes THEN f.fee ELSE 0 END,
  CASE WHEN f.fee > 0 AND NOT d.owes THEN d.returned_at + interval '20 minutes' END
FROM draft d
JOIN cells c ON c.id = d.cell_id
JOIN items i ON i.id = c.item_id
CROSS JOIN LATERAL (SELECT d.quantity * CASE d.unit WHEN 'HOUR' THEN i.price_hour ELSE i.price_day END AS base) b
CROSS JOIN LATERAL (
  SELECT b.base, CASE WHEN d.protected THEN greatest(200, ceil(b.base / 10.0)::int) ELSE 0 END AS protection
) m
CROSS JOIN LATERAL (
  SELECT CASE WHEN d.returned_at > d.due_at THEN ceil(extract(epoch FROM d.returned_at - d.due_at) / 3600)::bigint ELSE 0 END AS late
) o
CROSS JOIN LATERAL (
  SELECT least(round(o.late / 24 * i.price_day * 1.5 + least(o.late % 24 * i.price_hour * 1.5, i.price_day * 1.5)), i.item_value)::int AS fee
) f
WHERE d.returned_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM rentals r WHERE r.cell_id = d.cell_id AND r.status = 'ACTIVE')
ORDER BY d.start_at
ON CONFLICT DO NOTHING;

UPDATE users u SET created_at = least(u.created_at, f.first_start - interval '25 hours')
FROM (SELECT user_id, min(least(start_at, returned_at)) AS first_start FROM rentals GROUP BY user_id) f
WHERE f.user_id = u.id AND u.email LIKE '%@example.com';

UPDATE cells c SET status = CASE WHEN EXISTS (
  SELECT 1 FROM rentals r WHERE r.cell_id = c.id AND r.status = 'ACTIVE' AND r.start_at <= now() AND (r.picked_up_at IS NOT NULL OR r.due_at > now())
) THEN 'RENTED' ELSE 'AVAILABLE' END
WHERE c.status <> 'MAINTENANCE';
