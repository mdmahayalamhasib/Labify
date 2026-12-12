import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { InjectRepository } from "@nestjs/typeorm";
import { QueryFailedError, Repository } from "typeorm";
import { AccountRole } from "@/common/enums/account-role.enum";
import {
  CollaborationCompletedEvent,
  LabifyEvents,
  ReviewCreatedEvent,
} from "@/common/events/labify-events";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import {
  CreateCollabReviewDto,
  UpdateAgreementItemDto,
  UpdateCollaborationStatusDto,
} from "./dto/collaboration.dto";
import { AgreementItem } from "./entities/agreement-item.entity";
import { CollabReview } from "./entities/collab-review.entity";
import { Collaboration } from "./entities/collaboration.entity";
import { CollaborationStatus } from "./enums/collaboration.enums";

@Injectable()
export class CollaborationsService {
  constructor(
    @InjectRepository(Collaboration)
    private readonly collaborationRepository: Repository<Collaboration>,
    @InjectRepository(AgreementItem)
    private readonly itemRepository: Repository<AgreementItem>,
    @InjectRepository(CollabReview)
    private readonly reviewRepository: Repository<CollabReview>,
    private readonly events: EventEmitter2,
  ) {}

  mine(user: AuthUser, status?: CollaborationStatus) {
    const qb = this.detailQuery()
      .innerJoin("collab.participants", "me", "me.userId = :userId", { userId: user.id })
      .orderBy("collab.createdAt", "DESC");
    if (status) qb.andWhere("collab.status = :status", { status });
    return qb.getMany();
  }

  async findOne(collaborationId: string, user: AuthUser) {
    const collaboration = await this.detailQuery()
      .where("collab.collaborationId = :collaborationId", { collaborationId })
      .getOne();
    if (!collaboration) throw new NotFoundException("Collaboration not found");
    if (!this.isAdmin(user)) this.assertParticipant(collaboration, user.id);
    return collaboration;
  }

  async updateItem(
    collaborationId: string,
    itemId: string,
    dto: UpdateAgreementItemDto,
    user: AuthUser,
  ) {
    if (dto.content === undefined && dto.agree === undefined) {
      throw new BadRequestException("Send content, agree, or both");
    }
    const collaboration = await this.getWithParticipants(collaborationId);
    this.assertParticipant(collaboration, user.id);
    this.assertActive(collaboration);

    const item = await this.itemRepository.findOne({ where: { itemId, collaborationId } });
    if (!item) throw new NotFoundException("Agreement item not found");

    if (dto.content !== undefined && dto.content !== item.content) {
      item.content = dto.content;
      item.agreedByUserIds = [];
    }
    if (dto.agree === true) {
      if (!item.content.trim()) {
        throw new BadRequestException("Write the item before agreeing to it");
      }
      item.agreedByUserIds = [...new Set([...item.agreedByUserIds, user.id])];
    } else if (dto.agree === false) {
      item.agreedByUserIds = item.agreedByUserIds.filter((id) => id !== user.id);
    }

    const participantIds = collaboration.participants.map((p) => p.userId);
    const everyoneAgreed = participantIds.every((id) => item.agreedByUserIds.includes(id));
    item.agreedAt = everyoneAgreed ? (item.agreedAt ?? new Date()) : null;

    return this.itemRepository.save(item);
  }

  async updateStatus(collaborationId: string, dto: UpdateCollaborationStatusDto, user: AuthUser) {
    const collaboration = await this.getWithParticipants(collaborationId);
    this.assertParticipant(collaboration, user.id);
    this.assertActive(collaboration);

    if (dto.status === CollaborationStatus.COMPLETED) {
      const pending = await this.itemRepository
        .createQueryBuilder("item")
        .where("item.collaborationId = :collaborationId", { collaborationId })
        .andWhere("item.agreedAt IS NULL")
        .getCount();
      if (pending > 0) {
        throw new ConflictException(
          "All agreement items must be agreed by every participant before completing",
        );
      }
      collaboration.completedAt = new Date();
    }

    collaboration.status = dto.status;
    const { participants, ...toSave } = collaboration;
    await this.collaborationRepository.save(toSave);

    if (dto.status === CollaborationStatus.COMPLETED) {
      this.events.emit(LabifyEvents.COLLABORATION_COMPLETED, {
        collaborationId,
        title: collaboration.title,
        participantUserIds: participants.map((p) => p.userId),
      } satisfies CollaborationCompletedEvent);
    }

    return this.findOne(collaborationId, user);
  }

  async createReview(collaborationId: string, dto: CreateCollabReviewDto, user: AuthUser) {
    const collaboration = await this.getWithParticipants(collaborationId);
    this.assertParticipant(collaboration, user.id);
    if (collaboration.status !== CollaborationStatus.COMPLETED) {
      throw new BadRequestException("Reviews open once the collaboration is completed");
    }
    if (dto.revieweeId === user.id) {
      throw new BadRequestException("You cannot review yourself");
    }
    if (!collaboration.participants.some((p) => p.userId === dto.revieweeId)) {
      throw new BadRequestException("The reviewee must be a participant of this collaboration");
    }

    let review: CollabReview;
    try {
      review = await this.reviewRepository.save(
        this.reviewRepository.create({
          collaborationId,
          reviewerId: user.id,
          revieweeId: dto.revieweeId,
          rating: dto.rating,
          comment: dto.comment ?? null,
        }),
      );
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string })?.code === "23505"
      ) {
        throw new ConflictException("You already reviewed this participant");
      }
      throw error;
    }

    this.events.emit(LabifyEvents.REVIEW_CREATED, {
      reviewId: review.reviewId,
      collaborationId,
      reviewerId: user.id,
    } satisfies ReviewCreatedEvent);

    return review;
  }

  async listReviews(collaborationId: string, user: AuthUser) {
    await this.findOne(collaborationId, user);
    return this.reviewRepository.find({
      where: { collaborationId },
      order: { createdAt: "ASC" },
    });
  }

  private detailQuery() {
    return this.collaborationRepository
      .createQueryBuilder("collab")
      .leftJoinAndSelect("collab.participants", "participant")
      .leftJoin("participant.user", "participantUser")
      .addSelect(["participantUser.userId", "participantUser.fullName", "participantUser.photoPath"])
      .leftJoinAndSelect("collab.items", "item");
  }

  private async getWithParticipants(collaborationId: string) {
    const collaboration = await this.collaborationRepository.findOne({
      where: { collaborationId },
      relations: { participants: true },
    });
    if (!collaboration) throw new NotFoundException("Collaboration not found");
    return collaboration;
  }

  private assertParticipant(collaboration: Collaboration, userId: string) {
    if (!collaboration.participants.some((p) => p.userId === userId)) {
      throw new ForbiddenException("You are not a participant of this collaboration");
    }
  }

  private assertActive(collaboration: Collaboration) {
    if (collaboration.status !== CollaborationStatus.ACTIVE) {
      throw new ConflictException(`This collaboration is ${collaboration.status.toLowerCase()}`);
    }
  }

  private isAdmin(user: AuthUser) {
    return user.roles.includes(AccountRole.ADMIN);
  }
}
