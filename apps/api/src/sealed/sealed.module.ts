import { Module } from '@nestjs/common';
import { SealedController } from './sealed.controller';
import { SealedService } from './sealed.service';

@Module({
  controllers: [SealedController],
  providers: [SealedService],
})
export class SealedModule {}
