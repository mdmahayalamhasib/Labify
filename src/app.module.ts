import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { TaskModule } from "./modules/task/task.module";
import { ConfigModule } from "@nestjs/config";
import { MailModule } from "@/common/mail/mail.module";
import { PostgresDatabaseProviderModule } from "@/providers/database/postgres/provider.module";
import { AppController } from "@/src/app.controller";
import { AppService } from "@/src/app.service";
import global_config from "@/config/global_config";
import { BullModule } from "@nestjs/bull";
import { ProjectModule } from "@/modules/project/project.module";
import { MilestoneModule } from "./modules/milestone/milestone.module";
import { CreditLedgerModule } from "./modules/credit-ledger/credit-ledger.module";
import { EquipmentModule } from "./modules/equipment/equipment.module";
import { EquipmentRuleModule } from "./modules/equipment-rule/equipment-rule.module";
import { MaintenanceTicketModule } from "./modules/maintenance-ticket/maintenance-ticket.module";
import { BookingModule } from "./modules/booking/booking.module";
import { AuthModule } from "@/modules/auth/auth.module";
import { LabsModule } from "@/modules/labs/labs.module";
import { NotificationsModule } from "@/modules/notifications/notifications.module";
import { CollaborationModule } from "@/modules/collaboration/collaboration.module";
import { MeetingsModule } from "@/modules/meetings/meetings.module";
import { RewardsModule } from "@/modules/rewards/rewards.module";
import { AdminModule } from "@/modules/admin/admin.module";

@Module({
  imports: [
    PostgresDatabaseProviderModule,
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    MailModule,
    ProjectModule,
    MilestoneModule,
    TaskModule,
    CreditLedgerModule,
    EquipmentModule,
    EquipmentRuleModule,
    MaintenanceTicketModule,
    BookingModule,
    LabsModule,
    AuthModule,
    NotificationsModule,
    CollaborationModule,
    MeetingsModule,
    RewardsModule,
    AdminModule,

    ConfigModule.forRoot({
      isGlobal: true,
      load: [],
    }),

    BullModule.forRoot({
      url: process.env.REDIS_URL,
    }),

    ConfigModule.forRoot({
      isGlobal: true,
      load: [global_config],
    }),
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
