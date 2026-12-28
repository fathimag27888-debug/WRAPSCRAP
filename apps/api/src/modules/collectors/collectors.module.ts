import { Body, Controller, Get, Module, Post, Req, UseGuards, UsePipes } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Model, Types } from 'mongoose';
import { collectorOnboardSchema } from '@wrapscrap/validation';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { CollectorProfileDoc, UserDoc } from '../../database/schemas';

@ApiTags('collectors')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('COLLECTOR', 'ADMIN')
@Controller('api/v1/collectors')
export class CollectorsController {
  constructor(
    @InjectModel(CollectorProfileDoc.name) private profileModel: Model<CollectorProfileDoc>,
    @InjectModel(UserDoc.name) private userModel: Model<UserDoc>,
  ) {}

  @Post('onboard')
  @UsePipes(new ZodValidationPipe(collectorOnboardSchema))
  async onboard(@Body() body: any, @Req() req: any) {
    await this.userModel.findByIdAndUpdate(req.user.sub, { name: body.name, cityCode: body.cityCode });
    const profile = await this.profileModel.findOneAndUpdate(
      { userId: new Types.ObjectId(req.user.sub) },
      { ...body, userId: new Types.ObjectId(req.user.sub), status: 'PENDING' },
      { upsert: true, new: true },
    );
    return { profile };
  }

  @Get('me')
  async me(@Req() req: any) {
    const profile = await this.profileModel.findOne({ userId: new Types.ObjectId(req.user.sub) });
    return { profile };
  }

  @Post('location')
  async updateLocation(
    @Body() body: { lat: number; lng: number; isOnline?: boolean },
    @Req() req: any,
  ) {
    const profile = await this.profileModel.findOneAndUpdate(
      { userId: new Types.ObjectId(req.user.sub) },
      {
        currentLat: body.lat,
        currentLng: body.lng,
        lastLocationAt: new Date(),
        ...(body.isOnline !== undefined ? { isOnline: body.isOnline } : {}),
      },
      { new: true },
    );
    return { profile };
  }
}

@Module({
  controllers: [CollectorsController],
})
export class CollectorsModule {}
