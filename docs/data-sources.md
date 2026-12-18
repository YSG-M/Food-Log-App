# Food data sources: research notes

Research date: 2026-12-17. Scope: free sources only, no paid AI, for a single-user calorie log
(Cloudflare Worker + D1). Complements `ARCHITECTURE.md` §3. Facts carry their source URL; items
marked "(checked)" were confirmed by a direct request on the research date. Licence notes are a
plain reading of the published terms, not legal advice.

## Summary table

| Source | Access | Size | Names | Licence | Fit |
|---|---|---|---|---|---|
| SG FoodID (HPB) | Web tool; per-food CSV export; undocumented JSON backend | ~2,690 items (2,111 food + 581 drinks) (checked) | English only | HPB data licence: use, copy, adapt, commercial OK, attribution notice required | Best for hawker / local dishes |
| USDA FoodData Central | REST API (free key) + bulk CSV/JSON | Full 3.1 GB; Foundation 35 MB; SR Legacy 54 MB CSV | English | Public domain / CC0 | Raw ingredients, Western foods |
| Open Food Facts | REST (barcode, v2 filter search) + search-a-licious full text | 12,966 products tagged Singapore (checked) | Product language as entered | ODbL (database), DbCL (contents), CC BY-SA (images) | Packaged goods |
| Taiwan FDA 食品營養成分資料集 | CSV/JSON/XML download (ZIP) | 2,213 foods, 104 analytes, 230,152 rows (checked) | Traditional Chinese + English + aliases | Open Government Data License v1 | Chinese-named ingredients, some dishes |
| China 食物营养成分查询平台 (China CDC) | Web query only | Not stated | Simplified Chinese + English | "版权所有", no open licence found | Manual look-up for a personal seed list |

## 1. Singapore HPB SG FoodID

