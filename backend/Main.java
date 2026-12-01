public class Main
{
    public static void main(String[] args)
    {
        FinanceManager manager = new FinanceManager();
        Transaction t1 = new Transaction(15000, "Freelancing", TransactionType.INCOME, "Freelance", "2026-09-13");
        Transaction t2 = new Transaction(500, "Food", TransactionType.EXPENSE, "Food", "2026-09-14");
        Transaction t3 = new Transaction(2000, "Shopping", TransactionType.EXPENSE, "Shopping", "2026-09-15");
        Transaction t4 = new Transaction(5000, "Scholarship", TransactionType.INCOME, "Scholarship", "2026-09-16");
        Transaction t5 = new Transaction(300, "Transport", TransactionType.EXPENSE, "Transport", "2026-09-17");

        manager.addTransaction(t1);
        manager.addTransaction(t2);
        manager.addTransaction(t3);
        manager.addTransaction(t4);
        manager.addTransaction(t5);

        manager.showTransactions();

        System.out.println("TOTAL INCOME: "+ manager.calculateIncome());
        System.out.println("TOTAL EXPENSE: "+ manager.calculateExpense());
        System.out.println("TOTAL BALANCE: "+ manager.calculateBalance());
    }
}