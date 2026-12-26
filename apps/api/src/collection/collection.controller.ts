import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { SESSION_COOKIE_NAME } from '../auth/auth.constants';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { CollectionService } from './collection.service';
import { AddCardDto } from './dto/add-card.dto';
import { AddSealedDto } from './dto/add-sealed.dto';
import { UpdateItemDto } from './dto/update-item.dto';

@ApiTags('collection')
@ApiCookieAuth(SESSION_COOKIE_NAME)
@Roles('USER', 'ADMIN')
@Controller('collection')
export class CollectionController {
  constructor(private readonly collection: CollectionService) {}

  @Get()
  @ApiOkResponse({ description: 'Collection du compte et valeur courante' })
  get(@CurrentUser() user: AuthenticatedUser) {
    return this.collection.get(user.id);
  }

  @Post('cards')
  @ApiOkResponse({ description: 'Carte ajoutée à la collection' })
  addCard(@CurrentUser() user: AuthenticatedUser, @Body() body: AddCardDto) {
    return this.collection.addCard(user.id, body);
  }

  @Post('sealed')
  @ApiOkResponse({ description: 'Produit scellé ajouté à la collection' })
  addSealed(@CurrentUser() user: AuthenticatedUser, @Body() body: AddSealedDto) {
    return this.collection.addSealed(user.id, body);
  }

  @Patch('items/:id')
  @ApiOkResponse({ description: 'Quantité ou prix vérifié mis à jour' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: UpdateItemDto,
  ) {
    return this.collection.updateItem(user.id, id, body);
  }

  @Delete('items/:id')
  @ApiOkResponse({ description: 'Élément retiré de la collection' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.collection.remove(user.id, id);
  }
}
