ALTER TABLE payment_orders ADD COLUMN pass_hash TEXT;
CREATE UNIQUE INDEX payment_order_pass ON payment_orders(pass_hash);

-- Activation and claiming the order succeed or roll back together.
CREATE TRIGGER activate_pass AFTER UPDATE OF status ON payment_orders
WHEN OLD.status = 'created' AND NEW.status = 'paid'
BEGIN
  INSERT INTO passes(token_hash, credits, expires_at)
  VALUES (NEW.pass_hash, 7, datetime('now', '+1 year'));
  UPDATE payments SET status = 'captured'
    WHERE razorpay_order_id = NEW.order_id AND status = 'pending';
END;

CREATE TABLE completed_kits (
  token_hash TEXT NOT NULL REFERENCES passes(token_hash),
  workflow_id TEXT NOT NULL,
  PRIMARY KEY(token_hash, workflow_id)
);
CREATE TRIGGER charge_kit AFTER INSERT ON completed_kits
BEGIN
  UPDATE passes SET credits = credits - 1 WHERE token_hash = NEW.token_hash;
END;
