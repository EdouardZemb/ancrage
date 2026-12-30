CREATE INDEX `autorisation_personne` ON `autorisation` (`personne`);--> statement-breakpoint
CREATE INDEX `lien_personne` ON `lien` (`personne`);--> statement-breakpoint
CREATE INDEX `lien_cree_par` ON `lien` (`cree_par`);--> statement-breakpoint
CREATE INDEX `membre_personne` ON `membre` (`personne`);--> statement-breakpoint
CREATE INDEX `passkey_personne` ON `passkey` (`personne`);--> statement-breakpoint
CREATE INDEX `session_personne` ON `session` (`personne`);