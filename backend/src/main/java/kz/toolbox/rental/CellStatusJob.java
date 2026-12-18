package kz.toolbox.rental;

import static kz.toolbox.config.CacheConfig.CATALOG;

import java.time.Instant;
import java.util.concurrent.TimeUnit;
import kz.toolbox.catalog.CellRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.CacheManager;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class CellStatusJob {

    private final CellRepository cells;
    private final CacheManager caches;

    @Scheduled(fixedDelay = 30, timeUnit = TimeUnit.SECONDS)
    public void run() {
        if (cells.syncStatus(null, Instant.now()) > 0) {
            caches.getCache(CATALOG).clear();
        }
    }
}
