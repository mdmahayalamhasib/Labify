import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { InjectRepository } from "@nestjs/typeorm";
import { Brackets, DataSource, QueryFailedError, Repository } from "typeorm";
import { AccountRole } from "@/common/enums/account-role.enum";
import {
  LabifyEvents,
  ProposalCreatedEvent,
  ProposalDecidedEvent,
} from "@/common/events/labify-events";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { LabMember } from "../labs/entities/lab-member.entity";
import { CreateBoardPostDto, UpdateBoardPostDto } from "./dto/board-post.dto";
import { CreateProposalDto, DecideProposalDto } from "./dto/proposal.dto";
import { AgreementItem } from "./entities/agreement-item.entity";
import { BoardPost } from "./entities/board-post.entity";
import { CollabParticipant } from "./entities/collab-participant.entity";
import { Collaboration } from "./entities/collaboration.entity";
import { Proposal } from "./entities/proposal.entity";
import {
  AgreementItemKind,
  BoardPostKind,
  BoardPostStatus,
  ParticipantRole,
  ProposalStatus,
} from "./enums/collaboration.enums";

const MAX_PAGE_SIZE = 100;
const PUBLIC_USER_FIELDS = (alias: string) => [
  `${alias}.userId`,
  `${alias}.fullName`,
  `${alias}.photoPath`,
  `${alias}.verificationStatus`,
];

