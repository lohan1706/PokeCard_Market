import { Module } from '@nestjs/common';
import { TrendsModule } from '../trends/trends.module';
import { DealsController } from './deals.controller';
import { DealsService } from './deals.service';

@Module({
  imports: [TrendsModule],
  controllers: [DealsController],
  providers: [DealsService],
})
export class DealsModule {}
