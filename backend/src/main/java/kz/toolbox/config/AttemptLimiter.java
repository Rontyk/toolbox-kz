package kz.toolbox.config;

import java.time.Duration;
import kz.toolbox.error.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class AttemptLimiter {

    private final StringRedisTemplate redis;

    public void check(String key, int limit, String message) {
        String count = redis.opsForValue().get(key);
        if (count != null && Integer.parseInt(count) >= limit) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, message);
        }
    }

    public void hit(String key, Duration window) {
        Long count = redis.opsForValue().increment(key);
        if (count != null && count == 1) {
            redis.expire(key, window);
        }
    }
}
