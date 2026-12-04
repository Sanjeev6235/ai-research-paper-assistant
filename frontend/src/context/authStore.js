import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api, { apiErrorMessage } from '../services/api';

export const useAuthStore = create(
  persist(
    (set, get) => {
      const authenticate = (path, fallback) => async (payload) => {
        set({ isLoading: true, error: null });
        try {
          const { data } = await api.post(path, payload);
          set({ user: data.user, token: data.token, isLoading: false });
          return data;
        } catch (err) {
          const msg = apiErrorMessage(err, fallback);
          set({ error: msg, isLoading: false });
          throw new Error(msg);
        }
      };

      return {
        user: null,
        token: null,
        isLoading: false,
        error: null,

        login: (email, password) => authenticate('/auth/login', 'Login failed')({ email, password }),
        register: (name, email, password) =>
          authenticate('/auth/register', 'Registration failed')({ name, email, password }),

        logout: () => set({ user: null, token: null, error: null }),

        updatePreferences: async (preferences) => {
          try {
            const { data } = await api.patch('/auth/preferences', preferences);
            set((state) => ({ user: { ...state.user, preferences: data.preferences } }));
            return true;
          } catch {
            return false;
          }
        },

        /** Refresh the cached user (e.g. preferences changed elsewhere). A revoked token is handled by the 401 interceptor. */
        initAuth: async () => {
          if (!get().token) return;
          try {
            const { data } = await api.get('/auth/me');
            set({ user: data.user });
          } catch {
            /* offline or expired — interceptor deals with 401 */
          }
        }
      };
    },
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, token: state.token })
    }
  )
);
