const API_URL = import.meta.env.VITE_API_URL;

function authHeaders() {
  const token = localStorage.getItem('accessToken');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export type FriendResult = {
  id: number;
  username: string;
  displayName: string | null;
  hasProfileImage: boolean;
  relationship: 'FRIEND' | 'NONE' | 'REQUEST_SENT' | 'REQUEST_RECEIVED';
  friendshipId?: number;
};

export type FriendRequest = {
  id: number; // friendship id
  status: string;
  createdAt: string;
  requester: {
    id: number;
    username: string;
    displayName: string | null;
  };
};

async function handle(response: Response) {
  const data = await response.json();
  if (!response.ok) {
    throw new Error(
      Array.isArray(data.message) ? data.message.join(', ') : data.message || 'Request failed',
    );
  }
  return data;
}

export async function sendFriendRequest(userId: number) {
  const res = await fetch(`${API_URL}/friends/request/${userId}`, {
    method: 'POST',
    headers: authHeaders(),
  });
  return handle(res);
}

export async function getPendingRequests(): Promise<FriendRequest[]> {
  const res = await fetch(`${API_URL}/friends/requests`, {
    method: 'GET',
    headers: authHeaders(),
  });
  return handle(res);
}

export async function getPendingRequestCount(): Promise<number> {
  const res = await fetch(`${API_URL}/friends/requests/count`, {
    method: 'GET',
    headers: authHeaders(),
  });
  return handle(res);
}

export async function acceptFriendRequest(requestId: number) {
  const res = await fetch(`${API_URL}/friends/request/${requestId}/accept`, {
    method: 'PATCH',
    headers: authHeaders(),
  });
  return handle(res);
}

export async function rejectFriendRequest(requestId: number) {
  const res = await fetch(`${API_URL}/friends/request/${requestId}/reject`, {
    method: 'PATCH',
    headers: authHeaders(),
  });
  return handle(res);
}

export async function getFriends(): Promise<FriendResult[]> {
  const res = await fetch(`${API_URL}/friends`, {
    method: 'GET',
    headers: authHeaders(),
  });
  return handle(res);
}

export async function removeFriend(friendshipId: number) {
  const res = await fetch(`${API_URL}/friends/${friendshipId}/remove`, {
    method: 'PATCH',
    headers: authHeaders(),
  });
  return handle(res);
}

export async function searchFriends(username: string): Promise<FriendResult[]> {
  const res = await fetch(
    `${API_URL}/friends/search?username=${encodeURIComponent(username)}`,
    { method: 'GET', headers: authHeaders() },
  );
  return handle(res);
}

export async function getFriendProfile(userId: number) {
  const res = await fetch(`${API_URL}/friends/${userId}/profile`, {
    method: 'GET',
    headers: authHeaders(),
  });
  return handle(res);
}