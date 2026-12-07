-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('X', 'INSTAGRAM', 'LINKEDIN', 'TIKTOK', 'FACEBOOK');

-- CreateEnum
CREATE TYPE "CreatorStatus" AS ENUM ('PUBLISHED', 'UNPUBLISHED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "TrustLevel" AS ENUM ('SELF_REPORTED', 'SCREENSHOT_SUPPORTED', 'PLATFORM_CONNECTED');

-- CreateEnum
CREATE TYPE "MetricUnit" AS ENUM ('COUNT', 'PERCENT', 'SECONDS');

-- CreateEnum
CREATE TYPE "DataSource" AS ENUM ('MANUAL', 'OCR', 'AI_VISION', 'PLATFORM_API');

-- CreateEnum
CREATE TYPE "DemographicDimension" AS ENUM ('COUNTRY', 'CITY', 'AGE', 'GENDER', 'INTEREST', 'JOB_FUNCTION', 'SENIORITY', 'INDUSTRY', 'COMPANY_SIZE');

-- CreateEnum
CREATE TYPE "Disclosure" AS ENUM ('SPONSORED', 'GIFTED', 'AFFILIATE', 'ORGANIC', 'OTHER');

-- CreateEnum
CREATE TYPE "PostAvailability" AS ENUM ('UNCHECKED', 'AVAILABLE', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "PricingVisibility" AS ENUM ('PUBLIC', 'ON_REQUEST', 'HIDDEN');

-- CreateEnum
CREATE TYPE "Availability" AS ENUM ('AVAILABLE', 'LIMITED', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('AVATAR', 'SCREENSHOT', 'BRAND_LOGO', 'CAMPAIGN_MEDIA');

-- CreateEnum
CREATE TYPE "MediaVisibility" AS ENUM ('PRIVATE', 'PUBLIC');

-- CreateEnum
CREATE TYPE "VerificationPurpose" AS ENUM ('PUBLISH', 'SIGN_IN');

-- CreateEnum
CREATE TYPE "SlugReservationReason" AS ENUM ('SYSTEM', 'PENDING_PUBLISH', 'RENAMED', 'RELEASED');

-- CreateEnum
CREATE TYPE "SocialConnection" AS ENUM ('NOT_CONNECTED', 'CONNECTED');

-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('IMPERSONATION', 'FAKE_STATS', 'SPAM', 'INAPPROPRIATE', 'INTELLECTUAL_PROPERTY', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'ACTIONED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "ModerationAction" AS ENUM ('SUSPEND', 'RESTORE', 'DISMISS_REPORT', 'NOTE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "emailVerifiedAt" TIMESTAMP(3),
    "lastSignInAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Creator" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "username" VARCHAR(30) NOT NULL,
    "usernameKey" VARCHAR(30) NOT NULL,
    "status" "CreatorStatus" NOT NULL DEFAULT 'PUBLISHED',
    "discoverable" BOOLEAN NOT NULL DEFAULT false,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "unpublishedAt" TIMESTAMP(3),
    "suspendedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Creator_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatorProfile" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "displayName" VARCHAR(80) NOT NULL,
    "headline" VARCHAR(140),
    "bio" VARCHAR(1200),
    "location" VARCHAR(80),
    "categories" TEXT[],
    "languages" TEXT[],
    "avatarAssetId" TEXT,
    "contactEmail" VARCHAR(254),
    "websiteUrl" VARCHAR(2048),
    "xDmEnabled" BOOLEAN NOT NULL DEFAULT false,
    "theme" VARCHAR(32) NOT NULL DEFAULT 'newsprint',
    "accent" VARCHAR(32) NOT NULL DEFAULT 'vermilion',
    "headlineFont" VARCHAR(16) NOT NULL DEFAULT 'serif',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatorProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialAccount" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "handle" VARCHAR(100) NOT NULL,
    "handleNormalized" VARCHAR(100) NOT NULL,
    "profileUrl" VARCHAR(2048) NOT NULL,
    "connection" "SocialConnection" NOT NULL DEFAULT 'NOT_CONNECTED',
    "externalId" VARCHAR(100),
    "connectedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SocialAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformProfile" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "intro" VARCHAR(600),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "pricingVisibility" "PricingVisibility" NOT NULL DEFAULT 'HIDDEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsSnapshot" (
    "id" TEXT NOT NULL,
    "platformProfileId" TEXT NOT NULL,
    "periodLabel" VARCHAR(80),
    "periodStart" DATE,
    "periodEnd" DATE,
    "trustLevel" "TrustLevel" NOT NULL DEFAULT 'SELF_REPORTED',
    "confirmedAt" TIMESTAMP(3) NOT NULL,
    "extractedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsMetric" (
    "id" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "unit" "MetricUnit" NOT NULL,
    "source" "DataSource" NOT NULL DEFAULT 'MANUAL',
    "confidence" DOUBLE PRECISION,
    "edited" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AnalyticsMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AudienceDemographic" (
    "id" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "dimension" "DemographicDimension" NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "code" VARCHAR(16),
    "share" DOUBLE PRECISION NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AudienceDemographic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsEvidence" (
    "id" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "mediaAssetId" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "sourceContext" VARCHAR(120),
    "extractionMethod" "DataSource" NOT NULL DEFAULT 'MANUAL',
    "extractedAt" TIMESTAMP(3),
    "confidence" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Brand" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "normalizedName" VARCHAR(80) NOT NULL,
    "websiteUrl" VARCHAR(2048),
    "domain" VARCHAR(253),
    "logoAssetId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Collaboration" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "format" VARCHAR(48) NOT NULL,
    "disclosure" "Disclosure" NOT NULL,
    "title" VARCHAR(120),
    "description" VARCHAR(1000),
    "campaignDate" DATE,
    "feeAmountMinor" BIGINT,
    "feeCurrency" CHAR(3),
    "feeIsPublic" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Collaboration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignPost" (
    "id" TEXT NOT NULL,
    "collaborationId" TEXT NOT NULL,
    "url" VARCHAR(2048) NOT NULL,
    "platform" "Platform" NOT NULL,
    "label" VARCHAR(120),
    "views" BIGINT,
    "likes" BIGINT,
    "comments" BIGINT,
    "shares" BIGINT,
    "saves" BIGINT,
    "engagementRate" DOUBLE PRECISION,
    "mediaAssetId" TEXT,
    "availability" "PostAvailability" NOT NULL DEFAULT 'UNCHECKED',
    "checkedAt" TIMESTAMP(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingPackage" (
    "id" TEXT NOT NULL,
    "platformProfileId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(400),
    "currency" CHAR(3) NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PricingPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingItem" (
    "id" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "deliverable" VARCHAR(48) NOT NULL,
    "customLabel" VARCHAR(80),
    "description" VARCHAR(300),
    "amountMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "discountPercent" DOUBLE PRECISION,
    "availability" "Availability" NOT NULL DEFAULT 'AVAILABLE',
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PricingItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT,
    "guestDraftId" TEXT,
    "kind" "MediaKind" NOT NULL,
    "visibility" "MediaVisibility" NOT NULL DEFAULT 'PRIVATE',
    "storageKey" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(64) NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuestDraft" (
    "id" TEXT NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "data" JSONB,
    "email" VARCHAR(254),
    "requestedUsername" VARCHAR(30),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "claimedAt" TIMESTAMP(3),
    "claimedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuestDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailVerification" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "purpose" "VerificationPurpose" NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "codeHash" CHAR(64) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "guestDraftId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SlugReservation" (
    "id" TEXT NOT NULL,
    "usernameKey" VARCHAR(30) NOT NULL,
    "username" VARCHAR(30) NOT NULL,
    "reason" "SlugReservationReason" NOT NULL,
    "creatorId" TEXT,
    "guestDraftId" TEXT,
    "heldUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SlugReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfileViewEvent" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "surface" VARCHAR(16) NOT NULL,
    "visitorHash" CHAR(64) NOT NULL,
    "day" DATE NOT NULL,
    "referrerHost" VARCHAR(253),
    "country" CHAR(2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileViewEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "details" VARCHAR(2000),
    "reporterEmail" VARCHAR(254),
    "reporterIpHash" CHAR(64),
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationRecord" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "reportId" TEXT,
    "action" "ModerationAction" NOT NULL,
    "reason" VARCHAR(1000),
    "actorEmail" VARCHAR(254),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModerationRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "creatorId" TEXT,
    "action" VARCHAR(64) NOT NULL,
    "metadata" JSONB,
    "ipHash" CHAR(64),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimitBucket" (
    "key" VARCHAR(200) NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Creator_username_key" ON "Creator"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Creator_usernameKey_key" ON "Creator"("usernameKey");

-- CreateIndex
CREATE INDEX "Creator_userId_idx" ON "Creator"("userId");

-- CreateIndex
CREATE INDEX "Creator_status_discoverable_idx" ON "Creator"("status", "discoverable");

-- CreateIndex
CREATE UNIQUE INDEX "CreatorProfile_creatorId_key" ON "CreatorProfile"("creatorId");

-- CreateIndex
CREATE INDEX "CreatorProfile_avatarAssetId_idx" ON "CreatorProfile"("avatarAssetId");

-- CreateIndex
CREATE INDEX "SocialAccount_platform_handleNormalized_idx" ON "SocialAccount"("platform", "handleNormalized");

-- CreateIndex
CREATE UNIQUE INDEX "SocialAccount_creatorId_platform_key" ON "SocialAccount"("creatorId", "platform");

-- CreateIndex
CREATE UNIQUE INDEX "PlatformProfile_socialAccountId_key" ON "PlatformProfile"("socialAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "PlatformProfile_creatorId_platform_key" ON "PlatformProfile"("creatorId", "platform");

-- CreateIndex
CREATE INDEX "AnalyticsSnapshot_platformProfileId_createdAt_idx" ON "AnalyticsSnapshot"("platformProfileId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AnalyticsMetric_snapshotId_key_key" ON "AnalyticsMetric"("snapshotId", "key");

-- CreateIndex
CREATE INDEX "AudienceDemographic_snapshotId_dimension_idx" ON "AudienceDemographic"("snapshotId", "dimension");

-- CreateIndex
CREATE INDEX "AnalyticsEvidence_snapshotId_idx" ON "AnalyticsEvidence"("snapshotId");

-- CreateIndex
CREATE INDEX "AnalyticsEvidence_mediaAssetId_idx" ON "AnalyticsEvidence"("mediaAssetId");

-- CreateIndex
CREATE INDEX "Brand_domain_idx" ON "Brand"("domain");

-- CreateIndex
CREATE INDEX "Brand_logoAssetId_idx" ON "Brand"("logoAssetId");

-- CreateIndex
CREATE UNIQUE INDEX "Brand_creatorId_normalizedName_key" ON "Brand"("creatorId", "normalizedName");

-- CreateIndex
CREATE INDEX "Collaboration_creatorId_sortOrder_idx" ON "Collaboration"("creatorId", "sortOrder");

-- CreateIndex
CREATE INDEX "Collaboration_brandId_idx" ON "Collaboration"("brandId");

-- CreateIndex
CREATE INDEX "CampaignPost_collaborationId_sortOrder_idx" ON "CampaignPost"("collaborationId", "sortOrder");

-- CreateIndex
CREATE INDEX "CampaignPost_mediaAssetId_idx" ON "CampaignPost"("mediaAssetId");

-- CreateIndex
CREATE INDEX "PricingPackage_platformProfileId_idx" ON "PricingPackage"("platformProfileId");

-- CreateIndex
CREATE INDEX "PricingItem_packageId_sortOrder_idx" ON "PricingItem"("packageId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "MediaAsset_storageKey_key" ON "MediaAsset"("storageKey");

-- CreateIndex
CREATE INDEX "MediaAsset_ownerUserId_idx" ON "MediaAsset"("ownerUserId");

-- CreateIndex
CREATE INDEX "MediaAsset_guestDraftId_idx" ON "MediaAsset"("guestDraftId");

-- CreateIndex
CREATE INDEX "MediaAsset_createdAt_idx" ON "MediaAsset"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GuestDraft_tokenHash_key" ON "GuestDraft"("tokenHash");

-- CreateIndex
CREATE INDEX "GuestDraft_expiresAt_idx" ON "GuestDraft"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "EmailVerification_tokenHash_key" ON "EmailVerification"("tokenHash");

-- CreateIndex
CREATE INDEX "EmailVerification_email_createdAt_idx" ON "EmailVerification"("email", "createdAt");

-- CreateIndex
CREATE INDEX "EmailVerification_expiresAt_idx" ON "EmailVerification"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "SlugReservation_usernameKey_key" ON "SlugReservation"("usernameKey");

-- CreateIndex
CREATE INDEX "SlugReservation_heldUntil_idx" ON "SlugReservation"("heldUntil");

-- CreateIndex
CREATE INDEX "SlugReservation_creatorId_idx" ON "SlugReservation"("creatorId");

-- CreateIndex
CREATE INDEX "ProfileViewEvent_creatorId_day_idx" ON "ProfileViewEvent"("creatorId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "ProfileViewEvent_creatorId_surface_visitorHash_day_key" ON "ProfileViewEvent"("creatorId", "surface", "visitorHash", "day");

-- CreateIndex
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Report_creatorId_idx" ON "Report"("creatorId");

-- CreateIndex
CREATE INDEX "ModerationRecord_creatorId_createdAt_idx" ON "ModerationRecord"("creatorId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_creatorId_createdAt_idx" ON "AuditLog"("creatorId", "createdAt");

-- CreateIndex
CREATE INDEX "RateLimitBucket_resetAt_idx" ON "RateLimitBucket"("resetAt");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Creator" ADD CONSTRAINT "Creator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorProfile" ADD CONSTRAINT "CreatorProfile_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorProfile" ADD CONSTRAINT "CreatorProfile_avatarAssetId_fkey" FOREIGN KEY ("avatarAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialAccount" ADD CONSTRAINT "SocialAccount_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformProfile" ADD CONSTRAINT "PlatformProfile_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformProfile" ADD CONSTRAINT "PlatformProfile_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsSnapshot" ADD CONSTRAINT "AnalyticsSnapshot_platformProfileId_fkey" FOREIGN KEY ("platformProfileId") REFERENCES "PlatformProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsMetric" ADD CONSTRAINT "AnalyticsMetric_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "AnalyticsSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AudienceDemographic" ADD CONSTRAINT "AudienceDemographic_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "AnalyticsSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsEvidence" ADD CONSTRAINT "AnalyticsEvidence_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "AnalyticsSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsEvidence" ADD CONSTRAINT "AnalyticsEvidence_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "MediaAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Brand" ADD CONSTRAINT "Brand_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Brand" ADD CONSTRAINT "Brand_logoAssetId_fkey" FOREIGN KEY ("logoAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Collaboration" ADD CONSTRAINT "Collaboration_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Collaboration" ADD CONSTRAINT "Collaboration_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignPost" ADD CONSTRAINT "CampaignPost_collaborationId_fkey" FOREIGN KEY ("collaborationId") REFERENCES "Collaboration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignPost" ADD CONSTRAINT "CampaignPost_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingPackage" ADD CONSTRAINT "PricingPackage_platformProfileId_fkey" FOREIGN KEY ("platformProfileId") REFERENCES "PlatformProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingItem" ADD CONSTRAINT "PricingItem_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "PricingPackage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_guestDraftId_fkey" FOREIGN KEY ("guestDraftId") REFERENCES "GuestDraft"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailVerification" ADD CONSTRAINT "EmailVerification_guestDraftId_fkey" FOREIGN KEY ("guestDraftId") REFERENCES "GuestDraft"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlugReservation" ADD CONSTRAINT "SlugReservation_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileViewEvent" ADD CONSTRAINT "ProfileViewEvent_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationRecord" ADD CONSTRAINT "ModerationRecord_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationRecord" ADD CONSTRAINT "ModerationRecord_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
