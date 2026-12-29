import { requestAs, type Session } from './harness.js'

/** A whole image, one pixel wide. */
export const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

/**
 * The upload a screen does: the audience signs it, then the bytes go straight
 * to the storage with the fields it signed. Answers the key the profile takes.
 */
export async function uploadPhotoAs(
  session: Session,
  audience: string,
): Promise<string> {
  const signed = await requestAs(
    session,
    audience,
    'POST',
    'storage:sign-upload',
  )
    .send({
      content_type: 'image/png',
      context: 'user_avatar',
      file_name: 'ana.png',
      size_bytes: PHOTO.length,
    })
    .expect(201)
  const { fields, url } = signed.body.upload as {
    fields: Record<string, string>
    url: string
  }
  const form = new FormData()

  for (const [name, value] of Object.entries(fields)) {
    form.append(name, value)
  }

  // The storage reads nothing past the file.
  form.append(
    'file',
    new Blob(
      [
        new Uint8Array(PHOTO),
      ],
      {
        type: 'image/png',
      },
    ),
    'ana.png',
  )

  const stored = await fetch(url, {
    body: form,
    method: 'POST',
  })

  if (!stored.ok) {
    throw new Error(
      `the storage refused the upload: ${stored.status} ${await stored.text()}`,
    )
  }

  return signed.body.key
}
