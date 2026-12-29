import { createServer } from 'node:net'

/**
 * The number that keeps one repository's Docker services apart from every
 * other's on the same machine.
 *
 * Two repositories named `acme` used to share the compose project `acme`, so
 * the second one's `docker compose up` replaced the first one's container and
 * mounted its volume — a fresh repository booting on someone else's data, with
 * a migration failing against tables it never created. The same went for the
 * host port: 5432 is the first port any other Postgres on the machine takes.
 *
 * Five digits, because it is both the compose suffix (`acme-48213`, so the
 * container and the volume are unique) and the host port of the database —
 * one number a person can recognize in `docker ps` and in the URL.
 */
export const INSTANCE_MIN = 20_000
export const INSTANCE_MAX = 59_999

/** Whether nothing on this machine listens on the port yet. */
export function portIsFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer()

    server.once('error', () => resolve(false))
    server.once('listening', () => server.close(() => resolve(true)))
    server.listen(port, '0.0.0.0')
  })
}

/**
 * A free five-digit instance number.
 *
 * Random rather than derived from the name, because the collision this exists
 * to prevent is two repositories with the same name.
 */
export async function pickInstance(
  random: () => number = Math.random,
  isFree: (port: number) => Promise<boolean> = portIsFree,
): Promise<number> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate =
      INSTANCE_MIN + Math.floor(random() * (INSTANCE_MAX - INSTANCE_MIN + 1))

    const candidateIsFree = await isFree(candidate)

    if (candidateIsFree) {
      return candidate
    }
  }

  throw new Error(
    `No free port between ${INSTANCE_MIN} and ${INSTANCE_MAX} after 50 tries — stop a service in that range and run again`,
  )
}
