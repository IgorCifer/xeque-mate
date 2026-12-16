-- AlterEnum
ALTER TYPE "FormatoTorneio" ADD VALUE 'ELIMINATORIA';

-- AlterTable
ALTER TABLE "partida" ADD COLUMN     "mesa" INTEGER,
ADD COLUMN     "vencedorDesempateId" TEXT;

-- AddForeignKey
ALTER TABLE "partida" ADD CONSTRAINT "partida_vencedorDesempateId_fkey" FOREIGN KEY ("vencedorDesempateId") REFERENCES "participante"("id") ON DELETE SET NULL ON UPDATE CASCADE;
