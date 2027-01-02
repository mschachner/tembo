# Quiz backlog

The daily quiz task takes the first unchecked line, builds it, and checks it
off with the date. Reorder, add or delete lines freely.

Unchecked lines are ROT13-encoded after the `- [ ] ` so Mark can't spoil the
queue by glancing at this file; checked lines are plain text. The same command
encodes and decodes: `tr 'A-Za-z' 'N-ZA-Mn-za-m'`. Decode a line before
reading or building it, encode any unchecked line you add or edit (skip notes
included), and write a line in plain text when you check it off. Never print
decoded queue lines anywhere Mark will see them: commit messages, reports or
chat.

## Standing rules for the daily task

- The Watering Hole is organized by series: `watering-hole/<series>/series.txt`
  plus one `<series>/<cell>/quiz.txt` per quiz. A series is a grid of chunks
  (parts of the material: `A–M`, `N–W`; `1–20`, `21–40`; `comedies`,
  `histories`) by levels (hardness: `standard`, then `flipped`, `no clues`,
  `list`, ...). Both file formats are documented at the top of
  `src/quiz/format.ts`; `npm run check` validates everything.
- A queue line is either a new series or a new chunk of an existing one
  ("Element symbols, 41–60" goes into `element-symbols` as chunk `41–60`;
  "Capitals of Africa, set 1" starts `capitals-of-africa` with chunk
  `set 1`). Adding a chunk means a new quiz folder with `chunk: ...` at
  the first level, and the chunk appended to `chunks:` in series.txt when
  that header is present.
- Build a new series whole: every chunk of the material, in order in
  `chunks:`, each with its harder levels, all in the same run. Tembo spaces
  the chunks out itself (a chunk appears once Mark cracks the cumulative quiz
  of the chunks before it, in the Unlocks tab), so the queue doesn't need to. Delete any later queue lines that
  are chunks of the series just built.
- Chunk size: at most 15 items per chunk, in every new quiz and at every level
  (Mark, 2026-12-31). This replaces the 8–30 items in the daily task's prompt.
  Split anything longer into even chunks, at natural breaks where there are
  any: 32 elements become three chunks, not 15 + 15 + 2. A queue line that
  names one range or covers a whole list is split the same way, all in the
  same run; a "set N" line is a single chunk of up to 15. Chunks built before
  this rule stay as they are unless Mark asks for them to be split.
- Never build a cumulative quiz of several chunks: Tembo makes it from the
  chunks' first-level quizzes. For that they must all have the same `mode:`
  and not be diagrams.
- Every series gets a `tags:` header in series.txt; the first tag is its
  topic and is used for grouping in the app. Reuse existing topics where one
  fits (geography, history, literature, science, mathematics, music, language,
  mythology, culture, sport, film, art) and add a narrower second tag
  (capitals, flags, shakespeare, ...). Tag the flag quizzes `geography, flags`.
- Alongside each new chunk, build at least one harder level in its own
  folder. Where the items are pairs, the harder level is `level: flipped`:
  prompts and answers trade places (capital → country). Otherwise it is
  `level: no clues` (the same prompts without the data columns) or
  `level: list` (list mode where prompt mode gave the order away). A level
  never just presents the same items in reverse order. Tembo already
  shuffles a prompt quiz once it is proficient (fixed-order series aside), so no level is needed for
  random order. List the levels in order in the series' `levels:` header. Tembo hides a level until the
  previous level of that chunk is proficient, then brings it into rotation
  on its own; only series ids go in `library.txt` in the data repository (`tembo-data`). Also look over the
  existing series once in a while and add levels to chunks that have only
  one.
- Prompt order: a prompt quiz keeps the order of its lines until it is
  proficient, so lines listed A–Z by answer give answers away through their
  neighbors. Write lines in an order that is part of the material (presidents,
  rivers by length) or that gives nothing away, or set `order: prompt` (A–Z by
  text prompt) or `order: scrambled` (image prompts, such as flags) in the
  quiz.txt header; see "Order" in `src/quiz/format.ts`. `npm run check`
  reports quizzes that need it.
