-- Made-up people for the previews, so that there is a list to look at. Nobody here is real: the numbers are
-- kept for films, and example.com takes no email. Adding them twice changes nothing.
WITH made_up (id, days, status, name, phone, email, area, games, whatsapp, source, campaign, review, first, notes) AS (
  VALUES
    ('00000000-0000-4000-8000-000000000001', 0, 'new', 'Asha Example', '+447700900001', 'asha@example.com', 'Sector 65', '["Chess"]', 1, 'instagram', 'opening', 0, NULL, ''),
    ('00000000-0000-4000-8000-000000000002', 0, 'new', 'Ben Example', '+447700900002', 'ben@example.com', 'Sushant Lok', '[]', 0, NULL, NULL, 0, NULL, ''),
    ('00000000-0000-4000-8000-000000000003', 1, 'new', 'आशा Example', '+447700900003', 'asha.hindi@example.com', 'Sector 54', '["Bridge","Chess"]', 1, 'facebook', 'opening', 0, NULL, ''),
    ('00000000-0000-4000-8000-000000000004', 1, 'new', 'Zoë O’Shea Example', '+447700900004', 'zoe@example.com', 'DLF Phase 4', '[]', 0, NULL, NULL, 0, NULL, ''),
    ('00000000-0000-4000-8000-000000000005', 2, 'contacted', 'Chitra Example', '+447700900005', 'chitra@example.com', 'Golf Course Road', '["Chess"]', 1, 'instagram', 'opening', 0, NULL, 'Called on Tuesday. Prefers evenings.'),
    ('00000000-0000-4000-8000-000000000006', 9, 'contacted', 'Dev Example', '+447700900006', 'dev@example.com', 'Sector 29', '[]', 0, NULL, NULL, 0, NULL, 'Asked about the ₹10,000 buy-in.'),
    ('00000000-0000-4000-8000-000000000007', 4, 'contacted', 'Dev K. Example', '+447700900006', 'dev.k@example.com', 'Sector 29', '[]', 1, 'instagram', 'opening', 0, '00000000-0000-4000-8000-000000000006', 'Asked about the ₹10,000 buy-in.'),
    ('00000000-0000-4000-8000-000000000008', 12, 'approved', 'Esha Example', '+447700900008', 'esha@example.com', 'Nirvana Country', '["Bridge"]', 1, NULL, NULL, 0, NULL, 'Came to see the room.'),
    ('00000000-0000-4000-8000-000000000009', 15, 'declined', 'Farhan Example', '+447700900009', 'farhan@example.com', 'Palam Vihar', '[]', 0, 'instagram', 'opening', 0, NULL, ''),
    ('00000000-0000-4000-8000-000000000010', 20, 'withdrawn', 'Gita Example', '+447700900010', 'gita@example.com', 'Sector 45', '[]', 0, NULL, NULL, 0, NULL, 'Moving to another city.'),
    ('00000000-0000-4000-8000-000000000011', 1, 'new', 'A Rather Long Made-up Name That Goes On Example', '+447700900011', 'a.rather.long.address.for.a.person@example.com', 'Golf Course Extension Road, near the park', '["Bridge","Chess"]', 1, NULL, NULL, 0, NULL, ''),
    ('00000000-0000-4000-8000-000000000012', 3, 'new', 'Cheap Pills Example', '+447700900012', 'pills@example.com', 'x', '[]', 0, NULL, NULL, 1, NULL, ''),
    ('00000000-0000-4000-8000-000000000013', 2, 'new', 'Hari Example', '+447700900013', 'hari@example.com', 'Sector 56', '["Chess"]', 0, NULL, NULL, 1, NULL, '')
)
INSERT OR IGNORE INTO applications (
  id, created_at, updated_at, status_at, contact_consent_at, status, full_name, phone_e164, email, area, games, whatsapp_opt_in,
  source, medium, campaign, needs_review, duplicate_of, notes, age_confirmed, notice_version
)
SELECT id, at, at, at, at, status, name, phone, email, area, games, whatsapp, source, iif(source IS NULL, NULL, 'paid'), campaign, review, first, notes, 1, '1'
FROM (SELECT *, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (days * 24 + 1) || ' hours') AS at FROM made_up);
