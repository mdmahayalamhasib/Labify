import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { LinkedResource } from "./entities/linked-resource.entity";
import { Project } from "./entities/project.entity";
import { LinkedResourcesController } from "./linked-resources.controller";
import { LinkedResourcesService } from "./linked-resources.service";
import { ProjectController } from "./project.controller";
import { ProjectService } from "./project.service";

@Module({
  imports: [TypeOrmModule.forFeature([Project, LinkedResource])],
  controllers: [ProjectController, LinkedResourcesController],
  providers: [ProjectService, LinkedResourcesService],
  exports: [ProjectService],
})
export class ProjectModule {}