- Fixed order (Mark, 2027-01-01): a series that is a well-defined, rigid
  sequence gets `order: fixed` in its series.txt, and Tembo then never
  shuffles it, proficient or cumulative. That means numbered or year-by-year
  lists of one thing after another: presidents, Best Picture winners, Bond
  films in order, a ranking asked by rank. Not material that merely has dates
  or a customary order (director of the film, element symbols). Write its
  lines in sequence. When a new chunk comes earlier in the sequence than the
  chunks already built, append it to `chunks:` as usual and add `sequence:`
  with every chunk in the material's order, so the cumulative quiz runs in
  order. A level that isn't asked in sequence (flipped) keeps its own
  `order:` header. See "Order" in `src/quiz/format.ts`.
- Some material has no harder level, and its series stays at one level. A
  plain list (the Greek alphabet) has no pairs to flip. Material whose items
  are paired with something that can be read off the item itself (each NATO
  code word begins with its letter) counts as a list too: as a prompt, that
  side only cues the answer, and asking for it in reverse tests nothing.
  Build such material in list mode with no flipped level.
- `zodiac-signs` stays at one level (date range → sign); Mark wants no
  harder level for it.
- Which direction comes first: when one side of a pair is a name being
  learned (the Muses, phobias) and the other is a plain description, the
  first level shows the name and asks for the description (Clio → history),
  and the flipped level asks for the name. Producing an unfamiliar name is
  the harder direction. Likewise, when one side is already familiar (states,
  countries) and the other is what's being learned (nicknames, mottos), the
  first level shows what's being learned and asks for the familiar side
  (Hoosier State → Indiana), and the flipped level asks the reverse.
- A new level for an already-built chunk can also be queued as its own
  line ("..., flipped").
- Titration counts series, not chunks or levels: a series in `library.txt` in the data repository (`tembo-data`)
  counts as started once any of its quizzes has an attempt.
- Quiz titles are computed (series title, chunk, level); set `title:` in a
  quiz.txt only when the computed one reads badly.
- Wikipedia links: give every quiz `wiki-prompt:` and/or `wiki-answer:`
  headers ("Wikipedia links" in `src/quiz/format.ts`), so prompts and answers
  can be clicked after a quiz. Link the side that names the thing being
  learned (the Muse, not her domain; the capital, not the country; a flag
  image to `Flag of {answer}`), and both sides when both name things (work
  and creator, Greek god and Roman god, World Cup year and winning team).
  Ordinals, plain descriptions and terms with no article of their own
  (collective nouns, code words) stay unlinked. Where the header's title
  would land on the wrong article or a disambiguation page, give the article
  in series.txt, as a `text => Article title` line after a `---`; it holds
  for every quiz of the series, so a flipped level needs no lines of its
  own. Every level of a chunk links the same things. Run
  `npm run check -- --links` when the network allows: it reports
  missing articles and disambiguation pages, but not a wrong article that
  happens to exist ("Carmina Burana" is the manuscript, "Mars" the planet),
  so check what each title is about.

## Queue

