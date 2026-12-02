package com.moneta.backend.config;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import javax.sql.DataSource;
import org.springframework.boot.jdbc.DataSourceBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DatabaseConfig {

    @Bean
    public DataSource dataSource() {
        String databaseUrl = System.getenv("DATABASE_URL");
        if (databaseUrl == null || databaseUrl.isBlank()) {
            String fallbackUrl = System.getenv("SPRING_DATASOURCE_URL");
            if (fallbackUrl == null || fallbackUrl.isBlank()) {
                fallbackUrl = "jdbc:postgresql://localhost:5432/moneta";
            }
            String fallbackUser = System.getenv("SPRING_DATASOURCE_USERNAME");
            if (fallbackUser == null || fallbackUser.isBlank()) {
                fallbackUser = "postgres";
            }
            String fallbackPass = System.getenv("SPRING_DATASOURCE_PASSWORD");
            if (fallbackPass == null) {
                fallbackPass = "postgres";
            }
            return DataSourceBuilder.create()
                .driverClassName("org.postgresql.Driver")
                .url(fallbackUrl)
                .username(fallbackUser)
                .password(fallbackPass)
                .build();
        }

        if (databaseUrl.startsWith("jdbc:")) {
            return DataSourceBuilder.create()
                .driverClassName("org.postgresql.Driver")
                .url(databaseUrl)
                .build();
        }

        String normalized = databaseUrl.startsWith("postgres://")
            ? "postgresql://" + databaseUrl.substring("postgres://".length())
            : databaseUrl;

        URI uri = URI.create(normalized);
        String userInfo = uri.getRawUserInfo();
        String username = "";
        String password = "";
        if (userInfo != null && !userInfo.isBlank()) {
            int colonIdx = userInfo.indexOf(':');
            if (colonIdx >= 0) {
                username = URLDecoder.decode(userInfo.substring(0, colonIdx), StandardCharsets.UTF_8);
                password = URLDecoder.decode(userInfo.substring(colonIdx + 1), StandardCharsets.UTF_8);
            } else {
                username = URLDecoder.decode(userInfo, StandardCharsets.UTF_8);
            }
        }

        StringBuilder jdbcUrl = new StringBuilder("jdbc:postgresql://")
            .append(uri.getHost());
        if (uri.getPort() != -1) {
            jdbcUrl.append(":").append(uri.getPort());
        }
        jdbcUrl.append(uri.getPath() != null ? uri.getPath() : "");
        if (uri.getRawQuery() != null && !uri.getRawQuery().isBlank()) {
            jdbcUrl.append("?").append(uri.getRawQuery());
        }

        return DataSourceBuilder.create()
            .driverClassName("org.postgresql.Driver")
            .url(jdbcUrl.toString())
            .username(username)
            .password(password)
            .build();
    }
}

