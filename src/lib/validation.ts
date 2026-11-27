import { z } from 'zod';
import { CATEGORY_IDS, SOURCES } from './categories';
import type { Idea } from './types';

/** Collapses whitespace, trims and truncates. */
const text = (max: number) => z.string().transform((s) => s.replace(/\s+/g, ' ').trim().slice(0, max));
const httpsUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((u) => /^https:\/\//i.test(u), 'Must be an https:// link');
const cost = z.coerce.number().int().min(1).max(3) as unknown as z.ZodType<1 | 2 | 3>;
const title = text(120).pipe(z.string().min(1, 'A title is required'));

/**
 * Body for creating an idea. Lenient: bad optional values fall back to defaults
 * rather than failing, because a lot of this comes from scraped captions and the model.
 */
export const IdeaCreate = z.object({
  title,
  cat: z.enum(CATEGORY_IDS).catch('activities'),
  cost: cost.catch(2),
  note: text(300).catch(''),
  location: text(120).catch(''),
  url: httpsUrl.nullable().catch(null),
  source: z.enum(SOURCES).nullable().catch(null),
  thumb: httpsUrl.nullable().catch(null),
  author: text(80)
    .transform((s) => s || null)
    .nullable()
    .catch(null),
  video_id: z
    .string()
    .regex(/^\d{5,30}$/)
    .nullable()
    .catch(null),
  fav: z.boolean().catch(false),
  done: z.boolean().catch(false),
  done_at: z.iso.datetime({ offset: true }).nullable().catch(null),
  photo: httpsUrl.nullable().catch(null),
  photo_credit: text(80)
    .transform((s) => s || null)
    .nullable()
    .catch(null),
  photo_credit_url: httpsUrl.nullable().catch(null),
});
/** What the browser sends to create an idea: a title plus any optional fields. */
export type IdeaCreateInput = { title: string } & Partial<Omit<Idea, 'id' | 'created_at' | 'title'>>;

/** Body for updating an idea. Strict: only the fields sent are changed, and they must be valid. */
export const IdeaPatch = z
  .object({
    title,
    cat: z.enum(CATEGORY_IDS),
    cost,
    note: text(300),
    location: text(120),
    fav: z.boolean(),
    done: z.boolean(),
    done_at: z.iso.datetime({ offset: true }).nullable(),
    planned_for: z.iso.datetime({ offset: true }).nullable(),
    plan_note: text(200),
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, 'Nothing to update');

export const ImportBody = z.object({ url: z.string().min(1).max(2000) });

export const SuggestBody = z.object({
  prompt: text(300).catch(''),
  existing: z.array(text(120)).max(300).catch([]),
});

/** What we accept back from Claude for a suggestion or a classified link. */
export const ModelIdea = z.object({
  title,
  cat: z.enum(CATEGORY_IDS).catch('activities'),
  cost: cost.catch(2),
  note: text(300).catch(''),
  location: text(120).catch(''),
});

/** JSON body for setting a photo: either a pasted image link, or `auto` to find one. */
export const PhotoBody = z.union([
  z.object({ url: httpsUrl }),
  z.object({ auto: z.literal(true) }),
  z.object({ remove: z.literal(true) }),
]);

const displayName = text(40).pipe(z.string().min(1, 'Tell us your first name'));

export const CreateCoupleBody = z.object({
  displayName,
  name: text(60)
    .transform((s) => s || 'Our Date Nights')
    .catch('Our Date Nights'),
});

export const JoinCoupleBody = z.object({
  displayName,
  code: z
    .string()
    .transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .pipe(z.string().length(8, 'That invite code should be 8 letters and numbers')),
});

export const UpdateMeBody = z.object({ displayName });

export const VoteBody = z.object({ idea_id: z.uuid(), yes: z.boolean() });
