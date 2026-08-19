-- CreateTable
CREATE TABLE "galleryPost" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "image" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "galleryPost_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "galleryPost" ADD CONSTRAINT "galleryPost_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
