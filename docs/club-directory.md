# Native club directory discovery

Read-only classic Okoun gateway inspection on 2026-12-07 used an authenticated
existing profile. The probe opened directory and search pages and inspected
their link structure. It did not open any club or build a persistent index.

| Surface | Observed result |
| --- | --- |
| Home, **Témata** | 58 distinct native `/topics/{id}` links |
| `/topics/2` | 61 canonical club-path links |
| `/topics/15` | 29 canonical club-path links |
| `/topics/30` | 40 canonical club-path links |
| Legacy `/topic.jsp?topicId=21` | Resolves to `/topics/21` |
| Native club search | The linked `/searchBoards.do` route returned a result for a targeted keyword |

Each sampled topic returned HTTP 200 with no recognized pager or next/previous
link. Its clubs had native `a.name` links to `/boards/{id}`. The sample
had 130 distinct paths after removing a trailing slash and separating the
pathname from any query or fragment. It contained zero duplicate memberships.
No supported complete directory was found in the inspected navigation. Native
search remains the fallback when the category index lacks a match. The probe
does not establish whether every category is unpaged, whether every discoverable
club appears in the categories, or whether different accounts see the same
directory.

## Request and storage budget

A one-page-per-category pass would take **59 document GETs** from scratch or
**58** when the homepage topic list is already loaded. Pagination, redirects
and retries can increase that cost. An inert fetch-and-parse flow can reuse
the canonical topic links without visiting the club or loading its assets.
The inspection established no club visit or unread-state effects for that
proposed flow because it never requested club pages.

A compact UTF-8 JSON sample of `{v:1,clubs:[[path,name,[topicId]],…]}` used
**7,765 bytes for 130 clubs**, about 60 bytes per club in this sample.
At that density, 10,000 clubs would use about 0.6 MB before storage and coverage
metadata. Membership overlap, longer names and real coverage can change the
estimate. Measure serialized bytes, the runtime quota, and read/write latency
on Kiwi and GeckoView before choosing a store. Existing extension-local storage
is the first candidate for a bounded snapshot.

An implementation should start with synthetic persistence and partial updates.
Use the observed origin and verified account as the scope. Keep directory data
to names, canonical paths, topic membership and coverage metadata. A category
visit can update that category. A wider scan would be an explicit, resumable
operation with cancellation and rate-limit handling. Local typing should issue
zero requests. Unknown coverage stays visible alongside the native search.

## Preview 27 implementation

In **Kluby → Témata → Všechny kluby**, explicitly select **Vytvořit
index klubů**. The scanner uses the current native topic links, requests
one category at a time, and checkpoints after each category. It resumes
after a restart using **Pokračovat v indexaci**. Normal category visits
also update that category. Search checks each Czech-normalized word in
the club name and displays up to 100 matching clubs. The explicit native
search link carries the query to Okoun.

The module uses extension-local storage keyed by origin and the native
account name. It stores category snapshots, canonical paths, display names,
timestamps and coverage. A complete category can remove its own obsolete
memberships. A paginated category is flagged and retains its existing
snapshot. Authentication failures, rate limits and unexpected response
structures stop a scan. The initial request budget is 80 topic pages per
explicit pass, with no speculative club visits or background refresh.

The local snapshot has a 1.5 MB serialization limit in addition to the
browser's storage quota. A synthetic 10,000-club snapshot used 739,860 bytes.
In Node, the initial read and sort took 47 ms and three local queries took
10 ms in one run. These are local measurements. Installed Kiwi and GeckoView
storage latency and native full coverage remain unverified.

## Preview 28 empty-topic handling

A read-only probe found that **Kluby na přesun** (`/topics/55`) returns
HTTP 200, with the native topic heading and empty favourites-marking form.
It yielded no club rows and no Cloudflare marker. Preview 27 treated an empty
set as an incomplete response and left that topic at the head of the saved
queue. Preview 28 checkpoints a verified empty listing. A malformed list
still stops the scan and reports the topic name. Existing checkpoints can be
resumed with **Pokračovat v indexaci**.
