// Типы зеркалят контракт NestJS API (см. docs/00-obzor-proekta-i-api.md).
// Цены везде — в копейках.

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  description: string;
  price: number; // копейки
  imageUrl: string;
  stock: number;
  categoryId: string;
  createdAt: string;
  category?: Category;
}

export interface ProductDetail extends Product {
  rating: { average: number; count: number };
}

export interface ProductsPage {
  items: Product[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface Review {
  id: string;
  rating: number;
  text: string;
  createdAt: string;
  user: { id: string; name: string };
}

export interface CartItem {
  id: string;
  quantity: number;
  productId: string;
  product: Product;
}

export interface Cart {
  id: string;
  items: CartItem[];
  totalQuantity: number;
  totalPrice: number;
}

export interface OrderItem {
  id: string;
  productId: string;
  title: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  total: number;
  status: string;
  createdAt: string;
  items: OrderItem[];
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}
