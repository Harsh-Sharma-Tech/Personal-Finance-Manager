package com.moneta.backend;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/transactions")
@CrossOrigin(origins = {
    "https://personal-finance-manager-frontend-delta.vercel.app",
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:3000"
})
public class TransactionController {
    private final FinanceManager manager = new FinanceManager();

    public TransactionController() {
        manager.addTransaction(new Transaction(15000, "Freelancing", TransactionType.INCOME, "Freelancing", "2026-09-13"));
        manager.addTransaction(new Transaction(500, "Food", TransactionType.EXPENSE, "Food", "2026-09-14"));
        manager.addTransaction(new Transaction(2000, "Shopping", TransactionType.EXPENSE, "Shopping", "2026-09-15"));
        manager.addTransaction(new Transaction(5000, "Scholarship", TransactionType.INCOME, "Education", "2026-09-16"));
        manager.addTransaction(new Transaction(300, "Transport", TransactionType.EXPENSE, "Transport", "2026-09-17"));
    }

    public record TransactionRequest(
        double amount,
        String description,
        TransactionType type,
        String category,
        String date
    ) {}

    @GetMapping
    public List<Transaction> getTransactions() {
        List<Transaction> list = manager.getTransactions();
        Collections.reverse(list);
        return list;
    }

    @PostMapping
    public ResponseEntity<?> createTransaction(@RequestBody TransactionRequest request) {
        try {
            String category = (request.category() == null || request.category().trim().isEmpty())
                ? request.description()
                : request.category();
            Transaction tx = new Transaction(
                request.amount(),
                request.description(),
                request.type(),
                category,
                request.date()
            );
            manager.addTransaction(tx);
            return ResponseEntity.status(HttpStatus.CREATED).body(tx);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTransaction(@PathVariable int id) {
        boolean removed = manager.deleteTransaction(id);
        return removed ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}

