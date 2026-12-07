CREATE TABLE `socialChallengeParticipants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`challengeId` int NOT NULL,
	`userId` int NOT NULL,
	`status` enum('invited','accepted','declined','completed') NOT NULL DEFAULT 'invited',
	`progress` int NOT NULL DEFAULT 0,
	`invitedAt` timestamp NOT NULL DEFAULT (now()),
	`respondedAt` timestamp,
	`completedAt` timestamp,
	CONSTRAINT `socialChallengeParticipants_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `socialChallenges` (
	`id` int AUTO_INCREMENT NOT NULL,
	`creatorId` int NOT NULL,
	`title` varchar(120) NOT NULL,
	`target` int NOT NULL DEFAULT 1,
	`unit` varchar(24) NOT NULL DEFAULT 'sessões',
	`startsAt` timestamp NOT NULL,
	`endsAt` timestamp NOT NULL,
	`status` enum('active','completed','cancelled') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `socialChallenges_id` PRIMARY KEY(`id`)
);
