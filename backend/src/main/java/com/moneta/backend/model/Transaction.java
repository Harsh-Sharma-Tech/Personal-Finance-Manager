package com.moneta.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
    name = "transactions",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_transactions_user_client_txn", columnNames = {"user_id", "client_txn_id"})
    }
)
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private WalletAccount account;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "to_account_id")
    private WalletAccount toAccount;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 120)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TransactionType type;

    @Column(nullable = false, length = 60)
    private String category;

    @Column(nullable = false)
    private LocalDate date;

    @Column(name = "client_txn_id", length = 80)
    private String clientTxnId;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public Transaction() {}

    public Transaction(
        User user,
        WalletAccount account,
        WalletAccount toAccount,
        BigDecimal amount,
        String description,
        TransactionType type,
        String category,
        LocalDate date,
        String clientTxnId
    ) {
        this.user = user;
        this.account = account;
        this.toAccount = toAccount;
        this.amount = amount;
        this.description = description.trim();
        this.type = type;
        this.category = category.trim();
        this.date = date;
        this.clientTxnId = (clientTxnId != null && !clientTxnId.isBlank()) ? clientTxnId.trim() : null;
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public WalletAccount getAccount() {
        return account;
    }

    public WalletAccount getToAccount() {
        return toAccount;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public String getDescription() {
        return description;
    }

    public TransactionType getType() {
        return type;
    }

    public String getCategory() {
        return category;
    }

    public LocalDate getDate() {
        return date;
    }

    public String getClientTxnId() {
        return clientTxnId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

