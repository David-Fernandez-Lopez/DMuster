-- AlterTable
ALTER TABLE `holidays` ADD COLUMN `groupId` VARCHAR(36) NULL,
    ADD COLUMN `name` VARCHAR(60) NULL;

-- CreateIndex
CREATE INDEX `holidays_groupId_idx` ON `holidays`(`groupId`);
