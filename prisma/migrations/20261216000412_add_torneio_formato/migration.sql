-- CreateEnum
CREATE TYPE "FormatoTorneio" AS ENUM ('SUICO', 'TODOS_CONTRA_TODOS');

-- AlterTable
ALTER TABLE "torneio" ADD COLUMN     "formato" "FormatoTorneio" NOT NULL DEFAULT 'SUICO';

