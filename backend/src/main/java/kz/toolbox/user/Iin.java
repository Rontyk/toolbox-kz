package kz.toolbox.user;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.Optional;

public final class Iin {

    private static final int[] FIRST = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11};
    private static final int[] SECOND = {3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2};

    private Iin() {
    }

    public static Optional<LocalDate> birthDate(String iin) {
        if (!iin.matches("[0-9]{12}") || checkDigit(iin) != digit(iin, 11)) {
            return Optional.empty();
        }
        int century = digit(iin, 6);
        if (century < 1 || century > 6) {
            return Optional.empty();
        }
        try {
            return Optional.of(LocalDate.of(1800 + (century - 1) / 2 * 100 + Integer.parseInt(iin.substring(0, 2)),
                    Integer.parseInt(iin.substring(2, 4)), Integer.parseInt(iin.substring(4, 6))));
        } catch (DateTimeException e) {
            return Optional.empty();
        }
    }

    private static int checkDigit(String iin) {
        int check = sum(iin, FIRST);
        return check == 10 ? sum(iin, SECOND) : check;
    }

    private static int sum(String iin, int[] weights) {
        int sum = 0;
        for (int i = 0; i < weights.length; i++) {
            sum += digit(iin, i) * weights[i];
        }
        return sum % 11;
    }

    private static int digit(String iin, int index) {
        return iin.charAt(index) - '0';
    }
}
