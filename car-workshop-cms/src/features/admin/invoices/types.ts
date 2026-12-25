export type PaginationMeta = {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
};

export type ApiListResponse<T> = {
  success: boolean;
  message?: string;
  data: T[];
  meta?: PaginationMeta;
};

export type ApiResourceResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type InvoiceItem = {
  id: number;
  repair_item_id: number;
  description: string;
  quantity: number;
  unit_price: string;
  line_total: string;
};

export type InvoiceRecord = {
  id: number;
  invoice_number: string;
  status: "issued" | string;
  subtotal: string;
  total: string;
  issued_at: string | null;
  repair_order?: {
    id: number;
    code: string;
    status: string;
    vehicle?: {
      id: number;
      license_plate: string;
      brand: string;
      model: string;
    } | null;
    owner?: {
      id: number;
      name: string;
      email: string;
    } | null;
  } | null;
  items?: InvoiceItem[];
};
