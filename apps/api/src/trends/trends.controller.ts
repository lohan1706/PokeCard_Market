import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator';
import { TrendsService } from './trends.service';

@ApiTags('trends')
@Public()
@Controller('trends')
export class TrendsController {
  constructor(private readonly trends: TrendsService) {}

  @Get()
  @ApiOkResponse({ description: 'Plus fortes hausses et baisses depuis le relevé précédent' })
  list() {
    return this.trends.list();
  }
}
