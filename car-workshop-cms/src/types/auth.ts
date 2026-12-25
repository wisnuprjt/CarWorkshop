export type UserRole = "admin" | "car_owner" | "mechanic";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
  errors?: Record<string, string[]>;
}