@Injectable()
export class BoardPostsService {
  constructor(
    @InjectRepository(BoardPost)
    private readonly postRepository: Repository<BoardPost>,
    @InjectRepository(Proposal)
    private readonly proposalRepository: Repository<Proposal>,
    @InjectRepository(LabMember)
    private readonly memberRepository: Repository<LabMember>,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  async list(query: {
    q?: string;
    kind?: BoardPostKind;
    skill?: string;
    status?: BoardPostStatus;
    authorId?: string;
    page: number;
    limit: number;
  }) {
    const page = Math.max(query.page, 1);
    const limit = Math.min(Math.max(query.limit, 1), MAX_PAGE_SIZE);
    const qb = this.postRepository
      .createQueryBuilder("post")
      .leftJoin("post.author", "author")
      .addSelect(PUBLIC_USER_FIELDS("author"))
      .leftJoin("post.lab", "lab")
      .addSelect(["lab.labId", "lab.name", "lab.logoPath"])
      .where("post.status = :status", { status: query.status ?? BoardPostStatus.OPEN });

    if (query.q) {
      qb.andWhere(
        new Brackets((sub) => {
          sub.where("post.title ILIKE :q").orWhere("post.description ILIKE :q");
        }),
        { q: `%${query.q}%` },
      );
    }
    if (query.kind) qb.andWhere("post.kind = :kind", { kind: query.kind });
    if (query.skill) {
      qb.andWhere(
        "EXISTS (SELECT 1 FROM unnest(post.skills) AS s WHERE s ILIKE :skill)",
        { skill: `%${query.skill}%` },
      );
    }
    if (query.authorId) qb.andWhere("post.authorId = :authorId", { authorId: query.authorId });

    const [data, total] = await qb
      .orderBy("post.createdAt", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(postId: string) {
    const post = await this.postRepository
      .createQueryBuilder("post")
      .leftJoin("post.author", "author")
      .addSelect(PUBLIC_USER_FIELDS("author"))
      .leftJoin("post.lab", "lab")
      .addSelect(["lab.labId", "lab.name", "lab.logoPath"])
      .where("post.postId = :postId", { postId })
      .getOne();
    if (!post) throw new NotFoundException("Board post not found");
    return post;
  }

  async create(dto: CreateBoardPostDto, user: AuthUser) {
    if (dto.labId) await this.assertLabMember(dto.labId, user.id);
    const post = this.postRepository.create({
      ...dto,
      skills: this.cleanSkills(dto.skills),
      authorId: user.id,
    });
    return this.postRepository.save(post);
  }

  async update(postId: string, dto: UpdateBoardPostDto, user: AuthUser) {
    const post = await this.getPost(postId);
    if (post.authorId !== user.id) {
      throw new ForbiddenException("Only the author can edit this post");
    }
    Object.assign(post, dto);
    if (dto.skills) post.skills = this.cleanSkills(dto.skills);
    return this.postRepository.save(post);
  }

  async remove(postId: string, user: AuthUser) {
    const post = await this.getPost(postId);
    if (post.authorId !== user.id && !this.isAdmin(user)) {
      throw new ForbiddenException("Only the author or an admin can delete this post");
    }
    await this.postRepository.delete({ postId });
    return { message: "Board post deleted successfully" };
  }

  async createProposal(postId: string, dto: CreateProposalDto, user: AuthUser) {
    const post = await this.getPost(postId);
    if (post.authorId === user.id) {
      throw new BadRequestException("You cannot send a proposal to your own post");
    }
    if (post.status !== BoardPostStatus.OPEN) {
      throw new BadRequestException("This post is closed to new proposals");
    }

    let proposal: Proposal;
    try {
      proposal = await this.proposalRepository.save(
        this.proposalRepository.create({ postId, senderId: user.id, message: dto.message }),
      );
    } catch (error) {
      if (this.isPgError(error, "23505")) {
        throw new ConflictException("You already have a pending proposal on this post");
      }
      throw error;
    }

    this.events.emit(LabifyEvents.PROPOSAL_CREATED, {
      proposalId: proposal.proposalId,
      postId,
      postTitle: post.title,
      postAuthorId: post.authorId,
      senderId: user.id,
    } satisfies ProposalCreatedEvent);

    return proposal;
  }

  async listPostProposals(postId: string, user: AuthUser) {
    const post = await this.getPost(postId);
    if (post.authorId !== user.id && !this.isAdmin(user)) {
      throw new ForbiddenException("Only the author can see proposals on this post");
    }
    return this.proposalsQuery().where("proposal.postId = :postId", { postId }).getMany();
  }

  mine(user: AuthUser) {
    return this.proposalsQuery().where("proposal.senderId = :userId", { userId: user.id }).getMany();
  }

  inbox(user: AuthUser) {
    return this.proposalsQuery().where("post.authorId = :userId", { userId: user.id }).getMany();
  }

  async decide(proposalId: string, dto: DecideProposalDto, user: AuthUser) {
    const result = await this.dataSource.transaction(async (manager) => {
      const proposal = await manager.findOne(Proposal, {
        where: { proposalId },
        lock: { mode: "pessimistic_write" },
      });
      if (!proposal) throw new NotFoundException("Proposal not found");

      const post = await manager.findOne(BoardPost, { where: { postId: proposal.postId } });
      if (!post) throw new NotFoundException("Board post not found");
      if (post.authorId !== user.id) {
        throw new ForbiddenException("Only the post author can decide on this proposal");
      }
      if (proposal.status !== ProposalStatus.PENDING) {
        throw new ConflictException(`This proposal is already ${proposal.status.toLowerCase()}`);
      }

      proposal.status = dto.status;
      proposal.decidedAt = new Date();
      await manager.save(proposal);

      if (dto.status !== ProposalStatus.ACCEPTED) return { proposal, post };

      const collaboration = await manager.save(
        manager.create(Collaboration, {
          postId: post.postId,
          proposalId: proposal.proposalId,
          title: post.title,
        }),
      );
      await manager.save([
        manager.create(CollabParticipant, {
          collaborationId: collaboration.collaborationId,
          userId: post.authorId,
          role: ParticipantRole.OWNER,
        }),
        manager.create(CollabParticipant, {
          collaborationId: collaboration.collaborationId,
          userId: proposal.senderId,
          role: ParticipantRole.PARTNER,
        }),
      ]);
      await manager.save(
        Object.values(AgreementItemKind).map((kind) =>
          manager.create(AgreementItem, {
            collaborationId: collaboration.collaborationId,
            kind,
            content: "",
            agreedByUserIds: [],
          }),
        ),
      );
      return { proposal, post, collaborationId: collaboration.collaborationId };
    });

    this.events.emit(LabifyEvents.PROPOSAL_DECIDED, {
      proposalId: result.proposal.proposalId,
      postId: result.post.postId,
      postTitle: result.post.title,
      postAuthorId: result.post.authorId,
      senderId: result.proposal.senderId,
      status: result.proposal.status,
      collaborationId: result.collaborationId,
    } satisfies ProposalDecidedEvent);

    return { ...result.proposal, collaborationId: result.collaborationId };
  }

  async withdraw(proposalId: string, user: AuthUser) {
    const proposal = await this.proposalRepository.findOne({ where: { proposalId } });
    if (!proposal) throw new NotFoundException("Proposal not found");
    if (proposal.senderId !== user.id) {
      throw new ForbiddenException("You can only withdraw your own proposals");
    }
    if (proposal.status !== ProposalStatus.PENDING) {
      throw new ConflictException("Only pending proposals can be withdrawn");
    }
    proposal.status = ProposalStatus.WITHDRAWN;
    proposal.decidedAt = new Date();
    return this.proposalRepository.save(proposal);
  }

  private proposalsQuery() {
    return this.proposalRepository
      .createQueryBuilder("proposal")
      .innerJoin("proposal.post", "post")
      .addSelect(["post.postId", "post.title", "post.authorId", "post.status"])
      .leftJoin("proposal.sender", "sender")
      .addSelect(PUBLIC_USER_FIELDS("sender"))
      .orderBy("proposal.createdAt", "DESC");
  }

  private async getPost(postId: string) {
    const post = await this.postRepository.findOne({ where: { postId } });
    if (!post) throw new NotFoundException("Board post not found");
    return post;
  }

  private async assertLabMember(labId: string, userId: string) {
    const isMember = await this.memberRepository.exist({ where: { labId, userId } });
    if (!isMember) {
      throw new ForbiddenException("You can only post on behalf of a lab you belong to");
    }
  }

  private cleanSkills(skills?: string[]) {
    return [...new Set((skills ?? []).map((s) => s.trim()).filter(Boolean))];
  }

  private isAdmin(user: AuthUser) {
    return user.roles.includes(AccountRole.ADMIN);
  }

  private isPgError(error: unknown, code: string) {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string })?.code === code
    );
  }
}
