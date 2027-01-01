CREATE TABLE `correction` (
	`rang` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`id` text NOT NULL,
	`cours` text NOT NULL,
	`element` text NOT NULL,
	`champs` text NOT NULL,
	`verifie_le` text,
	`auteur` text,
	`cree_le` text NOT NULL,
	`annulee_le` text,
	`annulee_par` text,
	`reportee_le` text,
	FOREIGN KEY (`auteur`) REFERENCES `personne`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`annulee_par`) REFERENCES `personne`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `correction_id_unique` ON `correction` (`id`);--> statement-breakpoint
CREATE INDEX `correction_cours_element` ON `correction` (`cours`,`element`);--> statement-breakpoint
CREATE INDEX `correction_auteur` ON `correction` (`auteur`);--> statement-breakpoint
CREATE INDEX `correction_annulee_par` ON `correction` (`annulee_par`);