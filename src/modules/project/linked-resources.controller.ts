import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { pdfUpload, publicUploadPath, requireFile } from "@/common/uploads/upload-options";
import { CreateLinkedResourceDto, UploadLinkedResourceDto } from "./dto/linked-resource.dto";
import { LinkedResourceKind } from "./entities/linked-resource.entity";
import { LinkedResourcesService } from "./linked-resources.service";

@Controller("projects/:projectId/resources")
export class LinkedResourcesController {
  constructor(private readonly resourcesService: LinkedResourcesService) {}

  @Get()
  list(@Param("projectId", ParseUUIDPipe) projectId: string) {
    return this.resourcesService.list(projectId);
  }

  @Post()
  addLink(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Body() dto: CreateLinkedResourceDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.resourcesService.add(
      projectId,
      { title: dto.title, url: dto.url, kind: LinkedResourceKind.LINK },
      user,
    );
  }

  @Post("upload")
  @UseInterceptors(FileInterceptor("file", pdfUpload("resources")))
  upload(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Body() dto: UploadLinkedResourceDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.resourcesService.add(
      projectId,
      {
        title: dto.title,
        url: publicUploadPath("resources", requireFile(file)),
        kind: LinkedResourceKind.FILE,
      },
      user,
    );
  }

  @Delete(":resourceId")
  remove(
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Param("resourceId", ParseUUIDPipe) resourceId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.resourcesService.remove(projectId, resourceId, user);
  }
}
