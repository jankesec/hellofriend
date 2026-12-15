import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

// Canonical casefile content lives at <repo>/content/casefiles/*.md.
// See docs/casefile-schema.md for the field contract.
const casefiles = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "../content/casefiles" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    season: z.number(),
    episode: z.string().optional(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    verified: z.boolean().default(false),
    verifiedDate: z.string().default(""),
    attack: z.array(z.string()).default([]),
    cwe: z.array(z.string()).default([]),
  }),
});

export const collections = { casefiles };
