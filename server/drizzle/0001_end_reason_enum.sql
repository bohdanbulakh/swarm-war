CREATE TYPE "public"."end_reason" AS ENUM('conquest', 'time', 'surrender', 'left');--> statement-breakpoint
ALTER TABLE "matches" ALTER COLUMN "reason" SET DATA TYPE "public"."end_reason" USING "reason"::"public"."end_reason";
