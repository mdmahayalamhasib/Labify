import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { AccountRole } from "@/common/enums/account-role.enum";
import { AccountStatus } from "@/common/enums/account-status.enum";
import { VerificationStatus } from "@/common/enums/verification-status.enum";
import {
  AccountStatusChangedEvent,
  LabifyEvents,
  VerificationDecidedEvent,
} from "@/common/events/labify-events";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { Booking } from "../booking/entities/booking.entity";
import { BoardPost } from "../collaboration/entities/board-post.entity";
import { CollabReview } from "../collaboration/entities/collab-review.entity";
import { Collaboration } from "../collaboration/entities/collaboration.entity";
import { BoardPostStatus, CollaborationStatus } from "../collaboration/enums/collaboration.enums";
import { Equipment } from "../equipment/entities/equipment.entity";
import { LabMember } from "../labs/entities/lab-member.entity";
import { Lab } from "../labs/entities/lab.entity";
import { LabMemberRole } from "../labs/enums/lab.enums";
import { User } from "../users/entities/user.entity";
import { toSafeUser } from "../users/users.service";
import {
  CreateReportDto,
  ReportAction,
  ResolveReportDto,
  VerificationDecisionDto,
} from "./dto/admin.dto";
import { Report, ReportStatus, ReportTargetType } from "./entities/report.entity";

