import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { PrismaService } from './prisma/prisma.service';
import { PrismaModule } from './prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';
import { ProfileModule } from './profile/profile.module';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { WorkoutModule } from './workout/workout.module';
import { FriendsModule } from './friends/friends.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
  ConfigModule.forRoot({
    isGlobal: true,
  }),
  AuthModule,
  PrismaModule,
  ProfileModule,
  WorkoutModule,
  FriendsModule,
  UsersModule,
],
  controllers: [AppController],
  providers: [AppService, PrismaService,
    {
      provide: APP_GUARD,
    useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
