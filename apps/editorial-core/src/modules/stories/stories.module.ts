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
import { StoryNotesController } from "./story-notes.controller";
import { StoryNotesService } from "./story-notes.service";

@Module({
  imports: [RedisModule],
  controllers: [
    ContentTypesController,
    StoriesController,
    LiveEntriesController,
    StoryNotesController,
  ],
  providers: [
    ContentTypesService,
    StoriesService,
    EditLockService,
    ExpressionIndexService,
    LiveEntriesService,
    StoryNotesService,
  ],
  exports: [
    ContentTypesService,
    StoriesService,
    LiveEntriesService,
    StoryNotesService,
  ],
})
export class StoriesModule {}
