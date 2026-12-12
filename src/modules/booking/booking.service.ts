import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";

import { InjectRepository } from "@nestjs/typeorm";
import {
  And,
  DataSource,
  EntityManager,
  In,
  IsNull,
  LessThan,
  MoreThan,
  MoreThanOrEqual,
  Not,
  Repository,
} from "typeorm";

import { CreateBookingDto } from "./dto/create-booking.dto";
import { UpdateBookingDto } from "./dto/update-booking.dto";

import { Booking } from "./entities/booking.entity";
import { Equipment } from "../equipment/entities/equipment.entity";
import { EquipmentRule } from "../equipment-rule/entities/equipment-rule.entity";
import { MaintenanceTicket } from "../maintenance-ticket/entities/maintenance-ticket.entity";
import { CreditLedger } from "../credit-ledger/entities/credit-ledger.entity";
import { MaintenanceStatus } from "../../common/enums/maintenance-status.enum";
import { BookingStatus } from "../../common/enums/booking-status.enum";
import { EquipmentStatus } from "../../common/enums/equipment-status.enum";
import { AccountRole } from "../../common/enums/account-role.enum";
import { AuthUser } from "../../common/interfaces/auth-user.interface";

@Injectable()
export class BookingService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,

    @InjectRepository(Equipment)
    private readonly equipmentRepository: Repository<Equipment>,

    @InjectRepository(EquipmentRule)
    private readonly equipmentRuleRepository: Repository<EquipmentRule>,

    @InjectRepository(MaintenanceTicket)
    private readonly maintenanceTicketRepository: Repository<MaintenanceTicket>,

    private readonly dataSource: DataSource,
  ) {}

  async createBooking(dto: CreateBookingDto, user: AuthUser) {
    const equipment = await this.equipmentRepository.findOne({
      where: { equipmentId: dto.equipmentId },
    });

    if (!equipment) {
      throw new NotFoundException("Equipment not found");
    }

    if (equipment.status !== EquipmentStatus.AVAILABLE) {
      throw new BadRequestException("Equipment is not available for booking");
    }

    const startTime = new Date(dto.startTime);
    const endTime = new Date(dto.endTime);

    await this.assertValidSlot(dto.equipmentId, startTime, endTime);
    await this.assertNoMaintenanceDowntime(dto.equipmentId, startTime, endTime);
    await this.assertRulesAllow(dto.equipmentId, startTime, endTime, user.id);

    return await this.dataSource.transaction(async (manager) => {
      const locked = await manager.findOne(Equipment, {
        where: { equipmentId: dto.equipmentId },
        lock: { mode: "pessimistic_write" },
      });

      if (!locked) {
        throw new NotFoundException("Equipment not found");
      }

      await this.assertValidSlot(dto.equipmentId, startTime, endTime, undefined, manager);
      await this.assertNoMaintenanceDowntime(
        dto.equipmentId,
        startTime,
        endTime,
        manager,
      );
      await this.assertRulesAllow(
        dto.equipmentId,
        startTime,
        endTime,
        user.id,
        undefined,
        manager,
      );

      const booking = await manager.save(
        manager.create(Booking, {
          equipmentId: dto.equipmentId,
          userId: user.id,
          startTime,
          endTime,
          purpose: dto.purpose,
          status: locked.requiresApproval
            ? BookingStatus.PENDING
            : BookingStatus.APPROVED,
        }),
      );

      await manager.save(
        manager.create(CreditLedger, {
          userId: user.id,
          amount: this.creditAmount(startTime, endTime),
          reason: "Equipment booking",
          refType: "booking",
          refId: booking.bookingId,
        }),
      );

      return booking;
    });
  }

  async getAllBookings(
    page: number,
    limit: number,
    equipmentId?: string,
    userId?: string,
    status?: BookingStatus,
  ) {
    const [bookings, total] = await this.bookingRepository.findAndCount({
      where: {
        ...(equipmentId ? { equipmentId } : {}),
        ...(userId ? { userId } : {}),
        ...(status ? { status } : {}),
      },
      relations: {
        equipment: true,
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data: bookings,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
  async getBookingById(id: string) {
    const booking = await this.bookingRepository.findOne({
      where: { bookingId: id },
      relations: {
        equipment: true,
      },
    });
    if (!booking) {
      throw new NotFoundException("Booking not found");
    }
    return booking;
  }
  async updateBooking(id: string, dto: UpdateBookingDto, user: AuthUser) {
    const booking = await this.bookingRepository.findOne({
      where: { bookingId: id },
      relations: {
        equipment: true,
      },
    });

    if (!booking) {
      throw new NotFoundException("Booking not found");
    }

    const isStaff = this.isStaff(user);

    if (!isStaff && booking.userId !== user.id) {
      throw new ForbiddenException("You can only modify your own bookings");
    }

    if (!isStaff && dto.status && dto.status !== BookingStatus.CANCELLED) {
      throw new ForbiddenException(
        "Only a lab owner or admin can approve, reject or complete a booking",
      );
    }

    const startTime = dto.startTime ? new Date(dto.startTime) : booking.startTime;
    const endTime = dto.endTime ? new Date(dto.endTime) : booking.endTime;
    const timesChanged = Boolean(dto.startTime || dto.endTime);

    if (timesChanged || dto.status === BookingStatus.APPROVED) {
      await this.assertValidSlot(booking.equipmentId, startTime, endTime, id);
      await this.assertRulesAllow(
        booking.equipmentId,
        startTime,
        endTime,
        booking.userId,
        id,
      );
    }

    if (timesChanged || dto.status === BookingStatus.APPROVED) {
      await this.assertNoMaintenanceDowntime(
        booking.equipmentId,
        startTime,
        endTime,
      );
    }

    const wasCancelled = booking.status === BookingStatus.CANCELLED;
    Object.assign(booking, dto);
    booking.startTime = startTime;
    booking.endTime = endTime;

    if (
      isStaff &&
      (dto.status === BookingStatus.APPROVED ||
        dto.status === BookingStatus.REJECTED)
    ) {
      booking.reviewedById = user.id;
    }

    if (
      !isStaff &&
      timesChanged &&
      booking.status === BookingStatus.APPROVED &&
      booking.equipment.requiresApproval
    ) {
      booking.status = BookingStatus.PENDING;
    }

    return await this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(booking);
      if (!wasCancelled && saved.status === BookingStatus.CANCELLED) {
        await this.refundBooking(manager, saved);
      }
      return saved;
    });
  }

  async deleteBooking(id: string, user: AuthUser) {
    const booking = await this.bookingRepository.findOne({
      where: { bookingId: id },
    });

    if (!booking) {
      throw new NotFoundException("Booking not found");
    }

    if (!this.isStaff(user) && booking.userId !== user.id) {
      throw new ForbiddenException("You can only delete your own bookings");
    }

    await this.dataSource.transaction(async (manager) => {
      if (booking.status !== BookingStatus.CANCELLED) {
        await this.refundBooking(manager, booking);
      }
      await manager.delete(Booking, id);
    });
    return { message: "Booking deleted successfully" };
  }

  private isStaff(user: AuthUser) {
    return (
      user.roles.includes(AccountRole.ADMIN) ||
      user.roles.includes(AccountRole.LAB_OWNER)
    );
  }

  private async assertRulesAllow(
    equipmentId: string,
    startTime: Date,
    endTime: Date,
    userId?: string,
    excludeBookingId?: string,
    manager?: EntityManager,
  ) {
    const rules = await this.rulesOf(manager).find({
      where: { equipmentId, isActive: true },
    });

    const minutes = (endTime.getTime() - startTime.getTime()) / 60000;
    let weeklyQuota: number | undefined;
    let bufferMinutes = 0;

    for (const rule of rules) {
      if (rule.maxBookingMinutes != null && minutes > rule.maxBookingMinutes) {
        throw new BadRequestException(
          `Booking exceeds the maximum of ${rule.maxBookingMinutes} minutes for this equipment`,
        );
      }

      if (
        rule.advanceBookingDays != null &&
        startTime.getTime() > Date.now() + rule.advanceBookingDays * 86400000
      ) {
        throw new BadRequestException(
          `This equipment can be booked at most ${rule.advanceBookingDays} days in advance`,
        );
      }

      if (rule.weeklyQuota != null) {
        weeklyQuota =
          weeklyQuota == null
            ? rule.weeklyQuota
            : Math.min(weeklyQuota, rule.weeklyQuota);
      }

      if (rule.bufferMinutes != null) {
        bufferMinutes = Math.max(bufferMinutes, rule.bufferMinutes);
      }
    }

    if (userId && weeklyQuota != null) {
      await this.assertWeeklyQuota(
        equipmentId,
        userId,
        startTime,
        weeklyQuota,
        excludeBookingId,
        manager,
      );
    }

    if (bufferMinutes > 0) {
      await this.assertBuffer(
        equipmentId,
        startTime,
        endTime,
        bufferMinutes,
        excludeBookingId,
        manager,
      );
    }
  }

  private async assertWeeklyQuota(
    equipmentId: string,
    userId: string,
    startTime: Date,
    weeklyQuota: number,
    excludeBookingId?: string,
    manager?: EntityManager,
  ) {
    const weekStart = this.startOfIsoWeek(startTime);
    const weekEnd = new Date(weekStart.getTime() + 7 * 86400000);
    const count = await this.bookingsOf(manager).count({
      where: {
        equipmentId,
        userId,
        status: In([BookingStatus.PENDING, BookingStatus.APPROVED]),
        startTime: And(MoreThanOrEqual(weekStart), LessThan(weekEnd)),
        ...(excludeBookingId ? { bookingId: Not(excludeBookingId) } : {}),
      },
    });

    if (count >= weeklyQuota) {
      throw new ConflictException(
        `Weekly booking quota of ${weeklyQuota} has been reached for this equipment`,
      );
    }
  }

  private async assertBuffer(
    equipmentId: string,
    startTime: Date,
    endTime: Date,
    bufferMinutes: number,
    excludeBookingId?: string,
    manager?: EntityManager,
  ) {
    const bufferMs = bufferMinutes * 60000;
    const nearby = await this.bookingsOf(manager).find({
      where: {
        equipmentId,
        status: In([BookingStatus.PENDING, BookingStatus.APPROVED]),
        startTime: LessThan(new Date(endTime.getTime() + bufferMs)),
        endTime: MoreThan(new Date(startTime.getTime() - bufferMs)),
        ...(excludeBookingId ? { bookingId: Not(excludeBookingId) } : {}),
      },
    });

    const tooClose = nearby.some((other) => {
      const overlaps =
        startTime < other.endTime && endTime > other.startTime;
      if (overlaps) return false;
      const gapAfterPrevious = startTime.getTime() - other.endTime.getTime();
      const gapBeforeNext = other.startTime.getTime() - endTime.getTime();
      return (
        (gapAfterPrevious >= 0 && gapAfterPrevious < bufferMs) ||
        (gapBeforeNext >= 0 && gapBeforeNext < bufferMs)
      );
    });

    if (tooClose) {
      throw new ConflictException(
        `Bookings on this equipment need ${bufferMinutes} minutes between them`,
      );
    }
  }

  private async assertNoMaintenanceDowntime(
    equipmentId: string,
    startTime: Date,
    endTime: Date,
    manager?: EntityManager,
  ) {
    const active = {
      equipmentId,
      status: In([MaintenanceStatus.OPEN, MaintenanceStatus.IN_PROGRESS]),
      downtimeStart: LessThan(endTime),
    };

    const downtime = await this.ticketsOf(manager).findOne({
      where: [
        { ...active, downtimeEnd: MoreThan(startTime) },
        { ...active, downtimeEnd: IsNull() },
      ],
    });

    if (downtime) {
      throw new ConflictException(
        "Equipment is under maintenance during this time slot",
      );
    }
  }

  private async assertValidSlot(
    equipmentId: string,
    startTime: Date,
    endTime: Date,
    excludeBookingId?: string,
    manager?: EntityManager,
  ) {
    if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
      throw new BadRequestException("Invalid startTime or endTime");
    }

    if (endTime <= startTime) {
      throw new BadRequestException("endTime must be after startTime");
    }

    const conflict = await this.bookingsOf(manager).findOne({
      where: {
        equipmentId,
        status: In([BookingStatus.PENDING, BookingStatus.APPROVED]),
        startTime: LessThan(endTime),
        endTime: MoreThan(startTime),
        ...(excludeBookingId ? { bookingId: Not(excludeBookingId) } : {}),
      },
    });

    if (conflict) {
      throw new ConflictException(
        "Equipment is already booked for this time slot",
      );
    }
  }

  private async refundBooking(manager: EntityManager, booking: Booking) {
    const existing = await manager.findOne(CreditLedger, {
      where: { refType: "booking", refId: booking.bookingId, userId: booking.userId },
    });

    const charged = existing ? Math.abs(Number(existing.amount)) : 0;
    if (charged === 0) return;

    const alreadyRefunded = await manager.findOne(CreditLedger, {
      where: {
        refType: "booking-refund",
        refId: booking.bookingId,
        userId: booking.userId,
      },
    });
    if (alreadyRefunded) return;

    await manager.save(
      manager.create(CreditLedger, {
        userId: booking.userId,
        amount: charged,
        reason: "Booking cancelled",
        refType: "booking-refund",
        refId: booking.bookingId,
      }),
    );
  }

  private creditAmount(startTime: Date, endTime: Date) {
    const hours = (endTime.getTime() - startTime.getTime()) / 3600000;
    return -Number(hours.toFixed(2));
  }

  private startOfIsoWeek(date: Date) {
    const utc = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
    const day = utc.getUTCDay() || 7;
    utc.setUTCDate(utc.getUTCDate() - day + 1);
    return utc;
  }

  private bookingsOf(manager?: EntityManager) {
    return manager ? manager.getRepository(Booking) : this.bookingRepository;
  }

  private rulesOf(manager?: EntityManager) {
    return manager
      ? manager.getRepository(EquipmentRule)
      : this.equipmentRuleRepository;
  }

  private ticketsOf(manager?: EntityManager) {
    return manager
      ? manager.getRepository(MaintenanceTicket)
      : this.maintenanceTicketRepository;
  }
}
