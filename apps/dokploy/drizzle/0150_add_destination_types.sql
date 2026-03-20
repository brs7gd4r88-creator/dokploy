-- Add destinationType enum
CREATE TYPE "public"."destinationType" AS ENUM('s3', 'ftp', 'sftp', 'google-drive');--> statement-breakpoint

-- Add new columns to destination table
ALTER TABLE "destination" ADD COLUMN "destinationType" "destinationType" DEFAULT 's3' NOT NULL;--> statement-breakpoint
ALTER TABLE "destination" ADD COLUMN "ftpHost" text;--> statement-breakpoint
ALTER TABLE "destination" ADD COLUMN "ftpPort" integer;--> statement-breakpoint
ALTER TABLE "destination" ADD COLUMN "ftpUser" text;--> statement-breakpoint
ALTER TABLE "destination" ADD COLUMN "ftpPassword" text;--> statement-breakpoint
ALTER TABLE "destination" ADD COLUMN "ftpPath" text;--> statement-breakpoint
ALTER TABLE "destination" ADD COLUMN "sftpKeyPath" text;--> statement-breakpoint
ALTER TABLE "destination" ADD COLUMN "googleDriveClientId" text;--> statement-breakpoint
ALTER TABLE "destination" ADD COLUMN "googleDriveClientSecret" text;--> statement-breakpoint
ALTER TABLE "destination" ADD COLUMN "googleDriveRefreshToken" text;--> statement-breakpoint
ALTER TABLE "destination" ADD COLUMN "googleDriveFolderId" text;--> statement-breakpoint

-- Make S3-specific columns nullable for non-S3 destinations
ALTER TABLE "destination" ALTER COLUMN "accessKey" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "destination" ALTER COLUMN "secretAccessKey" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "destination" ALTER COLUMN "bucket" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "destination" ALTER COLUMN "region" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "destination" ALTER COLUMN "endpoint" DROP NOT NULL;
