import java.util.ArrayList;
public class FinanceManager
{
    private ArrayList<Transaction> transactions_list;
    private int nextId = 1;

    public FinanceManager()
    {
        this.transactions_list = new ArrayList<>();
    }
    public void addTransaction(Transaction t)
    {
        if(t == null)
        {
            throw new IllegalArgumentException("Transaction cannot be null.");
        }
        else
        {
            t.setId(nextId++);
            transactions_list.add(t);
        }
    }

    public ArrayList<Transaction> getTransactions()
    {
        return new ArrayList<>(transactions_list);
    }

    public boolean deleteTransaction(int id)
    {
        return transactions_list.removeIf(t -> t.getId() == id);
    }

    public void showTransactions()
    {
        for(Transaction t : transactions_list)
        {
            t.displayTransaction();
            System.out.println();
        }
    }

    public double calculateIncome()
    {
        double income = 0;
        for(Transaction t : transactions_list)
        {
            if(t.getType().equals("INCOME"))
            {
                income += t.getAmount();
            }
        }
        return income;
    }

    public double calculateExpense()
    {
        double expense = 0;
        for(Transaction t : transactions_list)
        {
            if(t.getType().equals("EXPENSE"))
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