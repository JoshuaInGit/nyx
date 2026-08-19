import { ConflictException, Injectable, UnauthorizedException, } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { randomBytes } from 'crypto';

@Injectable()
export class AuthService {
    constructor(private readonly prisma: PrismaService,private readonly jwtService: JwtService,) {}


    async register(username: string, password: string) {
        const existingUser = await this.prisma.user.findUnique({
    where: {
      username,
    },
  });

  if (existingUser) {
    throw new ConflictException(
      'Username is already taken',
    );
  }
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await this.prisma.user.create({
      data: { 
        username, 
        password: hashedPassword
        },
    });

        return {
            id: user.id,
            username: user.username,
        }
    }
    //---------
    async login(username: string, password: string) {
  const user = await this.prisma.user.findUnique({
    where: {
      username,
    },
  });

  if (!user) {
    throw new UnauthorizedException(
      'Invalid username or password',
    );
  }

  const isPasswordValid = await bcrypt.compare(
    password,
    user.password,
  );

  if (!isPasswordValid) {
    throw new UnauthorizedException(
      'Invalid username or password',
    );
  }

  const payload = {
    sub: user.id,
    username: user.username,
  };

  const accessToken = this.jwtService.sign(payload);

  const refreshToken = randomBytes(64).toString('hex');
  
  await this.prisma.refreshToken.deleteMany({
  where: {
    userId: user.id,
  },
});

  await this.prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1000,
      ),
    },
  });

  return {
    accessToken,
    refreshToken,
    displayNameComplete: !!user.displayName,
  };
}
async refresh(refreshToken: string) {
  const tokenRecord = await this.prisma.refreshToken.findUnique({
    where: {
      token: refreshToken,
    },
  });

  if (!tokenRecord) {
    throw new UnauthorizedException('Invalid refresh token');
  }

  if (tokenRecord.expiresAt < new Date()) {
    await this.prisma.refreshToken.delete({
      where: {
        id: tokenRecord.id,
      },
    });

    throw new UnauthorizedException('Refresh token expired');
  }

  const user = await this.prisma.user.findUnique({
    where: {
      id: tokenRecord.userId,
    },
  });

  if (!user) {
    throw new UnauthorizedException('User not found');
  }

  const payload = {
    sub: user.id,
    username: user.username,
  };

  const accessToken = this.jwtService.sign(payload);

  return {
    accessToken,
  };
  
}
async logout(refreshToken: string) {
  const tokenRecord = await this.prisma.refreshToken.findUnique({
    where: {
      token: refreshToken,
    },
  });

  if (!tokenRecord) {
    return {
      message: 'Logged out successfully',
    };
  }

  await this.prisma.refreshToken.delete({
    where: {
      id: tokenRecord.id,
    },
  });

  return {
    message: 'Logged out successfully',
  };
}
async getCurrentUser(userId: number) {
  return this.prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      username: true,
    },
  });
}

}
