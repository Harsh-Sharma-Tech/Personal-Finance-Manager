package com.moneta.backend.repository;

import com.moneta.backend.model.WalletAccount;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WalletAccountRepository extends JpaRepository<WalletAccount, Long> {
    List<WalletAccount> findByUserIdOrderByIdAsc(Long userId);
    Optional<WalletAccount> findByIdAndUserId(Long id, Long userId);
    long countByUserId(Long userId);
}

