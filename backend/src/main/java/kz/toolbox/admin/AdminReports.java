package kz.toolbox.admin;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class AdminReports {

    private final JdbcClient jdbc;

    public record Totals(long revenue, long active, long total, long users, long utilization, long debt) {
    }

    public record Row(String name, long rentals, long revenue) {
    }

    public record Stats(Totals totals, List<Row> byItem, List<Row> byLocker) {
    }

    public record UserRow(UUID id, String name, String email, String phone, String role, long rentals, Instant createdAt,
                          String iinLast4, long debt) {
    }

    public Stats stats() {
        Totals totals = jdbc.sql("""
                SELECT
                  (SELECT COALESCE(SUM(total_charged - debt), 0) FROM rentals WHERE status = 'RETURNED') AS revenue,
                  (SELECT COUNT(*) FROM rentals WHERE status = 'ACTIVE') AS active,
                  (SELECT COUNT(*) FROM rentals) AS total,
                  (SELECT COUNT(*) FROM users WHERE role = 'USER') AS users,
                  (SELECT COALESCE(ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'RENTED') / NULLIF(COUNT(item_id), 0)), 0)
                   FROM cells) AS utilization,
                  (SELECT COALESCE(SUM(debt), 0) FROM rentals) AS debt
                """).query(Totals.class).single();
        List<Row> byItem = jdbc.sql("""
                SELECT i.name, COUNT(r.id) AS rentals, COALESCE(SUM(r.total_charged - r.debt), 0) AS revenue
                FROM items i LEFT JOIN rentals r ON r.item_id = i.id
                GROUP BY i.id ORDER BY rentals DESC, i.name LIMIT 10
                """).query(Row.class).list();
        List<Row> byLocker = jdbc.sql("""
                SELECT l.name, COUNT(r.id) AS rentals, COALESCE(SUM(r.total_charged - r.debt), 0) AS revenue
                FROM lockers l LEFT JOIN rentals r ON r.locker_id = l.id
                GROUP BY l.id ORDER BY rentals DESC, l.name
                """).query(Row.class).list();
        return new Stats(totals, byItem, byLocker);
    }

    public List<UserRow> users() {
        return jdbc.sql("""
                SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at, d.iin_last4,
                  (SELECT COUNT(*) FROM rentals r WHERE r.user_id = u.id) AS rentals,
                  (SELECT COALESCE(SUM(r.debt), 0) FROM rentals r WHERE r.user_id = u.id) AS debt
                FROM users u LEFT JOIN documents d ON d.user_id = u.id ORDER BY u.created_at DESC
                """)
                .query((rs, n) -> new UserRow(rs.getObject("id", UUID.class), rs.getString("name"), rs.getString("email"),
                        rs.getString("phone"), rs.getString("role"), rs.getLong("rentals"),
                        rs.getTimestamp("created_at").toInstant(), rs.getString("iin_last4"),
                        rs.getLong("debt")))
                .list();
    }
}
