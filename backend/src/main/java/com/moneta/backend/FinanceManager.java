package com.moneta.backend;

import java.util.ArrayList;
import java.util.List;

public class FinanceManager {
    private final List<Transaction> transactions;
    private int nextId = 1;

    public FinanceManager() {
        this.transactions = new ArrayList<>();
    }

    public synchronized void addTransaction(Transaction t) {
        if (t == null) {
            throw new IllegalArgumentException("Transaction cannot be null.");
        }
        if (t.getId() != 0) {
            throw new IllegalArgumentException("Transaction has already been added.");
        }
        t.setId(nextId++);
        transactions.add(t);
    }

    public synchronized List<Transaction> getTransactions() {
        return new ArrayList<>(transactions);
    }

    public synchronized boolean deleteTransaction(int id) {
        return transactions.removeIf(t -> t.getId() == id);
    }

    public synchronized void showTransactions() {
        for (Transaction t : transactions) {
            t.displayTransaction();
            System.out.println();
        }
    }

    private synchronized double calculateTotalByType(TransactionType type) {
        double total = 0;
        for (Transaction t : transactions) {
            if (t.getType() == type) {
                total += t.getAmount();
            }
        }
        return total;
    }

    public double calculateIncome() {
        return calculateTotalByType(TransactionType.INCOME);
    }

    public double calculateExpense() {
        return calculateTotalByType(TransactionType.EXPENSE);
    }

    public double calculateBalance() {
        return this.calculateIncome() - this.calculateExpense();
    }
}

