# Web performance

Record route, build mode, browser, viewport, network conditions, cold or warm state and sample count. Compare equivalent builds and preserve meaningful content and interactions. Use the existing image and export validators for delivery, Lighthouse for lab timings and field data for user distributions when available. For resource comparisons on loopback, use fresh contexts and report any blocked third parties. Apply an agreed per-route budget and record what the measurement omits. [Web Vitals](https://web.dev/articles/vitals)

Use `npm run speaker:performance` and `-- --dist <reviewed-export>` to compare equivalent speaking builds. Inspect the sample count, browser and settings recorded in the output. A scripted action supplies an Event Timing sample when the browser reports it. Long tasks indicate page-wide main-thread work. Report those limits and observe outgoing requests before player activation.
