package kz.toolbox.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import kz.toolbox.catalog.Cell;
import kz.toolbox.catalog.Item;

public final class AdminRequests {

    private AdminRequests() {
    }

    public record ItemRequest(
            @NotBlank(message = "Укажите название") String name,
            @NotBlank(message = "Укажите категорию") String category,
            String description, String icon,
            @NotNull(message = "Укажите цену за час") @PositiveOrZero(message = "Цена не может быть меньше 0") Integer priceHour,
            @NotNull(message = "Укажите цену за сутки") @PositiveOrZero(message = "Цена не может быть меньше 0") Integer priceDay,
            @NotNull(message = "Укажите стоимость предмета") @PositiveOrZero(message = "Стоимость не может быть меньше 0") Integer itemValue,
            String condition, String accessories) {

        void apply(Item item) {
            item.setName(name.trim());
            item.setCategory(category.trim());
            item.setDescription(text(description));
            item.setIcon(text(icon).isEmpty() ? "toolbox" : text(icon));
            item.setPriceHour(priceHour);
            item.setPriceDay(priceDay);
            item.setItemValue(itemValue);
            item.setCondition(text(condition));
            item.setAccessories(text(accessories));
        }

        private static String text(String value) {
            return value == null ? "" : value.trim();
        }
    }

    public record LockerRequest(
            @NotBlank(message = "Укажите название") String name,
            @NotBlank(message = "Укажите город") String city,
            @NotBlank(message = "Укажите адрес") String address,
            Double lat, Double lng,
            @NotNull(message = "Укажите число ячеек")
            @Min(value = 1, message = "От 1 до 24 ячеек")
            @Max(value = 24, message = "От 1 до 24 ячеек") Integer cells) {
    }

    public record CellRequest(Long itemId, @NotNull(message = "Укажите статус") Cell.Status status) {
    }
}
