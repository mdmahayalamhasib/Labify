import { BadRequestException } from "@nestjs/common";
import type { MulterOptions } from "@nestjs/platform-express/multer/interfaces/multer-options.interface";
import { randomUUID } from "crypto";
import { mkdirSync } from "fs";
import { diskStorage } from "multer";
import { extname, join } from "path";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

const PDF_TYPES: Record<string, string> = {
  "application/pdf": ".pdf",
};

function uploadOptions(folder: string, allowed: Record<string, string>, label: string): MulterOptions {
  const directory = join(process.cwd(), "uploads", folder);

  return {
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    storage: diskStorage({
      destination: (_req, _file, callback) => {
        mkdirSync(directory, { recursive: true });
        callback(null, directory);
      },
      // The client's file name is never used on disk.
      filename: (_req, file, callback) => {
        callback(null, `${randomUUID()}${allowed[file.mimetype] ?? extname(file.originalname)}`);
      },
    }),
    fileFilter: (_req, file, callback) => {
      if (!allowed[file.mimetype]) {
        callback(new BadRequestException(`Only ${label} files are allowed`), false);
        return;
      }
      callback(null, true);
    },
  };
}

export const imageUpload = (folder: string) => uploadOptions(folder, IMAGE_TYPES, "JPEG or PNG");
export const pdfUpload = (folder: string) => uploadOptions(folder, PDF_TYPES, "PDF");

export function publicUploadPath(folder: string, file: Express.Multer.File): string {
  return `/uploads/${folder}/${file.filename}`;
}

export function requireFile(file: Express.Multer.File | undefined): Express.Multer.File {
  if (!file) throw new BadRequestException("Attach a file in the 'file' field");
  return file;
}
