package com.moneta.backend.controller;

import com.moneta.backend.dto.TransactionDtos.SyncResponse;
import com.moneta.backend.dto.TransactionDtos.TransactionRequest;
import com.moneta.backend.dto.TransactionDtos.TransactionResponse;
import com.moneta.backend.service.TransactionService;
import com.moneta.backend.service.UserService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/transactions")
public class TransactionController {

    private final TransactionService transactionService;
    private final UserService userService;

    public TransactionController(TransactionService transactionService, UserService userService) {
        this.transactionService = transactionService;
        this.userService = userService;
    }

    @GetMapping
    public ResponseEntity<List<TransactionResponse>> listTransactions(
        @RequestParam(required = false) Long accountId
    ) {
        return ResponseEntity.ok(transactionService.listTransactions(userService.getCurrentUser(), accountId));
    }

    @PostMapping
    public ResponseEntity<TransactionResponse> createTransaction(@Valid @RequestBody TransactionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(transactionService.createTransaction(userService.getCurrentUser(), request));
    }

    @PostMapping("/sync")
    public ResponseEntity<SyncResponse> syncTransactions(
        @Valid @RequestBody List<@Valid TransactionRequest> requests
    ) {
        return ResponseEntity.ok(transactionService.syncTransactions(userService.getCurrentUser(), requests));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTransaction(@PathVariable Long id) {
        transactionService.deleteTransaction(userService.getCurrentUser(), id);
        return ResponseEntity.noContent().build();
    }
}

