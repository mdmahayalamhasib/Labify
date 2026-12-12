import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CollabParticipant } from "../collaboration/entities/collab-participant.entity";
import { Project } from "../project/entities/project.entity";
import { User } from "../users/entities/user.entity";
import { ActionItem } from "./entities/action-item.entity";
import { MeetingAttendee } from "./entities/meeting-attendee.entity";
import { Meeting } from "./entities/meeting.entity";
import { MeetingsController } from "./meetings.controller";
import { MeetingsService } from "./meetings.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Meeting,
      MeetingAttendee,
      ActionItem,
      User,
      Project,
      CollabParticipant,
    ]),
  ],
  controllers: [MeetingsController],
  providers: [MeetingsService],
})
export class MeetingsModule {}
