export type UserRole = 'admin' | 'cashier';

export interface AuthUser {
  id: number;
  username: string;
  role: UserRole;
  is_active: boolean;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in_seconds: number;
  user: AuthUser;
}

export interface Product {
  id: number;
  barcode: string;
  name: string;
  price: number;
  stock: number;
  time_restriction_enabled: boolean;
  sale_start_time?: string | null;
  sale_end_time?: string | null;
}

export interface ProductCreatePayload {
  barcode: string;
  name: string;
  price: number;
  stock: number;
  time_restriction_enabled?: boolean;
  sale_start_time?: string | null;
  sale_end_time?: string | null;
}

export interface ProductScheduleUpdatePayload {
  time_restriction_enabled: boolean;
  sale_start_time?: string | null;
  sale_end_time?: string | null;
}

export interface ProductRestockPayload {
  add_quantity: number;
  new_price?: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItemDetail {
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface OrderReceipt {
  id: number;
  receipt_number: string;
  total_amount: number;
  paid_amount: number;
  change_amount: number;
  created_at: string;
  items?: OrderItemDetail[];
}

export interface DailySalesSummary {
  report_date: string;
  total_orders: number;
  total_revenue: number;
  total_change_given: number;
  orders: OrderReceipt[];
}

export interface BestSellingProduct {
  product_id: number;
  product_name: string;
  barcode: string;
  total_quantity_sold: number;
  total_revenue: number;
  order_count: number;
}

export interface MonthlySalesSummary {
  report_month: string;
  total_orders: number;
  total_revenue: number;
  total_units_sold: number;
  average_order_value: number;
  top_products: BestSellingProduct[];
  orders: OrderReceipt[];
}

export interface UserCreatePayload {
  username: string;
  password: string;
  role: UserRole;
}

export interface UserStatusUpdatePayload {
  is_active: boolean;
}

export interface PurgeOrdersPayload {
  before_date: string;
  confirm_phrase: string;
}

export interface PurgeOrdersResponse {
  deleted_orders: number;
  before_date: string;
  message: string;
}

export interface AuditLogEntry {
  id: number;
  actor_username: string;
  actor_role: string;
  action: string;
  target_type: string;
  target_id?: string | null;
  details?: string | null;
  created_at: string;
}