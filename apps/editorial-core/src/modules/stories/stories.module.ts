import { Module } from "@nestjs/common";
import { RedisModule } from "../../common/redis/redis.module";
import { ContentTypesController } from "./content-types.controller";
import { ContentTypesService } from "./content-types.service";
import { EditLockService } from "./edit-lock.service";
import { ExpressionIndexService } from "./expression-index.service";
import { LiveEntriesController } from "./live-entries.controller";
import { LiveEntriesService } from "./live-entries.service";
import { StoriesController } from "./stories.controller";
import { StoriesService } from "./stories.service";

@Module({
  imports: [RedisModule],
  controllers: [ContentTypesController, StoriesController, LiveEntriesController],
  providers: [
    ContentTypesService,
    StoriesService,
    EditLockService,
    ExpressionIndexService,
    LiveEntriesService,
  ],
  exports: [ContentTypesService, StoriesService, LiveEntriesService],
})
export class StoriesModule {}
