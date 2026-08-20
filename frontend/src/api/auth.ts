const API_URL = import.meta.env.VITE_API_URL;

export async function login(
  username: string,
  password: string,
) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      username,
      password,
    }),
  });

  const data = await response.json();
console.log('AUTH RESPONSE FROM BACKEND:', data);
  if (!response.ok) {
    throw new Error(data.message || 'Login failed');
  }

  return data;
}

/**
 * Exchanges the httpOnly refreshToken cookie (sent automatically via
 * credentials: 'include') for a fresh accessToken. The backend reads
 * the cookie itself (see AuthController.refresh) -- nothing needs to
 * be passed in the body here.
 */
export async function refresh(): Promise<{ accessToken: string }> {
  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to refresh session');
  }

  return data;
}

export async function logout() {
  const response = await fetch(`${API_URL}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Logout failed');
  }

  return data;
}
export async function register(
  username: string,
  password: string,
) {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      username,
      password,
    }),
  });

  const data = await response.json();

  console.log('REGISTER RESPONSE FROM BACKEND:', data);

  if (!response.ok) {
    throw new Error(data.message || 'Registration failed');
  }

  return data;
}