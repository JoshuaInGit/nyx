import { Injectable, NotFoundException, ConflictException, ForbiddenException, } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';


@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: number) {
  const user = await this.prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      username: true,
      displayName: true,
      bio: true,
      createdAt: true,
      isVerified: true,

      workouts: {
        select: {
          id: true,
          name: true,
          exercises: {
            select: {
              id: true,
              name: true,
              sets: {
                select: {
                  weight: true,
                  reps: true,
                },
              },
            },
          },
        },
      },
    },
  });
  console.log('DATABASE USER:', user);

  if (!user) {
    throw new NotFoundException('User not found');
  }

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    createdAt: user.createdAt,
    isVerified: user.isVerified,

    workouts: user.workouts.map((workout) => ({
      id: workout.id,
      name: workout.name,
      exercises: workout.exercises.map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        personalRecord:
          exercise.sets.length > 0
            ? Math.max(...exercise.sets.map((set) => set.weight))
            : null,
      })),
    })),
  };
}
async updateProfile(userId: number, data: UpdateProfileDto) {
  return this.prisma.user.update({
    where: {
      id: userId,
    },
    data,
    select: {
      id: true,
      username: true,
      displayName: true,
      bio: true,
    },
  });
}
async uploadProfileImage(
  userId: number,
  image: Buffer,
  mimeType: string,
) {
  const imageData = new Uint8Array(image);

  return this.prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      profileImage: imageData,
      profileImageMimeType: mimeType,
    },
    select: {
      id: true,
      username: true,
      displayName: true,
    },
  });
}
async getProfileImage(userId: number) {
  const user = await this.prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      profileImage: true,
      profileImageMimeType: true,
    },
  });

  if (!user || !user.profileImage || !user.profileImageMimeType) {
    throw new NotFoundException('Profile image not found');
  }

  return {
    image: user.profileImage,
    mimeType: user.profileImageMimeType,
  };
}

// =========================
// PRESENCE (online status)
// =========================
//
// No websockets/live presence tracking -- the frontend calls this on
// a timer (see sendHeartbeat() in api/profile.ts) while the app is
// open. friends.service.ts derives isOnline by checking whether
// lastActiveAt is within a recent window (see ONLINE_THRESHOLD_MS).

async heartbeat(userId: number) {
  return this.prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      lastActiveAt: new Date(),
    },
    select: {
      id: true,
    },
  });
}

// =========================
// PROFILE PR (custom showcased personal records, max 5)
// =========================

async createPr(
  userId: number,
  exerciseName: string,
  weight: number,
  unit: string,
  reps: number,
) {
  const count = await this.prisma.profilePr.count({
    where: {
      userId,
    },
  });

  if (count >= 5) {
    throw new ConflictException(
      'You can showcase a maximum of 5 PRs',
    );
  }

  return this.prisma.profilePr.create({
    data: {
      userId,
      exerciseName: exerciseName.trim(),
      weight,
      unit,
      reps,
      slot: count + 1,
    },
  });
}

async getProfilePrs(userId: number) {
  return this.prisma.profilePr.findMany({
    where: {
      userId,
    },
    orderBy: {
      slot: 'asc',
    },
  });
}

async removePr(userId: number, prId: number) {
  const existingPr = await this.prisma.profilePr.findFirst({
    where: {
      id: prId,
      userId,
    },
  });

  if (!existingPr) {
    throw new NotFoundException('PR not found');
  }

  await this.prisma.profilePr.delete({
    where: {
      id: prId,
    },
  });

  // Reindex remaining PRs to stay contiguous (1..n) so pr1..pr5 image
  // slots never have gaps after a deletion. Ascending processing is
  // always collision-safe against the @@unique([userId, slot])
  // constraint since each target slot is always <= its current slot
  // and any slot it moves into was already vacated earlier in the loop.
  const remaining = await this.prisma.profilePr.findMany({
    where: {
      userId,
    },
    orderBy: {
      slot: 'asc',
    },
  });

  for (let i = 0; i < remaining.length; i++) {
    const desiredSlot = i + 1;

    if (remaining[i].slot !== desiredSlot) {
      await this.prisma.profilePr.update({
        where: {
          id: remaining[i].id,
        },
        data: {
          slot: desiredSlot,
        },
      });
    }
  }

  return {
    message: 'PR removed from profile',
  };
}

async uploadGalleryPost(
  userId: number,
  image: Buffer,
  mimeType: string,
) {
  const postCount = await this.prisma.galleryPost.count({
    where: {
      userId,
    },
  });

  if (postCount >= 3) {
    throw new ConflictException(
      'You can have a maximum of 3 gallery posts',
    );
  }

  const imageData = new Uint8Array(image);

  return this.prisma.galleryPost.create({
    data: {
      userId,
      image: imageData,
      mimeType,
    },
    select: {
      id: true,
      userId: true,
      mimeType: true,
      createdAt: true,
    },
  });
}
async getGalleryPosts(
  targetUserId: number,
  currentUserId: number,
) {
  // Allow users to view their own gallery
  if (targetUserId !== currentUserId) {
    const friendship = await this.prisma.friendship.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          {
            requesterId: currentUserId,
            receiverId: targetUserId,
          },
          {
            requesterId: targetUserId,
            receiverId: currentUserId,
          },
        ],
      },
    });

    if (!friendship) {
      throw new ForbiddenException(
        'You can only view your own gallery or a friend\'s gallery',
      );
    }
  }

  const user = await this.prisma.user.findUnique({
    where: {
      id: targetUserId,
    },
  });

  if (!user) {
    throw new NotFoundException('User not found');
  }

  return this.prisma.galleryPost.findMany({
    where: {
      userId: targetUserId,
    },
    select: {
      id: true,
      mimeType: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: 'asc',
    },
  });
}async deleteGalleryPost(userId: number, postId: number) {
  const post = await this.prisma.galleryPost.findFirst({
    where: {
      id: postId,
      userId,
    },
  });

  if (!post) {
    throw new NotFoundException('Gallery post not found');
  }

  await this.prisma.galleryPost.delete({
    where: {
      id: postId,
    },
  });

  return {
    message: 'Gallery post deleted',
  };
}
async getGalleryPostImage(
  targetUserId: number,
  postId: number,
  currentUserId: number,
) {
  // Allow users to view their own gallery images
  if (targetUserId !== currentUserId) {
    const friendship = await this.prisma.friendship.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          {
            requesterId: currentUserId,
            receiverId: targetUserId,
          },
          {
            requesterId: targetUserId,
            receiverId: currentUserId,
          },
        ],
      },
    });

    if (!friendship) {
      throw new ForbiddenException(
        'You can only view your own gallery or a friend\'s gallery',
      );
    }
  }

  const post = await this.prisma.galleryPost.findFirst({
    where: {
      id: postId,
      userId: targetUserId,
    },
    select: {
      image: true,
      mimeType: true,
    },
  });

  if (!post) {
    throw new NotFoundException(
      'Gallery post not found',
    );
  }

  return post;
}
}
