import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
  StreamableFile,
} from '@nestjs/common';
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
    @Query('language') language?: string,
    @Query('direction') direction?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const parsedPage = Number(page);
    const parsedSize = Number(pageSize);
    return this.sealed.list({
      name: name?.trim() || undefined,
      set: set?.trim() || undefined,
      category: category?.trim() || undefined,
      language: language?.trim() || undefined,
      direction: direction === 'desc' ? 'desc' : 'asc',
      page: Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1,
      pageSize: Number.isInteger(parsedSize) && parsedSize > 0 ? Math.min(parsedSize, 48) : 24,
    });
  }

  @Get('filters')
  @ApiOkResponse({ description: 'Filtres des produits scellés' })
  filters() {
    return this.sealed.filters();
  }

  @Get(':id/image')
  @Header('Cache-Control', 'public, max-age=86400')
  @ApiOkResponse({ description: 'Photo du produit scellé' })
  async image(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const image = await this.sealed.image(id);
    return new StreamableFile(image.bytes, { type: image.contentType });
  }

  @Get(':id/history')
  @ApiOkResponse({ description: 'Historique quotidien du prix Cardmarket' })
  history(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.sealed.history(id);
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Détail d’un produit scellé' })
  detail(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('language') language?: string,
  ) {
    return this.sealed.detail(id, language?.trim() || undefined);
  }
}
