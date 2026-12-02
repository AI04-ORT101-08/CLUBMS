# Club funds

Mode: Operate. Scope: fund list, creation form and member payment management.

## Direction contract
THESIS: A compact fund register leading directly to member payment records, without a large logo or cards nested in a page card.
OWN-WORLD: Existing cream ground, white records, ink text and red actions; success and warning tokens communicate payment states.
STORY: Administrators find the active fund, open its members and distinguish paid from unpaid. Existing payment and mail behavior stays intact.
FIRST VIEWPORT: Left-aligned page title and creation action above individual fund records. The management dialog has a compact header, inline counts and collection total, search and status filters, then one scrollable member list; mobile preserves space for that list.
FORM: Direct code-led refinement of the user-provided screens inside the established design system; no visual-world replacement.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Finish review
Verified at 1280px desktop and 390px mobile with a temporary administrator against the active fund and 45 real member records. Both status filters, name search, empty search state, member scrolling and creation form work; no horizontal overflow or runtime errors. Payment confirmations and fund creation were not submitted, to avoid changing live financial records. Verdict: pass for presentation scope. DESIGN.md remains authoritative; no global token changes or new raster assets.