- [ ] Ryrzrag flzobyf, 87–118 (cebzcg) — arj puhax bs ryrzrag-flzobyf
- [ ] Jnyg Qvfarl Navzngvba Fghqvbf svyzf va beqre (cebzcg: "1fg" → Fabj Juvgr naq gur Frira Qjnesf) — nyy bs gurz, puhaxrq ol ren
- [ ] Abefr tbqf naq gurve qbznvaf (cebzcg)
- [ ] Navzny culyn (cebzcg: Cbevsren → fcbatrf)
- [ ] Pbzcbfre bs gur onyyrg (cebzcg)
- [ ] ASY grnzf naq gurve pvgvrf (cebzcg)
- [ ] Ynetrfg pvgvrf va gur jbeyq (yvfg)
- [ ] Vairagbe bs gur vairagvba (cebzcg)
- [ ] Qverpgbe bs gur svyz, frg 2 (cebzcg) — arj puhax bs qverpgbe-bs-gur-svyz
- [ ] Cnvagre bs gur cnvagvat, frg 2 (cebzcg, vzntrf) — arj puhax bs cnvagre-bs-gur-cnvagvat
- [ ] Svryqf zrqnyvfgf ol lrne (cebzcg: lrne → zrqnyvfgf)
- [ ] Cvkne svyzf va beqre (cebzcg: "1fg" → Gbl Fgbel) — nyy bs gurz
- [ ] Evire bs gur pvgl (cebzcg: Cnevf → Frvar)
- [ ] Ynetrfg pvgvrf va gur Havgrq Fgngrf (yvfg)
- [ ] Pynffrf bs navznyf (cebzcg: Nirf → oveqf)
- [ ] Vgnyvna grzcb znexvatf (cebzcg: Ynetb → irel fybj)
- [ ] Ynathntrf jvgu gur zbfg fcrnxref (yvfg)
- [ ] Jne bs gur onggyr (cebzcg: Trgglfohet → Nzrevpna Pvivy Jne)
- [ ] Pbzcbfref bs snzbhf jbexf, frg 3 (cebzcg) — arj puhax bs pbzcbfref-bs-snzbhf-jbexf
- [ ] Beqref bs znzznyf (cebzcg: Puvebcgren → ongf)
- [ ] FV cersvkrf (cebzcg: "10^9" → tvtn)
- [ ] Pbhagevrf ol cbchyngvba (cebzcg: "1fg" → Vaqvn) — gbc 50, puhaxrq
- [ ] Syntf bs Abegu Nzrevpn naq gur Pnevoorna (cebzcg, vzntrf)
- [ ] Nhgube bs gur puvyqera'f obbx (cebzcg)
- [ ] Qverpgbe bs gur svyz, frg 3 (cebzcg) — arj puhax bs qverpgbe-bs-gur-svyz
- [ ] Cnfgn funcrf naq gurve zrnavatf (cebzcg: Snesnyyr → ohggresyvrf)
- [ ] HF fgngrf ol cbchyngvba (cebzcg: "1fg" → Pnyvsbeavn) — nyy 50, puhaxrq
- [ ] HF pbafgvghgvbany nzraqzragf (cebzcg: "19gu" → jbzra'f fhssentr)
- [ ] Beqref bs vafrpgf (cebzcg: Pbyrbcgren → orrgyrf)
- [ ] Pbzcbfre bs gur svyz fpber (cebzcg)
- [ ] Trbybtvpny crevbqf va beqre (cebzcg: "1fg" → Pnzoevna)
- [ ] Cnvagre bs gur cnvagvat, frg 3 (cebzcg, vzntrf) — arj puhax bs cnvagre-bs-gur-cnvagvat
- [ ] Negvfg bs gur nyohz (cebzcg)
- [ ] Nhgube bs gur abasvpgvba obbx (cebzcg)
- [ ] Cynag snzvyvrf (cebzcg: Ebfnprnr → ebfrf)
- [ ] Sbezre anzrf bs pbhagevrf (cebzcg: Fvnz → Gunvynaq)
- [ ] Pbzcbfre bs gur bcren, frg 2 (cebzcg) — arj puhax bs pbzcbfre-bs-gur-bcren
- [ ] Nhgube jub perngrq gur punenpgre (cebzcg: Urephyr Cbvebg → Ntngun Puevfgvr)
- [ ] Beqref bs oveqf (cebzcg: Fgevtvsbezrf → bjyf)
- [ ] Sbezhyn Bar jbeyq punzcvbaf ol lrne (cebzcg: lrne → qevire)
- [ ] Zngurzngvpvna bs gur gurberz (cebzcg: vapbzcyrgrarff gurberzf → Xheg Töqry)
- [ ] Nhgube bs gur abiry, frg 4 (cebzcg) — arj puhax bs nhgube-bs-gur-abiry
- [ ] Ynobhef bs Urenpyrf va beqre (cebzcg: "1fg" → Arzrna yvba)
- [ ] Uroerj nycunorg (yvfg)
- [ ] Orfg Cvpgher jvaaref, 1980f naq 1990f (cebzcg: lrne → svyz) — arj puhaxf bs orfg-cvpgher-jvaaref
- [ ] Pbafgryyngvbaf naq gurve zrnavatf (cebzcg: Pltahf → fjna)
- [ ] Cynljevtug bs gur cynl, frg 2 (cebzcg) — arj puhax bs cynljevtug-bs-gur-cynl
- [ ] ZYO grnzf naq gurve pvgvrf (cebzcg)
- [ ] Pbhagel bs gur ynaqznex (cebzcg: Natxbe Jng → Pnzobqvn)
- [ ] Pbzzba purzvpny sbezhynf (cebzcg: AnPy → fbqvhz puybevqr)
- [ ] Cynl bs gur Funxrfcrner dhbgngvba (cebzcg: "Gb or, be abg gb or" → Unzyrg)
- [ ] Puvarfr qlanfgvrf va beqre (yvfg)
- [ ] Fphycgbe bs gur fphycgher, frg 2 (cebzcg) — arj puhax bs fphycgbe-bs-gur-fphycgher
- [ ] Yngva cuenfrf naq gurve zrnavatf (cebzcg: pnecr qvrz → frvmr gur qnl)
- [ ] Syntf bs Bprnavn (cebzcg, vzntrf)
- [ ] Penavny areirf va beqre (cebzcg: "1fg" → bysnpgbel)
- [ ] Obbxf bs gur Arj Grfgnzrag (yvfg)
- [ ] Fhcre Objy jvaaref ol lrne (cebzcg)
- [ ] Fgngr bs gur angvbany cnex (cebzcg: Mvba → Hgnu)
- [ ] Rtlcgvna tbqf naq gurve qbznvaf (cebzcg)
- [ ] Cyngbavp naq Nepuvzrqrna fbyvqf (yvfg)
- [ ] Abiry bs gur bcravat yvar (cebzcg: "Pnyy zr Vfuznry." → Zbol-Qvpx)
- [ ] Pnanqvna cevzr zvavfgref va beqre (cebzcg: "1fg" → Wbua N. Znpqbanyq)
- [ ] Nzvab npvqf naq gurve bar-yrggre pbqrf (cebzcg: J → gelcgbcuna)
- [ ] Nepuvgrpg bs gur ohvyqvat, frg 2 (cebzcg) — arj puhax bs nepuvgrpg-bs-gur-ohvyqvat
- [ ] Zbefr pbqr (cebzcg: "···" → F)
- [ ] Uvturfg zbhagnvaf va gur jbeyq (yvfg)
- [ ] Fhowrpg bs gur Fhcerzr Pbheg pnfr (cebzcg: Zvenaqn i. Nevmban → evtugf bs fhfcrpgf va phfgbql)
- [ ] Pbzcbfre bs gur zhfvpny, frg 2 (cebzcg) — arj puhax bs pbzcbfre-bs-gur-zhfvpny
- [ ] AUY grnzf naq gurve pvgvrf (cebzcg)
- [ ] Cnegvpyrf bs gur Fgnaqneq Zbqry (yvfg)
- [ ] Cbrg bs gur cbrz, frg 2 (cebzcg) — arj puhax bs cbrg-bs-gur-cbrz
- [ ] Pbhagel bs gur purrfr (cebzcg: Tbhqn → Argureynaqf)
- [ ] Oevtugrfg fgnef naq gurve pbafgryyngvbaf (cebzcg: Evtry → Bevba)
- [ ] Fghqvb Tuvoyv svyzf va beqre (cebzcg)
- [ ] Rkcyberef naq gurve iblntrf (cebzcg: svefg pvephzanivtngvba → Zntryyna naq Rypnab)
- [ ] Ynetrfg vfynaqf va gur jbeyq (yvfg)
- [ ] Ivgnzvaf naq gurve purzvpny anzrf (cebzcg: ivgnzva P → nfpbeovp npvq)
- [ ] Syntf bs Pnanqvna cebivaprf naq greevgbevrf (cebzcg, vzntrf)
- [ ] Svryqf bs fghql (cebzcg: beavgubybtl → oveqf)
- [ ] Uvaqh qrvgvrf naq gurve qbznvaf (cebzcg: Tnarfun → erzbire bs bofgnpyrf)
- [ ] Ovegufgbarf ol zbagu (cebzcg: Znl → rzrenyq)
- [ ] Yrnqref bs gur Fbivrg Havba va beqre (yvfg)
- [ ] Cuvybfbcure bs gur jbex (cebzcg: Pevgvdhr bs Cher Ernfba → Vzznahry Xnag)
- [ ] FV qrevirq havgf (cebzcg: sbepr → arjgba)
- [ ] Ynetrfg pbhagevrf ol nern (yvfg)
- [ ] Funxrfcrner punenpgref, frg 2 (cebzcg) — arj puhax bs funxrfcrner-punenpgref
- [ ] Zvyyraavhz Cevmr Ceboyrzf (yvfg)
- [ ] Obbxf bs gur Byq Grfgnzrag va beqre (yvfg)
- [ ] Pybhq glcrf (cebzcg: phzhybavzohf → gbjrevat fgbez pybhq)
- [ ] Onaq bs gur yrnq fvatre (cebzcg: Serqqvr Zrephel → Dhrra)
- [ ] Pvepyrf bs Qnagr'f Uryy va beqre (cebzcg: "1fg" → Yvzob)
- [ ] Ynetrfg ynxrf va gur jbeyq (yvfg)
- [ ] Qvfpbireref bs gur ryrzragf (cebzcg: cbybavhz → Znevr naq Cvreer Phevr)
- [ ] Ybtvpny snyynpvrf (cebzcg: nq ubzvarz → nggnpxvat gur crefba)
- [ ] Perjrq Ncbyyb zvffvbaf (cebzcg: Ncbyyb 11 → svefg Zbba ynaqvat)
- [ ] Onfr fcvevg bs gur pbpxgnvy (cebzcg: Zbwvgb → ehz)
- [x] US presidents in order, 1–24 (prompt: "16th" → Lincoln) — added 2026-10-08 as us-presidents-1-24
- [x] US presidents in order, 25–47 (prompt) — added 2026-10-08 as us-presidents-25-47
- [x] Element symbols, 1–20 (prompt: symbol → element) — added 2026-10-09 as element-symbols-1-20
- [x] Capitals of South America (prompt) — added 2026-10-10 as capitals-of-south-america
- [x] Shakespeare's plays (list) — added 2026-10-12 as shakespeare-comedies
- [x] Shakespeare's histories, First Folio (list) — added 2026-10-14 as shakespeare-histories
- [x] Shakespeare's tragedies, First Folio (list) — added 2026-10-15 as shakespeare-tragedies
- [x] Greek gods → Roman names (prompt) — added 2026-10-16 as greek-gods-roman-names
- [x] NATO phonetic alphabet (list) — added 2026-10-20 as nato-phonetic-alphabet
- [x] US state capitals A–M (prompt) — added 2026-10-21 as us-state-capitals-a-m
- [x] Seven Wonders of the Ancient World (list) — added 2026-10-23 as seven-wonders-ancient-world
- [x] Planets and their largest moons (prompt) — added 2026-10-24 as planets-largest-moons
- [x] Wives of Henry VIII (prompt: order → name) — added 2026-10-26 as wives-of-henry-viii
- [x] Planets and their largest moons, reversed (prompt: moon → planet), after planets-largest-moons — added 2026-10-27 as planets-largest-moons-reversed
- [x] Author of the novel, set 1 (prompt) — added 2026-10-28 as author-of-the-novel-1
- [x] US state capitals N–W (prompt) — added 2026-10-30 as us-state-capitals-n-w
- [x] Element symbols, 21–40 (prompt) — added 2026-10-31 as element-symbols-21-40
- [x] Muses and their domains (prompt) — added 2026-11-01 as muses-and-their-domains
- [x] Wedding anniversary gifts (prompt: "25th" → Silver) — added 2026-11-02 as wedding-anniversary-gifts
- [x] Capitals of Europe (prompt) — added 2026-11-03 as capitals-of-europe-a-l
- [x] Capitals of Europe, M–Z (prompt) — added 2026-11-04 as capitals-of-europe-m-z
- [x] Greek alphabet (list) — added 2026-11-05 as greek-alphabet
- [x] NATO phonetic alphabet, reversed (prompt: letter → word), after nato-phonetic-alphabet — added 2026-11-06 as nato-phonetic-alphabet-reversed
- [x] English/British monarchs since 1066 (prompt) — added 2026-11-07 as english-monarchs-1066-1485
- [x] English/British monarchs, 1485–present (prompt) — added 2026-11-08 as english-british-monarchs-1485-present
- [x] Animal group names (prompt: "a murder of" → crows) — added 2026-11-09 as animal-group-names
- [x] Flags of South America (prompt, images) — added 2026-11-10 as flags-of-south-america
- [x] Composers of famous works (prompt) — added 2026-11-11 as composers-of-famous-works
- [x] World Cup winners by year (prompt) — added 2026-11-12 as world-cup-winners
- [x] US state nicknames (prompt) — added 2026-11-13 as us-state-nicknames
- [x] US state nicknames, N–W (prompt) — added 2026-11-13 as us-state-nicknames/n-w
- [x] Playwright of the play (prompt) — added 2026-11-15 as playwright-of-the-play
- [x] SI base units (prompt: quantity → unit) — added 2026-11-16 as si-base-units
- [x] UK prime ministers since 1900 (prompt) — added 2026-11-17 as uk-prime-ministers
- [x] Sculptor of the sculpture (prompt) — added 2026-11-18 as sculptor-of-the-sculpture
- [x] Capitals of Africa, set 1 (prompt) — starts capitals-of-africa — added 2026-11-19 as capitals-of-africa
- [x] Phobias (prompt) — added 2026-11-20 as phobias
- [x] Composer of the opera (prompt) — added 2026-11-21 as composer-of-the-opera
- [x] Olympic host cities, Summer (prompt: year → city) — added 2026-11-22 as summer-olympics-host-cities
- [x] Element symbols, 41–60 (prompt) — new chunk of element-symbols — added 2026-11-23 as element-symbols/41-60
- [x] Architect of the building (prompt) — added 2026-11-24 as architect-of-the-building
- [x] Shakespeare characters → play (prompt) — its own series, not a chunk of shakespeare-plays — added 2026-11-25 as shakespeare-characters
- [x] Longest rivers (list) — added 2026-11-26 as longest-rivers
- [x] Poet of the poem (prompt) — added 2026-11-27 as poet-of-the-poem
- [x] Chinese zodiac in order (prompt) — added 2026-11-28 as chinese-zodiac
- [x] Roman emperors, Julio-Claudian to Severan (list) — added 2026-11-29 as roman-emperors
- [x] Composers of famous works, set 2 (prompt) — new chunk of composers-of-famous-works — added 2026-12-03 as composers-of-famous-works/set-2
- [x] Flags of Europe (prompt, images) — added 2026-12-04 as flags-of-europe
- [x] Capitals of Asia, set 1 (prompt) — starts capitals-of-asia — added 2026-12-05 as capitals-of-asia
- [x] Composer of the musical (prompt) — added 2026-12-06 as composer-of-the-musical
- [x] Best Picture winners, 2000s and 2010s (prompt: year → film) — added 2026-12-09 as best-picture-winners
- [x] Bones of the body (list) — added 2026-12-10 as bones-of-the-body
- [x] Seven summits (prompt: continent → mountain) — added 2026-12-11 as seven-summits
- [x] Director of the film (prompt) — added 2026-12-12 as director-of-the-film
- [x] Currencies of the world, set 1 (prompt) — added 2026-12-13 as currencies-of-the-world
- [x] Vice presidents (prompt: president → VP) — added 2026-12-14 as us-vice-presidents
- [x] Author of the novel, set 2 (prompt) — new chunk of author-of-the-novel — added 2026-12-15 as author-of-the-novel/set-2
- [x] Landlocked countries (list) — added 2026-12-16 as landlocked-countries
- [x] Painter of the painting (prompt, images) — added 2026-12-17 as painter-of-the-painting
- [x] Element symbols, 61–86 (prompt) — new chunk of element-symbols — added 2026-12-18 as element-symbols/61-86
- [x] NBA teams by city (prompt) — added 2026-12-19 as nba-teams-by-city
- [x] Flags of Africa (prompt, images) — added 2026-12-20 as flags-of-africa
- [x] Capitals of North America and the Caribbean (prompt) — added 2026-12-21 as capitals-of-north-america
- [x] Capitals of Oceania (prompt) — added 2026-12-22 as capitals-of-oceania
- [x] Flags of Asia (prompt, images) — added 2026-12-23 as flags-of-asia
- [x] James Bond films in order (prompt) — added 2026-12-24 as james-bond-films
- [x] Winter Olympics host cities (prompt: year → city) — added 2026-12-25 as winter-olympics-host-cities
- [x] Signs of the zodiac (prompt: date range → sign) — added 2026-12-26 as zodiac-signs
- [x] US states in order of admission (prompt: "50th" → Hawaii) — added 2026-12-27 as us-states-admission
- [x] Capitals of Canadian provinces and territories (prompt) — own pick, backlog empty — added 2026-12-28 as capitals-of-canadian-provinces
- [x] Capitals of Australian states and territories (prompt) — own pick, backlog empty — added 2026-12-29 as capitals-of-australian-states
- [x] Mohs scale of mineral hardness (prompt: "7" → Quartz) — own pick, backlog empty — added 2026-12-30 as mohs-scale
- [x] Beatles UK studio albums in order (prompt: "7th" → Revolver) — own pick, backlog empty — added 2026-12-31 as beatles-studio-albums
- [x] Author of the novel, set 3 (prompt) — new chunk of author-of-the-novel — added 2027-01-01 as author-of-the-novel/set-3
- [x] Flags of the US states (prompt, images) — current official designs, including the 2020s changes — added 2027-01-02 as flags-of-us-states
