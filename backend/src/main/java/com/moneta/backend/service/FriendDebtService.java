package com.moneta.backend.service;

import com.moneta.backend.dto.DebtDtos.CreateDebtRequest;
import com.moneta.backend.dto.DebtDtos.DebtListResponse;
import com.moneta.backend.dto.DebtDtos.DebtResponse;
import com.moneta.backend.dto.DebtDtos.SettleDebtRequest;
import com.moneta.backend.model.DebtType;
import com.moneta.backend.model.FriendDebt;
import com.moneta.backend.model.User;
import com.moneta.backend.model.WalletAccount;
import com.moneta.backend.repository.FriendDebtRepository;
import com.moneta.backend.repository.WalletAccountRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FriendDebtService {

    private final FriendDebtRepository friendDebtRepository;
    private final WalletAccountRepository walletAccountRepository;

    public FriendDebtService(
        FriendDebtRepository friendDebtRepository,
        WalletAccountRepository walletAccountRepository
    ) {
        this.friendDebtRepository = friendDebtRepository;
        this.walletAccountRepository = walletAccountRepository;
    }

    @Transactional(readOnly = true)
    public DebtListResponse listDebts(User user) {
        List<FriendDebt> records = friendDebtRepository.findAllByUserIdWithAccount(user.getId());
        BigDecimal totalToReceive = BigDecimal.ZERO;
        BigDecimal totalToPay = BigDecimal.ZERO;

        for (FriendDebt debt : records) {
            if (debt.isSettled()) continue;
            if (debt.getType() == DebtType.LENT) {
                totalToReceive = totalToReceive.add(debt.getAmount());
            } else if (debt.getType() == DebtType.BORROWED) {
                totalToPay = totalToPay.add(debt.getAmount());
            }
        }

        BigDecimal netBalance = totalToReceive.subtract(totalToPay);
        List<DebtResponse> responses = records.stream().map(DebtResponse::from).toList();
        return new DebtListResponse(responses, totalToReceive, totalToPay, netBalance);
    }

    @Transactional
    public DebtResponse createDebt(User user, CreateDebtRequest request) {
        WalletAccount account = null;
        if (request.accountId() != null) {
            account = walletAccountRepository.findByIdAndUserId(request.accountId(), user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Wallet account not found."));

            if (request.type() == DebtType.LENT) {
                account.setInitialBalance(account.getInitialBalance().subtract(request.amount()));
            } else {
                account.setInitialBalance(account.getInitialBalance().add(request.amount()));
            }
            walletAccountRepository.save(account);
        }

        FriendDebt debt = new FriendDebt(
            user,
            request.personName(),
            request.type(),
            request.amount(),
            account,
            request.note(),
            request.dueDate()
        );
        debt = friendDebtRepository.save(debt);
        return DebtResponse.from(debt);
    }

    @Transactional
    public DebtResponse settleDebt(User user, Long id, SettleDebtRequest request) {
        FriendDebt debt = friendDebtRepository.findByIdAndUserId(id, user.getId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "IOU record not found."));

        if (debt.isSettled()) {
            throw new IllegalArgumentException("This IOU is already settled.");
        }

        BigDecimal remaining = debt.getAmount();
        BigDecimal settleAmount = (request != null && request.partialAmount() != null)
            ? request.partialAmount()
            : remaining;

        if (settleAmount.compareTo(remaining) > 0) {
            throw new IllegalArgumentException("Settlement amount cannot exceed remaining balance.");
        }

        if (request != null && request.accountId() != null) {
            WalletAccount account = walletAccountRepository.findByIdAndUserId(request.accountId(), user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Wallet account not found."));

            if (debt.getType() == DebtType.LENT) {
                account.setInitialBalance(account.getInitialBalance().add(settleAmount));
            } else {
                account.setInitialBalance(account.getInitialBalance().subtract(settleAmount));
            }
            walletAccountRepository.save(account);
        }

        if (settleAmount.compareTo(remaining) == 0) {
            debt.setSettled(true);
            debt.setSettledDate(LocalDate.now());
        } else {
            debt.setAmount(remaining.subtract(settleAmount));
            String suffix = "Partial ₹" + settleAmount.stripTrailingZeros().toPlainString() + " settled";
            String existingNote = debt.getNote();
            String updatedNote = (existingNote == null || existingNote.isBlank())
                ? suffix
                : existingNote + " · " + suffix;
            debt.setNote(updatedNote.length() > 255 ? updatedNote.substring(0, 255) : updatedNote);
        }

        debt = friendDebtRepository.save(debt);
        return DebtResponse.from(debt);
    }

    @Transactional
    public void deleteDebt(User user, Long id) {
        FriendDebt debt = friendDebtRepository.findByIdAndUserId(id, user.getId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "IOU record not found."));
        friendDebtRepository.delete(debt);
    }
}
