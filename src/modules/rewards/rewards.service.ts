import { Injectable, Logger } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { InjectRepository } from "@nestjs/typeorm";
import { MoreThanOrEqual, QueryFailedError, Repository } from "typeorm";
import { BadgeAwardedEvent, LabifyEvents } from "@/common/events/labify-events";
import { CreditLedger } from "../credit-ledger/entities/credit-ledger.entity";
import { Badge } from "./entities/badge.entity";
import { UserBadge } from "./entities/user-badge.entity";
import { BADGE_THRESHOLDS, REWARD_RULES, RewardType } from "./reward-rules";

@Injectable()
export class RewardsService {
  private readonly logger = new Logger(RewardsService.name);

  constructor(
    @InjectRepository(CreditLedger)
    private readonly ledgerRepository: Repository<CreditLedger>,
    @InjectRepository(Badge)
    private readonly badgeRepository: Repository<Badge>,
    @InjectRepository(UserBadge)
    private readonly userBadgeRepository: Repository<UserBadge>,
    private readonly events: EventEmitter2,
  ) {}

  // Returns the ledger entry, or null when the reward was already paid or the daily cap is hit.
  async award(
    userId: string,
    type: RewardType,
    refId: string,
    amount?: number,
  ): Promise<CreditLedger | null> {
    const rule = REWARD_RULES[type];
    const credits = Number((amount ?? rule.amount ?? 0).toFixed(2));
    if (credits <= 0) return null;

    const alreadyPaid = await this.ledgerRepository.exist({
      where: { userId, refType: type, refId },
    });
    if (alreadyPaid) return null;

    const todayCount = await this.ledgerRepository.count({
      where: { userId, refType: type, createdAt: MoreThanOrEqual(startOfUtcDay()) },
    });
    if (todayCount >= rule.dailyCap) {
      this.logger.log(`Daily cap reached for ${type} by user ${userId}`);
      return null;
    }

    let entry: CreditLedger;
    try {
      entry = await this.ledgerRepository.save(
        this.ledgerRepository.create({
          userId,
          amount: credits,
          reason: rule.reason,
          refType: type,
          refId,
        }),
      );
    } catch (error) {
      // A concurrent award for the same source won the race.
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string })?.code === "23505"
      ) {
        return null;
      }
      throw error;
    }

    await this.checkBadges(userId, type);
    return entry;
  }

  listBadges() {
    return this.badgeRepository.find({ order: { name: "ASC" } });
  }

  userBadges(userId: string) {
    return this.userBadgeRepository.find({
      where: { userId },
      relations: { badge: true },
      order: { awardedAt: "ASC" },
    });
  }

  private async checkBadges(userId: string, type: RewardType) {
    const thresholds = BADGE_THRESHOLDS.filter((t) => t.type === type);
    if (thresholds.length === 0) return;

    const count = await this.ledgerRepository.count({ where: { userId, refType: type } });
    for (const threshold of thresholds) {
      if (count < threshold.count) continue;
      const badge = await this.badgeRepository.findOne({ where: { code: threshold.code } });
      if (!badge) continue;
      const owned = await this.userBadgeRepository.exist({
        where: { userId, badgeId: badge.badgeId },
      });
      if (owned) continue;

      try {
        await this.userBadgeRepository.save(
          this.userBadgeRepository.create({ userId, badgeId: badge.badgeId }),
        );
      } catch (error) {
        if (
          error instanceof QueryFailedError &&
          (error.driverError as { code?: string })?.code === "23505"
        ) {
          continue;
        }
        throw error;
      }

      this.events.emit(LabifyEvents.BADGE_AWARDED, {
        userId,
        code: badge.code,
        name: badge.name,
      } satisfies BadgeAwardedEvent);
    }
  }
}

function startOfUtcDay() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
