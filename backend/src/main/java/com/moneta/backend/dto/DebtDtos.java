package com.moneta.backend.dto;

import com.moneta.backend.model.DebtType;
import com.moneta.backend.model.FriendDebt;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class DebtDtos {

    private DebtDtos() {}

    public record CreateDebtRequest(
        @NotBlank(message = "Friend name is required.")
        @Size(max = 100, message = "Friend name must be at most 100 characters.")
        String personName,

        @NotNull(message = "Debt type (LENT or BORROWED) is required.")
        DebtType type,

        @NotNull(message = "Amount is required.")
        @DecimalMin(value = "0.01", message = "Amount must be greater than 0.")
        BigDecimal amount,

        Long accountId,

        @Size(max = 255, message = "Note must be at most 255 characters.")
        String note,

        LocalDate dueDate
    ) {}

    public record SettleDebtRequest(
        Long accountId,

        @DecimalMin(value = "0.01", message = "Partial amount must be greater than 0.")
        BigDecimal partialAmount
    ) {}

    public record DebtResponse(
        Long id,
        String personName,
        DebtType type,
        BigDecimal amount,
        Long accountId,
        String accountName,
        String note,
        LocalDate dueDate,
        boolean settled,
        LocalDate settledDate,
        Instant createdAt
    ) {
        public static DebtResponse from(FriendDebt debt) {
            return new DebtResponse(
                debt.getId(),
                debt.getPersonName(),
                debt.getType(),
                debt.getAmount(),
                debt.getAccount() != null ? debt.getAccount().getId() : null,
                debt.getAccount() != null ? debt.getAccount().getName() : null,
                debt.getNote(),
                debt.getDueDate(),
                debt.isSettled(),
                debt.getSettledDate(),
                debt.getCreatedAt()
            );
        }
    }

    public record DebtListResponse(
        List<DebtResponse> debts,
        BigDecimal totalToReceive,
        BigDecimal totalToPay,
        BigDecimal netBalance
    ) {}
}
