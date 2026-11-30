# Sources for data/entitlements.json

Researched 30 Nov 2026. "Verified" means confirmed on an official government page for the whole state. Neither state's wheat/rice split met that bar, so both are `"verified": false`. The totals (5 kg per person PHH, 35 kg per AAY household, free of cost) are verified.

## National rules (verified)
- PHH: 5 kg per person per month. AAY: 35 kg per household per month. Coverage up to about 81.35 crore people. Grain free since January 2023, approved to continue until 2029. Source: PRS, *Demand for Grants 2026-27 Analysis: Food and Public Distribution*, https://prsindia.org/budgets/parliament/demand-for-grants-2026-27-analysis-food-and-public-distribution
  - Note: the SPEC says "free since 1 Jan 2024". Grain has actually been free since **1 Jan 2023**. The 1 Jan 2024 date is when the free scheme was extended for 5 years.
- `priceRsPerKg: 0` for both states (follows from the above).

## valueRsPerKg (verified, secondary official analysis)
- Rice ₹40.4/kg and wheat ₹28.5/kg are FCI economic costs (procurement, storage and distribution) for 2024-25, from the PRS DfG 2026-27 analysis linked above.
- Cross-check: Angel One news (2026) reports FY26 estimates of ₹41.73 for rice and ₹29.80 for wheat. https://www.angelone.in/news/economy/india-s-food-subsidy-bill-may-rise-by-over-10-as-grain-stocks-pile-up
- Use: shortfall_kg × value gives "worth about ₹X to the government". This is the cost to the government, not the market retail price.

## Uttar Pradesh: split is `verified: false`, and the split varies by district
| District | Month | PHH per unit (wheat + rice) | AAY per card (wheat + rice) | Source |
|---|---|---|---|---|
| Pilibhit | Nov 2026 | 3 + 2 | 21 + 14 | Amar Ujala, 5 Nov 2026: https://www.amarujala.com/uttar-pradesh/pilibhit/free-ration-distribution-will-begin-before-diwali-in-bareilly-2026-11-05 |
| Mainpuri | Nov 2026 | 3 + 2 | 21 + 14 | Bhaskar Digital, 5 Nov 2026: https://bhaskardigital.com/free-rations-will-be-provided-until-novem/ |
| Pilibhit | Aug 2026 | 3 + 2 | 21 + 14 | Amar Ujala, 5 Aug 2026: https://www.amarujala.com/uttar-pradesh/pilibhit/ration-cardholders-to-receive-free-food-grains-until-18th-august-in-pilibhit-2026-08-05 |
| Sonbhadra | Jul 2026 | 1 + 4 | 10 + 25 | Amar Ujala, 8 Jul 2026: https://www.amarujala.com/uttar-pradesh/sonebhadra/free-ration-distribution-for-july-has-begun-food-grains-will-be-available-until-the-20th-sonbhadra-news-c-194-1-son1002-149326-2026-07-08 |
| Lucknow | Jun 2026 | 2 + 3 | 14 + 21 | Amar Ujala, 25 May 2026: https://www.amarujala.com/lucknow/distribution-of-free-ration-for-june-starts-today-lucknow-news-c-13-1-vns1028-1753159-2026-05-25 |

Default chosen: **3 wheat + 2 rice per unit and 21 wheat + 14 rice per AAY card**. These are the most recent figures (Nov 2026) and two districts agree on them. The app should compare the total first. Short-grain-by-type is only reliable if the user's district follows this split.

Helplines (official): the UP Food & Civil Supplies home page https://fcs.up.gov.in lists **Helpline 1967 / 14445** and **Toll-free 1800 1800 150**. Online complaint: https://cms.up.gov.in/jsk/User/Default.aspx. District Grievance Redressal Officer list: https://nfsa.up.gov.in/Food/citizen/Committee_Reports/DGRO_Report.aspx

## Bihar: split is `verified: false`
- Before: PHH got 1 kg wheat + 4 kg rice and AAY got 7 kg wheat + 28 kg rice, free. Source: OneIndia Hindi, 23 Aug 2025: https://hindi.oneindia.com/news/india/bihar-government-food-security-initiatives-012-1368819.html
- From Jan 2026: PHH gets **2 kg wheat + 3 kg rice** and AAY gets **14 kg wheat + 21 kg rice**. Source: News4Nation, 5 Dec 2025: https://news4nation.com/bihar/patna/patna-govt-unveils-new-food-formula-big-boost-for-ration-card-holders-all-free-670072 (regional news portal; Rajhelps also reports a 1 Dec change).
- I found no official Bihar order confirming this. epds.bihar.gov.in reset every connection, so it could not be checked.
- Helpline: **1800-3456-194**, listed on the Bihar Food & Consumer Protection Dept page (https://epds.bihar.gov.in/FPS/) per search snippets, and in the NFSA state toll-free table (https://nfsa.gov.in/portal/State_UT_Toll_Free_AA, which shows the table as an image). Landline 0612-2223051. National **1967** is operational in all states/UTs (Lok Sabha reply reported by Kashmir Life, 23 Jul 2026).

## Not included (could not verify)
- Bihar Lok Shikayat / CM helpline URL for PDS complaints. A third-party site mentions it, but I did not open the official page.
- Any official district-wise split order for UP. A Feb 2026 DFPD letter also mentions UP getting coarse grains in place of some wheat/rice, so the monthly basket can change: https://dfpd.gov.in/WriteReadData/Allocation/da284af0-99df-4ec6-a76e-627b7bfa5d27_Revised%20allocation%20of%20food%20grains%20to%20Uttar%20Pradesh%20for%20February001.pdf
- Pending policy change: the draft NFS (Amendment) Bill 2026 proposes 7 kg per AAY person, capped at 35 kg per household. It is a proposal only, not in force. https://www.downtoearth.org.in/food/indias-poorest-ration-card-holders-may-see-cereal-quota-tied-to-family-size-under-new-draft-law

## Tamil Nadu: `verified: false` (added by backend agent, quick check)
- Model: **NFSA only**. PHH gets **5 kg rice per person** and AAY gets **35 kg rice per card**, free, with wheat 0 in the default split.
  - TN Food & Consumer Protection Dept policy note 2024-25: https://cms.tn.gov.in/cms_migrated/document/docfiles/foodcp_e_pn_2024_25.pdf ("all rice cardholders are eligible for 5 kg of rice per person (including children) per month"; "AAY cardholders can draw 35 kg of rice per card").
  - TN DES Civil Supplies 2022-23 table: https://des.tn.gov.in/sites/default/files/2023-05/civilsupplies.pdf
- Wheat is given free **in lieu of rice**: up to 10 kg per card in Chennai and district HQs, 5 kg elsewhere. TNCSC: https://tncsc.tn.gov.in/en/PDS.html. This is why `variesByDistrict: true` and the status is total-based.
- Not modelled: TN's universal-PDS floors (1 unit 12 kg … 3-4 units 20 kg, per TNCSC). Small cards can legitimately get more than 5 kg x members, which shows up as OVER.
- Helplines: **1967** and toll-free **1800-425-5901**, listed on the Krishnagiri district page https://krishnagiri.nic.in/departments/civil-supplies-and-consumer-protection/ and in the NFSA state listing https://www.nfsa.gov.in/State/TN. Portal and complaint: https://www.tnpds.gov.in
