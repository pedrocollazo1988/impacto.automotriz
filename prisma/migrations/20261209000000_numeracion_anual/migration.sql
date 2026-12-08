-- Numeración de pedidos por año (2026-0001, 2026-0002… y vuelve a 0001 cada 1 de enero, hora de Cuba).
ALTER TABLE `Order`
    ADD COLUMN `year` INTEGER NULL,
    ADD COLUMN `seq` INTEGER NULL,
    ADD COLUMN `code` VARCHAR(40) NULL;

CREATE UNIQUE INDEX `Order_code_key` ON `Order`(`code`);
CREATE UNIQUE INDEX `Order_year_seq_key` ON `Order`(`year`, `seq`);

CREATE TABLE `OrderSeries` (
    `year` INTEGER NOT NULL,
    `next` INTEGER NOT NULL DEFAULT 1,
    `prefix` VARCHAR(12) NOT NULL DEFAULT '',
    `digits` INTEGER NOT NULL DEFAULT 4,
    `updatedAt` DATETIME(3) NOT NULL,
    `updatedBy` TEXT NOT NULL,

    PRIMARY KEY (`year`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Pedidos que ya existían: se numeran por orden de creación dentro de su año.
-- El 1 de enero Cuba está en UTC-5, así que restar 5 horas da el año correcto.
UPDATE `Order` o
JOIN (
    SELECT `id`,
           YEAR(DATE_SUB(`createdAt`, INTERVAL 5 HOUR)) AS y,
           ROW_NUMBER() OVER (PARTITION BY YEAR(DATE_SUB(`createdAt`, INTERVAL 5 HOUR)) ORDER BY `createdAt`, `number`) AS n
    FROM `Order`
) t ON t.`id` = o.`id`
SET o.`year` = t.y, o.`seq` = t.n, o.`code` = CONCAT(t.y, '-', LPAD(t.n, 4, '0'));

INSERT INTO `OrderSeries` (`year`, `next`, `prefix`, `digits`, `updatedAt`, `updatedBy`)
SELECT `year`, MAX(`seq`) + 1, '', 4, NOW(3), 'sistema' FROM `Order` WHERE `year` IS NOT NULL GROUP BY `year`;
