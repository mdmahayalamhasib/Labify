import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository } from "typeorm";
import { AccountRole } from "@/common/enums/account-role.enum";
import { LabifyEvents, MeetingScheduledEvent } from "@/common/events/labify-events";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { buildTextPdf, PdfLine } from "@/common/pdf/simple-pdf";
import { CollabParticipant } from "../collaboration/entities/collab-participant.entity";
import { Project } from "../project/entities/project.entity";
import { User } from "../users/entities/user.entity";
import {
  CreateActionItemDto,
  CreateMeetingDto,
  MeetingResponseDto,
  UpdateActionItemDto,
  UpdateMeetingDto,
} from "./dto/meeting.dto";
import { ActionItem } from "./entities/action-item.entity";
import { AttendeeResponse, MeetingAttendee } from "./entities/meeting-attendee.entity";
import { Meeting, MeetingStatus } from "./entities/meeting.entity";

@Injectable()
export class MeetingsService {
  constructor(
    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,
    @InjectRepository(MeetingAttendee)
    private readonly attendeeRepository: Repository<MeetingAttendee>,
    @InjectRepository(ActionItem)
    private readonly actionItemRepository: Repository<ActionItem>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    @InjectRepository(CollabParticipant)
    private readonly participantRepository: Repository<CollabParticipant>,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  async create(dto: CreateMeetingDto, user: AuthUser) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    this.assertTimeRange(startsAt, endsAt);
    if (dto.projectId) await this.assertProject(dto.projectId);
    if (dto.collaborationId) await this.assertCollaborationParticipant(dto.collaborationId, user.id);

    const attendeeIds = await this.validAttendees(dto.attendeeIds, user.id);

    const meeting = await this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(
        manager.create(Meeting, {
          organizerId: user.id,
          title: dto.title,
          agenda: dto.agenda ?? null,
          startsAt,
          endsAt,
          location: dto.location ?? null,
          projectId: dto.projectId ?? null,
          collaborationId: dto.collaborationId ?? null,
        }),
      );
      await manager.save(
        [user.id, ...attendeeIds].map((userId) =>
          manager.create(MeetingAttendee, {
            meetingId: saved.meetingId,
            userId,
            response: userId === user.id ? AttendeeResponse.ACCEPTED : AttendeeResponse.PENDING,
          }),
        ),
      );
      return saved;
    });

    this.emitScheduled(meeting, attendeeIds);
    return this.findOne(meeting.meetingId, user);
  }

  async mine(user: AuthUser, upcoming: boolean) {
    return this.meetingRepository
      .createQueryBuilder("meeting")
      .innerJoin("meeting.attendees", "me", "me.userId = :userId", { userId: user.id })
      .leftJoinAndSelect("meeting.attendees", "attendee")
      .where(upcoming ? "meeting.endsAt >= :now" : "1=1", { now: new Date() })
      .orderBy("meeting.startsAt", upcoming ? "ASC" : "DESC")
      .getMany();
  }

  async findOne(meetingId: string, user: AuthUser) {
    const meeting = await this.meetingRepository
      .createQueryBuilder("meeting")
      .leftJoinAndSelect("meeting.attendees", "attendee")
      .leftJoin("attendee.user", "attendeeUser")
      .addSelect(["attendeeUser.userId", "attendeeUser.fullName", "attendeeUser.photoPath"])
      .leftJoinAndSelect("meeting.actionItems", "actionItem")
      .where("meeting.meetingId = :meetingId", { meetingId })
      .orderBy("actionItem.createdAt", "ASC")
      .getOne();
    if (!meeting) throw new NotFoundException("Meeting not found");
    this.assertCanView(meeting, user);
    return meeting;
  }

  async update(meetingId: string, dto: UpdateMeetingDto, user: AuthUser) {
    const meeting = await this.getOrganized(meetingId, user);
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : meeting.startsAt;
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : meeting.endsAt;
    this.assertTimeRange(startsAt, endsAt);

    const { attendeeIds, ...fields } = dto;
    Object.assign(meeting, fields, { startsAt, endsAt });

    let invited: string[] = [];
    await this.dataSource.transaction(async (manager) => {
      await manager.save(meeting);
      if (!attendeeIds) return;

      const wanted = await this.validAttendees(attendeeIds, meeting.organizerId);
      const current = await manager.find(MeetingAttendee, { where: { meetingId } });
      const currentIds = current.map((a) => a.userId);
      const keep = new Set([meeting.organizerId, ...wanted]);

      const removed = current.filter((a) => !keep.has(a.userId));
      if (removed.length) await manager.remove(removed);

      invited = wanted.filter((id) => !currentIds.includes(id));
      if (invited.length) {
        await manager.save(
          invited.map((userId) => manager.create(MeetingAttendee, { meetingId, userId })),
        );
      }
    });

    if (invited.length && meeting.status === MeetingStatus.SCHEDULED) {
      this.emitScheduled(meeting, invited);
    }
    return this.findOne(meetingId, user);
  }

  async remove(meetingId: string, user: AuthUser) {
    await this.getOrganized(meetingId, user);
    await this.meetingRepository.delete({ meetingId });
    return { message: "Meeting deleted successfully" };
  }

  async respond(meetingId: string, dto: MeetingResponseDto, user: AuthUser) {
    const attendee = await this.attendeeRepository.findOne({
      where: { meetingId, userId: user.id },
    });
    if (!attendee) throw new NotFoundException("You are not invited to this meeting");
    attendee.response = dto.response;
    return this.attendeeRepository.save(attendee);
  }

  async addActionItem(meetingId: string, dto: CreateActionItemDto, user: AuthUser) {
    const meeting = await this.findOne(meetingId, user);
    if (dto.assigneeId) this.assertAttendee(meeting, dto.assigneeId);
    return this.actionItemRepository.save(
      this.actionItemRepository.create({
        meetingId,
        description: dto.description,
        assigneeId: dto.assigneeId ?? null,
        dueDate: dto.dueDate ?? null,
      }),
    );
  }

  async updateActionItem(
    meetingId: string,
    actionItemId: string,
    dto: UpdateActionItemDto,
    user: AuthUser,
  ) {
    const meeting = await this.findOne(meetingId, user);
    const item = meeting.actionItems.find((i) => i.actionItemId === actionItemId);
    if (!item) throw new NotFoundException("Action item not found");
    if (meeting.organizerId !== user.id && item.assigneeId !== user.id) {
      throw new ForbiddenException("Only the organizer or the assignee can update this item");
    }
    if (dto.assigneeId) this.assertAttendee(meeting, dto.assigneeId);
    Object.assign(item, dto);
    return this.actionItemRepository.save(item);
  }

  async removeActionItem(meetingId: string, actionItemId: string, user: AuthUser) {
    await this.getOrganized(meetingId, user);
    const result = await this.actionItemRepository.delete({ actionItemId, meetingId });
    if (!result.affected) throw new NotFoundException("Action item not found");
    return { message: "Action item deleted successfully" };
  }

  async minutesPdf(meetingId: string, user: AuthUser) {
    const meeting = await this.findOne(meetingId, user);
    const names = new Map(
      meeting.attendees.map((a) => [a.userId, a.user?.fullName ?? a.userId] as const),
    );

    const lines: PdfLine[] = [
      { text: meeting.title, bold: true, size: 18 },
      { text: `${formatDate(meeting.startsAt)} - ${formatDate(meeting.endsAt)} (UTC)` },
      ...(meeting.location ? [{ text: `Location: ${meeting.location}` }] : []),
      { text: "" },
      { text: "Attendees", bold: true, size: 13 },
      ...meeting.attendees.map((a) => ({
        text: `- ${names.get(a.userId)} (${a.response.toLowerCase()})`,
      })),
      { text: "" },
      { text: "Agenda", bold: true, size: 13 },
      { text: meeting.agenda || "No agenda recorded." },
      { text: "" },
      { text: "Minutes", bold: true, size: 13 },
      { text: meeting.minutes || "No minutes recorded." },
      { text: "" },
      { text: "Action items", bold: true, size: 13 },
      ...(meeting.actionItems.length
        ? meeting.actionItems.map((item) => ({
            text: `[${item.done ? "x" : " "}] ${item.description}${
              item.assigneeId ? ` - ${names.get(item.assigneeId) ?? "unassigned"}` : ""
            }${item.dueDate ? ` (due ${item.dueDate})` : ""}`,
          }))
        : [{ text: "No action items." }]),
    ];

    return { filename: `meeting-${meeting.meetingId}-minutes.pdf`, content: buildTextPdf(lines) };
  }

  async calendarIcs(meetingId: string, user: AuthUser) {
    const meeting = await this.findOne(meetingId, user);
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Labify//Meetings//EN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:${meeting.meetingId}@labify`,
      `DTSTAMP:${icsDate(new Date())}`,
      `DTSTART:${icsDate(meeting.startsAt)}`,
      `DTEND:${icsDate(meeting.endsAt)}`,
      `SUMMARY:${icsText(meeting.title)}`,
      ...(meeting.agenda ? [`DESCRIPTION:${icsText(meeting.agenda)}`] : []),
      ...(meeting.location ? [`LOCATION:${icsText(meeting.location)}`] : []),
      `STATUS:${meeting.status === MeetingStatus.CANCELLED ? "CANCELLED" : "CONFIRMED"}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    return { filename: `meeting-${meeting.meetingId}.ics`, content: ics };
  }

  private emitScheduled(meeting: Meeting, attendeeUserIds: string[]) {
    this.events.emit(LabifyEvents.MEETING_SCHEDULED, {
      meetingId: meeting.meetingId,
      title: meeting.title,
      startsAt: meeting.startsAt,
      location: meeting.location ?? undefined,
      organizerId: meeting.organizerId,
      attendeeUserIds,
    } satisfies MeetingScheduledEvent);
  }

  private async getOrganized(meetingId: string, user: AuthUser) {
    const meeting = await this.meetingRepository.findOne({ where: { meetingId } });
    if (!meeting) throw new NotFoundException("Meeting not found");
    if (meeting.organizerId !== user.id && !user.roles.includes(AccountRole.ADMIN)) {
      throw new ForbiddenException("Only the organizer can change this meeting");
    }
    return meeting;
  }

  private assertCanView(meeting: Meeting, user: AuthUser) {
    if (user.roles.includes(AccountRole.ADMIN)) return;
    if (!meeting.attendees.some((a) => a.userId === user.id)) {
      throw new NotFoundException("Meeting not found");
    }
  }

  private assertAttendee(meeting: Meeting, userId: string) {
    if (!meeting.attendees.some((a) => a.userId === userId)) {
      throw new BadRequestException("The assignee must be invited to the meeting");
    }
  }

  private assertTimeRange(startsAt: Date, endsAt: Date) {
    if (isNaN(startsAt.getTime()) || isNaN(endsAt.getTime())) {
      throw new BadRequestException("Invalid startsAt or endsAt");
    }
    if (endsAt <= startsAt) throw new BadRequestException("endsAt must be after startsAt");
  }

  private async validAttendees(ids: string[], organizerId: string) {
    const unique = [...new Set(ids)].filter((id) => id !== organizerId);
    if (unique.length === 0) return [];
    const found = await this.userRepository.count({ where: { userId: In(unique) } });
    if (found !== unique.length) throw new BadRequestException("One or more attendees do not exist");
    return unique;
  }

  private async assertProject(projectId: string) {
    if (!(await this.projectRepository.exist({ where: { projectId } }))) {
      throw new NotFoundException("Project not found");
    }
  }

  private async assertCollaborationParticipant(collaborationId: string, userId: string) {
    const isParticipant = await this.participantRepository.exist({
      where: { collaborationId, userId },
    });
    if (!isParticipant) {
      throw new ForbiddenException("You are not a participant of this collaboration");
    }
  }
}

function formatDate(date: Date) {
  return date.toISOString().replace("T", " ").slice(0, 16);
}

function icsDate(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsText(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}
