-- Add YouTube as a sixth platform. Additive only: existing rows and enum values
-- are untouched, and ADD VALUE needs no table rewrite.
ALTER TYPE "Platform" ADD VALUE IF NOT EXISTS 'YOUTUBE';
