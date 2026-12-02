package com.moneta.backend.service;

import com.moneta.backend.dto.AuthDtos.AuthResponse;
import com.moneta.backend.dto.AuthDtos.LoginRequest;
import com.moneta.backend.dto.AuthDtos.RegisterRequest;
import com.moneta.backend.dto.AuthDtos.UserProfileResponse;
import com.moneta.backend.model.AccountType;
import com.moneta.backend.model.User;
import com.moneta.backend.model.WalletAccount;
import com.moneta.backend.repository.UserRepository;
import com.moneta.backend.repository.WalletAccountRepository;
import com.moneta.backend.security.JwtService;
import java.math.BigDecimal;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final WalletAccountRepository walletAccountRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    public AuthService(
        UserRepository userRepository,
        WalletAccountRepository walletAccountRepository,
        PasswordEncoder passwordEncoder,
        AuthenticationManager authenticationManager,
        JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.walletAccountRepository = walletAccountRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }

        User user = new User(
            request.fullName(),
            email,
            passwordEncoder.encode(request.password())
        );
        user = userRepository.save(user);

        WalletAccount mainWallet = new WalletAccount(
            user,
            "Main Wallet",
            AccountType.WALLET,
            "#79d98e",
            "◈",
            BigDecimal.ZERO,
            null
        );
        mainWallet = walletAccountRepository.save(mainWallet);

        user.setLastUsedAccountId(mainWallet.getId());
        user = userRepository.save(user);

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, UserProfileResponse.from(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase();
        authenticationManager.authenticate(
            new UsernamePasswordAuthenticationToken(email, request.password())
        );

        User user = userRepository.findByEmailIgnoreCase(email)
            .orElseThrow(() -> new IllegalArgumentException("Invalid email or password."));

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, UserProfileResponse.from(user));
    }
}

