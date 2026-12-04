-- Blog de la tienda. Solo crea una tabla nueva; no toca datos existentes.
CREATE TABLE IF NOT EXISTS `BlogPost` (
  `id` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `excerpt` TEXT NOT NULL,
  `content` LONGTEXT NOT NULL,
  `coverImage` TEXT NULL,
  `coverAlt` VARCHAR(191) NULL,
  `seoTitle` VARCHAR(191) NULL,
  `seoDescription` TEXT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
  `publishedAt` DATETIME(3) NULL,
  `authorName` VARCHAR(191) NULL,
  `active` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `BlogPost_slug_key`(`slug`),
  INDEX `BlogPost_active_status_publishedAt_idx`(`active`, `status`, `publishedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
