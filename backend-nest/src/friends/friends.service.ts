import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// A user counts as "online" if their lastActiveAt (bumped by the
// frontend's periodic heartbeat -- see sendHeartbeat() in
// api/profile.ts) falls within this window. No websockets/live
// presence tracking, just a recency check.
const ONLINE_THRESHOLD_MS = 2 * 60 * 1000; // 2 minutes

function isUserOnline(lastActiveAt: Date): boolean {
  return Date.now() - lastActiveAt.getTime() < ONLINE_THRESHOLD_MS;
}

@Injectable()
export class FriendsService {
  constructor(private readonly prisma: PrismaService) {}

  async sendFriendRequest(
    requesterId: number,
    receiverId: number,
  ) {
    if (requesterId === receiverId) {
      throw new ForbiddenException(
        'You cannot send a friend request to yourself',
      );
    }

    const receiver = await this.prisma.user.findUnique({
      where: {
        id: receiverId,
      },
    });

    if (!receiver) {
      throw new NotFoundException('User not found');
    }

    const existingFriendship =
      await this.prisma.friendship.findFirst({
        where: {
          OR: [
            {
              requesterId,
              receiverId,
            },
            {
              requesterId: receiverId,
              receiverId: requesterId,
            },
          ],
        },
      });

    if (existingFriendship) {
      throw new ConflictException(
        'Friend request or friendship already exists',
      );
    }

    return this.prisma.friendship.create({
      data: {
        requesterId,
        receiverId,
      },
    });
  }
  async getPendingRequests(userId: number) {
  return this.prisma.friendship.findMany({
    where: {
      receiverId: userId,
      status: 'PENDING',
    },
    include: {
      requester: {
        select: {
          id: true,
          username: true,
          displayName: true,
        },
      },
    },
  });
}
async acceptFriendRequest(
  requestId: number,
  userId: number,
) {
  const request = await this.prisma.friendship.findUnique({
    where: {
      id: requestId,
    },
  });

  if (!request) {
    throw new NotFoundException('Friend request not found');
  }

  if (request.receiverId !== userId) {
    throw new ForbiddenException(
      'You can only accept friend requests sent to you',
    );
  }

  if (request.status !== 'PENDING') {
    throw new ConflictException(
      'This friend request has already been processed',
    );
  }

  return this.prisma.friendship.update({
    where: {
      id: requestId,
    },
    data: {
      status: 'ACCEPTED',
    },
  });
}
async rejectFriendRequest(
  requestId: number,
  userId: number,
) {
  const request = await this.prisma.friendship.findUnique({
    where: {
      id: requestId,
    },
  });

  if (!request) {
    throw new NotFoundException('Friend request not found');
  }

  if (request.receiverId !== userId) {
    throw new ForbiddenException(
      'You can only reject friend requests sent to you',
    );
  }

  if (request.status !== 'PENDING') {
    throw new ConflictException(
      'Friend request is not pending',
    );
  }

  return this.prisma.friendship.update({
    where: {
      id: requestId,
    },
    data: {
      status: 'REJECTED',
    },
  });
}
async getFriends(userId: number) {
  const friendships = await this.prisma.friendship.findMany({
    where: {
      status: 'ACCEPTED',
      OR: [
        {
          requesterId: userId,
        },
        {
          receiverId: userId,
        },
      ],
    },
    include: {
      requester: {
  select: {
    id: true,
    username: true,
    displayName: true,
    profileImageMimeType: true,
    lastActiveAt: true,
  },
},
receiver: {
  select: {
    id: true,
    username: true,
    displayName: true,
    profileImageMimeType: true,
    lastActiveAt: true,
  },
},
    },
  });

  return friendships.map((friendship) => {
  const friend =
    friendship.requesterId === userId
      ? friendship.receiver
      : friendship.requester;

  return {
    friendshipId: friendship.id,
    id: friend.id,
    username: friend.username,
    displayName: friend.displayName,
    hasProfileImage: friend.profileImageMimeType !== null,
    isOnline: isUserOnline(friend.lastActiveAt),
  };
});
}
async removeFriend(
  friendshipId: number,
  userId: number,
) {
  const friendship = await this.prisma.friendship.findUnique({
    where: {
      id: friendshipId,
    },
  });

  if (!friendship) {
    throw new NotFoundException('Friendship not found');
  }

  if (
    friendship.requesterId !== userId &&
    friendship.receiverId !== userId
  ) {
    throw new ForbiddenException(
      'You can only remove your own friendships',
    );
  }

  if (friendship.status !== 'ACCEPTED') {
    throw new ConflictException(
      'This is not an active friendship',
    );
  }

  return this.prisma.friendship.delete({
    where: {
      id: friendshipId,
    },
  });
}
async searchUsers(
  username: string,
  currentUserId: number,
) {
  const search = username.trim();

  if (!search) {
    return [];
  }

  const friendships =
    await this.prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: currentUserId },
          { receiverId: currentUserId },
        ],
      },
      include: {
        requester: {
          select: {
            id: true,
            username: true,
            displayName: true,
            profileImageMimeType: true,
            lastActiveAt: true,
          },
        },
        receiver: {
          select: {
            id: true,
            username: true,
            displayName: true,
            profileImageMimeType: true,
            lastActiveAt: true,
          },
        },
      },
    });

  const friends = friendships.map((friendship) =>
    friendship.requesterId === currentUserId
      ? friendship.receiver
      : friendship.requester,
  );

  return friends
    .filter((friend) =>
      friend.username.toLowerCase().includes(search.toLowerCase()) ||
      (friend.displayName ?? '')
        .toLowerCase()
        .includes(search.toLowerCase()),
    )
    .map((friend) => ({
      id: friend.id,
      username: friend.username,
      displayName: friend.displayName,
      hasProfileImage: friend.profileImageMimeType !== null,
      isOnline: isUserOnline(friend.lastActiveAt),
      relationship: 'FRIEND' as const,
    }));
}

