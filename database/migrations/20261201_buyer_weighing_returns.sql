-- Buyer weighings the Director returned for correction: what was signed, why it was returned and by whom.
ALTER TABLE delivery_notes ADD COLUMN returned_weighings jsonb;
