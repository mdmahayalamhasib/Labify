import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, IsNull, Repository } from "typeorm";
import { MailService } from "@/common/mail/mail.service";
import { User } from "../users/entities/user.entity";
import { Notification } from "./entities/notification.entity";

const MAX_PAGE_SIZE = 100;

export interface NotifyInput {
  type: string;
  title: string;
  body: string;
  link?: string;
  // Send an email even when the user turned email notifications off.
  forceEmail?: boolean;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly mail: MailService,
  ) {}

  async notify(userIds: string[], input: NotifyInput): Promise<void> {
    const unique = [...new Set(userIds)];
    if (unique.length === 0) return;

    await this.notificationRepository.save(
      unique.map((userId) =>
        this.notificationRepository.create({
          userId,
          type: input.type,
          title: input.title,
          body: input.body,
          link: input.link ?? null,
        }),
      ),
    );

    const recipients = await this.userRepository.find({ where: { userId: In(unique) } });
    await Promise.all(
      recipients
        .filter((user) => input.forceEmail || user.notifyByEmail)
        .map((user) =>
          this.mail.send({
            to: user.email,
            subject: `Labify: ${input.title}`,
            text: `${input.body}${input.link ? `\n\nOpen: ${this.mail.frontendLink(input.link)}` : ""}`,
          }),
        ),
    );
  }

  async list(userId: string, page: number, limit: number, unreadOnly = false) {
    const take = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
    const current = Math.max(page, 1);
    const where = { userId, ...(unreadOnly ? { readAt: IsNull() } : {}) };

    const [data, total] = await this.notificationRepository.findAndCount({
      where,
      order: { createdAt: "DESC" },
      skip: (current - 1) * take,
      take,
    });
    const unread = await this.notificationRepository.count({
      where: { userId, readAt: IsNull() },
    });

    return {
      data,
      meta: { page: current, limit: take, total, totalPages: Math.ceil(total / take), unread },
    };
  }

  async markRead(userId: string, notificationId: string) {
    const notification = await this.notificationRepository.findOne({
      where: { notificationId, userId },
    });
    if (!notification) throw new NotFoundException("Notification not found");
    if (!notification.readAt) {
      notification.readAt = new Date();
      await this.notificationRepository.save(notification);
    }
    return notification;
  }

  async markAllRead(userId: string) {
    const result = await this.notificationRepository.update(
      { userId, readAt: IsNull() },
      { readAt: new Date() },
    );
    return { updated: result.affected ?? 0 };
  }

  async setEmailPreference(userId: string, notifyByEmail: boolean) {
    await this.userRepository.update({ userId }, { notifyByEmail });
    return { notifyByEmail };
  }
}
