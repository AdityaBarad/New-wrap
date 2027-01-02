-- Check for duplicate non-null payment IDs before applying.
CREATE UNIQUE INDEX IF NOT EXISTS payments_razorpay_payment_id_unique
  ON payments (razorpay_payment_id);
