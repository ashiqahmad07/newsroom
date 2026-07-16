import { Module } from "@nestjs/common";
import { MediaModule } from "../media/media.module";
import { PublishingModule } from "../publishing/publishing.module";
import { StoriesModule } from "../stories/stories.module";
import { SyndicationController } from "./syndication.controller";
import { SyndicationService } from "./syndication.service";

@Module({
  imports: [StoriesModule, MediaModule, PublishingModule],
  controllers: [SyndicationController],
  providers: [SyndicationService],
  exports: [SyndicationService],
})
export class SyndicationModule {}
