# Editorial Standards

hellofriend turns the attacks in *Mr. Robot* into sourced security casefiles.
Every claim — about the show and about the real world — is traceable.

## 1. Verification levels

Each casefile carries exactly one status, shown in the article header, the
CLI, and the data file:

| Level | Label | Meaning |
|---|---|---|
| Published | `published` | All plot claims and technical claims verified against sources. |
| Draft | `draft` | Content exists but is not yet fully verified or complete. |

A separate `verified` boolean records whether the *claims* in the current
revision have passed fact-check, independent of publication status.

## 2. Claim taxonomy

Every factual sentence is one of three types, and each type has a source:

1. **Plot claim** — what happens on screen. Source: the episode itself
   (title + season), or a reputable recap/press secondary.
2. **Technical claim** — how the underlying technology works. Source: vendor
   or standards documentation (Modbus, BACnet), MITRE ATT&CK, CWE, CVE, or a
   vendor advisory.
3. **Real-world claim** — an incident or precedent. Source: primary reporting
   (Krebs on Security), vendor advisory (CISA), or court/regulator record.

A claim with no source is a defect and blocks publication.

## 3. Sources of truth hierarchy

Prefer higher tiers. Never cite a source you have not read.

1. Primary: the episode (aired), standards (RFC, vendor spec), vendor/CVE/CISA
   advisories, ATT&CK/CWE.
2. Secondary: reputable technical or news journalism with a named author.
3. Tertiary: wikis and fan summaries — usable only to *locate* a primary, not
   to assert a fact.

## 4. Citation format

- Inline citations use bracketed numbers: `[1]`, `[2]`.
- Every casefile ends with a **References** section: number, title, author or
  publisher, URL, and access date.
- Every casefile ends with a **Verification** note: what was checked, against
  which sources, and the verification date.

## 5. Technical mapping

- Each technique is mapped to at least one MITRE ATT&CK ID (Enterprise or ICS)
  with its tactic.
- Where the scene demonstrates an exploitable weakness, map to a CWE ID.
- The mapping lives in `data/episodes.json` and is rendered in the article
  sidebar and the CLI. The article body is the canonical narrative; the JSON
  is a machine-readable mirror. Keep them in sync.

## 6. Casefile structure

1. **TL;DR** — two sentences: what happens, why it matters.
2. **The scene** — plot claims only, sourced.
3. **The reality** — technical claims, sourced.
4. **Attack chain** — the lab walkthrough, mapped to ATT&CK.
5. **Detection** — how a defender would see it (Sigma, Suricata).
6. **Defense** — controls, in priority order.
7. **Lab** — run commands.
8. **References**
9. **Verification**

## 7. Pre-publication checklist

Run every item before flipping `verified: true`.

- [ ] Every plot claim has a source (episode title or secondary).
- [ ] Every technical claim has a source (spec, ATT&CK, CWE, advisory).
- [ ] Every real-world incident has a primary source with date.
- [ ] ATT&CK (and CWE, if any) IDs match the narrative.
- [ ] Lab commands match `data/episodes.json` and pass on a clean machine.
- [ ] References are numbered, have titles, URLs, and access dates.
- [ ] No trademark misuse: we reference the show; we do not use its marks as
      our own brand.

## 8. Corrections

Corrections are made in place with a dated note at the bottom of the article
under **Corrections**. We do not silently rewrite; a material change to a
claim bumps the `verifiedDate` and records the change.

## 9. Ethics

All lab material is for authorized, isolated, local use only. Casefiles may
describe techniques but never provide operational instructions against real
systems.
