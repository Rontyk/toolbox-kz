package kz.toolbox.admin;

import jakarta.validation.Valid;
import java.util.List;
import kz.toolbox.admin.AdminRequests.CellRequest;
import kz.toolbox.admin.AdminRequests.ItemRequest;
import kz.toolbox.admin.AdminRequests.LockerRequest;
import kz.toolbox.catalog.Item;
import kz.toolbox.catalog.Locker;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService admin;
    private final AdminReports reports;

    @GetMapping("/stats")
    AdminReports.Stats stats() {
        return reports.stats();
    }

    @GetMapping("/users")
    List<AdminReports.UserRow> users() {
        return reports.users();
    }

    @GetMapping("/rentals")
    List<AdminService.AdminRental> rentals() {
        return admin.rentals();
    }

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    Item createItem(@Valid @RequestBody ItemRequest request) {
        return admin.createItem(request);
    }

    @PutMapping("/items/{id}")
    Item updateItem(@PathVariable Long id, @Valid @RequestBody ItemRequest request) {
        return admin.updateItem(id, request);
    }

    @DeleteMapping("/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteItem(@PathVariable Long id) {
        admin.deleteItem(id);
    }

    @PostMapping("/lockers")
    @ResponseStatus(HttpStatus.CREATED)
    Locker createLocker(@Valid @RequestBody LockerRequest request) {
        return admin.createLocker(request);
    }

    @PutMapping("/cells/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void updateCell(@PathVariable Long id, @Valid @RequestBody CellRequest request) {
        admin.updateCell(id, request);
    }
}
