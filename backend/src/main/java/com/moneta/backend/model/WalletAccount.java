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
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "wallet_accounts")
public class WalletAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 80)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AccountType type = AccountType.WALLET;

    @Column(nullable = false, length = 20)
    private String color = "#79d98e";

    @Column(nullable = false, length = 20)
    private String icon = "◈";

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal initialBalance = BigDecimal.ZERO;

    @Column(precision = 19, scale = 2)
    private BigDecimal lowBalanceThreshold;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public WalletAccount() {}

    public WalletAccount(User user, String name, AccountType type, String color, String icon, BigDecimal initialBalance, BigDecimal lowBalanceThreshold) {
        this.user = user;
        this.name = name.trim();
        this.type = type != null ? type : AccountType.WALLET;
        this.color = (color != null && !color.isBlank()) ? color.trim() : "#79d98e";
        this.icon = (icon != null && !icon.isBlank()) ? icon.trim() : "◈";
        this.initialBalance = initialBalance != null ? initialBalance : BigDecimal.ZERO;
        this.lowBalanceThreshold = lowBalanceThreshold;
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

    public void setUser(User user) {
        this.user = user;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name.trim();
    }

    public AccountType getType() {
        return type;
    }

    public void setType(AccountType type) {
        this.type = type;
    }

    public String getColor() {
        return color;
    }

    public void setColor(String color) {
        this.color = color;
    }

    public String getIcon() {
        return icon;
    }

    public void setIcon(String icon) {
        this.icon = icon;
    }

    public BigDecimal getInitialBalance() {
        return initialBalance;
    }

    public void setInitialBalance(BigDecimal initialBalance) {
        this.initialBalance = initialBalance != null ? initialBalance : BigDecimal.ZERO;
    }

    public BigDecimal getLowBalanceThreshold() {
        return lowBalanceThreshold;
    }

    public void setLowBalanceThreshold(BigDecimal lowBalanceThreshold) {
        this.lowBalanceThreshold = lowBalanceThreshold;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

