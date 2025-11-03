-- Create email_classifications table for caching AI classifications
CREATE TABLE IF NOT EXISTS email_classifications (
  email_hash TEXT PRIMARY KEY,
  is_real_person BOOLEAN NOT NULL,
  sender TEXT,
  sender_email TEXT,
  subject TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index on sender_email for faster lookups
CREATE INDEX IF NOT EXISTS idx_email_classifications_sender_email ON email_classifications(sender_email);

-- Create index on updated_at for cleanup queries
CREATE INDEX IF NOT EXISTS idx_email_classifications_updated_at ON email_classifications(updated_at);

-- Optional: Add a function to clean up old entries (older than 1 year)
-- This can be run periodically to keep the table size manageable
-- DELETE FROM email_classifications WHERE updated_at < NOW() - INTERVAL '1 year';


