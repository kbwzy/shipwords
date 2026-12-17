CREATE TABLE `order_analytics` (
	`order_id` text PRIMARY KEY NOT NULL,
	`ga_client_id` text,
	`ga_session_id` text,
	`created_at` integer NOT NULL
);
