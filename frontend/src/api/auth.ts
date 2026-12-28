import { request } from './client';
import { RegisterRequest, RegisterResponse, TokenResponse } from '../types/auth';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

export const authApi = {
  register: async (data: RegisterRequest): Promise<RegisterResponse> => {
    return request<RegisterResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
      skipAuthRedirect: true,
    });
  },

  login: async (email: string, password: string, rememberMe: boolean = true): Promise<TokenResponse> => {
    // OAuth2PasswordRequestForm requires application/x-www-form-urlencoded with 'username' and 'password'
    const formData = new URLSearchParams();
    formData.append('username', email);
    formData.append('password', password);
    formData.append('remember_me', String(rememberMe));

    return request<TokenResponse>('/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
      skipAuthRedirect: true,
    });
  },

  me: async (): Promise<AuthUser> => {
    return request<AuthUser>('/auth/me');
  },

  changePassword: async (current_password: string, new_password: string): Promise<{ message: string }> => {
    return request<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    });
  },

  forgotPassword: async (email: string): Promise<{ message: string }> => {
    return request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
      skipAuthRedirect: true,
    });
  },

  resetPassword: async (token: string, new_password: string): Promise<{ message: string }> => {
    return request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, new_password }),
      skipAuthRedirect: true,
    });
  },

  deleteAccount: async (): Promise<void> => {
    await request<void>('/auth/account', { method: 'DELETE' });
  },

  logout: async (): Promise<void> => {
    await request<void>('/auth/logout', { method: 'POST', skipAuthRedirect: true });
  },
};
