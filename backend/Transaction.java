import java.time.LocalDate;
import java.time.format.DateTimeParseException;

public class Transaction
{
    private int id;
    private double amount;
    private String description;
    private TransactionType type;
    private String category;
    private LocalDate date;

    public Transaction(double amount, String description, TransactionType type, String date)
    {
        this(amount, description, type, description, date);
    }

    public Transaction(double amount, String description, TransactionType type, String category, String date)
    {
        if (amount <= 0)
        {
            throw new IllegalArgumentException("Amount must be greater than 0.");
        }
        this.amount = amount;

        if (description == null || description.trim().isEmpty())
        {
            throw new IllegalArgumentException("Description cannot be null or blank.");
        }
        this.description = description.trim();

        if (category == null || category.trim().isEmpty())
        {
            throw new IllegalArgumentException("Category cannot be null or blank.");
        }
        this.category = category.trim();

        if (type == null)
        {
            throw new IllegalArgumentException("Transaction type cannot be null.");
        }
        this.type = type;

        try
        {
            this.date = LocalDate.parse(date);
        }
        catch (DateTimeParseException | NullPointerException e)
        {
            throw new IllegalArgumentException("Date must be in YYYY-MM-DD format.");
        }
    }

    public int getId()
    {
        return this.id;
    }
    void setId(int id)
    {
        this.id = id;
    }
    public double getAmount()
    {
        return this.amount;
    }
    public String getDescription()
    {
        return this.description;
    }
    public TransactionType getType()
    {
        return this.type;
    }
    public String getCategory()
    {
        return this.category;
    }
    public LocalDate getDate()
    {
        return this.date;
    }

    public void displayTransaction()
    {
        System.out.printf("AMOUNT : %.2f%n",this.amount);
        System.out.println("DESCRIPTION : "+this.description);
        System.out.println("TYPE : "+this.type);
        System.out.println("CATEGORY : "+this.category);
        System.out.println("DATE : "+this.date);
    }
}