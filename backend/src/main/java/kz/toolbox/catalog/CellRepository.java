package kz.toolbox.catalog;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface CellRepository extends JpaRepository<Cell, Long> {

    record Available(Long itemId, long count) {
    }

    @Query("""
            select new kz.toolbox.catalog.CellRepository$Available(c.item.id, count(c)) from Cell c
            where c.status = kz.toolbox.catalog.Cell.Status.AVAILABLE and c.item is not null
            group by c.item.id
            """)
    List<Available> availableByItem();

    @EntityGraph(attributePaths = "item")
    List<Cell> findByLockerIdOrderByNumber(Long lockerId);

    @Query("""
            select new kz.toolbox.catalog.CatalogDto$Location(c.id, c.number, c.status, l.id, l.name, l.city, l.address)
            from Cell c join c.locker l
            where c.item.id = :itemId and l.active = true
            order by l.city, l.name, c.number
            """)
    List<CatalogDto.Location> locations(Long itemId);

    @Query("""
            select new kz.toolbox.catalog.CatalogDto$Busy(r.cell.id, r.startAt, r.dueAt) from Rental r
            where r.cell.item.id = :itemId and r.status = kz.toolbox.rental.Rental.Status.ACTIVE
            order by r.startAt
            """)
    List<CatalogDto.Busy> busy(Long itemId);

    @Transactional
    @Modifying(flushAutomatically = true)
    @Query(nativeQuery = true, value = """
            UPDATE cells c
            SET status = CASE c.status WHEN 'RENTED' THEN 'AVAILABLE' ELSE 'RENTED' END
            WHERE c.status <> 'MAINTENANCE' AND c.id = COALESCE(CAST(:cellId AS BIGINT), c.id)
              AND (c.status = 'RENTED') <> EXISTS (
                SELECT 1 FROM rentals r
                WHERE r.cell_id = c.id AND r.status = 'ACTIVE' AND r.start_at <= :now
                  AND (r.picked_up_at IS NOT NULL OR r.due_at > :now))
            """)
    int syncStatus(Long cellId, Instant now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Cell c where c.id = :id")
    Optional<Cell> lockById(Long id);
}
