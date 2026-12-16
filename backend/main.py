import os
from datetime import datetime
from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy.orm import Session

load_dotenv()

from database import Base, engine, get_db, SessionLocal
from models import User, Product, Customer, Order, OrderItem, StockMovement
from schemas import LoginData, ProductData, CustomerData, OrderData, RejectData
from auth import (hash_password, check_password, create_token,
                  get_current_user, manager_only)
from email_service import send_email

APPROVAL_LIMIT = float(os.getenv("APPROVAL_LIMIT", 50000))
LOW_STOCK_LIMIT = int(os.getenv("LOW_STOCK_LIMIT", 10))

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Sales & Inventory API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- create demo users the first time ----------
@app.on_event("startup")
def seed_users():
    db = SessionLocal()
    if db.query(User).count() == 0:
        db.add(User(name="Manager", email="manager@example.com",
                    password=hash_password("manager123"), role="manager"))
        db.add(User(name="Staff", email="staff@example.com",
                    password=hash_password("staff123"), role="staff"))
        db.commit()
    db.close()


# ---------- helpers ----------
def order_to_dict(o: Order):
    return {
        "id": o.id,
        "customer": o.customer.name,
        "customer_id": o.customer_id,
        "created_by": o.creator.name,
        "total": float(o.total),
        "status": o.status,
        "reject_reason": o.reject_reason,
        "created_at": o.created_at.isoformat(),
        "items": [
            {"product": i.product.name, "quantity": i.quantity,
             "price": float(i.price)}
            for i in o.items
        ],
    }


def product_to_dict(p: Product):
    return {"id": p.id, "sku": p.sku, "name": p.name,
            "price": float(p.price), "stock": p.stock}


def complete_order(db: Session, order: Order):
    """Reduce stock for every item. Runs inside the caller's transaction."""
    for item in order.items:
        # lock the product row so two orders cannot take the same stock
        product = (db.query(Product).filter(Product.id == item.product_id)
                   .with_for_update().first())
        if product.stock < item.quantity:
            raise HTTPException(
                400, f"Not enough stock for {product.name} "
                     f"(available {product.stock}, needed {item.quantity})")
        product.stock -= item.quantity
        db.add(StockMovement(product_id=product.id, change=-item.quantity,
                             note=f"Order #{order.id}"))
    order.status = "COMPLETED"