- Landing page: https://www.hpb.gov.sg/healthy-living/food-and-beverage/sgfoodid/ describes "Search,
  compare and download nutritional information of food and drinks in Singapore" and links the tool at
  https://pphtpc.hpb.gov.sg/web/sgfoodid/tools/food-search . FOCOS is being discontinued in phases
  from 17 Nov 2025 (https://focos.hpb.gov.sg/eservices/ENCF/foodsearch.aspx).
- **Download format**: the web app (React bundle at
  https://pphtpc.hpb.gov.sg/web/sgfoodid/static/js/main.CK9KoPPN.chunk.js) exports only CSV
  (`text/csv;charset=utf-8`) for one food's details or a comparison result. No bulk dataset file was
  found on the site or on data.gov.sg (HPB's data.gov.sg sets are outlet / product lists, e.g.
  https://data.gov.sg/datasets/d_c475b9170c08f90580f4041bffd51639/view). (checked)
- **JSON backend** (undocumented, used by the web app; base from
  https://pphtpc.hpb.gov.sg/web/sgfoodid/env/__ENV.js) (checked):
  - `GET https://pphtpc.hpb.gov.sg/bff/v1/food-portal/foods/groups` → 23 groups (14 food, 9 drink)
    with sub-groups, e.g. "Rice-based dishes", "Noodle/Pasta-based dishes", "Pork-based dishes".
  - `GET .../foods?searchText=<text>&pageNumber=<n>` (also `foodGroupId`, `foodSubGroupId`,
    `type=Drink`, `foodComposition`, `productType`, `preparationFormat`) → list with `crId`, `name`,
    `description`, `l1Category`, `l2Category`, `totalCount`. Empty search returns nothing.
  - `GET .../foods/details/<crId>` → `yearOfData`, `sourceOfData` (e.g. "Lab Analysis"),
    `defaultWeight`, `defaultPortion` ("1 plate(s) = 346g"), `alternativePortions`, `ediblePortion`,
    `baseFoodNutrients` (**per 100 g**) and `calculatedFoodNutrients` (**per default portion**), with
    ~45 nutrient keys (energy kcal, protein, fat, saturatedFat, transFat, carbohydrate, sugar,
    dietaryFibre, sodium, potassium, calcium, iron, cholesterol, vitamins ...). Many values are `null`
    or `-1`.
  - Example: "Steamed chicken rice" F05100133, 147 kcal/100 g, 475 kcal per 346 g plate (2025, lab
    analysis). Portion value = per-100 g × weight × edible portion (93.35 %) — matches the numbers.
- **Item count** (sum of `totalCount` per group, checked): Grains & staples 569, Meat & alternatives
  242, Poultry 129, Fish & seafood 175, Dairy & eggs 100, Nuts & legumes 100, Vegetables 213, Fruit
  93, Oils/seasonings 85, Snacks 222, Desserts 74, Sugar & confectionery 18, Miscellaneous 19, Mixed
  72 → 2,111 foods; drinks 581. Total ≈ 2,692.
- **Hawker dishes**: yes. A "chicken rice" search returns 102 hits incl. steamed / roasted / soya
  sauce chicken rice, claypot chicken rice; "laksa" returns Laksa, Penang laksa, Laksa gravy (checked).
- **Names**: English only; a Chinese search (鸡饭) returns `[]`. No Chinese language option found
  in the bundle (checked). We must add our own Chinese aliases.
- **Terms** (https://file.go.gov.sg/termsofuse-hpbsgfoodid.pdf, §10–11): HPB grants "a worldwide,
  perpetual, royalty-free, non-exclusive licence"; you may "use, access, download, copy, distribute,
  transmit, modify, and adapt the Data, or any derived analyses or applications, whether commercially
  or non-commercially". "Data" includes content "provided via download, or other mean[s]". Must not
  suggest HPB endorsement. **Attribution required**: "a conspicuous notice acknowledging the source of
  the datasets and including a link to the most recent version of this Licence", e.g. "Contains
  information from Singapore Food Insights Database (SG FoodID) accessed on {date} from Health
  Promotion Board which is made available under the terms found at
  https://pphtpc.hpb.gov.sg/web/sgfoodid ...". Personal-app reuse with that notice is allowed.
- **Data quality (checked 2026-12-18, full import):** carbohydrate includes fibre in some rows and not
  in others; 3 rows give kJ as kcal (king prawn raw/cooked, boiled potato); 5 rows contradict
  themselves and are not imported (cut mixed fruits, honeydew, sweet and sour luncheon meat, woo kok,
  dried white fungus); descriptions of F03040018–F03040026 belong to pork products, names and values
  match each other. Handling: ARCHITECTURE.md D10.
- **API**: no public, documented API. The backend above is internal and may change without notice.

## 2. USDA FoodData Central

- API guide: https://fdc.nal.usda.gov/api-guide/ . Base `https://api.nal.usda.gov/fdc/v1/`.
  - Search: `GET|POST /foods/search` with `query`, `dataType` (e.g. `Foundation,SR Legacy`),
    `pageSize`, `pageNumber`, `sortBy`, `sortOrder`. Details: `GET /food/{fdcId}`; batch `GET|POST
    /foods`. `pageSize` works on search (checked: `query=bok choy&dataType=Foundation,SR
    Legacy&pageSize=2` → 4 hits, first "Cabbage, bok choy, raw", Foundation).
  - Key: free data.gov key from https://fdc.nal.usda.gov/api-key-signup (linked from the guide).
  - Limits: 1,000 requests/hour/IP by default; over the limit → HTTP 429 and the key is blocked for
    1 hour; headers `X-RateLimit-Limit` / `X-RateLimit-Remaining`. `DEMO_KEY`: documented 30/hour,
    50/day per IP (the live response on 2026-12-17 showed `X-Ratelimit-Limit: 10`).
- Data types: Foundation, SR Legacy, Survey (FNDDS), Experimental, Branded (api-guide).
  Use Foundation + SR Legacy for raw ingredients; FNDDS for US mixed dishes; Branded is US packaged
  goods (little SG relevance).
- Licence: "USDA FoodData Central data are in the public domain and they are not copyrighted",
  CC0 1.0; citation requested, no permission needed (api-guide).
- Bulk (https://fdc.nal.usda.gov/download-datasets/): Full CSV 463 MB zip / 3.1 GB (10/2026);
  Foundation CSV 4.1 MB / 35 MB, JSON 681 KB / 9 MB (10/2026); SR Legacy CSV 6.7 MB / 54 MB, JSON
  12.3 MB / 205 MB (04/2018, final, never updated); FNDDS 2021-2023 JSON 3.7 MB / 64 MB, CSV 200 MB /
  1.6 GB (10/2024); Branded CSV 432 MB / 3 GB, JSON 187 MB / 3 GB (10/2026).

## 3. Open Food Facts

- API docs: https://openfoodfacts.github.io/openfoodfacts-server/api/
  - Barcode: `GET https://world.openfoodfacts.org/api/v2/product/{barcode}`.
  - v2 search is **filter-based only** ("Full-text / plain-text search is not available in the v2
    server-side API"), e.g. `/api/v2/search?countries_tags_en=singapore&fields=...`.
  - Full-text name search: search-a-licious, `GET https://search.openfoodfacts.org/search?q=<text>
    &page_size=&page=&fields=&langs=&sort_by=` (also `/autocomplete`; spec at
    https://search.openfoodfacts.org/openapi.json). Checked: `q=kaya` → 68 hits; `q=豆腐` → 221 hits.
  - User-Agent required: `AppName/Version (ContactEmail)`.
  - Limits: 15 req/min/IP for product reads; 10 req/min/IP for search; "don't use it for a
    search-as-you-type feature, you would be blocked very quickly". No limit stated for
    search-a-licious.
- Coverage: v2 search `countries_tags_en=singapore` → count 12,966 (checked). China count could not be
  read (request was refused with a login / 503 page).
- Licence (https://world.openfoodfacts.org/data): database ODbL; individual contents DbCL; images
  CC BY-SA. "You must attribute any public use of the database"; "Clearly attribute Open Food Facts in
  your app or website UI"; an adapted database used publicly must be offered under ODbL; "Use bulk
  exports for offline, analytical, or caching needs". Dumps: nightly MongoDB, JSONL (gz), Parquet,
  CSV ~0.9 GB (~9 GB unzipped), daily deltas for 14 days.
- Implication: saving the few products the user picks into a private, single-user D1 is fine;
  show "Contains data from Open Food Facts, available under the ODbL" in the UI. If the app or its
  data is ever made public, the stored OFF-derived rows must be offered under ODbL.

## 4. Taiwan 食品營養成分資料集 (data.gov.tw 8543)

- Page: https://data.gov.tw/dataset/8543 (English: https://data.gov.tw/en/datasets/8543). Provider
  衛生福利部食品藥物管理署. Updated every 3 months; metadata updated 2026-10-05.
- Downloads: CSV https://data.fda.gov.tw/data/opendata/export/20/csv , JSON `.../export/20/json`,
  XML `.../export/20/xml`, each a ZIP. CSV ZIP 3.1 MB → `20_2.csv` 66.5 MB, UTF-8 with BOM (checked).
- Fields: 食品分類, 資料類別, 整合編號, 樣品名稱, 俗名, 樣品英文名稱, 內容物描述, 廢棄率, 分析項分類,
  分析項, 含量單位, 每100克含量, 樣本數, 標準差, 每單位含量, 每單位重, 每單位重含量.
- Shape: **long format**, one row per food × nutrient (230,152 data rows; 2,213 foods; 104 analytes
  incl. 熱量 kcal). Values per 100 g (`每100克含量`), plus optional per-unit values. Needs pivoting at
  import (checked).
- Categories (checked): 魚貝類 336, 加工調理食品及其他類 316, 蔬菜類 309, 水果類 242, 肉類 161,
  調味料及香辛料類 151, 糕餅點心類 116, 穀物類 89, 乳品類 83, 飲料類 72, 蛋類 71, 菇類 57, 澱粉類 49,
  豆類 44, 油脂類 43, 堅果及種子類 40, 藻類 22, 糖類 12. Few cooked dishes (e.g. 白飯, 冷凍蝦仁炒飯).
- Names are **Traditional Chinese** (樣品名稱, 俗名 aliases) + English. Convert to Simplified at import
  time and store both for search (e.g. 麵→面, 飯→饭, 雞→鸡). A conversion library (e.g. OpenCC) would
  be a new dependency for the import script only; needs approval.
- Licence: 政府資料開放授權條款-第1版 (Open Government Data License v1), attribution required.

## 5. China Food Composition Table (中国食物成分表 标准版 第6版)

- Book listed by FAO/INFOODS as "China Food Composition Table - Standard Edition 6 Release 1"
  (2018) (search result for https://www.fao.org/infoods/infoods/tables-and-databases/china/en/ ;
  the page itself returned 404 on 2026-12-17).
- **Official free online query**: 食物营养成分查询平台 https://nlc.chinanutri.cn/fq/ , run by
  中国疾病预防控制中心营养与健康所 and 中国营养学会; its meta description says the data "来源于中国疾病
  预防控制中心营养与健康所建立的中国食物成分表". Shows Simplified Chinese name, 别名, English name, 食部,
  energy, protein, fat, CHO, fibre, minerals, vitamins, fatty acids, in the table's food groups
  (谷类, 蔬菜, 畜肉, 小吃 ...). Footer: "版权所有". Data load by script; no download, no API, no open
  licence found (checked).
- No open dataset of the table was found (no official GitHub / data portal release; China CDC
  award notices only describe an internal "食物成分数据直报系统",
  https://www.chinacdc.cn/tzgg/202605/P020260508608811080138.pdf).
- Realistic for personal use: hand-enter a curated seed list (~300 common ingredients) from the
  online platform or the book, record per item `source = "中国食物成分表 (nlc.chinanutri.cn)"` and the
  food code, keep it in the private app only. Do not scrape the platform and do not publish the seed
  file (e.g. in a public repo).

## 6. Other free sources considered

| Source | Facts | Use? |
|---|---|---|
| A*STAR study "Energy Content and Nutrient Profiles of Frequently Consumed Meals in Singapore", Foods 2021 (https://oar.a-star.edu.sg/communities-collections/articles/17977) | 45 commonly consumed SG meals, CC BY 4.0 | Optional cross-check for hawker meals; SG FoodID already covers more |
| Hong Kong CFS Nutrient Information Inquiry System (https://www.cfs.gov.hk/english/nutrient/) | Energy + 18 nutrients; data from China CDC, USDA, FSANZ, Mahidol; Chinese aliases on Chinese UI; Excel downloads offered (https://www.cfs.gov.hk/english/nutrient/searchmenu.php); "for personal non-commercial use and reference" | Possible manual fallback for Cantonese dishes / Chinese names; personal use only |
| Malaysian MyFCD (https://myfcd.moh.gov.my/) | MoH site, prepared Malaysian dishes (nasi lemak, rendang ...) | Similar cuisine to SG; terms not found |

## Recommendation

Order of the local search (keeps ARCHITECTURE.md §3, with these adjustments):

| # | Source | Import or live | How |
|---|---|---|---|
| 1 | My foods / recipes / recents | — | App data |
| 2 | China table seed (~300 items) | Manual seed file | Hand-entered from nlc.chinanutri.cn/fq; private only |
| 3 | SG FoodID | **One-time import** | Script walks groups → list → details (~2,700 detail calls, throttled, e.g. 1 req/s, run once, re-run yearly); store per-100 g + default portion + `crId`; add Chinese aliases for common hawker dishes by hand; show HPB notice with access date |
| 4 | Taiwan FDA | **One-time import** | Download CSV ZIP, pivot long → wide (energy, protein, fat, carbs, fibre, sugar, sodium ...), Traditional → Simplified alias, OGDL attribution |
| 5 | USDA Foundation + SR Legacy | **Import** (small: ~90 MB unzipped CSV) | Gives offline raw-ingredient coverage; FNDDS / Branded not imported |
| 6 | USDA API | **Live fallback** | Only when local search finds nothing; key in Worker secret `USDA_API_KEY`; well under 1,000/h |
| 7 | Open Food Facts | **Live only** | Barcode lookup (15/min) and search-a-licious name search triggered on submit, never per keystroke; set the User-Agent; save picked hits to My foods with ODbL attribution |
| 8 | Manual entry | — | Label or estimate, marked as such |

Notes for the import scripts: D1 easily holds the result (~2.7k + 2.2k + ~8k rows); keep `source`,
`source_ref`, `data_year`, nutrient values per 100 g, and treat SG FoodID `-1` / `null` as "unknown",
never 0. An "About / data sources" screen must show the HPB, Taiwan OGDL, USDA and OFF attributions.

## Unverified

- SG FoodID meaning of `-1` versus `null` (assumed "not analysed / not available").
- Whether SG FoodID list counts of exactly 100 (Dairy & eggs, Nuts & legumes) are real or a cap.
- Whether HPB tolerates automated calls to the undocumented `bff/v1/food-portal` backend; terms
  cover the Data, not the access method. Asking HPB (https://www.hpb.gov.sg/contact-us/) for a bulk
  file is the cautious path.
- search-a-licious rate limits and its future stability (no limit published).
- OFF product count for China / Chinese-language products (request refused).
- Number of foods on the China CDC platform and whether it equals the 6th edition.
- USDA SR Legacy / Foundation exact item counts (not stated on the download page).
- Whether the A*STAR paper includes a per-meal nutrient table; MyFCD reuse terms; exact content of
  the HK CFS Excel downloads.
