-- Epocheye Play: email confirmation, unsubscribe, founding members, email send log (2026-11-17).
--
-- Additive only, like 015_play.sql: two new play_ tables, created IF NOT EXISTS. Nothing else in
-- the database is touched, and no existing table is altered. Run with:
--   node --env-file=.env.local scripts/migrate-play-email.mjs
--
-- play_players (015) already holds the address, the consent flag and the consent time. What it
-- cannot hold without an ALTER lives here, one row per player that has ever given an email.

-- confirmed_email is the address the player confirmed by opening the link. The player counts as
-- confirmed only while it equals play_players.email, so changing the address needs a new
-- confirmation. unsubscribed_at stops every email. founding_member is set by an admin only
-- (POST /api/play/vote/founding); a founding member's weekly vote is recorded as binding.
CREATE TABLE IF NOT EXISTS play_player_email (
  player_id           uuid PRIMARY KEY REFERENCES play_players (id) ON DELETE CASCADE,
  confirmed_email     text,
  confirmed_at        timestamptz,
  unsubscribed_at     timestamptz,
  founding_member     boolean NOT NULL DEFAULT false,
  founding_member_at  timestamptz,
  updated_at          timestamptz NOT NULL DEFAULT now()
);

-- One row per email Play sends (or would send, in dry run). No address is stored: every address
-- belongs to exactly one player, so the per-player count is the per-address count. Used for the
-- send limits, which must hold across server instances.
CREATE TABLE IF NOT EXISTS play_email_log (
  id         bigserial PRIMARY KEY,
  player_id  uuid NOT NULL REFERENCES play_players (id) ON DELETE CASCADE,
  kind       text NOT NULL,
  dry_run    boolean NOT NULL DEFAULT false,
  sent_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS play_email_log_player_idx ON play_email_log (player_id, sent_at);
