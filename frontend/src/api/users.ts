const API_URL = import.meta.env.VITE_API_URL;
import type { FriendResult } from './friends';

export async function searchUsers(username: string): Promise<FriendResult[]> {
  const token = localStorage.getItem('accessToken');

  const res = await fetch(
    `${API_URL}/users/search?username=${encodeURIComponent(username)}`,
    { method: 'GET', headers: { Authorization: `Bearer ${token}` } },
  );

  const data = await res.json();

  if (!res.ok) {
    throw new Error(
      Array.isArray(data.message) ? data.message.join(', ') : data.message || 'Search failed',
    );
  }

  return data;
}