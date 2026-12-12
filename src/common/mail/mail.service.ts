import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  attachments?: { filename: string; content: Buffer | string; contentType?: string }[];
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    const host = config.get<string>("MAILER_HOST");
    this.from = config.get<string>("MAILER_FROM") ?? "Labify <no-reply@localhost>";
    this.transporter = host
      ? nodemailer.createTransport({
          host,
          port: Number(config.get<string>("MAILER_PORT") ?? 587),
          secure: config.get<string>("MAILER_SECURE") === "true",
          auth: config.get<string>("MAILER_USER")
            ? {
                user: config.get<string>("MAILER_USER"),
                pass: config.get<string>("MAILER_PASSWORD"),
              }
            : undefined,
        })
      : null;
  }

  // A mail failure must never fail the request that triggered it.
  async send(message: MailMessage): Promise<boolean> {
    if (!this.transporter) {
      this.logger.log(`Mail to ${message.to}: ${message.subject}\n${message.text}`);
      return false;
    }

    try {
      await this.transporter.sendMail({ from: this.from, ...message });
      return true;
    } catch (error) {
      this.logger.warn(
        `Could not send "${message.subject}" to ${message.to}: ${
          error instanceof Error ? error.message : error
        }`,
      );
      return false;
    }
  }

  frontendLink(path: string): string {
    const base = (this.config.get<string>("FRONTEND_URL") ?? "http://localhost:3000").replace(/\/$/, "");
    return `${base}${path.startsWith("/") ? path : `/${path}`}`;
  }
}
