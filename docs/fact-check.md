# Fact-check template

Copy this block into a new casefile's draft and complete it before publishing.

```markdown
## Fact-check

### Plot claims
- [ ] Claim: ________________________________
  - Source: episode `____________` / secondary `____________`
- [ ] Claim: ________________________________
  - Source: ________________________________

### Technical claims
- [ ] Claim: ________________________________
  - Source: spec / ATT&CK / CWE / advisory: `____________`

### Real-world incidents
- [ ] Incident: ________________________________
  - Source (primary, dated): ________________

### Mapping
- [ ] ATT&CK IDs match the narrative: `____________`
- [ ] CWE IDs (if any): `____________`

### Lab
- [ ] Commands match `data/episodes.json`
- [ ] `check.py` passes on a clean build

### References
- [ ] Numbered, with title, URL, access date
- [ ] No citation to an unread source

### Status
- verified: `true` / `false`
- verifiedDate: `YYYY-MM-DD`
```

## Notes

- A plot claim you cannot source goes to `draft` and stays `verified: false`.
- Access dates use the day you actually opened the source.
- If a source is behind a paywall, cite the article but note the access
  limitation in the Verification note.
