import {
  Controller,
  Post,
  Get,
  Param,
  Request,
  UseGuards,
  Query
} from '@nestjs/common';
import { FriendsService } from './friends.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Patch } from '@nestjs/common';

@Controller('friends')
export class FriendsController {
  constructor(
    private readonly friendsService: FriendsService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('request/:userId')
  sendFriendRequest(
    @Param('userId') userId: string,
    @Request() req: any,
  ) {
    return this.friendsService.sendFriendRequest(
      req.user.userId,
      Number(userId),
    );
  }
  @UseGuards(JwtAuthGuard)
@Get('requests')
getPendingRequests(@Request() req: any) {
  return this.friendsService.getPendingRequests(
    req.user.userId,
  );
}
@UseGuards(JwtAuthGuard)
@Patch('request/:requestId/accept')
acceptFriendRequest(
  @Param('requestId') requestId: string,
  @Request() req: any,
) {
  return this.friendsService.acceptFriendRequest(
    Number(requestId),
    req.user.userId,
  );
}
@UseGuards(JwtAuthGuard)
@Patch('request/:requestId/reject')
rejectFriendRequest(
  @Param('requestId') requestId: string,
  @Request() req: any,
) {
  return this.friendsService.rejectFriendRequest(
    Number(requestId),
    req.user.userId,
  );
}
@UseGuards(JwtAuthGuard)
@Get()
getFriends(@Request() req: any) {
  return this.friendsService.getFriends(
    req.user.userId,
  );
}
@UseGuards(JwtAuthGuard)
@Patch(':friendshipId/remove')
removeFriend(
  @Param('friendshipId') friendshipId: string,
  @Request() req: any,
) {
  return this.friendsService.removeFriend(
    Number(friendshipId),
    req.user.userId,
  );
}
@UseGuards(JwtAuthGuard)
@Get('search')
searchUsers(
  @Request() req: any,
  @Query('username') username: string,
) {
  return this.friendsService.searchUsers(
    username,
    req.user.userId,
  );
}
@UseGuards(JwtAuthGuard)
@Get(':userId/profile')
getFriendProfile(
  @Param('userId') userId: string,
  @Request() req: any,
) {
  return this.friendsService.getFriendProfile(
    Number(userId),
    req.user.userId,
  );
}

@UseGuards(JwtAuthGuard)
@Get('requests/count')
getPendingRequestCount(@Request() req: any) {
  return this.friendsService.getPendingRequestCount(req.user.userId);
}
}