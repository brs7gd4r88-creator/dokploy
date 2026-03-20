import { relations } from "drizzle-orm";
import { pgEnum, pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { nanoid } from "nanoid";
import { z } from "zod";
import { organization } from "./account";
import { backups } from "./backups";

export const destinationTypeEnum = pgEnum("destinationType", [
	"s3",
	"ftp",
	"sftp",
	"google-drive",
]);

export const destinations = pgTable("destination", {
	destinationId: text("destinationId")
		.notNull()
		.primaryKey()
		.$defaultFn(() => nanoid()),
	name: text("name").notNull(),
	destinationType: destinationTypeEnum("destinationType")
		.notNull()
		.default("s3"),
	// S3 fields (nullable for non-S3 destinations)
	provider: text("provider"),
	accessKey: text("accessKey"),
	secretAccessKey: text("secretAccessKey"),
	bucket: text("bucket"),
	region: text("region"),
	endpoint: text("endpoint"),
	// FTP/SFTP fields
	ftpHost: text("ftpHost"),
	ftpPort: integer("ftpPort"),
	ftpUser: text("ftpUser"),
	ftpPassword: text("ftpPassword"),
	ftpPath: text("ftpPath"),
	// SFTP-specific: SSH key
	sftpKeyPath: text("sftpKeyPath"),
	// Google Drive fields
	googleDriveClientId: text("googleDriveClientId"),
	googleDriveClientSecret: text("googleDriveClientSecret"),
	googleDriveRefreshToken: text("googleDriveRefreshToken"),
	googleDriveFolderId: text("googleDriveFolderId"),
	// Common
	organizationId: text("organizationId")
		.notNull()
		.references(() => organization.id, { onDelete: "cascade" }),
	createdAt: timestamp("createdAt").notNull().defaultNow(),
});

export const destinationsRelations = relations(
	destinations,
	({ many, one }) => ({
		backups: many(backups),
		organization: one(organization, {
			fields: [destinations.organizationId],
			references: [organization.id],
		}),
	}),
);

const createSchema = createInsertSchema(destinations, {
	destinationId: z.string(),
	name: z.string().min(1),
	destinationType: z.enum(["s3", "ftp", "sftp", "google-drive"]).default("s3"),
	provider: z.string(),
	accessKey: z.string(),
	bucket: z.string(),
	endpoint: z.string(),
	secretAccessKey: z.string(),
	region: z.string(),
	ftpHost: z.string().optional().nullable(),
	ftpPort: z.number().optional().nullable(),
	ftpUser: z.string().optional().nullable(),
	ftpPassword: z.string().optional().nullable(),
	ftpPath: z.string().optional().nullable(),
	sftpKeyPath: z.string().optional().nullable(),
	googleDriveClientId: z.string().optional().nullable(),
	googleDriveClientSecret: z.string().optional().nullable(),
	googleDriveRefreshToken: z.string().optional().nullable(),
	googleDriveFolderId: z.string().optional().nullable(),
});

export const apiCreateDestination = createSchema
	.pick({
		name: true,
		destinationType: true,
		provider: true,
		accessKey: true,
		bucket: true,
		region: true,
		endpoint: true,
		secretAccessKey: true,
		ftpHost: true,
		ftpPort: true,
		ftpUser: true,
		ftpPassword: true,
		ftpPath: true,
		sftpKeyPath: true,
		googleDriveClientId: true,
		googleDriveClientSecret: true,
		googleDriveRefreshToken: true,
		googleDriveFolderId: true,
	})
	.required({ name: true })
	.extend({
		serverId: z.string().optional(),
	});

export const apiFindOneDestination = z.object({
	destinationId: z.string().min(1),
});

export const apiRemoveDestination = createSchema
	.pick({
		destinationId: true,
	})
	.required();

export const apiUpdateDestination = createSchema
	.pick({
		name: true,
		destinationType: true,
		accessKey: true,
		bucket: true,
		region: true,
		endpoint: true,
		secretAccessKey: true,
		destinationId: true,
		provider: true,
		ftpHost: true,
		ftpPort: true,
		ftpUser: true,
		ftpPassword: true,
		ftpPath: true,
		sftpKeyPath: true,
		googleDriveClientId: true,
		googleDriveClientSecret: true,
		googleDriveRefreshToken: true,
		googleDriveFolderId: true,
	})
	.required({ name: true, destinationId: true })
	.extend({
		serverId: z.string().optional(),
	});
