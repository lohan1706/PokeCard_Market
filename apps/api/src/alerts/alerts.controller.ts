import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { SESSION_COOKIE_NAME } from '../auth/auth.constants';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { AlertsService } from './alerts.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { UpdateAlertDto } from './dto/update-alert.dto';

@ApiTags('alerts')
@ApiCookieAuth(SESSION_COOKIE_NAME)
@Roles('USER', 'ADMIN')
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  @ApiOkResponse({ description: 'Alertes et notifications du compte' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.alerts.list(user.id);
  }

  @Post()
  @ApiOkResponse({ description: 'Alerte créée' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() body: CreateAlertDto) {
    return this.alerts.create(user.id, body);
  }

  @Patch('notifications/:id')
  @ApiOkResponse({ description: 'Notification marquée comme lue' })
  markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.alerts.markRead(user.id, id);
  }

  @Patch(':id')
  @ApiOkResponse({ description: 'Alerte activée ou suspendue' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: UpdateAlertDto,
  ) {
    return this.alerts.update(user.id, id, body.isActive);
  }

  @Delete(':id')
  @ApiOkResponse({ description: 'Alerte supprimée' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.alerts.remove(user.id, id);
  }
}
