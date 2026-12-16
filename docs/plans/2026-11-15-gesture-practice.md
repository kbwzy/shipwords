# Gesture Practice Implementation Plan

**Goal:** Make the existing AI pose library usable for timed drawing practice and give that distinct task a discoverable page.

**Architecture:** A deterministic session reducer tracks loading, running, paused, error, and completion using explicit timestamps. A React page loads one existing library image at a time, starts its clock only after load, pauses when hidden, and exposes settings and accessible controls. SSR remains deterministic; shuffling happens only after a user starts.

**Tech Stack:** TanStack Router, React, TypeScript, existing WebP library and Vitest.

1. Test actual session transitions, elapsed time, last pose, pause and stale image load; implement reducer to pass.
2. Add responsive practice page, settings, error recovery and links to source pose; label references as AI generated and avoid claims of anatomical accuracy.
3. Add gallery navigation and sitemap entry; check SSR metadata and linking.
4. Run site check and local mobile/desktop interaction tests without generation or external data transmission. Re-read production version before deployment; reconcile if changed, deploy, verify live and sync isolated patch to dirty worktree.
