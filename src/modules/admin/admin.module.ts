import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Booking } from "../booking/entities/booking.entity";
import { BoardPost } from "../collaboration/entities/board-post.entity";
import { CollabReview } from "../collaboration/entities/collab-review.entity";
import { Collaboration } from "../collaboration/entities/collaboration.entity";
import { Equipment } from "../equipment/entities/equipment.entity";
import { LabMember } from "../labs/entities/lab-member.entity";
import { Lab } from "../labs/entities/lab.entity";
import { User } from "../users/entities/user.entity";
import { AdminController, ModerationController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { Report } from "./entities/report.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Report,
      User,
      Lab,
      LabMember,
      Equipment,
      Booking,
      BoardPost,
      CollabReview,
      Collaboration,
    ]),
  ],
  controllers: [AdminController, ModerationController],
  providers: [AdminService],
})
export class AdminModule {}
