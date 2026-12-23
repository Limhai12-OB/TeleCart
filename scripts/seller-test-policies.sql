-- Synthetic TeleCart platform policies for the ISOLATED seller test environment only (PROMPT-014B.1, RD-O01).
-- Marked synthetic = true: the publication checklist treats them as test text, so no store can go live on them,
-- and the seller screens say "This is test text, not legal wording". Never run against a real database.
-- Idempotent: an existing version 1 is left as it is.
SET ROLE telecart_owner;
SET search_path = telecart;
INSERT INTO platform_policy_version (id, policy_code, version_number, title, body, seller_ack_required, synthetic, effective_from)
VALUES
  (gen_random_uuid(), 'PLATFORM_TERMS', 1,
   '{"en": "TeleCart terms (test text)", "km": "លក្ខខណ្ឌ TeleCart (អត្ថបទសាកល្បង)"}',
   '{"en": "Synthetic test text for the isolated seller test environment. Not legal wording.", "km": "អត្ថបទសាកល្បងសម្រាប់បរិស្ថានសាកល្បង។ មិនមែនជាពាក្យពេចន៍ផ្លូវច្បាប់ទេ។"}',
   true, true, now()),
  (gen_random_uuid(), 'PRIVACY_NOTICE', 1,
   '{"en": "Privacy notice (test text)", "km": "សេចក្តីជូនដំណឹងអំពីឯកជនភាព (អត្ថបទសាកល្បង)"}',
   '{"en": "Synthetic test text for the isolated seller test environment. Not legal wording.", "km": "អត្ថបទសាកល្បងសម្រាប់បរិស្ថានសាកល្បង។ មិនមែនជាពាក្យពេចន៍ផ្លូវច្បាប់ទេ។"}',
   true, true, now()),
  (gen_random_uuid(), 'COMMERCE_STANDARDS', 1,
   '{"en": "Standard shopping rules (test text)", "km": "ច្បាប់ទិញទំនិញស្តង់ដារ (អត្ថបទសាកល្បង)"}',
   '{"en": "Synthetic test text for the isolated seller test environment. Not legal wording.", "km": "អត្ថបទសាកល្បងសម្រាប់បរិស្ថានសាកល្បង។ មិនមែនជាពាក្យពេចន៍ផ្លូវច្បាប់ទេ។"}',
   true, true, now())
ON CONFLICT (policy_code, version_number) DO NOTHING;
SELECT policy_code, version_number, synthetic FROM platform_policy_version ORDER BY policy_code, version_number;
