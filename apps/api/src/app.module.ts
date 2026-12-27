import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AdminModule } from './admin/admin.module';
import { AlertsModule } from './alerts/alerts.module';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { CollectionModule } from './collection/collection.module';
import { parseEnv } from './config/env.schema';
import { DealsModule } from './deals/deals.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { HealthModule } from './health/health.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { SealedModule } from './sealed/sealed.module';
import { TrendsModule } from './trends/trends.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: true,
      validate: (env) => parseEnv(env),
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    CatalogModule,
    CollectionModule,
    DashboardModule,
    AdminModule,
    AlertsModule,
    IngestionModule,
    SealedModule,
    TrendsModule,
    DealsModule,
  ],
})
export class AppModule {}
