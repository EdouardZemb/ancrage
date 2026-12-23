CREATE TABLE `signalement` (
	`id` text PRIMARY KEY NOT NULL,
	`cours` text NOT NULL,
	`element` text NOT NULL,
	`motif` text NOT NULL,
	`recu_le` text NOT NULL
) WITHOUT ROWID;
