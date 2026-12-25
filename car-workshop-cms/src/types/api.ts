/** Laravel API envelope types shared by every portal (api-contract-business-rules.md §3). */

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
