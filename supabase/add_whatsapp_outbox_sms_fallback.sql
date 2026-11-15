-- Shared platform WhatsApp number + SMS fallback.
-- wa_message_id: GreenAPI's idMessage, so a later delivery-status webhook
--   (noAccount / failed) can be matched back to the message it refers to.
-- sms_at: when the SMS fallback went out — set once, so a message never gets
--   two fallback SMSes (claimed atomically with "where sms_at is null").
--   Messages that must never fall back to SMS are stored with sms_at = epoch.
ALTER TABLE whatsapp_outbox ADD COLUMN IF NOT EXISTS wa_message_id text;
ALTER TABLE whatsapp_outbox ADD COLUMN IF NOT EXISTS sms_at timestamptz;
CREATE INDEX IF NOT EXISTS whatsapp_outbox_wa_message_idx ON whatsapp_outbox (wa_message_id) WHERE wa_message_id IS NOT NULL;
