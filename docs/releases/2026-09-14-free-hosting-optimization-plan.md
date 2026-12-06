# Free-hosting optimization

Goal: keep Scholyn's high-value public discovery pages open while reducing unnecessary Firebase Hosting bandwidth caused by large static institution footprints and automated crawling.

Controls implemented by this release:
- Careers, Courses, Exams, Questions and Comparisons remain public and crawlable;
- authenticated and personalized workspaces remain blocked from crawl;
- only curated/reviewed government/public institutions receive crawlable static institution profiles;
- the full AISHE registry remains retained as source/search data instead of tens of thousands of crawlable static entity pages;
- institution sitemaps advertise only the reduced curated/reviewed public set plus useful directory hubs;
- AI training crawlers and common non-search AI crawlers are blocked in robots.txt;
- immutable/versioned assets receive long-lived browser caching, and ordinary assets receive materially longer caching;
- production validation enforces the reduced public institution footprint and crawl policy.

This release is designed to preserve SEO value for useful student guidance while reducing bot-driven bandwidth and unnecessary static-file generation.
