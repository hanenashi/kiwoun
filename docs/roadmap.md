# Kiwoun development roadmap

## Sliding preview

**0.3.25-sliding.26** covers the third owner batch. Physical Kiwi checks
should focus on the native post result, checkbox and menu hit areas, narrow
club-tab scrolling and Vzkazník correspondent filtering. Moderator deletion
was verified with synthetic requests. Real deletion remains outside this
candidate's validation.

The directory discovery established a 58-category source and a storage sample.
The next directory slice can prototype persistence and search with synthetic
records, then validate scope and coverage before a wider live scan.
[Validation log](validation.md) · [Directory findings](club-directory.md)

## Classic reader roadmap

Kiwoun's first target is portrait reading of classic Okoun in Kiwi. The first
milestone was a reliable **favourites → club → inline replies → favourites**
round trip. Native links, forms, posting, and account controls remain the
foundation. The [brainstorm](../brainstorming.md) records the ideas behind this
order.

Slices 1 and 2 shipped in 0.2.14 and 0.2.15. Slice 3 passed in Kiwi with both
synthetic responses and a live Okoun club. Since 0.2.24, avatar taps open
reply ancestry inline. Okoun's native thread page remains in the post menu.
Browser Back follows Okoun's document history.
Slice 4 ships in 0.2.18. The desktop dock makes two GETs per club switch,
one for all favourites and one for unread favourites. Keep fresh requests
until measurements show a reader-visible delay worth caching. Compact
relative timestamps shipped in 0.2.19 with a shared toggle. The image viewer
shipped in 0.2.25 using Bokounapp's gesture geometry. The reader confirmed
Kiwi testing of the subsequent startup release. In 0.2.27, browser Back uses
a post anchor, and favourites use Okoun's dated unread links when available.
Version 0.2.28 builds on those anchors with one explicitly saved reading
bookmark per club and **Continue reading** in the reading menu. Version
0.2.30 adds recently visited clubs to the favourites drawer. Back restores
the chosen list and filter; native unread shortcuts remain available where
Okoun supplies them.

| Order | Slice | Ready when |
| --- | --- | --- |
| 1 | Restore the club position on thread exit. Distinguish unknown favourite counts from confirmed zero. | Closing a thread restores the originating post and viewport offset after a layout shift. Failed unread refreshes leave the club list and native shortcuts usable and mark unknown counts. |
| 2 | Restore favourites context after native navigation. | Returning to the list that opened a club restores its filter, sort, selected row, and scroll position. Dismissing the toolbar drawer stays a local action. Direct club links and ordinary browser history work as before. |
| 3 | Verify the reader round trip in Kiwi. | Check an unread link, normal club entry, and an unsent draft. Open and close reply ancestry in place and preserve document history. |
| 4 | Reduce coupling around navigation and measure repeated requests. | Extract favourites or thread behavior once the round-trip tests protect it. Measure requests during desktop dock navigation before introducing a cache. Any reuse stays tab-scoped and respects account changes, favourite mutations, and unread freshness. |
| 5 | Pick the next reader feature from daily use. | Trial compact relative timestamps with the original date available, or a fullscreen image viewer if images are the larger pain point. Revisit recent clubs and reading bookmarks once return positions are reliable. |

Keep animations and swipe gestures behind the navigation milestone. Consider
them once the return paths work with reduced motion and slow requests. Take
the proven extension features to the native wrapper after Kiwi testing.
Connect Android Back to the same dismissal behavior at that point.
