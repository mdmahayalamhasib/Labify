// Author: Sazid Ahmed Ekram
import { Module } from "@nestjs/common";
import { HttpModule } from "@nestjs/axios";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { User } from "./entities/user.entity";
import { OrcidService } from "./orcid.service";
import { ProfileController } from "./profile.controller";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    HttpModule.register({ timeout: 5000 }),
    ConfigModule,
  ],
  // ProfileController is listed first so /users/me is matched before /users/:id.
  controllers: [ProfileController, UsersController],
  providers: [UsersService, OrcidService],
  exports: [UsersService],
})
export class UsersModule {}
