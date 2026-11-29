# `obsidian-interface-toolkit` Security Policy

## Reporting a Vulnerability

Report suspected vulnerabilities privately through GitHub's [private vulnerability reporting][advisories] for this repository. If the **Report a vulnerability** button is not available there, open a public issue that asks for a private contact and contains no details of the problem.

Do not open a public issue with exploit details or with content from a real vault before the report has been assessed. Useful reports include the plugin and Obsidian versions, the platform, a minimal reproduction using a synthetic vault, the expected and the observed behavior, and the likely impact.

This project is maintained on a best-effort basis by one person and does not promise a fixed response or remediation deadline.

## Versions and Fixes

Interface Toolkit is in pre-1.0 development. Fixes target the current development line and are published in a new release; earlier releases do not receive backports.

## Verifying Releases

Each release's `main.js` and `styles.css` carry a GitHub build provenance attestation created by the Release workflow. With the [GitHub CLI][gh_cli], verify a downloaded asset with:

```shell
gh attestation verify main.js --repo mvprowess/obsidian-interface-toolkit
```

`manifest.json` is not attested; it is plain metadata and can be compared with the tagged commit.

## Trust and Privilege Boundaries

- The plugin runs inside Obsidian with the same access to the vault as Obsidian itself. Obsidian provides no sandbox for community plugins.
- It makes no network requests, loads no remote content and sends no telemetry.
- It never writes to notes. Its only write is its own settings file, `.obsidian/plugins/interface-toolkit/data.json`, which holds feature options and folder and image paths from the vault.
- Banner images are vault files only, resolved with Obsidian's own path and link resolution and displayed through Obsidian's resource URLs. A property value naming a URL or anything outside the vault shows no banner.
- The Properties folding feature calls undocumented Obsidian internals to change the fold state of the Properties editor and nothing else.

## Secrets and Diagnostics

The plugin has no credentials, accepts none and stores none. It does not log note content.

<!-- General links -->

[advisories]: https://github.com/mvprowess/obsidian-interface-toolkit/security/advisories/new

<!-- Third-party -->

[gh_cli]: https://cli.github.com/
