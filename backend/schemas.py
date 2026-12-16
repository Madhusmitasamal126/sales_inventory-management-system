from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class LoginData(BaseModel):
    email: str
    password: str


class ProductData(BaseModel):
    sku: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=150)
    price: float = Field(gt=0)
    stock: int = Field(ge=0)


class CustomerData(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None


class OrderItemData(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)


class OrderData(BaseModel):
    customer_id: int
    items: List[OrderItemData]


class RejectData(BaseModel):
    reason: str = Field(min_length=1)
