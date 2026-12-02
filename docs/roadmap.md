# Kiwoun development roadmap

Kiwoun's first target is portrait reading of classic Okoun in Kiwi. The next
milestone is a reliable **favourites → club → loaded thread → club → favourites**
round trip. Native links, forms, posting, and account controls remain the
foundation. The [brainstorm](../brainstorming.md) records the ideas behind this
order.

Slices 1 and 2 shipped in 0.2.14 and 0.2.15. Slice 3 passed in Kiwi with both
synthetic responses and a live Okoun club. For now the thread's own Back button
and Escape close its local view. Browser Back follows Okoun's document history.
Slice 4 ships in 0.2.18. The desktop dock makes two GETs per club switch,
one for all favourites and one for unread favourites. Keep fresh requests
until measurements show a reader-visible delay worth caching. Compact
relative timestamps ship in 0.2.19 with a shared toggle. The fullscreen
image viewer is the next reader slice.

| Order | Slice | Ready when |
| --- | --- | --- |
| 1 | Restore the club position on thread exit. Distinguish unknown favourite counts from confirmed zero. | Closing a thread restores the originating post and viewport offset after a layout shift. Failed unread refreshes leave the club list and native shortcuts usable and mark unknown counts. |
| 2 | Restore favourites context after native navigation. | Returning to the list that opened a club restores its filter, sort, selected row, and scroll position. Dismissing the toolbar drawer stays a local action. Direct club links and ordinary browser history work as before. |
| 3 | Verify the full round trip in Kiwi. | Exercise the visible Back action, browser Back, and Escape where available. Check a direct unread link, a normal club entry, and an unsent draft. Leave the thread's Back action local and preserve document history. |
| 4 | Reduce coupling around navigation and measure repeated requests. | Extract favourites or thread behavior once the round-trip tests protect it. Measure requests during desktop dock navigation before introducing a cache. Any reuse stays tab-scoped and respects account changes, favourite mutations, and unread freshness. |
| 5 | Pick the next reader feature from daily use. | Trial compact relative timestamps with the original date available, or a fullscreen image viewer if images are the larger pain point. Revisit recent clubs and reading bookmarks once return positions are reliable. |

Keep animations and swipe gestures behind the navigation milestone. Consider
them once the return paths work with reduced motion and slow requests. Take
the proven extension features to the native wrapper after Kiwi testing.
Connect Android Back to the same dismissal behavior at that point.
