import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import {
  imageUpload,
  publicUploadPath,
  requireFile,
} from "@/common/uploads/upload-options";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { OrcidService } from "./orcid.service";
import { UsersService } from "./users.service";

@Controller("users/me")
export class ProfileController {
  constructor(
    private readonly usersService: UsersService,
    private readonly orcidService: OrcidService,
  ) {}

  @Get()
  getProfile(@CurrentUser() user: AuthUser) {
    return this.usersService.findById(user.id);
  }

  @Patch()
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Post("photo")
  @UseInterceptors(FileInterceptor("file", imageUpload("photos")))
  uploadPhoto(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.usersService.setPhoto(user.id, publicUploadPath("photos", requireFile(file)));
  }

  @Post("orcid/verify")
  @HttpCode(HttpStatus.OK)
  verifyOrcid(@CurrentUser() user: AuthUser) {
    return this.orcidService.verify(user.id);
  }
}
