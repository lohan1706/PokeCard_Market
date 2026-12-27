import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator';
import { DealsService } from './deals.service';

@ApiTags('deals')
@Public()
@Controller('deals')
export class DealsController {
  constructor(private readonly deals: DealsService) {}

  @Get()
  @ApiOkResponse({ description: 'Cartes et produits scellés dont le prix a le plus baissé' })
  list() {
    return this.deals.list();
  }
}
