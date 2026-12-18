package kz.toolbox;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.blankOrNullString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import kz.toolbox.rental.CellStatusJob;
import kz.toolbox.user.KeycloakUsers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ToolboxApiTest {

    private static final int PRICE_HOUR = 1500;
    private static final int ITEM_VALUE = 90000;
    private static final String IIN = "000101500001";
    private static final String CHILD_IIN = "150101500001";
    private static final String WRONG_IIN = "000101500002";

    @Autowired
    MockMvc mvc;
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    StringRedisTemplate redis;
    @Autowired
    CellStatusJob cellStatuses;
    @MockitoBean
    JavaMailSender mail;
    @MockitoBean
    KeycloakUsers keycloak;

    RequestPostProcessor user;
    RequestPostProcessor admin;

    @BeforeEach
    void reset() {
        jdbc.update("DELETE FROM rentals");
        jdbc.update("UPDATE cells SET status = 'AVAILABLE'");
        redis.execute((org.springframework.data.redis.core.RedisCallback<Object>) c -> {
            c.serverCommands().flushAll();
            return null;
        });
        user = login("user");
        admin = login("admin");
    }

    @Test
    void catalogIsPublic() throws Exception {
        mvc.perform(get("/api/lockers")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(4)));
        mvc.perform(get("/api/items")).andExpect(jsonPath("$", hasSize(10)))
                .andExpect(jsonPath("$[*].condition", everyItem(not(blankOrNullString()))))
                .andExpect(jsonPath("$[*].accessories", everyItem(not(blankOrNullString()))));
        mvc.perform(get("/api/items").param("q", "перфоратор")).andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(get("/api/items").param("category", "Туризм")).andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(get("/api/items/999")).andExpect(status().isNotFound());
    }

    @Test
    void rentingNeedsLogin() throws Exception {
        mvc.perform(json(post("/api/rentals"), "{\"cellId\":1,\"unit\":\"HOUR\",\"quantity\":1}"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.error").value("Требуется вход"));
    }

    @Test
    void userIsSavedFromToken() throws Exception {
        mvc.perform(get("/api/me").with(user)).andExpect(jsonPath("$.role").value("USER"))
                .andExpect(jsonPath("$.name").value("Имя user"));
        mvc.perform(get("/api/me").with(admin)).andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void rentChecksInputAndAvailability() throws Exception {
        rent(user, 1, "HOUR", 25).andExpect(status().isBadRequest());
        rent(user, 1, "WEEK", 1).andExpect(status().isBadRequest());
        rent(user, 8, "HOUR", 1).andExpect(status().isNotFound());
        rent(user, 1, "HOUR", 2).andExpect(status().isCreated())
                .andExpect(jsonPath("$.basePrice").value(2 * PRICE_HOUR))
                .andExpect(jsonPath("$.protectionFee").value(0))
                .andExpect(jsonPath("$.stage").value("PAID"));
        rent(login("other"), 1, "HOUR", 1).andExpect(status().isConflict());
    }

    @Test
    void cacheFollowsRentals() throws Exception {
        mvc.perform(get("/api/lockers/1")).andExpect(jsonPath("$.cells[0].status").value("AVAILABLE"));
        mvc.perform(get("/api/lockers/1")).andExpect(jsonPath("$.cells[0].item.name").value("Перфоратор Bosch GBH 2-26"));
        long id = id(rent(user, 1, "HOUR", 1));
        mvc.perform(get("/api/lockers/1")).andExpect(jsonPath("$.cells[0].status").value("RENTED"));
        mvc.perform(post("/api/rentals/{id}/return", id).with(user)).andExpect(status().isOk());
        mvc.perform(get("/api/lockers/1")).andExpect(jsonPath("$.cells[0].status").value("AVAILABLE"));
    }

    @Test
    void parallelRentGivesCellToOnePerson() throws Exception {
        List<Callable<Integer>> calls = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            RequestPostProcessor someone = login("user" + i);
            calls.add(() -> rent(someone, 1, "HOUR", 1).andReturn().getResponse().getStatus());
        }
        List<Integer> statuses = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(8)) {
            for (Future<Integer> f : pool.invokeAll(calls)) {
                statuses.add(f.get());
            }
        }
        assertThat(statuses).containsOnly(201, 409).containsOnlyOnce(201);
    }

    @Test
    void newcomerHasOneRentalUntilFirstOnTimeReturn() throws Exception {
        rent(user, 1, "HOUR", 1).andExpect(status().isCreated());
        rent(user, 2, "HOUR", 1).andExpect(status().isBadRequest());
        jdbc.update("DELETE FROM rentals");
        jdbc.update("UPDATE cells SET status = 'AVAILABLE'");
        earnTrust();
        rent(user, 2, "HOUR", 1).andExpect(status().isCreated());
        rent(user, 3, "HOUR", 1).andExpect(status().isCreated());
    }

    @Test
    void protectionIsTenPercentButNotLessThanMinimum() throws Exception {
        ResultActions rental = mvc.perform(json(post("/api/rentals"),
                "{\"cellId\":1,\"unit\":\"HOUR\",\"quantity\":1,\"protection\":true}").with(user));
        rental.andExpect(jsonPath("$.protectionFee").value(200));
        extend(id(rental), 2).andExpect(jsonPath("$.protectionFee").value(3 * PRICE_HOUR / 10));
        mvc.perform(post("/api/rentals/{id}/return", id(rental)).with(user))
                .andExpect(jsonPath("$.totalCharged").value(3 * PRICE_HOUR + 3 * PRICE_HOUR / 10));
    }

    @Test
    void registrationGoesToKeycloak() throws Exception {
        String body = "{\"name\":\" Айгерим \",\"email\":\"New@Test.kz\",\"phone\":\"%s\",\"password\":\"%s\"}";
        mvc.perform(json(post("/api/register"), body.formatted("123", "secret1"))).andExpect(status().isBadRequest());
        mvc.perform(json(post("/api/register"), body.formatted("+7 700 000 00 00", "123")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("Пароль от 6 символов"));
        verify(keycloak, never()).create(any());
        mvc.perform(json(post("/api/register"), body.formatted("+7 700 000 00 00", "secret1"))).andExpect(status().isCreated());
        verify(keycloak).create(new KeycloakUsers.NewUser("Айгерим", "new@test.kz", "+7 700 000 00 00", "secret1"));
    }

    @Test
    void rentingNeedsDocuments() throws Exception {
        RequestPostProcessor newcomer = loginWithoutDocuments("newcomer");
        mvc.perform(get("/api/me").with(newcomer)).andExpect(jsonPath("$.iinLast4").value((Object) null));
        rent(newcomer, 1, "HOUR", 1).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("Сначала заполните документы"));

        documents(newcomer, "123", true).andExpect(status().isBadRequest());
        documents(newcomer, WRONG_IIN, true).andExpect(status().isBadRequest());
        documents(newcomer, CHILD_IIN, true).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Аренда доступна с 18 лет"));
        documents(newcomer, IIN, false).andExpect(status().isBadRequest());
        documents(newcomer, IIN, true).andExpect(status().isCreated());
        documents(newcomer, IIN, true).andExpect(status().isConflict());
        mvc.perform(get("/api/me").with(newcomer)).andExpect(jsonPath("$.iinLast4").value(IIN.substring(8)));
        rent(newcomer, 1, "HOUR", 1).andExpect(status().isCreated());

        documents(loginWithoutDocuments("twin"), IIN, true).andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT iin_encrypted FROM documents WHERE iin_last4 = ?", String.class,
                IIN.substring(8))).doesNotContain(IIN);

        String path = "/api/admin/users/" + UUID.nameUUIDFromBytes("newcomer".getBytes()) + "/documents";
        mvc.perform(get(path).with(newcomer)).andExpect(status().isForbidden());
        mvc.perform(get(path).with(admin)).andExpect(jsonPath("$.iin").value(IIN))
                .andExpect(jsonPath("$.number").value("012345678"));
    }

    @Test
    void activeLimitHoldsInParallel() throws Exception {
        earnTrust();
        List<Callable<Integer>> calls = new ArrayList<>();
        for (int cell = 1; cell <= 6; cell++) {
            int id = cell;
            calls.add(() -> rent(user, id, "DAY", 1).andReturn().getResponse().getStatus());
        }
        List<Integer> statuses = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(6)) {
            for (Future<Integer> f : pool.invokeAll(calls)) {
                statuses.add(f.get());
            }
        }
        assertThat(statuses).filteredOn(s -> s == 201).hasSize(3);
        assertThat(statuses).filteredOn(s -> s == 400).hasSize(3);
    }

    @Test
    void terminalOpensForPickupThenForReturn() throws Exception {
        ResultActions rental = rent(user, 1, "HOUR", 2);
        String code = read(rental, "$.pickupCode");
        long id = id(rental);
        unlock(2, code).andExpect(status().isNotFound());
        unlock(1, code).andExpect(jsonPath("$.action").value("PICKUP")).andExpect(jsonPath("$.cellNumber").value(1));
        mvc.perform(get("/api/rentals/mine").with(user)).andExpect(jsonPath("$[0].stage").value("PICKED"));
        unlock(1, "TOOLBOX:" + id + ":" + code).andExpect(jsonPath("$.action").value("RETURN"));
    }

    @Test
    void terminalBlocksCodeGuessing() throws Exception {
        for (int i = 0; i < 10; i++) {
            unlock(1, "x").andExpect(status().isNotFound());
        }
        unlock(1, "x").andExpect(status().isTooManyRequests());
    }

    @Test
    void qrIsOnlyForOwner() throws Exception {
        long id = id(rent(user, 1, "HOUR", 2));
        mvc.perform(get("/api/rentals/{id}/qr", id).with(user))
                .andExpect(jsonPath("$.dataUrl", startsWith("data:image/png;base64,")))
                .andExpect(jsonPath("$.rental.lockerAddress", not(blankOrNullString())));
        mvc.perform(get("/api/rentals/{id}/qr", id).with(login("stranger"))).andExpect(status().isForbidden());
    }

    @Test
    void pickupWindowIsLimited() throws Exception {
        ResultActions hourly = rent(user, 1, "HOUR", 2);
        assertThat(this.<String>read(hourly, "$.pickupUntil")).isEqualTo(read(hourly, "$.dueAt"));
        user = login("other");
        ResultActions daily = rent(user, 2, "DAY", 3);
        assertThat(Duration.between(Instant.parse(read(daily, "$.startAt")), Instant.parse(read(daily, "$.pickupUntil"))))
                .isEqualTo(Duration.ofHours(24));
        shift("pickup_until", id(daily), Duration.ofMinutes(-1));
        unlock(1, read(daily, "$.pickupCode")).andExpect(status().isGone());
        extend(id(daily), 1).andExpect(status().isBadRequest());
    }

    @Test
    void extendAddsTimeAndPrice() throws Exception {
        long id = id(rent(user, 1, "HOUR", 2));
        extend(id, 3).andExpect(jsonPath("$.basePrice").value(5 * PRICE_HOUR));
        extend(id, 73).andExpect(status().isBadRequest());
    }

    @Test
    void lateReturnAddsFee() throws Exception {
        ResultActions rental = rent(user, 1, "HOUR", 2);
        long id = id(rental);
        unlock(1, read(rental, "$.pickupCode")).andExpect(status().isOk());
        shift("due_at", id, Duration.ofMinutes(-150));
        mvc.perform(get("/api/rentals/mine").with(user)).andExpect(jsonPath("$[0].overdue").value(true))
                .andExpect(jsonPath("$[0].overdueHours").value(3));
        extend(id, 1).andExpect(status().isBadRequest());
        int fee = 3 * PRICE_HOUR * 3 / 2;
        mvc.perform(post("/api/rentals/{id}/return", id).with(user))
                .andExpect(jsonPath("$.overdueHours").value(3))
                .andExpect(jsonPath("$.overdue").value(false))
                .andExpect(jsonPath("$.extraFee").value(fee))
                .andExpect(jsonPath("$.totalCharged").value(2 * PRICE_HOUR + fee));
        mvc.perform(post("/api/rentals/{id}/return", id).with(user)).andExpect(status().isBadRequest());

        mvc.perform(get("/api/me").with(user)).andExpect(jsonPath("$.debt").value(fee));
        mvc.perform(get("/api/admin/stats").with(admin)).andExpect(jsonPath("$.totals.debt").value(fee))
                .andExpect(jsonPath("$.totals.revenue").value(2 * PRICE_HOUR));
        rent(user, 1, "HOUR", 1).andExpect(status().isForbidden());
        mvc.perform(post("/api/rentals/debt/pay").with(user)).andExpect(status().isNoContent());
        mvc.perform(post("/api/rentals/debt/pay").with(user)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/admin/stats").with(admin)).andExpect(jsonPath("$.totals.revenue").value(2 * PRICE_HOUR + fee));
        rent(user, 1, "HOUR", 1).andExpect(status().isCreated());
    }

    @Test
    void overdueItemBlocksNewRental() throws Exception {
        earnTrust();
        ResultActions rental = rent(user, 1, "HOUR", 1);
        unlock(1, read(rental, "$.pickupCode")).andExpect(status().isOk());
        shift("due_at", id(rental), Duration.ofMinutes(-10));
        rent(user, 2, "HOUR", 1).andExpect(status().isForbidden());
    }

    @Test
    void bookingKeepsItemFreeUntilStart() throws Exception {
        Instant start = Instant.now().plus(Duration.ofDays(1)).truncatedTo(ChronoUnit.HOURS);
        ResultActions booking = book(user, 1, start, 3);
        booking.andExpect(status().isCreated()).andExpect(jsonPath("$.booked").value(true))
                .andExpect(jsonPath("$.startAt").value(start.toString()));
        mvc.perform(get("/api/items/1")).andExpect(jsonPath("$.locations[?(@.cellId == 1)].status").value("AVAILABLE"))
                .andExpect(jsonPath("$.locations[?(@.cellId == 1)].busy[0].from").value(start.toString()));
        unlock(1, read(booking, "$.pickupCode")).andExpect(status().isConflict());

        RequestPostProcessor other = login("other");
        book(other, 1, start.plus(Duration.ofHours(1)), 1).andExpect(status().isConflict());
        book(other, 1, start.plus(Duration.ofMinutes(210)), 1).andExpect(status().isConflict());
        book(other, 1, start.minus(Duration.ofDays(2)), 1).andExpect(status().isBadRequest());
        book(other, 1, start.plus(Duration.ofDays(20)), 1).andExpect(status().isBadRequest());
        rent(other, 1, "DAY", 2).andExpect(status().isConflict());
        ResultActions now = rent(other, 1, "HOUR", 2);
        now.andExpect(status().isCreated());
        mvc.perform(json(post("/api/rentals/" + id(now) + "/extend"), "{\"hours\":72}").with(other))
                .andExpect(status().isConflict());

        mvc.perform(json(put("/api/admin/cells/1"), "{\"itemId\":null,\"status\":\"AVAILABLE\"}").with(admin))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/rentals/{id}/return", id(booking)).with(user))
                .andExpect(jsonPath("$.refunded").value(true)).andExpect(jsonPath("$.totalCharged").value(0));
        mvc.perform(get("/api/lockers/1")).andExpect(jsonPath("$.cells[0].status").value("RENTED"));
    }

    @Test
    void bookedClientGetsRefundWhenItemIsNotBack() throws Exception {
        ResultActions late = rent(user, 1, "HOUR", 1);
        unlock(1, read(late, "$.pickupCode")).andExpect(status().isOk());
        RequestPostProcessor other = login("other");
        ResultActions booking = book(other, 1, Instant.now().plus(Duration.ofHours(5)), 2);
        shift("due_at", id(late), Duration.ofHours(-2));
        shift("start_at", id(booking), Duration.ofMinutes(-5));
        unlock(1, read(booking, "$.pickupCode")).andExpect(status().isConflict());
        mvc.perform(post("/api/rentals/{id}/return", id(booking)).with(other))
                .andExpect(jsonPath("$.refunded").value(true));
    }

    @Test
    void jobMarksCellWhenBookingStartsAndEnds() throws Exception {
        long id = id(book(user, 1, Instant.now().plus(Duration.ofHours(5)), 2));
        shift("start_at", id, Duration.ofMinutes(-5));
        cellStatuses.run();
        mvc.perform(get("/api/lockers/1")).andExpect(jsonPath("$.cells[0].status").value("RENTED"));
        shift("due_at", id, Duration.ofMinutes(-1));
        cellStatuses.run();
        mvc.perform(get("/api/lockers/1")).andExpect(jsonPath("$.cells[0].status").value("AVAILABLE"));
    }

    @Test
    void feeIsCappedByDayRateAndItemValue() throws Exception {
        ResultActions rental = rent(user, 1, "HOUR", 1);
        unlock(1, read(rental, "$.pickupCode")).andExpect(status().isOk());
        shift("due_at", id(rental), Duration.ofMinutes(-20 * 60 + 30));
        mvc.perform(get("/api/rentals/mine").with(user)).andExpect(jsonPath("$[0].overdueFee").value(9000));
        shift("due_at", id(rental), Duration.ofDays(-30));
        mvc.perform(post("/api/rentals/{id}/return", id(rental)).with(user))
                .andExpect(jsonPath("$.extraFee").value(ITEM_VALUE));
    }

    @Test
    void onTimeReturnHasNoFeeAndSendsMail() throws Exception {
        ResultActions rental = rent(user, 1, "HOUR", 2);
        unlock(1, read(rental, "$.pickupCode")).andExpect(status().isOk());
        mvc.perform(post("/api/rentals/{id}/return", id(rental)).with(user))
                .andExpect(jsonPath("$.stage").value("RETURNED"))
                .andExpect(jsonPath("$.extraFee").value(0))
                .andExpect(jsonPath("$.totalCharged").value(2 * PRICE_HOUR));
        verify(mail, timeout(3000).times(2)).send(any(SimpleMailMessage.class));
    }

    @Test
    void unclaimedItemHasNoFee() throws Exception {
        long id = id(rent(user, 1, "HOUR", 2));
        shift("due_at", id, Duration.ofHours(-5));
        mvc.perform(post("/api/rentals/{id}/return", id).with(user))
                .andExpect(jsonPath("$.extraFee").value(0));
    }

    @Test
    void adminIsClosedForUsers() throws Exception {
        mvc.perform(get("/api/admin/stats").with(user)).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/stats")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminManagesCatalog() throws Exception {
        long rental = id(rent(user, 1, "HOUR", 2));
        mvc.perform(json(put("/api/admin/cells/1"), "{\"itemId\":null,\"status\":\"AVAILABLE\"}").with(admin))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/admin/rentals").with(admin)).andExpect(jsonPath("$[0].userEmail").value("user@test.kz"));
        mvc.perform(post("/api/rentals/{id}/return", rental).with(user)).andExpect(status().isOk());
        mvc.perform(get("/api/admin/stats").with(admin)).andExpect(jsonPath("$.totals.revenue").value(2 * PRICE_HOUR))
                .andExpect(jsonPath("$.byItem[0].rentals").value(1));
        mvc.perform(get("/api/admin/users").with(admin)).andExpect(status().isOk());

        String drill = "{\"name\":\"Дрель\",\"category\":\"Инструмент\",\"priceHour\":500,\"priceDay\":2000,\"itemValue\":%d,\"accessories\":\"кейс\"}";
        mvc.perform(json(post("/api/admin/items"), drill.formatted(-1)).with(admin)).andExpect(status().isBadRequest());
        long item = id(mvc.perform(json(post("/api/admin/items"), drill.formatted(5000)).with(admin)).andExpect(status().isCreated()));
        mvc.perform(json(put("/api/admin/items/" + item), drill.formatted(7000)).with(admin))
                .andExpect(jsonPath("$.itemValue").value(7000)).andExpect(jsonPath("$.accessories").value("кейс"));
        mvc.perform(json(put("/api/admin/cells/8"), "{\"itemId\":%d,\"status\":\"AVAILABLE\"}".formatted(item)).with(admin))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/items/" + item)).andExpect(jsonPath("$.locations", hasSize(1)));
        mvc.perform(delete("/api/admin/items/" + item).with(admin)).andExpect(status().isNoContent());
        mvc.perform(get("/api/lockers/1")).andExpect(jsonPath("$.cells[7].item").value((Object) null));
        mvc.perform(delete("/api/admin/items/1").with(admin)).andExpect(status().isConflict());

        long locker = id(mvc.perform(json(post("/api/admin/lockers"),
                "{\"name\":\"Тест\",\"city\":\"Алматы\",\"address\":\"ул. Тест 1\",\"cells\":4}").with(admin)).andExpect(status().isCreated()));
        mvc.perform(get("/api/lockers/" + locker)).andExpect(jsonPath("$.cells", hasSize(4)));
        jdbc.update("DELETE FROM lockers WHERE id = ?", locker);
    }

    private void earnTrust() throws Exception {
        ResultActions rental = rent(user, 6, "HOUR", 1);
        unlock(1, read(rental, "$.pickupCode")).andExpect(status().isOk());
        mvc.perform(post("/api/rentals/{id}/return", id(rental)).with(user)).andExpect(status().isOk());
    }

    private RequestPostProcessor login(String name) {
        RequestPostProcessor someone = loginWithoutDocuments(name);
        UUID id = UUID.nameUUIDFromBytes(name.getBytes());
        jdbc.update("INSERT INTO users (id, name, email, role) VALUES (?, ?, ?, 'USER') ON CONFLICT DO NOTHING",
                id, name, name + "@test.kz");
        jdbc.update("INSERT INTO documents (user_id, full_name, iin_hash, iin_encrypted, iin_last4, number_encrypted) "
                + "VALUES (?, ?, ?, '', '0000', '') ON CONFLICT DO NOTHING", id, name, name);
        return someone;
    }

    private ResultActions documents(RequestPostProcessor who, String iin, boolean consent) throws Exception {
        return mvc.perform(json(post("/api/me/documents"),
                "{\"fullName\":\"Тестов Тест\",\"iin\":\"%s\",\"number\":\"012345678\",\"consent\":%b}".formatted(iin, consent))
                .with(who));
    }

    private RequestPostProcessor loginWithoutDocuments(String name) {
        String role = name.equals("admin") ? "admin" : "user";
        return jwt().jwt(t -> t.subject(UUID.nameUUIDFromBytes(name.getBytes()).toString())
                        .claim("email", name + "@test.kz").claim("name", "Имя " + name)
                        .claim("realm_access", Map.of("roles", List.of(role))))
                .authorities(new SimpleGrantedAuthority("ROLE_" + role.toUpperCase()));
    }

    private ResultActions rent(RequestPostProcessor who, long cell, String unit, int quantity) throws Exception {
        return mvc.perform(json(post("/api/rentals"),
                "{\"cellId\":%d,\"unit\":\"%s\",\"quantity\":%d}".formatted(cell, unit, quantity)).with(who));
    }

    private ResultActions book(RequestPostProcessor who, long cell, Instant start, int hours) throws Exception {
        return mvc.perform(json(post("/api/rentals"),
                "{\"cellId\":%d,\"unit\":\"HOUR\",\"quantity\":%d,\"startAt\":\"%s\"}".formatted(cell, hours, start)).with(who));
    }

    private ResultActions unlock(long locker, String code) throws Exception {
        return mvc.perform(json(post("/api/terminal/unlock"), "{\"lockerId\":%d,\"code\":\"%s\"}".formatted(locker, code)));
    }

    private ResultActions extend(long id, int hours) throws Exception {
        return mvc.perform(json(post("/api/rentals/" + id + "/extend"), "{\"hours\":%d}".formatted(hours)).with(user));
    }

    private void shift(String column, long id, Duration fromNow) {
        Timestamp time = Timestamp.from(Instant.now().plus(fromNow));
        jdbc.update("UPDATE rentals SET start_at = LEAST(start_at, ?) WHERE id = ?", time, id);
        jdbc.update("UPDATE rentals SET " + column + " = ? WHERE id = ?", time, id);
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private <T> T read(ResultActions result, String path) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), path);
    }

    private long id(ResultActions result) throws Exception {
        return this.<Number>read(result, "$.id").longValue();
    }
}
