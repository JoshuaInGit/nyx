import {
  Controller,
  Get,
  Patch,
  Request,
  Param,
  ForbiddenException,
  Body,
  UploadedFile,
  UseInterceptors,
  Res,
  Post,
  UseGuards,
  Delete,
  BadRequestException,
} from '@nestjs/common';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileService } from './profile.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CreatePrDto } from './dto/create-pr.dto';
import { Public } from '../auth/public.decorator';

@Controller('profile')
export class ProfileController {
  constructor(
    private readonly profileService: ProfileService,
  ) {}

  // =========================
  // PROFILE UPDATE
  // =========================

  @UseGuards(JwtAuthGuard)
  @Patch()
  updateProfile(
    @Body() data: UpdateProfileDto,
    @Request() req: any,
  ) {
    return this.profileService.updateProfile(
      req.user.userId,
      data,
    );
  }

  // =========================
  // PROFILE IMAGE
  // =========================

  @UseGuards(JwtAuthGuard)
  @Patch('image')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
      fileFilter: (req, file, callback) => {
        const allowedTypes = [
          'image/jpeg',
          'image/png',
          'image/webp',
        ];

        if (!allowedTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException(
              'Only JPEG, PNG, and WebP images are allowed',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  uploadProfileImage(
    @UploadedFile()
    file: {
      buffer: Buffer;
      mimetype: string;
    },
    @Request() req: any,
  ) {
    return this.profileService.uploadProfileImage(
      req.user.userId,
      file.buffer,
      file.mimetype,
    );
  }

  @Public()
  @Get(':id/image')
  async getProfileImage(
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { image, mimeType } =
      await this.profileService.getProfileImage(
        Number(id),
      );

    res.setHeader('Content-Type', mimeType);
    res.send(Buffer.from(image));
  }

  // =========================
  // PROFILE PR
  // =========================
  // IMPORTANT:
  // These routes must come BEFORE @Get(':id')
  // so /profile/pr is not interpreted as id = "pr".

  @UseGuards(JwtAuthGuard)
  @Get('pr')
  getProfilePrs(@Request() req: any) {
    return this.profileService.getProfilePrs(
      req.user.userId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('pr')
  createPr(
    @Body() data: CreatePrDto,
    @Request() req: any,
  ) {
    return this.profileService.createPr(
      req.user.userId,
      data.exerciseName,
      data.weight,
      data.unit,
      data.reps,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Delete('pr/:id')
  removePr(
    @Param('id') id: string,
    @Request() req: any,
  ) {
    return this.profileService.removePr(
      req.user.userId,
      Number(id),
    );
  }

  // =========================
  // PRESENCE
  // =========================

  @UseGuards(JwtAuthGuard)
  @Patch('heartbeat')
  heartbeat(@Request() req: any) {
    return this.profileService.heartbeat(
      req.user.userId,
    );
  }

  // =========================
  // GALLERY
  // =========================

  @UseGuards(JwtAuthGuard)
  @Post('gallery')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
      fileFilter: (req, file, callback) => {
        const allowedTypes = [
          'image/jpeg',
          'image/png',
          'image/webp',
        ];

        if (!allowedTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException(
              'Only JPEG, PNG, and WebP images are allowed',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  uploadGalleryPost(
    @UploadedFile()
    file: {
      buffer: Buffer;
      mimetype: string;
    },
    @Request() req: any,
  ) {
    return this.profileService.uploadGalleryPost(
      req.user.userId,
      file.buffer,
      file.mimetype,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/gallery')
  getGalleryPosts(
    @Param('id') id: string,
    @Request() req: any,
  ) {
    return this.profileService.getGalleryPosts(
      Number(id),
      req.user.userId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Delete('gallery/:postId')
  deleteGalleryPost(
    @Param('postId') postId: string,
    @Request() req: any,
  ) {
    return this.profileService.deleteGalleryPost(
      req.user.userId,
      Number(postId),
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/gallery/:postId/image')
  async getGalleryPostImage(
    @Param('id') id: string,
    @Param('postId') postId: string,
    @Request() req: any,
    @Res() res: Response,
  ) {
    const post =
      await this.profileService.getGalleryPostImage(
        Number(id),
        Number(postId),
        req.user.userId,
      );

    res.setHeader('Content-Type', post.mimeType);
    res.send(Buffer.from(post.image));
  }

  // =========================
  // PROFILE
  // =========================
  // Keep this LAST because :id is a dynamic route.

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getProfileById(
    @Param('id') id: string,
    @Request() req: any,
  ) {
    const requestedUserId = Number(id);
    const loggedInUserId = req.user.userId;

    if (requestedUserId !== loggedInUserId) {
      throw new ForbiddenException();
    }

    return this.profileService.getProfile(
      requestedUserId,
    );
  }
}