# China food seed, full list (batch 4)

One TSV file per food group, following the two volumes of the China Food Composition Table,
Standard Edition 6 (Vol. 1 plant foods, Vol. 2 animal foods), plus common processed foods.
Values are per 100 g edible part, typed from general knowledge of the table; they are
**not** checked against the book, so every row is imported with `verified = 0`.

Columns (tab separated, one food per line, `#` lines are comments):

| # | column | rule |
|---|---|---|
| 1 | name | Simplified Chinese, unique across all files and `../cn-seed.tsv`; variety or state in full-width brackets, e.g. `苹果（红富士）`, `猪肝（卤）` |
| 2 | aliases | space separated search words (other names, regional names, English name); may be empty |
| 3 | kind | `ingredient` (raw / as bought), `dish` (cooked, ready to eat), `packaged` (processed product) |
| 4 | kcal | energy per 100 g |
| 5–8 | protein_g, fat_g, carbs_g, fibre_g | grams per 100 g; carbs **include** fibre (as in the book); `-` when unknown |
| 9 | sodium_mg | mg per 100 g; `-` when unknown |
| 10 | portions | optional, `label:grams` comma separated, e.g. `1个:200,半个:100` |

Check after editing: `node scripts/build-cn-seed.mjs --check`.
Rebuild the migration: `node scripts/build-cn-seed.mjs`.
