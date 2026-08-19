import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateWorkoutDto } from './dto/update-workout.dto';
import { CreateExerciseDto } from './dto/create-exercise.dto';
import { CreateSetDto } from './dto/create-set.dto';
import { UpdateExerciseDto } from './dto/update-exercise.dto';
import { UpdateSetDto } from './dto/update-set.dto';


@Injectable()
export class WorkoutService {
  constructor(private readonly prisma: PrismaService) {}

  async createWorkout(userId: number, name: string) {
    return this.prisma.workout.create({
      data: {
        name,
        userId,
      },
    });
  }
async updateWorkout(
  workoutId: number,
  userId: number,
  data: UpdateWorkoutDto,
) {
  const workout = await this.prisma.workout.findUnique({
    where: {
      id: workoutId,
    },
  });

  if (!workout) {
    throw new NotFoundException('Workout not found');
  }

  if (workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this workout',
    );
  }

  return this.prisma.workout.update({
    where: {
      id: workoutId,
    },
    data,
  });
}
async deleteWorkout(workoutId: number, userId: number) {
  const workout = await this.prisma.workout.findUnique({
    where: {
      id: workoutId,
      userId,
    },
  });

  if (!workout) {
    throw new NotFoundException('Workout not found');
  }

  if (workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this workout',
    );
  }

  return this.prisma.workout.delete({
    where: {
      id: workoutId,
    },
  });
}
async createExercise(
  workoutId: number,
  userId: number,
  data: CreateExerciseDto,
) {
  const workout = await this.prisma.workout.findUnique({
    where: {
      id: workoutId,
    },
  });

  if (!workout) {
    throw new NotFoundException('Workout not found');
  }

  if (workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this workout',
    );
  }

  return this.prisma.exercise.create({
    data: {
      name: data.name,
      workoutId: workoutId,
    },
  });
}
async createSet(
   workoutId: number,
  sessionId: number,
  exerciseId: number,
  userId: number,
  data: CreateSetDto,
) {
  const exercise = await this.prisma.exercise.findUnique({
    where: {
      id: exerciseId,
    },
    include: {
      workout: true,
    },
  });

  if (!exercise) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workoutId !== workoutId) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this workout',
    );
  }
  const session = await this.prisma.workoutSession.findFirst({
  where: {
    id: sessionId,
    workoutId,
    workout: {
      userId,
    },
  },
});

if (!session) {
  throw new NotFoundException('Workout session not found');
}

  // Save the new set
  //
  // NOTE: this used to also look up a `profilePr` row keyed on
  // `userId_exerciseId` and auto-bump it if the new set was a new
  // best. That relationship no longer exists -- profilePr entries
  // are now freestanding (typed-in name/weight/unit/reps, showcased
  // via the PR tab), completely decoupled from logged workout sets,
  // so there's nothing to sync here anymore.
  const newSet = await this.prisma.workoutSet.create({
    data: {
      weight: data.weight,
      reps: data.reps,
      exerciseId,
      sessionId,
    },
  });

  return newSet;
}

