package com.moneta.backend.dto;

import com.moneta.backend.model.AccountType;
import com.moneta.backend.model.WalletAccount;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public final class AccountDtos {

    private AccountDtos() {}

    public record AccountRequest(
        @NotBlank(message = "Wallet name is required.")
        @Size(max = 80, message = "Wallet name must be at most 80 characters.")
        String name,
        AccountType type,
        String color,
        String icon,
        BigDecimal initialBalance,
        BigDecimal lowBalanceThreshold
    ) {}

    public record AccountResponse(
        Long id,
        String name,
        AccountType type,
        String color,
        String icon,
        BigDecimal initialBalance,
        BigDecimal currentBalance,
        BigDecimal lowBalanceThreshold
    ) {
        public static AccountResponse from(WalletAccount account, BigDecimal currentBalance) {
            return new AccountResponse(
                account.getId(),
                account.getName(),
                account.getType(),
                account.getColor(),
                account.getIcon(),
                account.getInitialBalance(),
                currentBalance,
                account.getLowBalanceThreshold()
            );
        }
    }
}

