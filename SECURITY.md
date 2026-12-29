# Security Policy

## Supported Versions

This policy covers the `chatflow-agent-web` website and the documentation tracks it maintains. Security support for the `chatflow-agent` Python library itself is defined in the [SDK security policy](https://github.com/GustavoBaranda/chatflow-agent/blob/main/SECURITY.md); it covers only the latest release, `0.5.3`.

| Documentation Track | Associated SDK Release | Pages maintained | Notes |
| :--- | :--- | :---: | :--- |
| **`v0.5` (Latest / Beta)** | `0.5.3` | :white_check_mark: Yes | Default documentation track; the SDK labels this release Beta |
| **`v0.4` (Unsupported SDK line)** | `0.4.1` | :white_check_mark: Yes | Previous track for existing `0.4.x` deployments |
| **`v0.3` (Unsupported SDK line)** | `0.3.4` | :white_check_mark: Yes | Historical track for existing `0.3.x` deployments |
| `< 0.3.0` | Legacy releases | :x: No | Not documented |

Only releases published on PyPI are documented; builds published before a final release are not. `0.5.3` was published on 2026-12-29 as a final release that the SDK labels Beta, and is documented by the `v0.5` track.

---

## Reporting a Vulnerability

The maintainers of `chatflow-agent-web` take the security of our platform, user data, and the Python SDK ecosystem seriously. If you discover a security vulnerability, we appreciate your help in disclosing it responsibly.

### How to Report Privately

1. **GitHub Security Advisory (Preferred):**  
   If you have access to the repository on GitHub, please submit a report through the **Security** tab using **Report a vulnerability** (Private Vulnerability Reporting).

2. **Direct Maintainer Contact:**  
   If GitHub Private Vulnerability Reporting is unavailable, you may reach out directly to the project creator and lead maintainer via their verified GitHub profile:  
   **Gustavo Baranda** ([@GustavoBaranda](https://github.com/GustavoBaranda))

### What to Include in Your Report

To help us triage and resolve the issue quickly, please provide:
- A detailed description of the vulnerability and its potential security impact.
- Clear step-by-step reproduction instructions or a minimal Proof of Concept (PoC).
- The affected component, file, route, or dependency.
- Any suggested fixes or remediations, if available.

### Please Do Not:
- **Do NOT open a public issue** on GitHub containing vulnerability details, exploit scripts, or sensitive vectors.
- Do NOT share or publish details about an unpatched vulnerability with third parties before it has been addressed.

---

## Response & Disclosure Process

1. **Acknowledgment:** We aim to acknowledge receipt of your vulnerability report within 48 to 72 business hours.
2. **Assessment:** The maintainers will investigate the report, verify the severity, and confirm the affected components.
3. **Remediation:** A patch will be developed, tested, and reviewed in a private security branch.
4. **Coordinated Disclosure:** Once the fix is released, public release notes and security advisories will be published, with appropriate credit given to the reporter (unless anonymity is requested).
