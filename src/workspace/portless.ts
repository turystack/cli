/**
 * Every app of a generated repository runs behind portless: a named
 * `.localhost` URL instead of a port number, so two projects never fight over
 * `:3000` and an origin reads like the app it belongs to.
 *
 * The proxy runs on 1356 without TLS — no sudo, no local CA to trust — and
 * each app's `dev` script says so explicitly, because portless otherwise
 * reuses whatever the last proxy on the machine was started with. Not 1355:
 * that is portless's own default, so another product's proxy (often with TLS
 * and its own state) already holds it, and every turystack URL answered with
 * that proxy's https redirect and a 404.
 *
 * Its state lives in its own directory. Portless keeps one state directory
 * whatever the port, and a second proxy writing `proxy.port` and `proxy.tls`
 * there would repoint every other portless app on the machine — another
 * product's HTTPS proxy on 443 included — at this plain one.
 */
export const PORTLESS_PORT = 1356

/** Pinned: portless is pre-1.0 and its state format changes between releases. */
export const PORTLESS_VERSION = '0.15.11'

/** What `dev` runs: portless, which runs the package's `dev:app` behind the proxy. */
export const PORTLESS_DEV = `PORTLESS_STATE_DIR=$HOME/.portless-${PORTLESS_PORT} PORTLESS_PORT=${PORTLESS_PORT} PORTLESS_HTTPS=0 portless`

/** The portless name of an app: `console.acme` → `console.acme.localhost`. */
export function portlessName(app: string, project: string): string {
  return `${app}.${project}`
}

/** Where an app answers in development. */
export function devUrl(app: string, project: string): string {
  return `http://${portlessName(app, project)}.localhost:${PORTLESS_PORT}`
}

/**
 * The `package.json` fields that put an app behind portless: `dev` starts the
 * proxy route, `dev:app` is the real command — still runnable on its own —
 * and the `portless` key names the route and the script it wraps.
 */
export function portlessScripts(
  app: string,
  project: string,
  command: string,
): {
  portless: {
    name: string
    script: string
  }
  scripts: Record<string, string>
} {
  return {
    portless: {
      name: portlessName(app, project),
      script: 'dev:app',
    },
    scripts: {
      dev: PORTLESS_DEV,
      'dev:app': command,
    },
  }
}
