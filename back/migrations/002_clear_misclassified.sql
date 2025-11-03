-- Clear misclassified emails from cache
-- Run this SQL to clear all cached classifications and reclassify:
DELETE FROM email_classifications;

-- Or clear specific sender:
-- DELETE FROM email_classifications WHERE sender_email = 'email@example.com';

-- Or clear entries older than a certain date:
-- DELETE FROM email_classifications WHERE updated_at < '2024-01-01';


