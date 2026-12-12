import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CreditLedger } from "../credit-ledger/entities/credit-ledger.entity";
import { LabMember } from "../labs/entities/lab-member.entity";
import { Badge } from "./entities/badge.entity";
import { UserBadge } from "./entities/user-badge.entity";
import { RewardsController } from "./rewards.controller";
import { RewardsListener } from "./rewards.listener";
import { RewardsService } from "./rewards.service";

@Module({
  imports: [TypeOrmModule.forFeature([Badge, UserBadge, CreditLedger, LabMember])],
  controllers: [RewardsController],
  providers: [RewardsService, RewardsListener],
  exports: [RewardsService],
})
export class RewardsModule {}
