package com.moneta.backend.service;

import com.moneta.backend.dto.TransactionDtos.SyncResponse;
import com.moneta.backend.dto.TransactionDtos.TransactionRequest;
import com.moneta.backend.dto.TransactionDtos.TransactionResponse;
import com.moneta.backend.model.Transaction;
import com.moneta.backend.model.TransactionType;
import com.moneta.backend.model.User;
import com.moneta.backend.model.WalletAccount;
import com.moneta.backend.repository.TransactionRepository;
import com.moneta.backend.repository.UserRepository;
import com.moneta.backend.repository.WalletAccountRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class TransactionService {

    private final TransactionRepository transactionRepository;
    private final WalletAccountRepository walletAccountRepository;
    private final UserRepository userRepository;
    private final AccountService accountService;

    public TransactionService(
        TransactionRepository transactionRepository,
        WalletAccountRepository walletAccountRepository,
        UserRepository userRepository,
        AccountService accountService
    ) {
        this.transactionRepository = transactionRepository;
        this.walletAccountRepository = walletAccountRepository;
        this.userRepository = userRepository;
        this.accountService = accountService;
    }

    @Transactional(readOnly = true)
    public List<TransactionResponse> listTransactions(User user, Long accountId) {
        List<Transaction> rows = accountId == null
            ? transactionRepository.findAllByUserIdWithAccounts(user.getId())
            : transactionRepository.findByUserIdAndAccountIdWithAccounts(user.getId(), accountId);
        return rows.stream().map(TransactionResponse::from).toList();
    }

    @Transactional
    public TransactionResponse createTransaction(User user, TransactionRequest request) {
        String clientTxnId = (request.clientTxnId() != null && !request.clientTxnId().isBlank())
            ? request.clientTxnId().trim()
            : null;

        if (clientTxnId != null) {
            Optional<Transaction> existing = transactionRepository.findByUserIdAndClientTxnId(user.getId(), clientTxnId);
            if (existing.isPresent()) {
                return TransactionResponse.from(existing.get());
            }
        }

        WalletAccount account = walletAccountRepository.findByIdAndUserId(request.accountId(), user.getId())
            .orElseThrow(() -> new IllegalArgumentException("Source wallet account not found."));

        WalletAccount toAccount = null;
        if (request.type() == TransactionType.TRANSFER) {
            if (request.toAccountId() == null) {
                throw new IllegalArgumentException("Destination wallet (toAccountId) is required for transfers.");
            }
            if (request.toAccountId().equals(request.accountId())) {
                throw new IllegalArgumentException("Source and destination wallets must be different.");
            }
            toAccount = walletAccountRepository.findByIdAndUserId(request.toAccountId(), user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Destination wallet account not found."));
        }

        String category = (request.category() != null && !request.category().isBlank())
            ? request.category().trim()
            : (request.type() == TransactionType.TRANSFER ? "Transfer" : request.description().trim());

        Transaction tx = new Transaction(
            user,
            account,
            toAccount,
            request.amount(),
            request.description(),
            request.type(),
            category,
            request.date(),
            clientTxnId
        );
        tx = transactionRepository.save(tx);

        user.setLastUsedAccountId(account.getId());
        userRepository.save(user);

        return TransactionResponse.from(tx);
    }

    @Transactional
    public SyncResponse syncTransactions(User user, List<TransactionRequest> requests) {
        if (requests != null) {
            for (TransactionRequest request : requests) {
                createTransaction(user, request);
            }
        }
        return new SyncResponse(listTransactions(user, null), accountService.listAccounts(user));
    }

    @Transactional
    public void deleteTransaction(User user, Long id) {
        Transaction tx = transactionRepository.findByIdAndUserId(id, user.getId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found."));
        transactionRepository.delete(tx);
    }
}

