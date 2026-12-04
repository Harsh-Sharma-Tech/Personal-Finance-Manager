# Personal Finance Manager (Moneta)

My first project: a small app to keep track of income and expenses. The logic is written in Java using OOP, and I made a website called Moneta to show how it looks.

## Overview

I made this project to practise Object-Oriented Programming after learning it in class. The idea is simple: you add your income and expenses, and the app tells you your total income, total expenses and balance.

The project has two parts:

- **Java part:** the classes that do the actual work (storing transactions and calculating totals).
- **Frontend (Moneta):** a dashboard in the browser where you can see and add transactions.

Right now these two parts are **not connected yet**. The website runs on its own using sample data saved in the browser. I plan to connect them later since this is not a full stack project (see Future Improvements).

## Features

What works right now:

- Dashboard with total balance, total income, total expenses and savings rate
- Add a new transaction (description, amount, date, category, income or expense)
- Form checks, so you can't save an empty field or an amount of 0 or less
- Delete a transaction (it asks "are you sure?" first)
- Search transactions and filter by income or expense
- A donut chart that shows spending by category
- A bar chart that compares income and expenses
- Sample transactions on the first launch
- Data stays saved in the browser after refreshing the page
- Menu button for small screens

In the Java part:

- Add transactions and show them in the console
- Calculate total income, total expense and balance
- Wrong input (like a negative amount or a wrong type) throws an error

## Screenshots

### Dashboard
![Dashboard](screenshots/FrontendOverview.png)

### Add Transaction
![New Transaction](screenshots/NewTransaction.png)
![Adding Transaction](screenshots/AddingANewTransaction.png)

### Transaction History
![Transaction History](screenshots/TransactionsHistory.png)

### Updating Transaction History
![Updating Transaction History](screenshots/UpdatingHistory.png)

### Development Process
![Development Process](screenshots/BehindTheScenes.png)

## Technologies

- **Java**: the OOP logic
- **HTML, CSS, JavaScript**: the frontend (no frameworks, I wanted to learn the basics first)
- **localStorage**: saves the data in the browser for now

I used AI to help with the frontend and to review my Java code. I'm still learning JavaScript, so I read through the code and changed parts to fit my project. The Java classes are the part I wrote to practise OOP.

## Project Structure

Personal-Finance-Manager/
│
├── backend/
│   ├── Main.java
│   ├── Transaction.java
│   └── FinanceManager.java
│
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js
│
├── screenshots/
│   ├── dashboard.png
│   ├── add-expense.png
│   ├── add-income.png
│   ├── transaction-history.png
│   ├── added-transaction.png
│   └── development-process.png
│
├── .gitignore
└── README.md

## OOP Implementation

This is the main reason I made the project. Here is where I used each idea:

- **Classes and objects:** every transaction is an object of the `Transaction` class, and one `FinanceManager` object looks after all of them.
- **Encapsulation:** the fields in `Transaction` are private. Other classes can only read them with getters, so an amount or type can't be changed after the transaction is created.
- **Abstraction:** FinanceManager provides methods such as addTransaction(), calculateIncome() and calculateBalance(). The calling code can use these operations without needing to know how the internal transaction collection is processed.
- **Validation in the constructor:** a transaction can't be created with a wrong amount (must be above 0), a wrong type (must be income or expense, any case) or a wrong date (must be `YYYY-MM-DD`). Otherwise an exception is thrown.
- **Constructor overloading:** there are two constructors. One takes a category and the shorter one uses the description as the category.
- **Object relationships**: FinanceManager maintains a collection of Transaction objects, demonstrating a has-a relationship between the classes.
- **Unique ids:** `FinanceManager` has a private `nextId` counter that gives each transaction its own id, so one can be deleted without affecting the others.
- **Returning a copy:** `getTransactions()` gives back a copy of the list, so other code can't change the manager's list by mistake.
- **One job per class:** `Transaction` stores one record, `FinanceManager` handles the list and the totals, and `Main` only runs a test.

## How to Run

**Frontend**

1. Download or clone this repository and (extract all).
2. Open `index.html` in your browser (double-click it, or use the Live Server extension in VS Code).

That's it, no installation needed.

**Java part** (if you have the files)

1. Install the JDK.
2. In the folder with the files, run:

```
cd backend
javac Main.java Transaction.java FinanceManager.java
java Main
```

## Limitations

Things that don't work yet:

- The frontend and the Java code are not connected. The website uses its own sample data in the browser.
- Data is only saved in one browser, so it won't show up on another device.
- In the Java part the data is only kept in memory, so it disappears when the program ends.
- You can't edit a transaction. You can only add or delete.
- The "this month / all time" dropdown does nothing yet.
- The bar chart only compares total income and total expenses, not month by month.
- Categories are fixed, you can't add your own.
- There are no tests yet.
- Transaction IDs are generated in memory and reset when the application restarts.

## Future Improvements

- Connect the Java code to the frontend with a REST API
- Save data in a database instead of the browser
- Add an edit option for transactions
- Charts by month using the dates
- Let users create their own categories and set budgets
- Export transactions to a CSV file
- Write unit tests for the Java classes