async getPendingRequestCount(userId: number) {
  return this.prisma.friendship.count({
    where: {
      receiverId: userId,
      status: 'PENDING',
    },
  });
}

async getFriendProfile(
  targetUserId: number,
  currentUserId: number,
) {
  const friendship = await this.prisma.friendship.findFirst({
    where: {
      status: 'ACCEPTED',
      OR: [
        { requesterId: currentUserId, receiverId: targetUserId },
        { requesterId: targetUserId, receiverId: currentUserId },
      ],
    },
  });

  if (!friendship) {
    throw new NotFoundException('Friend not found');
  }

  const user = await this.prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      username: true,
      displayName: true,
      bio: true,
      profileImageMimeType: true,
      createdAt: true,
      isVerified: true,
      lastActiveAt: true,

      profilePrs: {
        select: {
          id: true,
          exerciseName: true,
          weight: true,
          unit: true,
          reps: true,
          slot: true,
        },
        orderBy: { slot: 'asc' },
      },

      workouts: {
        select: {
          id: true,
          name: true,
          exercises: { select: { id: true, name: true } },
        },
      },

      galleryPosts: {
        select: { id: true, mimeType: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!user) {
    throw new NotFoundException('User not found');
  }

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    profileImageMimeType: user.profileImageMimeType,
    createdAt: user.createdAt,
    isVerified: user.isVerified,
    isOnline: isUserOnline(user.lastActiveAt),
    friendshipId: friendship.id,

    prs: user.profilePrs.map((pr) => ({
      id: pr.id,
      exerciseName: pr.exerciseName,
      weight: pr.weight,
      unit: pr.unit,
      reps: pr.reps,
      slot: pr.slot,
    })),

    workouts: user.workouts.map((workout) => ({
      id: workout.id,
      name: workout.name,
      exercises: workout.exercises.map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
      })),
    })),

    galleryPosts: user.galleryPosts,
  };
}
}
