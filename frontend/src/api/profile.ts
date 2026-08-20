const API_URL = import.meta.env.VITE_API_URL;

export async function updateProfile(displayName: string) {
  const accessToken = localStorage.getItem('accessToken');

  const response = await fetch(`${API_URL}/profile`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    credentials: 'include',
    body: JSON.stringify({
      displayName,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to update profile');
  }

  return data;
}

export async function getProfile(userId: number) {
  const accessToken = localStorage.getItem('accessToken');

  const response = await fetch(`${API_URL}/profile/${userId}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    credentials: 'include',
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to get profile');
  }

  return data;
}


export async function uploadProfileImage(file: File) {
  const token = localStorage.getItem('accessToken');

  const formData = new FormData();
  formData.append('image', file);

  const response = await fetch(`${API_URL}/profile/image`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || 'Failed to upload profile image',
    );
  }

  return data;
}

export function getProfileImageUrl(userId: number) {
  return `${API_URL}/profile/${userId}/image`;
}

// =========================
// PRESENCE (online status)
// =========================

/**
 * Pings the backend to mark this user as recently active. Call this
 * on a timer (e.g. every 60s) while the app is open -- friends see
 * you as "online" as long as your lastActiveAt is recent (see
 * ONLINE_THRESHOLD_MS in friends.service.ts). Errors are swallowed by
 * the caller (Profile1.tsx) since a missed heartbeat isn't worth
 * surfacing to the user.
 */
export async function sendHeartbeat() {
  const token = localStorage.getItem('accessToken');

  const response = await fetch(`${API_URL}/profile/heartbeat`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    credentials: 'include',
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || 'Failed to send heartbeat',
    );
  }

  return data;
}

// =========================
// PERSONAL RECORDS (PR)
// =========================

export type PersonalRecord = {
  id: number;
  exerciseName: string;
  weight: number;
  unit: string;
  reps: number;
  slot: number;
};

export async function getPersonalRecords(): Promise<PersonalRecord[]> {
  const token = localStorage.getItem('accessToken');

  const response = await fetch(`${API_URL}/profile/pr`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    credentials: 'include',
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || 'Failed to get personal records',
    );
  }

  return data;
}

export async function createPersonalRecord(
  exerciseName: string,
  weight: number,
  unit: 'kg' | 'lb',
  reps: number,
): Promise<PersonalRecord> {
  const token = localStorage.getItem('accessToken');

  const response = await fetch(`${API_URL}/profile/pr`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    credentials: 'include',
    body: JSON.stringify({
      exerciseName,
      weight,
      unit,
      reps,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || 'Failed to create personal record',
    );
  }

  return data;
}

export async function deletePersonalRecord(prId: number) {
  const token = localStorage.getItem('accessToken');

  const response = await fetch(`${API_URL}/profile/pr/${prId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    credentials: 'include',
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || 'Failed to delete personal record',
    );
  }

  return data;
}

// =========================
// GALLERY
// =========================

export type GalleryPost = {
  id: number;
  mimeType: string;
  createdAt: string;
};

/**
 * NOTE: this replaces the old no-arg getGallery(), which hit
 * `/profile/gallery` and relied on the backend inferring the user
 * from the auth token. Profile1.tsx calls this with an explicit
 * userId (matching getProfile/getProfileImageUrl's pattern), so the
 * endpoint here targets /profile/{userId}/gallery instead.
 * If your backend route is actually the token-based one, let me
 * know and I'll switch this back and update the caller instead.
 */
export async function getGalleryPosts(
  userId: number,
): Promise<GalleryPost[]> {
  const token = localStorage.getItem('accessToken');

  const response = await fetch(
    `${API_URL}/profile/${userId}/gallery`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      credentials: 'include',
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || 'Failed to get gallery',
    );
  }

  return data;
}

export async function uploadGalleryImage(file: File) {
  const token = localStorage.getItem('accessToken');

  const formData = new FormData();
  formData.append('image', file);

  const response = await fetch(`${API_URL}/profile/gallery`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    credentials: 'include',
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || 'Failed to upload gallery image',
    );
  }

  return data;
}

export function getGalleryImageUrl(
  userId: number,
  imageId: number,
) {
  return `${API_URL}/profile/${userId}/gallery/${imageId}`;
}

/**
 * Fetches a single gallery image as a Blob (rather than returning a
 * bare URL) because the endpoint requires the Authorization header --
 * a plain <img src="..."> can't attach that header, so Profile1.tsx
 * fetches the blob and turns it into an object URL instead.
 */
export async function getGalleryImage(
  userId: number,
  postId: number,
): Promise<Blob> {
  const token = localStorage.getItem('accessToken');

  const response = await fetch(
    `${API_URL}/profile/${userId}/gallery/${postId}/image`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      credentials: 'include',
    },
  );

  if (!response.ok) {
    throw new Error('Failed to get gallery image');
  }

  return response.blob();
}

export async function deleteGalleryImage(postId: number) {
  const token = localStorage.getItem('accessToken');

  const response = await fetch(
    `${API_URL}/profile/gallery/${postId}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      credentials: 'include',
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || 'Failed to delete gallery image',
    );
  }

  return data;
}
