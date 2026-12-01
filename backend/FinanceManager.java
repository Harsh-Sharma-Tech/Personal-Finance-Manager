import java.util.ArrayList;
import java.util.List;

public class FinanceManager
{
    private List<Transaction> transactions;
    private int nextId = 1;

    public FinanceManager()
    {
        this.transactions = new ArrayList<>();
    }
    public void addTransaction(Transaction t)
    {
        if (t == null)
        {
            throw new IllegalArgumentException("Transaction cannot be null.");
        }
        t.setId(nextId++);
        transactions.add(t);
    }

    public List<Transaction> getTransactions()
    {
        return new ArrayList<>(transactions);
    }

    public boolean deleteTransaction(int id)
    {
        return transactions.removeIf(t -> t.getId() == id);
    }

    public void showTransactions()
    {
        for (Transaction t : transactions)
        {
            t.displayTransaction();
            System.out.println();
        }
    }

    public double calculateIncome()
    {
        double income = 0;
        for (Transaction t : transactions)
        {
            if (t.getType() == TransactionType.INCOME)
            {
                income += t.getAmount();
            }
        }
        return income;
    }

    public double calculateExpense()
    {
        double expense = 0;
        for (Transaction t : transactions)
        {
            if (t.getType() == TransactionType.EXPENSE)
            {
                expense += t.getAmount();
            }
        }
        return expense;
    }

    public double calculateBalance()
    {
        double balance = this.calculateIncome()-this.calculateExpense();
        return balance;
    }
}