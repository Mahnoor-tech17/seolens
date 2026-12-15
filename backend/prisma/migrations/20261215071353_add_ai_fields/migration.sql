-- AlterTable
ALTER TABLE "Audit" ADD COLUMN     "suggestions" JSONB;

-- AlterTable
ALTER TABLE "Issue" ADD COLUMN     "aiExplanation" TEXT;