const MAX_PAGE_SIZE = 100;
const QUEUE_STATUSES = [VerificationStatus.PENDING, VerificationStatus.CLARIFICATION_REQUESTED];
const REQUESTABLE_STATUSES = [
  VerificationStatus.UNVERIFIED,
  VerificationStatus.REJECTED,
  VerificationStatus.CLARIFICATION_REQUESTED,
];

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Report) private readonly reportRepository: Repository<Report>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Lab) private readonly labRepository: Repository<Lab>,
    @InjectRepository(LabMember) private readonly memberRepository: Repository<LabMember>,
    @InjectRepository(Equipment) private readonly equipmentRepository: Repository<Equipment>,
    @InjectRepository(Booking) private readonly bookingRepository: Repository<Booking>,
    @InjectRepository(BoardPost) private readonly postRepository: Repository<BoardPost>,
    @InjectRepository(CollabReview) private readonly reviewRepository: Repository<CollabReview>,
    @InjectRepository(Collaboration)
    private readonly collaborationRepository: Repository<Collaboration>,
    private readonly events: EventEmitter2,
  ) {}

  // ---- Reports -----------------------------------------------------------

  async createReport(dto: CreateReportDto, user: AuthUser) {
    await this.assertTargetExists(dto.targetType, dto.targetId);
    const duplicate = await this.reportRepository.exist({
      where: {
        reporterId: user.id,
        targetType: dto.targetType,
        targetId: dto.targetId,
        status: ReportStatus.OPEN,
      },
    });
    if (duplicate) throw new ConflictException("You already reported this and it is still open");

    return this.reportRepository.save(
      this.reportRepository.create({ ...dto, reporterId: user.id }),
    );
  }

  async listReports(status: ReportStatus | undefined, page: number, limit: number) {
    const take = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
    const current = Math.max(page, 1);
    const [data, total] = await this.reportRepository.findAndCount({
      where: status ? { status } : {},
      order: { createdAt: "DESC" },
      skip: (current - 1) * take,
      take,
    });
    return { data, meta: { page: current, limit: take, total, totalPages: Math.ceil(total / take) } };
  }

  async resolveReport(reportId: string, dto: ResolveReportDto, admin: AuthUser) {
    const report = await this.reportRepository.findOne({ where: { reportId } });
    if (!report) throw new NotFoundException("Report not found");
    if (report.status !== ReportStatus.OPEN) {
      throw new ConflictException("This report has already been handled");
    }

    if (dto.action === ReportAction.REMOVE_CONTENT) {
      await this.removeContent(report);
    } else if (dto.action === ReportAction.SUSPEND_USER) {
      const ownerId = await this.contentOwnerId(report);
      await this.setAccountStatus(ownerId, AccountStatus.SUSPENDED, admin);
    }

    report.status = dto.action === ReportAction.DISMISS ? ReportStatus.DISMISSED : ReportStatus.RESOLVED;
    report.resolvedById = admin.id;
    report.resolution = [dto.action, dto.note].filter(Boolean).join(": ");
    report.resolvedAt = new Date();
    return this.reportRepository.save(report);
  }

  // ---- Accounts ----------------------------------------------------------

  async setAccountStatus(userId: string, status: AccountStatus, admin: AuthUser) {
    if (userId === admin.id) throw new BadRequestException("You cannot change your own status");
    const user = await this.userRepository.findOne({ where: { userId } });
    if (!user) throw new NotFoundException("User not found");
    if (user.role === AccountRole.ADMIN && status === AccountStatus.SUSPENDED) {
      throw new ForbiddenException("Administrators cannot be suspended");
    }
    if (user.status !== status) {
      user.status = status;
      await this.userRepository.save(user);
      this.events.emit(LabifyEvents.ACCOUNT_STATUS_CHANGED, {
        userId,
        status,
      } satisfies AccountStatusChangedEvent);
    }
    return toSafeUser(user);
  }

  // ---- Verification ------------------------------------------------------

  async requestUserVerification(user: AuthUser) {
    const entity = await this.userRepository.findOne({ where: { userId: user.id } });
    if (!entity) throw new NotFoundException("User not found");
    this.assertRequestable(entity.verificationStatus);
    entity.verificationStatus = VerificationStatus.PENDING;
    return toSafeUser(await this.userRepository.save(entity));
  }

  async requestLabVerification(labId: string, user: AuthUser) {
    const lab = await this.labRepository.findOne({ where: { labId } });
    if (!lab) throw new NotFoundException("Lab not found");
    const isOwner = await this.memberRepository.exist({
      where: { labId, userId: user.id, memberRole: LabMemberRole.OWNER },
    });
    if (!isOwner) throw new ForbiddenException("Only the lab owner can request verification");
    this.assertRequestable(lab.verificationStatus);
    lab.verificationStatus = VerificationStatus.PENDING;
    return this.labRepository.save(lab);
  }

  async verificationQueue() {
    const [users, labs] = await Promise.all([
      this.userRepository.find({
        where: { verificationStatus: In(QUEUE_STATUSES) },
        order: { updatedAt: "ASC" },
      }),
      this.labRepository.find({
        where: { verificationStatus: In(QUEUE_STATUSES) },
        relations: { members: true },
        order: { name: "ASC" },
      }),
    ]);
    return { users: users.map(toSafeUser), labs };
  }

  async decideUser(userId: string, dto: VerificationDecisionDto) {
    const user = await this.userRepository.findOne({ where: { userId } });
    if (!user) throw new NotFoundException("User not found");
    user.verificationStatus = dto.status;
    await this.userRepository.save(user);
    this.emitDecision("user", userId, [userId], dto);
    return toSafeUser(user);
  }

  async decideLab(labId: string, dto: VerificationDecisionDto) {
    const lab = await this.labRepository.findOne({ where: { labId } });
    if (!lab) throw new NotFoundException("Lab not found");
    lab.verificationStatus = dto.status;
    const saved = await this.labRepository.save(lab);
    const owners = await this.memberRepository.find({
      where: { labId, memberRole: LabMemberRole.OWNER },
    });
    this.emitDecision("lab", labId, owners.map((o) => o.userId), dto);
    return saved;
  }

  // ---- Stats -------------------------------------------------------------

  async stats() {
    const [
      users,
      suspendedUsers,
      labs,
      verifiedLabs,
      equipment,
      bookingsByStatus,
      activeCollaborations,
      completedCollaborations,
      openPosts,
      openReports,
      pendingUserVerifications,
      pendingLabVerifications,
    ] = await Promise.all([
      this.userRepository.count(),
      this.userRepository.count({ where: { status: AccountStatus.SUSPENDED } }),
      this.labRepository.count(),
      this.labRepository.count({ where: { verificationStatus: VerificationStatus.VERIFIED } }),
      this.equipmentRepository.count(),
      this.bookingRepository
        .createQueryBuilder("booking")
        .select("booking.status", "status")
        .addSelect("COUNT(*)::int", "count")
        .groupBy("booking.status")
        .getRawMany<{ status: string; count: number }>(),
      this.collaborationRepository.count({ where: { status: CollaborationStatus.ACTIVE } }),
      this.collaborationRepository.count({ where: { status: CollaborationStatus.COMPLETED } }),
      this.postRepository.count({ where: { status: BoardPostStatus.OPEN } }),
      this.reportRepository.count({ where: { status: ReportStatus.OPEN } }),
      this.userRepository.count({ where: { verificationStatus: In(QUEUE_STATUSES) } }),
      this.labRepository.count({ where: { verificationStatus: In(QUEUE_STATUSES) } }),
    ]);

    return {
      users: { total: users, suspended: suspendedUsers },
      labs: { total: labs, verified: verifiedLabs },
      equipment: { total: equipment },
      bookings: Object.fromEntries(bookingsByStatus.map((row) => [row.status, Number(row.count)])),
      collaborations: { active: activeCollaborations, completed: completedCollaborations },
      boardPosts: { open: openPosts },
      moderation: {
        openReports,
        pendingVerifications: pendingUserVerifications + pendingLabVerifications,
      },
    };
  }

  // ---- Helpers -----------------------------------------------------------

  private emitDecision(
    targetType: "user" | "lab",
    targetId: string,
    notifyUserIds: string[],
    dto: VerificationDecisionDto,
  ) {
    this.events.emit(LabifyEvents.VERIFICATION_DECIDED, {
      targetType,
      targetId,
      notifyUserIds,
      status: dto.status,
      note: dto.note,
    } satisfies VerificationDecidedEvent);
  }

  private assertRequestable(status: VerificationStatus) {
    if (!REQUESTABLE_STATUSES.includes(status)) {
      throw new ConflictException(
        status === VerificationStatus.VERIFIED
          ? "Already verified"
          : "A verification request is already pending",
      );
    }
  }

  private async assertTargetExists(type: ReportTargetType, id: string) {
    const exists = await {
      [ReportTargetType.BOARD_POST]: () => this.postRepository.exist({ where: { postId: id } }),
      [ReportTargetType.COLLAB_REVIEW]: () => this.reviewRepository.exist({ where: { reviewId: id } }),
      [ReportTargetType.USER]: () => this.userRepository.exist({ where: { userId: id } }),
      [ReportTargetType.LAB]: () => this.labRepository.exist({ where: { labId: id } }),
    }[type]();
    if (!exists) throw new NotFoundException("The reported item does not exist");
  }

  private async removeContent(report: Report) {
    if (report.targetType === ReportTargetType.BOARD_POST) {
      await this.postRepository.delete({ postId: report.targetId });
    } else if (report.targetType === ReportTargetType.COLLAB_REVIEW) {
      await this.reviewRepository.delete({ reviewId: report.targetId });
    } else {
      throw new BadRequestException(
        "Users and labs cannot be removed from a report; suspend the user instead",
      );
    }
  }

  private async contentOwnerId(report: Report): Promise<string> {
    switch (report.targetType) {
      case ReportTargetType.USER:
        return report.targetId;
      case ReportTargetType.BOARD_POST: {
        const post = await this.postRepository.findOne({ where: { postId: report.targetId } });
        if (!post) throw new NotFoundException("The reported post no longer exists");
        return post.authorId;
      }
      case ReportTargetType.COLLAB_REVIEW: {
        const review = await this.reviewRepository.findOne({
          where: { reviewId: report.targetId },
        });
        if (!review) throw new NotFoundException("The reported review no longer exists");
        return review.reviewerId;
      }
      default:
        throw new BadRequestException("A lab report has no single user to suspend");
    }
  }
}
