import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator';
import { SealedService } from './sealed.service';

@ApiTags('sealed')
@Public()
@Controller('sealed')
export class SealedController {
  constructor(private readonly sealed: SealedService) {}

  @Get()
  @ApiOkResponse({ description: 'Produits scellés paginés' })
  list(
    @Query('name') name?: string,
    @Query('set') set?: string,
    @Query('category') category?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const parsedPage = Number(page);
    const parsedSize = Number(pageSize);
    return this.sealed.list({
      name: name?.trim() || undefined,
      set: set?.trim() || undefined,
      category: category?.trim() || undefined,
      page: Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1,
      pageSize: Number.isInteger(parsedSize) && parsedSize > 0 ? Math.min(parsedSize, 48) : 24,
    });
  }

  @Get('filters')
  @ApiOkResponse({ description: 'Filtres des produits scellés' })
  filters() {
    return this.sealed.filters();
  }
}
