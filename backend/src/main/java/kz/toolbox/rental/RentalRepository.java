package kz.toolbox.rental;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface RentalRepository extends JpaRepository<Rental, Long> {

    @EntityGraph(attributePaths = {"item", "locker", "cell"})
    List<Rental> findByUserIdOrderByIdDesc(UUID userId);

    @EntityGraph(attributePaths = {"item", "locker", "cell", "user"})
    List<Rental> findAllByOrderByIdDesc(Limit limit);

    long countByUserIdAndStatus(UUID userId, Rental.Status status);

    @Query("""
            select count(r) > 0 from Rental r
            where r.user.id = :userId and r.status = kz.toolbox.rental.Rental.Status.RETURNED
              and r.pickedUpAt is not null and r.extraFee = 0
            """)
    boolean hasOnTimeReturn(UUID userId);

    @Query("""
            select count(r) > 0 from Rental r
            where r.user.id = :userId and r.status = kz.toolbox.rental.Rental.Status.ACTIVE
              and r.pickedUpAt is not null and r.dueAt < :now
            """)
    boolean hasOverdue(UUID userId, Instant now);

    @Query("""
            select r from Rental r
            where r.cell.id = :cellId and r.status = kz.toolbox.rental.Rental.Status.ACTIVE
            order by r.startAt
            """)
    List<Rental> activeByCell(Long cellId);

    @Query("""
            select count(r) > 0 from Rental r
            where r.cell.id = :cellId and r.status = kz.toolbox.rental.Rental.Status.ACTIVE
              and (r.pickedUpAt is not null or r.dueAt > :now)
            """)
    boolean isCellNeeded(Long cellId, Instant now);

    @Query("""
            select count(r) > 0 from Rental r
            where r.cell.id = :cellId and r.id <> :id and r.status = kz.toolbox.rental.Rental.Status.ACTIVE
              and r.pickedUpAt is not null
            """)
    boolean isTakenByOther(Long cellId, Long id);

    @Modifying
    @Query(nativeQuery = true, value = "UPDATE rentals SET debt = 0, debt_paid_at = :now WHERE user_id = :userId AND debt > 0")
    int payDebt(UUID userId, Instant now);

    boolean existsByItemId(Long itemId);

    boolean existsByLockerIdAndPickupCodeAndStatus(Long lockerId, String pickupCode, Rental.Status status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Rental r where r.id = :id")
    Optional<Rental> lockById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select r from Rental r
            where r.locker.id = :lockerId and r.pickupCode = :code
              and r.status = kz.toolbox.rental.Rental.Status.ACTIVE
            """)
    Optional<Rental> lockActiveByCode(Long lockerId, String code);
}
