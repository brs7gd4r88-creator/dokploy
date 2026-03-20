import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema";
import { PenBoxIcon, PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { AlertBlock } from "@/components/shared/alert-block";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { api } from "@/utils/api";
import { DESTINATION_TYPES, S3_PROVIDERS } from "./constants";

const addDestination = z.object({
	name: z.string().min(1, "Name is required"),
	destinationType: z.string().min(1, "Destination type is required"),
	// S3 fields
	provider: z.string().optional(),
	accessKeyId: z.string().optional(),
	secretAccessKey: z.string().optional(),
	bucket: z.string().optional(),
	region: z.string().optional(),
	endpoint: z.string().optional(),
	// FTP/SFTP fields
	ftpHost: z.string().optional(),
	ftpPort: z.coerce.number().optional(),
	ftpUser: z.string().optional(),
	ftpPassword: z.string().optional(),
	ftpPath: z.string().optional(),
	sftpKeyPath: z.string().optional(),
	// Google Drive fields
	googleDriveClientId: z.string().optional(),
	googleDriveClientSecret: z.string().optional(),
	googleDriveRefreshToken: z.string().optional(),
	googleDriveFolderId: z.string().optional(),
	// Server
	serverId: z.string().optional(),
});

type AddDestination = z.infer<typeof addDestination>;

interface Props {
	destinationId?: string;
}

export const HandleDestinations = ({ destinationId }: Props) => {
	const [open, setOpen] = useState(false);
	const utils = api.useUtils();
	const { data: servers } = api.server.withSSHKey.useQuery();
	const { data: isCloud } = api.settings.isCloud.useQuery();

	const { mutateAsync, isError, error, isPending } = destinationId
		? api.destination.update.useMutation()
		: api.destination.create.useMutation();

	const { data: destination } = api.destination.one.useQuery(
		{
			destinationId: destinationId || "",
		},
		{
			enabled: !!destinationId,
			refetchOnWindowFocus: false,
		},
	);
	const {
		mutateAsync: testConnection,
		isPending: isPendingConnection,
		error: connectionError,
		isError: isErrorConnection,
	} = api.destination.testConnection.useMutation();

	const form = useForm<AddDestination>({
		defaultValues: {
			destinationType: "s3",
			provider: "",
			accessKeyId: "",
			bucket: "",
			name: "",
			region: "",
			secretAccessKey: "",
			endpoint: "",
			ftpHost: "",
			ftpPort: undefined,
			ftpUser: "",
			ftpPassword: "",
			ftpPath: "",
			sftpKeyPath: "",
			googleDriveClientId: "",
			googleDriveClientSecret: "",
			googleDriveRefreshToken: "",
			googleDriveFolderId: "",
		},
		resolver: zodResolver(addDestination),
	});

	const selectedDestType = form.watch("destinationType");

	useEffect(() => {
		if (destination) {
			form.reset({
				name: destination.name,
				destinationType: destination.destinationType || "s3",
				provider: destination.provider || "",
				accessKeyId: destination.accessKey,
				secretAccessKey: destination.secretAccessKey,
				bucket: destination.bucket,
				region: destination.region,
				endpoint: destination.endpoint,
				ftpHost: destination.ftpHost || "",
				ftpPort: destination.ftpPort || undefined,
				ftpUser: destination.ftpUser || "",
				ftpPassword: destination.ftpPassword || "",
				ftpPath: destination.ftpPath || "",
				sftpKeyPath: destination.sftpKeyPath || "",
				googleDriveClientId: destination.googleDriveClientId || "",
				googleDriveClientSecret: destination.googleDriveClientSecret || "",
				googleDriveRefreshToken: destination.googleDriveRefreshToken || "",
				googleDriveFolderId: destination.googleDriveFolderId || "",
			});
		} else {
			form.reset();
		}
	}, [form, form.reset, form.formState.isSubmitSuccessful, destination]);

	const onSubmit = async (data: AddDestination) => {
		await mutateAsync({
			destinationType: (data.destinationType as "s3" | "ftp" | "sftp" | "google-drive") || "s3",
			provider: data.provider || "",
			accessKey: data.accessKeyId || "",
			bucket: data.bucket || "",
			endpoint: data.endpoint || "",
			name: data.name,
			region: data.region || "",
			secretAccessKey: data.secretAccessKey || "",
			destinationId: destinationId || "",
			ftpHost: data.ftpHost || null,
			ftpPort: data.ftpPort || null,
			ftpUser: data.ftpUser || null,
			ftpPassword: data.ftpPassword || null,
			ftpPath: data.ftpPath || null,
			sftpKeyPath: data.sftpKeyPath || null,
			googleDriveClientId: data.googleDriveClientId || null,
			googleDriveClientSecret: data.googleDriveClientSecret || null,
			googleDriveRefreshToken: data.googleDriveRefreshToken || null,
			googleDriveFolderId: data.googleDriveFolderId || null,
		})
			.then(async () => {
				toast.success(`Destination ${destinationId ? "Updated" : "Created"}`);
				await utils.destination.all.invalidate();
				if (destinationId) {
					await utils.destination.one.invalidate({ destinationId });
				}
				setOpen(false);
			})
			.catch(() => {
				toast.error(
					`Error ${destinationId ? "Updating" : "Creating"} the Destination`,
				);
			});
	};

	const handleTestConnection = async (serverId?: string) => {
		const destType = form.getValues("destinationType");

		if (isCloud && !serverId) {
			toast.error("Please select a server");
			return;
		}

		await testConnection({
			destinationType: (destType as "s3" | "ftp" | "sftp" | "google-drive") || "s3",
			provider: form.getValues("provider") || "",
			accessKey: form.getValues("accessKeyId") || "",
			bucket: form.getValues("bucket") || "",
			endpoint: form.getValues("endpoint") || "",
			name: "Test",
			region: form.getValues("region") || "",
			secretAccessKey: form.getValues("secretAccessKey") || "",
			ftpHost: form.getValues("ftpHost") || null,
			ftpPort: form.getValues("ftpPort") || null,
			ftpUser: form.getValues("ftpUser") || null,
			ftpPassword: form.getValues("ftpPassword") || null,
			ftpPath: form.getValues("ftpPath") || null,
			sftpKeyPath: form.getValues("sftpKeyPath") || null,
			googleDriveClientId: form.getValues("googleDriveClientId") || null,
			googleDriveClientSecret: form.getValues("googleDriveClientSecret") || null,
			googleDriveRefreshToken: form.getValues("googleDriveRefreshToken") || null,
			googleDriveFolderId: form.getValues("googleDriveFolderId") || null,
			serverId,
		})
			.then(() => {
				toast.success("Connection Success");
			})
			.catch((e) => {
				toast.error("Error connecting to destination", {
					description: e.message,
				});
			});
	};

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger className="" asChild>
				{destinationId ? (
					<Button
						variant="ghost"
						size="icon"
						className="group hover:bg-blue-500/10 "
					>
						<PenBoxIcon className="size-3.5  text-primary group-hover:text-blue-500" />
					</Button>
				) : (
					<Button className="cursor-pointer space-x-3">
						<PlusIcon className="h-4 w-4" />
						Add Destination
					</Button>
				)}
			</DialogTrigger>
			<DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>
						{destinationId ? "Update" : "Add"} Destination
					</DialogTitle>
					<DialogDescription>
						Configure a backup destination. Choose your storage type and provide
						the required credentials.
					</DialogDescription>
				</DialogHeader>
				{(isError || isErrorConnection) && (
					<AlertBlock type="error" className="w-full">
						{connectionError?.message || error?.message}
					</AlertBlock>
				)}

				<Form {...form}>
					<form
						id="hook-form-destination-add"
						onSubmit={form.handleSubmit(onSubmit)}
						className="grid w-full gap-4 "
					>
						<FormField
							control={form.control}
							name="name"
							render={({ field }) => {
								return (
									<FormItem>
										<FormLabel>Name</FormLabel>
										<FormControl>
											<Input placeholder={"My Backup Destination"} {...field} />
										</FormControl>
										<FormMessage />
									</FormItem>
								);
							}}
						/>

						<FormField
							control={form.control}
							name="destinationType"
							render={({ field }) => {
								return (
									<FormItem>
										<FormLabel>Destination Type</FormLabel>
										<FormControl>
											<Select
												onValueChange={field.onChange}
												defaultValue={field.value}
												value={field.value}
											>
												<FormControl>
													<SelectTrigger>
														<SelectValue placeholder="Select a destination type" />
													</SelectTrigger>
												</FormControl>
												<SelectContent>
													{DESTINATION_TYPES.map((dt) => (
														<SelectItem key={dt.key} value={dt.key}>
															{dt.name}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										</FormControl>
										<FormMessage />
									</FormItem>
								);
							}}
						/>

						{/* S3 Fields */}
						{selectedDestType === "s3" && (
							<>
								<FormField
									control={form.control}
									name="provider"
									render={({ field }) => {
										return (
											<FormItem>
												<FormLabel>Provider</FormLabel>
												<FormControl>
													<Select
														onValueChange={field.onChange}
														defaultValue={field.value}
														value={field.value}
													>
														<FormControl>
															<SelectTrigger>
																<SelectValue placeholder="Select a S3 Provider" />
															</SelectTrigger>
														</FormControl>
														<SelectContent>
															{S3_PROVIDERS.map((s3Provider) => (
																<SelectItem
																	key={s3Provider.key}
																	value={s3Provider.key}
																>
																	{s3Provider.name}
																</SelectItem>
															))}
														</SelectContent>
													</Select>
												</FormControl>
												<FormMessage />
											</FormItem>
										);
									}}
								/>
								<FormField
									control={form.control}
									name="accessKeyId"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Access Key Id</FormLabel>
											<FormControl>
												<Input placeholder={"xcas41dasde"} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="secretAccessKey"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Secret Access Key</FormLabel>
											<FormControl>
												<Input placeholder={"asd123asdasw"} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="bucket"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Bucket</FormLabel>
											<FormControl>
												<Input placeholder={"dokploy-bucket"} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="region"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Region</FormLabel>
											<FormControl>
												<Input placeholder={"us-east-1"} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="endpoint"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Endpoint</FormLabel>
											<FormControl>
												<Input
													placeholder={"https://us.bucket.aws/s3"}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</>
						)}

						{/* FTP Fields */}
						{selectedDestType === "ftp" && (
							<>
								<FormField
									control={form.control}
									name="ftpHost"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Host</FormLabel>
											<FormControl>
												<Input placeholder={"ftp.example.com"} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="ftpPort"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Port</FormLabel>
											<FormControl>
												<Input
													type="number"
													placeholder={"21"}
													{...field}
													value={field.value ?? ""}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="ftpUser"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Username</FormLabel>
											<FormControl>
												<Input placeholder={"ftpuser"} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="ftpPassword"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Password</FormLabel>
											<FormControl>
												<Input
													type="password"
													placeholder={"••••••••"}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="ftpPath"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Remote Path</FormLabel>
											<FormControl>
												<Input placeholder={"/backups/"} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</>
						)}

						{/* SFTP Fields */}
						{selectedDestType === "sftp" && (
							<>
								<FormField
									control={form.control}
									name="ftpHost"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Host</FormLabel>
											<FormControl>
												<Input placeholder={"sftp.example.com"} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="ftpPort"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Port</FormLabel>
											<FormControl>
												<Input
													type="number"
													placeholder={"22"}
													{...field}
													value={field.value ?? ""}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="ftpUser"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Username</FormLabel>
											<FormControl>
												<Input placeholder={"sshuser"} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="ftpPassword"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Password (or use SSH Key)</FormLabel>
											<FormControl>
												<Input
													type="password"
													placeholder={"••••••••"}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="sftpKeyPath"
									render={({ field }) => (
										<FormItem>
											<FormLabel>SSH Key Path (optional)</FormLabel>
											<FormControl>
												<Input
													placeholder={"/root/.ssh/id_rsa"}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="ftpPath"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Remote Path</FormLabel>
											<FormControl>
												<Input placeholder={"/backups/"} {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</>
						)}

						{/* Google Drive Fields */}
						{selectedDestType === "google-drive" && (
							<>
								<FormField
									control={form.control}
									name="googleDriveClientId"
									render={({ field }) => (
										<FormItem>
											<FormLabel>OAuth Client ID</FormLabel>
											<FormControl>
												<Input
													placeholder={"xxxx.apps.googleusercontent.com"}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="googleDriveClientSecret"
									render={({ field }) => (
										<FormItem>
											<FormLabel>OAuth Client Secret</FormLabel>
											<FormControl>
												<Input
													type="password"
													placeholder={"GOCSPX-..."}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="googleDriveRefreshToken"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Refresh Token</FormLabel>
											<FormControl>
												<Input
													type="password"
													placeholder={"1//0..."}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="googleDriveFolderId"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Folder ID (optional)</FormLabel>
											<FormControl>
												<Input
													placeholder={"1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2bgms"}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</>
						)}
					</form>

					<DialogFooter
						className={cn(
							isCloud ? "!flex-col" : "flex-row",
							"flex w-full  !justify-between gap-4",
						)}
					>
						{isCloud ? (
							<div className="flex flex-col gap-4 border p-2 rounded-lg">
								<span className="text-sm text-muted-foreground">
									Select a server to test the destination. If you don't have a
									server choose the default one.
								</span>
								<FormField
									control={form.control}
									name="serverId"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Server (Optional)</FormLabel>
											<FormControl>
												<Select
													onValueChange={field.onChange}
													defaultValue={field.value}
												>
													<SelectTrigger className="w-full">
														<SelectValue placeholder="Select a server" />
													</SelectTrigger>
													<SelectContent>
														<SelectGroup>
															<SelectLabel>Servers</SelectLabel>
															{servers?.map((server) => (
																<SelectItem
																	key={server.serverId}
																	value={server.serverId}
																>
																	{server.name}
																</SelectItem>
															))}
															<SelectItem value={"none"}>None</SelectItem>
														</SelectGroup>
													</SelectContent>
												</Select>
											</FormControl>

											<FormMessage />
										</FormItem>
									)}
								/>
								<Button
									type="button"
									variant={"secondary"}
									isLoading={isPendingConnection}
									onClick={async () => {
										await handleTestConnection(form.getValues("serverId"));
									}}
								>
									Test Connection
								</Button>
							</div>
						) : (
							<Button
								isLoading={isPendingConnection}
								type="button"
								variant="secondary"
								onClick={async () => {
									await handleTestConnection();
								}}
							>
								Test connection
							</Button>
						)}

						<Button
							isLoading={isPending}
							form="hook-form-destination-add"
							type="submit"
						>
							{destinationId ? "Update" : "Create"}
						</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
};
