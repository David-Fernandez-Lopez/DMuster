-- AlterTable
ALTER TABLE `confirmed_sessions` ADD COLUMN `location` VARCHAR(120) NULL,
    ADD COLUMN `mode` ENUM('IN_PERSON', 'ONLINE', 'MIXED') NULL;
