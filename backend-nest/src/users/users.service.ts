import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async searchUsers(username: string, currentUserId: number) {
  const search = username.trim();
  if (!search) return [];

  const users = await this.prisma.user.findMany({
    where: {
      username: { contains: search, mode: 'insensitive' },
      id: { not: currentUserId },
    },
    select: {
      id: true,
      username: true,
      displayName: true,
      profileImageMimeType: true,
    },
    take: 20,
  });

  const relationships = await this.prisma.friendship.findMany({
    where: {
      OR: [
        { requesterId: currentUserId, receiverId: { in: users.map((u) => u.id) } },
        { receiverId: currentUserId, requesterId: { in: users.map((u) => u.id) } },
      ],
    },
  });

  return users
    .map((user) => {
      const friendship = relationships.find(
        (f) => f.requesterId === user.id || f.receiverId === user.id,
      );

      let relationship = 'NONE';
      if (friendship) {
        if (friendship.status === 'ACCEPTED') relationship = 'FRIEND';
        else if (friendship.status === 'PENDING' && friendship.requesterId === currentUserId)
          relationship = 'REQUEST_SENT';
        else if (friendship.status === 'PENDING' && friendship.receiverId === currentUserId)
          relationship = 'REQUEST_RECEIVED';
      }

      return {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        hasProfileImage: user.profileImageMimeType !== null,
        relationship,
      };
    })
    // "search users (not friends with)" -- exclude already-accepted friends,
    // since that list belongs to the Friends-tab search instead.
    .filter((user) => user.relationship !== 'FRIEND');
}
}