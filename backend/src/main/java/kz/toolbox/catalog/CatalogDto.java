package kz.toolbox.catalog;

import java.io.Serializable;
import java.time.Instant;
import java.util.List;

public final class CatalogDto {

    private CatalogDto() {
    }

    public record ItemView(Long id, String name, String category, String description, String icon,
                           int priceHour, int priceDay, int itemValue, String condition, String accessories,
                           long availableCount) implements Serializable {

        static ItemView of(Item i, long availableCount) {
            return new ItemView(i.getId(), i.getName(), i.getCategory(), i.getDescription(), i.getIcon(),
                    i.getPriceHour(), i.getPriceDay(), i.getItemValue(), i.getCondition(), i.getAccessories(),
                    availableCount);
        }
    }

    public record Location(Long cellId, int number, Cell.Status status, Long lockerId, String lockerName,
                           String city, String address, List<Busy> busy) implements Serializable {

        public Location(Long cellId, int number, Cell.Status status, Long lockerId, String lockerName,
                        String city, String address) {
            this(cellId, number, status, lockerId, lockerName, city, address, List.of());
        }

        Location withBusy(List<Busy> intervals) {
            return new Location(cellId, number, status, lockerId, lockerName, city, address, intervals);
        }
    }

    public record Busy(Long cellId, Instant from, Instant to) implements Serializable {
    }

    public record ItemDetails(ItemView item, List<Location> locations) implements Serializable {
    }

    public record LockerView(Long id, String name, String city, String address, Double lat, Double lng,
                             long availableItems, long totalCells) implements Serializable {
    }

    public record CellView(Long id, int number, Cell.Status status, ItemView item) implements Serializable {
    }

    public record LockerDetails(Long id, String name, String city, String address,
                                List<CellView> cells) implements Serializable {
    }
}