async getSets(
  workoutId: number,
  exerciseId: number,
  userId: number,
) {
  const exercise = await this.prisma.exercise.findUnique({
    where: {
      id: exerciseId,
    },
    include: {
      workout: true,
    },
  });

  if (!exercise) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workoutId !== workoutId) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this exercise',
    );
  }

  return this.prisma.workoutSet.findMany({
    where: {
      exerciseId,
    },
  });
}
async getWorkout(workoutId: number, userId: number) {
  const workout = await this.prisma.workout.findUnique({
    where: {
      id: workoutId,
    },
    include: {
      exercises: {
        include: {
          sets:{
            orderBy: {
              createdAt: 'asc',
            },
          }
        },
      },
    },
  });

  if (!workout) {
    throw new NotFoundException('Workout not found');
  }

  if (workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this workout',
    );
  }

  return workout;
}
async getMyWorkouts(userId: number) {
  return this.prisma.workout.findMany({
    where: {
      userId,
    },
    include: {
      exercises: {
        include: {
          sets:{
            orderBy: {
              createdAt: 'asc',
            },
          }
        },
      },
    },
  });
}
async getExercises(
  workoutId: number,
  userId: number,
) {
  const workout = await this.prisma.workout.findUnique({
    where: {
      id: workoutId,
    },
  });

  if (!workout) {
    throw new NotFoundException('Workout not found');
  }

  if (workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this workout',
    );
  }

  return this.prisma.exercise.findMany({
    where: {
      workoutId,
    },
    include: {
      sets: true,
    },
  });
}
async updateExercise(
  workoutId: number,
  exerciseId: number,
  userId: number,
  data: UpdateExerciseDto,
) {
  const exercise = await this.prisma.exercise.findUnique({
    where: {
      id: exerciseId,
    },
    include: {
      workout: true,
    },
  });

  if (!exercise) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workoutId !== workoutId) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this exercise',
    );
  }

  return this.prisma.exercise.update({
    where: {
      id: exerciseId,
    },
    data,
  });
}
async deleteExercise(
  workoutId: number,
  exerciseId: number,
  userId: number,
) {
  const exercise = await this.prisma.exercise.findUnique({
    where: {
      id: exerciseId,
    },
    include: {
      workout: true,
    },
  });

  if (!exercise) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workoutId !== workoutId) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this exercise',
    );
  }

  return this.prisma.exercise.delete({
    where: {
      id: exerciseId,
    },
  });
}
async updateSet(
  workoutId: number,
  exerciseId: number,
  setId: number,
  userId: number,
  data: UpdateSetDto,
) {
  const set = await this.prisma.workoutSet.findUnique({
    where: {
      id: setId,
    },
    include: {
      exercise: {
        include: {
          workout: true,
        },
      },
    },
  });

  if (!set) {
    throw new NotFoundException('Set not found');
  }

  if (set.exerciseId !== exerciseId) {
    throw new NotFoundException('Set not found');
  }

  if (set.exercise.workoutId !== workoutId) {
    throw new NotFoundException('Set not found');
  }

  if (set.exercise.workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this set',
    );
  }

  return this.prisma.workoutSet.update({
    where: {
      id: setId,
    },
    data,
  });
}
async deleteSet(
  workoutId: number,
  exerciseId: number,
  setId: number,
  userId: number,
) {
  const set = await this.prisma.workoutSet.findUnique({
    where: {
      id: setId,
    },
    include: {
      exercise: {
        include: {
          workout: true,
        },
      },
    },
  });

  if (!set) {
    throw new NotFoundException('Set not found');
  }

  if (set.exerciseId !== exerciseId) {
    throw new NotFoundException('Set not found');
  }

  if (set.exercise.workoutId !== workoutId) {
    throw new NotFoundException('Set not found');
  }

  if (set.exercise.workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this set',
    );
  }

  return this.prisma.workoutSet.delete({
    where: {
      id: setId,
    },
  });
}
async getExercisePR(
  workoutId: number,
  exerciseId: number,
  userId: number,
) {
  const exercise = await this.prisma.exercise.findUnique({
    where: {
      id: exerciseId,
    },
    include: {
      workout: true,
      sets: true,
    },
  });

  if (!exercise) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workoutId !== workoutId) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this exercise',
    );
  }

  if (exercise.sets.length === 0) {
    return {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      personalRecord: null,
    };
  }

  const personalRecord = Math.max(
    ...exercise.sets.map((set) => set.weight),
  );

  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    personalRecord,
  };
}
async getExerciseProgress(
  workoutId: number,
  exerciseId: number,
  userId: number,
) {
  const exercise = await this.prisma.exercise.findUnique({
    where: {
      id: exerciseId,
    },
    include: {
      workout: true,
      sets: {
        orderBy: {
          createdAt: 'asc',
        },
      },
    },
  });

  if (!exercise) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workoutId !== workoutId) {
    throw new NotFoundException('Exercise not found');
  }

  if (exercise.workout.userId !== userId) {
    throw new ForbiddenException(
      'You do not have access to this exercise',
    );
  }

  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    history: exercise.sets,
  };
}
async createSession(
  workoutId: number,
  userId: number,
) {
  const workout = await this.prisma.workout.findFirst({
    where: {
      id: workoutId,
      userId,
    },
  });

  if (!workout) {
    throw new NotFoundException('Workout not found');
  }

  const session = await this.prisma.workoutSession.create({
    data: {
      workoutId,
    },
  });

  return session;
}
async getSessions(
  workoutId: number,
  userId: number,
) {
  const workout = await this.prisma.workout.findFirst({
    where: {
      id: workoutId,
      userId,
    },
  });

  if (!workout) {
    throw new NotFoundException('Workout not found');
  }

  return this.prisma.workoutSession.findMany({
    where: {
      workoutId,
    },
    include: {
      sets: {
        include: {
          exercise: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}
async getSessionComparison(
  workoutId: number,
  userId: number,
) {
  // Make sure the workout belongs to the logged-in user
  const workout = await this.prisma.workout.findFirst({
    where: {
      id: workoutId,
      userId,
    },
  });

  if (!workout) {
    throw new NotFoundException('Workout not found');
  }

  // Get the two most recent sessions
  const sessions = await this.prisma.workoutSession.findMany({
    where: {
      workoutId,
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: 2,
    include: {
      sets: {
        include: {
          exercise: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      },
    },
  });

  // No sessions yet
  if (sessions.length === 0) {
    return {
      previousSession: null,
      currentSession: null,
    };
  }

  // Only one session exists
  if (sessions.length === 1) {
    return {
      previousSession: null,
      currentSession: sessions[0],
    };
  }

  // findMany is newest first
  return {
    previousSession: sessions[1],
    currentSession: sessions[0],
  };
}
}