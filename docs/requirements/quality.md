---
scope: project
---

# Quality requirements

Non-functional requirements with stable IDs `NFR-NNN`.

<a id="nfr-001"></a>
## NFR-001 – Minimum platform

The minimum platform is WordPress 6.6 and PHP 8.0.

WordPress 6.6 is the first version that registers the `react-jsx-runtime`
script, on which the editor script built by `@wordpress/scripts` depends. On
older versions the block cannot be edited. The minimum lane (`npm run
test:minimum`) verifies the block on exactly this platform.
