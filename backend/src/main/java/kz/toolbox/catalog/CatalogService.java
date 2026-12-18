package kz.toolbox.catalog;

import static kz.toolbox.config.CacheConfig.CATALOG;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import kz.toolbox.catalog.CatalogDto.Busy;
import kz.toolbox.catalog.CatalogDto.CellView;
import kz.toolbox.catalog.CatalogDto.ItemDetails;
import kz.toolbox.catalog.CatalogDto.ItemView;
import kz.toolbox.catalog.CatalogDto.Location;
import kz.toolbox.catalog.CatalogDto.LockerDetails;
import kz.toolbox.catalog.CatalogDto.LockerView;
import kz.toolbox.error.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CatalogService {

    private final ItemRepository items;
    private final LockerRepository lockers;
    private final CellRepository cells;

    @Cacheable(cacheNames = CATALOG, key = "'items'", condition = "#q.isEmpty() && #category.isEmpty()")
    public List<ItemView> items(String q, String category) {
        Map<Long, Long> available = available();
        return items.search(q, category).stream()
                .map(i -> ItemView.of(i, available.getOrDefault(i.getId(), 0L)))
                .toList();
    }

    @Cacheable(cacheNames = CATALOG, key = "'item:' + #id")
    public ItemDetails item(Long id) {
        Item item = items.findById(id).orElseThrow(() -> ApiException.notFound("Товар не найден"));
        Map<Long, List<Busy>> busy = cells.busy(id).stream().collect(Collectors.groupingBy(Busy::cellId));
        List<Location> locations = cells.locations(id).stream()
                .map(l -> l.withBusy(busy.getOrDefault(l.cellId(), List.of())))
                .toList();
        long available = locations.stream().filter(l -> l.status() == Cell.Status.AVAILABLE).count();
        return new ItemDetails(ItemView.of(item, available), locations);
    }

    @Cacheable(cacheNames = CATALOG, key = "'categories'")
    public List<String> categories() {
        return items.categories();
    }

    @Cacheable(cacheNames = CATALOG, key = "'lockers'")
    public List<LockerView> lockers() {
        return lockers.overview();
    }

    @Cacheable(cacheNames = CATALOG, key = "'locker:' + #id")
    public LockerDetails locker(Long id) {
        Locker locker = lockers.findById(id).orElseThrow(() -> ApiException.notFound("Постомат не найден"));
        Map<Long, Long> available = available();
        List<CellView> views = cells.findByLockerIdOrderByNumber(id).stream()
                .map(c -> new CellView(c.getId(), c.getNumber(), c.getStatus(), c.getItem() == null ? null
                        : ItemView.of(c.getItem(), available.getOrDefault(c.getItem().getId(), 0L))))
                .toList();
        return new LockerDetails(locker.getId(), locker.getName(), locker.getCity(), locker.getAddress(), views);
    }

    private Map<Long, Long> available() {
        return cells.availableByItem().stream()
                .collect(Collectors.toMap(CellRepository.Available::itemId, CellRepository.Available::count));
    }
}
