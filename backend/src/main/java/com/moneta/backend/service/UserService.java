package com.moneta.backend.service;

import com.moneta.backend.dto.AuthDtos.UpdateUserRequest;
import com.moneta.backend.dto.AuthDtos.UserProfileResponse;
import com.moneta.backend.model.User;
import com.moneta.backend.repository.UserRepository;
import com.moneta.backend.repository.WalletAccountRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final WalletAccountRepository walletAccountRepository;

    public UserService(UserRepository userRepository, WalletAccountRepository walletAccountRepository) {
        this.userRepository = userRepository;
        this.walletAccountRepository = walletAccountRepository;
    }

    public User getCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getName())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        return userRepository.findByEmailIgnoreCase(auth.getName())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile() {
        return UserProfileResponse.from(getCurrentUser());
    }

    @Transactional
    public UserProfileResponse updateProfile(UpdateUserRequest request) {
        User user = getCurrentUser();
        if (request.fullName() != null && !request.fullName().isBlank()) {
            user.setFullName(request.fullName());
        }
        if (request.themeMode() != null && !request.themeMode().isBlank()) {
            String mode = request.themeMode().trim().toUpperCase();
            if (!mode.equals("DARK") && !mode.equals("LIGHT")) {
                throw new IllegalArgumentException("themeMode must be DARK or LIGHT.");
            }
            user.setThemeMode(mode);
        }
        if (request.accentColor() != null && !request.accentColor().isBlank()) {
            user.setAccentColor(request.accentColor().trim().toLowerCase());
        }
        if (request.lastUsedAccountId() != null) {
            walletAccountRepository.findByIdAndUserId(request.lastUsedAccountId(), user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Wallet account not found."));
            user.setLastUsedAccountId(request.lastUsedAccountId());
        }
        return UserProfileResponse.from(userRepository.save(user));
    }
}

