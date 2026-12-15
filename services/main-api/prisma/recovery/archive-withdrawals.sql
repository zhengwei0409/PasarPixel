-- Recovery for a failed 20261113000400_remove_withdrawals migration.
-- Preserve retired tables and their data outside the application's public schema.
-- Run once, with main-api stopped; psql must use ON_ERROR_STOP=1.
BEGIN;

SET LOCAL lock_timeout = '10s';
LOCK TABLE public.withdrawal_requests, public.withdrawal_transfer_attempts
    IN ACCESS EXCLUSIVE MODE;

CREATE SCHEMA IF NOT EXISTS withdrawal_archive;
ALTER TABLE public.withdrawal_transfer_attempts SET SCHEMA withdrawal_archive;
ALTER TABLE public.withdrawal_requests SET SCHEMA withdrawal_archive;
ALTER TYPE public."WithdrawalStatus" SET SCHEMA withdrawal_archive;

COMMIT;
