import { Body, Controller, Get, Module, Post, Req, UseGuards, UsePipes } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { collectorOnboardSchema } from '@wrapscrap/validation';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { CollectorProfile, User } from '../../database/entities';

@ApiTags('collectors')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('COLLECTOR', 'ADMIN')
@Controller('api/v1/collectors')
export class CollectorsController {
  @Post('onboard')
  @UsePipes(new ZodValidationPipe(collectorOnboardSchema))
  async onboard(@Body() body: any, @Req() req: any) {
    await User.update({ id: req.user.sub }, { name: body.name, cityCode: body.cityCode });
    let profile = await CollectorProfile.findOne({ where: { userId: req.user.sub } });
    if (!profile) {
      profile = CollectorProfile.create({ ...body, userId: req.user.sub, status: 'PENDING' });
    } else {
      Object.assign(profile, { ...body, status: 'PENDING' });
    }
    await profile!.save();
    return { profile };
  }

  @Get('me')
  async me(@Req() req: any) {
    const profile = await CollectorProfile.findOne({ where: { userId: req.user.sub } });
    return { profile };
  }

  @Post('location')
  async updateLocation(
    @Body() body: { lat: number; lng: number; isOnline?: boolean },
    @Req() req: any,
  ) {
    const profile = await CollectorProfile.findOne({ where: { userId: req.user.sub } });
    if (!profile) return { profile: null };
    profile.currentLat = body.lat;
    profile.currentLng = body.lng;
    profile.lastLocationAt = new Date();
    if (body.isOnline !== undefined) profile.isOnline = body.isOnline;
    await profile!.save();
    return { profile };
  }
}
@Module({
  controllers: [CollectorsController],
})export class CollectorsModule {}
