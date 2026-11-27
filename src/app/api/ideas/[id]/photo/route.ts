// POST /api/ideas/:id/photo → { idea }
//   multipart form with a "file" field  → upload your own photo
//   JSON { url: "https://…" }            → use a picture from the web (we keep our own copy)
//   JSON { auto: true }                  → find a stock photo
//   JSON { remove: true }                → go back to no photo
import { z } from 'zod';
import { withCouple } from '@/lib/server/auth';
import { getIdea, setIdeaPhoto } from '@/lib/server/db';
import { HttpError, json, readJson } from '@/lib/server/http';
import { assertPublicUrl } from '@/lib/server/link-meta';
import { copyRemotePhoto, findStockPhoto, savePhoto, stockPhotosConfigured } from '@/lib/server/photos';
import { PhotoBody } from '@/lib/validation';

export const maxDuration = 30;

type Ctx = RouteContext<'/api/ideas/[id]/photo'>;
const Id = z.uuid('Invalid id');
const none = { photo_credit: null, photo_credit_url: null };

export const POST = withCouple<Ctx>(async (request, ctx, { coupleId }) => {
  const id = Id.parse((await ctx.params).id);

  if ((request.headers.get('content-type') ?? '').startsWith('multipart/form-data')) {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'Choose a photo to upload');
    const url = await savePhoto(await file.arrayBuffer(), file.type);
    return json({ idea: await setIdeaPhoto(coupleId, id, { photo: url, ...none }) });
  }

  const body = PhotoBody.parse(await readJson(request));

  if ('remove' in body) return json({ idea: await setIdeaPhoto(coupleId, id, { photo: null, ...none }) });

  if ('url' in body) {
    assertPublicUrl(body.url);
    const copy = await copyRemotePhoto(body.url);
    if (!copy)
      throw new HttpError(
        400,
        "Couldn't load an image from that link. Try right-clicking the picture and copying the image address.",
      );
    return json({ idea: await setIdeaPhoto(coupleId, id, { photo: copy, ...none }) });
  }

  if (!stockPhotosConfigured()) throw new HttpError(503, 'Finding photos needs PEXELS_API_KEY to be set on the server');
  const idea = await getIdea(coupleId, id);
  const found = await findStockPhoto(idea);
  if (!found) throw new HttpError(404, 'No photo found. Try uploading one instead.');
  return json({ idea: await setIdeaPhoto(coupleId, id, found) });
});
