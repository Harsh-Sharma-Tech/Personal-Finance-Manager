package com.moneta.backend.service;

import com.moneta.backend.dto.AccountDtos.AccountRequest;
import com.moneta.backend.dto.AccountDtos.AccountResponse;
import com.moneta.backend.model.Transaction;
import com.moneta.backend.model.TransactionType;
import com.moneta.backend.model.User;
import com.moneta.backend.model.WalletAccount;
import com.moneta.backend.repository.TransactionRepository;
import com.moneta.backend.repository.UserRepository;
import com.moneta.backend.repository.WalletAccountRepository;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountService {

    private final WalletAccountRepository walletAccountRepository;
    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;

    public AccountService(
        WalletAccountRepository walletAccountRepository,
        TransactionRepository transactionRepository,
        UserRepository userRepository
    ) {
        this.walletAccountRepository = walletAccountRepository;
        this.transactionRepository = transactionRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<AccountResponse> listAccounts(User user) {
        List<WalletAccount> accounts = walletAccountRepository.findByUserIdOrderByIdAsc(user.getId());
        List<Transaction> transactions = transactionRepository.findAllByUserIdWithAccounts(user.getId());

        Map<Long, BigDecimal> balances = new HashMap<>();
        for (WalletAccount account : accounts) {
            balances.put(account.getId(), account.getInitialBalance());
        }

        for (Transaction tx : transactions) {
            Long accountId = tx.getAccount().getId();
            BigDecimal amount = tx.getAmount();
            if (tx.getType() == TransactionType.INCOME) {
                balances.computeIfPresent(accountId, (k, v) -> v.add(amount));
            } else if (tx.getType() == TransactionType.EXPENSE) {
                balances.computeIfPresent(accountId, (k, v) -> v.subtract(amount));
            } else if (tx.getType() == TransactionType.TRANSFER) {
                balances.computeIfPresent(accountId, (k, v) -> v.subtract(amount));
                if (tx.getToAccount() != null) {
                    Long toId = tx.getToAccount().getId();
                    balances.computeIfPresent(toId, (k, v) -> v.add(amount));
                }
            }
        }

        return accounts.stream()
            .map(account -> AccountResponse.from(account, balances.getOrDefault(account.getId(), account.getInitialBalance())))
            .toList();
    }

    @Transactional
    public AccountResponse createAccount(User user, AccountRequest request) {
        WalletAccount account = new WalletAccount(
            user,
            request.name(),
            request.type(),
            request.color(),
            request.icon(),
            request.initialBalance(),
            request.lowBalanceThreshold()
        );
        account = walletAccountRepository.save(account);
        return AccountResponse.from(account, account.getInitialBalance());
    }

    @Transactional
    public AccountResponse updateAccount(User user, Long accountId, AccountRequest request) {
        WalletAccount account = walletAccountRepository.findByIdAndUserId(accountId, user.getId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Wallet account not found."));

        account.setName(request.name());
        if (request.type() != null) {
            account.setType(request.type());
        }
        if (request.color() != null && !request.color().isBlank()) {
            account.setColor(request.color().trim());
        }
        if (request.icon() != null && !request.icon().isBlank()) {
            account.setIcon(request.icon().trim());
        }
        if (request.initialBalance() != null) {
            account.setInitialBalance(request.initialBalance());
        }
        account.setLowBalanceThreshold(request.lowBalanceThreshold());
        walletAccountRepository.save(account);

        return listAccounts(user).stream()
            .filter(a -> a.id().equals(accountId))
            .findFirst()
            .orElseThrow();
    }

    @Transactional
    public void deleteAccount(User user, Long accountId) {
        WalletAccount account = walletAccountRepository.findByIdAndUserId(accountId, user.getId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Wallet account not found."));

        if (walletAccountRepository.countByUserId(user.getId()) <= 1) {
            throw new IllegalArgumentException("Cannot delete your last remaining wallet.");
        }

        transactionRepository.deleteByUserIdAndAccountId(user.getId(), accountId);
        walletAccountRepository.delete(account);

        if (accountId.equals(user.getLastUsedAccountId())) {
            Long fallbackId = walletAccountRepository.findByUserIdOrderByIdAsc(user.getId()).stream()
                .findFirst()
                .map(WalletAccount::getId)
                .orElse(null);
            user.setLastUsedAccountId(fallbackId);
            userRepository.save(user);
        }
    }
}

