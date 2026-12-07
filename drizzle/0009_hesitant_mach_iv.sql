ALTER TABLE `socialChallenges` ADD `skill` varchar(16) DEFAULT 'drible' NOT NULL;--> statement-breakpoint
ALTER TABLE `socialChallenges` ADD `executionLevel` enum('Básico','Intermédio','Avançado') DEFAULT 'Básico' NOT NULL;--> statement-breakpoint
ALTER TABLE `socialChallenges` ADD `visibility` enum('public','private') DEFAULT 'private' NOT NULL;