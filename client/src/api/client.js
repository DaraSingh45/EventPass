import axios from 'axios'

const TOKEN_KEY = 'eventpass_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

// One configured axios instance for the whole app.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
})

// Attach the login token to every request.
api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// If the server says our token is no longer valid, log out everywhere.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && tokenStore.get()) {
      tokenStore.clear()
      window.dispatchEvent(new Event('auth:expired'))
    }
    return Promise.reject(error)
  },
)

// Turns any API error into one sentence we can show to the user.
export function errorMessage(error) {
  if (error?.response?.data?.message) return error.response.data.message
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.'
  if (error?.request) return "Can't reach the server. Check that the API is running."
  return error?.message || 'Something went wrong'
}

// Field-level errors from express-validator: { email: 'Enter a valid email', ... }
export function fieldErrors(error) {
  const list = error?.response?.data?.errors || []
  return Object.fromEntries(list.map((e) => [e.field, e.message]))
}

export default api
