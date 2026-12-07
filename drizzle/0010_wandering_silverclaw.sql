CREATE TABLE `playerBoostSettings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`intermediateXp` int NOT NULL DEFAULT 100,
	`advancedXp` int NOT NULL DEFAULT 250,
	`basicMaxXp` int NOT NULL DEFAULT 25,
	`intermediateMaxXp` int NOT NULL DEFAULT 40,
	`advancedMaxXp` int NOT NULL DEFAULT 55,
	`updatedBy` int,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `playerBoostSettings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `trainingExercises` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(120) NOT NULL,
	`skill` varchar(16) NOT NULL,
	`executionLevel` enum('Básico','Intermédio','Avançado') NOT NULL,
	`positions` text NOT NULL,
	`minutes` int NOT NULL DEFAULT 10,
	`detail` text NOT NULL,
	`goal` text NOT NULL,
	`equipment` varchar(160) NOT NULL,
	`rest` varchar(80) NOT NULL,
	`coaching` text NOT NULL,
	`steps` text NOT NULL,
	`maxXp` int NOT NULL DEFAULT 25,
	`active` int NOT NULL DEFAULT 1,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `trainingExercises_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `trainingResults` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`exerciseId` varchar(100) NOT NULL,
	`exerciseTitle` varchar(120) NOT NULL,
	`skill` varchar(16) NOT NULL,
	`executionLevel` enum('Básico','Intermédio','Avançado') NOT NULL,
	`position` varchar(24) NOT NULL,
	`durationSeconds` int NOT NULL,
	`sets` int NOT NULL,
	`reps` int NOT NULL,
	`rating` int NOT NULL,
	`xpEarned` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `trainingResults_id` PRIMARY KEY(`id`)
);
