package com.moneta.backend.repository;

import com.moneta.backend.model.Transaction;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    @Query("""
        SELECT t FROM Transaction t
        JOIN FETCH t.account
        LEFT JOIN FETCH t.toAccount
        WHERE t.user.id = :userId
        ORDER BY t.date DESC, t.id DESC
    """)
    List<Transaction> findAllByUserIdWithAccounts(@Param("userId") Long userId);

    @Query("""
        SELECT t FROM Transaction t
        JOIN FETCH t.account
        LEFT JOIN FETCH t.toAccount
        WHERE t.user.id = :userId
          AND (t.account.id = :accountId OR t.toAccount.id = :accountId)
        ORDER BY t.date DESC, t.id DESC
    """)
    List<Transaction> findByUserIdAndAccountIdWithAccounts(
        @Param("userId") Long userId,
        @Param("accountId") Long accountId
    );

    Optional<Transaction> findByIdAndUserId(Long id, Long userId);

    Optional<Transaction> findByUserIdAndClientTxnId(Long userId, String clientTxnId);

    @Modifying
    @Query("DELETE FROM Transaction t WHERE t.user.id = :userId AND (t.account.id = :accountId OR t.toAccount.id = :accountId)")
    void deleteByUserIdAndAccountId(@Param("userId") Long userId, @Param("accountId") Long accountId);
}

