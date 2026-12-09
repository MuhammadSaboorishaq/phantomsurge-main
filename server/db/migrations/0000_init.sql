CREATE TABLE `admin_users` (
	`id` varchar(64) NOT NULL,
	`name` text NOT NULL,
	`email` varchar(255) NOT NULL,
	`password_hash` text NOT NULL,
	`role` varchar(255) NOT NULL DEFAULT 'editor',
	`avatar` text,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `admin_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `admin_users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `blog_posts` (
	`id` varchar(64) NOT NULL,
	`title` text NOT NULL,
	`slug` varchar(255) NOT NULL,
	`excerpt` text NOT NULL,
	`content` mediumtext NOT NULL,
	`cover_image` text NOT NULL,
	`author` varchar(255) NOT NULL DEFAULT 'Phantom Surge Studios',
	`category` varchar(255) NOT NULL DEFAULT 'Studio Notes',
	`tags` json NOT NULL,
	`published_date` datetime(3) NOT NULL,
	`reading_time` int NOT NULL DEFAULT 1,
	`featured` boolean NOT NULL DEFAULT false,
	`published` boolean NOT NULL DEFAULT false,
	CONSTRAINT `blog_posts_id` PRIMARY KEY(`id`),
	CONSTRAINT `blog_posts_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `contact_messages` (
	`id` varchar(64) NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`company` text,
	`project_type` text NOT NULL,
	`budget` text NOT NULL,
	`message` text NOT NULL,
	`status` varchar(255) NOT NULL DEFAULT 'new',
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `contact_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `portfolio` (
	`id` varchar(64) NOT NULL,
	`title` text NOT NULL,
	`slug` varchar(255) NOT NULL,
	`category` text NOT NULL,
	`client` text,
	`year` int NOT NULL,
	`short_description` text NOT NULL,
	`long_description` text NOT NULL,
	`thumbnail` text NOT NULL,
	`hero_image` text NOT NULL,
	`gallery` json NOT NULL,
	`video_url` text,
	`youtube_url` text,
	`vimeo_url` text,
	`technologies` json NOT NULL,
	`services_used` json NOT NULL,
	`challenge` text,
	`solution` text,
	`results` text,
	`website_url` text,
	`github_url` text,
	`case_study_url` text,
	`featured` boolean NOT NULL DEFAULT false,
	`published` boolean NOT NULL DEFAULT false,
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `portfolio_id` PRIMARY KEY(`id`),
	CONSTRAINT `portfolio_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `services` (
	`id` varchar(64) NOT NULL,
	`number` varchar(10) NOT NULL,
	`title` text NOT NULL,
	`short_description` text NOT NULL,
	`long_description` text NOT NULL,
	`icon` varchar(255) NOT NULL DEFAULT 'Sparkles',
	`image` text,
	`enabled` boolean NOT NULL DEFAULT true,
	`sort_order` int NOT NULL DEFAULT 0,
	CONSTRAINT `services_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `site_settings` (
	`id` varchar(64) NOT NULL DEFAULT 'default',
	`data` json NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `site_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `team` (
	`id` varchar(64) NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`department` text NOT NULL,
	`bio` text NOT NULL,
	`avatar` text,
	`social` json NOT NULL,
	`featured` boolean NOT NULL DEFAULT false,
	`published` boolean NOT NULL DEFAULT true,
	`sort_order` int NOT NULL DEFAULT 0,
	CONSTRAINT `team_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `testimonials` (
	`id` varchar(64) NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`company` text NOT NULL,
	`avatar` text,
	`quote` text NOT NULL,
	`rating` int NOT NULL DEFAULT 5,
	`published` boolean NOT NULL DEFAULT true,
	`featured` boolean NOT NULL DEFAULT false,
	`sort_order` int NOT NULL DEFAULT 0,
	CONSTRAINT `testimonials_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `theme_settings` (
	`id` varchar(64) NOT NULL DEFAULT 'default',
	`data` json NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `theme_settings_id` PRIMARY KEY(`id`)
);
