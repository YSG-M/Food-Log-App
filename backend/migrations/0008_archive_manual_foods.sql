ALTER TABLE foods ADD COLUMN archived_at INTEGER;

-- Keep entry and recipe references while retiring the four estimates replaced by the UK menu.
UPDATE foods SET archived_at = unixepoch() * 1000
WHERE source = 'estimate' AND source_ref = '' AND kind = 'dish'
  AND name IN ('鼎泰丰·红油抄手', '鼎泰丰·蛋炒饭', '鼎泰丰·酥脆腐皮虾饼', '鼎泰丰·酸辣汤·小份');

-- Searches using the old name can find the published soup and both published wonton varieties.
UPDATE foods SET aliases = aliases || ' 鼎泰丰·酸辣汤·小份 酸辣汤·小份 酸辣汤小份'
WHERE id = 'dtf-uk-62';
UPDATE foods SET aliases = aliases || ' 鼎泰丰·红油抄手'
WHERE id IN ('dtf-uk-10', 'dtf-uk-11');
