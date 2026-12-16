# Sales & Inventory Management System
React + FastAPI + MySQL

## 1. Database
Create the database in MySQL:
    CREATE DATABASE sales_inventory;
Tables and two demo users are created automatically when the backend starts.

## 2. Backend
    cd backend
    python -m venv venv
    venv\Scripts\activate        (Windows)   or   source venv/bin/activate
    pip install -r requirements.txt
    copy .env.example .env       (then edit DATABASE_URL, SMTP settings)
    uvicorn main:app --reload
API docs: http://localhost:8000/docs

## 3. Frontend
    cd frontend
    npm install
    npm run dev
Open http://localhost:5173

## Demo logins
manager@example.com / manager123
staff@example.com   / staff123

## How the approval flow works
1. Staff creates an order. Stock and customer are validated.
2. Total <= APPROVAL_LIMIT (default 50000): stock is reduced and order is COMPLETED.
3. Total >  APPROVAL_LIMIT: order is PENDING_APPROVAL and the manager gets an email.
4. Manager approves  -> stock is checked again and reduced (one DB transaction), order COMPLETED, staff gets an email.
5. Manager rejects   -> reason is saved, order REJECTED, staff gets an email.
If SMTP_HOST is empty, emails are printed in the backend terminal instead.
