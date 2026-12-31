-- CreateTable
CREATE TABLE "InspectionAmendment" (
    "id" SERIAL NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "inspectionRecordId" INTEGER NOT NULL,
    "createdById" INTEGER NOT NULL,

    CONSTRAINT "InspectionAmendment_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "InspectionAmendment" ADD CONSTRAINT "InspectionAmendment_inspectionRecordId_fkey" FOREIGN KEY ("inspectionRecordId") REFERENCES "InspectionRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionAmendment" ADD CONSTRAINT "InspectionAmendment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