# ---------- auth ----------
@app.post("/api/login")
def login(data: LoginData, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user or not check_password(data.password, user.password):
        raise HTTPException(401, "Wrong email or password")
    return {
        "token": create_token(user.id),
        "user": {"id": user.id, "name": user.name,
                 "email": user.email, "role": user.role},
    }


# ---------- products ----------
@app.get("/api/products")
def list_products(db: Session = Depends(get_db), user=Depends(get_current_user)):
    return [product_to_dict(p) for p in db.query(Product).order_by(Product.name)]


@app.post("/api/products")
def add_product(data: ProductData, db: Session = Depends(get_db),
                user=Depends(get_current_user)):
    if db.query(Product).filter(Product.sku == data.sku).first():
        raise HTTPException(400, "SKU already exists")
    p = Product(**data.model_dump())
    db.add(p)
    db.flush()
    if p.stock > 0:
        db.add(StockMovement(product_id=p.id, change=p.stock, note="Opening stock"))
    db.commit()
    return product_to_dict(p)


@app.put("/api/products/{product_id}")
def update_product(product_id: int, data: ProductData,
                   db: Session = Depends(get_db), user=Depends(get_current_user)):
    p = db.get(Product, product_id)
    if not p:
        raise HTTPException(404, "Product not found")
    other = db.query(Product).filter(Product.sku == data.sku,
                                     Product.id != product_id).first()
    if other:
        raise HTTPException(400, "SKU already exists")
    if data.stock != p.stock:
        db.add(StockMovement(product_id=p.id, change=data.stock - p.stock,
                             note="Manual adjustment"))
    p.sku, p.name, p.price, p.stock = data.sku, data.name, data.price, data.stock
    db.commit()
    return product_to_dict(p)


@app.delete("/api/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db),
                   user=Depends(manager_only)):
    p = db.get(Product, product_id)
    if not p:
        raise HTTPException(404, "Product not found")
    if db.query(OrderItem).filter(OrderItem.product_id == product_id).first():
        raise HTTPException(400, "This product is used in orders and cannot be deleted")
    db.query(StockMovement).filter(StockMovement.product_id == product_id).delete()
    db.delete(p)
    db.commit()
    return {"message": "Deleted"}


# ---------- customers ----------
def customer_to_dict(c: Customer):
    return {"id": c.id, "name": c.name, "email": c.email,
            "phone": c.phone, "address": c.address}


@app.get("/api/customers")
def list_customers(db: Session = Depends(get_db), user=Depends(get_current_user)):
    return [customer_to_dict(c) for c in db.query(Customer).order_by(Customer.name)]


@app.post("/api/customers")
def add_customer(data: CustomerData, db: Session = Depends(get_db),
                 user=Depends(get_current_user)):
    c = Customer(**data.model_dump())
    db.add(c)
    db.commit()
    return customer_to_dict(c)


@app.put("/api/customers/{customer_id}")
def update_customer(customer_id: int, data: CustomerData,
                    db: Session = Depends(get_db), user=Depends(get_current_user)):
    c = db.get(Customer, customer_id)
    if not c:
        raise HTTPException(404, "Customer not found")
    for key, value in data.model_dump().items():
        setattr(c, key, value)
    db.commit()
    return customer_to_dict(c)


@app.delete("/api/customers/{customer_id}")
def delete_customer(customer_id: int, db: Session = Depends(get_db),
                    user=Depends(manager_only)):
    c = db.get(Customer, customer_id)
    if not c:
        raise HTTPException(404, "Customer not found")
    if db.query(Order).filter(Order.customer_id == customer_id).first():
        raise HTTPException(400, "This customer has orders and cannot be deleted")
    db.delete(c)
    db.commit()
    return {"message": "Deleted"}


# ---------- orders ----------
@app.get("/api/orders")
def list_orders(status: str = None, db: Session = Depends(get_db),
                user=Depends(get_current_user)):
    q = db.query(Order)
    if status:
        q = q.filter(Order.status == status)
    return [order_to_dict(o) for o in q.order_by(Order.id.desc())]


@app.post("/api/orders")
def create_order(data: OrderData, background: BackgroundTasks,
                 db: Session = Depends(get_db), user=Depends(get_current_user)):
    customer = db.get(Customer, data.customer_id)
    if not customer:
        raise HTTPException(404, "Customer not found")
    if not data.items:
        raise HTTPException(400, "Add at least one product")

    # join repeated products into one line
    quantities = {}
    for item in data.items:
        quantities[item.product_id] = quantities.get(item.product_id, 0) + item.quantity

    order = Order(customer_id=customer.id, created_by=user.id)
    total = 0
    for product_id, qty in quantities.items():
        product = db.get(Product, product_id)
        if not product:
            raise HTTPException(404, f"Product {product_id} not found")
        if product.stock < qty:
            raise HTTPException(
                400, f"Not enough stock for {product.name} "
                     f"(available {product.stock}, needed {qty})")
        order.items.append(OrderItem(product_id=product.id, quantity=qty,
                                     price=product.price))
        total += float(product.price) * qty
    order.total = total

    db.add(order)
    db.flush()  # gives us order.id

    needs_approval = total > APPROVAL_LIMIT
    if not needs_approval:
        complete_order(db, order)  # small order: complete right away
    db.commit()
    db.refresh(order)

    if needs_approval:
        manager = db.query(User).filter(User.role == "manager").first()
        if manager:
            background.add_task(
                send_email, manager.email,
                f"Approval needed: Order #{order.id}",
                f"{user.name} created Order #{order.id} for {customer.name}.\n"
                f"Total: {total:.2f} (limit is {APPROVAL_LIMIT:.2f}).\n\n"
                f"Please log in to approve or reject it.")

    return order_to_dict(order)


@app.post("/api/orders/{order_id}/approve")
def approve_order(order_id: int, background: BackgroundTasks,
                  db: Session = Depends(get_db), manager=Depends(manager_only)):
    order = db.query(Order).filter(Order.id == order_id).with_for_update().first()
    if not order:
        raise HTTPException(404, "Order not found")
    if order.status != "PENDING_APPROVAL":
        raise HTTPException(400, "This order is already decided")

    complete_order(db, order)  # checks stock again, then reduces it
    order.decided_by = manager.id
    order.decided_at = datetime.utcnow()
    db.commit()
    db.refresh(order)

    background.add_task(
        send_email, order.creator.email,
        f"Order #{order.id} approved",
        f"Hi {order.creator.name},\n\nYour order #{order.id} for "
        f"{order.customer.name} was approved by {manager.name} and is completed.")
    return order_to_dict(order)


@app.post("/api/orders/{order_id}/reject")
def reject_order(order_id: int, data: RejectData, background: BackgroundTasks,
                 db: Session = Depends(get_db), manager=Depends(manager_only)):
    order = db.query(Order).filter(Order.id == order_id).with_for_update().first()
    if not order:
        raise HTTPException(404, "Order not found")
    if order.status != "PENDING_APPROVAL":
        raise HTTPException(400, "This order is already decided")

    order.status = "REJECTED"
    order.reject_reason = data.reason
    order.decided_by = manager.id
    order.decided_at = datetime.utcnow()
    db.commit()
    db.refresh(order)

    background.add_task(
        send_email, order.creator.email,
        f"Order #{order.id} rejected",
        f"Hi {order.creator.name},\n\nYour order #{order.id} was rejected by "
        f"{manager.name}.\nReason: {data.reason}")
    return order_to_dict(order)


# ---------- dashboard ----------
@app.get("/api/dashboard")
def dashboard(db: Session = Depends(get_db), user=Depends(get_current_user)):
    total_sales = db.query(func.coalesce(func.sum(Order.total), 0)).filter(
        Order.status == "COMPLETED").scalar()
    counts = dict(db.query(Order.status, func.count(Order.id))
                  .group_by(Order.status).all())
    low_stock = (db.query(Product).filter(Product.stock <= LOW_STOCK_LIMIT)
                 .order_by(Product.stock).all())
    recent = db.query(Order).order_by(Order.id.desc()).limit(5).all()
    return {
        "total_sales": float(total_sales),
        "total_orders": sum(counts.values()),
        "completed": counts.get("COMPLETED", 0),
        "pending": counts.get("PENDING_APPROVAL", 0),
        "rejected": counts.get("REJECTED", 0),
        "products": db.query(Product).count(),
        "customers": db.query(Customer).count(),
        "approval_limit": APPROVAL_LIMIT,
        "low_stock_limit": LOW_STOCK_LIMIT,
        "low_stock": [product_to_dict(p) for p in low_stock],
        "recent_orders": [order_to_dict(o) for o in recent],
    }
