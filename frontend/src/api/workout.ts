const API_URL = 'http://localhost:3000';

function authHeaders() {
  const token = localStorage.getItem('accessToken');

  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function createWorkout(name: string) {
  const response = await fetch(`${API_URL}/workout`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ name }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to create workout');
  }

  return data;
}

export async function updateWorkout(
  workoutId: number,
  name: string,
) {
  const response = await fetch(
    `${API_URL}/workout/${workoutId}`,
    {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ name }),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to update workout');
  }

  return data;
}

export async function createExercise(
  workoutId: number,
  name: string,
) {
  const response = await fetch(
    `${API_URL}/workout/${workoutId}/exercise`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ name }),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to create exercise');
  }

  return data;
}

export async function updateExercise(
  workoutId: number,
  exerciseId: number,
  name: string,
) {
  const response = await fetch(
    `${API_URL}/workout/${workoutId}/exercise/${exerciseId}`,
    {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ name }),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Failed to update exercise');
  }

  return data;
}

export async function deleteExercise(
  workoutId: number,
  exerciseId: number,
) {
  const token = localStorage.getItem('accessToken');

  const response = await fetch(
    `${API_URL}/workout/${workoutId}/exercise/${exerciseId}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || 'Failed to delete exercise',
    );
  }

  return data;
}

export async function deleteWorkout(workoutId: number) {
  const token = localStorage.getItem('accessToken');

  const response = await fetch(
    `${API_URL}/workout/${workoutId}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || 'Failed to delete workout',
    );
  }

  return data;
}

export async function getWorkouts() {
  const token = localStorage.getItem('accessToken');

  const response = await fetch(
    'http://localhost:3000/workout',
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || 'Failed to get workouts',
    );
  }

  return data;
  
}
export async function createWorkoutSession(
  workoutId: number,
) {
  const response = await fetch(
    `${API_URL}/workout/${workoutId}/session`,
    {
      method: 'POST',
      headers: authHeaders(),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || 'Failed to create workout session',
    );
  }

  return data;
}
export async function createSet(
  workoutId: number,
  sessionId: number,
  exerciseId: number,
  weight: number,
  reps: number,
) {
  const response = await fetch(
    `${API_URL}/workout/${workoutId}/session/${sessionId}/exercise/${exerciseId}/set`,
    {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        weight,
        reps,
      }),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || 'Failed to create set',
    );
  }

  return data;
}
export async function updateSet(
  workoutId: number,
  exerciseId: number,
  setId: number,
  weight: number,
  reps: number,
) {
  const response = await fetch(
    `${API_URL}/workout/${workoutId}/exercise/${exerciseId}/set/${setId}`,
    {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({
        weight,
        reps,
      }),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || 'Failed to update set',
    );
  }

  return data;
}

export async function deleteSet(
  workoutId: number,
  exerciseId: number,
  setId: number,
) {
  const response = await fetch(
    `${API_URL}/workout/${workoutId}/exercise/${exerciseId}/set/${setId}`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || 'Failed to delete set',
    );
  }

  return data;
}