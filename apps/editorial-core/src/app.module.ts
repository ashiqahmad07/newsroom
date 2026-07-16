import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuditModule } from "./common/audit/audit.module";
import { AuthModule } from "./common/auth/auth.module";
import { validateEnv } from "./common/config/env.schema";
import { PolicyModule } from "./common/policy/policy.module";
import { RedisModule } from "./common/redis/redis.module";
import { DatabaseModule } from "./database/database.module";
import { HealthController } from "./health.controller";
import { AuditFeatureModule } from "./modules/audit";
import { CoreModule } from "./modules/core";
import { CurationModule } from "./modules/curation";
import { MediaModule } from "./modules/media";
import { PublishingModule } from "./modules/publishing";
import { StaffModule } from "./modules/staff";
import { StoriesModule } from "./modules/stories";
import { SyndicationModule } from "./modules/syndication/syndication.module";
import { TaxonomyModule } from "./modules/taxonomy";
import { WorkflowModule } from "./modules/workflow";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    DatabaseModule,
    RedisModule,
    AuthModule,
    PolicyModule,
    AuditModule,
    CoreModule,
    StoriesModule,
    TaxonomyModule,
    CurationModule,
    MediaModule,
    WorkflowModule,
    PublishingModule,
    StaffModule,
    AuditFeatureModule,
    SyndicationModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
