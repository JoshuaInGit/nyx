import { Body, Controller, Post, Request, Get, Param, Patch, Delete, UseGuards} from '@nestjs/common';
import { WorkoutService } from './workout.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { CreateWorkoutDto } from './dto/create-workout.dto';
import { UpdateWorkoutDto } from './dto/update-workout.dto';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/auth-user.interface';
import { CreateExerciseDto } from './dto/create-exercise.dto';
import { CreateSetDto } from './dto/create-set.dto';
import { UpdateExerciseDto } from './dto/update-exercise.dto';
import { UpdateSetDto } from './dto/update-set.dto';

@Controller('workout')
export class WorkoutController {
  constructor(
    private readonly workoutService: WorkoutService,
  ) {}

  @Post()
  createWorkout(
    @Body() body: CreateWorkoutDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.workoutService.createWorkout(
      user.userId,
      body.name,
    );
  }

  @Get()
getMyWorkouts(@CurrentUser() user: AuthUser) {
  return this.workoutService.getMyWorkouts(
    user.userId,
  );
}

@Patch(':id')
updateWorkout(
  @Param('id') id: string,
  @Body() body: UpdateWorkoutDto,
  @CurrentUser() user: AuthUser
) {
  return this.workoutService.updateWorkout(
    Number(id),
    user.userId,
    body,
  );
}

@Delete(':id')
deleteWorkout(
  @Param('id') id: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.deleteWorkout(
    Number(id),
   user.userId,
  );
}
@Post(':workoutId/exercise')
createExercise(
  @Param('workoutId') workoutId: string,
  @Body() body: CreateExerciseDto,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.createExercise(
    Number(workoutId),
    user.userId,
    body,
  );
}
@Post(':workoutId/session/:sessionId/exercise/:exerciseId/set')
createSet(
  @Param('workoutId') workoutId: string,
  @Param('sessionId') sessionId: string,
  @Param('exerciseId') exerciseId: string,
  @Body() body: CreateSetDto,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.createSet(
    Number(workoutId),
    Number(sessionId),
    Number(exerciseId),
    user.userId,
    body,
  );
}
@Get(':id')
getWorkout(
  @Param('id') id: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.getWorkout(
    Number(id),
    user.userId,
  );
}
@Get(':workoutId/exercise')
getExercises(
  @Param('workoutId') workoutId: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.getExercises(
    Number(workoutId),
    user.userId,
  );
}
@Patch(':workoutId/exercise/:exerciseId')
updateExercise(
  @Param('workoutId') workoutId: string,
  @Param('exerciseId') exerciseId: string,
  @Body() body: UpdateExerciseDto,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.updateExercise(
    Number(workoutId),
    Number(exerciseId),
    user.userId,
    body,
  );
}
@Delete(':workoutId/exercise/:exerciseId')
deleteExercise(
  @Param('workoutId') workoutId: string,
  @Param('exerciseId') exerciseId: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.deleteExercise(
    Number(workoutId),
    Number(exerciseId),
    user.userId,
  );
}
@Get(':workoutId/exercise/:exerciseId/set')
getSets(
  @Param('workoutId') workoutId: string,
  @Param('exerciseId') exerciseId: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.getSets(
    Number(workoutId),
    Number(exerciseId),
    user.userId,
  );
}
@Patch(':workoutId/exercise/:exerciseId/set/:setId')
updateSet(
  @Param('workoutId') workoutId: string,
  @Param('exerciseId') exerciseId: string,
  @Param('setId') setId: string,
  @Body() body: UpdateSetDto,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.updateSet(
    Number(workoutId),
    Number(exerciseId),
    Number(setId),
    user.userId,
    body,
  );
}
@Delete(':workoutId/exercise/:exerciseId/set/:setId')
deleteSet(
  @Param('workoutId') workoutId: string,
  @Param('exerciseId') exerciseId: string,
  @Param('setId') setId: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.deleteSet(
    Number(workoutId),
    Number(exerciseId),
    Number(setId),
    user.userId,
  );
}
@Get(':workoutId/exercise/:exerciseId/pr')
getExercisePR(
  @Param('workoutId') workoutId: string,
  @Param('exerciseId') exerciseId: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.getExercisePR(
    Number(workoutId),
    Number(exerciseId),
    user.userId,
  );
}
@Get(':workoutId/exercise/:exerciseId/progress')
getExerciseProgress(
  @Param('workoutId') workoutId: string,
  @Param('exerciseId') exerciseId: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.getExerciseProgress(
    Number(workoutId),
    Number(exerciseId),
    user.userId,
  );
}
@Post(':workoutId/session')
createSession(
  @Param('workoutId') workoutId: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.createSession(
    Number(workoutId),
    user.userId,
  );
}

@Get(':workoutId/session/comparison')
getSessionComparison(
  @Param('workoutId') workoutId: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.getSessionComparison(
    Number(workoutId),
    user.userId,
  );
}
@Get(':workoutId/session')
getSessions(
  @Param('workoutId') workoutId: string,
  @CurrentUser() user: AuthUser,
) {
  return this.workoutService.getSessions(
    Number(workoutId),
    user.userId,
  );
}
}