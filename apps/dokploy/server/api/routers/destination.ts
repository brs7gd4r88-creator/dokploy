import {
	createDestintation,
	execAsync,
	execAsyncRemote,
	findDestinationById,
	IS_CLOUD,
	removeDestinationById,
	updateDestinationById,
} from "@dokploy/server";
import { db } from "@dokploy/server/db";
import { TRPCError } from "@trpc/server";
import { desc, eq } from "drizzle-orm";
import { createTRPCRouter, withPermission } from "@/server/api/trpc";
import { audit } from "@/server/api/utils/audit";
import {
	apiCreateDestination,
	apiFindOneDestination,
	apiRemoveDestination,
	apiUpdateDestination,
	destinations,
} from "@/server/db/schema";

export const destinationRouter = createTRPCRouter({
	create: withPermission("destination", "create")
		.input(apiCreateDestination)
		.mutation(async ({ input, ctx }) => {
			try {
				const result = await createDestintation(
					input,
					ctx.session.activeOrganizationId,
				);
				await audit(ctx, {
					action: "create",
					resourceType: "destination",
					resourceId: result.destinationId,
					resourceName: input.name,
				});
				return result;
			} catch (error) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "Error creating the destination",
					cause: error,
				});
			}
		}),
	testConnection: withPermission("destination", "create")
		.input(apiCreateDestination)
		.mutation(async ({ input }) => {
			try {
				const destType = input.destinationType || "s3";
				let rcloneFlags: string[] = [];
				let rcloneDestination = "";

				switch (destType) {
					case "ftp": {
						rcloneFlags = [
							`--ftp-host="${input.ftpHost || ""}"`,
							`--ftp-user="${input.ftpUser || ""}"`,
							`--ftp-pass="$(rclone obscure '${input.ftpPassword || ""}')"`,
							"--retries 1",
							"--low-level-retries 1",
							"--timeout 10s",
							"--contimeout 5s",
						];
						if (input.ftpPort) {
							rcloneFlags.push(`--ftp-port="${input.ftpPort}"`);
						}
						rcloneDestination = `:ftp:${input.ftpPath || "/"}`;
						break;
					}
					case "sftp": {
						rcloneFlags = [
							`--sftp-host="${input.ftpHost || ""}"`,
							`--sftp-user="${input.ftpUser || ""}"`,
							"--retries 1",
							"--low-level-retries 1",
							"--timeout 10s",
							"--contimeout 5s",
						];
						if (input.ftpPort) {
							rcloneFlags.push(`--sftp-port="${input.ftpPort}"`);
						}
						if (input.sftpKeyPath) {
							rcloneFlags.push(`--sftp-key-file="${input.sftpKeyPath}"`);
						} else if (input.ftpPassword) {
							rcloneFlags.push(`--sftp-pass="$(rclone obscure '${input.ftpPassword}')"`)
						}
						rcloneDestination = `:sftp:${input.ftpPath || "/"}`;
						break;
					}
					case "google-drive": {
						rcloneFlags = [
							`--drive-client-id="${input.googleDriveClientId || ""}"`,
							`--drive-client-secret="${input.googleDriveClientSecret || ""}"`,
							`--drive-token='{"access_token":"","token_type":"Bearer","refresh_token":"${input.googleDriveRefreshToken || ""}","expiry":"2000-01-01T00:00:00.000Z"}'`,
							"--retries 1",
							"--low-level-retries 1",
							"--timeout 10s",
							"--contimeout 5s",
						];
						rcloneDestination = input.googleDriveFolderId
							? `:drive:${input.googleDriveFolderId}`
							: `:drive:`;
						break;
					}
					case "s3":
					default: {
						const { secretAccessKey, bucket, region, endpoint, accessKey, provider } =
							input;
						rcloneFlags = [
							`--s3-access-key-id="${accessKey}"`,
							`--s3-secret-access-key="${secretAccessKey}"`,
							`--s3-region="${region}"`,
							`--s3-endpoint="${endpoint}"`,
							"--s3-no-check-bucket",
							"--s3-force-path-style",
							"--retries 1",
							"--low-level-retries 1",
							"--timeout 10s",
							"--contimeout 5s",
						];
						if (provider) {
							rcloneFlags.unshift(`--s3-provider="${provider}"`);
						}
						rcloneDestination = `:s3:${bucket}`;
						break;
					}
				}

				const rcloneCommand = `rclone ls ${rcloneFlags.join(" ")} "${rcloneDestination}"`;

				if (IS_CLOUD && !input.serverId) {
					throw new TRPCError({
						code: "NOT_FOUND",
						message: "Server not found",
					});
				}

				if (IS_CLOUD) {
					await execAsyncRemote(input.serverId || "", rcloneCommand);
				} else {
					await execAsync(rcloneCommand);
				}
			} catch (error) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message:
						error instanceof Error
							? error?.message
							: "Error connecting to destination",
					cause: error,
				});
			}
		}),
	one: withPermission("destination", "read")
		.input(apiFindOneDestination)
		.query(async ({ input, ctx }) => {
			const destination = await findDestinationById(input.destinationId);
			if (destination.organizationId !== ctx.session.activeOrganizationId) {
				throw new TRPCError({
					code: "UNAUTHORIZED",
					message: "You are not allowed to access this destination",
				});
			}
			return destination;
		}),
	all: withPermission("destination", "read").query(async ({ ctx }) => {
		return await db.query.destinations.findMany({
			where: eq(destinations.organizationId, ctx.session.activeOrganizationId),
			orderBy: [desc(destinations.createdAt)],
		});
	}),
	remove: withPermission("destination", "delete")
		.input(apiRemoveDestination)
		.mutation(async ({ input, ctx }) => {
			try {
				const destination = await findDestinationById(input.destinationId);

				if (destination.organizationId !== ctx.session.activeOrganizationId) {
					throw new TRPCError({
						code: "UNAUTHORIZED",
						message: "You are not allowed to delete this destination",
					});
				}
				const result = await removeDestinationById(
					input.destinationId,
					ctx.session.activeOrganizationId,
				);
				await audit(ctx, {
					action: "delete",
					resourceType: "destination",
					resourceId: input.destinationId,
					resourceName: destination.name,
				});
				return result;
			} catch (error) {
				throw error;
			}
		}),
	update: withPermission("destination", "create")
		.input(apiUpdateDestination)
		.mutation(async ({ input, ctx }) => {
			try {
				const destination = await findDestinationById(input.destinationId);
				if (destination.organizationId !== ctx.session.activeOrganizationId) {
					throw new TRPCError({
						code: "UNAUTHORIZED",
						message: "You are not allowed to update this destination",
					});
				}
				const result = await updateDestinationById(input.destinationId, {
					...input,
					organizationId: ctx.session.activeOrganizationId,
				});
				await audit(ctx, {
					action: "update",
					resourceType: "destination",
					resourceId: input.destinationId,
					resourceName: input.name,
				});
				return result;
			} catch (error) {
				throw error;
			}
		}),
});
