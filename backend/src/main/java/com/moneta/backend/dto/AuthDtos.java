package com.moneta.backend.dto;

import com.moneta.backend.model.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {}

    public record RegisterRequest(
        @NotBlank(message = "Full name is required.")
        @Size(max = 100, message = "Full name must be at most 100 characters.")
        String fullName,

        @NotBlank(message = "Email is required.")
        @Email(message = "Invalid email format.")
        String email,

        @NotBlank(message = "Password is required.")
        @Size(min = 6, max = 128, message = "Password must be at least 6 characters.")
        String password
    ) {}

    public record LoginRequest(
        @NotBlank(message = "Email is required.")
        @Email(message = "Invalid email format.")
        String email,

        @NotBlank(message = "Password is required.")
        String password
    ) {}

    public record UserProfileResponse(
        Long id,
        String fullName,
        String email,
        String themeMode,
        String accentColor,
        Long lastUsedAccountId
    ) {
        public static UserProfileResponse from(User user) {
            return new UserProfileResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getThemeMode(),
                user.getAccentColor(),
                user.getLastUsedAccountId()
            );
        }
    }

    public record UpdateUserRequest(
        @Size(max = 100, message = "Full name must be at most 100 characters.")
        String fullName,
        String themeMode,
        String accentColor,
        Long lastUsedAccountId
    ) {}

    public record AuthResponse(
        String token,
        UserProfileResponse user
    ) {}
}

