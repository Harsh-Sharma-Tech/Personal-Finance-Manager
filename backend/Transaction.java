import java.time.LocalDate;
import java.time.format.DateTimeParseException;

public class Transaction
{
    private int id;
    private double amount;
    private String description;
    private String type;
    private String category;
    private String date;

    public Transaction(double AMOUNT, String DESCRIPTION, String TYPE, String DATE)
    {
        this(AMOUNT, DESCRIPTION, TYPE, DESCRIPTION, DATE);
    }

    public Transaction(double AMOUNT, String DESCRIPTION, String TYPE, String CATEGORY, String DATE)
    {
        if(AMOUNT>0)
        {
            this.amount = AMOUNT;
        }
        else
        {
            throw new IllegalArgumentException("Amount must be greater than 0.");
        }
        this.description = DESCRIPTION;
        this.category = CATEGORY;
        if(TYPE == null)
        {
            throw new NullPointerException("type cannot be null");
        }
        else if(TYPE.equalsIgnoreCase("INCOME") || TYPE.equalsIgnoreCase("EXPENSE"))
        {
            this.type = TYPE.toUpperCase();
        }
        else
        {
            throw new IllegalArgumentException("Transaction type can only be income or expense(case insensitive)");
        }
        try
        {
            LocalDate.parse(DATE);
        }
        catch(DateTimeParseException | NullPointerException e)
        {
            throw new IllegalArgumentException("Date must be in YYYY-MM-DD format.");
        }
        this.date = DATE;
    }

    public int getId()
    {
        return this.id;
    }
    public void setId(int id)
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
    public String getType()
    {
        return this.type;
    }
    public String getCategory()
    {
        return this.category;
    }
    public String getDate()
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