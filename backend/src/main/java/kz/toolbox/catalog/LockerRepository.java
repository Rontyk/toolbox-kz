package kz.toolbox.catalog;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface LockerRepository extends JpaRepository<Locker, Long> {

    @Query("""
            select new kz.toolbox.catalog.CatalogDto$LockerView(
                l.id, l.name, l.city, l.address, l.lat, l.lng,
                (select count(c) from Cell c where c.locker = l and c.item is not null
                    and c.status = kz.toolbox.catalog.Cell.Status.AVAILABLE),
                (select count(c) from Cell c where c.locker = l))
            from Locker l where l.active = true order by l.city, l.name
            """)
    List<CatalogDto.LockerView> overview();
}
