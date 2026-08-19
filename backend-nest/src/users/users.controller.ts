import {
  Controller,
  Get,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('search')
  searchUsers(
    @Request() req: any,
    @Query('username') username: string,
  ) {
    return this.usersService.searchUsers(
      username,
      req.user.userId,
    );
  }
}