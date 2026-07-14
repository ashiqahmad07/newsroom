import { Module } from "@nestjs/common";
import { AlertsController } from "./alerts.controller";
import { AlertsService } from "./alerts.service";
import { CollectionsController } from "./collections.controller";
import { CollectionsService } from "./collections.service";

@Module({
  controllers: [AlertsController, CollectionsController],
  providers: [AlertsService, CollectionsService],
  exports: [AlertsService, CollectionsService],
})
export class CurationModule {}
