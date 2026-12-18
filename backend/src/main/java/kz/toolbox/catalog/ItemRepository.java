package kz.toolbox.catalog;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ItemRepository extends JpaRepository<Item, Long> {

    @Query("""
            select i from Item i
            where (:category = '' or i.category = :category)
              and (lower(i.name) like lower(concat('%', :q, '%'))
                or lower(i.description) like lower(concat('%', :q, '%')))
            order by i.category, i.name
            """)
    List<Item> search(String q, String category);

    @Query("select distinct i.category from Item i order by i.category")
    List<String> categories();
}
