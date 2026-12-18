package kz.toolbox.config;

import org.springframework.boot.cache.autoconfigure.RedisCacheManagerBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheWriter;
import org.springframework.data.redis.connection.RedisConnectionFactory;

@Configuration
public class CacheConfig {

    public static final String CATALOG = "catalog";

    @Bean
    RedisCacheManagerBuilderCustomizer evictAfterCommit(RedisConnectionFactory connections) {
        return builder -> builder
                .cacheWriter(RedisCacheWriter.create(connections, writer -> writer.immediateWrites()))
                .transactionAware();
    }
}
