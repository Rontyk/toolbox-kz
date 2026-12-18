package kz.toolbox.catalog;

import java.util.List;
import kz.toolbox.catalog.CatalogDto.ItemDetails;
import kz.toolbox.catalog.CatalogDto.ItemView;
import kz.toolbox.catalog.CatalogDto.LockerDetails;
import kz.toolbox.catalog.CatalogDto.LockerView;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CatalogController {

    private final CatalogService catalog;

    @GetMapping("/items")
    List<ItemView> items(@RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "") String category) {
        return catalog.items(q.trim(), category);
    }

    @GetMapping("/items/{id}")
    ItemDetails item(@PathVariable Long id) {
        return catalog.item(id);
    }

    @GetMapping("/categories")
    List<String> categories() {
        return catalog.categories();
    }

    @GetMapping("/lockers")
    List<LockerView> lockers() {
        return catalog.lockers();
    }

    @GetMapping("/lockers/{id}")
    LockerDetails locker(@PathVariable Long id) {
        return catalog.locker(id);
    }
}
