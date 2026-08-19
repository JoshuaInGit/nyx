-- DropForeignKey
ALTER TABLE "exercise" DROP CONSTRAINT "exercise_workoutId_fkey";

-- DropForeignKey
ALTER TABLE "workoutSet" DROP CONSTRAINT "workoutSet_exerciseId_fkey";

-- AddForeignKey
ALTER TABLE "exercise" ADD CONSTRAINT "exercise_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "workout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workoutSet" ADD CONSTRAINT "workoutSet_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;
