package com.moneta.backend.dto;

import com.moneta.backend.dto.AccountDtos.AccountResponse;
import com.moneta.backend.model.Transaction;
import com.moneta.backend.model.TransactionType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class TransactionDtos {

    private TransactionDtos() {}

    public record TransactionRequest(
        @NotNull(message = "Account ID is required.")
        Long accountId,

        Long toAccountId,

        @NotNull(message = "Amount is required.")
        @DecimalMin(value = "0.01", message = "Amount must be greater than 0.")
        BigDecimal amount,

        @NotBlank(message = "Description is required.")
        String description,

        @NotNull(message = "Transaction type is required.")
        TransactionType type,

        String category,

        @NotNull(message = "Date is required.")
        LocalDate date,

        String clientTxnId
    ) {}

    public record TransactionResponse(
        Long id,
        Long accountId,
        String accountName,
        Long toAccountId,
        String toAccountName,
        BigDecimal amount,
        String description,
        TransactionType type,
        String category,
        LocalDate date,
        String clientTxnId
    ) {
        public static TransactionResponse from(Transaction tx) {
            return new TransactionResponse(
                tx.getId(),
                tx.getAccount().getId(),
                tx.getAccount().getName(),
                tx.getToAccount() != null ? tx.getToAccount().getId() : null,
                tx.getToAccount() != null ? tx.getToAccount().getName() : null,
                tx.getAmount(),
                tx.getDescription(),
                tx.getType(),
                tx.getCategory(),
                tx.getDate(),
                tx.getClientTxnId()
            );
        }
    }

    public record SyncResponse(
        List<TransactionResponse> transactions,
        List<AccountResponse> accounts
    ) {}
}

